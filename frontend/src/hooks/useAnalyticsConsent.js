import { useCallback, useEffect, useRef, useState } from 'react';
import {
  deleteAnalyticsProfile,
  sendAnalyticsEvent,
  sendConsentDecision,
  sendTelemetryUpdate,
  sendWeatherSearchEvent,
} from '../services/analyticsApi';
import {
  collectAnonymousDeviceInfo,
  collectPermittedDeviceInfo,
  getOptionalBatteryStatus,
  getSafeReferrer,
} from '../utils/deviceDetector';
import {
  isExplicitAnalyticsConsentRequired,
  resolveAnalyticsPolicy,
} from '../utils/siteMode';

const CONSENT_KEY = 'weather_analytics_consent';
const VISITOR_ID_KEY = 'weather_analytics_visitor_id';
const CONSENT_SYNCED_KEY = 'weather_analytics_consent_synced';
const POLICY_VERSION = '1.0';

function getStoredConsent() {
  try {
    const val = window.localStorage.getItem(CONSENT_KEY);
    if (val === 'granted' || val === 'declined' || val === 'withdrawn') {
      return val;
    }
  } catch {
    // Ignore storage errors
  }
  return 'unset';
}

function getStoredSyncedFlag() {
  try {
    return window.localStorage.getItem(CONSENT_SYNCED_KEY) === 'true';
  } catch {
    return false;
  }
}

