import React from 'react';
import {
  AlertTriangle,
  CloudSun,
  Compass,
  MapPin,
  RefreshCw,
  Search,
  Settings,
} from 'lucide-react';
import { LOCATION_MESSAGES } from '../services/locationService';

const QUICK_SEARCH_CITIES = ['London', 'New York', 'Tokyo', 'Hyderabad', 'Sydney'];

/**
 * Location permission screen & error states for Phase 3.
 * Handles: prompt, denied, unavailable, timeout, and unsupported states.
 */
export default function LocationScreen({
  status,
  errorMessage,
  onEnableLocation,
  onQuickCitySearch,
}) {
  const isDenied = status === 'denied';
  const isUnavailable = status === 'unavailable';
  const isTimeout = status === 'timeout';
  const isUnsupported = status === 'unsupported';

  let heading = LOCATION_MESSAGES.promptTitle;
  let body = LOCATION_MESSAGES.promptBody;
  let Icon = CloudSun;
  let iconColor = '#FFD452';

  if (isDenied) {
    heading = LOCATION_MESSAGES.denied;
    body =
      'To view automatic local weather, allow location access for this site in your browser settings, or search for any city manually above.';
    Icon = AlertTriangle;
    iconColor = '#FCD34D';
  } else if (isUnavailable) {
    heading = 'Location Services Unavailable';
    body = LOCATION_MESSAGES.unavailable;
    Icon = Compass;
    iconColor = '#7DD3FC';
  } else if (isTimeout) {
    heading = 'Location Request Timed Out';
    body = errorMessage || LOCATION_MESSAGES.timeout;
    Icon = RefreshCw;
    iconColor = '#7DD3FC';
  } else if (isUnsupported) {
    heading = 'Automatic Location Not Supported';
    body = LOCATION_MESSAGES.unsupported;
    Icon = Search;
    iconColor = '#7DD3FC';
  }

  return (
    <section className="glass-card welcome-card" aria-label="Location setup">
      <Icon size={54} color={iconColor} aria-hidden="true" />
      <h1 className="welcome-card__title">{heading}</h1>
      <p className="welcome-card__text">{body}</p>

      {isDenied && (
        <div className="location-help-box" role="note">
          <div className="location-help-box__title">
            <Settings size={16} aria-hidden="true" />
            <span>How to enable location permission in browser settings:</span>
          </div>
          <ul className="location-help-box__list">
            <li>
              <strong>Chrome / Edge (Desktop &amp; Android):</strong> Click the lock or site-settings icon left of the address bar → set <em>Location</em> to <em>Allow</em> → click <em>Retry Location</em>.
            </li>
            <li>
              <strong>Safari (iPhone / Mac):</strong> Open <em>Settings → Safari → Location</em> (or Website Settings) and select <em>Allow</em>.
            </li>
            <li>
              <strong>Firefox:</strong> Click the permissions icon next to the URL, clear the blocked location permission, and retry.
            </li>
          </ul>
        </div>
      )}

      <div className="welcome-card__actions">
        {!isUnsupported && (
          <button
            type="button"
            className="btn-pill btn-pill--primary"
            onClick={onEnableLocation}
          >
            {isDenied || isUnavailable || isTimeout ? (
              <RefreshCw size={16} aria-hidden="true" />
            ) : (
              <MapPin size={16} aria-hidden="true" />
            )}
            <span>
              {isDenied || isTimeout
                ? 'Retry Location'
                : isUnavailable
                  ? 'Retry'
                  : 'Enable My Location'}
            </span>
          </button>
        )}
      </div>

      <div className="results-bar__list" style={{ justifyContent: 'center', marginTop: '8px' }}>
        <span className="results-bar__label">
          <Search size={14} aria-hidden="true" />
          Manual city search:
        </span>
        {QUICK_SEARCH_CITIES.map((cityName) => (
          <button
            key={cityName}
            type="button"
            className="chip-btn"
            onClick={() => onQuickCitySearch(cityName)}
          >
            {cityName}
          </button>
        ))}
      </div>
    </section>
  );
}
