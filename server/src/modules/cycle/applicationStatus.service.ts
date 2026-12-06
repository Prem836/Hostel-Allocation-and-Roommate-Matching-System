import { ClientSession, Types } from 'mongoose';
import { AllocationCycle, Application, IApplication, IStatusHistoryEntry } from './cycle.model.js';
import {
  ApplicationStatus,
  BULK_ALLOWED_STAFF_STATUSES,
  canTransition,
  FORBIDDEN_MANUAL_STATUSES,
  StatusChangeSource,
} from './applicationStatus.constants.js';
import { AuditEntry } from '../allocation/allocation.model.js';
import { Notification } from '../publication/notification.model.js';
import { ENV } from '../../config/env.js';

export interface TransitionOptions {
  actor: string; // User ID or 'SYSTEM'
  source: StatusChangeSource;
  reason: string;
  internalNotes?: string;
  session?: ClientSession;
  force?: boolean; // SYSADMIN override for non-standard transitions (never allowed for ALLOCATED/WAITLISTED manually)
  ineligibilityReasons?: string[];
  ipAddress?: string;
  notificationTitle?: string;
  notificationMessage?: string;
}

export class ApplicationStatusService {
  private static buildNotificationContent(
    to: ApplicationStatus,
    reason: string,
    customTitle?: string,
    customMessage?: string
  ): { title: string; message: string } {
    if (customTitle && customMessage) {
      return { title: customTitle, message: customMessage };
    }

    const labelMap: Record<ApplicationStatus, { title: string; prefix: string }> = {
      SUBMITTED: { title: 'Application Submitted', prefix: 'Your hostel application was submitted.' },
      UNDER_REVIEW: {
        title: 'Application Under Review',
        prefix: 'Your hostel application has been moved to review by housing staff.',
      },
      ELIGIBLE: {
        title: 'Eligibility Confirmed',
        prefix: 'Your hostel application passed policy eligibility verification.',
      },
      INELIGIBLE: {
        title: 'Eligibility Action Required',
        prefix: 'Your application could not clear automated policy checks.',
      },
      ALLOCATED: {
        title: 'Hostel Room Allocated',
        prefix: 'Your hostel room allocation has been confirmed and published.',
      },
      WAITLISTED: {
        title: 'Placed on Hostel Waitlist',
        prefix: 'You have been placed on the priority waiting list for this allotment round.',
      },
      REJECTED: {
        title: 'Application Not Approved',
        prefix: 'Your hostel application was marked as rejected.',
      },
      WITHDRAWN: {
        title: 'Application Withdrawn',
        prefix: 'Your hostel application has been withdrawn.',
      },
    };

    const meta = labelMap[to];
    return {
      title: customTitle || meta.title,
      message: customMessage || `${meta.prefix} Details: ${reason}`,
    };
  }

  /**
   * Records initial SUBMITTED history & audit log right after creation.
   */
  static async recordInitialSubmission(application: IApplication, studentId: string): Promise<void> {
    const now = application.submittedAt || new Date();
    if (!application.statusHistory || application.statusHistory.length === 0) {
      application.statusHistory = [
        {
          from: null,
          to: 'SUBMITTED',
          changedBy: studentId,
          source: 'STUDENT',
          reason: 'Application submitted by student',
          timestamp: now,
        },
      ];
      await application.save();
    }

    const actorIdValue = Types.ObjectId.isValid(studentId) ? new Types.ObjectId(studentId) : studentId;
    await AuditEntry.create({
      institutionId: ENV.INSTITUTION_ID,
      actorId: actorIdValue,
      action: 'APPLICATION_SUBMITTED',
      targetType: 'Application',
      targetId: application._id,
      beforeState: { status: null },
      afterState: { status: 'SUBMITTED', source: 'STUDENT' },
      reason: 'Application submitted by student',
      timestamp: now,
    });
  }

