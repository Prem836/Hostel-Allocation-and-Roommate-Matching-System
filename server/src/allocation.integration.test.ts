import mongoose, { Types } from 'mongoose';
import { AllocationEngineService } from './modules/allocation/allocation.service.js';
import { PublicationService } from './modules/publication/publication.service.js';
import {
  AllocationDraft,
  DraftAssignment,
  WaitlistEntry,
  Preference,
  CompatibilityResponse,
} from './modules/allocation/allocation.model.js';
import { Application, AllocationCycle } from './modules/cycle/cycle.model.js';
import { Bed, Room, Hostel, Block } from './modules/inventory/inventory.model.js';
import { User } from './modules/auth/user.model.js';
import { ENV } from './config/env.js';

const TEST_INSTITUTION_ID = 'inst_integration_test_01';

describe('Allocation Engine Integration Tests (Real Database Invariants)', () => {
  let cycleId: string;
  let maleHostelId: Types.ObjectId;
  let femaleHostelId: Types.ObjectId;
  let accessibleRoomId: Types.ObjectId;
  let standardRoomId: Types.ObjectId;
  let testDraftId: string;

  beforeAll(async () => {
    // Override institution ID for clean isolation
    (ENV as any).INSTITUTION_ID = TEST_INSTITUTION_ID;

    const testMongoUri =
      process.env.MONGODB_TEST_URI ||
      process.env.MONGODB_URI ||
      'mongodb://localhost:27017/hostel_allocation_test';

    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(testMongoUri);
    }

    // Clean up any stale records from previous runs
    await Promise.all([
      User.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
      Hostel.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
      Block.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
      Room.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
      Bed.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
      AllocationCycle.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
      Application.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
      Preference.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
      CompatibilityResponse.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
      AllocationDraft.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
      DraftAssignment.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
      WaitlistEntry.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
    ]);

    // 1. Seed Hostels (BH-1: MALE, GH-1: FEMALE)
    const [bh1, gh1] = await Promise.all([
      Hostel.create({
        institutionId: TEST_INSTITUTION_ID,
        name: 'Boys Residence 1',
        code: 'BH-1',
        gender: 'MALE',
        totalCapacity: 4,
        isActive: true,
      }),
      Hostel.create({
        institutionId: TEST_INSTITUTION_ID,
        name: 'Girls Residence 1',
        code: 'GH-1',
        gender: 'FEMALE',
        totalCapacity: 2,
        isActive: true,
      }),
    ]);
    maleHostelId = bh1._id as Types.ObjectId;
    femaleHostelId = gh1._id as Types.ObjectId;

    // 2. Seed Blocks
    const [bBlock, gBlock] = await Promise.all([
      Block.create({
        institutionId: TEST_INSTITUTION_ID,
        hostelId: maleHostelId,
        name: 'Block A',
        code: 'BA',
        floorsCount: 2,
      }),
      Block.create({
        institutionId: TEST_INSTITUTION_ID,
        hostelId: femaleHostelId,
        name: 'Block A',
        code: 'GA',
        floorsCount: 1,
      }),
    ]);

    // 3. Seed Rooms:
    // Room 101: Ground floor, Accessible, Capacity 2 in BH-1
    // Room 201: Second floor, Not accessible, Capacity 2 in BH-1
    // Room 102: Ground floor, Accessible, Capacity 2 in GH-1
    const [r101, r201, r102] = await Promise.all([
      Room.create({
        institutionId: TEST_INSTITUTION_ID,
        hostelId: maleHostelId,
        blockId: bBlock._id,
        roomNumber: '101',
        floor: 1,
        roomType: 'DOUBLE',
        capacity: 2,
        isAccessible: true,
      }),
      Room.create({
        institutionId: TEST_INSTITUTION_ID,
        hostelId: maleHostelId,
        blockId: bBlock._id,
        roomNumber: '201',
        floor: 2,
        roomType: 'DOUBLE',
        capacity: 2,
        isAccessible: false,
      }),
      Room.create({
        institutionId: TEST_INSTITUTION_ID,
        hostelId: femaleHostelId,
        blockId: gBlock._id,
        roomNumber: '102',
        floor: 1,
        roomType: 'DOUBLE',
        capacity: 2,
        isAccessible: true,
      }),
    ]);
    accessibleRoomId = r101._id as Types.ObjectId;
    standardRoomId = r201._id as Types.ObjectId;

    // 4. Seed Beds: 4 in BH-1, 2 in GH-1 (Total 6 vacant beds)
    await Bed.create([
      { institutionId: TEST_INSTITUTION_ID, roomId: r101._id, hostelId: maleHostelId, bedLabel: 'A', status: 'VACANT' },
      { institutionId: TEST_INSTITUTION_ID, roomId: r101._id, hostelId: maleHostelId, bedLabel: 'B', status: 'VACANT' },
      { institutionId: TEST_INSTITUTION_ID, roomId: r201._id, hostelId: maleHostelId, bedLabel: 'A', status: 'VACANT' },
      { institutionId: TEST_INSTITUTION_ID, roomId: r201._id, hostelId: maleHostelId, bedLabel: 'B', status: 'VACANT' },
      { institutionId: TEST_INSTITUTION_ID, roomId: r102._id, hostelId: femaleHostelId, bedLabel: 'A', status: 'VACANT' },
      { institutionId: TEST_INSTITUTION_ID, roomId: r102._id, hostelId: femaleHostelId, bedLabel: 'B', status: 'VACANT' },
    ]);

    // 5. Seed Allocation Cycle
    const cycle = await AllocationCycle.create({
      institutionId: TEST_INSTITUTION_ID,
      academicYear: '2026-2027',
      semester: 1,
      title: 'Integration Test Allotment Round',
      windowStart: new Date(),
      windowEnd: new Date(Date.now() + 86400000 * 7),
      status: 'OPEN',
      randomSeed: 42,
    });
    cycleId = (cycle._id as Types.ObjectId).toString();

    // 6. Seed 8 Students (5 MALE, 2 FEMALE, 1 OTHER)
    // Male 1 needs accessible accommodation
    const studentData = [
      { reg: 'TEST_M_ACC', name: 'Male Accessible', gender: 'MALE', isAccessible: true, cgpa: 9.5, distance: 300 },
      { reg: 'TEST_M_2', name: 'Male Two', gender: 'MALE', isAccessible: false, cgpa: 9.0, distance: 200 },
      { reg: 'TEST_M_3', name: 'Male Three', gender: 'MALE', isAccessible: false, cgpa: 8.5, distance: 150 },
      { reg: 'TEST_M_4', name: 'Male Four', gender: 'MALE', isAccessible: false, cgpa: 8.0, distance: 100 },
      { reg: 'TEST_M_5', name: 'Male Five', gender: 'MALE', isAccessible: false, cgpa: 7.0, distance: 50 },
      { reg: 'TEST_F_1', name: 'Female One', gender: 'FEMALE', isAccessible: false, cgpa: 9.2, distance: 250 },
      { reg: 'TEST_F_2', name: 'Female Two', gender: 'FEMALE', isAccessible: false, cgpa: 8.8, distance: 180 },
      { reg: 'TEST_O_1', name: 'Other One', gender: 'OTHER', isAccessible: false, cgpa: 9.9, distance: 500 },
    ];

    for (const s of studentData) {
      const user = await User.create({
        institutionId: TEST_INSTITUTION_ID,
        registrationNumber: s.reg,
        email: `${s.reg.toLowerCase()}@test.edu`,
        passwordHash: 'dummy_hash',
        fullName: s.name,
        gender: s.gender,
        role: 'STUDENT',
        isAccessibleNeed: s.isAccessible,
      });

      await Application.create({
        institutionId: TEST_INSTITUTION_ID,
        cycleId,
        studentId: user._id,
        status: 'ELIGIBLE',
        cgpa: s.cgpa,
        feeCleared: true,
        disciplinaryHold: false,
        distanceFromCampusKm: s.distance,
        isAccessibleRequired: s.isAccessible,
      });

      await Preference.create({
        institutionId: TEST_INSTITUTION_ID,
        cycleId,
        studentId: user._id,
        rankedHostelIds: [s.gender === 'FEMALE' ? femaleHostelId : maleHostelId],
        preferredRoomTypes: ['DOUBLE'],
      });

      await CompatibilityResponse.create({
        institutionId: TEST_INSTITUTION_ID,
        cycleId,
        studentId: user._id,
        consentGiven: true,
        encryptedLifestyle: { iv: '000000000000000000000000', ciphertext: '0000', tag: '00000000000000000000000000000000' },
        traitVector: {
          sleepSchedule: 0.8,
          studyHabit: 0.7,
          cleanliness: 0.9,
          noiseTolerance: 0.5,
          smokingTolerance: 0.0,
        },
      });
    }
  }, 30000);

  afterAll(async () => {
    // Clean up test records
    await Promise.all([
      User.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
      Hostel.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
      Block.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
      Room.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
      Bed.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
      AllocationCycle.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
      Application.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
      Preference.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
      CompatibilityResponse.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
      AllocationDraft.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
      DraftAssignment.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
      WaitlistEntry.deleteMany({ institutionId: TEST_INSTITUTION_ID }),
    ]);
    await mongoose.disconnect();
  });

  it('runs AllocationEngineService.runAllocation and verifies all core invariants', async () => {
    const result = await AllocationEngineService.runAllocation(cycleId, 42);
    testDraftId = (result.draft._id as Types.ObjectId).toString();

    expect(result.draft).toBeDefined();
    expect(result.hardConstraintViolations).toBe(0);

    const assignments = await DraftAssignment.find({ draftId: result.draft._id });
    const waitlist = await WaitlistEntry.find({ draftId: result.draft._id }).sort({ rank: 1 });

    // Total available beds = 4 (male) + 2 (female) = 6
    // Total applicants = 8
    expect(assignments.length).toBe(6);
    expect(waitlist.length).toBe(2);

    // Invariant 1: No bed is assigned to more than one student
    const assignedBedIds = assignments.map((a) => a.bedId.toString());
    const uniqueBedIds = new Set(assignedBedIds);
    expect(uniqueBedIds.size).toBe(assignedBedIds.length);

    // Invariant 2: No student is assigned more than once
    const assignedStudentIds = assignments.map((a) => a.studentId.toString());
    const uniqueStudentIds = new Set(assignedStudentIds);
    expect(uniqueStudentIds.size).toBe(assignedStudentIds.length);

    // Invariant 3: No gender-block or accessibility violations
    const users = await User.find({ institutionId: TEST_INSTITUTION_ID });
    const userMap = new Map(users.map((u) => [u._id.toString(), u]));
    const rooms = await Room.find({ institutionId: TEST_INSTITUTION_ID });
    const roomMap = new Map(rooms.map((r) => [r._id.toString(), r]));

    for (const a of assignments) {
      const student = userMap.get(a.studentId.toString())!;
      const room = roomMap.get(a.roomId.toString())!;

      // Gender check
      if (student.gender === 'MALE') {
        expect(a.hostelId.toString()).toBe(maleHostelId.toString());
      } else if (student.gender === 'FEMALE') {
        expect(a.hostelId.toString()).toBe(femaleHostelId.toString());
      }

      // Accessibility check
      if (student.isAccessibleNeed) {
        expect(room.isAccessible).toBe(true);
      }
    }

    // Invariant 4: Live Bed.status is UNCHANGED after draft run
    const liveBeds = await Bed.find({ institutionId: TEST_INSTITUTION_ID });
    for (const b of liveBeds) {
      expect(b.status).toBe('VACANT');
      expect(b.currentStudentId).toBeFalsy();
    }

    // Invariant 6: Unplaced students end up on waitlist with sequential ranks (1, 2, ...)
    expect(waitlist.length).toBe(2);
    expect(waitlist[0].rank).toBe(1);
    expect(waitlist[1].rank).toBe(2);

    // Gender OTHER student was waitlisted because no COED hostel existed
    const otherStudent = users.find((u) => u.gender === 'OTHER')!;
    const otherWaitlistEntry = waitlist.find((w) => w.studentId.toString() === otherStudent._id.toString());
    expect(otherWaitlistEntry).toBeDefined();
    expect(otherWaitlistEntry?.reason).toBe(
      'No vacant COED hostel bed available for non-binary gender allocation'
    );
  }, 20000);

  it('Invariant 5: Identical output for the same seed run twice on the same data', async () => {
    // Run second draft with the exact same seed
    const resultRun2 = await AllocationEngineService.runAllocation(cycleId, 42);
    const assignmentsRun2 = await DraftAssignment.find({ draftId: resultRun2.draft._id }).sort({ studentId: 1 });
    const assignmentsRun1 = await DraftAssignment.find({ draftId: testDraftId }).sort({ studentId: 1 });

    expect(assignmentsRun2.length).toBe(assignmentsRun1.length);
    for (let i = 0; i < assignmentsRun1.length; i++) {
      expect(assignmentsRun2[i].studentId.toString()).toBe(assignmentsRun1[i].studentId.toString());
      expect(assignmentsRun2[i].bedId.toString()).toBe(assignmentsRun1[i].bedId.toString());
      expect(assignmentsRun2[i].roomId.toString()).toBe(assignmentsRun1[i].roomId.toString());
    }
  }, 20000);

  it('rejects publishing an unapproved draft against the real database service', async () => {
    const wardenId = new Types.ObjectId().toString();

    // testDraftId is in 'DRAFT' status, not 'APPROVED'
    await expect(
      PublicationService.publishDraft(testDraftId, wardenId)
    ).rejects.toMatchObject({
      status: 403,
      message: expect.stringContaining('Governance violation: Draft must be APPROVED'),
    });
  });
});
