import React from 'react';
import { MapPin, Sunrise, Sunset, Thermometer } from 'lucide-react';
import WeatherIcon from './WeatherIcon';
import { convertTemp } from '../utils/weatherFormatters';

/**
 * Hero card displaying the primary weather reading for the selected location.
 */
export default function CurrentWeatherCard({ location, current, unit, isPreview }) {
  const temp = convertTemp(current.tempC, unit);
  const feelsLike = convertTemp(current.feelsLikeC, unit);
  const high = convertTemp(current.highC, unit);
  const low = convertTemp(current.lowC, unit);

  return (
    <article className="glass-card hero-card" aria-label="Current weather overview">
      <div className="hero-card__top">
        <div>
          <h1 className="hero-card__location">
            <MapPin size={22} aria-hidden="true" />
            <span>{location.city}</span>
            {location.country && (
              <span className="hero-card__country">, {location.country}</span>
            )}
          </h1>
          <p className="hero-card__date">{location.localDateLabel}</p>
        </div>

        {isPreview && <span className="preview-pill">Preview Layout</span>}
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
          <WeatherIcon type={current.icon} size={124} label={current.condition} />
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
            H: <strong>{high ?? '--'}°</strong> / L: <strong>{low ?? '--'}°</strong>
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
