import { body, param, query } from 'express-validator';
import { env } from '../config/env.js';
import { AnalyticsEvent, ConsentRecord, Visitor } from '../models/index.js';
import { deleteVisitorData, purgeExpiredRecords } from '../services/retentionService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function escapeCsvCell(value) {
  const str = value == null ? '' : String(value);
  // Mitigate spreadsheet formula injection when exported CSV is opened in Excel
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Shared MongoDB filter builder for both visitor listing and CSV export.
 */
export function buildVisitorFilterQuery(params = {}) {
  const filter = {};

  if (params.search && String(params.search).trim()) {
    filter.visitorId = {
      $regex: escapeRegex(String(params.search).trim()),
      $options: 'i',
    };
  }

  if (params.deviceCategory && params.deviceCategory !== 'All') {
    filter.deviceCategory = params.deviceCategory;
  }

  if (params.browser && params.browser !== 'All') {
    filter.browser = params.browser;
  }

  if (params.operatingSystem && params.operatingSystem !== 'All') {
    filter.operatingSystem = params.operatingSystem;
  }

  if (params.startDate || params.endDate) {
    filter.lastVisit = {};
    if (params.startDate) {
      const start = new Date(params.startDate);
      if (!Number.isNaN(start.getTime())) {
        filter.lastVisit.$gte = start;
      }
    }
    if (params.endDate) {
      const end = new Date(params.endDate);
      if (!Number.isNaN(end.getTime())) {
        end.setHours(23, 59, 59, 999);
        filter.lastVisit.$lte = end;
      }
    }
    if (Object.keys(filter.lastVisit).length === 0) {
      delete filter.lastVisit;
    }
  }

  return filter;
}

const ALLOWED_SORT_FIELDS = {
  visitorId: 'visitorId',
  deviceCategory: 'deviceCategory',
  browser: 'browser',
  operatingSystem: 'operatingSystem',
  firstVisit: 'firstVisit',
  lastVisit: 'lastVisit',
};

export const visitorListValidators = [
  query('page').optional().isInt({ min: 1, max: 10000 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('sortOrder').optional().isIn(['asc', 'desc']),
];

/**
 * Lists paginated, filtered, and sorted consented visitor records.
 */
export const listVisitors = asyncHandler(async (req, res) => {
  const filter = buildVisitorFilterQuery(req.query);
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));
  const skip = (page - 1) * limit;

  const sortField = ALLOWED_SORT_FIELDS[req.query.sortBy] || 'lastVisit';
  const sortDirection = req.query.sortOrder === 'asc' ? 1 : -1;

  const [visitors, total, browsers, operatingSystems] = await Promise.all([
    Visitor.find(filter)
      .sort({ [sortField]: sortDirection })
      .skip(skip)
      .limit(limit)
      .select(
        'visitorId deviceCategory browser browserVersion collectionMode operatingSystem screenResolution browserLanguage deviceReadingAt locationPermissionStatus location ipLocation battery firstVisit lastVisit'
      )
      .lean(),
    Visitor.countDocuments(filter),
    Visitor.distinct('browser'),
    Visitor.distinct('operatingSystem'),
  ]);

  res.status(200).json({
    success: true,
    visitors,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
    filterOptions: {
      browsers: browsers.filter(Boolean).sort(),
      operatingSystems: operatingSystems.filter(Boolean).sort(),
    },
  });
});

export const visitorIdParamValidator = [
  param('visitorId').trim().notEmpty().isLength({ max: 64 }).withMessage('Valid visitorId is required.'),
];

/**
 * Returns full permitted visitor profile, consent history, and event timeline.
 */
export const getVisitorDetails = asyncHandler(async (req, res) => {
  const { visitorId } = req.params;

  const [visitor, events, consentRecords] = await Promise.all([
    Visitor.findOne({ visitorId })
      .select(
        'visitorId deviceCategory browser browserVersion collectionMode operatingSystem screenResolution browserLanguage deviceReadingAt locationPermissionStatus location ipLocation battery firstVisit lastVisit'
      )
      .lean(),
    AnalyticsEvent.find({ visitorId })
      .sort({ eventDate: -1 })
      .limit(100)
      .select('eventType eventDate metadata')
      .lean(),
    ConsentRecord.find({ visitorId })
      .sort({ consentDate: -1 })
      .select('consentStatus policyVersion consentDate withdrawalDate')
      .lean(),
  ]);

  if (!visitor) {
    return res.status(404).json({
      success: false,
      message: 'Visitor record not found.',
    });
  }

  const isConsented =
    visitor.collectionMode === 'consented' ||
    consentRecords.some((rec) => rec.consentStatus === 'granted');

  return res.status(200).json({
    success: true,
    visitor: {
      ...visitor,
      collectionMode: visitor.collectionMode || (isConsented ? 'consented' : 'anonymous'),
      locationPermissionStatus: visitor.locationPermissionStatus || 'unknown',
      location: {
        latitude: null,
        longitude: null,
        accuracyMeters: null,
        address: '',
        city: '',
        state: '',
        country: '',
        updatedAt: null,
        ...(visitor.location || {}),
      },
      ipLocation: {
        city: '',
        state: '',
        country: '',
        source: 'Unavailable',
        status: 'not_collected',
        updatedAt: null,
        ...(visitor.ipLocation || {}),
      },
      battery: {
        status: 'not_collected',
        levelPercent: null,
        charging: null,
        updatedAt: null,
        ...(visitor.battery || {}),
      },
    },
    events,
    consentRecords,
  });
});

