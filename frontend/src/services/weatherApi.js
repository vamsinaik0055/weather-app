import {
  describeWeatherCode,
  formatDayName,
  formatHourLabel,
  formatLocalDateTime,
  formatShortDate,
  formatSunTime,
  formatWindDirection,
} from '../utils/weatherCodes.js';

const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const REVERSE_GEOCODING_URL = 'https://api.bigdatacloud.net/data/reverse-geocode-client';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

const citySearchCache = new Map();
const reverseGeoCache = new Map();
const weatherCache = new Map();

/**
 * Converts latitude/longitude coordinates into city, region, and country names.
 * Falls back gracefully if reverse geocoding is temporarily unavailable.
 */
export async function reverseGeocodeCoords(latitude, longitude, { signal } = {}) {
  const cacheKey = `${latitude.toFixed(2)},${longitude.toFixed(2)}`;
  const cached = reverseGeoCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.data;
  }

  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    localityLanguage: 'en',
  });

  try {
    const response = await fetch(`${REVERSE_GEOCODING_URL}?${params.toString()}`, { signal });
    if (!response.ok) {
      throw new Error(`Reverse geocoding failed (${response.status})`);
    }
    const data = await response.json();
    const city = data.city || data.locality || data.principalSubdivision || 'Your Location';
    const state = data.principalSubdivision || '';
    const country = data.countryName || '';
    const addressParts = [data.locality, data.city, state, country]
      .map((part) => (part ? String(part).trim() : ''))
      .filter(Boolean);
    const uniqueAddressParts = [...new Set(addressParts)];

    const resolved = {
      name: city,
      admin1: state,
      country,
      countryCode: data.countryCode || '',
      address: uniqueAddressParts.join(', '),
      latitude,
      longitude,
    };
    reverseGeoCache.set(cacheKey, { timestamp: Date.now(), data: resolved });
    return resolved;
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    return {
      name: 'Your Location',
      admin1: `${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°`,
      country: '',
      countryCode: '',
      address: '',
      latitude,
      longitude,
    };
  }
}

/**
 * Searches matching cities worldwide using the Open-Meteo Geocoding API.
 */
export async function searchCities(query, { signal } = {}) {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return [];
  }

  const cacheKey = trimmed.toLowerCase();
  const cached = citySearchCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.results;
  }

  const params = new URLSearchParams({
    name: trimmed,
    count: '8',
    language: 'en',
    format: 'json',
  });

  let response;
  try {
    response = await fetch(`${GEOCODING_URL}?${params.toString()}`, { signal });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('Unable to reach the city search service. Please check your internet connection.');
  }

  if (!response.ok) {
    throw new Error(`City search failed (status ${response.status}). Please try again.`);
  }

  const data = await response.json();
  const results = Array.isArray(data.results)
    ? data.results.map((item) => ({
        id: item.id,
        name: item.name,
        admin1: item.admin1 || '',
        country: item.country || '',
        countryCode: item.country_code || '',
        latitude: item.latitude,
        longitude: item.longitude,
        timezone: item.timezone || 'auto',
      }))
    : [];

  citySearchCache.set(cacheKey, { timestamp: Date.now(), results });
  return results;
}

/**
 * Fetches live current weather, hourly forecast, and 7-day forecast from Open-Meteo.
 */
export async function fetchWeatherForLocation(locationInfo, { forceRefresh = false, signal } = {}) {
  const { latitude, longitude, name, country, admin1 } = locationInfo;

  if (typeof latitude !== 'number' || typeof longitude !== 'number') {
    throw new Error('Invalid location coordinates.');
  }

  const cacheKey = `${latitude.toFixed(3)},${longitude.toFixed(3)}`;
  const cached = weatherCache.get(cacheKey);
  if (!forceRefresh && cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return {
      ...cached.data,
      location: {
        ...cached.data.location,
        city: name || cached.data.location.city,
        admin1: admin1 || cached.data.location.admin1,
        country: country || cached.data.location.country,
      },
    };
  }

  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: [
      'temperature_2m',
      'relative_humidity_2m',
      'apparent_temperature',
      'is_day',
      'weather_code',
      'pressure_msl',
      'wind_speed_10m',
      'wind_direction_10m',
    ].join(','),
    hourly: [
      'temperature_2m',
      'weather_code',
      'precipitation_probability',
      'wind_speed_10m',
      'visibility',
      'uv_index',
      'is_day',
    ].join(','),
    daily: [
      'weather_code',
      'temperature_2m_max',
      'temperature_2m_min',
      'sunrise',
      'sunset',
      'uv_index_max',
      'precipitation_probability_max',
    ].join(','),
    timezone: 'auto',
    forecast_days: '7',
  });

  let response;
  try {
    response = await fetch(`${FORECAST_URL}?${params.toString()}`, { signal });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('Network error while fetching weather data. Please check your connection.');
  }

  if (!response.ok) {
    throw new Error(`Weather API error (status ${response.status}). Please try again shortly.`);
  }

  const raw = await response.json();
  if (!raw?.current || !raw?.daily || !raw?.hourly) {
    throw new Error('Weather data returned an incomplete response.');
  }

  const normalized = normalizeOpenMeteoResponse(raw, locationInfo);
  weatherCache.set(cacheKey, { timestamp: Date.now(), data: normalized });
  return normalized;
}

