import { useCallback, useEffect, useRef, useState } from 'react';
import {
  deleteAnalyticsProfile,
  sendAnalyticsEvent,
  sendConsentDecision,
  sendWeatherSearchEvent,
} from '../services/analyticsApi';
import {
  collectPermittedDeviceInfo,
  getSafeReferrer,
} from '../utils/deviceDetector';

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
 * Manages privacy-compliant analytics consent and guarantees ConsentRecord
 * is persisted on the backend before analytics or search events are dispatched.
 */
export function useAnalyticsConsent(locationStatus = 'unknown') {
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

  activeStatusRef.current = consentStatus;
  activeVisitorIdRef.current = visitorId;

  const isDntEnabled =
    typeof navigator !== 'undefined' &&
    (navigator.doNotTrack === '1' || window.doNotTrack === '1');

  const persistConsent = (nextStatus, nextVisitorId = '', synced = false) => {
    activeStatusRef.current = nextStatus;
    activeVisitorIdRef.current = nextVisitorId;
    consentSyncedRef.current = synced;
    setConsentStatus(nextStatus);
    setVisitorId(nextVisitorId);

    try {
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

  /**
   * Ensures ConsentRecord('granted') exists in MongoDB before sending events.
   * Deduplicates concurrent sync calls and heals failed cold-start requests.
   */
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

  /**
   * Sends a backend analytics POST and re-syncs consent once if the server returns 403.
   */
  const sendWithConsentRetry = useCallback(
    async (id, senderFn) => {
      const ready = await ensureServerConsent(id);
      if (!ready || activeStatusRef.current !== 'granted') return;

      const result = await senderFn();
      if (result.status === 403 && activeStatusRef.current === 'granted') {
        consentSyncedRef.current = false;
        const resynced = await ensureServerConsent(id, { force: true });
        if (resynced) {
          await senderFn();
        }
      }
    },
    [ensureServerConsent]
  );

  // Log initial visit once per session ONLY when consent is already granted
  useEffect(() => {
    if (consentStatus !== 'granted' || !visitorId || hasLoggedVisit.current) {
      return;
    }
    hasLoggedVisit.current = true;

    const deviceInfo = collectPermittedDeviceInfo(locationStatus);
    const referrer = getSafeReferrer();

    sendWithConsentRetry(visitorId, () =>
      sendAnalyticsEvent({
        visitorId,
        eventType: 'visit',
        deviceInfo,
        metadata: referrer ? { referrer } : {},
      })
    );
  }, [consentStatus, visitorId, locationStatus, sendWithConsentRetry]);

  const grantConsent = useCallback(async () => {
    const id = getOrCreateVisitorId();
    hasLoggedVisit.current = true;
    persistConsent('granted', id, false);

    const synced = await ensureServerConsent(id, { force: true });
    if (!synced) return;

    const deviceInfo = collectPermittedDeviceInfo(locationStatus);
    const referrer = getSafeReferrer();
    await sendAnalyticsEvent({
      visitorId: id,
      eventType: 'visit',
      deviceInfo,
      metadata: referrer ? { referrer } : {},
    });
  }, [locationStatus, ensureServerConsent]);

  const declineConsent = useCallback(async () => {
    hasLoggedVisit.current = false;
    inFlightConsentRef.current = null;
    persistConsent('declined', '', false);
  }, []);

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
    async (eventType, metadata = {}, overrideLocationStatus) => {
      const id = activeVisitorIdRef.current || visitorId;
      if (activeStatusRef.current !== 'granted' || !id) return;

      const deviceInfo = collectPermittedDeviceInfo(
        overrideLocationStatus || locationStatus
      );
      await sendWithConsentRetry(id, () =>
        sendAnalyticsEvent({
          visitorId: id,
          eventType,
          deviceInfo,
          metadata,
        })
      );
    },
    [visitorId, locationStatus, sendWithConsentRetry]
  );

  const trackCitySearch = useCallback(
    async (city, country = '') => {
      const id = activeVisitorIdRef.current || visitorId;
      if (activeStatusRef.current !== 'granted' || !id || !city) return;

      await sendWithConsentRetry(id, () =>
        sendWeatherSearchEvent({ visitorId: id, city, country })
      );
      await trackEvent('city_search', { city, country });
    },
    [visitorId, sendWithConsentRetry, trackEvent]
  );

  return {
    consentStatus,
    visitorId,
    isDntEnabled,
    grantConsent,
    declineConsent,
    withdrawConsent,
    trackEvent,
    trackCitySearch,
  };
}
