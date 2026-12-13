import {
  AnalyticsEvent,
  ConsentRecord,
  Visitor,
  WeatherSearch,
} from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function parseDateRange(query = {}) {
  const now = new Date();
  const rangeParam = query.range || '30d';

  let startDate;
  let endDate = now;

  if (query.startDate) {
    const parsedStart = new Date(query.startDate);
    if (!Number.isNaN(parsedStart.getTime())) {
      startDate = parsedStart;
    }
  }

  if (query.endDate) {
    const parsedEnd = new Date(query.endDate);
    if (!Number.isNaN(parsedEnd.getTime())) {
      parsedEnd.setHours(23, 59, 59, 999);
      endDate = parsedEnd;
    }
  }

  if (!startDate) {
    const daysMap = { '7d': 7, '30d': 30, '90d': 90 };
    const days = daysMap[rangeParam] || 30;
    startDate = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  }

  return { startDate, endDate, range: rangeParam };
}

/**
 * Computes real MongoDB statistics, time-series charts, distributions,
 * and recent visitor rows for the private Admin Dashboard.
 */
export const getAdminDashboardStats = asyncHandler(async (req, res) => {
  const { startDate, endDate, range } = parseDateRange(req.query);
  const now = new Date();

  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const twelveWeeksAgo = new Date(now.getTime() - 84 * 24 * 60 * 60 * 1000);
  const twelveMonthsAgo = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);

  const [
    totalVisitors,
    visitorsToday,
    visitorsThisWeek,
    visitorsThisMonth,
    mobileVisitors,
    desktopVisitors,
    tabletVisitors,
    totalWeatherSearches,
    consentedVisitorsCount,
    dailyAgg,
    weeklyAgg,
    monthlyAgg,
    deviceAgg,
    browserAgg,
    osAgg,
    citySearchAgg,
    recentVisitorsRaw,
  ] = await Promise.all([
    Visitor.countDocuments(),
    Visitor.countDocuments({ lastVisit: { $gte: startOfToday } }),
    Visitor.countDocuments({ lastVisit: { $gte: sevenDaysAgo } }),
    Visitor.countDocuments({ lastVisit: { $gte: thirtyDaysAgo } }),
    Visitor.countDocuments({ deviceCategory: 'Mobile' }),
    Visitor.countDocuments({ deviceCategory: 'Desktop' }),
    Visitor.countDocuments({ deviceCategory: 'Tablet' }),
    WeatherSearch.countDocuments(),
    ConsentRecord.distinct('visitorId', { consentStatus: 'granted' }).then((ids) => ids.length),
    Visitor.aggregate([
      { $match: { lastVisit: { $gte: startDate, $lte: endDate } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$lastVisit' } },
          visitors: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, date: '$_id', visitors: 1 } },
    ]),
    Visitor.aggregate([
      { $match: { lastVisit: { $gte: twelveWeeksAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-W%V', date: '$lastVisit' } },
          visitors: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, week: '$_id', visitors: 1 } },
    ]),
    Visitor.aggregate([
      { $match: { lastVisit: { $gte: twelveMonthsAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$lastVisit' } },
          visitors: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, month: '$_id', visitors: 1 } },
    ]),
    Visitor.aggregate([
      { $group: { _id: '$deviceCategory', value: { $sum: 1 } } },
      { $sort: { value: -1 } },
      { $project: { _id: 0, name: '$_id', value: 1 } },
    ]),
    Visitor.aggregate([
      { $group: { _id: '$browser', value: { $sum: 1 } } },
      { $sort: { value: -1 } },
      { $limit: 8 },
      { $project: { _id: 0, name: '$_id', value: 1 } },
    ]),
    Visitor.aggregate([
      { $group: { _id: '$operatingSystem', value: { $sum: 1 } } },
      { $sort: { value: -1 } },
      { $limit: 8 },
      { $project: { _id: 0, name: '$_id', value: 1 } },
    ]),
    WeatherSearch.aggregate([
      { $match: { searchDate: { $gte: startDate, $lte: endDate } } },
      {
        $group: {
          _id: { city: '$city', country: '$country' },
          searches: { $sum: 1 },
        },
      },
      { $sort: { searches: -1 } },
      { $limit: 8 },
      {
        $project: {
          _id: 0,
          city: {
            $cond: [
              { $gt: [{ $strLenCP: { $ifNull: ['$_id.country', ''] } }, 0] },
              { $concat: ['$_id.city', ', ', '$_id.country'] },
              '$_id.city',
            ],
          },
          searches: 1,
        },
      },
    ]),
    Visitor.find({})
      .sort({ lastVisit: -1 })
      .limit(10)
      .select(
        'visitorId deviceCategory browser operatingSystem screenResolution browserLanguage locationPermissionStatus firstVisit lastVisit'
      )
      .lean(),
  ]);

  res.status(200).json({
    success: true,
    range: {
      preset: range,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
    },
    summary: {
      totalVisitors,
      visitorsToday,
      visitorsThisWeek,
      visitorsThisMonth,
      mobileVisitors,
      desktopVisitors,
      tabletVisitors,
      totalWeatherSearches,
      consentedVisitors: consentedVisitorsCount,
    },
    charts: {
      dailyVisitors: dailyAgg,
      weeklyVisitors: weeklyAgg,
      monthlyVisitors: monthlyAgg,
      deviceDistribution: deviceAgg,
      browserDistribution: browserAgg,
      osDistribution: osAgg,
      citySearches: citySearchAgg,
    },
    recentVisitors: recentVisitorsRaw.map((v) => ({
      visitorId: v.visitorId,
      deviceCategory: v.deviceCategory,
      browser: v.browser,
      operatingSystem: v.operatingSystem,
      screenResolution: v.screenResolution,
      browserLanguage: v.browserLanguage,
      locationPermissionStatus: v.locationPermissionStatus,
      firstVisit: v.firstVisit,
      lastVisit: v.lastVisit,
    })),
  });
});

/**
 * Returns recent analytics events for admin inspection.
 */
export const getAnalyticsEventsList = asyncHandler(async (req, res) => {
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
  const events = await AnalyticsEvent.find({})
    .sort({ eventDate: -1 })
    .limit(limit)
    .lean();

  res.status(200).json({
    success: true,
    events,
  });
});

/**
 * Returns top searched cities summary for admin inspection.
 */
export const getWeatherSearchesSummary = asyncHandler(async (req, res) => {
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const searches = await WeatherSearch.find({})
    .sort({ searchDate: -1 })
    .limit(limit)
    .lean();

  res.status(200).json({
    success: true,
    searches,
  });
});
