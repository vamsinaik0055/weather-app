import React from 'react';

/**
 * Animated SVG weather icons tailored for SkyWeather's blue-sky theme.
 * Supported types:
 * - clear-day
 * - clear-night
 * - partly-cloudy
 * - cloudy
 * - rain
 * - thunderstorm
 * - snow
 * - mist
 */
export default function WeatherIcon({ type = 'clear-day', size = 64, label }) {
  const ariaLabel = label || type.replace('-', ' ');

  switch (type) {
    case 'clear-day':
      return (
        <svg
          className="weather-svg"
          width={size}
          height={size}
          viewBox="0 0 64 64"
          role="img"
          aria-label={ariaLabel}
        >
          <defs>
            <linearGradient id="sunGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFE875" />
              <stop offset="100%" stopColor="#FFAF2E" />
            </linearGradient>
          </defs>
          <g className="weather-svg__sun-rays" stroke="#FFE270" strokeWidth="3.2" strokeLinecap="round">
            <line x1="32" y1="6" x2="32" y2="12" />
            <line x1="32" y1="52" x2="32" y2="58" />
            <line x1="6" y1="32" x2="12" y2="32" />
            <line x1="52" y1="32" x2="58" y2="32" />
            <line x1="13.6" y1="13.6" x2="17.8" y2="17.8" />
            <line x1="46.2" y1="46.2" x2="50.4" y2="50.4" />
            <line x1="50.4" y1="13.6" x2="46.2" y2="17.8" />
            <line x1="17.8" y1="46.2" x2="13.6" y2="50.4" />
          </g>
          <circle cx="32" cy="32" r="14" fill="url(#sunGrad)" />
        </svg>
      );

    case 'clear-night':
      return (
        <svg
          className="weather-svg"
          width={size}
          height={size}
          viewBox="0 0 64 64"
          role="img"
          aria-label={ariaLabel}
        >
          <defs>
            <linearGradient id="moonGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFF5C0" />
              <stop offset="100%" stopColor="#D6E8FF" />
            </linearGradient>
          </defs>
          <path
            d="M39.5 14.5A17.5 17.5 0 1 0 49.5 41.8A14.5 14.5 0 0 1 39.5 14.5Z"
            fill="url(#moonGrad)"
          />
          <circle cx="47" cy="18" r="2" fill="#FFF7CC" opacity="0.9" />
          <circle cx="52" cy="26" r="1.4" fill="#FFF7CC" opacity="0.75" />
        </svg>
      );

    case 'partly-cloudy':
      return (
        <svg
          className="weather-svg"
          width={size}
          height={size}
          viewBox="0 0 64 64"
          role="img"
          aria-label={ariaLabel}
        >
          <defs>
            <linearGradient id="pcSun" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFE875" />
              <stop offset="100%" stopColor="#FFAD2B" />
            </linearGradient>
            <linearGradient id="pcCloud" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#DCEEFF" />
            </linearGradient>
          </defs>
          <circle cx="24" cy="24" r="10.5" fill="url(#pcSun)" />
          <g stroke="#FFE270" strokeWidth="2.4" strokeLinecap="round">
            <line x1="24" y1="8" x2="24" y2="11" />
            <line x1="11" y1="24" x2="8" y2="24" />
            <line x1="14.5" y1="14.5" x2="12.3" y2="12.3" />
            <line x1="33.5" y1="14.5" x2="35.7" y2="12.3" />
          </g>
          <path
            className="weather-svg__cloud"
            d="M21 47h24.5a9.5 9.5 0 0 0 1.3-18.9A13.5 13.5 0 0 0 21 31.5a8.5 8.5 0 0 0 0 15.5Z"
            fill="url(#pcCloud)"
          />
        </svg>
      );

    case 'cloudy':
      return (
        <svg
          className="weather-svg"
          width={size}
          height={size}
          viewBox="0 0 64 64"
          role="img"
          aria-label={ariaLabel}
        >
          <defs>
            <linearGradient id="cloudGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#CFE6FF" />
            </linearGradient>
          </defs>
          <path
            d="M24 38h23a7.5 7.5 0 0 0 1-14.9A11 11 0 0 0 27 25a7 7 0 0 0-3 13Z"
            fill="#B7D9FA"
            opacity="0.7"
          />
          <path
            className="weather-svg__cloud"
            d="M17 47h28a9.5 9.5 0 0 0 1.4-18.9A13.5 13.5 0 0 0 20 31a8.5 8.5 0 0 0-3 16Z"
            fill="url(#cloudGrad)"
          />
        </svg>
      );

    case 'rain':
      return (
        <svg
          className="weather-svg"
          width={size}
          height={size}
          viewBox="0 0 64 64"
          role="img"
          aria-label={ariaLabel}
        >
          <defs>
            <linearGradient id="rainCloud" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#F5FAFF" />
              <stop offset="100%" stopColor="#C4E0FC" />
            </linearGradient>
          </defs>
          <path
            className="weather-svg__cloud"
            d="M17 40h28a9 9 0 0 0 1.2-17.9A13 13 0 0 0 20 25a8 8 0 0 0-3 15Z"
            fill="url(#rainCloud)"
          />
          <g stroke="#7CE8FF" strokeWidth="3" strokeLinecap="round">
            <line className="weather-svg__rain-drop" x1="23" y1="45" x2="20" y2="52" />
            <line
              className="weather-svg__rain-drop weather-svg__rain-drop--2"
              x1="33"
              y1="45"
              x2="30"
              y2="52"
            />
            <line
              className="weather-svg__rain-drop weather-svg__rain-drop--3"
              x1="43"
              y1="45"
              x2="40"
              y2="52"
            />
          </g>
        </svg>
      );

    case 'thunderstorm':
      return (
        <svg
          className="weather-svg"
          width={size}
          height={size}
          viewBox="0 0 64 64"
          role="img"
          aria-label={ariaLabel}
        >
          <path
            className="weather-svg__cloud"
            d="M17 39h28a9 9 0 0 0 1.2-17.9A13 13 0 0 0 20 24a8 8 0 0 0-3 15Z"
            fill="#DCEBFF"
          />
          <polygon points="34,37 26,48 32,48 29,57 40,44 33.5,44" fill="#FFD452" />
        </svg>
      );

    case 'snow':
      return (
        <svg
          className="weather-svg"
          width={size}
          height={size}
          viewBox="0 0 64 64"
          role="img"
          aria-label={ariaLabel}
        >
          <path
            className="weather-svg__cloud"
            d="M17 40h28a9 9 0 0 0 1.2-17.9A13 13 0 0 0 20 25a8 8 0 0 0-3 15Z"
            fill="#F4FAFF"
          />
          <g fill="#FFFFFF">
            <circle className="weather-svg__rain-drop" cx="23" cy="48" r="2.6" />
            <circle className="weather-svg__rain-drop weather-svg__rain-drop--2" cx="33" cy="50" r="2.6" />
            <circle className="weather-svg__rain-drop weather-svg__rain-drop--3" cx="43" cy="48" r="2.6" />
          </g>
        </svg>
      );

    case 'mist':
    default:
      return (
        <svg
          className="weather-svg"
          width={size}
          height={size}
          viewBox="0 0 64 64"
          role="img"
          aria-label={ariaLabel}
        >
          <path
            d="M19 36h26a8 8 0 0 0 1-15.9A11.5 11.5 0 0 0 23 23a7.5 7.5 0 0 0-4 13Z"
            fill="#E3F2FF"
          />
          <g stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" opacity="0.85">
            <line x1="16" y1="43" x2="48" y2="43" />
            <line x1="20" y1="49" x2="44" y2="49" />
          </g>
        </svg>
      );
  }
}
