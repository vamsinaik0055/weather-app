import mongoose from 'mongoose';

/**
 * Ensures MongoDB is connected before executing database-backed handlers.
 * Returns a clean 503 response instead of timing out if the DB is unavailable.
 */
export function requireDatabase(_req, res, next) {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      success: false,
      message: 'Database service is currently unavailable. Please try again later.',
    });
  }
  return next();
}
