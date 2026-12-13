const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

async function parseJsonSafe(response) {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

async function requestAdminJson(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      credentials: 'include',
      ...options,
    });
  } catch {
    throw new Error('Unable to reach the backend analytics service.');
  }

  const data = await parseJsonSafe(response);
  if (!response.ok) {
    const err = new Error(data.message || 'Request failed.');
    err.status = response.status;
    throw err;
  }
  return data;
}

export function fetchDashboardStats({ range = '30d', startDate = '', endDate = '' } = {}) {
  const params = new URLSearchParams({ range });
  if (startDate) params.set('startDate', startDate);
  if (endDate) params.set('endDate', endDate);
  return requestAdminJson(`/admin/stats?${params.toString()}`);
}

export function fetchVisitors(filters = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null && value !== '' && value !== 'All') {
      params.set(key, String(value));
    }
  }
  return requestAdminJson(`/visitors?${params.toString()}`);
}

export function fetchVisitorDetails(visitorId) {
  return requestAdminJson(`/visitors/${encodeURIComponent(visitorId)}`);
}

export function deleteVisitorRecord(visitorId) {
  return requestAdminJson(`/visitors/${encodeURIComponent(visitorId)}`, {
    method: 'DELETE',
  });
}

export function triggerRetentionCleanup(retentionDays) {
  return requestAdminJson('/admin/retention/cleanup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(retentionDays ? { retentionDays } : {}),
  });
}

export async function downloadVisitorsCsv(filters = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null && value !== '' && value !== 'All') {
      params.set(key, String(value));
    }
  }

  let response;
  try {
    response = await fetch(`${API_BASE}/admin/export/csv?${params.toString()}`, {
      method: 'GET',
      credentials: 'include',
    });
  } catch {
    throw new Error('Unable to download CSV export.');
  }

  if (!response.ok) {
    const data = await parseJsonSafe(response);
    const err = new Error(data.message || 'Failed to export CSV.');
    err.status = response.status;
    throw err;
  }

  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `weather-visitors-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.URL.revokeObjectURL(url);
}

export function fetchCameraRequests({ status = 'All', visitorId = '', limit = 30 } = {}) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (status && status !== 'All') params.set('status', status);
  if (visitorId) params.set('visitorId', visitorId);
  return requestAdminJson(`/camera-requests?${params.toString()}`);
}

export function createCameraRequest({ visitorId, reason, expiresInMinutes = 5 }) {
  return requestAdminJson('/camera-requests', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ visitorId, reason, expiresInMinutes }),
  });
}

export function stopCameraRequest(requestId) {
  return requestAdminJson(`/camera-requests/${encodeURIComponent(requestId)}/stop`, {
    method: 'POST',
  });
}
