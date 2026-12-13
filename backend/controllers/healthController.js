import { env } from '../config/env.js';
import { getDatabaseStatus } from '../config/db.js';

/**
 * Health check controller confirming the Express server and MongoDB status.
 */
export function getHealth(req, res) {
  res.status(200).json({
    success: true,
    status: 'ok',
    service: 'weather-backend',
    environment: env.nodeEnv,
    database: getDatabaseStatus(),
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
}
