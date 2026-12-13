export const DEFAULT_PUBLIC_SITE_URL = 'https://skyweather-naik.vercel.app';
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

// Direct static property accesses allow Vite to inline VITE_* values at build time,
// while the guard keeps Node unit tests working when import.meta.env is undefined.
const HAS_VITE_ENV = typeof import.meta !== 'undefined' && Boolean(import.meta.env);
const BUILD_SITE_MODE = HAS_VITE_ENV ? import.meta.env.VITE_SITE_MODE : '';
const BUILD_PUBLIC_SITE_URL = HAS_VITE_ENV ? import.meta.env.VITE_PUBLIC_SITE_URL : '';
const BUILD_PUBLIC_HOSTS = HAS_VITE_ENV ? import.meta.env.VITE_PUBLIC_HOSTS : '';
const BUILD_ADMIN_HOSTS = HAS_VITE_ENV ? import.meta.env.VITE_ADMIN_HOSTS : '';
const BUILD_REQUIRE_EXPLICIT_CONSENT = HAS_VITE_ENV
  ? import.meta.env.VITE_REQUIRE_EXPLICIT_ANALYTICS_CONSENT
  : '';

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
  const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
  return resolveSiteMode({
    envMode: BUILD_SITE_MODE,
    hostname,
    publicHosts: parseHostList(BUILD_PUBLIC_HOSTS, DEFAULT_PUBLIC_HOSTS),
    adminHosts: parseHostList(BUILD_ADMIN_HOSTS, DEFAULT_ADMIN_HOSTS),
  });
}

export function getPublicSiteUrl() {
  const configured = String(BUILD_PUBLIC_SITE_URL || '').trim().replace(/\/+$/, '');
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

export function isExplicitAnalyticsConsentRequired() {
  return String(BUILD_REQUIRE_EXPLICIT_CONSENT || '').trim().toLowerCase() === 'true';
}

/**
 * Resolves effective analytics tier ('consented' | 'anonymous' | 'disabled'):
 * - 'consented': visitor explicitly opted in via Privacy Policy
 * - 'disabled': visitor opted out/withdrew, browser sent DNT/GPC, or strict prior-consent is required
 * - 'anonymous': default privacy-friendly anonymous telemetry where legally permitted
 */
export function resolveAnalyticsPolicy({
  consentStatus = 'unset',
  isDntEnabled = false,
  isGpcEnabled = false,
  requireExplicitConsent = false,
} = {}) {
  if (consentStatus === 'granted') {
    return 'consented';
  }
  if (
    consentStatus === 'declined' ||
    consentStatus === 'withdrawn' ||
    isDntEnabled ||
    isGpcEnabled ||
    requireExplicitConsent
  ) {
    return 'disabled';
  }
  return 'anonymous';
}
