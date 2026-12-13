import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { getSiteMode } from '../utils/siteMode';

/**
 * Friendly Error Page matching the Weather Blue theme.
 */
export default function ErrorPage({ message, onReset }) {
  useTheme();
  useDocumentMeta({
    title: 'Error — Weather',
    description: 'An unexpected page error occurred.',
    noIndex: true,
  });
  const isAdminSite = getSiteMode() === 'admin';

  const handleReload = () => {
    if (onReset) {
      onReset();
    } else {
      window.location.href = '/';
    }
  };

  return (
    <div className="app-shell">
      <div className="sky-backdrop" aria-hidden="true">
        <div className="sky-orb sky-orb--sun" />
        <div className="sky-orb sky-orb--cloud" />
      </div>

      <main className="main-content">
        <div className="container">
          <section className="glass-card not-found-card" role="alert">
            <AlertTriangle size={48} color="#FCD34D" aria-hidden="true" />
            <h1>Something Went Wrong</h1>
            <p className="hero-card__summary">
              {message ||
                'An unexpected error occurred while rendering this page. Please try reloading or returning home.'}
            </p>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
              <button type="button" className="btn-pill btn-pill--primary" onClick={handleReload}>
                <RefreshCw size={15} aria-hidden="true" />
                <span>Reload</span>
              </button>
              <Link to="/" className="btn-pill" style={{ textDecoration: 'none' }}>
                {isAdminSite ? 'Back to Admin Home' : 'Back to Weather Home'}
              </Link>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
