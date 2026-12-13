import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import AdminSidebar from '../components/admin/AdminSidebar';
import { useTheme } from '../hooks/useTheme';
import { logoutAdmin } from '../services/authApi';
import { deleteVisitorRecord, fetchVisitorDetails } from '../services/adminApi';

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
  });
}

/**
 * Protected Visitor Details Page (/admin/visitors/:visitorId).
 * Shows only lawfully collected, consented device metadata, consent records, and event timeline.
 */
export default function VisitorDetailsPage({ admin }) {
  const { visitorId } = useParams();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [details, setDetails] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setErrorMsg('');

    fetchVisitorDetails(visitorId)
      .then((data) => {
        if (active) setDetails(data);
      })
      .catch((error) => {
        if (!active) return;
        if (error.status === 401) {
          navigate('/admin/login', { replace: true });
          return;
        }
        setErrorMsg(error.message || 'Unable to load visitor details.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [visitorId, navigate]);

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
                <p className="hero-card__date mono-cell">{visitorId}</p>
              </div>
            </div>

            {visitor && (
              <button type="button" className="btn-pill" onClick={handleDelete}>
                <Trash2 size={15} aria-hidden="true" />
                <span>Delete Visitor Record</span>
              </button>
            )}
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
              <section className="glass-card section-card" aria-label="Visitor device profile">
                <h2 className="section-card__title" style={{ marginBottom: '16px' }}>
                  <ShieldCheck size={20} aria-hidden="true" />
                  <span>Permitted Device &amp; Session Summary</span>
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
                    <span className="detail-item__label">Browser</span>
                    <span className="detail-item__value">{visitor.browser}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">Operating System (Estimate)</span>
                    <span className="detail-item__value">{visitor.operatingSystem}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">Screen Resolution</span>
                    <span className="detail-item__value">{visitor.screenResolution}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">Browser Language</span>
                    <span className="detail-item__value">{visitor.browserLanguage}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-item__label">Location Permission</span>
                    <span className="detail-item__value">{visitor.locationPermissionStatus}</span>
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

              <section className="glass-card section-card" aria-label="Consent history">
                <h2 className="section-card__title" style={{ marginBottom: '14px' }}>
                  <ShieldCheck size={20} aria-hidden="true" />
                  <span>Consent Records ({consentRecords.length})</span>
                </h2>
                {consentRecords.length === 0 ? (
                  <p className="hero-card__summary">No consent records found.</p>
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
