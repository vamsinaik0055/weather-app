/**
 * Wraps async route controllers so unexpected errors pass cleanly to Express error middleware.
 */
export function asyncHandler(fn) {
  return function wrappedHandler(req, res, next) {
    return Promise.resolve(fn(req, res, next)).catch(next);
  };
}
