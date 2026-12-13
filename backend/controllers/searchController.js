import { WeatherSearch } from '../models/index.js';
import { resolveAnalyticsPermission } from './analyticsController.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Logs a city-level weather search after verifying analytics permission (consented or anonymous).
 */
export const recordWeatherSearch = asyncHandler(async (req, res) => {
  const { visitorId, city, country = '', analyticsScope } = req.body;

  const permission = await resolveAnalyticsPermission(req, visitorId, analyticsScope);
  if (!permission.allowed) {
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
