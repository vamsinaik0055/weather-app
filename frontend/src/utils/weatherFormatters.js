/**
 * Formatting helpers for temperatures, wind speeds, visibility, pressure, and UV categories.
 */

export function convertTemp(tempCelsius, unit = 'C') {
  if (typeof tempCelsius !== 'number' || Number.isNaN(tempCelsius)) {
    return null;
  }
  if (unit === 'F') {
    return Math.round((tempCelsius * 9) / 5 + 32);
  }
  return Math.round(tempCelsius);
}

export function formatWindSpeed(kmh, unit = 'C') {
  if (typeof kmh !== 'number' || Number.isNaN(kmh)) {
    return 'Unavailable';
  }
  if (unit === 'F') {
    const mph = Math.round(kmh * 0.621371);
    return `${mph} mph`;
  }
  return `${Math.round(kmh)} km/h`;
}

export function formatVisibility(km, unit = 'C') {
  if (typeof km !== 'number' || Number.isNaN(km)) {
    return 'Unavailable';
  }
  if (unit === 'F') {
    const miles = Math.round(km * 0.621371 * 10) / 10;
    return `${miles} mi`;
  }
  return `${km} km`;
}

export function formatLastUpdated(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function getUvCategory(uvIndex) {
  if (typeof uvIndex !== 'number' || Number.isNaN(uvIndex)) {
    return { label: 'Unavailable', color: '#cbd5e1' };
  }
  if (uvIndex <= 2) {
    return { label: 'Low', color: '#34d399' };
  }
  if (uvIndex <= 5) {
    return { label: 'Moderate', color: '#fbbf24' };
  }
  if (uvIndex <= 7) {
    return { label: 'High', color: '#fb923c' };
  }
  if (uvIndex <= 10) {
    return { label: 'Very High', color: '#f87171' };
  }
  return { label: 'Extreme', color: '#e879f9' };
}

export function getHumidityHint(humidity) {
  if (typeof humidity !== 'number') return 'Moisture data unavailable';
  if (humidity < 30) return 'Dry air';
  if (humidity <= 60) return 'Comfortable moisture';
  if (humidity <= 80) return 'Humid conditions';
  return 'Very high humidity';
}

export function getWindHint(kmh) {
  if (typeof kmh !== 'number') return 'Wind data unavailable';
  if (kmh < 12) return 'Light breeze';
  if (kmh < 28) return 'Moderate breeze';
  if (kmh < 45) return 'Breezy conditions';
  return 'Strong winds';
}

export function getVisibilityHint(km) {
  if (typeof km !== 'number') return 'Visibility data unavailable';
  if (km >= 10) return 'Clear viewing distance';
  if (km >= 4) return 'Moderate visibility';
  return 'Reduced visibility';
}

export function getPressureHint(hpa) {
  if (typeof hpa !== 'number') return 'Pressure data unavailable';
  if (hpa >= 1020) return 'High pressure system';
  if (hpa >= 1005) return 'Normal sea-level range';
  return 'Low pressure system';
}
