export const DEFAULT_PUBLIC_SITE_URL = 'https://weather-app-three-phi-74.vercel.app';
export const DEFAULT_ADMIN_SITE_URL = 'https://weathernaik.vercel.app';

export const DEFAULT_PUBLIC_HOSTS = [
  'skyweather-naik.vercel.app',
  'weather-naik.vercel.app',
  'naik-weather.vercel.app',
];

// Keep the existing live domain working for both public & admin during migration
// until the separate Public (VITE_SITE_MODE=public) and Admin (VITE_SITE_MODE=admin) projects are verified.
export const TRANSITIONAL_COMBINED_HOSTS = ['weather-app-three-phi-74.vercel.app'];

export const DEFAULT_ADMIN_HOSTS = [
  'weathernaik.vercel.app',
  'weeathernaik.vercel.app',
];

function parseHostList(raw, fallback) {
  if (!raw || typeof raw !== 'string') return fallback;
  const parsed = raw
    .split(',')
    .map((h) => h.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0])
    .filter(Boolean);
  return parsed.length > 0 ? parsed : fallback;
}

function readViteEnv() {
  try {
    return import.meta?.env || {};
  } catch {
    return {};
  }
}

export function normalizeHostname(hostname = '') {
  return String(hostname)
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .split(':')[0];
}

export function isLocalDevHost(hostname = '') {
  const clean = normalizeHostname(hostname);
  return clean === 'localhost' || clean === '127.0.0.1' || clean === '::1' || clean === '[::1]';
}

/**
 * Resolves active application mode ('public' | 'admin' | 'combined').
 * Production hostnames strictly enforce 'public' or 'admin'; query params cannot override mode.
 */
export function resolveSiteMode({
  envMode = '',
  hostname = '',
  publicHosts = DEFAULT_PUBLIC_HOSTS,
  adminHosts = DEFAULT_ADMIN_HOSTS,
} = {}) {
  const normalizedMode = String(envMode || '').trim().toLowerCase();
  if (normalizedMode === 'public' || normalizedMode === 'admin') {
    return normalizedMode;
  }

  const host = normalizeHostname(hostname);
  if (host) {
    if (adminHosts.includes(host) || host.startsWith('admin.')) {
      return 'admin';
    }
    if (publicHosts.includes(host)) {
      return 'public';
    }
    if (isLocalDevHost(host) || TRANSITIONAL_COMBINED_HOSTS.includes(host)) {
      return 'combined';
    }
  }

  // Fail closed for unrecognized non-local hosts: expose public weather only.
  return 'public';
}

export function getSiteMode() {
  const env = readViteEnv();
  const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
  return resolveSiteMode({
    envMode: env.VITE_SITE_MODE,
    hostname,
    publicHosts: parseHostList(env.VITE_PUBLIC_HOSTS, DEFAULT_PUBLIC_HOSTS),
    adminHosts: parseHostList(env.VITE_ADMIN_HOSTS, DEFAULT_ADMIN_HOSTS),
  });
}

export function getPublicSiteUrl() {
  const env = readViteEnv();
  const configured = String(env.VITE_PUBLIC_SITE_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;

  const mode = getSiteMode();
  if (mode !== 'admin' && typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return DEFAULT_PUBLIC_SITE_URL;
}

/**
 * Pure route selector enforcing strict domain separation.
 */
export function getRoutesForSiteMode(siteMode) {
  if (siteMode === 'public') {
    return {
      allowPublicHome: true,
      allowAdminRoutes: false,
      rootBehavior: 'public_weather',
    };
  }
  if (siteMode === 'admin') {
    return {
      allowPublicHome: false,
      allowAdminRoutes: true,
      rootBehavior: 'admin_login',
    };
  }
  return {
    allowPublicHome: true,
    allowAdminRoutes: true,
    rootBehavior: 'public_weather',
  };
}

/**
 * Pure helper computing SEO metadata based on site mode and route.
 */
export function buildDocumentMeta({
  title,
  description,
  canonicalPath = '',
  noIndex = false,
  siteMode = 'public',
  publicOrigin = '',
}) {
  const isAdminSite = siteMode === 'admin';
  const effectiveNoIndex = Boolean(noIndex || isAdminSite);
  const robots = effectiveNoIndex ? 'noindex, nofollow, noarchive' : 'index, follow';

  let canonical = '';
  if (!effectiveNoIndex && canonicalPath && publicOrigin) {
    const cleanOrigin = publicOrigin.replace(/\/+$/, '');
    const cleanPath = canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`;
    canonical = `${cleanOrigin}${cleanPath}`;
  }

  return {
    title,
    description,
    robots,
    canonical,
  };
}
