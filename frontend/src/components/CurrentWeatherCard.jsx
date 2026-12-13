import React from 'react';
import { MapPin, RefreshCw, Sunrise, Sunset, Thermometer } from 'lucide-react';
import WeatherIcon from './WeatherIcon';
import { convertTemp, formatLastUpdated } from '../utils/weatherFormatters';

/**
 * Hero card showing current temperature, condition, location, date/time,
 * feels-like, minimum and maximum temperatures, last updated time, and refresh trigger.
 */
export default function CurrentWeatherCard({
  location,
  current,
  fetchedAt,
  unit,
  onRefresh,
  isRefreshing,
}) {
  const temp = convertTemp(current.tempC, unit);
  const feelsLike = convertTemp(current.feelsLikeC, unit);
  const minTemp = convertTemp(current.minC, unit);
  const maxTemp = convertTemp(current.maxC, unit);
  const updatedLabel = formatLastUpdated(fetchedAt);

  return (
    <article className="glass-card hero-card" aria-label="Current weather">
      <div className="hero-card__top">
        <div>
          <h1 className="hero-card__location">
            <MapPin size={22} aria-hidden="true" />
            <span>{location.city}</span>
            {(location.admin1 || location.country) && (
              <span className="hero-card__country">
                • {[location.admin1, location.country].filter(Boolean).join(', ')}
              </span>
            )}
          </h1>
          <p className="hero-card__date">{location.localDateLabel}</p>
        </div>

        <div className="hero-card__actions">
          {updatedLabel && (
            <span className="status-pill" aria-label="Last weather update time">
              Updated {updatedLabel}
            </span>
          )}
          {onRefresh && (
            <button
              type="button"
              className="status-pill status-pill--btn"
              onClick={onRefresh}
              disabled={isRefreshing}
              title="Refresh live weather data"
            >
              <RefreshCw
                size={14}
                className={isRefreshing ? 'spin-icon' : ''}
                aria-hidden="true"
              />
              <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="hero-card__main">
        <div>
          <div className="hero-card__temp-wrap">
            <span className="hero-card__temp">{temp ?? '--'}</span>
            <span className="hero-card__unit">°{unit}</span>
          </div>
          <p className="hero-card__condition">{current.condition}</p>
          <p className="hero-card__summary">{current.summary}</p>
        </div>

        <div className="hero-card__icon-box">
          <WeatherIcon type={current.icon} size={120} label={current.condition} />
        </div>
      </div>

      <div className="hero-card__footer">
        <div className="hero-card__stat-chip">
          <Thermometer size={17} aria-hidden="true" />
          <span>
            Feels like <strong>{feelsLike ?? '--'}°{unit}</strong>
          </span>
        </div>

        <div className="hero-card__stat-chip">
          <span>
            Min: <strong>{minTemp ?? '--'}°</strong> / Max: <strong>{maxTemp ?? '--'}°</strong>
          </span>
        </div>

        <div className="hero-card__stat-chip">
          <Sunrise size={16} aria-hidden="true" />
          <span>{current.sunrise}</span>
          <span aria-hidden="true">•</span>
          <Sunset size={16} aria-hidden="true" />
          <span>{current.sunset}</span>
        </div>
      </div>
    </article>
  );
}
