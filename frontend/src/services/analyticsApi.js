const API_BASE = import.meta.env?.VITE_API_BASE_URL || 'http://localhost:5000/api';
const RETRY_DELAYS_MS = [1500, 3500];

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableStatus(status) {
  return status === 502 || status === 503 || status === 504;
}

/**
 * Sends a POST request with retry support for sleeping/cold-starting backend instances.
 * Never throws so analytics never disrupts the public weather UI.
 */
async function safePost(path, payload) {
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
    try {
      const response = await fetch(`${API_BASE}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      let data = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }

      if (response.ok) {
        return { ok: true, status: response.status, data };
      }

      if (isRetryableStatus(response.status) && attempt < RETRY_DELAYS_MS.length) {
        await wait(RETRY_DELAYS_MS[attempt]);
        continue;
      }

      return { ok: false, status: response.status, data };
    } catch {
      if (attempt < RETRY_DELAYS_MS.length) {
        await wait(RETRY_DELAYS_MS[attempt]);
        continue;
      }
      return { ok: false, status: 0, data: null };
    }
  }
  return { ok: false, status: 0, data: null };
}

export function sendConsentDecision({ visitorId, consentStatus, policyVersion = '1.0' }) {
  return safePost('/consent', { visitorId, consentStatus, policyVersion });
}

export async function deleteAnalyticsProfile(visitorId) {
  try {
    const response = await fetch(`${API_BASE}/consent/${encodeURIComponent(visitorId)}`, {
      method: 'DELETE',
    });
    return response.ok;
  } catch {
    return false;
  }
}

export function sendAnalyticsEvent({
  visitorId,
  eventType,
  analyticsScope = 'anonymous',
  deviceInfo,
  metadata,
}) {
  return safePost('/analytics/events', {
    visitorId,
    eventType,
    analyticsScope,
    deviceInfo,
    metadata,
  });
}

export function sendTelemetryUpdate({
  visitorId,
  analyticsScope = 'consented',
  deviceInfo,
}) {
  return safePost('/analytics/telemetry', {
    visitorId,
    analyticsScope,
    deviceInfo,
  });
}

export function sendWeatherSearchEvent({
  visitorId,
  city,
  country,
  analyticsScope = 'anonymous',
}) {
  return safePost('/weather-searches', {
    visitorId,
    city,
    country,
    analyticsScope,
  });
}
