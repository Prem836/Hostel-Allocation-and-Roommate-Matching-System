import { Router } from 'express';
import { AuthController } from './auth.controller.js';
import { authenticate, authorize } from '../../middleware/auth.js';

const router = Router();

router.post('/register', AuthController.register);
router.post('/login', AuthController.login);
router.post('/logout', AuthController.logout);
router.get('/me', authenticate, AuthController.me);
router.post('/staff', authenticate, authorize('SYSADMIN'), AuthController.createStaff);

export default router;

