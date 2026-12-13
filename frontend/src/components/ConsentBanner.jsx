import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';

/**
 * Transparent detailed analytics opt-in banner shown while consentStatus === 'unset'.
 * Visitors can Allow or Decline without affecting weather functionality.
 */
export default function ConsentBanner({ consentStatus, isDntEnabled, onAccept, onDecline }) {
  if (consentStatus !== 'unset') return null;

  return (
    <aside className="consent-banner glass-card" aria-label="Detailed analytics consent notice">
      <div className="consent-banner__body">
        <div className="consent-banner__title-row">
          <ShieldCheck size={18} color="#84EBFF" aria-hidden="true" />
          <strong>Allow Detailed Analytics</strong>
        </div>
        <p className="consent-banner__text">
          With your permission, Weather collects detailed analytics to improve reliability:{' '}
          <strong>browser and device information</strong> (browser version, estimated OS, screen
          resolution, and language), <strong>supported battery information</strong> (percentage and
          charging state when supported by your browser), and <strong>location information</strong>{' '}
          (coordinates, accuracy, and city/state/country only if you also grant browser location
          permission). Basic anonymous usage metrics work without detailed consent unless you decline.{' '}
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
          Allow Detailed Analytics
        </button>
      </div>
    </aside>
  );
}
