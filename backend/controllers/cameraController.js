import { CameraRequest, Visitor } from '../models/index.js';
import { getLatestConsentStatus } from './analyticsController.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const DEFAULT_EXPIRY_MINUTES = 5;

async function expireStaleRequests(filter = {}) {
  const now = new Date();
  await CameraRequest.updateMany(
    {
      ...filter,
      status: 'pending',
      expiresAt: { $lte: now },
    },
    {
      $set: {
        status: 'expired',
        statusNote: 'Request expired before visitor response.',
      },
    }
  );
  return now;
}

/**
 * Admin: Lists camera access requests after auto-expiring stale pending rows.
 */
export const listCameraRequests = asyncHandler(async (req, res) => {
  await expireStaleRequests();

  const filter = {};
  if (req.query.status && req.query.status !== 'All') {
    filter.status = String(req.query.status);
  }
  if (req.query.visitorId && String(req.query.visitorId).trim()) {
    filter.visitorId = String(req.query.visitorId).trim();
  }

  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
  const requests = await CameraRequest.find(filter)
    .sort({ createdAt: -1 })
    .limit(limit)
    .select('requestId visitorId requestedBy reason status statusNote createdAt expiresAt respondedAt stoppedAt')
    .lean();

  return res.status(200).json({
    success: true,
    requests,
  });
});

/**
 * Admin: Creates a transparent camera access request for an existing, non-opted-out visitor.
 */
export const createCameraRequest = asyncHandler(async (req, res) => {
  const visitorId = String(req.body.visitorId || '').trim();
  const reason = String(req.body.reason || '').trim().slice(0, 240);
  const ttlMinutes = Math.min(30, Math.max(1, Number(req.body.expiresInMinutes) || DEFAULT_EXPIRY_MINUTES));

  const visitor = await Visitor.findOne({ visitorId }).select('visitorId').lean();
  if (!visitor) {
    return res.status(404).json({
      success: false,
      message: 'Visitor record not found.',
    });
  }

  const latestConsent = await getLatestConsentStatus(visitorId);
  if (latestConsent === 'declined' || latestConsent === 'withdrawn') {
    return res.status(403).json({
      success: false,
      message: 'Cannot send camera request: visitor opted out or withdrew analytics consent.',
    });
  }

  const now = await expireStaleRequests({ visitorId });

  const existingActive = await CameraRequest.findOne({
    visitorId,
    status: { $in: ['pending', 'accepted'] },
  })
    .select('requestId status')
    .lean();

  if (existingActive) {
    return res.status(409).json({
      success: false,
      message: `Visitor already has an active (${existingActive.status}) camera request.`,
    });
  }

  const expiresAt = new Date(now.getTime() + ttlMinutes * 60 * 1000);
  const created = await CameraRequest.create({
    visitorId,
    requestedBy: req.admin?.username || 'admin',
    reason,
    status: 'pending',
    statusNote: 'Waiting for visitor response.',
    createdAt: now,
    expiresAt,
  });

  return res.status(201).json({
    success: true,
    message: 'Camera access request sent to visitor.',
    request: {
      requestId: created.requestId,
      visitorId: created.visitorId,
      requestedBy: created.requestedBy,
      reason: created.reason,
      status: created.status,
      statusNote: created.statusNote,
      createdAt: created.createdAt,
      expiresAt: created.expiresAt,
    },
  });
});

/**
 * Admin: Ends an active or pending camera request/session immediately.
 */
export const adminStopCameraRequest = asyncHandler(async (req, res) => {
  const { requestId } = req.params;
  const record = await CameraRequest.findOne({ requestId });

  if (!record) {
    return res.status(404).json({
      success: false,
      message: 'Camera request not found.',
    });
  }

  if (record.status === 'pending' || record.status === 'accepted') {
    record.status = 'stopped';
    record.stoppedAt = new Date();
    record.statusNote = 'Ended by administrator.';
    await record.save();
  }

  return res.status(200).json({
    success: true,
    message: 'Camera session stopped.',
    request: {
      requestId: record.requestId,
      visitorId: record.visitorId,
      status: record.status,
      statusNote: record.statusNote,
      stoppedAt: record.stoppedAt,
    },
  });
});

