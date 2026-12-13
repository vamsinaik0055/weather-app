import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';

let listenersAttached = false;

function attachConnectionListeners() {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on('connected', () => {
    console.log('MongoDB connected successfully.');
  });

  mongoose.connection.on('error', (error) => {
    // Log error message only — never log connection strings or credentials
    console.error('MongoDB connection error:', error.message);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnected.');
  });
}

/**
 * Connects to MongoDB Atlas using Mongoose.
 * Returns status cleanly so missing dev credentials do not expose secrets or crash health checks.
 */
export async function connectDatabase() {
  if (!env.mongoUri) {
    console.warn('MONGODB_URI is not set. Database features are paused until configured in .env.');
    return { connected: false, reason: 'not_configured' };
  }

  attachConnectionListeners();

  // On Windows setups where Node's DNS resolver defaults to loopback (127.0.0.1),
  // SRV lookups for mongodb+srv:// fail with ECONNREFUSED unless public DNS is set.
  const currentDns = dns.getServers();
  if (
    env.mongoUri.startsWith('mongodb+srv://') &&
    currentDns.every((ip) => ip === '127.0.0.1' || ip === '::1')
  ) {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }

  try {
    await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    return { connected: true };
  } catch (error) {
    console.error('Failed to connect to MongoDB:', error.message);
    return { connected: false, reason: error.message };
  }
}

export function getDatabaseStatus() {
  if (!env.mongoUri && mongoose.connection.readyState === 0) {
    return 'not_configured';
  }
  const stateMap = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return stateMap[mongoose.connection.readyState] || 'unknown';
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
}
