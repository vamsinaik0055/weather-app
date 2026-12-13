/**
 * Maps Open-Meteo WMO weather interpretation codes to human-readable labels,
 * short summaries, and WeatherIcon types.
 */
const WMO_CODE_MAP = {
  0: { label: 'Clear Sky', summary: 'Bright, unobstructed sky conditions.', dayIcon: 'clear-day', nightIcon: 'clear-night' },
  1: { label: 'Mainly Clear', summary: 'Mostly clear skies with gentle sunshine.', dayIcon: 'clear-day', nightIcon: 'clear-night' },
  2: { label: 'Partly Cloudy', summary: 'Scattered clouds with sunny intervals.', dayIcon: 'partly-cloudy', nightIcon: 'partly-cloudy' },
  3: { label: 'Overcast', summary: 'Widespread cloud cover across the sky.', dayIcon: 'cloudy', nightIcon: 'cloudy' },
  45: { label: 'Foggy', summary: 'Reduced visibility due to mist or fog.', dayIcon: 'mist', nightIcon: 'mist' },
  48: { label: 'Depositing Rime Fog', summary: 'Freezing fog with low visibility.', dayIcon: 'mist', nightIcon: 'mist' },
  51: { label: 'Light Drizzle', summary: 'Fine, light drizzle passing through.', dayIcon: 'rain', nightIcon: 'rain' },
  53: { label: 'Moderate Drizzle', summary: 'Steady light drizzle.', dayIcon: 'rain', nightIcon: 'rain' },
  55: { label: 'Dense Drizzle', summary: 'Persistent, heavier drizzle.', dayIcon: 'rain', nightIcon: 'rain' },
  56: { label: 'Freezing Drizzle', summary: 'Light freezing drizzle; watch slick surfaces.', dayIcon: 'rain', nightIcon: 'rain' },
  57: { label: 'Heavy Freezing Drizzle', summary: 'Dense freezing drizzle.', dayIcon: 'rain', nightIcon: 'rain' },
  61: { label: 'Light Rain', summary: 'Light passing rain showers.', dayIcon: 'rain', nightIcon: 'rain' },
  63: { label: 'Moderate Rain', summary: 'Steady rainfall across the area.', dayIcon: 'rain', nightIcon: 'rain' },
  65: { label: 'Heavy Rain', summary: 'Strong, heavy rainfall.', dayIcon: 'rain', nightIcon: 'rain' },
  66: { label: 'Freezing Rain', summary: 'Light freezing rain conditions.', dayIcon: 'rain', nightIcon: 'rain' },
  67: { label: 'Heavy Freezing Rain', summary: 'Heavy freezing rain.', dayIcon: 'rain', nightIcon: 'rain' },
  71: { label: 'Light Snow', summary: 'Light snowfall.', dayIcon: 'snow', nightIcon: 'snow' },
  73: { label: 'Moderate Snow', summary: 'Steady snow accumulation.', dayIcon: 'snow', nightIcon: 'snow' },
  75: { label: 'Heavy Snow', summary: 'Heavy snowfall reducing visibility.', dayIcon: 'snow', nightIcon: 'snow' },
  77: { label: 'Snow Grains', summary: 'Fine icy snow grains.', dayIcon: 'snow', nightIcon: 'snow' },
  80: { label: 'Light Showers', summary: 'Brief, light rain showers.', dayIcon: 'rain', nightIcon: 'rain' },
  81: { label: 'Moderate Showers', summary: 'Passing moderate rain showers.', dayIcon: 'rain', nightIcon: 'rain' },
  82: { label: 'Violent Showers', summary: 'Heavy, intense rain showers.', dayIcon: 'rain', nightIcon: 'rain' },
  85: { label: 'Light Snow Showers', summary: 'Passing light snow flurries.', dayIcon: 'snow', nightIcon: 'snow' },
  86: { label: 'Heavy Snow Showers', summary: 'Intense snow showers.', dayIcon: 'snow', nightIcon: 'snow' },
  95: { label: 'Thunderstorm', summary: 'Thunderstorm activity in the area.', dayIcon: 'thunderstorm', nightIcon: 'thunderstorm' },
  96: { label: 'Thunderstorm & Hail', summary: 'Thunderstorm with light hail.', dayIcon: 'thunderstorm', nightIcon: 'thunderstorm' },
  99: { label: 'Severe Thunderstorm', summary: 'Strong thunderstorm with heavy hail.', dayIcon: 'thunderstorm', nightIcon: 'thunderstorm' },
};

export function describeWeatherCode(code, isDay = 1) {
  const entry = WMO_CODE_MAP[code];
  if (!entry) {
    return {
      label: 'Unavailable',
      summary: 'Weather condition details are currently unavailable.',
      icon: isDay ? 'partly-cloudy' : 'clear-night',
    };
  }
  return {
    label: entry.label,
    summary: entry.summary,
    icon: isDay ? entry.dayIcon : entry.nightIcon,
  };
}

/**
 * Converts wind bearing degrees (0-360) into a compass label like "SW (221°)".
 */
export function formatWindDirection(degrees) {
  if (typeof degrees !== 'number' || Number.isNaN(degrees)) {
    return 'Unavailable';
  }
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const index = Math.round(((degrees % 360) / 22.5)) % 16;
  return `${dirs[index]} (${Math.round(degrees)}°)`;
}

/**
 * Formats an Open-Meteo local ISO timestamp (e.g. "2026-12-13T14:30") into
 * a friendly date & time string without shifting the location's local clock.
 */
export function formatLocalDateTime(isoString) {
  if (!isoString || typeof isoString !== 'string') return 'Local time unavailable';
  const [datePart, timePart] = isoString.split('T');
  if (!datePart || !timePart) return isoString;

  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, minute] = timePart.split(':').map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day, hour, minute));

  const dateLabel = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(utcDate);

  const timeLabel = formatClockTime(hour, minute);
  return `${dateLabel} • ${timeLabel}`;
}

export function formatSunTime(isoString) {
  if (!isoString || typeof isoString !== 'string' || !isoString.includes('T')) {
    return 'Unavailable';
  }
  const timePart = isoString.split('T')[1];
  const [hour, minute] = timePart.split(':').map(Number);
  return formatClockTime(hour, minute);
}

export function formatHourLabel(isoString) {
  if (!isoString || typeof isoString !== 'string' || !isoString.includes('T')) {
    return '--';
  }
  const [hour] = isoString.split('T')[1].split(':').map(Number);
  const period = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${displayHour} ${period}`;
}

export function formatDayName(dateString, index) {
  if (index === 0) return 'Today';
  if (!dateString) return '--';
  const [year, month, day] = dateString.split('-').map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    timeZone: 'UTC',
  }).format(utcDate);
}

export function formatShortDate(dateString) {
  if (!dateString) return '';
  const [year, month, day] = dateString.split('-').map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(utcDate);
}

function formatClockTime(hour, minute) {
  const period = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  const paddedMin = String(minute).padStart(2, '0');
  return `${displayHour}:${paddedMin} ${period}`;
}
