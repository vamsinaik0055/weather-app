import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Shield, Trash2 } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import { useAnalyticsConsent } from '../hooks/useAnalyticsConsent';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { queryGeolocationPermission, requestBrowserCoordinates } from '../services/locationService';
import { reverseGeocodeCoords } from '../services/weatherApi';
import { getPublicSiteUrl, getSiteMode } from '../utils/siteMode';

/**
 * Dedicated Privacy Policy & Visitor Privacy Controls page (/privacy).
 */
export default function PrivacyPolicyPage() {
  useTheme();
  useDocumentMeta({
    title: 'Privacy Policy — Weather',
    description:
      'Transparent privacy policy explaining browser location permission, optional analytics consent, battery status handling, and data deletion.',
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
  const [actionMessage, setActionMessage] = useState('');

  const handleGrant = async () => {
    let geoStatus;
    let geoDetails;

    try {
      const permission = await queryGeolocationPermission();
      if (permission === 'granted') {
        geoStatus = 'granted';
        const coords = await requestBrowserCoordinates();
        const place = await reverseGeocodeCoords(coords.latitude, coords.longitude);
        geoDetails = {
          latitude: coords.latitude,
          longitude: coords.longitude,
          address: place.address || '',
          city: place.name || '',
          state: place.admin1 || '',
          country: place.country || '',
        };
      } else if (permission === 'denied' || permission === 'prompt') {
        geoStatus = permission;
      }
    } catch {
      // Proceed with detailed device & battery collection even if location lookup fails
    }

    await grantConsent({ locationStatus: geoStatus, locationDetails: geoDetails });
    setActionMessage('Detailed optional analytics consent has been enabled.');
  };

  const handleOptOut = async () => {
    await declineConsent();
    setActionMessage('Analytics have been disabled. Weather continues to work normally.');
  };

  const handleWithdraw = async () => {
    await withdrawConsent({ deleteData: false });
    setActionMessage('Your consent has been withdrawn. No further analytics will be sent.');
  };

  const handleDeleteData = async () => {
    await withdrawConsent({ deleteData: true });
    setActionMessage(
      'Your analytics consent was withdrawn and any stored analytics records for your Visitor ID were requested for deletion.'
    );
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
                When you click <strong>Enable My Location</strong>, your browser asks for your
                permission to share your coordinates solely to look up your local weather forecast.
                If you decline, you can always search for any city manually. Weather never bypasses
                browser permissions. Only if you grant <strong>both</strong> browser location
                permission and optional analytics consent do we save your permitted location
                (coordinates and reverse-geocoded city, state, country, and area address) in our
                private owner-only database—never exposed publicly.
              </p>
            </section>

            <section className="privacy-section">
              <h2>2. Privacy-Friendly Analytics &amp; Optional Details</h2>
              <p>
                Weather loads immediately without any blocking analytics popup. Where legally
                permitted (and unless you enable Do Not Track, Global Privacy Control, or opt out
                below), we use minimal anonymous usage metrics (device category, browser family,
                and searched city names) to keep Weather fast and reliable—<strong>without</strong>{' '}
                collecting GPS coordinates, battery level, screen size, or OS details.
              </p>
              <p style={{ marginTop: '10px' }}>
                Only when you explicitly grant detailed consent below do we also record:
              </p>
              <ul>
                <li>A random Visitor ID generated in your browser</li>
                <li>Estimated operating system, screen resolution, language, and referring site</li>
                <li>
                  Optional battery percentage and charging state (with timestamp) only if your
                  browser supports the Battery Status API (otherwise recorded as &ldquo;Not
                  supported&rdquo; or &ldquo;Unavailable&rdquo;)
                </li>
                <li>
                  Permitted location details only when you explicitly grant browser location
                  permission
                </li>
              </ul>
              <p>
                We <strong>never</strong> collect passwords, contacts, files, messages, or exact
                hardware phone models, and all weather features work normally even with analytics
                completely disabled.
              </p>
            </section>

            <section className="privacy-section">
              <h2>3. Third-Party Weather Services</h2>
              <p>
                City search and weather forecasts use the Open-Meteo API. When you use browser
                location for weather, your coordinates are sent directly from your browser to
                BigDataCloud (reverse geocoding to identify your city) and Open-Meteo (forecast
                data).
              </p>
            </section>

            <section className="privacy-section">
              <h2>4. Data Retention &amp; Your Controls</h2>
              <p>
                Consented visitor analytics are retained for up to 90 days before automatic cleanup.
                You can withdraw consent or delete your analytics records at any time below.
              </p>

              <div className="privacy-controls">
                <p className="privacy-controls__status">
                  Active Analytics Mode:{' '}
                  <strong>{analyticsPolicy.toUpperCase()}</strong> (Consent Status:{' '}
                  <strong>{consentStatus.toUpperCase()}</strong>)
                  {visitorId ? ` (Visitor ID: ${visitorId.slice(0, 8)}...)` : ''}
                </p>

                <div className="privacy-controls__buttons">
                  {consentStatus !== 'granted' ? (
                    <>
                      <button type="button" className="btn-pill btn-pill--primary" onClick={handleGrant}>
                        <CheckCircle2 size={16} aria-hidden="true" />
                        <span>Enable Detailed Analytics</span>
                      </button>
                      {analyticsPolicy !== 'disabled' && (
                        <button type="button" className="btn-pill" onClick={handleOptOut}>
                          Opt Out of Analytics
                        </button>
                      )}
                    </>
                  ) : (
                    <button type="button" className="btn-pill" onClick={handleWithdraw}>
                      Withdraw Consent
                    </button>
                  )}

                  <button type="button" className="btn-pill" onClick={handleDeleteData}>
                    <Trash2 size={16} aria-hidden="true" />
                    <span>Delete My Analytics Data</span>
                  </button>
                </div>

                {actionMessage && (
                  <div className="inline-feedback" role="status" style={{ marginTop: '12px', marginBottom: 0 }}>
                    <span>{actionMessage}</span>
                  </div>
                )}
              </div>
            </section>
          </article>
        </div>
      </main>
    </div>
  );
}
