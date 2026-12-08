import { z } from 'zod';
import {
  APPLICATION_STATUSES,
  BULK_ALLOWED_STAFF_STATUSES,
} from './applicationStatus.constants.js';

export const createCycleSchema = z.object({
  academicYear: z.string().min(4).max(15).trim(), // e.g., "2026-2027"
  semester: z.number().int().min(1).max(8),
  title: z.string().min(3).max(100).trim(),
  windowStart: z.string().datetime(),
  windowEnd: z.string().datetime(),
  randomSeed: z.number().int().optional().default(42),
});

export const updateCycleStatusSchema = z.object({
  status: z.enum(['DRAFT', 'OPEN', 'CLOSED', 'PROCESSING', 'REVIEW', 'PUBLISHED']),
});

export const updateCycleSchema = z.object({
  academicYear: z.string().min(4).max(15).trim().optional(),
  semester: z.number().int().min(1).max(8).optional(),
  title: z.string().min(3).max(100).trim().optional(),
  windowStart: z.string().datetime().optional(),
  windowEnd: z.string().datetime().optional(),
  randomSeed: z.number().int().optional(),
  status: z.enum(['DRAFT', 'OPEN', 'CLOSED', 'PROCESSING', 'REVIEW', 'PUBLISHED']).optional(),
});

export const applyToCycleSchema = z.object({
  cgpa: z.number().min(0.0).max(10.0),
  feeCleared: z.boolean().default(true),
  disciplinaryHold: z.boolean().default(false),
  distanceFromCampusKm: z.number().nonnegative(),
  isAccessibleRequired: z.boolean().default(false),
});

export const updateApplicationStatusSchema = z.object({
  status: z.enum(APPLICATION_STATUSES),
  reason: z.string().trim().min(10, 'Reason must be at least 10 characters long').max(500),
  internalNotes: z.string().trim().max(1000).optional(),
});

export const bulkApplicationStatusSchema = z.object({
  applicationIds: z
    .array(z.string().min(1))
    .min(1, 'Select at least one application')
    .max(200, 'Cannot update more than 200 applications at once'),
  status: z.enum(BULK_ALLOWED_STAFF_STATUSES),
  reason: z.string().trim().min(10, 'Reason must be at least 10 characters long').max(500),
});

export const withdrawApplicationSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});

export type CreateCycleInput = z.infer<typeof createCycleSchema>;
export type UpdateCycleStatusInput = z.infer<typeof updateCycleStatusSchema>;
export type UpdateCycleInput = z.infer<typeof updateCycleSchema>;
export type ApplyToCycleInput = z.infer<typeof applyToCycleSchema>;
export type UpdateApplicationStatusInput = z.infer<typeof updateApplicationStatusSchema>;
export type BulkApplicationStatusInput = z.infer<typeof bulkApplicationStatusSchema>;
