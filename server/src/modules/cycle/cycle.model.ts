import { Schema, model, Document, Types } from 'mongoose';
import {
  APPLICATION_STATUSES,
  ApplicationStatus,
  STATUS_SOURCES,
  StatusChangeSource,
} from './applicationStatus.constants.js';

export type { ApplicationStatus, StatusChangeSource };
export type CycleStatus = 'DRAFT' | 'OPEN' | 'CLOSED' | 'PROCESSING' | 'REVIEW' | 'PUBLISHED';

export interface IStatusHistoryEntry {
  from: ApplicationStatus | null;
  to: ApplicationStatus;
  changedBy: string; // User ID or 'SYSTEM'
  source: StatusChangeSource;
  reason: string;
  internalNotes?: string; // Staff-only note stripped from student responses
  timestamp: Date;
}

export interface IHostelQuota {
  hostelId: Types.ObjectId | string;
  maxAllocations: number;
  category?: string;
}

export interface IAllocationCycle extends Document {
  institutionId: string;
  academicYear: string; // e.g. "2026-2027"
  semester: number; // 1, 2, ...
  title: string;
  windowStart: Date;
  windowEnd: Date;
  status: CycleStatus;
  randomSeed: number; // Seed for deterministic tiebreak
  totalApplicantsCount: number;
  allocatedCount: number;
  waitlistedCount: number;
  quotas?: IHostelQuota[];
  publishedAt?: Date;
  publishedBy?: Types.ObjectId;
}

export interface IApplication extends Document {
  institutionId: string;
  cycleId: Types.ObjectId;
  studentId: Types.ObjectId;
  status: ApplicationStatus;
  statusHistory: IStatusHistoryEntry[];
  cgpa: number;
  feeCleared: boolean;
  disciplinaryHold: boolean;
  distanceFromCampusKm: number;
  isAccessibleRequired: boolean;
  ineligibilityReasons: string[];
  submittedAt: Date;
  updatedAt?: Date;
}

const AllocationCycleSchema = new Schema<IAllocationCycle>(
  {
    institutionId: { type: String, required: true, index: true },
    academicYear: { type: String, required: true },
    semester: { type: Number, required: true },
    title: { type: String, required: true },
    windowStart: { type: Date, required: true },
    windowEnd: { type: Date, required: true },
    status: {
      type: String,
      enum: ['DRAFT', 'OPEN', 'CLOSED', 'PROCESSING', 'REVIEW', 'PUBLISHED'],
      default: 'DRAFT',
    },
    randomSeed: { type: Number, default: 42 },
    totalApplicantsCount: { type: Number, default: 0 },
    allocatedCount: { type: Number, default: 0 },
    waitlistedCount: { type: Number, default: 0 },
    quotas: [
      {
        hostelId: { type: Schema.Types.ObjectId, ref: 'Hostel' },
        maxAllocations: { type: Number, required: true },
        category: { type: String },
      },
    ],
    publishedAt: { type: Date },
    publishedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

const StatusHistoryEntrySchema = new Schema<IStatusHistoryEntry>(
  {
    from: {
      type: String,
      enum: [...APPLICATION_STATUSES, null],
      default: null,
    },
    to: {
      type: String,
      enum: [...APPLICATION_STATUSES],
      required: true,
    },
    changedBy: { type: String, required: true },
    source: {
      type: String,
      enum: [...STATUS_SOURCES],
      required: true,
    },
    reason: { type: String, required: true },
    internalNotes: { type: String },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const ApplicationSchema = new Schema<IApplication>(
  {
    institutionId: { type: String, required: true, index: true },
    cycleId: { type: Schema.Types.ObjectId, ref: 'AllocationCycle', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: {
      type: String,
      enum: [...APPLICATION_STATUSES],
      default: 'SUBMITTED',
    },
    statusHistory: {
      type: [StatusHistoryEntrySchema],
      default: [],
    },
    cgpa: { type: Number, default: 0.0 },
    feeCleared: { type: Boolean, default: true },
    disciplinaryHold: { type: Boolean, default: false },
    distanceFromCampusKm: { type: Number, default: 0 },
    isAccessibleRequired: { type: Boolean, default: false },
    ineligibilityReasons: [{ type: String }],
    submittedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// One application per student per cycle
ApplicationSchema.index({ cycleId: 1, studentId: 1 }, { unique: true });

export const AllocationCycle = model<IAllocationCycle>('AllocationCycle', AllocationCycleSchema);
export const Application = model<IApplication>('Application', ApplicationSchema);

