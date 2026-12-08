import { Types } from 'mongoose';
import { AllocationCycle, Application, IAllocationCycle, IApplication, CycleStatus } from './cycle.model.js';
import { ApplicationStatusService } from './applicationStatus.service.js';
import { EligibilityService } from '../eligibility/eligibility.service.js';
import { WaitlistEntry, AllocationDraft } from '../allocation/allocation.model.js';
import { User } from '../auth/user.model.js';
import { CreateCycleInput, UpdateCycleInput, ApplyToCycleInput } from './cycle.validation.js';
import { canTransition, APPLICATION_STATUSES } from './applicationStatus.constants.js';
import { ENV } from '../../config/env.js';

export class CycleService {
  // ---- ALLOCATION CYCLES ----
  static async createCycle(data: CreateCycleInput): Promise<IAllocationCycle> {
    const start = new Date(data.windowStart);
    const end = new Date(data.windowEnd);

    if (end <= start) {
      throw { status: 400, message: 'windowEnd must be after windowStart' };
    }

    return await AllocationCycle.create({
      institutionId: ENV.INSTITUTION_ID,
      academicYear: data.academicYear,
      semester: data.semester,
      title: data.title,
      windowStart: start,
      windowEnd: end,
      randomSeed: data.randomSeed ?? 42,
      status: 'DRAFT',
    });
  }

  static async getCycles(status?: CycleStatus): Promise<IAllocationCycle[]> {
    const query: any = { institutionId: ENV.INSTITUTION_ID };
    if (status) query.status = status;
    return await AllocationCycle.find(query).sort({ createdAt: -1 });
  }

  static async getCycleById(id: string): Promise<IAllocationCycle> {
    const cycle = await AllocationCycle.findOne({ _id: id, institutionId: ENV.INSTITUTION_ID });
    if (!cycle) throw { status: 404, message: 'Allocation cycle not found' };
    return cycle;
  }

  static async updateCycleStatus(id: string, status: CycleStatus): Promise<IAllocationCycle> {
    const cycle = await AllocationCycle.findOneAndUpdate(
      { _id: id, institutionId: ENV.INSTITUTION_ID },
      { $set: { status } },
      { new: true }
    );
    if (!cycle) throw { status: 404, message: 'Allocation cycle not found' };
    return cycle;
  }

  static async updateCycle(id: string, data: UpdateCycleInput): Promise<IAllocationCycle> {
    const cycle = await this.getCycleById(id);

    const nextStart = data.windowStart ? new Date(data.windowStart) : cycle.windowStart;
    const nextEnd = data.windowEnd ? new Date(data.windowEnd) : cycle.windowEnd;
    if (nextEnd <= nextStart) {
      throw { status: 400, message: 'windowEnd must be after windowStart' };
    }

    if (data.title !== undefined) cycle.title = data.title;
    if (data.academicYear !== undefined) cycle.academicYear = data.academicYear;
    if (data.semester !== undefined) cycle.semester = data.semester;
    if (data.randomSeed !== undefined) cycle.randomSeed = data.randomSeed;
    if (data.status !== undefined) cycle.status = data.status;
    cycle.windowStart = nextStart;
    cycle.windowEnd = nextEnd;

    await cycle.save();
    return cycle;
  }

  // ---- STUDENT APPLICATION INTAKE ----
  static async submitApplication(
    cycleId: string,
    studentId: string,
    data: ApplyToCycleInput
  ): Promise<IApplication> {
    const cycle = await this.getCycleById(cycleId);

    // Rule: cycle must be OPEN
    const now = new Date();
    if (cycle.status !== 'OPEN' || now < cycle.windowStart || now > cycle.windowEnd) {
      throw { status: 400, message: 'Application window for this cycle is currently closed' };
    }

    // Rule: check if application already exists
    const existing = await Application.findOne({
      cycleId: cycle._id,
      studentId: new Types.ObjectId(studentId),
    });
    if (existing) {
      throw { status: 409, message: 'You have already submitted an application for this cycle' };
    }

    // Create initially as SUBMITTED with initial history
    const application = await Application.create({
      institutionId: ENV.INSTITUTION_ID,
      cycleId: cycle._id,
      studentId: new Types.ObjectId(studentId),
      status: 'SUBMITTED',
      statusHistory: [
        {
          from: null,
          to: 'SUBMITTED',
          changedBy: studentId,
          source: 'STUDENT',
          reason: 'Application submitted by student',
          timestamp: now,
        },
      ],
      cgpa: data.cgpa,
      feeCleared: data.feeCleared,
      disciplinaryHold: data.disciplinaryHold,
      distanceFromCampusKm: data.distanceFromCampusKm,
      isAccessibleRequired: data.isAccessibleRequired,
      ineligibilityReasons: [],
      submittedAt: now,
    });

    await ApplicationStatusService.recordInitialSubmission(application, studentId);

    // Run automated eligibility check and transition SUBMITTED -> ELIGIBLE | INELIGIBLE
    const evaluation = EligibilityService.evaluateApplication(application);
    const targetStatus = evaluation.isEligible ? 'ELIGIBLE' : 'INELIGIBLE';
    const transitionReason = evaluation.isEligible
      ? 'Passed automated eligibility verification (CGPA, distance, fees, and disciplinary checks)'
      : evaluation.reasons.join('; ');

    const updatedApp = await ApplicationStatusService.transition(
      application._id.toString(),
      targetStatus,
      {
        actor: 'SYSTEM',
        source: 'SYSTEM',
        reason: transitionReason,
        ineligibilityReasons: evaluation.reasons,
      }
    );

    // Update applicant count
    await AllocationCycle.findByIdAndUpdate(cycle._id, { $inc: { totalApplicantsCount: 1 } });

    return updatedApp;
  }

