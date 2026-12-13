import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDocumentMeta,
  getRoutesForSiteMode,
  resolveAnalyticsPolicy,
  resolveSiteMode,
} from '../src/utils/siteMode.js';
import { shouldAutoRequestLocation } from '../src/services/locationService.js';

describe('Two-domain site separation, SEO metadata, and auto-location startup', () => {
  it('resolves public, admin, localhost combined, and fail-closed unknown host modes', () => {
    assert.equal(resolveSiteMode({ hostname: 'weather-app-three-phi-74.vercel.app' }), 'combined');
    assert.equal(
      resolveSiteMode({ envMode: 'public', hostname: 'weather-app-three-phi-74.vercel.app' }),
      'public'
    );
    assert.equal(resolveSiteMode({ hostname: 'skyweather-naik.vercel.app' }), 'public');
    assert.equal(resolveSiteMode({ hostname: 'weathernaik.vercel.app' }), 'admin');
    assert.equal(resolveSiteMode({ hostname: 'weeathernaik.vercel.app' }), 'admin');
    assert.equal(resolveSiteMode({ hostname: 'admin.example.com' }), 'admin');
    assert.equal(resolveSiteMode({ hostname: 'localhost' }), 'combined');
    assert.equal(resolveSiteMode({ hostname: '127.0.0.1' }), 'combined');
    assert.equal(resolveSiteMode({ hostname: 'unknown-public-mirror.example.com' }), 'public');

    // Build-time VITE_SITE_MODE overrides hostname routing
    assert.equal(resolveSiteMode({ envMode: 'admin', hostname: 'localhost' }), 'admin');
    assert.equal(resolveSiteMode({ envMode: 'public', hostname: 'weathernaik.vercel.app' }), 'public');
  });

  it('enforces strict route isolation between public and admin site modes', () => {
    assert.deepEqual(getRoutesForSiteMode('public'), {
      allowPublicHome: true,
      allowAdminRoutes: false,
      rootBehavior: 'public_weather',
    });

    assert.deepEqual(getRoutesForSiteMode('admin'), {
      allowPublicHome: false,
      allowAdminRoutes: true,
      rootBehavior: 'admin_login',
    });
  });

  it('builds indexable canonical metadata for public pages and noindex for admin pages', () => {
    const publicHome = buildDocumentMeta({
      title: 'Weather',
      description: 'Live weather',
      canonicalPath: '/',
      siteMode: 'public',
      publicOrigin: 'https://skyweather-naik.vercel.app/',
    });
    assert.equal(publicHome.robots, 'index, follow');
    assert.equal(publicHome.canonical, 'https://skyweather-naik.vercel.app/');

    const adminLogin = buildDocumentMeta({
      title: 'Admin Sign In',
      description: 'Private admin',
      canonicalPath: '/',
      siteMode: 'admin',
      publicOrigin: 'https://skyweather-naik.vercel.app',
    });
    assert.equal(adminLogin.robots, 'noindex, nofollow, noarchive');
    assert.equal(adminLogin.canonical, '');

    const adminFlaggedOnCombined = buildDocumentMeta({
      title: 'Admin Dashboard',
      description: 'Private dashboard',
      noIndex: true,
      siteMode: 'combined',
      publicOrigin: 'http://localhost:5173',
    });
    assert.equal(adminFlaggedOnCombined.robots, 'noindex, nofollow, noarchive');
    assert.equal(adminFlaggedOnCombined.canonical, '');
  });

  it('auto-requests geolocation on startup unless permission is denied or geolocation is unsupported', () => {
    assert.equal(shouldAutoRequestLocation('prompt', true), true);
    assert.equal(shouldAutoRequestLocation('granted', true), true);
    assert.equal(shouldAutoRequestLocation('unsupported', true), true);
    assert.equal(shouldAutoRequestLocation('denied', true), false);
    assert.equal(shouldAutoRequestLocation('prompt', false), false);
  });

  it('respects privacy signals, opt-out, and explicit-consent rules in analytics policy', () => {
    assert.equal(resolveAnalyticsPolicy({ consentStatus: 'unset' }), 'anonymous');
    assert.equal(resolveAnalyticsPolicy({ consentStatus: 'granted' }), 'consented');
    assert.equal(resolveAnalyticsPolicy({ consentStatus: 'declined' }), 'disabled');
    assert.equal(resolveAnalyticsPolicy({ consentStatus: 'withdrawn' }), 'disabled');
    assert.equal(resolveAnalyticsPolicy({ consentStatus: 'unset', isDntEnabled: true }), 'disabled');
    assert.equal(resolveAnalyticsPolicy({ consentStatus: 'unset', isGpcEnabled: true }), 'disabled');
    assert.equal(
      resolveAnalyticsPolicy({ consentStatus: 'unset', requireExplicitConsent: true }),
      'disabled'
    );
    // Explicit consent overrides default requirement when user opts in via Privacy Policy
    assert.equal(
      resolveAnalyticsPolicy({ consentStatus: 'granted', requireExplicitConsent: true }),
      'consented'
    );
  });
});
