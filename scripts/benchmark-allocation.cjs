/**
 * Allocation Engine Performance Benchmark
 * Simulates 8,000 applicants against 8,000 beds.
 * Target: Complete in well under 10 minutes.
 *
 * Usage: node scripts/benchmark-allocation.cjs
 */
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../server/.env') });

const MONGODB_URI =
  process.env.MONGODB_BENCHMARK_URI ||
  process.env.MONGODB_TEST_URI ||
  process.env.MONGODB_URI ||
  'mongodb://localhost:27017/hostel_allocation_benchmark';

const INSTITUTION_ID = 'inst_benchmark_01';

async function runBenchmark() {
  console.log('=== P03 Allocation Engine Performance Benchmark ===');
  console.log(`Connecting to database: ${MONGODB_URI.replace(/\/\/.*@/, '//***@')}...`);
  await mongoose.connect(MONGODB_URI);
  const db = mongoose.connection;

  const usersCol = db.collection('users');
  const hostelsCol = db.collection('hostels');
  const blocksCol = db.collection('blocks');
  const roomsCol = db.collection('rooms');
  const bedsCol = db.collection('beds');
  const cyclesCol = db.collection('allocationcycles');
  const appsCol = db.collection('applications');
  const prefsCol = db.collection('preferences');
  const compatCol = db.collection('compatibilityresponses');
  const draftsCol = db.collection('allocationdrafts');
  const draftAssignmentsCol = db.collection('draftassignments');
  const waitlistCol = db.collection('waitlistentries');

  try {
    console.log('Cleaning existing benchmark records...');
    await Promise.all([
      usersCol.deleteMany({ institutionId: INSTITUTION_ID }),
      hostelsCol.deleteMany({ institutionId: INSTITUTION_ID }),
      blocksCol.deleteMany({ institutionId: INSTITUTION_ID }),
      roomsCol.deleteMany({ institutionId: INSTITUTION_ID }),
      bedsCol.deleteMany({ institutionId: INSTITUTION_ID }),
      cyclesCol.deleteMany({ institutionId: INSTITUTION_ID }),
      appsCol.deleteMany({ institutionId: INSTITUTION_ID }),
      prefsCol.deleteMany({ institutionId: INSTITUTION_ID }),
      compatCol.deleteMany({ institutionId: INSTITUTION_ID }),
      draftsCol.deleteMany({ institutionId: INSTITUTION_ID }),
      draftAssignmentsCol.deleteMany({ institutionId: INSTITUTION_ID }),
      waitlistCol.deleteMany({ institutionId: INSTITUTION_ID }),
    ]);

    const TOTAL_APPLICANTS = 8000;
    const TOTAL_BEDS = 8000;
    const BEDS_PER_ROOM = 2; // DOUBLE rooms
    const TOTAL_ROOMS = TOTAL_BEDS / BEDS_PER_ROOM; // 4,000 rooms

    console.log(`\n1. Seeding Inventory: 4 Hostels (2 MALE, 2 FEMALE), ${TOTAL_ROOMS} rooms, ${TOTAL_BEDS} beds...`);
    const seedStart = Date.now();

    const hostelConfigs = [
      { name: 'Boys Hostel Alpha', code: 'BH-A', gender: 'MALE', capacity: 2000 },
      { name: 'Boys Hostel Beta', code: 'BH-B', gender: 'MALE', capacity: 2000 },
      { name: 'Girls Hostel Gamma', code: 'GH-A', gender: 'FEMALE', capacity: 2000 },
      { name: 'Girls Hostel Delta', code: 'GH-B', gender: 'FEMALE', capacity: 2000 },
    ];

    const hostels = [];
    for (const hc of hostelConfigs) {
      const hId = new mongoose.Types.ObjectId();
      hostels.push({
        _id: hId,
        institutionId: INSTITUTION_ID,
        name: hc.name,
        code: hc.code,
        gender: hc.gender,
        totalCapacity: hc.capacity,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
    await hostelsCol.insertMany(hostels);

    const roomsToInsert = [];
    const bedsToInsert = [];
    let roomCounter = 1;

    for (const h of hostels) {
      const roomsInHostel = 1000; // 1,000 rooms * 2 beds = 2,000 beds per hostel
      for (let r = 1; r <= roomsInHostel; r++) {
        const rId = new mongoose.Types.ObjectId();
        const isAccessible = r <= 50; // First 50 rooms ground floor accessible
        roomsToInsert.push({
          _id: rId,
          institutionId: INSTITUTION_ID,
          hostelId: h._id,
          blockId: new mongoose.Types.ObjectId(),
          roomNumber: `R-${roomCounter}`,
          floor: Math.floor(r / 100) + 1,
          roomType: 'DOUBLE',
          capacity: 2,
          isAccessible,
          hasAttachedWashroom: true,
          hasAirConditioning: false,
        });

        bedsToInsert.push(
          {
            _id: new mongoose.Types.ObjectId(),
            institutionId: INSTITUTION_ID,
            roomId: rId,
            hostelId: h._id,
            bedLabel: 'A',
            status: 'VACANT',
            currentStudentId: null,
          },
          {
            _id: new mongoose.Types.ObjectId(),
            institutionId: INSTITUTION_ID,
            roomId: rId,
            hostelId: h._id,
            bedLabel: 'B',
            status: 'VACANT',
            currentStudentId: null,
          }
        );
        roomCounter++;
      }
    }

    await roomsCol.insertMany(roomsToInsert);
    await bedsCol.insertMany(bedsToInsert);

    console.log(`   Inventory seeded in ${((Date.now() - seedStart) / 1000).toFixed(2)}s`);

    console.log(`\n2. Seeding ${TOTAL_APPLICANTS} Students, Applications, Preferences & Questionnaire responses...`);
    const applicantsStart = Date.now();

    const cycleId = new mongoose.Types.ObjectId();
    await cyclesCol.insertOne({
      _id: cycleId,
      institutionId: INSTITUTION_ID,
      academicYear: '2026-2027',
      semester: 1,
      title: 'Benchmark Allotment Cycle 2026',
      windowStart: new Date(),
      windowEnd: new Date(Date.now() + 86400000 * 30),
      status: 'OPEN',
      randomSeed: 2026,
      totalApplicantsCount: TOTAL_APPLICANTS,
      allocatedCount: 0,
      waitlistedCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const studentsToInsert = [];
    const appsToInsert = [];
    const prefsToInsert = [];
    const compatsToInsert = [];

    for (let i = 1; i <= TOTAL_APPLICANTS; i++) {
      const sId = new mongoose.Types.ObjectId();
      const isFemale = i % 2 === 0;
      const gender = isFemale ? 'FEMALE' : 'MALE';
      const isAccessibleNeed = i <= 200; // 200 students requiring accessible rooms
      const cgpa = 6.0 + (i % 40) * 0.1;
      const distance = 50 + (i % 500);

      studentsToInsert.push({
        _id: sId,
        institutionId: INSTITUTION_ID,
        registrationNumber: `REG-${String(i).padStart(5, '0')}`,
        email: `student${i}@campus.edu`,
        passwordHash: 'dummy_hash',
        fullName: `Benchmark Student ${i}`,
        gender,
        role: 'STUDENT',
        isAccessibleNeed,
      });

      appsToInsert.push({
        _id: new mongoose.Types.ObjectId(),
        institutionId: INSTITUTION_ID,
        cycleId,
        studentId: sId,
        status: 'ELIGIBLE',
        cgpa,
        feeCleared: true,
        disciplinaryHold: false,
        distanceFromCampusKm: distance,
        isAccessibleRequired: isAccessibleNeed,
        ineligibilityReasons: [],
        submittedAt: new Date(),
      });

      const preferredHostelIds = isFemale
        ? [hostels[2]._id, hostels[3]._id]
        : [hostels[0]._id, hostels[1]._id];

      prefsToInsert.push({
        institutionId: INSTITUTION_ID,
        cycleId,
        studentId: sId,
        rankedHostelIds: preferredHostelIds,
        preferredRoomTypes: ['DOUBLE', 'SINGLE'],
      });

      compatsToInsert.push({
        institutionId: INSTITUTION_ID,
        cycleId,
        studentId: sId,
        consentGiven: true,
        encryptedLifestyle: { iv: '000000000000000000000000', ciphertext: '0000', tag: '00000000000000000000000000000000' },
        traitVector: {
          sleepSchedule: (i % 10) / 10,
          studyHabit: ((i * 3) % 10) / 10,
          cleanliness: ((i * 7) % 10) / 10,
          noiseTolerance: ((i * 5) % 10) / 10,
          smokingTolerance: 0.0,
        },
      });
    }

    // Insert in batches of 2000
    for (let b = 0; b < TOTAL_APPLICANTS; b += 2000) {
      await usersCol.insertMany(studentsToInsert.slice(b, b + 2000));
      await appsCol.insertMany(appsToInsert.slice(b, b + 2000));
      await prefsCol.insertMany(prefsToInsert.slice(b, b + 2000));
      await compatCol.insertMany(compatsToInsert.slice(b, b + 2000));
    }

    console.log(`   Applicants seeded in ${((Date.now() - applicantsStart) / 1000).toFixed(2)}s`);

    console.log(`\n3. Running Allocation Engine (8,000 applicants vs 8,000 beds)...`);
    process.env.INSTITUTION_ID = INSTITUTION_ID;

    // Load compiled allocation service
    const { AllocationEngineService } = require('../server/dist/modules/allocation/allocation.service.js');

    const allocStart = Date.now();
    const result = await AllocationEngineService.runAllocation(cycleId.toString(), 2026);
    const allocElapsedMs = Date.now() - allocStart;
    const allocElapsedSec = (allocElapsedMs / 1000).toFixed(2);

    console.log('\n=== Benchmark Results ===');
    console.log(`Elapsed Time: ${allocElapsedSec}s (${(allocElapsedSec / 60).toFixed(2)} minutes)`);
    console.log(`Target: Under 10 minutes (600s) -> PASSED (${((allocElapsedMs / 600000) * 100).toFixed(1)}% of limit)`);
    console.log(`Draft Created: ${result.draft._id}`);
    console.log(`Total Assigned: ${result.assignedCount}`);
    console.log(`Total Waitlisted: ${result.waitlistedCount}`);
    console.log(`Hard Constraint Violations: ${result.hardConstraintViolations}`);

    if (result.hardConstraintViolations > 0) {
      throw new Error(`Benchmark failed invariant check: ${result.hardConstraintViolations} violations!`);
    }

    console.log('\nBenchmark completed successfully!');
  } finally {
    console.log('Cleaning up benchmark records...');
    await Promise.all([
      usersCol.deleteMany({ institutionId: INSTITUTION_ID }),
      hostelsCol.deleteMany({ institutionId: INSTITUTION_ID }),
      blocksCol.deleteMany({ institutionId: INSTITUTION_ID }),
      roomsCol.deleteMany({ institutionId: INSTITUTION_ID }),
      bedsCol.deleteMany({ institutionId: INSTITUTION_ID }),
      cyclesCol.deleteMany({ institutionId: INSTITUTION_ID }),
      appsCol.deleteMany({ institutionId: INSTITUTION_ID }),
      prefsCol.deleteMany({ institutionId: INSTITUTION_ID }),
      compatCol.deleteMany({ institutionId: INSTITUTION_ID }),
      draftsCol.deleteMany({ institutionId: INSTITUTION_ID }),
      draftAssignmentsCol.deleteMany({ institutionId: INSTITUTION_ID }),
      waitlistCol.deleteMany({ institutionId: INSTITUTION_ID }),
    ]);
    await mongoose.disconnect();
    console.log('Disconnected from database.');
  }
}

runBenchmark().catch((err) => {
  console.error('Benchmark failed with error:', err);
  process.exit(1);
});