/**
 * Deletes a visitor profile and all associated analytics & consent records.
 */
export const removeVisitorRecord = asyncHandler(async (req, res) => {
  const { visitorId } = req.params;
  const result = await deleteVisitorData(visitorId);

  const totalDeleted =
    result.deleted.visitors + result.deleted.analyticsEvents + result.deleted.consentRecords;

  if (totalDeleted === 0) {
    return res.status(404).json({
      success: false,
      message: 'No matching visitor records found to delete.',
    });
  }

  return res.status(200).json({
    success: true,
    message: 'Visitor record and associated analytics history deleted.',
    deleted: result.deleted,
  });
});

/**
 * Exports filtered consented visitor records to a downloadable CSV file.
 */
export const exportVisitorsCsv = asyncHandler(async (req, res) => {
  const filter = buildVisitorFilterQuery(req.query);
  const sortField = ALLOWED_SORT_FIELDS[req.query.sortBy] || 'lastVisit';
  const sortDirection = req.query.sortOrder === 'asc' ? 1 : -1;

  const visitors = await Visitor.find(filter)
    .sort({ [sortField]: sortDirection })
    .limit(5000)
    .select(
      'visitorId deviceCategory browser browserVersion collectionMode operatingSystem screenResolution browserLanguage deviceReadingAt locationPermissionStatus location ipLocation battery firstVisit lastVisit'
    )
    .lean();

  const headers = [
    'Visitor ID',
    'Device Category',
    'Browser',
    'Operating System',
    'Screen Resolution',
    'Browser Language',
    'Location Status',
    'GPS Location',
    'Location Accuracy (m)',
    'IP Location',
    'IP Source',
    'Battery',
    'First Visit',
    'Last Visit',
  ];

  const rows = visitors.map((v) => {
    const locLabel =
      v.locationPermissionStatus === 'granted' && (v.location?.city || v.location?.country)
        ? [v.location.city, v.location.state, v.location.country].filter(Boolean).join(', ')
        : v.locationPermissionStatus || 'unknown';
    const ipLocLabel =
      v.ipLocation?.status === 'resolved' &&
      (v.ipLocation.city || v.ipLocation.state || v.ipLocation.country)
        ? [v.ipLocation.city, v.ipLocation.state, v.ipLocation.country].filter(Boolean).join(', ')
        : v.ipLocation?.status === 'unavailable'
          ? 'Unavailable'
          : 'Not collected';
    const batLabel =
      v.battery?.status === 'supported' && typeof v.battery.levelPercent === 'number'
        ? `${v.battery.levelPercent}%${v.battery.charging ? ' (Charging)' : ''}`
        : v.battery?.status === 'not_supported'
          ? 'Not supported'
          : v.battery?.status === 'unavailable'
            ? 'Unavailable'
            : 'Not collected';

    return [
      v.visitorId,
      v.deviceCategory,
      v.browserVersion && v.browserVersion !== 'Not collected'
        ? `${v.browser} ${v.browserVersion}`
        : v.browser,
      v.operatingSystem,
      v.screenResolution,
      v.browserLanguage,
      v.locationPermissionStatus,
      locLabel,
      typeof v.location?.accuracyMeters === 'number' ? String(v.location.accuracyMeters) : '',
      ipLocLabel,
      v.ipLocation?.source || 'Unavailable',
      batLabel,
      v.firstVisit ? new Date(v.firstVisit).toISOString() : '',
      v.lastVisit ? new Date(v.lastVisit).toISOString() : '',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  const csvContent = [headers.join(','), ...rows].join('\r\n');
  const fileDate = new Date().toISOString().slice(0, 10);

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="weather-visitors-${fileDate}.csv"`
  );

  return res.status(200).send(csvContent);
});

export const retentionCleanupValidator = [
  body('retentionDays').optional().isInt({ min: 1, max: 3650 }),
];

/**
 * Triggers retention policy cleanup for records older than N days.
 */
export const runRetentionCleanup = asyncHandler(async (req, res) => {
  const days = Number(req.body?.retentionDays) || env.dataRetentionDays;
  const result = await purgeExpiredRecords(days);

  return res.status(200).json({
    success: true,
    message: `Retention cleanup applied for records older than ${result.retentionDays} days.`,
    ...result,
  });
});
