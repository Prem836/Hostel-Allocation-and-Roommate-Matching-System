import express, { Application, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { ENV } from './config/env.js';
import authRoutes from './modules/auth/auth.routes.js';
import inventoryRoutes from './modules/inventory/inventory.routes.js';
import cycleRoutes from './modules/cycle/cycle.routes.js';
import preferenceRoutes from './modules/preference/preference.routes.js';
import allocationRoutes from './modules/allocation/allocation.routes.js';
import wardenRoutes from './modules/warden/warden.routes.js';
import publicationRoutes from './modules/publication/publication.routes.js';

export function createApp(): Application {
  const app = express();

  // Standard Security & Utilities
  app.use(helmet());

  const allowedOrigins = (ENV.CLIENT_URL || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow mobile apps, curl, server-to-server or requests with no origin
        if (!origin) return callback(null, true);
        if (
          allowedOrigins.length === 0 ||
          allowedOrigins.includes(origin) ||
          allowedOrigins.includes('*') ||
          origin.includes('localhost') ||
          origin.includes('127.0.0.1') ||
          origin.endsWith('.vercel.app')
        ) {
          return callback(null, true);
        }
        return callback(new Error(`CORS blocked for origin: ${origin}`));
      },
      credentials: true,
    })
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  if (ENV.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
  }

  // Health and Readiness checks
  app.get('/health', (req: Request, res: Response) => {
    res.status(200).json({ status: 'ok', service: 'hostel-allocation-api', timestamp: new Date() });
  });

  // Root / API V1 router placeholder
  app.get('/api/v1', (req: Request, res: Response) => {
    res.json({
      message: 'EduRev Hostel Allocation & Roommate Matching API v1',
      version: '1.0.0',
      modules: ['M1-Inventory', 'M2-Cycles', 'M3-Eligibility', 'M4-Preferences', 'M5-Compatibility', 'M6-AllocationEngine', 'M7-WardenReview', 'M8-Waitlist', 'M9-Publication'],
    });
  });

  // Authentication API routes (support both /api/v1/auth and direct /auth)
  app.use('/api/v1/auth', authRoutes);
  app.use('/auth', authRoutes);

  // Module M1: Inventory Management
  app.use('/api/v1/inventory', inventoryRoutes);

  // Module M2: Cycles and Applications
  app.use('/api/v1/cycles', cycleRoutes);

  // Modules M3, M4, M5: Eligibility, Preferences, Questionnaire
  app.use('/api/v1', preferenceRoutes);

  // Module M6: Deterministic Seeded Allocation Engine
  app.use('/api/v1', allocationRoutes);

  // Modules M7, M8: Warden Review, Overrides & Waitlist Promotion
  app.use('/api/v1/warden', wardenRoutes);

  // Module M9: Transactional Publication, PDF Letters & Analytics
  app.use('/api/v1/publication', publicationRoutes);

  // Global Error Handler
  app.use((err: any, req: Request, res: Response, next: NextFunction) => {
    console.error('[Error Handler]', err);
    res.status(err.status || 500).json({
      success: false,
      message: err.message || 'Internal Server Error',
      errors: err.errors || undefined,
    });
  });

  return app;
}

