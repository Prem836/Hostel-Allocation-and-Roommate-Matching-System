import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { encryptJSON, decryptJSON } from '../src/utils/crypto.js';
import { User } from '../src/modules/auth/user.model.js';
import { ENV, validateProductionSecrets } from '../src/config/env.js';

describe('Phase 0 Baseline Tests', () => {
  const app = createApp();

  describe('Health and Root Endpoints', () => {
    it('GET /health returns 200 with service status', async () => {
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(res.body.service).toBe('hostel-allocation-api');
    });

    it('GET /api/v1 returns API details and module list', async () => {
      const res = await request(app).get('/api/v1');
      expect(res.status).toBe(200);
      expect(res.body.version).toBe('1.0.0');
      expect(Array.isArray(res.body.modules)).toBe(true);
      expect(res.body.modules).toContain('M1-Inventory');
    });
  });

  describe('AES-256-GCM Encryption Utilities', () => {
    it('correctly encrypts and decrypts sensitive lifestyle questionnaire payload', () => {
      const sampleQuestionnaire = {
        sleepSchedule: 0.8,
        studyHabit: 0.5,
        cleanliness: 0.9,
        noiseTolerance: 0.2,
        smokingTolerance: 0.0,
        personalNotes: 'Strictly quiet after 11 PM',
      };

      const encrypted = encryptJSON(sampleQuestionnaire);
      expect(encrypted).toHaveProperty('iv');
      expect(encrypted).toHaveProperty('ciphertext');
      expect(encrypted).toHaveProperty('tag');

      const decrypted = decryptJSON<typeof sampleQuestionnaire>(encrypted);
      expect(decrypted).toEqual(sampleQuestionnaire);
    });
  });

  describe('Auth Route Validation', () => {
    it('POST /api/v1/auth/register rejects invalid email or missing fields with 400', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          registrationNumber: 'ST123',
          email: 'not-an-email',
          password: 'short',
          fullName: 'Test Student',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toBe('Validation failed');
    });

    it('POST /api/v1/auth/login rejects empty payload with 400', async () => {
      const res = await request(app).post('/api/v1/auth/login').send({});
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('GET /api/v1/auth/me returns 401 when no token is supplied', async () => {
      const res = await request(app).get('/api/v1/auth/me');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('registering with "role":"SYSADMIN" still yields a STUDENT', async () => {
      const mockCreatedUser = {
        _id: '507f1f77bcf86cd799439011',
        institutionId: 'inst_default_01',
        registrationNumber: 'STU_ATTEMPT_ADMIN',
        email: 'attacker@campus.edu',
        fullName: 'Attacker User',
        gender: 'MALE',
        role: 'STUDENT',
        isAccessibleNeed: false,
        toObject() {
          return { ...this };
        },
      };

      jest.spyOn(User, 'findOne').mockResolvedValueOnce(null);
      const createSpy = jest.spyOn(User, 'create').mockResolvedValueOnce(mockCreatedUser as any);

      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          registrationNumber: 'STU_ATTEMPT_ADMIN',
          email: 'attacker@campus.edu',
          password: 'Password123!',
          fullName: 'Attacker User',
          gender: 'MALE',
          role: 'SYSADMIN',
          assignedHostelId: '507f1f77bcf86cd799439099',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.role).toBe('STUDENT');
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          role: 'STUDENT',
        })
      );
      expect(createSpy.mock.calls[0][0]).not.toHaveProperty('assignedHostelId');
    });

    it('POST /api/v1/auth/staff returns 401 without token', async () => {
      const res = await request(app)
        .post('/api/v1/auth/staff')
        .send({
          registrationNumber: 'WRD001',
          email: 'warden@campus.edu',
          password: 'Password123!',
          fullName: 'Hostel Warden',
          gender: 'FEMALE',
          role: 'WARDEN',
        });

      expect(res.status).toBe(401);
    });

    it('POST /api/v1/auth/staff returns 403 for a STUDENT', async () => {
      const studentToken = jwt.sign(
        { userId: '507f1f77bcf86cd799439011', role: 'STUDENT', institutionId: 'inst_default_01', gender: 'MALE' },
        ENV.JWT_SECRET
      );

      const res = await request(app)
        .post('/api/v1/auth/staff')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          registrationNumber: 'WRD001',
          email: 'warden@campus.edu',
          password: 'Password123!',
          fullName: 'Hostel Warden',
          gender: 'FEMALE',
          role: 'WARDEN',
        });

      expect(res.status).toBe(403);
    });

    it('POST /api/v1/auth/staff returns 201 for a SYSADMIN', async () => {
      const sysadminToken = jwt.sign(
        { userId: '507f1f77bcf86cd799439012', role: 'SYSADMIN', institutionId: 'inst_default_01', gender: 'OTHER' },
        ENV.JWT_SECRET
      );

      const mockWarden = {
        _id: '507f1f77bcf86cd799439013',
        institutionId: 'inst_default_01',
        registrationNumber: 'WRD001',
        email: 'warden@campus.edu',
        fullName: 'Hostel Warden',
        gender: 'FEMALE',
        role: 'WARDEN',
        toObject() {
          return { ...this };
        },
      };

      jest.spyOn(User, 'findOne').mockResolvedValueOnce(null);
      jest.spyOn(User, 'create').mockResolvedValueOnce(mockWarden as any);

      const res = await request(app)
        .post('/api/v1/auth/staff')
        .set('Authorization', `Bearer ${sysadminToken}`)
        .send({
          registrationNumber: 'WRD001',
          email: 'warden@campus.edu',
          password: 'Password123!',
          fullName: 'Hostel Warden',
          gender: 'FEMALE',
          role: 'WARDEN',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.role).toBe('WARDEN');
    });
  });

  describe('Production Environment Secret Validation', () => {
    it('throws in production if JWT_SECRET is missing or shorter than 32 chars', () => {
      expect(() => {
        validateProductionSecrets({
          NODE_ENV: 'production',
          JWT_SECRET: 'short-secret',
          DATA_ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
        });
      }).toThrow(/JWT_SECRET must be set, at least 32 characters/);
    });

    it('throws in production if JWT_SECRET is a known placeholder', () => {
      expect(() => {
        validateProductionSecrets({
          NODE_ENV: 'production',
          JWT_SECRET: 'super-secret-jwt-key-change-in-production-min-32-chars',
          DATA_ENCRYPTION_KEY: 'a'.repeat(64),
        });
      }).toThrow(/cannot use known placeholder values/);
    });

    it('throws in production if DATA_ENCRYPTION_KEY is not 64 hex characters', () => {
      expect(() => {
        validateProductionSecrets({
          NODE_ENV: 'production',
          JWT_SECRET: 'valid-secure-production-jwt-secret-with-plenty-of-entropy-12345',
          DATA_ENCRYPTION_KEY: 'not-hex-and-too-short',
        });
      }).toThrow(/DATA_ENCRYPTION_KEY must be set, exactly 64 hex characters/);
    });

    it('passes in production when valid 32+ char secret and 64 hex key are supplied', () => {
      expect(() => {
        validateProductionSecrets({
          NODE_ENV: 'production',
          JWT_SECRET: 'valid-secure-production-jwt-secret-with-plenty-of-entropy-12345',
          DATA_ENCRYPTION_KEY: 'e'.repeat(64),
        });
      }).not.toThrow();
    });
  });
});

