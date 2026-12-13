const API_BASE = import.meta.env?.VITE_API_BASE_URL || 'http://localhost:5000/api';

/**
 * Fetches current pending or accepted camera request strictly for this visitorId.
 * Never throws so public weather remains unaffected if offline.
 */
export async function fetchVisitorCameraRequest(visitorId) {
  if (!visitorId) return null;
  try {
    const response = await fetch(
      `${API_BASE}/camera-requests/visitor/${encodeURIComponent(visitorId)}`,
      { method: 'GET' }
    );
    if (!response.ok) return null;
    const data = await response.json();
    return data.activeRequest || null;
  } catch {
    return null;
  }
}

/**
 * Sends visitor camera decision (accept, decline, stop, permission_denied, unsupported).
 */
export async function respondToCameraRequest(requestId, { visitorId, action }) {
  try {
    const response = await fetch(
      `${API_BASE}/camera-requests/${encodeURIComponent(requestId)}/respond`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visitorId, action }),
      }
    );
    const data = await response.json().catch(() => ({}));
    return { ok: response.ok, status: response.status, data };
  } catch {
    return { ok: false, status: 0, data: {} };
  }
}
