import React from 'react';
import { CalendarDays, Clock } from 'lucide-react';
import WeatherIcon from './WeatherIcon';
import { convertTemp } from '../utils/weatherFormatters';

/**
 * Displays both the Hourly Forecast strip and the 7-Day Forecast list.
 */
export default function ForecastSection({ hourly, daily, unit }) {
  // Compute global min/max across the week so temperature range bars scale proportionally
  const allLows = daily.map((item) => item.lowC);
  const allHighs = daily.map((item) => item.highC);
  const weekMin = Math.min(...allLows);
  const weekMax = Math.max(...allHighs);
  const span = Math.max(weekMax - weekMin, 1);

  return (
    <div className="forecast-stack">
      {/* Hourly Forecast Card */}
      <section className="glass-card section-card" aria-label="Hourly forecast">
        <div className="section-card__header">
          <h2 className="section-card__title">
            <Clock size={20} aria-hidden="true" />
            <span>Hourly Forecast</span>
          </h2>
          <span className="section-card__subtitle">Next 8 intervals</span>
        </div>

        <div className="hourly-strip">
          {hourly.map((slot) => (
            <div
              key={slot.time}
              className={`hourly-item ${slot.isNow ? 'hourly-item--now' : ''}`}
            >
              <span className="hourly-item__time">{slot.time}</span>
              <WeatherIcon type={slot.icon} size={40} label={slot.time} />
              <span className="hourly-item__temp">
                {convertTemp(slot.tempC, unit)}°
              </span>
              <span className="hourly-item__rain">{slot.precipChance}% rain</span>
            </div>
          ))}
        </div>
      </section>

      {/* 7-Day Forecast Card */}
      <section className="glass-card section-card" aria-label="7-day forecast">
        <div className="section-card__header">
          <h2 className="section-card__title">
            <CalendarDays size={20} aria-hidden="true" />
            <span>7-Day Outlook</span>
          </h2>
          <span className="section-card__subtitle">Daily low &amp; high temperatures</span>
        </div>

        <div className="daily-list">
          {daily.map((dayItem) => {
            const leftPct = ((dayItem.lowC - weekMin) / span) * 100;
            const widthPct = Math.max(
              ((dayItem.highC - dayItem.lowC) / span) * 100,
              12
            );

            return (
              <div key={dayItem.day} className="daily-row">
                <span className="daily-row__day">{dayItem.day}</span>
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

                <div className="daily-row__temps">
                  <span className="daily-row__low">
                    {convertTemp(dayItem.lowC, unit)}°
                  </span>
                  <span className="daily-row__high">
                    {convertTemp(dayItem.highC, unit)}°
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
