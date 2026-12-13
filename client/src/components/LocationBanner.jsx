import React from 'react';
import { Compass, RefreshCw } from 'lucide-react';

/**
 * Friendly status banner showing current location mode.
 * In Phase 1, it clearly indicates the UI preview state and explains that
 * browser location permission will power live local weather in Phase 2.
 */
export default function LocationBanner({ isPreview, onRetryLocation }) {
  if (!isPreview) return null;

  return (
    <section className="glass-card location-banner" aria-label="Location status">
      <div className="location-banner__info">
        <div className="location-banner__icon" aria-hidden="true">
          <Compass size={20} color="#FFE875" />
        </div>
        <div>
          <p className="location-banner__title">
            Phase 1 UI Preview — Sample Weather Display
          </p>
          <p className="location-banner__subtitle">
            Live browser location detection and real-time weather API data will connect in Phase 2.
          </p>
        </div>
      </div>

      <div className="location-banner__actions">
        <button
          type="button"
          className="btn-pill btn-pill--primary"
          onClick={onRetryLocation}
        >
          <RefreshCw size={15} aria-hidden="true" />
          <span>Try Location</span>
        </button>
      </div>
    </section>
  );
}
