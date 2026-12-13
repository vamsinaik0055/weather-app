import { Router } from 'express';
import { body } from 'express-validator';
import { recordAnalyticsEvent } from '../controllers/analyticsController.js';
import { getAnalyticsEventsList } from '../controllers/adminController.js';
import { requireAdminAuth } from '../middleware/authMiddleware.js';
import { requireDatabase } from '../middleware/requireDatabase.js';
import { validateRequest } from '../middleware/validateRequest.js';

const router = Router();

router.post(
  '/events',
  [
    body('visitorId').trim().notEmpty().isLength({ max: 64 }).withMessage('Valid visitorId is required.'),
    body('eventType')
      .isIn([
        'visit',
        'city_search',
        'weather_interaction',
        'location_permission',
        'forecast_interaction',
      ])
      .withMessage('Unsupported eventType.'),
    body('deviceInfo').optional().isObject(),
    body('deviceInfo.deviceCategory')
      .optional()
      .isIn(['Mobile', 'Tablet', 'Desktop', 'Unknown']),
    body('deviceInfo.browserVersion').optional().isString().isLength({ max: 32 }),
    body('deviceInfo.deviceReadingAt').optional().isISO8601(),
    body('deviceInfo.location').optional().isObject(),
    body('deviceInfo.battery').optional().isObject(),
    body('analyticsScope').optional().isIn(['consented', 'anonymous']),
    body('metadata').optional().isObject(),
  ],
  validateRequest,
  requireDatabase,
  recordAnalyticsEvent
);

router.get('/events', requireAdminAuth, requireDatabase, getAnalyticsEventsList);

export default router;
