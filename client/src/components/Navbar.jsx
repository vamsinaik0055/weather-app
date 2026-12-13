import React, { useState } from 'react';
import { CloudSun, MapPin, Search } from 'lucide-react';

/**
 * Top navigation bar for the public SkyWeather interface.
 * Keeps the header clean and weather-focused: logo, city search, unit toggle, and location trigger.
 */
export default function Navbar({ unit, onUnitChange, onSearchCity, onRequestLocation }) {
  const [query, setQuery] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    onSearchCity?.(trimmed);
  };

  return (
    <header className="navbar">
      <div className="container navbar__inner">
        <a href="#top" className="brand" aria-label="SkyWeather Home">
          <div className="brand__mark" aria-hidden="true">
            <CloudSun size={24} color="#FFD452" />
          </div>
          <div className="brand__text">
            <span className="brand__name">SkyWeather</span>
            <span className="brand__tag">Local Conditions &amp; Forecast</span>
          </div>
        </a>

        <div className="navbar__controls">
          <form className="search-form" onSubmit={handleSubmit} role="search">
            <Search size={17} className="search-form__icon" aria-hidden="true" />
            <input
              type="search"
              className="search-form__input"
              placeholder="Search city (e.g. Tokyo, London)..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search city for weather"
            />
            <button type="submit" className="search-form__btn">
              Search
            </button>
          </form>

          <div className="unit-toggle" role="group" aria-label="Temperature unit">
            <button
              type="button"
              className={`unit-toggle__btn ${unit === 'C' ? 'unit-toggle__btn--active' : ''}`}
              onClick={() => onUnitChange('C')}
              aria-pressed={unit === 'C'}
            >
              °C
            </button>
            <button
              type="button"
              className={`unit-toggle__btn ${unit === 'F' ? 'unit-toggle__btn--active' : ''}`}
              onClick={() => onUnitChange('F')}
              aria-pressed={unit === 'F'}
            >
              °F
            </button>
          </div>

          <button
            type="button"
            className="btn-pill"
            onClick={onRequestLocation}
            title="Detect my local weather"
          >
            <MapPin size={16} aria-hidden="true" />
            <span>My Location</span>
          </button>
        </div>
      </div>
    </header>
  );
}
