import mongoose, { Types } from 'mongoose';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from './app.js';
import { ENV } from './config/env.js';
import {
  APPLICATION_STATUSES,
  ALLOWED_STATUS_TRANSITIONS,
  canTransition,
  getAllowedNextStatuses,
} from './modules/cycle/applicationStatus.constants.js';
import { ApplicationStatusService } from './modules/cycle/applicationStatus.service.js';
import { AllocationEngineService } from './modules/allocation/allocation.service.js';
import { PublicationService } from './modules/publication/publication.service.js';
import { WardenService } from './modules/warden/warden.service.js';
import { AllocationCycle, Application } from './modules/cycle/cycle.model.js';
import {
  AllocationDraft,
  AuditEntry,
  DraftAssignment,
  WaitlistEntry,
} from './modules/allocation/allocation.model.js';
import { Notification } from './modules/publication/notification.model.js';
import { Bed, Block, Hostel, Room } from './modules/inventory/inventory.model.js';
import { User } from './modules/auth/user.model.js';

const TEST_INSTITUTION_ID = 'inst_status_tracking_test_01';

function makeToken(userId: string, role: string, registrationNumber: string) {
  return jwt.sign({ userId, role, registrationNumber }, ENV.JWT_SECRET, { expiresIn: '1h' });
}

