/**
 * Demo Seed Script
 * Creates 2 hostels, blocks, rooms, ~100 beds, 1 open allocation cycle,
 * and ~60 demo students with applications, preferences, and lifestyle questionnaire responses.
 *
 * Usage: node scripts/seed-demo.cjs
 */
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../server/.env') });

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/hostel_allocation?replicaSet=rs0';
const INSTITUTION_ID = process.env.INSTITUTION_ID || 'inst_default_01';

async function seedDemoData() {
  console.log('=== Seeding Demo Dataset for Campus Residence Portal ===');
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

  try {
    // 1. Seed Hostels: 2 Hostels (BH-1 for MALE, GH-1 for FEMALE)
    console.log('1. Seeding Hostels and Blocks...');
    let bhHostel = await hostelsCol.findOne({ institutionId: INSTITUTION_ID, code: 'BH-1' });
    if (!bhHostel) {
      const bhId = new mongoose.Types.ObjectId();
      await hostelsCol.insertOne({
        _id: bhId,
        institutionId: INSTITUTION_ID,
        name: 'Boys Residence Hall 1 (Aryabhata)',
        code: 'BH-1',
        gender: 'MALE',
        totalCapacity: 50,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      bhHostel = await hostelsCol.findOne({ _id: bhId });
    }

    let ghHostel = await hostelsCol.findOne({ institutionId: INSTITUTION_ID, code: 'GH-1' });
    if (!ghHostel) {
      const ghId = new mongoose.Types.ObjectId();
      await hostelsCol.insertOne({
        _id: ghId,
        institutionId: INSTITUTION_ID,
        name: 'Girls Residence Hall 1 (Gargi)',
        code: 'GH-1',
        gender: 'FEMALE',
        totalCapacity: 50,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      ghHostel = await hostelsCol.findOne({ _id: ghId });
    }

    let bhBlock = await blocksCol.findOne({ institutionId: INSTITUTION_ID, hostelId: bhHostel._id });
    if (!bhBlock) {
      const blockId = new mongoose.Types.ObjectId();
      await blocksCol.insertOne({
        _id: blockId,
        institutionId: INSTITUTION_ID,
        hostelId: bhHostel._id,
        name: 'Block Alpha',
        code: 'BA',
        floorsCount: 3,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      bhBlock = await blocksCol.findOne({ _id: blockId });
    }

    let ghBlock = await blocksCol.findOne({ institutionId: INSTITUTION_ID, hostelId: ghHostel._id });
    if (!ghBlock) {
      const blockId = new mongoose.Types.ObjectId();
      await blocksCol.insertOne({
        _id: blockId,
        institutionId: INSTITUTION_ID,
        hostelId: ghHostel._id,
        name: 'Block Beta',
        code: 'BB',
        floorsCount: 3,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      ghBlock = await blocksCol.findOne({ _id: blockId });
    }

    // 2. Seed Rooms & 100 Beds (25 rooms in BH-1, 25 rooms in GH-1; 2 beds each = 100 beds)
    console.log('2. Seeding 50 Rooms & 100 Beds...');
    const existingRooms = await roomsCol.countDocuments({ institutionId: INSTITUTION_ID });
    if (existingRooms < 50) {
      // Seed BH-1 Rooms & Beds
      for (let r = 1; r <= 25; r++) {
        const roomNum = `1${String(r).padStart(2, '0')}`;
        const isAccessible = r <= 5; // Ground floor accessible
        let room = await roomsCol.findOne({ hostelId: bhHostel._id, roomNumber: roomNum });
        if (!room) {
          const rId = new mongoose.Types.ObjectId();
          await roomsCol.insertOne({
            _id: rId,
            institutionId: INSTITUTION_ID,
            hostelId: bhHostel._id,
            blockId: bhBlock._id,
            roomNumber: roomNum,
            floor: Math.floor(r / 10) + 1,
            roomType: 'DOUBLE',
            capacity: 2,
            isAccessible,
            hasAttachedWashroom: true,
            hasAirConditioning: false,
            createdAt: new Date(),
            updatedAt: new Date(),
          });
          room = { _id: rId };

          await bedsCol.insertMany([
            {
              institutionId: INSTITUTION_ID,
              roomId: room._id,
              hostelId: bhHostel._id,
              bedLabel: 'A',
              status: 'VACANT',
              currentStudentId: null,
              createdAt: new Date(),
              updatedAt: new Date(),
            },
            {
              institutionId: INSTITUTION_ID,
              roomId: room._id,
              hostelId: bhHostel._id,
              bedLabel: 'B',
              status: 'VACANT',
              currentStudentId: null,
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          ]);
        }
      }

      // Seed GH-1 Rooms & Beds
      for (let r = 1; r <= 25; r++) {
        const roomNum = `2${String(r).padStart(2, '0')}`;
        const isAccessible = r <= 5;
        let room = await roomsCol.findOne({ hostelId: ghHostel._id, roomNumber: roomNum });
        if (!room) {
          const rId = new mongoose.Types.ObjectId();
          await roomsCol.insertOne({
            _id: rId,
            institutionId: INSTITUTION_ID,
            hostelId: ghHostel._id,
            blockId: ghBlock._id,
            roomNumber: roomNum,
            floor: Math.floor(r / 10) + 1,
            roomType: 'DOUBLE',
            capacity: 2,
            isAccessible,
            hasAttachedWashroom: true,
            hasAirConditioning: false,
            createdAt: new Date(),
            updatedAt: new Date(),
          });
          room = { _id: rId };

          await bedsCol.insertMany([
            {
              institutionId: INSTITUTION_ID,
              roomId: room._id,
              hostelId: ghHostel._id,
              bedLabel: 'A',
              status: 'VACANT',
              currentStudentId: null,
              createdAt: new Date(),
              updatedAt: new Date(),
            },
            {
              institutionId: INSTITUTION_ID,
              roomId: room._id,
              hostelId: ghHostel._id,
              bedLabel: 'B',
              status: 'VACANT',
              currentStudentId: null,
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          ]);
        }
      }
    }

    // 3. Seed Allocation Cycle (Status: OPEN)
    console.log('3. Seeding Open Allocation Cycle...');
    let cycle = await cyclesCol.findOne({
      institutionId: INSTITUTION_ID,
      title: 'Fall 2026 Campus Hostel Allocation',
    });
    if (!cycle) {
      const cycleId = new mongoose.Types.ObjectId();
      await cyclesCol.insertOne({
        _id: cycleId,
        institutionId: INSTITUTION_ID,
        academicYear: '2026-2027',
        semester: 1,
        title: 'Fall 2026 Campus Hostel Allocation',
        windowStart: new Date(),
        windowEnd: new Date(Date.now() + 86400000 * 30),
        status: 'OPEN',
        randomSeed: 42,
        totalApplicantsCount: 60,
        allocatedCount: 0,
        waitlistedCount: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      cycle = await cyclesCol.findOne({ _id: cycleId });
    }

    // 4. Seed ~60 Demo Students with Applications & Living Habits
    console.log('4. Seeding 60 Demo Students with Applications & Preferences...');
    const salt = await bcrypt.genSalt(10);
    const demoPasswordHash = await bcrypt.hash('Student@2026!', salt);

    const firstNames = [
      'Aarav', 'Vivaan', 'Aditya', 'Vihaan', 'Arjun', 'Sai', 'Reyansh', 'Ayaan', 'Krishna', 'Ishaan',
      'Shaurya', 'Atharv', 'Ananya', 'Diya', 'Gauri', 'Isha', 'Kavya', 'Khushi', 'Mira', 'Navya',
      'Pooja', 'Priya', 'Riya', 'Saanvi', 'Tanvi', 'Anika', 'Tara', 'Rohan', 'Kabir', 'Aryan',
    ];
    const lastNames = ['Sharma', 'Verma', 'Patel', 'Singh', 'Gupta', 'Kumar', 'Joshi', 'Mehta', 'Reddy', 'Nair'];

    const studentInsertions = [];
    const appInsertions = [];
    const prefInsertions = [];
    const compatInsertions = [];

    for (let i = 1; i <= 60; i++) {
      const reg = `2026CS${String(i).padStart(3, '0')}`;
      const existingUser = await usersCol.findOne({ registrationNumber: reg });
      if (existingUser) continue;

      const isFemale = i > 30;
      const gender = isFemale ? 'FEMALE' : 'MALE';
      const firstName = firstNames[(i - 1) % firstNames.length];
      const lastName = lastNames[i % lastNames.length];
      const fullName = `${firstName} ${lastName}`;
      const sId = new mongoose.Types.ObjectId();
      const isAccessibleNeed = i % 15 === 0; // Accessible need every 15 students
      const cgpa = Number((7.0 + (i % 28) * 0.1).toFixed(2));
      const distance = 40 + (i * 12);

      studentInsertions.push({
        _id: sId,
        institutionId: INSTITUTION_ID,
        registrationNumber: reg,
        email: `student.${reg.toLowerCase()}@campus.edu`,
        passwordHash: demoPasswordHash,
        fullName,
        gender,
        role: 'STUDENT',
        isAccessibleNeed,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      appInsertions.push({
        _id: new mongoose.Types.ObjectId(),
        institutionId: INSTITUTION_ID,
        cycleId: cycle._id,
        studentId: sId,
        status: 'ELIGIBLE',
        cgpa,
        feeCleared: true,
        disciplinaryHold: false,
        distanceFromCampusKm: distance,
        isAccessibleRequired: isAccessibleNeed,
        ineligibilityReasons: [],
        submittedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      prefInsertions.push({
        institutionId: INSTITUTION_ID,
        cycleId: cycle._id,
        studentId: sId,
        rankedHostelIds: isFemale ? [ghHostel._id] : [bhHostel._id],
        preferredRoomTypes: ['DOUBLE', 'SINGLE'],
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      compatInsertions.push({
        institutionId: INSTITUTION_ID,
        cycleId: cycle._id,
        studentId: sId,
        consentGiven: true,
        encryptedLifestyle: {
          iv: '000000000000000000000000',
          ciphertext: '0000',
          tag: '00000000000000000000000000000000',
        },
        traitVector: {
          sleepSchedule: Number(((i % 10) / 10).toFixed(2)),
          studyHabit: Number((((i * 2) % 10) / 10).toFixed(2)),
          cleanliness: Number((((i * 3) % 10) / 10).toFixed(2)),
          noiseTolerance: Number((((i * 4) % 10) / 10).toFixed(2)),
          smokingTolerance: 0.0,
        },
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    if (studentInsertions.length > 0) {
      await usersCol.insertMany(studentInsertions);
      await appsCol.insertMany(appInsertions);
      await prefsCol.insertMany(prefInsertions);
      await compatCol.insertMany(compatInsertions);
      console.log(`   Seeded ${studentInsertions.length} new demo student profiles.`);
    } else {
      console.log('   Demo students already seeded.');
    }

    // Update cycle applicant count
    const totalApps = await appsCol.countDocuments({ cycleId: cycle._id });
    await cyclesCol.updateOne({ _id: cycle._id }, { $set: { totalApplicantsCount: totalApps } });

    console.log('\n=== Demo Dataset Seed Summary ===');
    const totalHostels = await hostelsCol.countDocuments({ institutionId: INSTITUTION_ID });
    const totalRooms = await roomsCol.countDocuments({ institutionId: INSTITUTION_ID });
    const totalBeds = await bedsCol.countDocuments({ institutionId: INSTITUTION_ID });
    const vacantBeds = await bedsCol.countDocuments({ institutionId: INSTITUTION_ID, status: 'VACANT' });

    console.log(`- Campus Hostels: ${totalHostels}`);
    console.log(`- Total Rooms: ${totalRooms}`);
    console.log(`- Total Bed Capacity: ${totalBeds} (${vacantBeds} vacant)`);
    console.log(`- Active Allocation Cycle: "${cycle.title}" (Status: ${cycle.status})`);
    console.log(`- Total Applicants in Cycle: ${totalApps}`);
    console.log('\nDefault Demo Student Credentials:');
    console.log('  Username / Registration: 2026CS001 ... 2026CS060');
    console.log('  Password: Student@2026!');
    console.log('\nDemo dataset seed completed successfully!');
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB.');
  }
}

seedDemoData().catch((err) => {
  console.error('Demo seed script failed:', err);
  process.exit(1);
});
