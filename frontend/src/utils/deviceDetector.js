/**
 * Non-invasive browser & device category estimator.
 * Estimates general category, browser name + version, and OS using standard navigator properties.
 * Never claims exact hardware phone models and never uses invasive fingerprinting.
 */

export function estimateDeviceCategory(userAgent = '', maxTouchPoints = 0, screenWidth = 1024) {
  const ua = userAgent.toLowerCase();

  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) {
    return 'Tablet';
  }
  if (/mobi|iphone|ipod|android.*mobile|windows phone|blackberry/i.test(ua)) {
    return 'Mobile';
  }
  if (maxTouchPoints > 1 && /macintosh/i.test(ua)) {
    return 'Tablet';
  }
  if (maxTouchPoints > 1 && screenWidth <= 1024 && screenWidth >= 600) {
    return 'Tablet';
  }
  if (screenWidth > 0 && screenWidth < 600 && maxTouchPoints > 0) {
    return 'Mobile';
  }
  return userAgent ? 'Desktop' : 'Unknown';
}

const BROWSER_MATCHERS = [
  { name: 'Edge', pattern: /(?:EdgA?|EdgiOS)\/([\d.]+)/i },
  { name: 'Opera', pattern: /(?:OPR|Opera)\/([\d.]+)/i },
  { name: 'Samsung Internet', pattern: /SamsungBrowser\/([\d.]+)/i },
  { name: 'Firefox', pattern: /(?:Firefox|FxiOS)\/([\d.]+)/i },
  { name: 'Chrome', pattern: /(?:CriOS|Chrome)\/([\d.]+)/i },
  { name: 'Safari', pattern: /Version\/([\d.]+).*Safari\//i },
];

export function estimateBrowserInfo(userAgent = '') {
  const ua = String(userAgent || '');
  if (!ua) return { name: 'Unknown', version: '' };

  for (const matcher of BROWSER_MATCHERS) {
    const match = ua.match(matcher.pattern);
    if (match) {
      return { name: matcher.name, version: match[1] || '' };
    }
  }
  if (/Safari\//i.test(ua)) {
    return { name: 'Safari', version: '' };
  }
  return { name: 'Other', version: '' };
}

export function estimateBrowserName(userAgent = '') {
  return estimateBrowserInfo(userAgent).name;
}

export function estimateOperatingSystem(
  userAgent = '',
  { platformHint = '', maxTouchPoints = 0 } = {}
) {
  const ua = String(userAgent || '');
  const hint = String(platformHint || '').trim();

  if (/Windows NT/i.test(ua) || /^Windows$/i.test(hint)) return 'Windows';
  if (/Android/i.test(ua) || /^Android$/i.test(hint)) return 'Android';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
  if (/Mac OS X|Macintosh/i.test(ua) && maxTouchPoints > 1) return 'iOS';
  if (/Mac OS X|Macintosh/i.test(ua) || /^macOS$/i.test(hint)) return 'macOS';
  if (/CrOS/i.test(ua) || /^Chrome\s?OS$/i.test(hint)) return 'ChromeOS';
  if (/Linux/i.test(ua) || /^Linux$/i.test(hint)) return 'Linux';
  return 'Unknown';
}

const VALID_LOCATION_STATUSES = new Set([
  'granted',
  'prompt',
  'denied',
  'unavailable',
  'unsupported',
  'unknown',
]);

export function normalizeLocationPermissionStatus(status) {
  return VALID_LOCATION_STATUSES.has(status) ? status : 'unknown';
}

/**
 * Collects minimal, non-sensitive device info for default anonymous analytics
 * (device category, browser family, and permission outcome flag only).
 * Never reads battery, browser version, GPS coordinates, screen resolution, OS, or language.
 */
export function collectAnonymousDeviceInfo(locationPermissionStatus = 'unknown') {
  const safeLocationStatus = normalizeLocationPermissionStatus(locationPermissionStatus);
  if (typeof navigator === 'undefined' || typeof window === 'undefined') {
    return {
      deviceCategory: 'Unknown',
      browser: 'Unknown',
      locationPermissionStatus: safeLocationStatus,
    };
  }
  return {
    deviceCategory: estimateDeviceCategory(
      navigator.userAgent || '',
      navigator.maxTouchPoints || 0,
      window.screen?.width || 0
    ),
    browser: estimateBrowserName(navigator.userAgent || ''),
    locationPermissionStatus: safeLocationStatus,
  };
}

export function collectPermittedDeviceInfo(
  locationPermissionStatus = 'unknown',
  { locationDetails = null, batteryInfo = null } = {}
) {
  const safeLocationStatus = normalizeLocationPermissionStatus(locationPermissionStatus);
  const readingTimestamp = new Date().toISOString();

  let baseInfo;
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    baseInfo = {
      deviceCategory: 'Unknown',
      browser: 'Unknown',
      browserVersion: '',
      operatingSystem: 'Unknown',
      screenResolution: 'Not supported',
      browserLanguage: 'Unavailable',
      deviceReadingAt: readingTimestamp,
      locationPermissionStatus: safeLocationStatus,
    };
  } else {
    const ua = navigator.userAgent || '';
    const maxTouchPoints = navigator.maxTouchPoints || 0;
    const platformHint = navigator.userAgentData?.platform || '';
    const browserInfo = estimateBrowserInfo(ua);
    const screenW = window.screen?.width;
    const screenH = window.screen?.height;
    const resolution =
      typeof screenW === 'number' && screenW > 0 && typeof screenH === 'number' && screenH > 0
        ? `${screenW}x${screenH}`
        : window.innerWidth > 0 && window.innerHeight > 0
          ? `${window.innerWidth}x${window.innerHeight}`
          : 'Unavailable';
    const lang =
      navigator.language ||
      (Array.isArray(navigator.languages) ? navigator.languages[0] : '') ||
      'Unavailable';

    baseInfo = {
      deviceCategory: estimateDeviceCategory(ua, maxTouchPoints, screenW || 0),
      browser: browserInfo.name,
      browserVersion: browserInfo.version,
      operatingSystem: estimateOperatingSystem(ua, { platformHint, maxTouchPoints }),
      screenResolution: resolution,
      browserLanguage: lang,
      deviceReadingAt: readingTimestamp,
      locationPermissionStatus: safeLocationStatus,
    };
  }

  if (
    safeLocationStatus === 'granted' &&
    locationDetails &&
    typeof locationDetails.latitude === 'number' &&
    typeof locationDetails.longitude === 'number'
  ) {
    const rawAcc = locationDetails.accuracyMeters;
    const accuracyMeters =
      rawAcc !== null && rawAcc !== undefined && Number.isFinite(Number(rawAcc)) && Number(rawAcc) >= 0
        ? Math.round(Number(rawAcc))
        : null;

    baseInfo.location = {
      latitude: locationDetails.latitude,
      longitude: locationDetails.longitude,
      accuracyMeters,
      address: locationDetails.address || '',
      city: locationDetails.city || locationDetails.name || '',
      state: locationDetails.state || locationDetails.admin1 || '',
      country: locationDetails.country || '',
      updatedAt: locationDetails.updatedAt || readingTimestamp,
    };
  }

  if (batteryInfo && typeof batteryInfo === 'object') {
    baseInfo.battery = batteryInfo;
  }

  return baseInfo;
}

