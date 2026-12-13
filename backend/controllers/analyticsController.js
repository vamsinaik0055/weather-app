import { AnalyticsEvent, ConsentRecord, Visitor } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const ALLOWED_LOCATION_STATUSES = new Set([
  'granted',
  'prompt',
  'denied',
  'unavailable',
  'unsupported',
  'unknown',
]);

const ALLOWED_DEVICE_CATEGORIES = new Set(['Mobile', 'Tablet', 'Desktop', 'Unknown']);

function normalizeLocationStatus(status) {
  if (typeof status === 'string' && ALLOWED_LOCATION_STATUSES.has(status)) {
    return status;
  }
  return 'unknown';
}

function normalizeDeviceCategory(category) {
  if (typeof category === 'string' && ALLOWED_DEVICE_CATEGORIES.has(category)) {
    return category;
  }
  return 'Unknown';
}

const ALLOWED_METADATA_KEYS = [
  'city',
  'country',
  'permissionStatus',
  'referrer',
  'unit',
  'action',
];

function sanitizeMetadata(rawMetadata) {
  if (!rawMetadata || typeof rawMetadata !== 'object') {
    return {};
  }
  const clean = {};
  for (const key of ALLOWED_METADATA_KEYS) {
    if (rawMetadata[key] !== undefined && rawMetadata[key] !== null) {
      clean[key] = String(rawMetadata[key]).slice(0, 250);
    }
  }
  return clean;
}

/**
 * Checks whether the visitor currently has active 'granted' analytics consent.
 */
export async function hasGrantedConsent(visitorId) {
  if (!visitorId) return false;
  const latest = await ConsentRecord.findOne({ visitorId })
    .sort({ consentDate: -1 })
    .select('consentStatus')
    .lean();
  return latest?.consentStatus === 'granted';
}

/**
 * Records a permitted analytics event and updates the Visitor summary.
 * Strictly blocks requests unless the visitor has active 'granted' consent.
 */
export const recordAnalyticsEvent = asyncHandler(async (req, res) => {
  const { visitorId, eventType, deviceInfo = {}, metadata = {} } = req.body;

  const consented = await hasGrantedConsent(visitorId);
  if (!consented) {
    return res.status(403).json({
      success: false,
      message: 'Analytics event rejected: visitor has not granted analytics consent.',
    });
  }

  const now = new Date();
  const safeDeviceUpdate = {
    lastVisit: now,
  };

  if (deviceInfo.deviceCategory) {
    safeDeviceUpdate.deviceCategory = normalizeDeviceCategory(deviceInfo.deviceCategory);
  }
  if (deviceInfo.browser) safeDeviceUpdate.browser = String(deviceInfo.browser).slice(0, 60);
  if (deviceInfo.operatingSystem) {
    safeDeviceUpdate.operatingSystem = String(deviceInfo.operatingSystem).slice(0, 60);
  }
  if (deviceInfo.screenResolution) {
    safeDeviceUpdate.screenResolution = String(deviceInfo.screenResolution).slice(0, 30);
  }
  if (deviceInfo.browserLanguage) {
    safeDeviceUpdate.browserLanguage = String(deviceInfo.browserLanguage).slice(0, 32);
  }
  if (deviceInfo.locationPermissionStatus) {
    safeDeviceUpdate.locationPermissionStatus = normalizeLocationStatus(
      deviceInfo.locationPermissionStatus
    );
  }

  await Visitor.findOneAndUpdate(
    { visitorId },
    {
      $set: safeDeviceUpdate,
      $setOnInsert: { visitorId, firstVisit: now },
    },
    { upsert: true, new: true, runValidators: true }
  );

  const event = await AnalyticsEvent.create({
    visitorId,
    eventType,
    eventDate: now,
    metadata: sanitizeMetadata(metadata),
  });

  return res.status(201).json({
    success: true,
    event: {
      id: event._id,
      visitorId: event.visitorId,
      eventType: event.eventType,
      eventDate: event.eventDate,
    },
  });
});
