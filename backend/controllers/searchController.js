import { WeatherSearch } from '../models/index.js';
import { hasGrantedConsent } from './analyticsController.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Logs a city-level weather search after verifying analytics consent.
 */
export const recordWeatherSearch = asyncHandler(async (req, res) => {
  const { visitorId, city, country = '' } = req.body;

  const consented = await hasGrantedConsent(visitorId);
  if (!consented) {
    return res.status(403).json({
      success: false,
      message: 'Weather search logging skipped: visitor has not granted analytics consent.',
    });
  }

  const record = await WeatherSearch.create({
    city: String(city).trim().slice(0, 100),
    country: String(country).trim().slice(0, 100),
    searchDate: new Date(),
  });

  return res.status(201).json({
    success: true,
    search: {
      searchId: record.searchId,
      city: record.city,
      country: record.country,
      searchDate: record.searchDate,
    },
  });
});
