import { Router } from 'express';
import healthRoutes from './healthRoutes.js';
import authRoutes from './authRoutes.js';
import adminRoutes from './adminRoutes.js';
import visitorRoutes from './visitorRoutes.js';
import analyticsRoutes from './analyticsRoutes.js';
import searchRoutes from './searchRoutes.js';
import consentRoutes from './consentRoutes.js';
import cameraRoutes from './cameraRoutes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/admin', adminRoutes);
router.use('/visitors', visitorRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/weather-searches', searchRoutes);
router.use('/consent', consentRoutes);
router.use('/camera-requests', cameraRoutes);

export default router;
