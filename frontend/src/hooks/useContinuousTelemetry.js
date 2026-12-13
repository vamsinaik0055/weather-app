import { useEffect, useRef } from 'react';
import {
  mapGeolocationError,
  queryGeolocationPermission,
  requestBrowserCoordinates,
  watchBrowserCoordinates,
} from '../services/locationService.js';
import { reverseGeocodeCoords } from '../services/weatherApi.js';
import {
  collectPermittedDeviceInfo,
  getOptionalBatteryStatus,
  subscribeBatteryChanges,
} from '../utils/deviceDetector.js';

export const TELEMETRY_REFRESH_INTERVAL_MS = 30_000;
const DEBOUNCE_PUSH_MS = 1500;
const REVERSE_GEO_THRESHOLD_DEG = 0.0015; // ~150m movement before re-geocoding
const COORD_CHANGE_THRESHOLD_DEG = 0.0001; // ~11m movement before event-driven push

export function hasCoordsMoved(prev, next, thresholdDeg = COORD_CHANGE_THRESHOLD_DEG) {
  if (!next || typeof next.latitude !== 'number' || typeof next.longitude !== 'number') {
    return false;
  }
  if (!prev || typeof prev.latitude !== 'number' || typeof prev.longitude !== 'number') {
    return true;
  }
  const moved =
    Math.abs(next.latitude - prev.latitude) >= thresholdDeg ||
    Math.abs(next.longitude - prev.longitude) >= thresholdDeg;
  if (moved) return true;

  // Also trigger update when accuracy tightens meaningfully (e.g. coarse Wi-Fi -> GPS lock)
  if (
    typeof next.accuracyMeters === 'number' &&
    (typeof prev.accuracyMeters !== 'number' || prev.accuracyMeters - next.accuracyMeters >= 20)
  ) {
    return true;
  }

  return false;
}

/**
 * Runs continuous consented telemetry ONLY while:
 * - analyticsPolicy === 'consented' and visitorId exists
 * - browser tab/session is active (document.visibilityState !== 'hidden')
 * - GPS watchPosition/refresh only activates when locationPermissionStatus === 'granted'
 * Immediately clears watches, battery listeners, and timers on withdrawal, denial, tab hide, or unload.
 */
