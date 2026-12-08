import { Router } from 'express';
import { CycleController } from './cycle.controller.js';
import { authenticate, authorize } from '../../middleware/auth.js';

const router = Router();

// General Cycle Endpoints
router.get('/', CycleController.getCycles);
router.get('/:id', CycleController.getCycleById);

// Admin-Managed Cycles
router.post(
  '/',
  authenticate,
  authorize('HOSTEL_ADMIN', 'SYSADMIN', 'CHIEF_WARDEN'),
  CycleController.createCycle
);
router.patch(
  '/:id/status',
  authenticate,
  authorize('HOSTEL_ADMIN', 'SYSADMIN', 'CHIEF_WARDEN'),
  CycleController.updateStatus
);
router.patch(
  '/:id',
  authenticate,
  authorize('HOSTEL_ADMIN', 'SYSADMIN', 'CHIEF_WARDEN'),
  CycleController.updateCycle
);

// Student Application Intake & Status Tracking
router.post('/:id/apply', authenticate, authorize('STUDENT'), CycleController.apply);
router.get('/:id/my-application', authenticate, authorize('STUDENT'), CycleController.getMyApplication);
router.post('/:id/my-application/withdraw', authenticate, authorize('STUDENT'), CycleController.withdrawMyApplication);

// Staff Inspection & Manual Status Management
router.get(
  '/:id/applications',
  authenticate,
  authorize('WARDEN', 'CHIEF_WARDEN', 'HOSTEL_ADMIN', 'SYSADMIN'),
  CycleController.getApplications
);

router.post(
  '/:id/applications/bulk-status',
  authenticate,
  authorize('WARDEN', 'CHIEF_WARDEN', 'HOSTEL_ADMIN', 'SYSADMIN'),
  CycleController.bulkUpdateApplicationStatus
);

router.get(
  '/:id/applications/:applicationId',
  authenticate,
  authorize('STUDENT', 'WARDEN', 'CHIEF_WARDEN', 'HOSTEL_ADMIN', 'SYSADMIN'),
  CycleController.getApplicationById
);

router.patch(
  '/:id/applications/:applicationId/status',
  authenticate,
  authorize('WARDEN', 'CHIEF_WARDEN', 'HOSTEL_ADMIN', 'SYSADMIN'),
  CycleController.updateApplicationStatus
);

router.post(
  '/:id/applications/:applicationId/withdraw',
  authenticate,
  authorize('STUDENT'),
  CycleController.withdrawMyApplication
);

export default router;
