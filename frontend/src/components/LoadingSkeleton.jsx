import React from 'react';

/**
 * Animated loading skeleton displayed while fetching weather or location data.
 */
export default function LoadingSkeleton({ message = 'Fetching live weather conditions...' }) {
  return (
    <div className="loading-state" role="status" aria-live="polite">
      <div className="glass-card loading-banner">
        <div className="spinner" aria-hidden="true" />
        <span>{message}</span>
      </div>

      <div className="weather-layout">
        <div className="skeleton-block skeleton-hero" />
        <div className="metrics-grid">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="skeleton-block skeleton-metric" />
          ))}
        </div>
      </div>

      <div className="skeleton-block skeleton-forecast" />
    </div>
  );
}