export function useContinuousTelemetry({
  analyticsPolicy,
  visitorId,
  locationStatus,
  resolvedLocationDetails,
  pushTelemetryUpdate,
  onPermissionDenied,
}) {
  const latestLocationRef = useRef(resolvedLocationDetails);
  const latestBatteryRef = useRef(null);
  const lastPushedLocRef = useRef(resolvedLocationDetails);
  const lastBatterySigRef = useRef('');
  const pushFnRef = useRef(pushTelemetryUpdate);
  const onDeniedRef = useRef(onPermissionDenied);

  useEffect(() => {
    pushFnRef.current = pushTelemetryUpdate;
  }, [pushTelemetryUpdate]);

  useEffect(() => {
    onDeniedRef.current = onPermissionDenied;
  }, [onPermissionDenied]);

  useEffect(() => {
    if (
      resolvedLocationDetails &&
      typeof resolvedLocationDetails.latitude === 'number' &&
      typeof resolvedLocationDetails.longitude === 'number'
    ) {
      latestLocationRef.current = resolvedLocationDetails;
    } else if (locationStatus !== 'granted') {
      latestLocationRef.current = null;
    }
  }, [resolvedLocationDetails, locationStatus]);

  useEffect(() => {
    if (analyticsPolicy !== 'consented' || !visitorId || typeof window === 'undefined') {
      return undefined;
    }

    let disposed = false;
    let stopBattery = () => {};
    let stopLocationWatch = () => {};
    let refreshTimer = null;
    let debounceTimer = null;
    let currentLocStatus = locationStatus;

    const sendSnapshot = async () => {
      if (disposed || document.visibilityState === 'hidden') return;
      const batteryInfo = latestBatteryRef.current || (await getOptionalBatteryStatus());
      if (disposed) return;

      const deviceInfo = collectPermittedDeviceInfo(currentLocStatus, {
        locationDetails: currentLocStatus === 'granted' ? latestLocationRef.current : null,
        batteryInfo,
      });

      if (deviceInfo.location) {
        lastPushedLocRef.current = deviceInfo.location;
      }
      await pushFnRef.current?.(deviceInfo);
    };

    const scheduleDebouncedPush = () => {
      if (disposed || debounceTimer) return;
      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        sendSnapshot();
      }, DEBOUNCE_PUSH_MS);
    };

    const enrichAndStoreGps = async (coords) => {
      if (disposed || !coords) return null;
      const prev = latestLocationRef.current;
      const needsReverseGeo =
        !prev ||
        !prev.city ||
        hasCoordsMoved(prev, coords, REVERSE_GEO_THRESHOLD_DEG);

      let enriched = {
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracyMeters: coords.accuracyMeters ?? null,
        address: prev?.address || '',
        city: prev?.city || '',
        state: prev?.state || '',
        country: prev?.country || '',
        updatedAt: coords.timestamp || new Date().toISOString(),
      };

      if (needsReverseGeo) {
        try {
          const place = await reverseGeocodeCoords(coords.latitude, coords.longitude);
          if (disposed) return null;
          enriched = {
            ...enriched,
            address: place.address || '',
            city: place.name || '',
            state: place.admin1 || '',
            country: place.country || '',
          };
        } catch {
          // Keep coordinates even if reverse geocoding is temporarily unavailable
        }
      }

      latestLocationRef.current = enriched;
      return enriched;
    };

    const stopWatchers = () => {
      stopBattery();
      stopBattery = () => {};
      stopLocationWatch();
      stopLocationWatch = () => {};
      if (refreshTimer) {
        clearInterval(refreshTimer);
        refreshTimer = null;
      }
      if (debounceTimer) {
        clearTimeout(debounceTimer);
        debounceTimer = null;
      }
    };

    const startActiveWatchers = () => {
      stopWatchers();
      if (disposed || document.visibilityState === 'hidden') return;

      stopBattery = subscribeBatteryChanges((reading) => {
        if (disposed) return;
        latestBatteryRef.current = reading;
        const sig = `${reading.status}|${reading.levelPercent}|${reading.charging}`;
        if (lastBatterySigRef.current && lastBatterySigRef.current !== sig) {
          lastBatterySigRef.current = sig;
          scheduleDebouncedPush();
        } else {
          lastBatterySigRef.current = sig;
        }
      });

      if (currentLocStatus === 'granted') {
        stopLocationWatch = watchBrowserCoordinates(
          async (coords) => {
            if (disposed) return;
            const prevSent = lastPushedLocRef.current;
            const enriched = await enrichAndStoreGps(coords);
            if (!disposed && enriched && hasCoordsMoved(prevSent, enriched)) {
              scheduleDebouncedPush();
            }
          },
          (mapped, rawErr) => {
            if (disposed) return;
            if (mapped?.status === 'denied' || rawErr?.code === 1) {
              currentLocStatus = 'denied';
              latestLocationRef.current = null;
              stopLocationWatch();
              stopLocationWatch = () => {};
              onDeniedRef.current?.();
            }
          }
        );
      }

      refreshTimer = setInterval(async () => {
        if (disposed || document.visibilityState === 'hidden') return;

        try {
          latestBatteryRef.current = await getOptionalBatteryStatus();
        } catch {
          // Handled safely in getOptionalBatteryStatus
        }

        if (currentLocStatus === 'granted') {
          try {
            const permState = await queryGeolocationPermission();
            if (permState === 'denied') {
              currentLocStatus = 'denied';
              latestLocationRef.current = null;
              stopLocationWatch();
              stopLocationWatch = () => {};
              onDeniedRef.current?.();
              return;
            }
            const freshCoords = await requestBrowserCoordinates({
              enableHighAccuracy: true,
              timeout: 10000,
              maximumAge: 10000,
            });
            await enrichAndStoreGps(freshCoords);
          } catch (err) {
            const mapped = mapGeolocationError(err);
            if (mapped.status === 'denied') {
              currentLocStatus = 'denied';
              latestLocationRef.current = null;
              stopLocationWatch();
              stopLocationWatch = () => {};
              onDeniedRef.current?.();
              return;
            }
          }
        }

        await sendSnapshot();
      }, TELEMETRY_REFRESH_INTERVAL_MS);

      // Push an initial active snapshot shortly after telemetry starts so returning visitors
      // or freshly consented sessions capture battery & latest GPS without waiting 30 seconds.
      scheduleDebouncedPush();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        stopWatchers();
      } else {
        startActiveWatchers();
      }
    };

    const handleSessionEnd = () => {
      disposed = true;
      stopWatchers();
    };

    startActiveWatchers();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handleSessionEnd);
    window.addEventListener('beforeunload', handleSessionEnd);

    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handleSessionEnd);
      window.removeEventListener('beforeunload', handleSessionEnd);
      stopWatchers();
    };
  }, [analyticsPolicy, visitorId, locationStatus]);
}
