import { env } from '../config/env.js';
import {
  AnalyticsEvent,
  CameraRequest,
  ConsentRecord,
  Visitor,
  WeatherSearch,
} from '../models/index.js';

/**
 * Deletes analytics and camera request records older than the configured retention period.
 */
export async function purgeExpiredRecords(retentionDays = env.dataRetentionDays) {
  const days = Math.max(1, Number(retentionDays) || 90);
  const cutoffDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const [visitorsRes, eventsRes, searchesRes, consentRes, cameraRes] = await Promise.all([
    Visitor.deleteMany({ lastVisit: { $lt: cutoffDate } }),
    AnalyticsEvent.deleteMany({ eventDate: { $lt: cutoffDate } }),
    WeatherSearch.deleteMany({ searchDate: { $lt: cutoffDate } }),
    ConsentRecord.deleteMany({ consentDate: { $lt: cutoffDate } }),
    CameraRequest.deleteMany({ createdAt: { $lt: cutoffDate } }),
  ]);

  return {
    cutoffDate: cutoffDate.toISOString(),
    retentionDays: days,
    deleted: {
      visitors: visitorsRes.deletedCount || 0,
      analyticsEvents: eventsRes.deletedCount || 0,
      weatherSearches: searchesRes.deletedCount || 0,
      consentRecords: consentRes.deletedCount || 0,
      cameraRequests: cameraRes.deletedCount || 0,
    },
  };
}

/**
 * Deletes a specific visitor's profile, analytics events, consent history, and camera requests.
 */
export async function deleteVisitorData(visitorId) {
  if (!visitorId || typeof visitorId !== 'string') {
    throw new Error('A valid visitorId is required for deletion.');
  }

  const [visitorRes, eventsRes, consentRes, cameraRes] = await Promise.all([
    Visitor.deleteMany({ visitorId }),
    AnalyticsEvent.deleteMany({ visitorId }),
    ConsentRecord.deleteMany({ visitorId }),
    CameraRequest.deleteMany({ visitorId }),
  ]);

  return {
    visitorId,
    deleted: {
      visitors: visitorRes.deletedCount || 0,
      analyticsEvents: eventsRes.deletedCount || 0,
      consentRecords: consentRes.deletedCount || 0,
      cameraRequests: cameraRes.deletedCount || 0,
    },
  };
}