function getOrCreateVisitorId() {
  try {
    let id = window.localStorage.getItem(VISITOR_ID_KEY);
    if (!id) {
      id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `v-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(VISITOR_ID_KEY, id);
    }
    return id;
  } catch {
    return `v-${Date.now()}`;
  }
}

/**
 * Manages privacy-friendly anonymous analytics (where permitted) and explicit consent
 * for detailed device, battery, and location telemetry.
 * Never blocks weather loading and respects DNT, GPC, opt-out, and consent withdrawal.
 */
export function useAnalyticsConsent(locationStatus = 'unknown', resolvedLocationDetails = null) {
  const [consentStatus, setConsentStatus] = useState(getStoredConsent);
  const [visitorId, setVisitorId] = useState(() => {
    try {
      return window.localStorage.getItem(VISITOR_ID_KEY) || '';
    } catch {
      return '';
    }
  });

  const hasLoggedVisit = useRef(false);
  const consentSyncedRef = useRef(getStoredSyncedFlag());
  const inFlightConsentRef = useRef(null);
  const activeStatusRef = useRef(consentStatus);
  const activeVisitorIdRef = useRef(visitorId);

  const isDntEnabled =
    typeof navigator !== 'undefined' &&
    (navigator.doNotTrack === '1' || (typeof window !== 'undefined' && window.doNotTrack === '1'));
  const isGpcEnabled =
    typeof navigator !== 'undefined' && navigator.globalPrivacyControl === true;
  const requireExplicitConsent = isExplicitAnalyticsConsentRequired();

  const analyticsPolicy = resolveAnalyticsPolicy({
    consentStatus,
    isDntEnabled,
    isGpcEnabled,
    requireExplicitConsent,
  });

  activeStatusRef.current = consentStatus;
  activeVisitorIdRef.current = visitorId;

  const persistConsent = (nextStatus, nextVisitorId = '', synced = false) => {
    activeStatusRef.current = nextStatus;
    activeVisitorIdRef.current = nextVisitorId;
    consentSyncedRef.current = synced;
    setConsentStatus(nextStatus);
    setVisitorId(nextVisitorId);

    try {
      window.sessionStorage.removeItem('weather_last_loc_perm_sig');
      window.localStorage.setItem(CONSENT_KEY, nextStatus);
      if (nextVisitorId) {
        window.localStorage.setItem(VISITOR_ID_KEY, nextVisitorId);
      } else {
        window.localStorage.removeItem(VISITOR_ID_KEY);
      }
      if (synced) {
        window.localStorage.setItem(CONSENT_SYNCED_KEY, 'true');
      } else {
        window.localStorage.removeItem(CONSENT_SYNCED_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  };

  const ensureServerConsent = useCallback(async (id, { force = false } = {}) => {
    if (!id || activeStatusRef.current !== 'granted') {
      return false;
    }
    if (!force && consentSyncedRef.current) {
      return true;
    }
    if (inFlightConsentRef.current) {
      return inFlightConsentRef.current;
    }

    const syncPromise = (async () => {
      const res = await sendConsentDecision({
        visitorId: id,
        consentStatus: 'granted',
        policyVersion: POLICY_VERSION,
      });
      if (res.ok && activeStatusRef.current === 'granted') {
        consentSyncedRef.current = true;
        try {
          window.localStorage.setItem(CONSENT_SYNCED_KEY, 'true');
        } catch {
          // Ignore storage errors
        }
        return true;
      }
      return false;
    })().finally(() => {
      inFlightConsentRef.current = null;
    });

    inFlightConsentRef.current = syncPromise;
    return syncPromise;
  }, []);

  const sendWithConsentRetry = useCallback(
    async (id, senderFn) => {
      const ready = await ensureServerConsent(id);
      if (!ready || activeStatusRef.current !== 'granted') return false;

      const result = await senderFn();
      if (result.status === 403 && activeStatusRef.current === 'granted') {
        consentSyncedRef.current = false;
        const resynced = await ensureServerConsent(id, { force: true });
        if (resynced) {
          const retryResult = await senderFn();
          return Boolean(retryResult?.ok);
        }
        return false;
      }
      return Boolean(result?.ok);
    },
    [ensureServerConsent]
  );

  // Log initial visit once per session according to active policy ('consented' vs 'anonymous' vs 'disabled')
  useEffect(() => {
    if (analyticsPolicy === 'disabled' || hasLoggedVisit.current) {
      return;
    }

    const activeId = visitorId || getOrCreateVisitorId();
    if (!visitorId) {
      activeVisitorIdRef.current = activeId;
      setVisitorId(activeId);
    }
    hasLoggedVisit.current = true;

    if (analyticsPolicy === 'consented') {
      (async () => {
        const batteryInfo = await getOptionalBatteryStatus();
        const deviceInfo = collectPermittedDeviceInfo(locationStatus, {
          locationDetails: resolvedLocationDetails,
          batteryInfo,
        });
        const referrer = getSafeReferrer();

        await sendWithConsentRetry(activeId, () =>
          sendAnalyticsEvent({
            visitorId: activeId,
            eventType: 'visit',
            analyticsScope: 'consented',
            deviceInfo,
            metadata: referrer ? { referrer } : {},
          })
        );
      })();
      return;
    }

    // Privacy-friendly anonymous mode: no GPS coordinates, no battery, no screen/OS/language
    sendAnalyticsEvent({
      visitorId: activeId,
      eventType: 'visit',
      analyticsScope: 'anonymous',
      deviceInfo: collectAnonymousDeviceInfo(locationStatus),
      metadata: {},
    });
  }, [analyticsPolicy, visitorId, locationStatus, resolvedLocationDetails, sendWithConsentRetry]);

  const grantConsent = useCallback(
    async ({
      locationStatus: overrideLocationStatus,
      locationDetails: overrideLocationDetails,
    } = {}) => {
      const id = getOrCreateVisitorId();
      hasLoggedVisit.current = true;
      persistConsent('granted', id, false);

      const synced = await ensureServerConsent(id, { force: true });
      if (!synced) return;

      const effectiveLocationStatus = overrideLocationStatus || locationStatus;
      const effectiveLocationDetails =
        overrideLocationDetails !== undefined ? overrideLocationDetails : resolvedLocationDetails;

      const batteryInfo = await getOptionalBatteryStatus();
      const deviceInfo = collectPermittedDeviceInfo(effectiveLocationStatus, {
        locationDetails: effectiveLocationDetails,
        batteryInfo,
      });
      const referrer = getSafeReferrer();

      await sendAnalyticsEvent({
        visitorId: id,
        eventType: 'visit',
        analyticsScope: 'consented',
        deviceInfo,
        metadata: referrer ? { referrer } : {},
      });
    },
    [locationStatus, resolvedLocationDetails, ensureServerConsent]
  );

  const declineConsent = useCallback(async () => {
    const currentId = activeVisitorIdRef.current || visitorId;
    hasLoggedVisit.current = false;
    inFlightConsentRef.current = null;
    persistConsent('declined', '', false);

    if (currentId) {
      await sendConsentDecision({
        visitorId: currentId,
        consentStatus: 'declined',
        policyVersion: POLICY_VERSION,
      });
    }
  }, [visitorId]);

  const withdrawConsent = useCallback(
    async ({ deleteData = false } = {}) => {
      const currentId = activeVisitorIdRef.current || visitorId;
      hasLoggedVisit.current = false;
      inFlightConsentRef.current = null;
      persistConsent('withdrawn', '', false);

      if (!currentId) return true;
      if (deleteData) {
        return deleteAnalyticsProfile(currentId);
      }
      const res = await sendConsentDecision({
        visitorId: currentId,
        consentStatus: 'withdrawn',
        policyVersion: POLICY_VERSION,
      });
      return res.ok;
    },
    [visitorId]
  );

  const trackEvent = useCallback(
    async (eventType, metadata = {}, overrideLocationStatus, overrideLocationDetails) => {
      if (analyticsPolicy === 'disabled') return false;

      const id = activeVisitorIdRef.current || visitorId || getOrCreateVisitorId();
      if (!id) return false;

      if (analyticsPolicy === 'consented' && activeStatusRef.current === 'granted') {
        const batteryInfo = await getOptionalBatteryStatus();
        const deviceInfo = collectPermittedDeviceInfo(overrideLocationStatus || locationStatus, {
          locationDetails:
            overrideLocationDetails !== undefined
              ? overrideLocationDetails
              : resolvedLocationDetails,
          batteryInfo,
        });

        return sendWithConsentRetry(id, () =>
          sendAnalyticsEvent({
            visitorId: id,
            eventType,
            analyticsScope: 'consented',
            deviceInfo,
            metadata,
          })
        );
      }

      // Anonymous mode: strip location city/country/coordinates and sensitive device details
      const safeAnonymousMeta =
        eventType === 'location_permission'
          ? { permissionStatus: metadata.permissionStatus || overrideLocationStatus || locationStatus }
          : metadata.city
            ? { city: metadata.city, country: metadata.country || '' }
            : {};

      const res = await sendAnalyticsEvent({
        visitorId: id,
        eventType,
        analyticsScope: 'anonymous',
        deviceInfo: collectAnonymousDeviceInfo(overrideLocationStatus || locationStatus),
        metadata: safeAnonymousMeta,
      });
      return Boolean(res?.ok);
    },
    [analyticsPolicy, visitorId, locationStatus, resolvedLocationDetails, sendWithConsentRetry]
  );

  const trackCitySearch = useCallback(
    async (city, country = '') => {
      if (analyticsPolicy === 'disabled' || !city) return;

      const id = activeVisitorIdRef.current || visitorId || getOrCreateVisitorId();
      if (!id) return;

      if (analyticsPolicy === 'consented' && activeStatusRef.current === 'granted') {
        await sendWithConsentRetry(id, () =>
          sendWeatherSearchEvent({ visitorId: id, city, country, analyticsScope: 'consented' })
        );
      } else {
        await sendWeatherSearchEvent({ visitorId: id, city, country, analyticsScope: 'anonymous' });
      }
      await trackEvent('city_search', { city, country });
    },
    [analyticsPolicy, visitorId, sendWithConsentRetry, trackEvent]
  );

  const pushTelemetryUpdate = useCallback(
    async (deviceInfo) => {
      if (analyticsPolicy !== 'consented' || activeStatusRef.current !== 'granted') return;
      const id = activeVisitorIdRef.current || visitorId;
      if (!id) return;

      await sendWithConsentRetry(id, () =>
        sendTelemetryUpdate({
          visitorId: id,
          analyticsScope: 'consented',
          deviceInfo,
        })
      );
    },
    [analyticsPolicy, visitorId, sendWithConsentRetry]
  );

  return {
    consentStatus,
    analyticsPolicy,
    visitorId,
    isDntEnabled,
    isGpcEnabled,
    grantConsent,
    declineConsent,
    withdrawConsent,
    trackEvent,
    trackCitySearch,
    pushTelemetryUpdate,
  };
}
