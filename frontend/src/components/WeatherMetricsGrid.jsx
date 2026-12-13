import React from 'react';
import {
  Compass,
  Droplets,
  Eye,
  Gauge,
  Sun,
  Sunrise,
  Sunset,
  Wind,
} from 'lucide-react';
import {
  formatVisibility,
  formatWindSpeed,
  getHumidityHint,
  getPressureHint,
  getUvCategory,
  getVisibilityHint,
  getWindHint,
} from '../utils/weatherFormatters';

function InfoCard({ icon: Icon, label, value, hint, badge }) {
  return (
    <article className="glass-card glass-card--interactive metric-card">
      <div className="metric-card__header">
        <span className="metric-card__label">
          <Icon size={17} aria-hidden="true" />
          {label}
        </span>
        {badge && (
          <span className="uv-badge" style={{ backgroundColor: badge.color }}>
            {badge.label}
          </span>
        )}
      </div>
      <div>
        <p className="metric-card__value">{value}</p>
        <p className="metric-card__hint">{hint}</p>
      </div>
    </article>
  );
}

/**
 * Displays all 8 weather detail cards: Humidity, Wind speed, Wind direction,
 * UV index, Visibility, Atmospheric pressure, Sunrise, and Sunset.
 */
export default function WeatherMetricsGrid({ current, unit }) {
  const uvMeta = getUvCategory(current.uvIndex);

  return (
    <section className="metrics-grid" aria-label="Weather details">
      <InfoCard
        icon={Droplets}
        label="Humidity"
        value={current.humidity != null ? `${current.humidity}%` : 'Unavailable'}
        hint={getHumidityHint(current.humidity)}
      />
      <InfoCard
        icon={Wind}
        label="Wind Speed"
        value={formatWindSpeed(current.windSpeedKmh, unit)}
        hint={getWindHint(current.windSpeedKmh)}
      />
      <InfoCard
        icon={Compass}
        label="Wind Direction"
        value={current.windDirection || 'Unavailable'}
        hint="Compass bearing"
      />
      <InfoCard
        icon={Sun}
        label="UV Index"
        value={current.uvIndex != null ? current.uvIndex : 'Unavailable'}
        hint={current.uvIndex != null ? `Risk level: ${uvMeta.label}` : 'UV data unavailable'}
        badge={current.uvIndex != null ? uvMeta : null}
      />
      <InfoCard
        icon={Eye}
        label="Visibility"
        value={formatVisibility(current.visibilityKm, unit)}
        hint={getVisibilityHint(current.visibilityKm)}
      />
      <InfoCard
        icon={Gauge}
        label="Pressure"
        value={current.pressureHpa != null ? `${current.pressureHpa} hPa` : 'Unavailable'}
        hint={getPressureHint(current.pressureHpa)}
      />
      <InfoCard
        icon={Sunrise}
        label="Sunrise"
        value={current.sunrise || 'Unavailable'}
        hint="Local morning light"
      />
      <InfoCard
        icon={Sunset}
        label="Sunset"
        value={current.sunset || 'Unavailable'}
        hint="Local evening dusk"
      />
    </section>
  );
}
