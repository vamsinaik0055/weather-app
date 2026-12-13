import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  Monitor,
  RefreshCw,
  Search,
  Smartphone,
  Tablet,
  TrendingUp,
  Users,
} from 'lucide-react';
import AdminSidebar from '../components/admin/AdminSidebar';
import DashboardCharts from '../components/admin/DashboardCharts';
import VisitorManagementSection from '../components/admin/VisitorManagementSection';
import CameraRequestsSection from '../components/admin/CameraRequestsSection';
import { useTheme } from '../hooks/useTheme';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { logoutAdmin } from '../services/authApi';
import { fetchDashboardStats } from '../services/adminApi';

const DASHBOARD_AUTO_REFRESH_MS = 30_000;

function KpiCard({ icon: Icon, label, value }) {
  return (
    <article className="glass-card kpi-card">
      <div className="kpi-card__top">
        <span className="kpi-card__label">{label}</span>
        <Icon size={18} color="#84EBFF" aria-hidden="true" />
      </div>
      <p className="kpi-card__value">{value ?? 0}</p>
    </article>
  );
}

/**
 * Protected Private Admin Dashboard (/admin/dashboard).
 * Displays real MongoDB visitor KPIs, Recharts analytics charts, and recent visitors.
 */
export default function AdminDashboardPage({ admin }) {
  useDocumentMeta({
    title: 'Admin Dashboard — Weather Admin',
    description: 'Private Weather analytics dashboard.',
    noIndex: true,
  });
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [range, setRange] = useState('30d');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [stats, setStats] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  const loadStats = useCallback(
    async ({ silent = false } = {}) => {
      setErrorMsg('');
      if (!silent) {
        setIsLoading(true);
      }
      try {
        const data = await fetchDashboardStats({ range, startDate, endDate });
        setStats(data);
      } catch (error) {
        if (error.status === 401) {
          navigate('/admin/login', { replace: true });
          return;
        }
        if (!silent) {
          setErrorMsg(error.message || 'Failed to load dashboard data.');
        }
      } finally {
        if (!silent) {
          setIsLoading(false);
        }
      }
    },
    [range, startDate, endDate, navigate]
  );

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadStats({ silent: true });
        setRefreshTick((tick) => tick + 1);
      }
    }, DASHBOARD_AUTO_REFRESH_MS);

    return () => clearInterval(timer);
  }, [loadStats]);

  const handleLogout = async () => {
    await logoutAdmin();
    navigate('/admin/login', { replace: true });
  };

  const summary = stats?.summary || {};
  const recentVisitors = stats?.recentVisitors || [];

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
        />

        <main className="admin-main">
          <header id="overview" className="glass-card admin-topbar">
            <div>
              <h1 className="admin-topbar__title">Analytics Overview</h1>
              <p className="hero-card__date">
                Privacy-compliant consented visitor statistics from MongoDB
              </p>
            </div>

            <div className="admin-topbar__controls">
              <div className="unit-toggle" role="group" aria-label="Date range presets">
                {['7d', '30d', '90d'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className={`unit-toggle__btn ${
                      range === preset && !startDate ? 'unit-toggle__btn--active' : ''
                    }`}
                    onClick={() => {
                      setStartDate('');
                      setEndDate('');
                      setRange(preset);
                    }}
                  >
                    {preset.toUpperCase()}
                  </button>
                ))}
              </div>

              <input
                type="date"
                className="admin-date-input"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                aria-label="Start date"
              />
              <input
                type="date"
                className="admin-date-input"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                aria-label="End date"
              />

              <button
                type="button"
                className="btn-pill btn-pill--primary"
                onClick={() => {
                  loadStats();
                  setRefreshTick((tick) => tick + 1);
                }}
                disabled={isLoading}
              >
                <RefreshCw
                  size={15}
                  className={isLoading ? 'spin-icon' : ''}
                  aria-hidden="true"
                />
                <span>Refresh</span>
              </button>
            </div>
          </header>

          {errorMsg && (
            <div className="error-card" role="alert">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <AlertCircle size={18} aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
              <button type="button" className="btn-pill" onClick={() => loadStats()}>
                Retry
              </button>
            </div>
          )}

          {isLoading && !stats ? (
            <div className="glass-card loading-banner">
              <div className="spinner" aria-hidden="true" />
              <span>Loading real-time analytics from MongoDB...</span>
            </div>
          ) : (
            <>
              {/* 8 Summary KPI Cards */}
              <section className="kpi-grid" aria-label="Dashboard summary statistics">
                <KpiCard icon={Users} label="Total Visitors" value={summary.totalVisitors} />
                <KpiCard icon={Calendar} label="Visitors Today" value={summary.visitorsToday} />
                <KpiCard icon={TrendingUp} label="Visitors This Week" value={summary.visitorsThisWeek} />
                <KpiCard icon={TrendingUp} label="Visitors This Month" value={summary.visitorsThisMonth} />
                <KpiCard icon={Smartphone} label="Mobile Visitors" value={summary.mobileVisitors} />
                <KpiCard icon={Monitor} label="Desktop Visitors" value={summary.desktopVisitors} />
                <KpiCard icon={Tablet} label="Tablet Visitors" value={summary.tabletVisitors} />
                <KpiCard icon={Search} label="Total City Searches" value={summary.totalWeatherSearches} />
              </section>

              {/* Recharts Visualizations */}
              <DashboardCharts charts={stats?.charts} />

              {/* Full Visitor Management, Filtering, Sorting, Pagination & CSV Export */}
              <VisitorManagementSection
                onAuthExpired={() => navigate('/admin/login', { replace: true })}
                onDataChanged={loadStats}
                refreshTrigger={refreshTick}
              />

              {/* Private Camera Requests Section */}
              <CameraRequestsSection
                onAuthExpired={() => navigate('/admin/login', { replace: true })}
              />
            </>
          )}
        </main>
      </div>
    </div>
  );
}
