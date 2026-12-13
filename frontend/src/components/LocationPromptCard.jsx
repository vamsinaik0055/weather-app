import React from 'react';
import { Compass, Loader2, MapPin } from 'lucide-react';

/**
 * Friendly banner inviting visitors to enable browser location permission
 * and letting them preview the loading animation in Phase 1.
 */
export default function LocationPromptCard({
  isLayoutPreview,
  onEnableLocation,
  onPreviewLoading,
}) {
  if (!isLayoutPreview) return null;

  return (
    <section className="glass-card location-banner" aria-label="Location setup banner">
      <div className="location-banner__info">
        <div className="location-banner__icon" aria-hidden="true">
          <Compass size={22} color="#FFD452" />
        </div>
        <div>
          <p className="location-banner__title">
            Phase 1 UI Ready — Weather Blue Homepage
          </p>
          <p className="location-banner__subtitle">
            Live city search and browser Geolocation weather updates connect in Phases 2 &amp; 3.
          </p>
        </div>
      </div>

      <div className="location-banner__actions">
        <button
          type="button"
          className="btn-pill"
          onClick={onPreviewLoading}
        >
          <Loader2 size={15} aria-hidden="true" />
          <span>Preview Loading</span>
        </button>

        <button
          type="button"
          className="btn-pill btn-pill--primary"
          onClick={onEnableLocation}
        >
          <MapPin size={15} aria-hidden="true" />
          <span>Enable My Location</span>
        </button>
      </div>
    </section>
  );
}
