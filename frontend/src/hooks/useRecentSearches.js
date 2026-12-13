import { useCallback, useState } from 'react';

const RECENT_KEY = 'weather_recent_searches';
const MAX_RECENT = 6;

function loadSavedSearches() {
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Stores and manages recent city searches in localStorage.
 */
export function useRecentSearches() {
  const [recentCities, setRecentCities] = useState(loadSavedSearches);

  const addRecentCity = useCallback((cityObj) => {
    if (!cityObj?.name || typeof cityObj.latitude !== 'number') return;

    setRecentCities((prev) => {
      const filtered = prev.filter(
        (item) =>
          !(
            item.name === cityObj.name &&
            Math.abs(item.latitude - cityObj.latitude) < 0.01 &&
            Math.abs(item.longitude - cityObj.longitude) < 0.01
          )
      );
      const next = [
        {
          id: cityObj.id || `${cityObj.latitude},${cityObj.longitude}`,
          name: cityObj.name,
          admin1: cityObj.admin1 || '',
          country: cityObj.country || '',
          latitude: cityObj.latitude,
          longitude: cityObj.longitude,
          timezone: cityObj.timezone || 'auto',
        },
        ...filtered,
      ].slice(0, MAX_RECENT);

      try {
        window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const clearRecentCities = useCallback(() => {
    setRecentCities([]);
    try {
      window.localStorage.removeItem(RECENT_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  return { recentCities, addRecentCity, clearRecentCities };
}
