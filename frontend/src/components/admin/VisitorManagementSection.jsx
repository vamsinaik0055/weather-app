import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import {
  deleteVisitorRecord,
  downloadVisitorsCsv,
  fetchVisitors,
  triggerRetentionCleanup,
} from '../../services/adminApi';

function formatDateCol(isoString) {
  if (!isoString) return '--';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '--';
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function formatTimeCol(isoString) {
  if (!isoString) return '--';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '--';
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

function formatLocationStatusLabel(status) {
  const map = {
    granted: 'Granted',
    denied: 'Denied',
    unavailable: 'Unavailable',
    unsupported: 'Not supported',
    prompt: 'Prompt',
    unknown: 'Unknown',
  };
  return map[status] || 'Unknown';
}

function formatVisitorLocationCell(v) {
  if (v.locationPermissionStatus === 'granted') {
    const place = [v.location?.city, v.location?.state, v.location?.country]
      .filter(Boolean)
      .join(', ');
    if (place) return place;
    if (typeof v.location?.latitude === 'number' && typeof v.location?.longitude === 'number') {
      return `${v.location.latitude.toFixed(3)}, ${v.location.longitude.toFixed(3)}`;
    }
  }
  if (
    v.ipLocation?.status === 'resolved' &&
    (v.ipLocation.city || v.ipLocation.state || v.ipLocation.country)
  ) {
    return `${[v.ipLocation.city, v.ipLocation.state, v.ipLocation.country].filter(Boolean).join(', ')} (IP)`;
  }
  return formatLocationStatusLabel(v.locationPermissionStatus);
}

function formatBatteryCell(vOrBattery) {
  const battery = vOrBattery && 'battery' in vOrBattery ? vOrBattery.battery : vOrBattery;
  if (!battery || battery.status === 'not_collected') {
    return vOrBattery?.collectionMode === 'consented' ? 'Waiting for reading' : 'Consent required';
  }
  if (battery.status === 'not_supported') return 'Not supported';
  if (battery.status === 'supported' && typeof battery.levelPercent === 'number') {
    return `${battery.levelPercent}%${battery.charging ? ' ⚡' : ''}`;
  }
  if (vOrBattery?.collectionMode === 'anonymous') return 'Consent required';
  return 'Provider unavailable';
}

/**
 * Full Visitor Management & Reports table with search, multi-filters,
 * column sorting, pagination, CSV export, retention cleanup, and row deletion.
 */
export default function VisitorManagementSection({
  onAuthExpired,
  onDataChanged,
  refreshTrigger = 0,
}) {
  const [search, setSearch] = useState('');
  const [deviceCategory, setDeviceCategory] = useState('All');
  const [browser, setBrowser] = useState('All');
  const [operatingSystem, setOperatingSystem] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState('lastVisit');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);

  const [visitors, setVisitors] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [filterOptions, setFilterOptions] = useState({ browsers: [], operatingSystems: [] });
  const [isLoading, setIsLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const loadVisitors = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) {
        setIsLoading(true);
      }
      setErrorMessage('');
      try {
        const data = await fetchVisitors({
          search,
          deviceCategory,
          browser,
          operatingSystem,
          startDate,
          endDate,
          sortBy,
          sortOrder,
          page,
          limit: 10,
        });
        setVisitors(data.visitors || []);
        setPagination(data.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
        setFilterOptions(data.filterOptions || { browsers: [], operatingSystems: [] });
      } catch (error) {
        if (error.status === 401) {
          onAuthExpired?.();
          return;
        }
        if (!silent) {
          setErrorMessage(error.message || 'Unable to load visitor records.');
        }
      } finally {
        if (!silent) {
          setIsLoading(false);
        }
      }
    },
    [search, deviceCategory, browser, operatingSystem, startDate, endDate, sortBy, sortOrder, page, onAuthExpired]
  );

  useEffect(() => {
    if (refreshTrigger > 0) {
      loadVisitors({ silent: true });
    }
  }, [refreshTrigger, loadVisitors]);

  useEffect(() => {
    const timer = window.setTimeout(loadVisitors, 200);
    return () => window.clearTimeout(timer);
  }, [loadVisitors]);

  const handleSort = (column) => {
    if (sortBy === column) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(column);
      setSortOrder('asc');
    }
    setPage(1);
  };

  const handleExportCsv = async () => {
    setErrorMessage('');
    setStatusMessage('');
    try {
      await downloadVisitorsCsv({
        search,
        deviceCategory,
        browser,
        operatingSystem,
        startDate,
        endDate,
        sortBy,
        sortOrder,
      });
      setStatusMessage('CSV export downloaded.');
    } catch (error) {
      if (error.status === 401) {
        onAuthExpired?.();
        return;
      }
      setErrorMessage(error.message || 'CSV export failed.');
    }
  };

  const handleDeleteVisitor = async (visitorId) => {
    if (!window.confirm(`Delete analytics records for visitor "${visitorId}"?`)) {
      return;
    }
    setErrorMessage('');
    setStatusMessage('');
    try {
      await deleteVisitorRecord(visitorId);
      setStatusMessage(`Deleted records for ${visitorId}.`);
      await loadVisitors();
      onDataChanged?.();
    } catch (error) {
      setErrorMessage(error.message || 'Failed to delete visitor record.');
    }
  };

  const handleRetentionCleanup = async () => {
    if (!window.confirm('Remove analytics records older than the configured retention period (90 days)?')) {
      return;
    }
    setErrorMessage('');
    setStatusMessage('');
    try {
      const res = await triggerRetentionCleanup();
      setStatusMessage(res.message || 'Retention cleanup completed.');
      await loadVisitors();
      onDataChanged?.();
    } catch (error) {
      setErrorMessage(error.message || 'Retention cleanup failed.');
    }
  };

  return (
    <section id="recent-visitors" className="glass-card section-card" aria-label="Visitor management">
      <div className="section-card__header">
        <div>
          <h2 className="section-card__title">
            <Users size={20} aria-hidden="true" />
            <span>Visitor Records &amp; Reports</span>
          </h2>
          <span className="section-card__subtitle">
            {pagination.total} matching consented records
          </span>
        </div>

        <div className="visitor-toolbar__actions">
          <button type="button" className="btn-pill" onClick={handleRetentionCleanup}>
            <Trash2 size={15} aria-hidden="true" />
            <span>Retention Cleanup</span>
          </button>
          <button type="button" className="btn-pill btn-pill--primary" onClick={handleExportCsv}>
            <Download size={15} aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Search & Multi-Filters */}
      <div className="visitor-filters">
        <div className="visitor-search-box">
          <Search size={15} className="search-form__icon" aria-hidden="true" />
          <input
            type="search"
            className="admin-filter-input admin-filter-input--search"
            placeholder="Search Visitor ID..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            aria-label="Search by Visitor ID"
          />
        </div>

        <select
          className="admin-filter-input"
          value={deviceCategory}
          onChange={(e) => {
            setDeviceCategory(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by device category"
        >
          <option value="All">All Devices</option>
          <option value="Mobile">Mobile</option>
          <option value="Desktop">Desktop</option>
          <option value="Tablet">Tablet</option>
        </select>

        <select
          className="admin-filter-input"
          value={browser}
          onChange={(e) => {
            setBrowser(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by browser"
        >
          <option value="All">All Browsers</option>
          {filterOptions.browsers.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>

        <select
          className="admin-filter-input"
          value={operatingSystem}
          onChange={(e) => {
            setOperatingSystem(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by operating system"
        >
          <option value="All">All OS</option>
          {filterOptions.operatingSystems.map((os) => (
            <option key={os} value={os}>
              {os}
            </option>
          ))}
        </select>

        <input
          type="date"
          className="admin-filter-input"
          value={startDate}
          onChange={(e) => {
            setStartDate(e.target.value);
            setPage(1);
          }}
          aria-label="Filter start date"
        />
        <input
          type="date"
          className="admin-filter-input"
          value={endDate}
          onChange={(e) => {
            setEndDate(e.target.value);
            setPage(1);
          }}
          aria-label="Filter end date"
        />
      </div>

      {statusMessage && (
        <div className="inline-feedback" role="status" style={{ marginTop: '12px' }}>
          <span>{statusMessage}</span>
          <button
            type="button"
            className="inline-feedback__close"
            onClick={() => setStatusMessage('')}
          >
            Dismiss
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="error-card" role="alert" style={{ marginTop: '12px' }}>
          <span>{errorMessage}</span>
        </div>
      )}

      {isLoading ? (
        <div className="chart-empty" style={{ height: '140px', marginTop: '12px' }}>
          Loading visitor records...
        </div>
      ) : visitors.length === 0 ? (
        <div className="chart-empty" style={{ height: '140px', marginTop: '12px' }}>
          No visitor records match the current filters.
        </div>
      ) : (
        <div className="table-scroll" style={{ marginTop: '12px' }}>
          <table className="admin-table">
            <thead>
              <tr>
                <th>
                  <button type="button" className="sort-btn" onClick={() => handleSort('visitorId')}>
                    <span>Visitor ID</span>
                    <ArrowUpDown size={13} />
                  </button>
                </th>
                <th>
                  <button type="button" className="sort-btn" onClick={() => handleSort('deviceCategory')}>
                    <span>Device</span>
                    <ArrowUpDown size={13} />
                  </button>
                </th>
                <th>
                  <button type="button" className="sort-btn" onClick={() => handleSort('browser')}>
                    <span>Browser</span>
                    <ArrowUpDown size={13} />
                  </button>
                </th>
                <th>
                  <button type="button" className="sort-btn" onClick={() => handleSort('operatingSystem')}>
                    <span>OS</span>
                    <ArrowUpDown size={13} />
                  </button>
                </th>
                <th>Screen</th>
                <th>
                  <button type="button" className="sort-btn" onClick={() => handleSort('lastVisit')}>
                    <span>Visit Date</span>
                    <ArrowUpDown size={13} />
                  </button>
                </th>
                <th>Visit Time</th>
                <th>Location</th>
                <th>Battery</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visitors.map((v) => (
                <tr key={v.visitorId}>
                  <td className="mono-cell">{v.visitorId}</td>
                  <td>{v.deviceCategory}</td>
                  <td>
                    {v.browserVersion && v.browserVersion !== 'Not collected'
                      ? `${v.browser} ${v.browserVersion}`
                      : v.browser}
                  </td>
                  <td>
                    {v.collectionMode === 'anonymous' && v.operatingSystem === 'Unknown'
                      ? 'Not collected'
                      : v.operatingSystem}
                  </td>
                  <td>
                    {v.collectionMode === 'anonymous' && v.screenResolution === 'Not supported'
                      ? 'Not collected'
                      : v.screenResolution}
                  </td>
                  <td>{formatDateCol(v.lastVisit)}</td>
                  <td>{formatTimeCol(v.lastVisit)}</td>
                  <td>
                    <span className="status-pill" title={v.location?.address || ''}>
                      {formatVisitorLocationCell(v)}
                    </span>
                  </td>
                  <td>
                    <span className="status-pill">{formatBatteryCell(v)}</span>
                  </td>
                  <td>
                    <div className="table-actions">
                      <Link
                        to={`/admin/visitors/${encodeURIComponent(v.visitorId)}`}
                        className="action-icon-btn"
                        title="View visitor details"
                      >
                        <Eye size={15} />
                      </Link>
                      <button
                        type="button"
                        className="action-icon-btn action-icon-btn--danger"
                        onClick={() => handleDeleteVisitor(v.visitorId)}
                        title="Delete visitor records"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      <div className="pagination-bar">
        <span className="section-card__subtitle">
          Page {pagination.page} of {pagination.totalPages}
        </span>
        <div className="pagination-bar__btns">
          <button
            type="button"
            className="btn-pill"
            disabled={pagination.page <= 1 || isLoading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft size={15} />
            <span>Previous</span>
          </button>
          <button
            type="button"
            className="btn-pill"
            disabled={pagination.page >= pagination.totalPages || isLoading}
            onClick={() => setPage((p) => p + 1)}
          >
            <span>Next</span>
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </section>
  );
}
