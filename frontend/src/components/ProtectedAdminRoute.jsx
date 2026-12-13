import React, { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { fetchCurrentAdmin } from '../services/authApi';

/**
 * Protects private /admin/* pages by verifying an active HTTP-only session
 * with the backend before rendering children.
 */
export default function ProtectedAdminRoute({ children }) {
  const location = useLocation();
  const [status, setStatus] = useState('checking'); // 'checking' | 'authenticated' | 'unauthenticated'
  const [admin, setAdmin] = useState(null);
  const [reason, setReason] = useState('');

  useEffect(() => {
    let active = true;

    fetchCurrentAdmin()
      .then((adminUser) => {
        if (!active) return;
        setAdmin(adminUser);
        setStatus('authenticated');
      })
      .catch((error) => {
        if (!active) return;
        setReason(error.code === 'SESSION_EXPIRED' ? error.message : '');
        setStatus('unauthenticated');
      });

    return () => {
      active = false;
    };
  }, [location.pathname]);

  if (status === 'checking') {
    return (
      <div className="app-shell">
        <div className="sky-backdrop" aria-hidden="true">
          <div className="sky-orb sky-orb--sun" />
          <div className="sky-orb sky-orb--cloud" />
        </div>
        <main className="main-content" style={{ paddingTop: '60px' }}>
          <div className="container">
            <div className="glass-card loading-banner" style={{ maxWidth: '460px', margin: '0 auto' }}>
              <div className="spinner" aria-hidden="true" />
              <span>Verifying administrator session...</span>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return (
      <Navigate
        to="/admin/login"
        replace
        state={{ from: location.pathname, notice: reason }}
      />
    );
  }

  return typeof children === 'function' ? children({ admin }) : children;
}
