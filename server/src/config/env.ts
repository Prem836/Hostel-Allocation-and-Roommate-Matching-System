import dotenv from 'dotenv';
import path from 'path';

// Load root and local .env
dotenv.config();
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

const NODE_ENV = process.env.NODE_ENV || 'development';

export const KNOWN_PLACEHOLDER_SECRETS = new Set([
  'dev-secret-key-change-in-production-12345',
  'super-secret-jwt-key-change-in-production-min-32-chars',
  'replace_with_a_secure_random_string_at_least_32_chars_long',
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  'replace_with_64_character_hex_string_32_bytes',
  'your-jwt-secret-here-min-32-chars-long',
  'your-64-character-hex-encryption-key-goes-here',
]);

export function validateProductionSecrets(env: {
  NODE_ENV?: string;
  JWT_SECRET?: string;
  DATA_ENCRYPTION_KEY?: string;
}): void {
  if (env.NODE_ENV !== 'production') return;

  const jwtSecret = env.JWT_SECRET;
  if (!jwtSecret || jwtSecret.length < 32 || KNOWN_PLACEHOLDER_SECRETS.has(jwtSecret)) {
    throw new Error(
      '[FATAL SECURITY ERROR] In production, JWT_SECRET must be set, at least 32 characters long, and cannot use known placeholder values. Generate one using: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"'
    );
  }

  const encryptionKey = env.DATA_ENCRYPTION_KEY;
  const is64Hex = /^[0-9a-fA-F]{64}$/.test(encryptionKey || '');
  if (!encryptionKey || !is64Hex || KNOWN_PLACEHOLDER_SECRETS.has(encryptionKey)) {
    throw new Error(
      '[FATAL SECURITY ERROR] In production, DATA_ENCRYPTION_KEY must be set, exactly 64 hex characters (32 bytes), and cannot use known placeholder values. Generate one using: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"'
    );
  }
}

const rawJwtSecret = process.env.JWT_SECRET;
const rawEncryptionKey = process.env.DATA_ENCRYPTION_KEY;

validateProductionSecrets({
  NODE_ENV,
  JWT_SECRET: rawJwtSecret,
  DATA_ENCRYPTION_KEY: rawEncryptionKey,
});

let jwtSecret: string = rawJwtSecret || '';
let encryptionKey: string = rawEncryptionKey || '';

if (NODE_ENV !== 'production') {
  // In development and test, provide clearly labelled defaults if unset, but log a warning
  if (!jwtSecret) {
    jwtSecret = 'DEV_INSECURE_JWT_SECRET_MIN_32_CHARS_DO_NOT_USE_IN_PROD!';
    console.warn('[SECURITY WARNING] JWT_SECRET is unset. Using insecure dev default.');
  }

  if (!encryptionKey) {
    encryptionKey = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    console.warn('[SECURITY WARNING] DATA_ENCRYPTION_KEY is unset. Using insecure dev default.');
  }
}

export const ENV = {
  NODE_ENV,
  PORT: parseInt(process.env.PORT || '5000', 10),
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:3000',
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/hostel_allocation?replicaSet=rs0',
  MONGODB_TEST_URI: process.env.MONGODB_TEST_URI || process.env.MONGODB_URI || 'mongodb://localhost:27017/hostel_allocation_test',
  REDIS_URL: process.env.REDIS_URL || '',
  REDIS_HOST: process.env.REDIS_HOST || 'localhost',
  REDIS_PORT: parseInt(process.env.REDIS_PORT || '6379', 10),
  JWT_SECRET: jwtSecret,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  DATA_ENCRYPTION_KEY: encryptionKey,
  INSTITUTION_ID: process.env.INSTITUTION_ID || 'inst_default_01',
  DEFAULT_ALLOCATION_SEED: parseInt(process.env.DEFAULT_ALLOCATION_SEED || '42', 10),
};


