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
 * Manages privacy-compliant analytics consent and strictly gates all
 * backend analytics transmission behind explicit 'granted' consent.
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

  const isDntEnabled =
    typeof navigator !== 'undefined' &&
    (navigator.doNotTrack === '1' || window.doNotTrack === '1');

  const persistConsent = (nextStatus, nextVisitorId = '') => {
    setConsentStatus(nextStatus);
    setVisitorId(nextVisitorId);
    try {
      window.localStorage.setItem(CONSENT_KEY, nextStatus);
      if (nextVisitorId) {
        window.localStorage.setItem(VISITOR_ID_KEY, nextVisitorId);
      } else {
        window.localStorage.removeItem(VISITOR_ID_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  };

  // Log initial visit once per session ONLY when consent is already granted
  useEffect(() => {
    if (consentStatus !== 'granted' || !visitorId || hasLoggedVisit.current) {
      return;
    }
    hasLoggedVisit.current = true;
    const deviceInfo = collectPermittedDeviceInfo(locationStatus);
    const referrer = getSafeReferrer();
    sendAnalyticsEvent({
      visitorId,
      eventType: 'visit',
      deviceInfo,
      metadata: referrer ? { referrer } : {},
    });
  }, [consentStatus, visitorId, locationStatus]);

  const grantConsent = useCallback(async () => {
    const id = getOrCreateVisitorId();
    persistConsent('granted', id);
    hasLoggedVisit.current = true;

    await sendConsentDecision({
      visitorId: id,
      consentStatus: 'granted',
      policyVersion: POLICY_VERSION,
    });

    const deviceInfo = collectPermittedDeviceInfo(locationStatus);
    const referrer = getSafeReferrer();
    await sendAnalyticsEvent({
      visitorId: id,
      eventType: 'visit',
      deviceInfo,
      metadata: referrer ? { referrer } : {},
    });
  }, [locationStatus]);

  const declineConsent = useCallback(async () => {
    hasLoggedVisit.current = false;
    persistConsent('declined', '');
  }, []);

  const withdrawConsent = useCallback(
    async ({ deleteData = false } = {}) => {
      const currentId = visitorId;
      hasLoggedVisit.current = false;
      persistConsent('withdrawn', '');

      if (!currentId) return true;
      if (deleteData) {
        return deleteAnalyticsProfile(currentId);
      }
      return sendConsentDecision({
        visitorId: currentId,
        consentStatus: 'withdrawn',
        policyVersion: POLICY_VERSION,
      });
    },
    [visitorId]
  );

  const trackEvent = useCallback(
    (eventType, metadata = {}, overrideLocationStatus) => {
      if (consentStatus !== 'granted' || !visitorId) return;
      const deviceInfo = collectPermittedDeviceInfo(
        overrideLocationStatus || locationStatus
      );
      sendAnalyticsEvent({
        visitorId,
        eventType,
        deviceInfo,
        metadata,
      });
    },
    [consentStatus, visitorId, locationStatus]
  );

  const trackCitySearch = useCallback(
    (city, country = '') => {
      if (consentStatus !== 'granted' || !visitorId || !city) return;
      sendWeatherSearchEvent({ visitorId, city, country });
      trackEvent('city_search', { city, country });
    },
    [consentStatus, visitorId, trackEvent]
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