  static async getStudentApplication(cycleId: string, studentId: string): Promise<any | null> {
    const app = await Application.findOne({
      cycleId,
      studentId,
      institutionId: ENV.INSTITUTION_ID,
    }).populate('cycleId', 'title academicYear semester status windowStart windowEnd');

    if (!app) return null;

    const sanitized = ApplicationStatusService.sanitizeForStudent(app);
    const cycleObj: any = sanitized.cycleId;
    const cycleIsOpen = cycleObj?.status === 'OPEN';

    let waitlistRank: number | undefined;
    let waitlistStatus: string | undefined;

    if (sanitized.status === 'WAITLISTED') {
      const publishedDraft = await AllocationDraft.findOne({
        cycleId,
        institutionId: ENV.INSTITUTION_ID,
        status: 'PUBLISHED',
      }).sort({ draftNumber: -1, createdAt: -1 });

      if (publishedDraft) {
        const wl = await WaitlistEntry.findOne({
          draftId: publishedDraft._id,
          studentId,
        });
        if (wl) {
          waitlistRank = wl.rank;
          waitlistStatus = wl.status;
        }
      }
    }

    return {
      ...sanitized,
      waitlistRank,
      waitlistStatus,
      canWithdraw: Boolean(
        cycleIsOpen && sanitized.status !== 'ALLOCATED' && canTransition(sanitized.status, 'WITHDRAWN')
      ),
    };
  }

  static async getApplicationByIdForActor(
    cycleId: string,
    applicationId: string,
    actorUserId: string,
    actorRole: string
  ): Promise<any> {
    const app = await Application.findOne({
      _id: applicationId,
      cycleId,
      institutionId: ENV.INSTITUTION_ID,
    })
      .populate('studentId', 'fullName registrationNumber email gender department yearOfStudy')
      .populate('cycleId', 'title academicYear semester status windowStart windowEnd');

    if (!app) {
      throw { status: 404, message: 'Application not found' };
    }

    if (actorRole === 'STUDENT') {
      const ownerId = (app.studentId as any)?._id?.toString() || app.studentId.toString();
      if (ownerId !== actorUserId) {
        throw { status: 403, message: 'Forbidden: you cannot access another student\'s application' };
      }
      return ApplicationStatusService.sanitizeForStudent(app);
    }

    return app;
  }

  static async getApplicationsForCycle(
    cycleId: string,
    options?: { status?: string; search?: string; page?: number; limit?: number }
  ): Promise<{
    applications: IApplication[];
    meta: {
      total: number;
      page: number;
      limit: number;
      totalPages: number;
      statusCounts: Record<string, number>;
    };
  }> {
    const baseFilter: any = { cycleId, institutionId: ENV.INSTITUTION_ID };
    const query: any = { ...baseFilter };

    if (options?.status && options.status !== 'ALL') {
      query.status = options.status;
    }

    if (options?.search && options.search.trim()) {
      const escaped = options.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      const matchingUsers = await User.find(
        {
          institutionId: ENV.INSTITUTION_ID,
          $or: [{ fullName: regex }, { registrationNumber: regex }],
        },
        { _id: 1 }
      ).lean();
      query.studentId = { $in: matchingUsers.map((u) => u._id) };
    }

    const page = Math.max(1, options?.page || 1);
    const limit = Math.min(200, Math.max(1, options?.limit || 50));
    const skip = (page - 1) * limit;

    const [applications, total, rawCounts] = await Promise.all([
      Application.find(query)
        .populate('studentId', 'fullName registrationNumber email gender department yearOfStudy')
        .sort({ updatedAt: -1, submittedAt: 1 })
        .skip(skip)
        .limit(limit),
      Application.countDocuments(query),
      Application.aggregate([
        { $match: { cycleId: new Types.ObjectId(cycleId), institutionId: ENV.INSTITUTION_ID } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
    ]);

    const statusCounts: Record<string, number> = { ALL: 0 };
    for (const s of APPLICATION_STATUSES) {
      statusCounts[s] = 0;
    }
    for (const row of rawCounts) {
      statusCounts[row._id] = row.count;
      statusCounts.ALL += row.count;
    }

    return {
      applications,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        statusCounts,
      },
    };
  }
}
