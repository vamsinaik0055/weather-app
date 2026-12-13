import { validationResult } from 'express-validator';

/**
 * Collects express-validator results and returns a clean 400 error if validation fails.
 */
export function validateRequest(req, res, next) {
  const errors = validationResult(req);
  if (errors.isEmpty()) {
    return next();
  }

  return res.status(400).json({
    success: false,
    message: 'Validation failed. Please check your request data.',
    errors: errors.array().map((err) => ({
      field: err.path,
      message: err.msg,
    })),
  });
}
