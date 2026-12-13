import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  BatteryCharging,
  Globe,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import AdminSidebar from '../components/admin/AdminSidebar';
import { useTheme } from '../hooks/useTheme';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { logoutAdmin } from '../services/authApi';
import { deleteVisitorRecord, fetchVisitorDetails } from '../services/adminApi';

const VISITOR_DETAILS_REFRESH_MS = 15_000;

function formatTimestamp(isoString) {
  if (!isoString) return '--';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '--';
  return d.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatLocationStatusText(status) {
  const map = {
    granted: 'Granted',
    denied: 'Permission denied',
    unavailable: 'Location unavailable',
    timeout: 'Location unavailable',
    unsupported: 'Not supported by browser',
    prompt: 'Not yet granted (Prompt)',
    unknown: 'Not collected',
  };
  return map[status] || 'Not collected';
}

function isConsentedVisitor(visitor, consentRecords = []) {
  return (
    visitor?.collectionMode === 'consented' ||
    consentRecords.some((rec) => rec.consentStatus === 'granted')
  );
}

function formatDetailedField(value, hasConsent, fallbackIfUnknown = 'Not exposed by browser') {
  if (!hasConsent) {
    if (!value || value === 'Not collected' || value === 'Unknown' || value === 'Not supported') {
      return 'Not collected (Consent required)';
    }
  }
  if (!value || value === 'Not collected') {
    return 'Not collected (Consent required)';
  }
  if (value === 'Unknown') return fallbackIfUnknown;
  if (value === 'Not supported') return 'Not supported by browser';
  if (value === 'Unavailable') return 'Unavailable';
  return value;
}

function formatBatteryDetails(battery, hasConsent) {
  if (!battery || battery.status === 'not_collected' || (!hasConsent && battery.status === 'unavailable')) {
    return {
      statusLabel: 'Not collected (Consent required)',
      percentLabel: 'Not collected (Consent required)',
      chargingLabel: 'Not collected (Consent required)',
      timestampLabel: 'Not collected (Consent required)',
    };
  }
  if (battery.status === 'not_supported') {
    return {
      statusLabel: 'Not supported by browser',
      percentLabel: 'Not supported by browser',
      chargingLabel: 'Not supported by browser',
      timestampLabel: battery.updatedAt ? formatTimestamp(battery.updatedAt) : '--',
    };
  }
  if (battery.status === 'unavailable') {
    return {
      statusLabel: 'Unavailable',
      percentLabel: 'Unavailable',
      chargingLabel: 'Unavailable',
      timestampLabel: battery.updatedAt ? formatTimestamp(battery.updatedAt) : '--',
    };
  }
  return {
    statusLabel: 'Supported',
    percentLabel: typeof battery.levelPercent === 'number' ? `${battery.levelPercent}%` : 'Unavailable',
    chargingLabel:
      typeof battery.charging === 'boolean'
        ? battery.charging
          ? 'Charging'
          : 'Not charging'
        : 'Unavailable',
    timestampLabel: battery.updatedAt ? formatTimestamp(battery.updatedAt) : '--',
  };
}

function summarizeConsent(consentRecords = [], hasConsent) {
  const latest = consentRecords[0] || null;
  if (!latest) {
    return {
      statusLabel: hasConsent ? 'Granted' : 'Not granted (Anonymous mode)',
      timestampLabel: '--',
      withdrawalLabel: 'Not applicable',
    };
  }

  const statusMap = {
    granted: 'Granted',
    declined: 'Declined (Opted out)',
    withdrawn: 'Withdrawn',
  };

  return {
    statusLabel: statusMap[latest.consentStatus] || latest.consentStatus,
    timestampLabel: formatTimestamp(latest.consentDate),
    withdrawalLabel: latest.withdrawalDate
      ? `Withdrawn (${formatTimestamp(latest.withdrawalDate)})`
      : 'Active (Not withdrawn)',
  };
}

function formatIpLocationDetails(ipLocation) {
  if (!ipLocation || ipLocation.status === 'not_collected') {
    return {
      cityLabel: 'Not collected',
      stateLabel: 'Not collected',
      countryLabel: 'Not collected',
      sourceLabel: 'Not collected',
      timestampLabel: 'Not collected',
    };
  }
  if (ipLocation.status === 'unavailable') {
    return {
      cityLabel: 'Unavailable',
      stateLabel: 'Unavailable',
      countryLabel: 'Unavailable',
      sourceLabel: ipLocation.source || 'Unavailable',
      timestampLabel: ipLocation.updatedAt ? formatTimestamp(ipLocation.updatedAt) : '--',
    };
  }
  return {
    cityLabel: ipLocation.city || 'Unavailable',
    stateLabel: ipLocation.state || 'Unavailable',
    countryLabel: ipLocation.country || 'Unavailable',
    sourceLabel: ipLocation.source || 'Unavailable',
    timestampLabel: ipLocation.updatedAt ? formatTimestamp(ipLocation.updatedAt) : '--',
  };
}

/**
 * Protected Visitor Details Page (/admin/visitors/:visitorId).
 * Displays accurately categorized device, GPS location, IP location, battery, consent, and event records.
 */
export default function VisitorDetailsPage({ admin }) {
  const { visitorId } = useParams();
  useDocumentMeta({
    title: `Visitor ${visitorId || ''} — Weather Admin`,
    description: 'Private administrator visitor analytics record.',
    noIndex: true,
  });
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [details, setDetails] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadDetails = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }
      setErrorMsg('');

      try {
        const data = await fetchVisitorDetails(visitorId);
        setDetails(data);
      } catch (error) {
        if (error.status === 401) {
          navigate('/admin/login', { replace: true });
          return;
        }
        if (!silent) {
          setErrorMsg(error.message || 'Unable to load visitor details.');
        }
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [visitorId, navigate]
  );

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadDetails({ silent: true });
      }
    }, VISITOR_DETAILS_REFRESH_MS);

    return () => clearInterval(timer);
  }, [loadDetails]);

  const handleLogout = async () => {
    await logoutAdmin();
    navigate('/admin/login', { replace: true });
  };

  const handleDelete = async () => {
    if (!window.confirm(`Permanently delete analytics records for "${visitorId}"?`)) {
      return;
    }
    try {
      await deleteVisitorRecord(visitorId);
      navigate('/admin/dashboard', { replace: true });
    } catch (error) {
      setErrorMsg(error.message || 'Failed to delete visitor record.');
    }
  };

  const visitor = details?.visitor;
  const events = details?.events || [];
  const consentRecords = details?.consentRecords || [];
  const hasConsent = isConsentedVisitor(visitor, consentRecords);
  const batteryDisplay = formatBatteryDetails(visitor?.battery, hasConsent);
  const ipLocationDisplay = formatIpLocationDetails(visitor?.ipLocation);
  const consentSummary = summarizeConsent(consentRecords, hasConsent);
  const browserDisplay =
    visitor?.browserVersion && visitor.browserVersion !== 'Not collected'
      ? `${visitor.browser} ${visitor.browserVersion}`
      : visitor?.browser || 'Unknown';
  const hasCoordinates =
    visitor?.locationPermissionStatus === 'granted' &&
    typeof visitor?.location?.latitude === 'number' &&
    typeof visitor?.location?.longitude === 'number';
  const locFallback =
    visitor?.locationPermissionStatus === 'denied'
      ? 'Permission denied'
      : visitor?.locationPermissionStatus === 'unsupported'
        ? 'Not supported by browser'
        : visitor?.locationPermissionStatus === 'unavailable' ||
            visitor?.locationPermissionStatus === 'timeout'
          ? 'Location unavailable'
          : !hasConsent
            ? 'Not collected (Consent required)'
            : 'Location unavailable';

  return (
    <div className="app-shell">
      <div className="sky-backdrop" aria-hidden="true">
        <div className="sky-orb sky-orb--sun" />
        <div className="sky-orb sky-orb--cloud" />
      </div>

      <div className="container admin-layout">
        <AdminSidebar
          admin={admin}
          theme={theme}
          onToggleTheme={toggleTheme}
          onLogout={handleLogout}
          activeSection="visitors"
        />

        <main className="admin-main">
          <div className="glass-card admin-topbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <Link to="/admin/dashboard" className="btn-pill" style={{ textDecoration: 'none' }}>
                <ArrowLeft size={15} aria-hidden="true" />
                <span>Back to Dashboard</span>
              </Link>
              <div>
                <h1 className="admin-topbar__title" style={{ fontSize: '1.3rem' }}>
                  Visitor Details
                </h1>
                <p className="hero-card__date mono-cell">
                  {visitorId} • Auto-refreshes every 15s
                </p>
              </div>
            </div>

            <div className="admin-topbar__controls">
              <button
                type="button"
                className="btn-pill btn-pill--primary"
                onClick={() => loadDetails()}
                disabled={isLoading || isRefreshing}
              >
                <RefreshCw
                  size={15}
                  className={isLoading || isRefreshing ? 'spin-icon' : ''}
                  aria-hidden="true"
                />
                <span>Refresh</span>
              </button>

              {visitor && (
                <button type="button" className="btn-pill" onClick={handleDelete}>
                  <Trash2 size={15} aria-hidden="true" />
                  <span>Delete Visitor Record</span>
                </button>
              )}
            </div>
          </div>

          {errorMsg && (
            <div className="error-card" role="alert">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <AlertCircle size={18} aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            </div>
          )}

          {isLoading ? (
            <div className="glass-card loading-banner">
              <div className="spinner" aria-hidden="true" />
              <span>Loading visitor profile...</span>
            </div>
          ) : visitor ? (
            <>
              <section className="glass-card section-card" aria-label="Device information">
                <h2 className="section-card__title" style={{ marginBottom: '16px' }}>
                  <ShieldCheck size={20} aria-hidden="true" />
                  <span>Device Information</span>
                </h2>

                <div className="detail-grid">
                  <div className="detail-item">
                    <span className="detail-item__label">Visitor ID</span>
                    <span className="detail-item__value mono-cell">{visitor.visitorId}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">Device Category</span>
                    <span className="detail-item__value">{visitor.deviceCategory}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">Collection Mode</span>
                    <span className="detail-item__value">
                      {hasConsent ? 'Consented (Detailed)' : 'Anonymous (Minimal)'}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">Device Collection Status</span>
                    <span className="detail-item__value">
                      {hasConsent ? 'Successfully collected' : 'Not collected (Consent required)'}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">Browser and Version</span>
                    <span className="detail-item__value">{browserDisplay}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">Operating System</span>
                    <span className="detail-item__value">
                      {formatDetailedField(visitor.operatingSystem, hasConsent)}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">Screen Resolution</span>
                    <span className="detail-item__value">
                      {formatDetailedField(visitor.screenResolution, hasConsent)}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">Browser Language</span>
                    <span className="detail-item__value">
                      {formatDetailedField(visitor.browserLanguage, hasConsent)}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">Device Reading Timestamp</span>
                    <span className="detail-item__value">
                      {visitor.deviceReadingAt
                        ? formatTimestamp(visitor.deviceReadingAt)
                        : hasConsent
                          ? formatTimestamp(visitor.lastVisit)
                          : 'Not collected (Consent required)'}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">First Visit</span>
                    <span className="detail-item__value">{formatTimestamp(visitor.firstVisit)}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">Last Visit</span>
                    <span className="detail-item__value">{formatTimestamp(visitor.lastVisit)}</span>
                  </div>
                </div>
              </section>

              <section className="glass-card section-card" aria-label="GPS location details">
                <h2 className="section-card__title" style={{ marginBottom: '16px' }}>
                  <MapPin size={20} aria-hidden="true" />
                  <span>GPS Location</span>
                </h2>

                <div className="detail-grid">
                  <div className="detail-item">
                    <span className="detail-item__label">Browser Permission Status</span>
                    <span className="detail-item__value">
                      {formatLocationStatusText(visitor.locationPermissionStatus)}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">Latitude</span>
                    <span className="detail-item__value mono-cell">
                      {hasCoordinates ? visitor.location.latitude : locFallback}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">Longitude</span>
                    <span className="detail-item__value mono-cell">
                      {hasCoordinates ? visitor.location.longitude : locFallback}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">Accuracy (Meters)</span>
                    <span className="detail-item__value">
                      {hasCoordinates
                        ? typeof visitor.location.accuracyMeters === 'number'
                          ? `${visitor.location.accuracyMeters} m`
                          : 'Unavailable'
                        : locFallback}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">City</span>
                    <span className="detail-item__value">
                      {hasCoordinates ? visitor.location.city || 'Unavailable' : locFallback}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">State</span>
                    <span className="detail-item__value">
                      {hasCoordinates ? visitor.location.state || 'Unavailable' : locFallback}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">Country</span>
                    <span className="detail-item__value">
                      {hasCoordinates ? visitor.location.country || 'Unavailable' : locFallback}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">Address / Area</span>
                    <span className="detail-item__value">
                      {hasCoordinates ? visitor.location.address || 'Unavailable' : locFallback}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">Last GPS Update Timestamp</span>
                    <span className="detail-item__value">
                      {hasCoordinates
                        ? formatTimestamp(visitor.location.updatedAt)
                        : locFallback}
                    </span>
                  </div>
                </div>
              </section>

              <section className="glass-card section-card" aria-label="IP-based estimated location">
                <h2 className="section-card__title" style={{ marginBottom: '16px' }}>
                  <Globe size={20} aria-hidden="true" />
                  <span>IP Location (Estimated)</span>
                </h2>

                <div className="detail-grid">
                  <div className="detail-item">
                    <span className="detail-item__label">Estimated City</span>
                    <span className="detail-item__value">{ipLocationDisplay.cityLabel}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">State</span>
                    <span className="detail-item__value">{ipLocationDisplay.stateLabel}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">Country</span>
                    <span className="detail-item__value">{ipLocationDisplay.countryLabel}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">Location Source</span>
                    <span className="detail-item__value">{ipLocationDisplay.sourceLabel}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">Last Updated Timestamp</span>
                    <span className="detail-item__value">{ipLocationDisplay.timestampLabel}</span>
                  </div>
                </div>
              </section>

              <section className="glass-card section-card" aria-label="Battery information">
                <h2 className="section-card__title" style={{ marginBottom: '16px' }}>
                  <BatteryCharging size={20} aria-hidden="true" />
                  <span>Battery</span>
                </h2>

                <div className="detail-grid">
                  <div className="detail-item">
                    <span className="detail-item__label">API Support Status</span>
                    <span className="detail-item__value">{batteryDisplay.statusLabel}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">Battery Percentage</span>
                    <span className="detail-item__value">{batteryDisplay.percentLabel}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">Charging Status</span>
                    <span className="detail-item__value">{batteryDisplay.chargingLabel}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">Last Updated Timestamp</span>
                    <span className="detail-item__value">{batteryDisplay.timestampLabel}</span>
                  </div>
                </div>
              </section>

              <section className="glass-card section-card" aria-label="Consent information">
                <h2 className="section-card__title" style={{ marginBottom: '14px' }}>
                  <ShieldCheck size={20} aria-hidden="true" />
                  <span>Consent Information</span>
                </h2>

                <div className="detail-grid" style={{ marginBottom: '18px' }}>
                  <div className="detail-item">
                    <span className="detail-item__label">Consent Status</span>
                    <span className="detail-item__value">{consentSummary.statusLabel}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">Consent Timestamp</span>
                    <span className="detail-item__value">{consentSummary.timestampLabel}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">Withdrawal Status</span>
                    <span className="detail-item__value">{consentSummary.withdrawalLabel}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">Consent Records</span>
                    <span className="detail-item__value">{consentRecords.length}</span>
                  </div>
                </div>

                {consentRecords.length === 0 ? (
                  <p className="hero-card__summary">
                    No explicit consent records stored (visitor is in default anonymous mode).
                  </p>
                ) : (
                  <div className="table-scroll">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Status</th>
                          <th>Policy Version</th>
                          <th>Consent Date</th>
                          <th>Withdrawal Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {consentRecords.map((rec, i) => (
                          <tr key={`${rec.consentDate}-${i}`}>
                            <td>
                              <span className="status-pill">{rec.consentStatus}</span>
                            </td>
                            <td>{rec.policyVersion}</td>
                            <td>{formatTimestamp(rec.consentDate)}</td>
                            <td>{rec.withdrawalDate ? formatTimestamp(rec.withdrawalDate) : '--'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className="glass-card section-card" aria-label="Analytics event history">
                <h2 className="section-card__title" style={{ marginBottom: '14px' }}>
                  <Activity size={20} aria-hidden="true" />
                  <span>Analytics Event History ({events.length})</span>
                </h2>
                {events.length === 0 ? (
                  <p className="hero-card__summary">No analytics events recorded for this visitor.</p>
                ) : (
                  <div className="table-scroll">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Event Type</th>
                          <th>Date &amp; Time</th>
                          <th>Metadata</th>
                        </tr>
                      </thead>
                      <tbody>
                        {events.map((ev, i) => (
                          <tr key={`${ev.eventDate}-${i}`}>
                            <td>
                              <span className="status-pill">{ev.eventType}</span>
                            </td>
                            <td>{formatTimestamp(ev.eventDate)}</td>
                            <td className="mono-cell">
                              {ev.metadata && Object.keys(ev.metadata).length > 0
                                ? JSON.stringify(ev.metadata)
                                : '--'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          ) : null}
        </main>
      </div>
    </div>
  );
}
