/**
 * Bootstrap Seed Script: Creates the initial SYSADMIN user from environment variables.
 * Usage: node scripts/seed-admin.cjs
 */
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../server/.env') });

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/hostel_allocation?replicaSet=rs0';
const INSTITUTION_ID = process.env.INSTITUTION_ID || 'inst_default_01';

const ADMIN_EMAIL = process.env.BOOTSTRAP_ADMIN_EMAIL || process.env.ADMIN_EMAIL || 'sysadmin@campus.edu';
const ADMIN_PASSWORD = process.env.BOOTSTRAP_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD || 'SysAdmin@2026!';
const ADMIN_REG = process.env.BOOTSTRAP_ADMIN_REG || 'SYSADMIN001';
const ADMIN_NAME = process.env.BOOTSTRAP_ADMIN_NAME || 'Campus System Administrator';

async function seedAdmin() {
  console.log('Connecting to database...');
  await mongoose.connect(MONGODB_URI);
  const db = mongoose.connection;

  const users = db.collection('users');

  const existing = await users.findOne({
    $or: [{ email: ADMIN_EMAIL.toLowerCase() }, { registrationNumber: ADMIN_REG }],
  });

  if (existing) {
    if (existing.role === 'SYSADMIN') {
      console.log(`SYSADMIN user already exists: ${existing.email} (${existing.registrationNumber})`);
      await mongoose.disconnect();
      return;
    }
    // Update role if user already exists
    await users.updateOne({ _id: existing._id }, { $set: { role: 'SYSADMIN' } });
    console.log(`Updated user ${existing.email} role to SYSADMIN.`);
    await mongoose.disconnect();
    return;
  }

  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, salt);

  const newAdmin = {
    institutionId: INSTITUTION_ID,
    registrationNumber: ADMIN_REG,
    email: ADMIN_EMAIL.toLowerCase(),
    passwordHash,
    fullName: ADMIN_NAME,
    gender: 'OTHER',
    role: 'SYSADMIN',
    isAccessibleNeed: false,
    department: 'IT Infrastructure',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  await users.insertOne(newAdmin);
  console.log(`Successfully bootstrapped SYSADMIN account:`);
  console.log(`  Email: ${ADMIN_EMAIL}`);
  console.log(`  Reg No: ${ADMIN_REG}`);
  console.log(`  Role: SYSADMIN`);
  console.log(`  Default password set from env`);

  await mongoose.disconnect();
}

seedAdmin().catch((err) => {
  console.error('Failed to seed SYSADMIN:', err);
  process.exit(1);
});