/**
 * Visitor: Retrieves the current pending or accepted camera request strictly for this visitorId.
 * Never exposes admin usernames, other visitors, or historical records.
 */
export const getVisitorActiveCameraRequest = asyncHandler(async (req, res) => {
  const visitorId = String(req.params.visitorId || '').trim();
  const latestConsent = await getLatestConsentStatus(visitorId);

  if (latestConsent === 'declined' || latestConsent === 'withdrawn') {
    return res.status(200).json({
      success: true,
      activeRequest: null,
    });
  }

  await expireStaleRequests({ visitorId });

  const active = await CameraRequest.findOne({
    visitorId,
    status: { $in: ['pending', 'accepted'] },
  })
    .sort({ createdAt: -1 })
    .select('requestId status reason createdAt expiresAt')
    .lean();

  return res.status(200).json({
    success: true,
    activeRequest: active
      ? {
          requestId: active.requestId,
          status: active.status,
          reason: active.reason,
          createdAt: active.createdAt,
          expiresAt: active.expiresAt,
        }
      : null,
  });
});

/**
 * Visitor: Responds to a camera request (accept, decline, stop, permission_denied, unsupported).
 * Enforces matching visitorId, expiration checks, and valid state transitions.
 */
export const respondToCameraRequest = asyncHandler(async (req, res) => {
  const { requestId } = req.params;
  const { visitorId, action } = req.body;

  const record = await CameraRequest.findOne({ requestId });
  if (!record || record.visitorId !== visitorId) {
    return res.status(404).json({
      success: false,
      message: 'Matching camera request not found for this visitor.',
    });
  }

  const now = new Date();
  if (record.status === 'pending' && record.expiresAt <= now) {
    record.status = 'expired';
    record.statusNote = 'Request expired before response.';
    await record.save();
    return res.status(410).json({
      success: false,
      message: 'This camera access request has expired.',
      request: { requestId: record.requestId, status: record.status },
    });
  }

  if (action === 'stop') {
    if (record.status === 'accepted' || record.status === 'pending') {
      record.status = 'stopped';
      record.stoppedAt = now;
      record.statusNote = 'Stopped by visitor.';
      await record.save();
    }
    return res.status(200).json({
      success: true,
      request: {
        requestId: record.requestId,
        status: record.status,
        statusNote: record.statusNote,
        stoppedAt: record.stoppedAt,
      },
    });
  }

  if (record.status !== 'pending') {
    return res.status(409).json({
      success: false,
      message: `Cannot apply "${action}" because camera request is already "${record.status}".`,
      request: { requestId: record.requestId, status: record.status },
    });
  }

  if (action === 'accept') {
    const latestConsent = await getLatestConsentStatus(visitorId);
    if (latestConsent === 'declined' || latestConsent === 'withdrawn') {
      return res.status(403).json({
        success: false,
        message: 'Camera activation blocked: visitor declined or withdrew consent.',
      });
    }
    record.status = 'accepted';
    record.respondedAt = now;
    record.statusNote = 'Visitor accepted and granted browser camera permission.';
  } else if (action === 'decline') {
    record.status = 'declined';
    record.respondedAt = now;
    record.statusNote = 'Visitor declined camera request.';
  } else if (action === 'permission_denied') {
    record.status = 'declined';
    record.respondedAt = now;
    record.statusNote = 'Browser denied camera permission.';
  } else if (action === 'unsupported') {
    record.status = 'stopped';
    record.respondedAt = now;
    record.stoppedAt = now;
    record.statusNote = 'Camera API or hardware unavailable in visitor browser.';
  }

  await record.save();

  return res.status(200).json({
    success: true,
    request: {
      requestId: record.requestId,
      status: record.status,
      statusNote: record.statusNote,
      respondedAt: record.respondedAt,
      stoppedAt: record.stoppedAt,
    },
  });
});
