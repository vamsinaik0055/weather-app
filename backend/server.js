import { pathToFileURL } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env, validateProductionEnv } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { purgeExpiredRecords } from './services/retentionService.js';
import apiRoutes from './routes/index.js';
import healthRoutes from './routes/healthRoutes.js';
import { createApiRateLimiter } from './middleware/rateLimiter.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

/**
 * Creates and configures the Express application with security headers,
 * CORS restrictions, JSON parsing, rate limiting, and centralized error handling.
 */
export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Security HTTP headers
  app.use(helmet());

  // Strict CORS policy based on configured frontend origins
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.corsOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error(`CORS blocked: origin ${origin} is not allowed.`));
      },
      credentials: true,
    })
  );

  // Body & cookie parsers
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false }));
  app.use(cookieParser());

  // Mount health check before rate limiting so platform health probes never hit 429
  app.use('/api/health', healthRoutes);

  // Rate limiting on all other /api routes
  app.use('/api', createApiRateLimiter());

  // Mount version-clean REST API routes
  app.use('/api', apiRoutes);

  // Centralized 404 and error handlers
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();

// Start server only when server.js is executed directly
const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  const prodCheck = validateProductionEnv();
  if (!prodCheck.valid) {
    console.error(
      `Missing or weak production configuration: ${prodCheck.missing.join(', ')}. Refusing to start insecurely.`
    );
    process.exit(1);
  }

  connectDatabase().then((dbStatus) => {
    let retentionTimer = null;
    if (dbStatus.connected) {
      // Schedule daily retention sweep without blocking process exit
      retentionTimer = setInterval(() => {
        purgeExpiredRecords(env.dataRetentionDays).catch((err) => {
          console.error('Scheduled retention cleanup failed:', err.message);
        });
      }, 24 * 60 * 60 * 1000);
      retentionTimer.unref();
    }

    const server = app.listen(env.port, () => {
      console.log(`Weather backend running on http://localhost:${env.port} (${env.nodeEnv})`);
    });

    const shutdown = async () => {
      if (retentionTimer) clearInterval(retentionTimer);
      server.close(async () => {
        await disconnectDatabase();
        process.exit(0);
      });
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  });
}

export default app;
