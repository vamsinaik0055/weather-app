import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { AdminUser } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function getAdminCookieOptions() {
  return {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: env.isProduction ? 'none' : 'lax',
    maxAge: 8 * 60 * 60 * 1000, // 8 hours
    path: '/',
  };
}

export function extractSessionToken(req) {
  const cookieToken = req.cookies?.[env.cookieName];
  if (cookieToken) return cookieToken;

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return '';
}

/**
 * Protects all private admin API endpoints.
 * Rejects unauthenticated, expired, or invalid sessions with 401.
 */
export const requireAdminAuth = asyncHandler(async (req, res, next) => {
  if (!env.jwtSecret) {
    return res.status(500).json({
      success: false,
      message: 'Authentication secret is not configured on the server.',
    });
  }

  const token = extractSessionToken(req);
  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Please log in.',
    });
  }

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch (error) {
    res.clearCookie(env.cookieName, getAdminCookieOptions());
    const message =
      error.name === 'TokenExpiredError'
        ? 'Your session has expired. Please log in again.'
        : 'Invalid authentication session. Please log in again.';
    return res.status(401).json({
      success: false,
      code: error.name === 'TokenExpiredError' ? 'SESSION_EXPIRED' : 'INVALID_SESSION',
      message,
    });
  }

  if (payload?.role !== 'admin' || !payload?.sub) {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Administrator privileges required.',
    });
  }

  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      success: false,
      message: 'Database service is currently unavailable. Please try again later.',
    });
  }

  const admin = await AdminUser.findById(payload.sub)
    .select('username email createdAt lastLogin')
    .lean();

  if (!admin) {
    res.clearCookie(env.cookieName, getAdminCookieOptions());
    return res.status(401).json({
      success: false,
      message: 'Administrator account no longer exists.',
    });
  }

  req.admin = {
    id: String(admin._id),
    username: admin.username,
    email: admin.email,
    createdAt: admin.createdAt,
    lastLogin: admin.lastLogin,
  };

  return next();
});
