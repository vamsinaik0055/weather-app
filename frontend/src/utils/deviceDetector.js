/**
 * Non-invasive browser & device category estimator.
 * Estimates general category, browser, and OS using standard navigator properties.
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
  if (maxTouchPoints > 1 && screenWidth <= 1024 && screenWidth >= 600) {
    return 'Tablet';
  }
  if (screenWidth > 0 && screenWidth < 600 && maxTouchPoints > 0) {
    return 'Mobile';
  }
  return userAgent ? 'Desktop' : 'Unknown';
}

export function estimateBrowserName(userAgent = '') {
  const ua = userAgent;
  if (!ua) return 'Unknown';
  if (/Edg\//i.test(ua)) return 'Edge';
  if (/OPR\//i.test(ua) || /Opera/i.test(ua)) return 'Opera';
  if (/Firefox\//i.test(ua)) return 'Firefox';
  if (/CriOS\//i.test(ua) || /Chrome\//i.test(ua)) return 'Chrome';
  if (/Safari\//i.test(ua)) return 'Safari';
  return 'Other';
}

export function estimateOperatingSystem(userAgent = '') {
  const ua = userAgent;
  if (!ua) return 'Unknown';
  if (/Windows NT/i.test(ua)) return 'Windows';
  if (/Android/i.test(ua)) return 'Android';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
  if (/Mac OS X|Macintosh/i.test(ua)) return 'macOS';
  if (/Linux/i.test(ua)) return 'Linux';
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
 * Never reads battery, GPS coordinates, screen resolution, OS, or language.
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

  const baseInfo =
    typeof window === 'undefined' || typeof navigator === 'undefined'
      ? {
          deviceCategory: 'Unknown',
          browser: 'Unknown',
          operatingSystem: 'Unknown',
          screenResolution: 'Not supported',
          browserLanguage: 'Unknown',
          locationPermissionStatus: safeLocationStatus,
        }
      : {
          deviceCategory: estimateDeviceCategory(
            navigator.userAgent || '',
            navigator.maxTouchPoints || 0,
            window.screen?.width || 0
          ),
          browser: estimateBrowserName(navigator.userAgent || ''),
          operatingSystem: estimateOperatingSystem(navigator.userAgent || ''),
          screenResolution:
            window.screen?.width && window.screen?.height
              ? `${window.screen.width}x${window.screen.height}`
              : 'Not supported',
          browserLanguage: navigator.language || 'Unknown',
          locationPermissionStatus: safeLocationStatus,
        };

  if (
    safeLocationStatus === 'granted' &&
    locationDetails &&
    typeof locationDetails.latitude === 'number' &&
    typeof locationDetails.longitude === 'number'
  ) {
    baseInfo.location = {
      latitude: locationDetails.latitude,
      longitude: locationDetails.longitude,
      address: locationDetails.address || '',
      city: locationDetails.city || locationDetails.name || '',
      state: locationDetails.state || locationDetails.admin1 || '',
      country: locationDetails.country || '',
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

export async function getOptionalBatteryStatus() {
  if (typeof navigator === 'undefined' || typeof navigator.getBattery !== 'function') {
    return {
      status: 'not_supported',
      supported: false,
      levelPercent: null,
      charging: null,
      updatedAt: null,
      label: 'Not supported',
    };
  }
  try {
    const battery = await navigator.getBattery();
    if (typeof battery?.level !== 'number' || Number.isNaN(battery.level)) {
      return {
        status: 'unavailable',
        supported: true,
        levelPercent: null,
        charging: null,
        updatedAt: new Date().toISOString(),
        label: 'Unavailable',
      };
    }
    return {
      status: 'supported',
      supported: true,
      levelPercent: Math.round(battery.level * 100),
      charging: typeof battery.charging === 'boolean' ? battery.charging : null,
      updatedAt: new Date().toISOString(),
    };
  } catch {
    return {
      status: 'unavailable',
      supported: false,
      levelPercent: null,
      charging: null,
      updatedAt: null,
      label: 'Unavailable',
    };
  }
}
