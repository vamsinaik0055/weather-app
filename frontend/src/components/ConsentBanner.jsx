import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';

/**
 * Transparent analytics consent banner shown only while consentStatus === 'unset'.
 * Visitors can decline without affecting any weather functionality.
 */
export default function ConsentBanner({ consentStatus, isDntEnabled, onAccept, onDecline }) {
  if (consentStatus !== 'unset') return null;

  return (
    <aside className="consent-banner glass-card" aria-label="Analytics consent notice">
      <div className="consent-banner__body">
        <div className="consent-banner__title-row">
          <ShieldCheck size={18} color="#84EBFF" aria-hidden="true" />
          <strong>Optional Privacy-Respecting Analytics</strong>
        </div>
        <p className="consent-banner__text">
          With your permission, Weather collects a random visitor ID, estimated device category,
          browser, OS, screen size, language, and searched city names to help improve the site.
          Precise GPS coordinates and personal files are never sent to analytics.{' '}
          {isDntEnabled && (
            <span>(Your browser Do Not Track setting is respected unless you opt in.) </span>
          )}
          <Link to="/privacy" className="footer__link">
            Read Privacy Policy
          </Link>
        </p>
      </div>

      <div className="consent-banner__actions">
        <button type="button" className="btn-pill" onClick={onDecline}>
          Decline
        </button>
        <button type="button" className="btn-pill btn-pill--primary" onClick={onAccept}>
          Allow Analytics
        </button>
      </div>
    </aside>
  );
}
