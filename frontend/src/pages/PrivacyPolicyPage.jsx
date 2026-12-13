import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Shield, Trash2 } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import { useAnalyticsConsent } from '../hooks/useAnalyticsConsent';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { queryGeolocationPermission, requestBrowserCoordinates } from '../services/locationService';
import { reverseGeocodeCoords } from '../services/weatherApi';
import { getPublicSiteUrl, getSiteMode } from '../utils/siteMode';

/**
 * Dedicated Privacy Policy & Visitor Privacy Preferences page (/privacy).
 * Keeps the public website free from analytics popups or promotional activation banners,
 * while providing transparent privacy disclosures and valid consent/withdrawal controls.
 */
export default function PrivacyPolicyPage() {
  useTheme();
  useDocumentMeta({
    title: 'Privacy Policy — Weather',
    description:
      'Transparent privacy policy explaining browser location permission, privacy-friendly analytics, battery status handling, and data deletion.',
    canonicalPath: '/privacy',
  });
  const siteMode = getSiteMode();
  const publicSiteUrl = getPublicSiteUrl();
  const {
    consentStatus,
    analyticsPolicy,
    visitorId,
    grantConsent,
    declineConsent,
    withdrawConsent,
  } = useAnalyticsConsent();
  const [preferenceNote, setPreferenceNote] = useState('');
  const [isUpdatingPref, setIsUpdatingPref] = useState(false);

  const handleDetailedPreferenceToggle = async (event) => {
    const wantsDetailed = event.target.checked;
    setIsUpdatingPref(true);
    setPreferenceNote('');

    try {
      if (!wantsDetailed) {
        await withdrawConsent({ deleteData: false });
        setPreferenceNote('Privacy preference saved: detailed collection stopped.');
        return;
      }

      const permission = await queryGeolocationPermission();
      const geoStatus =
        permission === 'granted' || permission === 'denied' || permission === 'prompt'
          ? permission
          : undefined;

      // Save consent, device profile, and battery immediately without blocking on slow GPS locks
      await grantConsent({ locationStatus: geoStatus });
      setPreferenceNote('Privacy preference saved.');

      if (permission === 'granted') {
        try {
          const coords = await requestBrowserCoordinates();
          const readingAt = coords.timestamp || new Date().toISOString();
          const place = await reverseGeocodeCoords(coords.latitude, coords.longitude);
          await grantConsent({
            locationStatus: 'granted',
            locationDetails: {
              latitude: coords.latitude,
              longitude: coords.longitude,
              accuracyMeters: coords.accuracyMeters ?? null,
              address: place.address || '',
              city: place.name || '',
              state: place.admin1 || '',
              country: place.country || '',
              updatedAt: readingAt,
            },
          });
        } catch {
          // GPS timeout or temporary unavailability still leaves device & battery telemetry active
        }
      }
    } finally {
      setIsUpdatingPref(false);
    }
  };

  const handleOptOut = async () => {
    setIsUpdatingPref(true);
    try {
      await declineConsent();
      setPreferenceNote('Privacy preference saved: analytics disabled.');
    } finally {
      setIsUpdatingPref(false);
    }
  };

  const handleDeleteData = async () => {
    setIsUpdatingPref(true);
    try {
      await withdrawConsent({ deleteData: true });
      setPreferenceNote('Stored analytics records associated with your browser ID were deleted.');
    } finally {
      setIsUpdatingPref(false);
    }
  };

  return (
    <div className="app-shell">
      <div className="sky-backdrop" aria-hidden="true">
        <div className="sky-orb sky-orb--sun" />
        <div className="sky-orb sky-orb--cloud" />
      </div>

      <main className="main-content" style={{ paddingTop: '28px' }}>
        <div className="container">
          <div style={{ marginBottom: '18px' }}>
            {siteMode === 'admin' ? (
              <a
                href={publicSiteUrl}
                className="btn-pill"
                style={{ textDecoration: 'none' }}
                rel="noopener noreferrer"
              >
                <ArrowLeft size={16} aria-hidden="true" />
                <span>Open Public Weather</span>
              </a>
            ) : (
              <Link to="/" className="btn-pill" style={{ textDecoration: 'none' }}>
                <ArrowLeft size={16} aria-hidden="true" />
                <span>Back to Weather</span>
              </Link>
            )}
          </div>

          <article className="glass-card privacy-card">
            <div className="privacy-card__header">
              <Shield size={30} color="#84EBFF" aria-hidden="true" />
              <div>
                <h1 className="privacy-card__title">Privacy Policy</h1>
                <p className="hero-card__date">Policy Version 1.0 • Simple &amp; Transparent</p>
              </div>
            </div>

            <section className="privacy-section">
              <h2>1. How Location Permission Works</h2>
              <p>
                Weather uses your browser&rsquo;s geolocation permission solely to show local
                forecasts for your area. If you decline, you can always search for any city
                manually. Weather never bypasses browser permissions. Precise location details
                (coordinates and reverse-geocoded city, state, country, and area address) are saved
                in our private owner-only database only when both browser location permission and
                your detailed diagnostic privacy preference below are granted.
              </p>
            </section>

            <section className="privacy-section">
              <h2>2. Privacy-Friendly Analytics &amp; Diagnostic Data</h2>
              <p>
                Weather always loads cleanly without analytics popups or tracking banners. Where
                legally permitted (and unless Do Not Track, Global Privacy Control, or an opt-out
                preference is active), we record minimal anonymous metrics (device category, browser
                family, searched city names, and an approximate IP-based city/state/country estimate
                stored separately from GPS) without GPS coordinates, battery level, screen size, or
                OS details.
              </p>
              <p style={{ marginTop: '10px' }}>
                Only when you opt in below do we collect detailed diagnostics and refresh them while
                the Weather tab remains active (approximately every 30 seconds or on battery/GPS
                changes):
              </p>
              <ul>
                <li>A random browser-generated Visitor ID</li>
                <li>Browser version, estimated operating system, screen resolution, and language</li>
                <li>
                  Optional battery percentage, charging state (via Battery Status API listeners
                  when supported), and reading timestamp (otherwise recorded as &ldquo;Not supported
                  by browser&rdquo; or &ldquo;Unavailable&rdquo;)
                </li>
                <li>
                  Permitted GPS coordinates, accuracy in meters, update timestamp, and
                  reverse-geocoded city/state/country via <code>watchPosition()</code> only when
                  browser location permission is also granted
                </li>
              </ul>
              <p>
                Continuous tracking stops immediately if you revoke location permission, withdraw
                consent, close the tab, or opt out. We <strong>never</strong> collect passwords,
                contacts, files, messages, or exact hardware phone models, and all weather features
                work normally with analytics disabled.
              </p>
            </section>

            <section className="privacy-section">
              <h2>3. Camera Request System (Optional &amp; Local Only)</h2>
              <p>
                An authenticated administrator may occasionally send a transparent camera access
                request to an active session (for example, visual sky or local condition checks).
                When a request arrives, Weather displays a clear prompt explaining why camera
                access is requested with explicit <strong>Accept</strong> and{' '}
                <strong>Decline</strong> buttons. The camera never turns on secretly, never runs
                in the background, and only activates after you click Accept <strong>and</strong>{' '}
                approve your browser&rsquo;s camera permission prompt.
              </p>
              <p style={{ marginTop: '10px' }}>
                While active, a visible <strong>Camera Active</strong> indicator and an immediate{' '}
                <strong>Stop Camera</strong> button are displayed. Weather <strong>never</strong>{' '}
                captures screenshots, records video, or uploads camera images. All camera tracks
                stop automatically when you click Stop Camera, switch away from the page, or when
                the session ends or expires.
              </p>
            </section>

            <section className="privacy-section">
              <h2>4. Third-Party Weather Services</h2>
              <p>
                City search and weather forecasts use the Open-Meteo API. When browser location is
                used for weather, your coordinates are sent directly from your browser to
                BigDataCloud (reverse geocoding to identify your city) and Open-Meteo (forecast
                data).
              </p>
            </section>

            <section className="privacy-section">
              <h2>5. Data Retention &amp; Privacy Preferences</h2>
              <p>
                Analytics and camera request records are retained for up to 90 days before
                automatic cleanup. You can allow detailed analytics, opt out, withdraw consent, or
                delete stored records at any time below.
              </p>

              <div className="privacy-controls">
                <p className="privacy-controls__status">
                  Current Preference:{' '}
                  <strong>{analyticsPolicy.toUpperCase()}</strong> ({consentStatus.toUpperCase()})
                  {visitorId ? ` • ID: ${visitorId.slice(0, 8)}...` : ''}
                </p>

                <label className="privacy-toggle-row">
                  <input
                    type="checkbox"
                    checked={consentStatus === 'granted'}
                    disabled={isUpdatingPref}
                    onChange={handleDetailedPreferenceToggle}
                  />
                  <span>
                    Allow Detailed Analytics (collect browser/device details, supported battery
                    status, and permitted location details)
                  </span>
                </label>

                <div className="privacy-controls__buttons">
                  {consentStatus !== 'granted' ? (
                    <button
                      type="button"
                      className="btn-pill btn-pill--primary"
                      disabled={isUpdatingPref}
                      onClick={() => handleDetailedPreferenceToggle({ target: { checked: true } })}
                    >
                      Allow Detailed Analytics
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn-pill"
                      disabled={isUpdatingPref}
                      onClick={() => handleDetailedPreferenceToggle({ target: { checked: false } })}
                    >
                      Withdraw Detailed Consent
                    </button>
                  )}

                  {analyticsPolicy !== 'disabled' && (
                    <button
                      type="button"
                      className="btn-pill"
                      disabled={isUpdatingPref}
                      onClick={handleOptOut}
                    >
                      Decline All Analytics
                    </button>
                  )}

                  <button
                    type="button"
                    className="btn-pill"
                    disabled={isUpdatingPref}
                    onClick={handleDeleteData}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                    <span>Delete Stored Data</span>
                  </button>
                </div>

                {preferenceNote && (
                  <p className="hero-card__summary" role="status" style={{ marginTop: '10px', marginBottom: 0 }}>
                    {preferenceNote}
                  </p>
                )}
              </div>
            </section>
          </article>
        </div>
      </main>
    </div>
  );
}