function normalizeOpenMeteoResponse(raw, locationInfo) {
  const { current, hourly, daily } = raw;
  const isDay = current.is_day ?? 1;
  const conditionMeta = describeWeatherCode(current.weather_code, isDay);

  // Match the current hour prefix ("YYYY-MM-DDTHH") in the hourly arrays
  const currentHourPrefix = typeof current.time === 'string' ? current.time.slice(0, 13) : '';
  const matchedHourIdx = Array.isArray(hourly.time)
    ? hourly.time.findIndex((t) => t.startsWith(currentHourPrefix))
    : -1;
  const startHourIdx = matchedHourIdx >= 0 ? matchedHourIdx : 0;

  const rawVisibilityMeters = hourly.visibility?.[startHourIdx];
  const visibilityKm =
    typeof rawVisibilityMeters === 'number'
      ? Math.round((rawVisibilityMeters / 1000) * 10) / 10
      : null;

  const currentUv = hourly.uv_index?.[startHourIdx];
  const uvIndex = typeof currentUv === 'number' ? Math.round(currentUv * 10) / 10 : null;

  // Build next 12 hourly slots starting from current hour
  const hourlySlots = [];
  const totalHours = hourly.time?.length || 0;
  for (let i = startHourIdx; i < Math.min(startHourIdx + 12, totalHours); i += 1) {
    const slotIsDay = hourly.is_day?.[i] ?? 1;
    const slotMeta = describeWeatherCode(hourly.weather_code?.[i], slotIsDay);
    const isNow = i === startHourIdx;
    hourlySlots.push({
      isoTime: hourly.time[i],
      time: isNow ? 'Now' : formatHourLabel(hourly.time[i]),
      tempC: hourly.temperature_2m?.[i] ?? null,
      icon: slotMeta.icon,
      precipChance: hourly.precipitation_probability?.[i] ?? null,
      windSpeedKmh: hourly.wind_speed_10m?.[i] ?? null,
      isNow,
    });
  }

  // Build 7-day forecast
  const dailySlots = (daily.time || []).map((dateStr, idx) => {
    const dayMeta = describeWeatherCode(daily.weather_code?.[idx], 1);
    return {
      isoDate: dateStr,
      day: formatDayName(dateStr, idx),
      dateLabel: formatShortDate(dateStr),
      condition: dayMeta.label,
      icon: dayMeta.icon,
      lowC: daily.temperature_2m_min?.[idx] ?? null,
      highC: daily.temperature_2m_max?.[idx] ?? null,
      precipChance: daily.precipitation_probability_max?.[idx] ?? null,
    };
  });

  return {
    isLayoutPreview: false,
    fetchedAt: new Date().toISOString(),
    location: {
      id: locationInfo.id || null,
      city: locationInfo.name || 'Selected Location',
      admin1: locationInfo.admin1 || '',
      country: locationInfo.country || '',
      latitude: raw.latitude ?? locationInfo.latitude,
      longitude: raw.longitude ?? locationInfo.longitude,
      timezone: raw.timezone || '',
      localDateLabel: formatLocalDateTime(current.time),
    },
    current: {
      tempC: current.temperature_2m ?? null,
      feelsLikeC: current.apparent_temperature ?? null,
      minC: daily.temperature_2m_min?.[0] ?? null,
      maxC: daily.temperature_2m_max?.[0] ?? null,
      condition: conditionMeta.label,
      summary: conditionMeta.summary,
      icon: conditionMeta.icon,
      humidity: current.relative_humidity_2m ?? null,
      windSpeedKmh: current.wind_speed_10m ?? null,
      windDirection: formatWindDirection(current.wind_direction_10m),
      uvIndex,
      visibilityKm,
      pressureHpa:
        typeof current.pressure_msl === 'number' ? Math.round(current.pressure_msl) : null,
      sunrise: formatSunTime(daily.sunrise?.[0]),
      sunset: formatSunTime(daily.sunset?.[0]),
    },
    hourly: hourlySlots,
    daily: dailySlots,
  };
}
