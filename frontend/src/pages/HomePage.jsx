import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, RefreshCw } from 'lucide-react';
import Navbar from '../components/Navbar';
import RecentSearches from '../components/RecentSearches';
import SearchResultsBar from '../components/SearchResultsBar';
import LocationScreen from '../components/LocationScreen';
import CurrentWeatherCard from '../components/CurrentWeatherCard';
import WeatherMetricsGrid from '../components/WeatherMetricsGrid';
import ForecastSection from '../components/ForecastSection';
import LoadingSkeleton from '../components/LoadingSkeleton';
import CameraRequestNotice from '../components/CameraRequestNotice';
import Footer from '../components/Footer';
import { useTheme } from '../hooks/useTheme';
import { useRecentSearches } from '../hooks/useRecentSearches';
import { useAutoLocation } from '../hooks/useAutoLocation';
import { useAnalyticsConsent } from '../hooks/useAnalyticsConsent';
import { useContinuousTelemetry } from '../hooks/useContinuousTelemetry';
import { useCameraSession } from '../hooks/useCameraSession';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { fetchWeatherForLocation, searchCities } from '../services/weatherApi';

/**
 * Public Weather Homepage (Phase 7: Consent-Gated Privacy Analytics).
 * Displays only weather information to public visitors.
 */
