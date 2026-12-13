/**
 * Phase 1 UI Preview Data.
 *
 * Notice: In Phase 2, this static preview object will be replaced by live data
 * fetched from the browser Geolocation API + Reverse Geocoding + Weather API.
 * All temperatures here are stored in Celsius so the °C/°F toggle works smoothly.
 */
export const PHASE1_PREVIEW_WEATHER = {
  isPreview: true,
  location: {
    city: 'San Francisco',
    region: 'California',
    country: 'United States',
    localDateLabel: 'Sunday, Dec 13 • 2:20 PM',
  },
  current: {
    tempC: 19,
    feelsLikeC: 18,
    highC: 21,
    lowC: 13,
    condition: 'Partly Cloudy',
    summary: 'Light coastal breeze with bright afternoon sunshine.',
    icon: 'partly-cloudy',
    humidity: 62,
    windSpeedKmh: 16,
    windDirection: 'WNW',
    uvIndex: 4,
    visibilityKm: 16,
    pressureHpa: 1018,
    precipitationChance: 10,
    sunrise: '7:16 AM',
    sunset: '4:52 PM',
  },
  hourly: [
    { time: 'Now', tempC: 19, icon: 'partly-cloudy', precipChance: 10, isNow: true },
    { time: '3 PM', tempC: 20, icon: 'clear-day', precipChance: 5 },
    { time: '4 PM', tempC: 19, icon: 'clear-day', precipChance: 5 },
    { time: '5 PM', tempC: 17, icon: 'partly-cloudy', precipChance: 10 },
    { time: '6 PM', tempC: 15, icon: 'clear-night', precipChance: 10 },
    { time: '7 PM', tempC: 14, icon: 'clear-night', precipChance: 15 },
    { time: '8 PM', tempC: 14, icon: 'cloudy', precipChance: 20 },
    { time: '9 PM', tempC: 13, icon: 'cloudy', precipChance: 20 },
  ],
  daily: [
    { day: 'Today', condition: 'Partly Cloudy', icon: 'partly-cloudy', lowC: 13, highC: 21 },
    { day: 'Mon', condition: 'Sunny Sky', icon: 'clear-day', lowC: 12, highC: 22 },
    { day: 'Tue', condition: 'Mostly Clear', icon: 'clear-day', lowC: 11, highC: 20 },
    { day: 'Wed', condition: 'Light Rain', icon: 'rain', lowC: 11, highC: 16 },
    { day: 'Thu', condition: 'Cloudy', icon: 'cloudy', lowC: 10, highC: 17 },
    { day: 'Fri', condition: 'Partly Cloudy', icon: 'partly-cloudy', lowC: 12, highC: 19 },
    { day: 'Sat', condition: 'Sunny Sky', icon: 'clear-day', lowC: 13, highC: 21 },
  ],
};
