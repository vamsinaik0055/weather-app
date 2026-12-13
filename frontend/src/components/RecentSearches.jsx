import React from 'react';
import { History, Trash2 } from 'lucide-react';

/**
 * Displays recently searched cities with quick 1-click selection and a Clear action.
 */
export default function RecentSearches({ recentCities, activeLocation, onSelectCity, onClear }) {
  if (!recentCities || recentCities.length === 0) return null;

  return (
    <section className="recent-bar" aria-label="Recent city searches">
      <div className="recent-bar__label">
        <History size={15} aria-hidden="true" />
        <span>Recent:</span>
      </div>

      <div className="recent-bar__chips">
        {recentCities.map((city) => {
          const isActive =
            activeLocation &&
            activeLocation.city === city.name &&
            Math.abs(activeLocation.latitude - city.latitude) < 0.01;

          return (
            <button
              key={city.id || `${city.name}-${city.latitude}`}
              type="button"
              className={`chip-btn ${isActive ? 'chip-btn--active' : ''}`}
              onClick={() => onSelectCity(city)}
            >
              <span>{city.name}</span>
              {city.country && <span className="chip-btn__sub">{city.country}</span>}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        className="recent-bar__clear"
        onClick={onClear}
        aria-label="Clear recent city searches"
      >
        <Trash2 size={14} aria-hidden="true" />
        <span>Clear</span>
      </button>
    </section>
  );
}
