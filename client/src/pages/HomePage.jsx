import React, { useState } from 'react';
import Navbar from '../components/Navbar';
import LocationBanner from '../components/LocationBanner';
import CurrentWeatherCard from '../components/CurrentWeatherCard';
import WeatherMetricsGrid from '../components/WeatherMetricsGrid';
import ForecastSection from '../components/ForecastSection';
import Footer from '../components/Footer';
import { PHASE1_PREVIEW_WEATHER } from '../data/previewWeather';

/**
 * Public Weather Home Page (Phase 1).
 * Displays only public weather information in a clean blue-sky responsive layout.
 */
export default function HomePage() {
  const [unit, setUnit] = useState('C');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const weather = PHASE1_PREVIEW_WEATHER;

  const handleSearchCity = (cityName) => {
    setFeedbackMessage(
      `City search for "${cityName}" is ready in the UI and will fetch live weather data in Phase 2.`
    );
  };

  const handleRequestLocation = () => {
    setFeedbackMessage(
      'Browser Geolocation permission and reverse geocoding will be connected in Phase 2.'
    );
  };

  const handlePrivacyClick = () => {
    setFeedbackMessage(
      'The dedicated Privacy Policy page and consent controls will be added in Phase 5.'
    );
  };

  return (
    <div id="top" className="app-shell">
      {/* Ambient blue-sky glow background */}
      <div className="sky-backdrop" aria-hidden="true">
        <div className="sky-orb sky-orb--sun" />
        <div className="sky-orb sky-orb--cloud" />
      </div>

      <Navbar
        unit={unit}
        onUnitChange={setUnit}
        onSearchCity={handleSearchCity}
        onRequestLocation={handleRequestLocation}
      />

      <main className="main-content">
        <div className="container">
          <LocationBanner
            isPreview={weather.isPreview}
            onRetryLocation={handleRequestLocation}
          />

          {feedbackMessage && (
            <div className="inline-feedback" role="status">
              <span>{feedbackMessage}</span>
              <button
                type="button"
                className="inline-feedback__close"
                onClick={() => setFeedbackMessage('')}
              >
                Dismiss
              </button>
            </div>
          )}

          <div className="weather-layout">
            <CurrentWeatherCard
              location={weather.location}
              current={weather.current}
              unit={unit}
              isPreview={weather.isPreview}
            />
            <WeatherMetricsGrid current={weather.current} unit={unit} />
          </div>

          <ForecastSection
            hourly={weather.hourly}
            daily={weather.daily}
            unit={unit}
          />
        </div>
      </main>

      <Footer onPrivacyClick={handlePrivacyClick} />
    </div>
  );
}
