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

export function collectPermittedDeviceInfo(locationPermissionStatus = 'unknown') {
  const safeLocationStatus = normalizeLocationPermissionStatus(locationPermissionStatus);

  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      deviceCategory: 'Unknown',
      browser: 'Unknown',
      operatingSystem: 'Unknown',
      screenResolution: 'Not supported',
      browserLanguage: 'Unknown',
      locationPermissionStatus: safeLocationStatus,
    };
  }

  const ua = navigator.userAgent || '';
  const width = window.screen?.width || 0;
  const height = window.screen?.height || 0;
  const touchPoints = navigator.maxTouchPoints || 0;

  return {
    deviceCategory: estimateDeviceCategory(ua, touchPoints, width),
    browser: estimateBrowserName(ua),
    operatingSystem: estimateOperatingSystem(ua),
    screenResolution: width && height ? `${width}x${height}` : 'Not supported',
    browserLanguage: navigator.language || 'Unknown',
    locationPermissionStatus: safeLocationStatus,
  };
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
    return { supported: false, label: 'Not supported' };
  }
  try {
    const battery = await navigator.getBattery();
    return {
      supported: true,
      levelPercent: Math.round((battery.level ?? 0) * 100),
      charging: Boolean(battery.charging),
    };
  } catch {
    return { supported: false, label: 'Not supported' };
  }
}