  /**
   * Central state transition guard.
   * EVERY status change in the system MUST pass through this method.
   * No other service should mutate `application.status` directly.
   */
  static async transition(
    applicationId: string,
    to: ApplicationStatus,
    options: TransitionOptions
  ): Promise<IApplication> {
    const query = Application.findOne({ _id: applicationId, institutionId: ENV.INSTITUTION_ID });
    if (options.session) {
      query.session(options.session);
    }

    const app = await query;
    if (!app) {
      throw { status: 404, message: 'Application not found' };
    }

    const from = app.status;
    if (from === to) {
      throw { status: 400, message: `Application is already in '${to}' status` };
    }

    if (!options.force && !canTransition(from, to)) {
      throw {
        status: 400,
        message: `Invalid status transition from '${from}' to '${to}'`,
      };
    }

    const cleanReason = (options.reason || '').trim();
    if (!cleanReason) {
      throw { status: 400, message: 'A plain-language reason is required for status transitions' };
    }

    const now = new Date();
    const historyEntry: IStatusHistoryEntry = {
      from,
      to,
      changedBy: options.actor,
      source: options.source,
      reason: cleanReason,
      ...(options.internalNotes ? { internalNotes: options.internalNotes.trim() } : {}),
      timestamp: now,
    };

    if (!app.statusHistory) {
      app.statusHistory = [];
    }
    app.statusHistory.push(historyEntry);
    app.status = to;

    if (options.ineligibilityReasons !== undefined) {
      app.ineligibilityReasons = options.ineligibilityReasons;
    } else if (to === 'ELIGIBLE') {
      app.ineligibilityReasons = [];
    }

    await app.save(options.session ? { session: options.session } : undefined);

    const actorIdValue =
      options.actor !== 'SYSTEM' && Types.ObjectId.isValid(options.actor)
        ? new Types.ObjectId(options.actor)
        : options.actor;

    await AuditEntry.create(
      [
        {
          institutionId: ENV.INSTITUTION_ID,
          actorId: actorIdValue,
          action: 'APPLICATION_STATUS_TRANSITION',
          targetType: 'Application',
          targetId: app._id,
          beforeState: { status: from },
          afterState: { status: to, source: options.source, forced: Boolean(options.force) },
          reason: cleanReason,
          ipAddress: options.ipAddress,
          timestamp: now,
        },
      ],
      options.session ? { session: options.session } : {}
    );

    const notifContent = this.buildNotificationContent(
      to,
      cleanReason,
      options.notificationTitle,
      options.notificationMessage
    );

    await Notification.create(
      [
        {
          institutionId: ENV.INSTITUTION_ID,
          userId: app.studentId,
          cycleId: app.cycleId,
          title: notifContent.title,
          message: notifContent.message,
          channel: 'IN_APP',
          isRead: false,
          sentAt: now,
        },
      ],
      options.session ? { session: options.session } : {}
    );

    return app;
  }

  /**
   * Manual status update by authorized housing staff.
   * Forbids direct manual assignment of ALLOCATED or WAITLISTED.
   * Allows non-standard transitions ONLY for SYSADMIN with mandatory reason.
   */
  static async manualStaffUpdate(params: {
    cycleId: string;
    applicationId: string;
    status: ApplicationStatus;
    reason: string;
    internalNotes?: string;
    actorUserId: string;
    actorRole: string;
    ipAddress?: string;
  }): Promise<IApplication> {
    if (FORBIDDEN_MANUAL_STATUSES.includes(params.status)) {
      throw {
        status: 400,
        message: `Cannot manually assign status '${params.status}'. ALLOCATED and WAITLISTED can only be set via draft publication or waitlist promotion.`,
      };
    }

    const app = await Application.findOne({
      _id: params.applicationId,
      cycleId: params.cycleId,
      institutionId: ENV.INSTITUTION_ID,
    });
    if (!app) {
      throw { status: 404, message: 'Application not found for this cycle' };
    }

    if (app.status === params.status) {
      throw { status: 400, message: `Application is already in '${params.status}' status` };
    }

    const isAllowed = canTransition(app.status, params.status);
    const isSysAdmin = params.actorRole === 'SYSADMIN';

    if (!isAllowed && !isSysAdmin) {
      throw {
        status: 400,
        message: `Invalid status transition from '${app.status}' to '${params.status}'. Only SYSADMIN may override transition restrictions.`,
      };
    }

    const updated = await this.transition(app._id.toString(), params.status, {
      actor: params.actorUserId,
      source: 'STAFF',
      reason: params.reason,
      internalNotes: params.internalNotes,
      force: !isAllowed && isSysAdmin,
      ipAddress: params.ipAddress,
      ineligibilityReasons:
        params.status === 'INELIGIBLE' ? [params.reason] : params.status === 'ELIGIBLE' ? [] : undefined,
    });

    return updated;
  }

