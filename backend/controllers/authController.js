import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AdminUser } from '../models/index.js';
import { getAdminCookieOptions } from '../middleware/authMiddleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Authenticates an administrator by username or email + password.
 * Issues an HTTP-only signed JWT session cookie.
 */
export const loginAdmin = asyncHandler(async (req, res) => {
  if (!env.jwtSecret) {
    return res.status(500).json({
      success: false,
      message: 'Authentication secret (JWT_SECRET) is not configured on the server.',
    });
  }

  const { identifier, password } = req.body;
  const normalized = String(identifier).trim().toLowerCase();

  const admin = await AdminUser.findOne({
    $or: [{ username: normalized }, { email: normalized }],
  }).select('+passwordHash');

  // Always run constant-time style generic error to prevent user enumeration
  if (!admin) {
    return res.status(401).json({
      success: false,
      message: 'Invalid username/email or password.',
    });
  }

  const isPasswordValid = await bcrypt.compare(password, admin.passwordHash);
  if (!isPasswordValid) {
    return res.status(401).json({
      success: false,
      message: 'Invalid username/email or password.',
    });
  }

  admin.lastLogin = new Date();
  await admin.save();

  const token = jwt.sign(
    {
      sub: String(admin._id),
      username: admin.username,
      role: 'admin',
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );

  res.cookie(env.cookieName, token, getAdminCookieOptions());

  return res.status(200).json({
    success: true,
    message: 'Login successful.',
    admin: {
      id: String(admin._id),
      username: admin.username,
      email: admin.email,
      lastLogin: admin.lastLogin,
    },
  });
});

/**
 * Logs out the current admin by clearing the HTTP-only session cookie.
 */
export function logoutAdmin(_req, res) {
  res.clearCookie(env.cookieName, getAdminCookieOptions());
  return res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
}

/**
 * Returns the currently authenticated administrator profile.
 */
export function getCurrentAdmin(req, res) {
  return res.status(200).json({
    success: true,
    admin: req.admin,
  });
}