describe('Application Status State Machine & Tracking Tests', () => {
  const app = createApp();

  describe('Unit Tests: canTransition & Allowed Transition Map', () => {
    it('allows valid non-terminal transitions defined in ALLOWED_STATUS_TRANSITIONS', () => {
      expect(canTransition('SUBMITTED', 'UNDER_REVIEW')).toBe(true);
      expect(canTransition('SUBMITTED', 'ELIGIBLE')).toBe(true);
      expect(canTransition('SUBMITTED', 'INELIGIBLE')).toBe(true);
      expect(canTransition('SUBMITTED', 'WITHDRAWN')).toBe(true);
      expect(canTransition('SUBMITTED', 'REJECTED')).toBe(true);

      expect(canTransition('UNDER_REVIEW', 'ELIGIBLE')).toBe(true);
      expect(canTransition('UNDER_REVIEW', 'INELIGIBLE')).toBe(true);
      expect(canTransition('UNDER_REVIEW', 'REJECTED')).toBe(true);

      expect(canTransition('INELIGIBLE', 'UNDER_REVIEW')).toBe(true);
      expect(canTransition('INELIGIBLE', 'REJECTED')).toBe(true);

      expect(canTransition('ELIGIBLE', 'ALLOCATED')).toBe(true);
      expect(canTransition('ELIGIBLE', 'WAITLISTED')).toBe(true);
      expect(canTransition('ELIGIBLE', 'WITHDRAWN')).toBe(true);
      expect(canTransition('ELIGIBLE', 'REJECTED')).toBe(true);

      expect(canTransition('WAITLISTED', 'ALLOCATED')).toBe(true);
      expect(canTransition('WAITLISTED', 'WITHDRAWN')).toBe(true);
    });

    it('forbids invalid transitions, self-transitions, and transitions out of terminal states', () => {
      for (const s of APPLICATION_STATUSES) {
        expect(canTransition(s, s)).toBe(false);
      }

      expect(canTransition('SUBMITTED', 'ALLOCATED')).toBe(false);
      expect(canTransition('SUBMITTED', 'WAITLISTED')).toBe(false);
      expect(canTransition('INELIGIBLE', 'ALLOCATED')).toBe(false);
      expect(canTransition('WAITLISTED', 'REJECTED')).toBe(false);

      // Terminal states have empty allowed transitions
      expect(ALLOWED_STATUS_TRANSITIONS.ALLOCATED).toEqual([]);
      expect(ALLOWED_STATUS_TRANSITIONS.REJECTED).toEqual([]);
      expect(ALLOWED_STATUS_TRANSITIONS.WITHDRAWN).toEqual([]);

      expect(canTransition('ALLOCATED', 'SUBMITTED')).toBe(false);
      expect(canTransition('ALLOCATED', 'WITHDRAWN')).toBe(false);
      expect(canTransition('REJECTED', 'ELIGIBLE')).toBe(false);
      expect(canTransition('WITHDRAWN', 'ELIGIBLE')).toBe(false);
    });

    it('getAllowedNextStatuses excludes ALLOCATED and WAITLISTED for manual staff UI', () => {
      const staffNext = getAllowedNextStatuses('ELIGIBLE', false);
      expect(staffNext).not.toContain('ALLOCATED');
      expect(staffNext).not.toContain('WAITLISTED');
      expect(staffNext).toContain('UNDER_REVIEW');
      expect(staffNext).toContain('REJECTED');

      const sysAdminNext = getAllowedNextStatuses('REJECTED', true);
      expect(sysAdminNext).toContain('UNDER_REVIEW');
      expect(sysAdminNext).not.toContain('ALLOCATED');
      expect(sysAdminNext).not.toContain('WAITLISTED');
    });
  });

  describe('Integration Tests: Status Lifecycle, RBAC, Publication & Withdrawal', () => {
    let student1Id: Types.ObjectId;
    let student2Id: Types.ObjectId;
    let wardenId: Types.ObjectId;
    let sysAdminId: Types.ObjectId;
    let student1Token: string;
    let student2Token: string;
    let wardenToken: string;
    let sysAdminToken: string;

    let openCycleId: string;
    let closedCycleId: string;
    let app1Id: string;
    let app2Id: string;
    let hostelId: Types.ObjectId;
    let bed1Id: Types.ObjectId;
    let bed2Id: Types.ObjectId;

    beforeAll(async () => {
      (ENV as any).INSTITUTION_ID = TEST_INSTITUTION_ID;

      const testMongoUri =
        process.env.MONGODB_TEST_URI ||
        process.env.MONGODB_URI ||
        'mongodb://localhost:27017/hostel_allocation_test';

      if (mongoose.connection.readyState === 0) {
        await mongoose.connect(testMongoUri);
      }

      await Promise.all([
        User.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
        Hostel.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
        Block.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
        Room.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
        Bed.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
        AllocationCycle.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
        Application.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
        AllocationDraft.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
        DraftAssignment.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
        WaitlistEntry.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
        AuditEntry.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
        Notification.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
      ]);

      const [s1, s2, warden, sysadmin] = await Promise.all([
        User.create({
          institutionId: TEST_INSTITUTION_ID,
          registrationNumber: 'ST_STATUS_01',
          email: 'status01@test.edu',
          passwordHash: 'hash',
          fullName: 'Student Status One',
          gender: 'MALE',
          role: 'STUDENT',
        }),
        User.create({
          institutionId: TEST_INSTITUTION_ID,
          registrationNumber: 'ST_STATUS_02',
          email: 'status02@test.edu',
          passwordHash: 'hash',
          fullName: 'Student Status Two',
          gender: 'MALE',
          role: 'STUDENT',
        }),
        User.create({
          institutionId: TEST_INSTITUTION_ID,
          registrationNumber: 'WARDEN_ST_01',
          email: 'warden.status@test.edu',
          passwordHash: 'hash',
          fullName: 'Warden Reviewer',
          gender: 'MALE',
          role: 'WARDEN',
        }),
        User.create({
          institutionId: TEST_INSTITUTION_ID,
          registrationNumber: 'SYSADMIN_ST_01',
          email: 'sysadmin.status@test.edu',
          passwordHash: 'hash',
          fullName: 'SysAdmin Override',
          gender: 'OTHER',
          role: 'SYSADMIN',
        }),
      ]);

      student1Id = s1._id as Types.ObjectId;
      student2Id = s2._id as Types.ObjectId;
      wardenId = warden._id as Types.ObjectId;
      sysAdminId = sysadmin._id as Types.ObjectId;

      student1Token = makeToken(student1Id.toString(), 'STUDENT', s1.registrationNumber);
      student2Token = makeToken(student2Id.toString(), 'STUDENT', s2.registrationNumber);
      wardenToken = makeToken(wardenId.toString(), 'WARDEN', warden.registrationNumber);
      sysAdminToken = makeToken(sysAdminId.toString(), 'SYSADMIN', sysadmin.registrationNumber);

      // Inventory with 1 bed initially vacant (plus 1 spare vacant bed for waitlist promotion test)
      const hostel = await Hostel.create({
        institutionId: TEST_INSTITUTION_ID,
        name: 'Status Test Boys Hall',
        code: 'ST-BH',
        gender: 'MALE',
        totalCapacity: 2,
        isActive: true,
      });
      hostelId = hostel._id as Types.ObjectId;

      const block = await Block.create({
        institutionId: TEST_INSTITUTION_ID,
        hostelId,
        name: 'Block A',
        code: 'BA',
        floorsCount: 1,
      });

      const room = await Room.create({
        institutionId: TEST_INSTITUTION_ID,
        hostelId,
        blockId: block._id,
        roomNumber: '101',
        floor: 1,
        roomType: 'DOUBLE',
        capacity: 2,
        isAccessible: true,
      });

      // Only bed1 is VACANT initially so 1 student gets allocated and 1 gets waitlisted!
      const [b1, b2] = await Promise.all([
        Bed.create({
          institutionId: TEST_INSTITUTION_ID,
          roomId: room._id,
          hostelId,
          bedLabel: 'A',
          status: 'VACANT',
        }),
        Bed.create({
          institutionId: TEST_INSTITUTION_ID,
          roomId: room._id,
          hostelId,
          bedLabel: 'B',
          status: 'MAINTENANCE',
        }),
      ]);
      bed1Id = b1._id as Types.ObjectId;
      bed2Id = b2._id as Types.ObjectId;

      const [openCycle, closedCycle] = await Promise.all([
        AllocationCycle.create({
          institutionId: TEST_INSTITUTION_ID,
          academicYear: '2026-2027',
          semester: 1,
          title: 'Open Status Test Cycle',
          windowStart: new Date(Date.now() - 86400000),
          windowEnd: new Date(Date.now() + 86400000 * 7),
          status: 'OPEN',
          randomSeed: 42,
        }),
        AllocationCycle.create({
          institutionId: TEST_INSTITUTION_ID,
          academicYear: '2025-2026',
          semester: 2,
          title: 'Closed Status Test Cycle',
          windowStart: new Date(Date.now() - 86400000 * 10),
          windowEnd: new Date(Date.now() - 86400000),
          status: 'CLOSED',
          randomSeed: 42,
        }),
      ]);

      openCycleId = (openCycle._id as Types.ObjectId).toString();
      closedCycleId = (closedCycle._id as Types.ObjectId).toString();

      // Seed direct applications in SUBMITTED status for warden workflow tests
      const [a1, a2] = await Promise.all([
        Application.create({
          institutionId: TEST_INSTITUTION_ID,
          cycleId: openCycle._id,
          studentId: student1Id,
          status: 'SUBMITTED',
          statusHistory: [
            {
              from: null,
              to: 'SUBMITTED',
              changedBy: student1Id.toString(),
              source: 'STUDENT',
              reason: 'Initial submission',
              timestamp: new Date(),
            },
          ],
          cgpa: 9.2,
          feeCleared: true,
          disciplinaryHold: false,
          distanceFromCampusKm: 150,
        }),
        Application.create({
          institutionId: TEST_INSTITUTION_ID,
          cycleId: openCycle._id,
          studentId: student2Id,
          status: 'SUBMITTED',
          statusHistory: [
            {
              from: null,
              to: 'SUBMITTED',
              changedBy: student2Id.toString(),
              source: 'STUDENT',
              reason: 'Initial submission',
              timestamp: new Date(),
            },
          ],
          cgpa: 8.1,
          feeCleared: true,
          disciplinaryHold: false,
          distanceFromCampusKm: 80,
        }),
      ]);

      app1Id = (a1._id as Types.ObjectId).toString();
      app2Id = (a2._id as Types.ObjectId).toString();
    }, 30000);

    afterAll(async () => {
      await Promise.all([
        User.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
        Hostel.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
        Block.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
        Room.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
        Bed.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
        AllocationCycle.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
        Application.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
        AllocationDraft.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
        DraftAssignment.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
        WaitlistEntry.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
        AuditEntry.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
        Notification.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
      ]);
      await mongoose.disconnect();
    });

    it('(a) student cannot update status (403) and cannot read another student application (403)', async () => {
      const patchRes = await request(app)
        .patch(`/api/v1/cycles/${openCycleId}/applications/${app1Id}/status`)
        .set('Authorization', `Bearer ${student1Token}`)
        .send({ status: 'UNDER_REVIEW', reason: 'Attempting unauthorized escalation' });
      expect(patchRes.status).toBe(403);

      // Student 2 tries to read Student 1's application by ID
      const readOtherRes = await request(app)
        .get(`/api/v1/cycles/${openCycleId}/applications/${app1Id}`)
        .set('Authorization', `Bearer ${student2Token}`);
      expect(readOtherRes.status).toBe(403);

      // Student 1 can read own application
      const readOwnRes = await request(app)
        .get(`/api/v1/cycles/${openCycleId}/applications/${app1Id}`)
        .set('Authorization', `Bearer ${student1Token}`);
      expect(readOwnRes.status).toBe(200);
      expect(readOwnRes.body.data.status).toBe('SUBMITTED');
    });

    it('(b) warden can move SUBMITTED -> UNDER_REVIEW with valid reason, and fails (400) without valid reason', async () => {
      const noReasonRes = await request(app)
        .patch(`/api/v1/cycles/${openCycleId}/applications/${app1Id}/status`)
        .set('Authorization', `Bearer ${wardenToken}`)
        .send({ status: 'UNDER_REVIEW', reason: 'too short' });
      expect(noReasonRes.status).toBe(400);

      const validRes = await request(app)
        .patch(`/api/v1/cycles/${openCycleId}/applications/${app1Id}/status`)
        .set('Authorization', `Bearer ${wardenToken}`)
        .send({
          status: 'UNDER_REVIEW',
          reason: 'Reviewing permanent address distance certificate submitted by student',
          internalNotes: 'Staff private verification note XYZ',
        });
      expect(validRes.status).toBe(200);
      expect(validRes.body.data.status).toBe('UNDER_REVIEW');

      // Student view must strip internalNotes
      const studentViewRes = await request(app)
        .get(`/api/v1/cycles/${openCycleId}/my-application`)
        .set('Authorization', `Bearer ${student1Token}`);
      expect(studentViewRes.status).toBe(200);
      expect(studentViewRes.body.data.status).toBe('UNDER_REVIEW');
      expect(JSON.stringify(studentViewRes.body.data)).not.toContain('Staff private verification note XYZ');

      // Verify history + audit log created
      const auditCount = await AuditEntry.countDocuments({
        institutionId: TEST_INSTITUTION_ID,
        action: 'APPLICATION_STATUS_TRANSITION',
        targetId: new Types.ObjectId(app1Id),
      });
      expect(auditCount).toBeGreaterThanOrEqual(1);
    });

    it('(c) warden cannot set ALLOCATED or WAITLISTED directly (400)', async () => {
      const allocRes = await request(app)
        .patch(`/api/v1/cycles/${openCycleId}/applications/${app1Id}/status`)
        .set('Authorization', `Bearer ${wardenToken}`)
        .send({
          status: 'ALLOCATED',
          reason: 'Trying to bypass draft publication governance rule',
        });
      expect([400, 403]).toContain(allocRes.status);

      const waitRes = await request(app)
        .patch(`/api/v1/cycles/${openCycleId}/applications/${app1Id}/status`)
        .set('Authorization', `Bearer ${wardenToken}`)
        .send({
          status: 'WAITLISTED',
          reason: 'Trying to manually set waitlist status without draft',
        });
      expect([400, 403]).toContain(waitRes.status);
    });

    it('(f) student withdraw works ONLY while cycle is OPEN and not ALLOCATED', async () => {
      // Closed cycle application cannot be withdrawn
      const closedApp = await Application.create({
        institutionId: TEST_INSTITUTION_ID,
        cycleId: new Types.ObjectId(closedCycleId),
        studentId: student1Id,
        status: 'ELIGIBLE',
        statusHistory: [
          {
            from: null,
            to: 'ELIGIBLE',
            changedBy: 'SYSTEM',
            source: 'SYSTEM',
            reason: 'Test setup',
            timestamp: new Date(),
          },
        ],
        cgpa: 9.0,
        feeCleared: true,
        disciplinaryHold: false,
        distanceFromCampusKm: 100,
      });

      const closedWithdrawRes = await request(app)
        .post(`/api/v1/cycles/${closedCycleId}/my-application/withdraw`)
        .set('Authorization', `Bearer ${student1Token}`)
        .send({ reason: 'Trying to withdraw after close' });
      expect(closedWithdrawRes.status).toBe(400);

      // Clean up closed app before testing open cycle withdraw + SYSADMIN restore
      await Application.deleteOne({ _id: closedApp._id });

      // Bulk update app2 to UNDER_REVIEW first, then test withdraw on OPEN cycle for app2
      const bulkRes = await request(app)
        .post(`/api/v1/cycles/${openCycleId}/applications/bulk-status`)
        .set('Authorization', `Bearer ${wardenToken}`)
        .send({
          applicationIds: [app2Id],
          status: 'UNDER_REVIEW',
          reason: 'Batch review for hostel intake verification round 1',
        });
      expect(bulkRes.status).toBe(200);
      expect(bulkRes.body.data.updatedCount).toBe(1);

      // Student 2 withdraws while cycle is OPEN
      const withdrawRes = await request(app)
        .post(`/api/v1/cycles/${openCycleId}/my-application/withdraw`)
        .set('Authorization', `Bearer ${student2Token}`)
        .send({ reason: 'Opting out temporarily' });
      expect(withdrawRes.status).toBe(200);
      expect(withdrawRes.body.data.status).toBe('WITHDRAWN');

      // Warden cannot override terminal WITHDRAWN -> ELIGIBLE (400)
      const wardenRestoreRes = await request(app)
        .patch(`/api/v1/cycles/${openCycleId}/applications/${app2Id}/status`)
        .set('Authorization', `Bearer ${wardenToken}`)
        .send({
          status: 'ELIGIBLE',
          reason: 'Non-sysadmin cannot revert terminal state',
        });
      expect(wardenRestoreRes.status).toBe(400);

      // SYSADMIN CAN force override terminal WITHDRAWN -> ELIGIBLE with reason
      const sysAdminRestoreRes = await request(app)
        .patch(`/api/v1/cycles/${openCycleId}/applications/${app2Id}/status`)
        .set('Authorization', `Bearer ${sysAdminToken}`)
        .send({
          status: 'ELIGIBLE',
          reason: 'Student submitted verified reinstatement request at Dean desk',
        });
      expect(sysAdminRestoreRes.status).toBe(200);
      expect(sysAdminRestoreRes.body.data.status).toBe('ELIGIBLE');
    });

    it('(d, e, g) before publishing student does NOT see ALLOCATED/WAITLISTED; publishing transitions to ALLOCATED/WAITLISTED with history, audit log, notifications & supports waitlist promotion', async () => {
      // Move app1 from UNDER_REVIEW -> ELIGIBLE as warden
      const moveEligible = await request(app)
        .patch(`/api/v1/cycles/${openCycleId}/applications/${app1Id}/status`)
        .set('Authorization', `Bearer ${wardenToken}`)
        .send({
          status: 'ELIGIBLE',
          reason: 'Distance proof verified and approved by warden desk',
        });
      expect(moveEligible.status).toBe(200);

      // Run allocation engine (creates DRAFT, assigns student1 to bed1 and student2 to waitlist)
      const allocRes = await AllocationEngineService.runAllocation(openCycleId, 42);
      const draftId = (allocRes.draft._id as Types.ObjectId).toString();
      expect(allocRes.assignedCount).toBe(1);
      expect(allocRes.waitlistedCount).toBe(1);

      // Approve draft (still NOT published)
      await WardenService.reviewDraft(draftId, wardenId.toString(), { status: 'APPROVED' });

      // (e) BEFORE publishing: student-visible statuses MUST NOT be ALLOCATED or WAITLISTED
      const prePub1 = await request(app)
        .get(`/api/v1/cycles/${openCycleId}/my-application`)
        .set('Authorization', `Bearer ${student1Token}`);
      const prePub2 = await request(app)
        .get(`/api/v1/cycles/${openCycleId}/my-application`)
        .set('Authorization', `Bearer ${student2Token}`);

      expect(prePub1.body.data.status).toBe('ELIGIBLE');
      expect(prePub2.body.data.status).toBe('ELIGIBLE');

      // (d) Publish approved draft atomically
      const pubResult = await PublicationService.publishDraft(
        draftId,
        wardenId.toString(),
        'Final cycle publication'
      );
      expect(pubResult.bedsUpdated).toBe(1);

      // Check post-publish student-visible statuses, statusHistory, notifications, and audit logs
      const postPub1 = await request(app)
        .get(`/api/v1/cycles/${openCycleId}/my-application`)
        .set('Authorization', `Bearer ${student1Token}`);
      const postPub2 = await request(app)
        .get(`/api/v1/cycles/${openCycleId}/my-application`)
        .set('Authorization', `Bearer ${student2Token}`);

      expect(postPub1.body.data.status).toBe('ALLOCATED');
      expect(postPub2.body.data.status).toBe('WAITLISTED');
      expect(postPub2.body.data.waitlistRank).toBe(1);

      // Student 1 cannot withdraw once ALLOCATED
      const allocWithdrawRes = await request(app)
        .post(`/api/v1/cycles/${openCycleId}/my-application/withdraw`)
        .set('Authorization', `Bearer ${student1Token}`)
        .send({});
      expect(allocWithdrawRes.status).toBe(400);

      // (g) Every transition wrote statusHistory + AuditEntry + Notification
      const [app1Doc, app2Doc, notif1Count, notif2Count, audit1Count, audit2Count] = await Promise.all([
        Application.findById(app1Id),
        Application.findById(app2Id),
        Notification.countDocuments({ userId: student1Id, cycleId: openCycleId }),
        Notification.countDocuments({ userId: student2Id, cycleId: openCycleId }),
        AuditEntry.countDocuments({ targetId: new Types.ObjectId(app1Id), action: 'APPLICATION_STATUS_TRANSITION' }),
        AuditEntry.countDocuments({ targetId: new Types.ObjectId(app2Id), action: 'APPLICATION_STATUS_TRANSITION' }),
      ]);

      expect(app1Doc?.statusHistory.some((h) => h.to === 'ALLOCATED' && h.source === 'SYSTEM')).toBe(true);
      expect(app2Doc?.statusHistory.some((h) => h.to === 'WAITLISTED' && h.source === 'SYSTEM')).toBe(true);
      expect(notif1Count).toBeGreaterThanOrEqual(1);
      expect(notif2Count).toBeGreaterThanOrEqual(1);
      expect(audit1Count).toBeGreaterThanOrEqual(3);
      expect(audit2Count).toBeGreaterThanOrEqual(4);

      // Waitlist promotion: make bed2 VACANT and promote student2 from WAITLISTED -> ALLOCATED
      await Bed.findByIdAndUpdate(bed2Id, { $set: { status: 'VACANT' } });
      await WardenService.promoteNextWaitlistStudent(
        openCycleId,
        draftId,
        bed2Id.toString(),
        wardenId.toString(),
        'Room bed opened after maintenance clearance'
      );

      const promotedApp2 = await Application.findById(app2Id);
      expect(promotedApp2?.status).toBe('ALLOCATED');
      const lastEntry = promotedApp2?.statusHistory[promotedApp2.statusHistory.length - 1];
      expect(lastEntry?.from).toBe('WAITLISTED');
      expect(lastEntry?.to).toBe('ALLOCATED');
      expect(lastEntry?.source).toBe('SYSTEM');

      // Mark notifications as read removes them from GET /publication/notifications
      const listBeforeRes = await request(app)
        .get('/api/v1/publication/notifications')
        .set('Authorization', `Bearer ${student1Token}`);
      expect(listBeforeRes.status).toBe(200);
      expect(listBeforeRes.body.data.length).toBeGreaterThanOrEqual(2);
      const targetNotifId = listBeforeRes.body.data[0]._id;

      // Cross-user mark-as-read must return 404
      const crossReadRes = await request(app)
        .patch(`/api/v1/publication/notifications/${targetNotifId}/read`)
        .set('Authorization', `Bearer ${student2Token}`);
      expect(crossReadRes.status).toBe(404);

      // Student 1 marks one notification read -> removed from unread list
      const singleReadRes = await request(app)
        .patch(`/api/v1/publication/notifications/${targetNotifId}/read`)
        .set('Authorization', `Bearer ${student1Token}`);
      expect(singleReadRes.status).toBe(200);
      expect(singleReadRes.body.data.isRead).toBe(true);

      const listAfterSingleRes = await request(app)
        .get('/api/v1/publication/notifications')
        .set('Authorization', `Bearer ${student1Token}`);
      expect(listAfterSingleRes.body.data.some((n: any) => n._id === targetNotifId)).toBe(false);

      // Mark all read clears remaining notifications for Student 1 only
      const readAllRes = await request(app)
        .patch('/api/v1/publication/notifications/read-all')
        .set('Authorization', `Bearer ${student1Token}`);
      expect(readAllRes.status).toBe(200);

      const listAfterAllRes = await request(app)
        .get('/api/v1/publication/notifications')
        .set('Authorization', `Bearer ${student1Token}`);
      expect(listAfterAllRes.body.data).toHaveLength(0);

      const student2ListRes = await request(app)
        .get('/api/v1/publication/notifications')
        .set('Authorization', `Bearer ${student2Token}`);
      expect(student2ListRes.body.data.length).toBeGreaterThanOrEqual(1);
    }, 30000);
  });
});
