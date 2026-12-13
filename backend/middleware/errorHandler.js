import { env } from '../config/env.js';

/**
 * Handles unmatched API or server routes with a consistent 404 JSON response.
 */
export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

/**
 * Centralized error middleware.
 * Never leaks internal stack traces or secrets in production responses.
 */
export function errorHandler(err, req, res, _next) {
  // Handle malformed JSON request bodies cleanly
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      message: 'Invalid JSON payload in request body.',
    });
  }

  // Handle CORS origin rejection
  if (err.message && err.message.startsWith('CORS blocked')) {
    return res.status(403).json({
      success: false,
      message: err.message,
    });
  }

  // Handle Mongoose validation errors
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors || {}).map((item) => ({
      field: item.path,
      message: item.message,
    }));
    return res.status(400).json({
      success: false,
      message: 'Database validation failed.',
      errors,
    });
  }

  // Handle invalid MongoDB ObjectId / type casts
  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: `Invalid identifier format for field "${err.path}".`,
    });
  }

  // Handle MongoDB duplicate key conflicts
  if (err.code === 11000) {
    const duplicateFields = Object.keys(err.keyPattern || {});
    return res.status(409).json({
      success: false,
      message: duplicateFields.length
        ? `Duplicate value for: ${duplicateFields.join(', ')}.`
        : 'A record with these unique details already exists.',
    });
  }

  const statusCode = err.statusCode || err.status || 500;
  const response = {
    success: false,
    message: statusCode >= 500 && env.isProduction
      ? 'An internal server error occurred.'
      : err.message || 'An unexpected error occurred.',
  };

  if (!env.isProduction && statusCode >= 500 && err.stack) {
    response.stack = err.stack;
  }

  return res.status(statusCode).json(response);
}
