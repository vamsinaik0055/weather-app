const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

async function safePost(path, payload) {
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return response.ok;
  } catch {
    // Analytics must never interrupt or crash the public weather experience
    return false;
  }
}

export async function sendConsentDecision({ visitorId, consentStatus, policyVersion = '1.0' }) {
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

export async function sendAnalyticsEvent({ visitorId, eventType, deviceInfo, metadata }) {
  return safePost('/analytics/events', {
    visitorId,
    eventType,
    deviceInfo,
    metadata,
  });
}

export async function sendWeatherSearchEvent({ visitorId, city, country }) {
  return safePost('/weather-searches', {
    visitorId,
    city,
    country,
  });
}
