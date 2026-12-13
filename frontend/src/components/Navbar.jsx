import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CloudSun, Loader2, MapPin, Moon, Search, Sun } from 'lucide-react';
import { searchCities } from '../services/weatherApi';

/**
 * Responsive navigation bar with live city autocomplete suggestions,
 * °C/°F unit toggle, Light/Dark mode switch, and "Enable My Location" button.
 */
export default function Navbar({
  unit,
  onUnitChange,
  theme,
  onToggleTheme,
  onSelectCity,
  onSearchSubmit,
  onEnableLocation,
}) {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchHint, setSearchHint] = useState('');
  const searchWrapRef = useRef(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced Open-Meteo geocoding autocomplete
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setSearchHint('');
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsSearching(true);
      setSearchHint('');
      try {
        const results = await searchCities(trimmed, { signal: controller.signal });
        setSuggestions(results);
        setDropdownOpen(true);
        if (results.length === 0) {
          setSearchHint(`No matching cities found for "${trimmed}".`);
        }
      } catch (error) {
        if (error.name !== 'AbortError') {
          setSuggestions([]);
          setSearchHint(error.message || 'Unable to search cities.');
          setDropdownOpen(true);
        }
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const handlePickSuggestion = (city) => {
    setQuery(city.name);
    setDropdownOpen(false);
    setSuggestions([]);
    onSelectCity?.(city);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      onSearchSubmit?.('');
      return;
    }
    setDropdownOpen(false);
    onSearchSubmit?.(trimmed);
  };

  return (
    <header className="navbar">
      <div className="container navbar__inner">
        <Link to="/" className="brand" aria-label="Weather Home">
          <div className="brand__mark" aria-hidden="true">
            <CloudSun size={24} color="#FFD452" />
          </div>
          <div className="brand__text">
            <span className="brand__name">Weather</span>
            <span className="brand__tag">Forecasts &amp; Local Conditions</span>
          </div>
        </Link>

        <div className="navbar__controls">
          <div className="search-wrap" ref={searchWrapRef}>
            <form className="search-form" onSubmit={handleSubmit} role="search">
              <Search size={17} className="search-form__icon" aria-hidden="true" />
              <input
                type="search"
                className="search-form__input"
                placeholder="Search city (e.g. Hyderabad, London)..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => {
                  if (suggestions.length > 0 || searchHint) setDropdownOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setDropdownOpen(false);
                }}
                aria-label="Search weather by city name"
                aria-expanded={dropdownOpen}
                autoComplete="off"
              />
              {isSearching && (
                <Loader2
                  size={16}
                  className="search-form__spinner"
                  aria-hidden="true"
                />
              )}
              <button type="submit" className="search-form__btn">
                Search
              </button>
            </form>

            {dropdownOpen && (suggestions.length > 0 || searchHint) && (
              <ul className="search-dropdown glass-card" role="listbox" aria-label="City suggestions">
                {suggestions.map((city) => (
                  <li key={city.id || `${city.latitude},${city.longitude}`}>
                    <button
                      type="button"
                      className="search-dropdown__item"
                      onClick={() => handlePickSuggestion(city)}
                    >
                      <MapPin size={15} aria-hidden="true" />
                      <span className="search-dropdown__city">{city.name}</span>
                      <span className="search-dropdown__meta">
                        {[city.admin1, city.country].filter(Boolean).join(', ')}
                      </span>
                    </button>
                  </li>
                ))}
                {suggestions.length === 0 && searchHint && (
                  <li className="search-dropdown__empty">{searchHint}</li>
                )}
              </ul>
            )}
          </div>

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
            className="btn-pill btn-icon"
            onClick={onToggleTheme}
            aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            title={theme === 'light' ? 'Dark Mode' : 'Light Mode'}
          >
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </button>

          <button
            type="button"
            className="btn-pill btn-pill--primary"
            onClick={onEnableLocation}
          >
            <MapPin size={16} aria-hidden="true" />
            <span>Enable My Location</span>
          </button>
        </div>
      </div>
    </header>
  );
}
