import rateLimit from 'express-rate-limit';

/**
 * Creates a general API rate limiter to protect backend endpoints from abuse.
 * Excludes /api/health so Render platform health checks are never throttled.
 */
export function createApiRateLimiter(max = 200) {
  return rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: (req) =>
      req.path === '/health' ||
      req.path === '/health/' ||
      req.originalUrl === '/api/health',
    message: {
      success: false,
      message: 'Too many requests from this IP. Please try again later.',
    },
  });
}

export const apiRateLimiter = createApiRateLimiter();

/**
 * Stricter rate limiter reserved for admin authentication routes (Phase 8).
 */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many login attempts. Please wait 15 minutes before trying again.',
  },
});
