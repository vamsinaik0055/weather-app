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

function sanitizePermittedLocation(rawLocation, permissionStatus, now) {
  if (permissionStatus !== 'granted' || !rawLocation || typeof rawLocation !== 'object') {
    return null;
  }
  const lat = Number(rawLocation.latitude);
  const lon = Number(rawLocation.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return null;
  }
  return {
    latitude: Math.round(lat * 100000) / 100000,
    longitude: Math.round(lon * 100000) / 100000,
    address: rawLocation.address ? String(rawLocation.address).trim().slice(0, 200) : '',
    city: rawLocation.city ? String(rawLocation.city).trim().slice(0, 100) : '',
    state: rawLocation.state ? String(rawLocation.state).trim().slice(0, 100) : '',
    country: rawLocation.country ? String(rawLocation.country).trim().slice(0, 100) : '',
    updatedAt: now,
  };
}

function sanitizeBatteryInfo(rawBattery, now) {
  if (!rawBattery || typeof rawBattery !== 'object') {
    return null;
  }
  const status = rawBattery.status;
  if (status === 'not_supported') {
    return {
      status: 'not_supported',
      levelPercent: null,
      charging: null,
      updatedAt: now,
    };
  }
  const level = Number(rawBattery.levelPercent);
  if (status === 'supported' && Number.isFinite(level) && level >= 0 && level <= 100) {
    const parsedTime = rawBattery.updatedAt ? new Date(rawBattery.updatedAt) : now;
    return {
      status: 'supported',
      levelPercent: Math.round(level),
      charging: typeof rawBattery.charging === 'boolean' ? rawBattery.charging : null,
      updatedAt: Number.isNaN(parsedTime.getTime()) ? now : parsedTime,
    };
  }
  return {
    status: 'unavailable',
    levelPercent: null,
    charging: null,
    updatedAt: now,
  };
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
  const normalizedLocationStatus = deviceInfo.locationPermissionStatus
    ? normalizeLocationStatus(deviceInfo.locationPermissionStatus)
    : undefined;

  if (normalizedLocationStatus) {
    safeDeviceUpdate.locationPermissionStatus = normalizedLocationStatus;
  }

  const sanitizedLocation = sanitizePermittedLocation(
    deviceInfo.location,
    normalizedLocationStatus,
    now
  );
  if (sanitizedLocation) {
    safeDeviceUpdate.location = sanitizedLocation;
  }

  const sanitizedBattery = sanitizeBatteryInfo(deviceInfo.battery, now);
  if (sanitizedBattery) {
    safeDeviceUpdate.battery = sanitizedBattery;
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
