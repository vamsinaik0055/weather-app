/**
 * Utility helpers for formatting weather values consistently across components.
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
    return 'Not available';
  }
  if (unit === 'F') {
    const mph = Math.round(kmh * 0.621371);
    return `${mph} mph`;
  }
  return `${Math.round(kmh)} km/h`;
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
