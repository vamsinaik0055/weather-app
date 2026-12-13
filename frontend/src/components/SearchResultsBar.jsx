import React from 'react';
import { MapPin } from 'lucide-react';

/**
 * Displays matching city candidates when a search returns multiple cities
 * with similar names (e.g., Hyderabad, India vs Hyderabad, Pakistan).
 */
export default function SearchResultsBar({ results, activeLocation, onSelectCity }) {
  if (!results || results.length <= 1) return null;

  return (
    <section className="glass-card results-bar" aria-label="Matching city results">
      <span className="results-bar__label">Matching cities:</span>
      <div className="results-bar__list">
        {results.map((city) => {
          const isSelected =
            activeLocation &&
            Math.abs(activeLocation.latitude - city.latitude) < 0.01 &&
            Math.abs(activeLocation.longitude - city.longitude) < 0.01;

          return (
            <button
              key={city.id || `${city.latitude},${city.longitude}`}
              type="button"
              className={`chip-btn ${isSelected ? 'chip-btn--active' : ''}`}
              onClick={() => onSelectCity(city)}
            >
              <MapPin size={13} aria-hidden="true" />
              <span>
                {city.name}
                {city.admin1 ? `, ${city.admin1}` : ''}
                {city.country ? `, ${city.country}` : ''}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
