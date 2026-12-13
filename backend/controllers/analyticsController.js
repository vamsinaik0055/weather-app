import mongoose from 'mongoose';
import { env } from '../config/env.js';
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
  const parsedTime = rawLocation.updatedAt ? new Date(rawLocation.updatedAt) : now;
  const safeUpdatedAt = Number.isNaN(parsedTime.getTime()) ? now : parsedTime;
  const rawAccuracy = rawLocation.accuracyMeters;
  const parsedAccuracy =
    rawAccuracy !== null &&
    rawAccuracy !== undefined &&
    rawAccuracy !== '' &&
    Number.isFinite(Number(rawAccuracy)) &&
    Number(rawAccuracy) >= 0
      ? Math.round(Number(rawAccuracy))
      : null;

  return {
    latitude: Math.round(lat * 100000) / 100000,
    longitude: Math.round(lon * 100000) / 100000,
    accuracyMeters: parsedAccuracy,
    address: rawLocation.address ? String(rawLocation.address).trim().slice(0, 200) : '',
    city: rawLocation.city ? String(rawLocation.city).trim().slice(0, 100) : '',
    state: rawLocation.state ? String(rawLocation.state).trim().slice(0, 100) : '',
    country: rawLocation.country ? String(rawLocation.country).trim().slice(0, 100) : '',
    updatedAt: safeUpdatedAt,
  };
}

