/**
 * Phase 1 UI Layout Preview Data.
 * Clearly labeled for Phase 1 visual layout verification only; replaced by
 * real Open-Meteo weather and geocoding API calls in Phase 2.
 */
export const PHASE1_LAYOUT_PREVIEW = {
  isLayoutPreview: true,
  location: {
    city: 'Select a City or Enable Location',
    country: 'UI Preview',
    localDateLabel: 'Phase 1 Layout • Live time updates with API in Phase 2',
  },
  current: {
    tempC: 21,
    feelsLikeC: 20,
    minC: 14,
    maxC: 23,
    condition: 'Partly Cloudy',
    summary: 'Preview layout for current weather conditions and sky theme.',
    icon: 'partly-cloudy',
    humidity: 58,
    windSpeedKmh: 15,
    windDirection: 'NW (315°)',
    uvIndex: 4,
    visibilityKm: 16,
    pressureHpa: 1016,
    sunrise: '6:52 AM',
    sunset: '5:18 PM',
  },
  hourly: [
    { time: 'Now', tempC: 21, icon: 'partly-cloudy', precipChance: 10, isNow: true },
    { time: '3 PM', tempC: 22, icon: 'clear-day', precipChance: 5 },
    { time: '4 PM', tempC: 21, icon: 'clear-day', precipChance: 5 },
    { time: '5 PM', tempC: 19, icon: 'partly-cloudy', precipChance: 10 },
    { time: '6 PM', tempC: 17, icon: 'clear-night', precipChance: 10 },
    { time: '7 PM', tempC: 16, icon: 'clear-night', precipChance: 15 },
    { time: '8 PM', tempC: 15, icon: 'cloudy', precipChance: 20 },
    { time: '9 PM', tempC: 14, icon: 'cloudy', precipChance: 20 },
  ],
  daily: [
    { day: 'Today', condition: 'Partly Cloudy', icon: 'partly-cloudy', lowC: 14, highC: 23 },
    { day: 'Mon', condition: 'Clear Sky', icon: 'clear-day', lowC: 13, highC: 24 },
    { day: 'Tue', condition: 'Sunny', icon: 'clear-day', lowC: 13, highC: 22 },
    { day: 'Wed', condition: 'Light Rain', icon: 'rain', lowC: 12, highC: 18 },
    { day: 'Thu', condition: 'Cloudy', icon: 'cloudy', lowC: 11, highC: 19 },
    { day: 'Fri', condition: 'Partly Cloudy', icon: 'partly-cloudy', lowC: 13, highC: 21 },
    { day: 'Sat', condition: 'Clear Sky', icon: 'clear-day', lowC: 14, highC: 23 },
  ],
};
