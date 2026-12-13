import React, { useCallback, useEffect, useState } from 'react';
import { Camera, RefreshCw, Send, Square } from 'lucide-react';
import {
  createCameraRequest,
  fetchCameraRequests,
  fetchVisitors,
  stopCameraRequest,
} from '../../services/adminApi';

const STATUS_LABELS = {
  pending: 'Pending',
  accepted: 'Accepted',
  declined: 'Declined',
  stopped: 'Stopped',
  expired: 'Expired',
};

function formatShortDate(iso) {
  if (!iso) return '--';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--';
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/**
 * Private Admin Camera Requests Manager.
 * Allows sending purpose-disclosed camera access requests and ending active sessions.
 */
export default function CameraRequestsSection({ onAuthExpired, initialVisitorId = '' }) {
  const [requests, setRequests] = useState([]);
  const [visitorOptions, setVisitorOptions] = useState([]);
  const [selectedVisitorId, setSelectedVisitorId] = useState(initialVisitorId);
  const [reason, setReason] = useState('Visual local weather verification (no recording/upload)');
  const [expiresInMinutes, setExpiresInMinutes] = useState(5);
  const [statusFilter, setStatusFilter] = useState('All');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (initialVisitorId) {
      setSelectedVisitorId(initialVisitorId);
    }
  }, [initialVisitorId]);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const [reqData, visData] = await Promise.all([
        fetchCameraRequests({ status: statusFilter, limit: 30 }),
        fetchVisitors({ page: 1, limit: 25 }),
      ]);
      setRequests(reqData.requests || []);
      const list = visData.visitors || [];
      setVisitorOptions(list);
      if (!selectedVisitorId && list.length > 0 && !initialVisitorId) {
        setSelectedVisitorId(list[0].visitorId);
      }
    } catch (err) {
      if (err.status === 401) {
        onAuthExpired?.();
        return;
      }
      setErrorMsg(err.message || 'Unable to load camera requests.');
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, selectedVisitorId, initialVisitorId, onAuthExpired]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSendRequest = async (event) => {
    event.preventDefault();
    const targetId = selectedVisitorId.trim();
    const trimmedReason = reason.trim();
    if (!targetId || trimmedReason.length < 3) {
      setErrorMsg('Please select or enter a Visitor ID and a clear reason (3+ characters).');
      return;
    }

    setErrorMsg('');
    setFeedback('');
    setIsSubmitting(true);
    try {
      await createCameraRequest({
        visitorId: targetId,
        reason: trimmedReason,
        expiresInMinutes: Number(expiresInMinutes) || 5,
      });
      setFeedback(`Camera access request sent to visitor ${targetId.slice(0, 12)}...`);
      await loadData();
    } catch (err) {
      if (err.status === 401) {
        onAuthExpired?.();
        return;
      }
      setErrorMsg(err.message || 'Failed to create camera request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEndSession = async (requestId) => {
    setErrorMsg('');
    setFeedback('');
    try {
      await stopCameraRequest(requestId);
      setFeedback('Camera session ended.');
      await loadData();
    } catch (err) {
      if (err.status === 401) {
        onAuthExpired?.();
        return;
      }
      setErrorMsg(err.message || 'Failed to stop camera session.');
    }
  };

  return (
    <section id="camera-requests" className="glass-card section-card" aria-label="Camera Requests">
      <div className="section-card__header">
        <div>
          <h2 className="section-card__title">
            <Camera size={20} aria-hidden="true" />
            <span>Camera Requests</span>
          </h2>
          <p className="section-card__subtitle">
            Send a transparent camera permission request to an active visitor. Visitors must
            explicitly accept and grant browser permission; no images or video are recorded or
            uploaded.
          </p>
        </div>

        <button
          type="button"
          className="btn-pill"
          onClick={loadData}
          disabled={isLoading}
        >
          <RefreshCw size={14} className={isLoading ? 'spin-icon' : ''} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      <form className="camera-admin-form" onSubmit={handleSendRequest}>
        <input
          type="text"
          className="admin-filter-input"
          list="camera-visitor-options"
          value={selectedVisitorId}
          onChange={(e) => setSelectedVisitorId(e.target.value)}
          placeholder="Visitor ID..."
          aria-label="Target Visitor ID"
        />
        <datalist id="camera-visitor-options">
          {visitorOptions.map((v) => (
            <option key={v.visitorId} value={v.visitorId}>
              {v.deviceCategory} • {v.browser}
            </option>
          ))}
        </datalist>

        <input
          type="text"
          className="admin-filter-input camera-admin-form__reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Purpose shown to visitor..."
          maxLength={240}
          aria-label="Camera request reason"
        />

        <select
          className="admin-filter-input"
          value={expiresInMinutes}
          onChange={(e) => setExpiresInMinutes(Number(e.target.value))}
          aria-label="Request expiration minutes"
        >
          <option value={5}>Expires in 5m</option>
          <option value={10}>Expires in 10m</option>
          <option value={15}>Expires in 15m</option>
        </select>

        <button type="submit" className="btn-pill btn-pill--primary" disabled={isSubmitting}>
          <Send size={14} aria-hidden="true" />
          <span>{isSubmitting ? 'Sending...' : 'Request Camera'}</span>
        </button>
      </form>

      <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginTop: '12px', flexWrap: 'wrap' }}>
        <select
          className="admin-filter-input"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter camera requests by status"
        >
          <option value="All">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="accepted">Accepted</option>
          <option value="declined">Declined</option>
          <option value="stopped">Stopped</option>
          <option value="expired">Expired</option>
        </select>
      </div>

      {feedback && (
        <div className="inline-feedback" role="status" style={{ marginTop: '12px' }}>
          <span>{feedback}</span>
          <button type="button" className="inline-feedback__close" onClick={() => setFeedback('')}>
            Dismiss
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="error-card" role="alert" style={{ marginTop: '12px' }}>
          <span>{errorMsg}</span>
        </div>
      )}

      {isLoading ? (
        <div className="chart-empty" style={{ height: '110px', marginTop: '12px' }}>
          Loading camera requests...
        </div>
      ) : requests.length === 0 ? (
        <div className="chart-empty" style={{ height: '110px', marginTop: '12px' }}>
          No camera requests recorded yet.
        </div>
      ) : (
        <div className="table-scroll" style={{ marginTop: '12px' }}>
          <table className="admin-table">
            <thead>
              <tr>
                <th>Visitor ID</th>
                <th>Reason</th>
                <th>Status</th>
                <th>Status Details</th>
                <th>Created</th>
                <th>Expires / Ended</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((req) => (
                <tr key={req.requestId}>
                  <td className="mono-cell">{req.visitorId}</td>
                  <td>{req.reason}</td>
                  <td>
                    <span className={`status-pill status-pill--${req.status}`}>
                      {STATUS_LABELS[req.status] || req.status}
                    </span>
                  </td>
                  <td>{req.statusNote || '--'}</td>
                  <td>{formatShortDate(req.createdAt)}</td>
                  <td>{formatShortDate(req.stoppedAt || req.expiresAt)}</td>
                  <td>
                    {req.status === 'pending' || req.status === 'accepted' ? (
                      <button
                        type="button"
                        className="btn-pill"
                        onClick={() => handleEndSession(req.requestId)}
                      >
                        <Square size={13} aria-hidden="true" />
                        <span>End Session</span>
                      </button>
                    ) : (
                      '--'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