export function getSafeReferrer() {
  if (typeof document === 'undefined' || !document.referrer) return '';
  try {
    const url = new URL(document.referrer);
    return url.origin;
  } catch {
    return '';
  }
}

export function formatBatteryManagerReading(battery, checkedAt = new Date().toISOString()) {
  if (typeof battery?.level !== 'number' || Number.isNaN(battery.level)) {
    return {
      status: 'unavailable',
      supported: true,
      levelPercent: null,
      charging: null,
      updatedAt: checkedAt,
      label: 'Unavailable',
    };
  }
  return {
    status: 'supported',
    supported: true,
    levelPercent: Math.round(battery.level * 100),
    charging: typeof battery.charging === 'boolean' ? battery.charging : null,
    updatedAt: checkedAt,
  };
}

const DEFAULT_BATTERY_TIMEOUT_MS = 2500;

export async function getOptionalBatteryStatus(timeoutMs = DEFAULT_BATTERY_TIMEOUT_MS) {
  const checkedAt = new Date().toISOString();

  if (typeof navigator === 'undefined' || typeof navigator.getBattery !== 'function') {
    return {
      status: 'not_supported',
      supported: false,
      levelPercent: null,
      charging: null,
      updatedAt: checkedAt,
      label: 'Not supported',
    };
  }
  let timerId = null;
  try {
    const timeoutPromise = new Promise((_resolve, reject) => {
      timerId = setTimeout(() => reject(new Error('Battery API timed out')), timeoutMs);
    });
    const battery = await Promise.race([
      Promise.resolve(navigator.getBattery()),
      timeoutPromise,
    ]);
    return formatBatteryManagerReading(battery, checkedAt);
  } catch {
    return {
      status: 'unavailable',
      supported: true,
      levelPercent: null,
      charging: null,
      updatedAt: checkedAt,
      label: 'Unavailable',
    };
  } finally {
    if (timerId) {
      clearTimeout(timerId);
    }
  }
}

/**
 * Subscribes to Battery Status API levelchange and chargingchange events when supported.
 * Returns an async cleanup function that detaches listeners immediately on stop/withdrawal.
 */
export function subscribeBatteryChanges(onChange) {
  if (typeof navigator === 'undefined' || typeof navigator.getBattery !== 'function') {
    return () => {};
  }

  let disposed = false;
  let batteryRef = null;
  const handleBatteryUpdate = () => {
    if (disposed || !batteryRef) return;
    onChange?.(formatBatteryManagerReading(batteryRef, new Date().toISOString()));
  };

  Promise.resolve(navigator.getBattery())
    .then((battery) => {
      if (disposed || !battery) return;
      batteryRef = battery;
      handleBatteryUpdate();
      if (typeof battery.addEventListener === 'function') {
        battery.addEventListener('levelchange', handleBatteryUpdate);
        battery.addEventListener('chargingchange', handleBatteryUpdate);
      }
    })
    .catch(() => {
      if (!disposed) {
        onChange?.({
          status: 'unavailable',
          supported: false,
          levelPercent: null,
          charging: null,
          updatedAt: new Date().toISOString(),
          label: 'Unavailable',
        });
      }
    });

  return () => {
    disposed = true;
    if (batteryRef && typeof batteryRef.removeEventListener === 'function') {
      batteryRef.removeEventListener('levelchange', handleBatteryUpdate);
      batteryRef.removeEventListener('chargingchange', handleBatteryUpdate);
    }
  };
}
