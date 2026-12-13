import React from 'react';
import { CloudRain, Droplets, Eye, Gauge, Sun, Wind } from 'lucide-react';
import { formatWindSpeed, getUvCategory } from '../utils/weatherFormatters';

/**
 * Reusable metric card for individual atmospheric measurements.
 */
function MetricCard({ icon: Icon, label, value, hint, badge }) {
  return (
    <article className="glass-card glass-card--interactive metric-card">
      <div className="metric-card__header">
        <span className="metric-card__label">
          <Icon size={17} aria-hidden="true" />
          {label}
        </span>
        {badge && (
          <span
            className="uv-badge"
            style={{ backgroundColor: badge.color }}
          >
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
 * Responsive grid of detailed weather metrics (humidity, wind, UV index, etc.).
 */
export default function WeatherMetricsGrid({ current, unit }) {
  const uvMeta = getUvCategory(current.uvIndex);

  return (
    <section className="metrics-grid" aria-label="Detailed weather metrics">
      <MetricCard
        icon={Droplets}
        label="Humidity"
        value={current.humidity != null ? `${current.humidity}%` : 'Not available'}
        hint="Comfortable air moisture"
      />

      <MetricCard
        icon={Wind}
        label="Wind Speed"
        value={formatWindSpeed(current.windSpeedKmh, unit)}
        hint={current.windDirection ? `Direction: ${current.windDirection}` : 'Surface wind'}
      />

      <MetricCard
        icon={Sun}
        label="UV Index"
        value={current.uvIndex != null ? current.uvIndex : 'Not available'}
        hint="Peak afternoon sun exposure"
        badge={current.uvIndex != null ? uvMeta : null}
      />

      <MetricCard
        icon={CloudRain}
        label="Precipitation"
        value={
          current.precipitationChance != null
            ? `${current.precipitationChance}%`
            : 'Not available'
        }
        hint="Chance of rain today"
      />

      <MetricCard
        icon={Eye}
        label="Visibility"
        value={current.visibilityKm != null ? `${current.visibilityKm} km` : 'Not available'}
        hint="Clear atmospheric sightline"
      />

      <MetricCard
        icon={Gauge}
        label="Pressure"
        value={current.pressureHpa != null ? `${current.pressureHpa} hPa` : 'Not available'}
        hint="Steady barometric trend"
      />
    </section>
  );
}