function sanitizeBatteryInfo(rawBattery, now) {
  if (!rawBattery || typeof rawBattery !== 'object') {
    return null;
  }
  const status = rawBattery.status;
  const parsedTime = rawBattery.updatedAt ? new Date(rawBattery.updatedAt) : now;
  const safeUpdatedAt = Number.isNaN(parsedTime.getTime()) ? now : parsedTime;

  if (status === 'not_supported') {
    return {
      status: 'not_supported',
      levelPercent: null,
      charging: null,
      updatedAt: safeUpdatedAt,
    };
  }
  if (status === 'not_collected') {
    return {
      status: 'not_collected',
      levelPercent: null,
      charging: null,
      updatedAt: null,
    };
  }
  const level = Number(rawBattery.levelPercent);
  if (status === 'supported' && Number.isFinite(level) && level >= 0 && level <= 100) {
    return {
      status: 'supported',
      levelPercent: Math.round(level),
      charging: typeof rawBattery.charging === 'boolean' ? rawBattery.charging : null,
      updatedAt: safeUpdatedAt,
    };
  }
  return {
    status: 'unavailable',
    levelPercent: null,
    charging: null,
    updatedAt: safeUpdatedAt,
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
 * Checks whether privacy headers (Do Not Track / Global Privacy Control) block default analytics.
 */
export function isPrivacySignalBlocked(req) {
  const headers = req?.headers || {};
  return headers.dnt === '1' || headers['sec-gpc'] === '1';
}

/**
 * Returns the latest consent status string ('granted' | 'declined' | 'withdrawn' | null).
 */
export async function getLatestConsentStatus(visitorId) {
  if (!visitorId) return null;
  const latest = await ConsentRecord.findOne({ visitorId })
    .sort({ consentDate: -1 })
    .select('consentStatus')
    .lean();
  return latest?.consentStatus || null;
}

/**
 * Checks whether the visitor currently has active 'granted' analytics consent.
 */
export async function hasGrantedConsent(visitorId) {
  return (await getLatestConsentStatus(visitorId)) === 'granted';
}

/**
 * Determines whether analytics writes are allowed and at what tier ('consented' vs 'anonymous').
 * Rejects writes when visitor opted out/withdrew, when privacy signals are set, or when
 * anonymous default analytics is disabled or not requested.
 */
export async function resolveAnalyticsPermission(req, visitorId, analyticsScope) {
  const latestStatus = await getLatestConsentStatus(visitorId);

  if (latestStatus === 'granted') {
    return { allowed: true, mode: 'consented' };
  }

  if (latestStatus === 'declined' || latestStatus === 'withdrawn') {
    return {
      allowed: false,
      reason: 'Analytics blocked: visitor has opted out or withdrawn consent.',
    };
  }

  if (env.allowAnonymousAnalytics && analyticsScope === 'anonymous' && !isPrivacySignalBlocked(req)) {
    return { allowed: true, mode: 'anonymous' };
  }

  return {
    allowed: false,
    reason: 'Analytics event rejected: visitor has not granted analytics consent.',
  };
}

/**
 * Records a permitted analytics event and updates the Visitor summary.
 * Consented visitors may store detailed device/battery/location info; anonymous visitors
 * never store GPS coordinates, battery level, screen size, OS, language, or referrer.
 */
export const recordAnalyticsEvent = asyncHandler(async (req, res) => {
  const { visitorId, eventType, analyticsScope, deviceInfo = {}, metadata = {} } = req.body;

  const permission = await resolveAnalyticsPermission(req, visitorId, analyticsScope);
  if (!permission.allowed) {
    return res.status(403).json({
      success: false,
      message: permission.reason,
    });
  }

  const now = new Date();
  const safeDeviceUpdate = {
    lastVisit: now,
    collectionMode: permission.mode,
  };

  if (deviceInfo.deviceCategory) {
    safeDeviceUpdate.deviceCategory = normalizeDeviceCategory(deviceInfo.deviceCategory);
  }
  if (deviceInfo.browser) safeDeviceUpdate.browser = String(deviceInfo.browser).slice(0, 60);

  const normalizedLocationStatus = deviceInfo.locationPermissionStatus
    ? normalizeLocationStatus(deviceInfo.locationPermissionStatus)
    : undefined;

  if (normalizedLocationStatus) {
    safeDeviceUpdate.locationPermissionStatus = normalizedLocationStatus;
  }

  if (permission.mode === 'consented') {
    let existingVisitor = null;
    if (mongoose.connection.readyState === 1 || Visitor.findOne !== mongoose.Model.findOne) {
      try {
        const q = Visitor.findOne({ visitorId });
        if (q && typeof q.select === 'function') {
          existingVisitor = await q
            .select('location.updatedAt battery.updatedAt deviceReadingAt')
            .lean();
        }
      } catch {
        existingVisitor = null;
      }
    }

    if (deviceInfo.browserVersion) {
      safeDeviceUpdate.browserVersion = String(deviceInfo.browserVersion).trim().slice(0, 32);
    }
    if (deviceInfo.operatingSystem) {
      safeDeviceUpdate.operatingSystem = String(deviceInfo.operatingSystem).slice(0, 60);
    }
    if (deviceInfo.screenResolution) {
      safeDeviceUpdate.screenResolution = String(deviceInfo.screenResolution).slice(0, 30);
    }
    if (deviceInfo.browserLanguage) {
      safeDeviceUpdate.browserLanguage = String(deviceInfo.browserLanguage).slice(0, 32);
    }
    const parsedReadingAt = deviceInfo.deviceReadingAt ? new Date(deviceInfo.deviceReadingAt) : now;
    const candidateReadingAt = Number.isNaN(parsedReadingAt.getTime()) ? now : parsedReadingAt;
    const prevDeviceAt = existingVisitor?.deviceReadingAt
      ? new Date(existingVisitor.deviceReadingAt)
      : null;
    if (!prevDeviceAt || Number.isNaN(prevDeviceAt.getTime()) || candidateReadingAt >= prevDeviceAt) {
      safeDeviceUpdate.deviceReadingAt = candidateReadingAt;
    }

    const sanitizedLocation = sanitizePermittedLocation(
      deviceInfo.location,
      normalizedLocationStatus,
      now
    );
    if (sanitizedLocation) {
      const prevLocAt = existingVisitor?.location?.updatedAt
        ? new Date(existingVisitor.location.updatedAt)
        : null;
      if (!prevLocAt || Number.isNaN(prevLocAt.getTime()) || sanitizedLocation.updatedAt >= prevLocAt) {
        safeDeviceUpdate.location = sanitizedLocation;
      }
    }

    const sanitizedBattery = sanitizeBatteryInfo(deviceInfo.battery, now);
    if (sanitizedBattery) {
      const prevBatAt = existingVisitor?.battery?.updatedAt
        ? new Date(existingVisitor.battery.updatedAt)
        : null;
      if (
        !prevBatAt ||
        Number.isNaN(prevBatAt.getTime()) ||
        (sanitizedBattery.updatedAt && sanitizedBattery.updatedAt >= prevBatAt)
      ) {
        safeDeviceUpdate.battery = sanitizedBattery;
      }
    }
  }

  await Visitor.findOneAndUpdate(
    { visitorId },
    {
      $set: safeDeviceUpdate,
      $setOnInsert: { visitorId, firstVisit: now },
    },
    { upsert: true, new: true, runValidators: true }
  );

  const cleanMeta = sanitizeMetadata(metadata);
  if (permission.mode === 'anonymous') {
    delete cleanMeta.referrer;
    if (eventType === 'location_permission') {
      delete cleanMeta.city;
      delete cleanMeta.country;
    }
  }

  const event = await AnalyticsEvent.create({
    visitorId,
    eventType,
    eventDate: now,
    metadata: cleanMeta,
  });

  return res.status(201).json({
    success: true,
    analyticsMode: permission.mode,
    event: {
      id: event._id,
      visitorId: event.visitorId,
      eventType: event.eventType,
      eventDate: event.eventDate,
    },
  });
});
