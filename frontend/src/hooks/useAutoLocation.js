import { useCallback, useEffect, useRef, useState } from 'react';
import {
  isGeolocationSupported,
  LOCATION_MESSAGES,
  mapGeolocationError,
  queryGeolocationPermission,
  requestBrowserCoordinates,
  shouldAutoRequestLocation,
} from '../services/locationService';
import { reverseGeocodeCoords } from '../services/weatherApi';

/**
 * Manages automatic location permission checking on startup and user-initiated
 * "Enable My Location" / "Retry Location" requests without overlapping duplicate probes.
 */
export function useAutoLocation({ onLocationResolved }) {
  const [locationStatus, setLocationStatus] = useState('checking');
  const [locationError, setLocationError] = useState('');
  const [resolvedLocationDetails, setResolvedLocationDetails] = useState(null);
  const hasCheckedStartup = useRef(false);
  const isFetchingRef = useRef(false);
  const onResolvedRef = useRef(onLocationResolved);

  useEffect(() => {
    onResolvedRef.current = onLocationResolved;
  }, [onLocationResolved]);

  const fetchCurrentLocationWeather = useCallback(async () => {
    if (!isGeolocationSupported()) {
      setResolvedLocationDetails(null);
      setLocationStatus('unsupported');
      setLocationError(LOCATION_MESSAGES.unsupported);
      return;
    }
    if (isFetchingRef.current) {
      return;
    }

    isFetchingRef.current = true;
    setLocationStatus('locating');
    setLocationError('');

    try {
      const coords = await requestBrowserCoordinates();
      const readingAt = coords.timestamp || new Date().toISOString();
      const place = await reverseGeocodeCoords(coords.latitude, coords.longitude);
      setResolvedLocationDetails({
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracyMeters: coords.accuracyMeters ?? null,
        address: place.address || '',
        city: place.name || '',
        state: place.admin1 || '',
        country: place.country || '',
        updatedAt: readingAt,
      });
      setLocationStatus('granted');
      await onResolvedRef.current?.(place);
    } catch (error) {
      const mapped = mapGeolocationError(error);
      setResolvedLocationDetails(null);
      setLocationStatus(mapped.status);
      setLocationError(mapped.message);
    } finally {
      isFetchingRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (hasCheckedStartup.current) return;
    hasCheckedStartup.current = true;

    let mounted = true;
    let permissionHandle = null;

    async function checkPermissionOnOpen() {
      if (!isGeolocationSupported()) {
        if (mounted) {
          setResolvedLocationDetails(null);
          setLocationStatus('unsupported');
          setLocationError(LOCATION_MESSAGES.unsupported);
        }
        return;
      }

      // Attach permission listener before requesting coordinates, while guarding against
      // redundant fires while an initial geolocation request is already in flight.
      if (navigator.permissions && typeof navigator.permissions.query === 'function') {
        try {
          permissionHandle = await navigator.permissions.query({ name: 'geolocation' });
          permissionHandle.onchange = () => {
            if (!mounted) return;
            if (permissionHandle.state === 'granted') {
              if (!isFetchingRef.current) {
                fetchCurrentLocationWeather();
              }
            } else if (permissionHandle.state === 'denied') {
              setResolvedLocationDetails(null);
              setLocationStatus('denied');
              setLocationError(LOCATION_MESSAGES.denied);
            } else {
              setResolvedLocationDetails(null);
              setLocationStatus('prompt');
              setLocationError('');
            }
          };
        } catch {
          // Ignore unsupported Permissions onchange
        }
      }

      const state = await queryGeolocationPermission();
      if (!mounted) return;

      if (shouldAutoRequestLocation(state, true)) {
        await fetchCurrentLocationWeather();
      } else {
        setResolvedLocationDetails(null);
        setLocationStatus('denied');
        setLocationError(LOCATION_MESSAGES.denied);
      }
    }

    checkPermissionOnOpen();

    return () => {
      mounted = false;
      if (permissionHandle) {
        permissionHandle.onchange = null;
      }
    };
  }, [fetchCurrentLocationWeather]);

  const markLocationDenied = useCallback(() => {
    setResolvedLocationDetails(null);
    setLocationStatus('denied');
    setLocationError(LOCATION_MESSAGES.denied);
  }, []);

  return {
    locationStatus,
    locationError,
    resolvedLocationDetails,
    requestLocation: fetchCurrentLocationWeather,
    markLocationDenied,
  };
}
