import { Request, Response, NextFunction } from 'express';
import { CycleService } from './cycle.service.js';
import { ApplicationStatusService } from './applicationStatus.service.js';
import {
  createCycleSchema,
  updateCycleSchema,
  updateCycleStatusSchema,
  applyToCycleSchema,
  updateApplicationStatusSchema,
  bulkApplicationStatusSchema,
  withdrawApplicationSchema,
} from './cycle.validation.js';

export class CycleController {
  static async createCycle(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = createCycleSchema.parse(req.body);
      const cycle = await CycleService.createCycle(parsed);
      res.status(201).json({ success: true, data: cycle });
    } catch (err: any) {
      if (err.name === 'ZodError') {
        res.status(400).json({ success: false, errors: err.errors });
        return;
      }
      next(err);
    }
  }

  static async getCycles(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const status = req.query.status as any;
      const cycles = await CycleService.getCycles(status);
      res.status(200).json({ success: true, data: cycles });
    } catch (err) {
      next(err);
    }
  }

  static async getCycleById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const cycle = await CycleService.getCycleById(req.params.id);
      res.status(200).json({ success: true, data: cycle });
    } catch (err) {
      next(err);
    }
  }

  static async updateStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = updateCycleStatusSchema.parse(req.body);
      const cycle = await CycleService.updateCycleStatus(req.params.id, parsed.status);
      res.status(200).json({ success: true, data: cycle });
    } catch (err: any) {
      if (err.name === 'ZodError') {
        res.status(400).json({ success: false, errors: err.errors });
        return;
      }
      next(err);
    }
  }

  static async updateCycle(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = updateCycleSchema.parse(req.body);
      const cycle = await CycleService.updateCycle(req.params.id, parsed);
      res.status(200).json({ success: true, data: cycle });
    } catch (err: any) {
      if (err.name === 'ZodError') {
        res.status(400).json({ success: false, errors: err.errors });
        return;
      }
      next(err);
    }
  }

  static async apply(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, message: 'Unauthenticated' });
        return;
      }
      const parsed = applyToCycleSchema.parse(req.body);
      const application = await CycleService.submitApplication(req.params.id, req.user.userId, parsed);
      res.status(201).json({ success: true, data: application });
    } catch (err: any) {
      if (err.name === 'ZodError') {
        res.status(400).json({ success: false, errors: err.errors });
        return;
      }
      next(err);
    }
  }

  static async getMyApplication(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, message: 'Unauthenticated' });
        return;
      }
      const app = await CycleService.getStudentApplication(req.params.id, req.user.userId);
      res.status(200).json({ success: true, data: app });
    } catch (err) {
      next(err);
    }
  }

  static async getApplications(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const status = req.query.status as string | undefined;
      const search = req.query.search as string | undefined;
      const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 50;

      const result = await CycleService.getApplicationsForCycle(req.params.id, {
        status,
        search,
        page,
        limit,
      });

      res.status(200).json({
        success: true,
        data: result.applications,
        meta: result.meta,
      });
    } catch (err) {
      next(err);
    }
  }

  static async getApplicationById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, message: 'Unauthenticated' });
        return;
      }
      const application = await CycleService.getApplicationByIdForActor(
        req.params.id,
        req.params.applicationId,
        req.user.userId,
        req.user.role
      );
      res.status(200).json({ success: true, data: application });
    } catch (err) {
      next(err);
    }
  }

  static async updateApplicationStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, message: 'Unauthenticated' });
        return;
      }
      const parsed = updateApplicationStatusSchema.parse(req.body);
      const updated = await ApplicationStatusService.manualStaffUpdate({
        cycleId: req.params.id,
        applicationId: req.params.applicationId,
        status: parsed.status,
        reason: parsed.reason,
        internalNotes: parsed.internalNotes,
        actorUserId: req.user.userId,
        actorRole: req.user.role,
        ipAddress: req.ip,
      });
      res.status(200).json({ success: true, data: updated });
    } catch (err: any) {
      if (err.name === 'ZodError') {
        res.status(400).json({ success: false, message: err.errors[0]?.message || 'Validation failed', errors: err.errors });
        return;
      }
      next(err);
    }
  }

  static async bulkUpdateApplicationStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, message: 'Unauthenticated' });
        return;
      }
      const parsed = bulkApplicationStatusSchema.parse(req.body);
      const result = await ApplicationStatusService.bulkStaffUpdate({
        cycleId: req.params.id,
        applicationIds: parsed.applicationIds,
        status: parsed.status,
        reason: parsed.reason,
        actorUserId: req.user.userId,
        actorRole: req.user.role,
        ipAddress: req.ip,
      });
      res.status(200).json({ success: true, data: result });
    } catch (err: any) {
      if (err.name === 'ZodError') {
        res.status(400).json({ success: false, message: err.errors[0]?.message || 'Validation failed', errors: err.errors });
        return;
      }
      next(err);
    }
  }

  static async withdrawMyApplication(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, message: 'Unauthenticated' });
        return;
      }
      const parsed = withdrawApplicationSchema.parse(req.body || {});
      const updated = await ApplicationStatusService.withdrawByStudent({
        cycleId: req.params.id,
        studentId: req.user.userId,
        applicationId: req.params.applicationId,
        reason: parsed.reason,
        ipAddress: req.ip,
      });
      res.status(200).json({
        success: true,
        data: ApplicationStatusService.sanitizeForStudent(updated),
      });
    } catch (err: any) {
      if (err.name === 'ZodError') {
        res.status(400).json({ success: false, message: err.errors[0]?.message || 'Validation failed', errors: err.errors });
        return;
      }
      next(err);
    }
  }
}
