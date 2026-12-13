import React from 'react';
import { CalendarDays, Clock, Droplets, Wind } from 'lucide-react';
import WeatherIcon from './WeatherIcon';
import { convertTemp, formatWindSpeed } from '../utils/weatherFormatters';

/**
 * Displays hourly (12-hour outlook with wind & rain probability) and
 * 7-day weather forecasts (day, date, condition, rain probability, and min/max range).
 */
export default function ForecastSection({ hourly, daily, unit }) {
  const allLows = daily.map((item) => item.lowC).filter((v) => typeof v === 'number');
  const allHighs = daily.map((item) => item.highC).filter((v) => typeof v === 'number');
  const weekMin = allLows.length ? Math.min(...allLows) : 0;
  const weekMax = allHighs.length ? Math.max(...allHighs) : 30;
  const span = Math.max(weekMax - weekMin, 1);

  return (
    <div className="forecast-stack">
      <section className="glass-card section-card" aria-label="Hourly weather forecast">
        <div className="section-card__header">
          <h2 className="section-card__title">
            <Clock size={20} aria-hidden="true" />
            <span>Hourly Forecast</span>
          </h2>
          <span className="section-card__subtitle">Next 12 hours • Local time</span>
        </div>

        <div className="hourly-strip">
          {hourly.map((slot) => (
            <div
              key={slot.isoTime || slot.time}
              className={`hourly-item ${slot.isNow ? 'hourly-item--now' : ''}`}
            >
              <span className="hourly-item__time">{slot.time}</span>
              <WeatherIcon type={slot.icon} size={40} label={slot.time} />
              <span className="hourly-item__temp">
                {convertTemp(slot.tempC, unit) ?? '--'}°
              </span>
              <span className="hourly-item__rain">
                <Droplets size={12} aria-hidden="true" />
                {slot.precipChance != null ? `${slot.precipChance}%` : '--'}
              </span>
              <span className="hourly-item__wind">
                <Wind size={12} aria-hidden="true" />
                {formatWindSpeed(slot.windSpeedKmh, unit)}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="glass-card section-card" aria-label="7-day weather forecast">
        <div className="section-card__header">
          <h2 className="section-card__title">
            <CalendarDays size={20} aria-hidden="true" />
            <span>7-Day Forecast</span>
          </h2>
          <span className="section-card__subtitle">
            Daily outlook, rain chance &amp; min/max temperatures
          </span>
        </div>

        <div className="daily-list">
          {daily.map((dayItem) => {
            const hasRange = typeof dayItem.lowC === 'number' && typeof dayItem.highC === 'number';
            const leftPct = hasRange ? ((dayItem.lowC - weekMin) / span) * 100 : 0;
            const widthPct = hasRange
              ? Math.max(((dayItem.highC - dayItem.lowC) / span) * 100, 12)
              : 20;

            return (
              <div key={dayItem.isoDate || dayItem.day} className="daily-row">
                <div className="daily-row__date-col">
                  <span className="daily-row__day">{dayItem.day}</span>
                  {dayItem.dateLabel && (
                    <span className="daily-row__date">{dayItem.dateLabel}</span>
                  )}
                </div>

                <WeatherIcon type={dayItem.icon} size={34} label={dayItem.condition} />

                <div className="temp-bar-wrap">
                  <span className="daily-row__condition">{dayItem.condition}</span>
                  <div className="temp-bar" aria-hidden="true">
                    <div
                      className="temp-bar__fill"
                      style={{
                        left: `${leftPct}%`,
                        width: `${Math.min(widthPct, 100 - leftPct)}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="daily-row__rain">
                  <Droplets size={13} aria-hidden="true" />
                  <span>{dayItem.precipChance != null ? `${dayItem.precipChance}%` : '--'}</span>
                </div>

                <div className="daily-row__temps">
                  <span className="daily-row__low">{convertTemp(dayItem.lowC, unit) ?? '--'}°</span>
                  <span className="daily-row__high">{convertTemp(dayItem.highC, unit) ?? '--'}°</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