  /**
   * Bulk update up to 200 applications to UNDER_REVIEW or REJECTED with one shared reason.
   */
  static async bulkStaffUpdate(params: {
    cycleId: string;
    applicationIds: string[];
    status: (typeof BULK_ALLOWED_STAFF_STATUSES)[number];
    reason: string;
    actorUserId: string;
    actorRole: string;
    ipAddress?: string;
  }): Promise<{
    updatedCount: number;
    failedCount: number;
    updatedIds: string[];
    failures: { applicationId: string; message: string }[];
  }> {
    if (params.applicationIds.length > 200) {
      throw { status: 400, message: 'Maximum 200 applications allowed per bulk update call' };
    }

    const updatedIds: string[] = [];
    const failures: { applicationId: string; message: string }[] = [];

    for (const applicationId of params.applicationIds) {
      try {
        await this.manualStaffUpdate({
          cycleId: params.cycleId,
          applicationId,
          status: params.status,
          reason: params.reason,
          actorUserId: params.actorUserId,
          actorRole: params.actorRole,
          ipAddress: params.ipAddress,
        });
        updatedIds.push(applicationId);
      } catch (err: any) {
        failures.push({
          applicationId,
          message: err?.message || 'Transition failed',
        });
      }
    }

    return {
      updatedCount: updatedIds.length,
      failedCount: failures.length,
      updatedIds,
      failures,
    };
  }

  /**
   * Allows a student to withdraw their own application ONLY while the cycle is OPEN
   * and the application is not ALLOCATED.
   */
  static async withdrawByStudent(params: {
    cycleId: string;
    studentId: string;
    applicationId?: string;
    reason?: string;
    ipAddress?: string;
  }): Promise<IApplication> {
    const filter: any = {
      cycleId: params.cycleId,
      institutionId: ENV.INSTITUTION_ID,
    };
    if (params.applicationId) {
      filter._id = params.applicationId;
    } else {
      filter.studentId = params.studentId;
    }

    const app = await Application.findOne(filter);
    if (!app) {
      throw { status: 404, message: 'Application not found for this cycle' };
    }

    if (app.studentId.toString() !== params.studentId) {
      throw { status: 403, message: 'Forbidden: you can only withdraw your own application' };
    }

    const cycle = await AllocationCycle.findOne({ _id: params.cycleId, institutionId: ENV.INSTITUTION_ID });
    if (!cycle) {
      throw { status: 404, message: 'Allocation cycle not found' };
    }

    if (cycle.status !== 'OPEN') {
      throw {
        status: 400,
        message: `Applications can only be withdrawn while the cycle is OPEN (current cycle status: ${cycle.status})`,
      };
    }

    if (app.status === 'ALLOCATED') {
      throw {
        status: 400,
        message: 'Confirmed allocated applications cannot be withdrawn directly by the student',
      };
    }

    if (!canTransition(app.status, 'WITHDRAWN')) {
      throw {
        status: 400,
        message: `Application cannot be withdrawn from '${app.status}' status`,
      };
    }

    return await this.transition(app._id.toString(), 'WITHDRAWN', {
      actor: params.studentId,
      source: 'STUDENT',
      reason: params.reason?.trim() || 'Application withdrawn by student',
      ipAddress: params.ipAddress,
    });
  }

  /**
   * Strips internal staff notes from an application before sending to a student.
   */
  static sanitizeForStudent(app: any): any {
    if (!app) return null;
    const obj = typeof app.toObject === 'function' ? app.toObject() : { ...app };
    if (Array.isArray(obj.statusHistory)) {
      obj.statusHistory = obj.statusHistory.map((entry: any) => {
        const { internalNotes: _omitted, ...safeEntry } = entry;
        return safeEntry;
      });
    }
    return obj;
  }

  /**
   * Backfills missing statusHistory arrays for legacy applications.
   */
  static async backfillMissingHistory(): Promise<number> {
    const legacyApps = await Application.find({
      $or: [{ statusHistory: { $exists: false } }, { statusHistory: { $size: 0 } }],
    });

    let count = 0;
    for (const app of legacyApps) {
      app.statusHistory = [
        {
          from: null,
          to: app.status,
          changedBy: 'SYSTEM',
          source: 'SYSTEM',
          reason: 'Initial status backfilled during migration',
          timestamp: app.submittedAt || new Date(),
        },
      ];
      await app.save();
      count++;
    }
    return count;
  }
}
