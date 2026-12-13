import { Router } from 'express';
import { getAdminDashboardStats } from '../controllers/adminController.js';
import {
  exportVisitorsCsv,
  retentionCleanupValidator,
  runRetentionCleanup,
} from '../controllers/visitorController.js';
import { requireAdminAuth } from '../middleware/authMiddleware.js';
import { requireDatabase } from '../middleware/requireDatabase.js';
import { validateRequest } from '../middleware/validateRequest.js';

const router = Router();

router.use(requireAdminAuth, requireDatabase);

router.get('/stats', getAdminDashboardStats);
router.get('/export/csv', exportVisitorsCsv);
router.post('/retention/cleanup', retentionCleanupValidator, validateRequest, runRetentionCleanup);

export default router;
