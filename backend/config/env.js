import crypto from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config();

const rawOrigins = process.env.CORS_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173';
const ephemeralDevSecret =
  process.env.NODE_ENV === 'production' ? '' : crypto.randomBytes(32).toString('hex');

/**
 * Centralized, validated backend configuration loaded from environment variables.
 * Never hardcode database credentials, JWT secrets, or admin passwords here.
 */
export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  corsOrigins: rawOrigins
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  mongoUri: process.env.MONGODB_URI || '',
  dataRetentionDays: Math.max(1, Number(process.env.DATA_RETENTION_DAYS) || 90),
  allowAnonymousAnalytics: process.env.ALLOW_ANONYMOUS_ANALYTICS !== 'false',
  jwtSecret: process.env.JWT_SECRET || ephemeralDevSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  cookieName: process.env.COOKIE_NAME || 'weather_admin_session',
};

/**
 * Validates required environment variables when running in production mode.
 */
export function validateProductionEnv() {
  if (!env.isProduction) return { valid: true, missing: [] };

  const missing = [];
  if (!env.mongoUri) missing.push('MONGODB_URI');
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    missing.push('JWT_SECRET (minimum 32 characters)');
  }
  if (!process.env.CORS_ORIGIN) missing.push('CORS_ORIGIN');

  return {
    valid: missing.length === 0,
    missing,
  };
}
