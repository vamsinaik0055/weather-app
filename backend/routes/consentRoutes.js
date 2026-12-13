import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  deleteSelfAnalyticsData,
  getConsentStatus,
  saveConsentDecision,
} from '../controllers/consentController.js';
import { requireDatabase } from '../middleware/requireDatabase.js';
import { validateRequest } from '../middleware/validateRequest.js';

const router = Router();

router.post(
  '/',
  [
    body('visitorId').trim().notEmpty().isLength({ max: 64 }).withMessage('Valid visitorId is required.'),
    body('consentStatus')
      .isIn(['granted', 'declined', 'withdrawn'])
      .withMessage('consentStatus must be granted, declined, or withdrawn.'),
    body('policyVersion').optional().isString().isLength({ max: 20 }),
  ],
  validateRequest,
  requireDatabase,
  saveConsentDecision
);

router.get(
  '/:visitorId',
  [param('visitorId').trim().notEmpty().isLength({ max: 64 })],
  validateRequest,
  requireDatabase,
  getConsentStatus
);

router.delete(
  '/:visitorId',
  [param('visitorId').trim().notEmpty().isLength({ max: 64 })],
  validateRequest,
  requireDatabase,
  deleteSelfAnalyticsData
);

export default router;
