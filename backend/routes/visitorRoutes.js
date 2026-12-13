import { Router } from 'express';
import {
  getVisitorDetails,
  listVisitors,
  removeVisitorRecord,
  visitorIdParamValidator,
  visitorListValidators,
} from '../controllers/visitorController.js';
import { requireAdminAuth } from '../middleware/authMiddleware.js';
import { requireDatabase } from '../middleware/requireDatabase.js';
import { validateRequest } from '../middleware/validateRequest.js';

const router = Router();

router.use(requireAdminAuth, requireDatabase);

router.get('/', visitorListValidators, validateRequest, listVisitors);
router.get('/:visitorId', visitorIdParamValidator, validateRequest, getVisitorDetails);
router.delete('/:visitorId', visitorIdParamValidator, validateRequest, removeVisitorRecord);

export default router;