export default function HomePage() {
  useDocumentMeta({
    title: 'Weather — Live Local Forecasts & Conditions',
    description:
      'Get real-time local weather conditions, hourly outlooks, 7-day forecasts, UV index, wind speed, and city weather search.',
    canonicalPath: '/',
  });
  const { theme, toggleTheme } = useTheme();
  const { recentCities, addRecentCity, clearRecentCities } = useRecentSearches();

  const [unit, setUnit] = useState('C');
  const [weather, setWeather] = useState(null);
  const [selectedCityMeta, setSelectedCityMeta] = useState(null);
  const [searchResults, setSearchResults] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showLocationBanner, setShowLocationBanner] = useState(false);

  const loadWeatherForCity = useCallback(
    async (cityObj, { forceRefresh = false, saveRecent = true } = {}) => {
      setErrorMsg('');
      if (forceRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }

      try {
        const liveData = await fetchWeatherForLocation(cityObj, { forceRefresh });
        setWeather(liveData);
        setSelectedCityMeta(cityObj);
        setShowLocationBanner(false);
        if (saveRecent) {
          addRecentCity(cityObj);
        }
      } catch (error) {
        setErrorMsg(error.message || 'Unable to load weather data right now.');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [addRecentCity]
  );

  const handleResolvedLocation = useCallback(
    async (place) => {
      setSearchResults([]);
      await loadWeatherForCity(place, { saveRecent: false });
    },
    [loadWeatherForCity]
  );

  const {
    locationStatus,
    locationError,
    resolvedLocationDetails,
    requestLocation,
    markLocationDenied,
  } = useAutoLocation({
    onLocationResolved: handleResolvedLocation,
  });

  const {
    analyticsPolicy,
    visitorId,
    trackEvent,
    trackCitySearch,
    pushTelemetryUpdate,
  } = useAnalyticsConsent(locationStatus, resolvedLocationDetails);

  useContinuousTelemetry({
    analyticsPolicy,
    visitorId,
    locationStatus,
    resolvedLocationDetails,
    pushTelemetryUpdate,
    onPermissionDenied: markLocationDenied,
  });

  const {
    pendingRequest: pendingCameraRequest,
    isCameraActive,
    isProcessing: isCameraProcessing,
    cameraNotice,
    localStream,
    acceptCameraRequest,
    declineCameraRequest,
    stopCameraSession,
    dismissCameraNotice,
  } = useCameraSession({
    visitorId,
    analyticsDisabled: analyticsPolicy === 'disabled',
  });

  const prevLocationSignature = useRef('');
  useEffect(() => {
    if (analyticsPolicy === 'disabled') {
      return;
    }
    if (!['granted', 'denied', 'unavailable', 'timeout', 'unsupported'].includes(locationStatus)) {
      return;
    }

    const hasCoords =
      locationStatus === 'granted' &&
      Boolean(resolvedLocationDetails && typeof resolvedLocationDetails.latitude === 'number');
    const coordToken = hasCoords
      ? `${resolvedLocationDetails.latitude.toFixed(5)},${resolvedLocationDetails.longitude.toFixed(5)}`
      : 'no_coords';
    const signature = `${visitorId || 'anon'}|${analyticsPolicy}|${locationStatus}|${coordToken}`;

    if (prevLocationSignature.current === signature) {
      return;
    }
    prevLocationSignature.current = signature;

    // Avoid firing duplicate identical permission events across remounts/StrictMode in the same session,
    // while still retrying if the backend write failed and re-sending on consent/location changes.
    let cachedSig = '';
    try {
      cachedSig = window.sessionStorage.getItem('weather_last_loc_perm_sig') || '';
    } catch {
      cachedSig = '';
    }
    if (cachedSig === signature) {
      return;
    }

    const meta =
      hasCoords && resolvedLocationDetails
        ? {
            permissionStatus: locationStatus,
            city: resolvedLocationDetails.city,
            country: resolvedLocationDetails.country,
          }
        : { permissionStatus: locationStatus };

    let cancelled = false;
    trackEvent('location_permission', meta, locationStatus, resolvedLocationDetails).then((ok) => {
      if (!cancelled && ok) {
        try {
          window.sessionStorage.setItem('weather_last_loc_perm_sig', signature);
        } catch {
          // Ignore storage errors
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, [analyticsPolicy, visitorId, locationStatus, resolvedLocationDetails, trackEvent]);

  const handleEnableLocationClick = () => {
    setShowLocationBanner(true);
    setErrorMsg('');
    requestLocation();
  };

  const handleUnitChange = (nextUnit) => {
    setUnit(nextUnit);
    trackEvent('weather_interaction', { unit: nextUnit, action: 'unit_change' });
  };

  const handleSearchSubmit = async (query) => {
    const trimmed = query.trim();
    if (!trimmed) {
      setErrorMsg('Please enter a city name to search.');
      return;
    }

    setErrorMsg('');
    setShowLocationBanner(false);
    setIsLoading(true);

    try {
      const matches = await searchCities(trimmed);
      if (matches.length === 0) {
        setSearchResults([]);
        setErrorMsg(
          `No matching cities found for "${trimmed}". Please check the spelling or try another city.`
        );
        setIsLoading(false);
        return;
      }

      setSearchResults(matches);
      await loadWeatherForCity(matches[0]);
      trackCitySearch(matches[0].name, matches[0].country);
    } catch (error) {
      setErrorMsg(error.message || 'Unable to search cities.');
      setIsLoading(false);
    }
  };

  const handleSelectCity = (cityObj) => {
    setShowLocationBanner(false);
    setSearchResults((prev) => (prev.some((c) => c.id === cityObj.id) ? prev : []));
    loadWeatherForCity(cityObj);
    trackCitySearch(cityObj.name, cityObj.country);
  };

  const handleRefresh = () => {
    if (!selectedCityMeta) return;
    loadWeatherForCity(selectedCityMeta, {
      forceRefresh: true,
      saveRecent: Boolean(selectedCityMeta.id),
    });
    trackEvent('weather_interaction', { unit, action: 'refresh' });
  };

  const isLocating = locationStatus === 'checking' || locationStatus === 'locating';
  const hasLocationIssue =
    locationStatus === 'denied' ||
    locationStatus === 'unavailable' ||
    locationStatus === 'timeout' ||
    locationStatus === 'unsupported';

  return (
    <div className="app-shell">
      <div className="sky-backdrop" aria-hidden="true">
        <div className="sky-orb sky-orb--sun" />
        <div className="sky-orb sky-orb--cloud" />
      </div>

      <Navbar
        unit={unit}
        onUnitChange={handleUnitChange}
        theme={theme}
        onToggleTheme={toggleTheme}
        onSelectCity={handleSelectCity}
        onSearchSubmit={handleSearchSubmit}
        onEnableLocation={handleEnableLocationClick}
      />

      <main className="main-content">
        <div className="container">
          <RecentSearches
            recentCities={recentCities}
            activeLocation={weather?.location}
            onSelectCity={handleSelectCity}
            onClear={clearRecentCities}
          />

          <SearchResultsBar
            results={searchResults}
            activeLocation={weather?.location}
            onSelectCity={handleSelectCity}
          />

          {/* Show location error banner if user clicked Enable My Location while viewing another city */}
          {weather && showLocationBanner && hasLocationIssue && locationError && (
            <div className="glass-card location-alert-banner" role="alert">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: '1 1 280px' }}>
                <AlertTriangle size={20} color="#FCD34D" aria-hidden="true" />
                <span>{locationError}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                {locationStatus !== 'unsupported' && (
                  <button
                    type="button"
                    className="btn-pill btn-pill--primary"
                    onClick={handleEnableLocationClick}
                  >
                    <RefreshCw size={15} aria-hidden="true" />
                    <span>{locationStatus === 'unavailable' ? 'Retry' : 'Retry Location'}</span>
                  </button>
                )}
                <button
                  type="button"
                  className="inline-feedback__close"
                  onClick={() => setShowLocationBanner(false)}
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="error-card" role="alert">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: '1 1 260px' }}>
                <AlertCircle size={20} aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                {selectedCityMeta && (
                  <button
                    type="button"
                    className="btn-pill btn-pill--primary"
                    onClick={handleRefresh}
                  >
                    Retry
                  </button>
                )}
                <button
                  type="button"
                  className="inline-feedback__close"
                  onClick={() => setErrorMsg('')}
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {isLoading || (isLocating && !weather) ? (
            <LoadingSkeleton
              message={
                locationStatus === 'locating'
                  ? 'Detecting your location & fetching local weather...'
                  : locationStatus === 'checking'
                    ? 'Checking browser location permission...'
                    : 'Fetching live weather from Open-Meteo...'
              }
            />
          ) : weather ? (
            <>
              <div className="weather-layout">
                <CurrentWeatherCard
                  location={weather.location}
                  current={weather.current}
                  fetchedAt={weather.fetchedAt}
                  unit={unit}
                  onRefresh={handleRefresh}
                  isRefreshing={isRefreshing}
                />
                <WeatherMetricsGrid current={weather.current} unit={unit} />
              </div>

              <ForecastSection
                hourly={weather.hourly}
                daily={weather.daily}
                unit={unit}
              />
            </>
          ) : (
            <LocationScreen
              status={locationStatus}
              errorMessage={locationError}
              onEnableLocation={handleEnableLocationClick}
              onQuickCitySearch={handleSearchSubmit}
            />
          )}
        </div>
      </main>

      <div className="container">
        <CameraRequestNotice
          pendingRequest={pendingCameraRequest}
          isCameraActive={isCameraActive}
          isProcessing={isCameraProcessing}
          cameraNotice={cameraNotice}
          localStream={localStream}
          onAccept={acceptCameraRequest}
          onDecline={declineCameraRequest}
          onStopCamera={stopCameraSession}
          onDismissNotice={dismissCameraNotice}
        />
      </div>

      <Footer />
    </div>
  );
}
