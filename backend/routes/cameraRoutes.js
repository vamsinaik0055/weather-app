import { Router } from 'express';
import { body, param, query } from 'express-validator';
import {
  adminStopCameraRequest,
  createCameraRequest,
  getVisitorActiveCameraRequest,
  listCameraRequests,
  respondToCameraRequest,
} from '../controllers/cameraController.js';
import { requireAdminAuth } from '../middleware/authMiddleware.js';
import { requireDatabase } from '../middleware/requireDatabase.js';
import { validateRequest } from '../middleware/validateRequest.js';

const router = Router();

// Admin-only routes
router.get(
  '/',
  requireAdminAuth,
  requireDatabase,
  [
    query('status').optional().isIn(['All', 'pending', 'accepted', 'declined', 'stopped', 'expired']),
    query('visitorId').optional().isString().isLength({ max: 64 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
  ],
  validateRequest,
  listCameraRequests
);

router.post(
  '/',
  requireAdminAuth,
  requireDatabase,
  [
    body('visitorId').trim().notEmpty().isLength({ max: 64 }).withMessage('Valid visitorId is required.'),
    body('reason')
      .trim()
      .notEmpty()
      .isLength({ min: 3, max: 240 })
      .withMessage('A clear purpose (3-240 characters) is required.'),
    body('expiresInMinutes').optional().isInt({ min: 1, max: 30 }),
  ],
  validateRequest,
  createCameraRequest
);

router.post(
  '/:requestId/stop',
  requireAdminAuth,
  requireDatabase,
  [param('requestId').trim().notEmpty().isLength({ max: 64 })],
  validateRequest,
  adminStopCameraRequest
);

// Visitor-scoped routes (validated by matching visitorId + requestId)
router.get(
  '/visitor/:visitorId',
  [param('visitorId').trim().notEmpty().isLength({ max: 64 })],
  validateRequest,
  requireDatabase,
  getVisitorActiveCameraRequest
);

router.post(
  '/:requestId/respond',
  [
    param('requestId').trim().notEmpty().isLength({ max: 64 }),
    body('visitorId').trim().notEmpty().isLength({ max: 64 }).withMessage('visitorId is required.'),
    body('action')
      .isIn(['accept', 'decline', 'stop', 'permission_denied', 'unsupported'])
      .withMessage('Unsupported camera response action.'),
  ],
  validateRequest,
  requireDatabase,
  respondToCameraRequest
);

export default router;
