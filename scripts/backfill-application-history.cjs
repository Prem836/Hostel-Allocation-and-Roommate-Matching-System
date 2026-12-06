/**
 * Migration / Backfill Script:
 * Ensures all existing Application documents have at least an initial statusHistory entry.
 *
 * Usage: node scripts/backfill-application-history.cjs
 */
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../server/.env') });

const MONGODB_URI =
  process.env.MONGODB_URI || 'mongodb://localhost:27017/hostel_allocation?replicaSet=rs0';

async function runBackfill() {
  console.log('Connecting to MongoDB for Application statusHistory backfill...');
  await mongoose.connect(MONGODB_URI);
  const db = mongoose.connection;
  const applicationsCol = db.collection('applications');

  const cursor = applicationsCol.find({
    $or: [{ statusHistory: { $exists: false } }, { statusHistory: { $size: 0 } }],
  });

  let updated = 0;
  for await (const app of cursor) {
    const timestamp = app.submittedAt || app.createdAt || new Date();
    const initialEntry = {
      from: null,
      to: app.status || 'SUBMITTED',
      changedBy: 'SYSTEM',
      source: 'SYSTEM',
      reason: 'Initial status backfilled during migration',
      timestamp,
    };

    await applicationsCol.updateOne(
      { _id: app._id },
      { $set: { statusHistory: [initialEntry] } }
    );
    updated++;
  }

  console.log(`Backfill completed. Updated ${updated} application(s).`);
  await mongoose.disconnect();
}

runBackfill().catch((err) => {
  console.error('Backfill failed:', err);
  process.exit(1);
});
