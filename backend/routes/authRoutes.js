import { Router } from 'express';
import { body } from 'express-validator';
import { getCurrentAdmin, loginAdmin, logoutAdmin } from '../controllers/authController.js';
import { requireAdminAuth } from '../middleware/authMiddleware.js';
import { authRateLimiter } from '../middleware/rateLimiter.js';
import { requireDatabase } from '../middleware/requireDatabase.js';
import { validateRequest } from '../middleware/validateRequest.js';

const router = Router();

router.post(
  '/login',
  authRateLimiter,
  [
    body('identifier')
      .trim()
      .notEmpty()
      .isLength({ max: 120 })
      .withMessage('Username or email is required.'),
    body('password')
      .isString()
      .notEmpty()
      .isLength({ max: 200 })
      .withMessage('Password is required.'),
  ],
  validateRequest,
  requireDatabase,
  loginAdmin
);

router.post('/logout', logoutAdmin);

router.get('/me', requireAdminAuth, getCurrentAdmin);

export default router;
