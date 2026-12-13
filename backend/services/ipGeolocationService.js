const IP_CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_CACHE_SIZE = 500;
const LOOKUP_TIMEOUT_MS = 3500;

const ipGeoCache = new Map();

/**
 * Extracts the best client IP string from Express request headers without storing or logging it.
 */
export function extractClientIp(req) {
  const cfIp = req?.headers?.['cf-connecting-ip'];
  const forwarded = req?.headers?.['x-forwarded-for'];
  const raw =
    (typeof cfIp === 'string' && cfIp.trim()) ||
    (typeof forwarded === 'string' && forwarded.split(',')[0].trim()) ||
    req?.ip ||
    req?.socket?.remoteAddress ||
    '';

  return String(raw).trim().replace(/^::ffff:/i, '');
}

/**
 * Detects loopback, link-local, or RFC1918 private IPs that cannot be geolocated.
 */
export function isPrivateOrLocalIp(ip) {
  if (!ip) return true;
  const clean = ip.toLowerCase();
  if (clean === '::1' || clean === 'localhost' || clean.startsWith('127.')) return true;
  if (clean.startsWith('10.') || clean.startsWith('192.168.') || clean.startsWith('169.254.')) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(clean)) return true;
  if (clean.startsWith('fe80:') || clean.startsWith('fc') || clean.startsWith('fd')) return true;
  return false;
}

function setCachedIpGeo(ip, value) {
  if (ipGeoCache.size >= MAX_CACHE_SIZE) {
    const oldestKey = ipGeoCache.keys().next().value;
    if (oldestKey) ipGeoCache.delete(oldestKey);
  }
  ipGeoCache.set(ip, { expiresAt: Date.now() + IP_CACHE_TTL_MS, value });
}

async function fetchWithTimeout(url, fetchImpl = fetch) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LOOKUP_TIMEOUT_MS);
  try {
    return await fetchImpl(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function lookupWithIpWhoIs(ip, fetchImpl) {
  const res = await fetchWithTimeout(`https://ipwho.is/${encodeURIComponent(ip)}`, fetchImpl);
  if (!res.ok) return null;
  const data = await res.json();
  if (!data || data.success === false) return null;
  const city = String(data.city || '').trim().slice(0, 100);
  const state = String(data.region || '').trim().slice(0, 100);
  const country = String(data.country || '').trim().slice(0, 100);
  if (!city && !state && !country) return null;
  return {
    status: 'resolved',
    city,
    state,
    country,
    source: 'ipwho.is',
  };
}

async function lookupWithIpApiCo(ip, fetchImpl) {
  const res = await fetchWithTimeout(`https://ipapi.co/${encodeURIComponent(ip)}/json/`, fetchImpl);
  if (!res.ok) return null;
  const data = await res.json();
  if (!data || data.error) return null;
  const city = String(data.city || '').trim().slice(0, 100);
  const state = String(data.region || '').trim().slice(0, 100);
  const country = String(data.country_name || data.country || '').trim().slice(0, 100);
  if (!city && !state && !country) return null;
  return {
    status: 'resolved',
    city,
    state,
    country,
    source: 'ipapi.co',
  };
}

/**
 * Estimates coarse city/state/country from the visitor's request IP using HTTPS providers.
 * Caches by IP in memory for 15 minutes and never persists the raw IP address.
 */
export async function resolveIpLocation(req, { fetchImpl = fetch, useCache = true } = {}) {
  const now = new Date();
  const ip = extractClientIp(req);

  if (isPrivateOrLocalIp(ip)) {
    return {
      status: 'unavailable',
      city: '',
      state: '',
      country: '',
      source: 'Unavailable (Local/Private IP)',
      updatedAt: now,
    };
  }

  if (useCache) {
    const cached = ipGeoCache.get(ip);
    if (cached && cached.expiresAt > Date.now()) {
      return {
        ...cached.value,
        updatedAt: now,
      };
    }
  }

  try {
    const primary = await lookupWithIpWhoIs(ip, fetchImpl).catch(() => null);
    if (primary) {
      if (useCache) setCachedIpGeo(ip, primary);
      return { ...primary, updatedAt: now };
    }

    const secondary = await lookupWithIpApiCo(ip, fetchImpl).catch(() => null);
    if (secondary) {
      if (useCache) setCachedIpGeo(ip, secondary);
      return { ...secondary, updatedAt: now };
    }
  } catch {
    // Fall through gracefully to unavailable state
  }

  return {
    status: 'unavailable',
    city: '',
    state: '',
    country: '',
    source: 'Provider unavailable',
    updatedAt: now,
  };
}

export function clearIpGeoCache() {
  ipGeoCache.clear();
}
