/**
 * Browser Geolocation & Permissions helpers.
 * Strictly respects browser permission rules — never bypasses permissions,
 * never loops prompts, and never claims to read physical GPS hardware switches.
 */

export const LOCATION_MESSAGES = {
  promptTitle: 'Welcome to Weather',
  promptBody: 'Enable your location to get accurate weather updates for your area.',
  denied: 'Location permission is denied.',
  unavailable:
    'Your device location is currently unavailable. Please turn on Location Services in your device settings and try again.',
  timeout:
    'Location request timed out before a position was received. Please try again or search your city manually.',
  unsupported:
    'Your browser does not support automatic location detection. Please search for your city manually above.',
};

export function isGeolocationSupported() {
  return typeof navigator !== 'undefined' && 'geolocation' in navigator;
}

/**
 * Determines whether startup should immediately trigger geolocation detection.
 * Automatically requests location for 'granted', 'prompt', and 'unsupported' Permissions API
 * (when navigator.geolocation exists), while never looping when already 'denied'.
 */
export function shouldAutoRequestLocation(permissionState, geolocationSupported) {
  if (!geolocationSupported) return false;
  return permissionState !== 'denied';
}

/**
 * Checks geolocation permission state using the Permissions API where supported.
 * Returns 'granted' | 'prompt' | 'denied' | 'unsupported'.
 */
export async function queryGeolocationPermission() {
  if (!isGeolocationSupported()) {
    return 'unsupported';
  }
  if (!navigator.permissions || typeof navigator.permissions.query !== 'function') {
    return 'unsupported';
  }
  try {
    const status = await navigator.permissions.query({ name: 'geolocation' });
    return status.state; // 'granted' | 'prompt' | 'denied'
  } catch {
    return 'unsupported';
  }
}

/**
 * Maps GeolocationPositionError codes to clear, user-friendly status & messages.
 */
export function mapGeolocationError(error) {
  if (!error || typeof error.code !== 'number') {
    return {
      status: 'unavailable',
      message: LOCATION_MESSAGES.unavailable,
    };
  }

  switch (error.code) {
    case 1: // PERMISSION_DENIED
      return {
        status: 'denied',
        message: LOCATION_MESSAGES.denied,
      };
    case 2: // POSITION_UNAVAILABLE
      return {
        status: 'unavailable',
        message: LOCATION_MESSAGES.unavailable,
      };
    case 3: // TIMEOUT
      return {
        status: 'timeout',
        message: LOCATION_MESSAGES.timeout,
      };
    default:
      return {
        status: 'unavailable',
        message: LOCATION_MESSAGES.unavailable,
      };
  }
}

/**
 * Requests the visitor's current coordinates from the browser Geolocation API.
 */
export function requestBrowserCoordinates(options = {}) {
  return new Promise((resolve, reject) => {
    if (!isGeolocationSupported()) {
      reject({ code: 2, message: LOCATION_MESSAGES.unsupported });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      (error) => {
        reject(error);
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 300000,
        ...options,
      }
    );
  });
}
