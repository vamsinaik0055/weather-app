import { Router } from 'express';
import { body } from 'express-validator';
import { recordWeatherSearch } from '../controllers/searchController.js';
import { getWeatherSearchesSummary } from '../controllers/adminController.js';
import { requireAdminAuth } from '../middleware/authMiddleware.js';
import { requireDatabase } from '../middleware/requireDatabase.js';
import { validateRequest } from '../middleware/validateRequest.js';

const router = Router();

router.post(
  '/',
  [
    body('visitorId').trim().notEmpty().isLength({ max: 64 }).withMessage('visitorId is required.'),
    body('city').trim().notEmpty().isLength({ max: 100 }).withMessage('City name is required.'),
    body('country').optional().trim().isLength({ max: 100 }),
    body('analyticsScope').optional().isIn(['consented', 'anonymous']),
  ],
  validateRequest,
  requireDatabase,
  recordWeatherSearch
);

router.get('/', requireAdminAuth, requireDatabase, getWeatherSearchesSummary);

export default router;
