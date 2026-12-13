const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

async function parseJsonSafe(response) {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

export async function loginAdmin({ identifier, password }) {
  let response;
  try {
    response = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ identifier, password }),
    });
  } catch {
    throw new Error('Unable to reach the authentication server. Please verify the backend is running.');
  }

  const data = await parseJsonSafe(response);
  if (!response.ok) {
    throw new Error(data.message || 'Login failed. Please check your credentials.');
  }
  return data.admin;
}

export async function logoutAdmin() {
  try {
    await fetch(`${API_BASE}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    });
  } catch {
    // Allow client-side redirect even if backend is temporarily unreachable
  }
}

export async function fetchCurrentAdmin() {
  let response;
  try {
    response = await fetch(`${API_BASE}/auth/me`, {
      method: 'GET',
      credentials: 'include',
    });
  } catch {
    const err = new Error('Unable to verify admin session.');
    err.status = 0;
    throw err;
  }

  const data = await parseJsonSafe(response);
  if (!response.ok) {
    const err = new Error(data.message || 'Authentication required.');
    err.status = response.status;
    err.code = data.code || '';
    throw err;
  }
  return data.admin;
}
