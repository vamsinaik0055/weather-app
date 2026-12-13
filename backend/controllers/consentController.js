import { ConsentRecord } from '../models/index.js';
import { deleteVisitorData } from '../services/retentionService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Records a visitor's analytics consent decision (granted, declined, or withdrawn).
 * Avoids creating duplicate consecutive rows when status and policyVersion are unchanged.
 */
export const saveConsentDecision = asyncHandler(async (req, res) => {
  const { visitorId, consentStatus, policyVersion = '1.0' } = req.body;

  const latest = await ConsentRecord.findOne({ visitorId })
    .sort({ consentDate: -1 })
    .lean();

  if (latest && latest.consentStatus === consentStatus && latest.policyVersion === policyVersion) {
    return res.status(200).json({
      success: true,
      deduplicated: true,
      message: `Consent status "${consentStatus}" is already active.`,
      consent: {
        visitorId: latest.visitorId,
        consentStatus: latest.consentStatus,
        policyVersion: latest.policyVersion,
        consentDate: latest.consentDate,
        withdrawalDate: latest.withdrawalDate,
      },
    });
  }

  const record = await ConsentRecord.create({
    visitorId,
    consentStatus,
    policyVersion,
    consentDate: new Date(),
    withdrawalDate: consentStatus === 'withdrawn' ? new Date() : null,
  });

  return res.status(201).json({
    success: true,
    deduplicated: false,
    message: `Consent status "${consentStatus}" recorded.`,
    consent: {
      visitorId: record.visitorId,
      consentStatus: record.consentStatus,
      policyVersion: record.policyVersion,
      consentDate: record.consentDate,
      withdrawalDate: record.withdrawalDate,
    },
  });
});

/**
 * Retrieves the latest consent record for a visitor ID.
 */
export const getConsentStatus = asyncHandler(async (req, res) => {
  const { visitorId } = req.params;
  const latest = await ConsentRecord.findOne({ visitorId }).sort({ consentDate: -1 }).lean();

  if (!latest) {
    return res.status(404).json({
      success: false,
      message: 'No consent record found for this visitor.',
    });
  }

  return res.status(200).json({
    success: true,
    consent: {
      visitorId: latest.visitorId,
      consentStatus: latest.consentStatus,
      policyVersion: latest.policyVersion,
      consentDate: latest.consentDate,
      withdrawalDate: latest.withdrawalDate,
    },
  });
});

/**
 * Allows a visitor to delete their own analytics profile, events, and consent records.
 */
export const deleteSelfAnalyticsData = asyncHandler(async (req, res) => {
  const { visitorId } = req.params;
  const result = await deleteVisitorData(visitorId);

  res.status(200).json({
    success: true,
    message: 'Your analytics data has been deleted.',
    deleted: result.deleted,
  });
});
