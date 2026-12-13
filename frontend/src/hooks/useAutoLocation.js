import { useCallback, useEffect, useRef, useState } from 'react';
import {
  isGeolocationSupported,
  LOCATION_MESSAGES,
  mapGeolocationError,
  queryGeolocationPermission,
  requestBrowserCoordinates,
} from '../services/locationService';
import { reverseGeocodeCoords } from '../services/weatherApi';

/**
 * Manages automatic location permission checking on startup and user-initiated
 * "Enable My Location" / "Retry Location" requests.
 */
export function useAutoLocation({ onLocationResolved }) {
  const [locationStatus, setLocationStatus] = useState('checking');
  const [locationError, setLocationError] = useState('');
  const [resolvedLocationDetails, setResolvedLocationDetails] = useState(null);
  const hasCheckedStartup = useRef(false);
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

    setLocationStatus('locating');
    setLocationError('');

    try {
      const coords = await requestBrowserCoordinates();
      const place = await reverseGeocodeCoords(coords.latitude, coords.longitude);
      setResolvedLocationDetails({
        latitude: coords.latitude,
        longitude: coords.longitude,
        address: place.address || '',
        city: place.name || '',
        state: place.admin1 || '',
        country: place.country || '',
      });
      setLocationStatus('granted');
      await onResolvedRef.current?.(place);
    } catch (error) {
      const mapped = mapGeolocationError(error);
      setResolvedLocationDetails(null);
      setLocationStatus(mapped.status);
      setLocationError(mapped.message);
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
          setLocationStatus('unsupported');
          setLocationError(LOCATION_MESSAGES.unsupported);
        }
        return;
      }

      const state = await queryGeolocationPermission();
      if (!mounted) return;

      if (state === 'granted') {
        await fetchCurrentLocationWeather();
      } else if (state === 'denied') {
        setLocationStatus('denied');
        setLocationError(LOCATION_MESSAGES.denied);
      } else {
        // 'prompt' or Permissions API unsupported -> show "Welcome to Weather" screen
        setLocationStatus('prompt');
      }

      // Listen for permission changes in browser settings if supported
      if (navigator.permissions && typeof navigator.permissions.query === 'function') {
        try {
          permissionHandle = await navigator.permissions.query({ name: 'geolocation' });
          permissionHandle.onchange = () => {
            if (!mounted) return;
            if (permissionHandle.state === 'granted') {
              fetchCurrentLocationWeather();
            } else if (permissionHandle.state === 'denied') {
              setLocationStatus('denied');
              setLocationError(LOCATION_MESSAGES.denied);
            } else {
              setLocationStatus('prompt');
              setLocationError('');
            }
          };
        } catch {
          // Ignore unsupported Permissions onchange
        }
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

  return {
    locationStatus,
    locationError,
    resolvedLocationDetails,
    requestLocation: fetchCurrentLocationWeather,
  };
}
