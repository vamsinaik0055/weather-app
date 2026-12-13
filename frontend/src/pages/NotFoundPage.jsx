import React from 'react';
import { Link } from 'react-router-dom';
import { CloudOff } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { getSiteMode } from '../utils/siteMode';

/**
 * Clean 404 Not Found page matching the Weather Blue theme.
 */
export default function NotFoundPage() {
  useTheme();
  useDocumentMeta({
    title: 'Page Not Found — Weather',
    description: 'The requested page does not exist.',
    noIndex: true,
  });
  const isAdminSite = getSiteMode() === 'admin';

  return (
    <div className="app-shell">
      <div className="sky-backdrop" aria-hidden="true">
        <div className="sky-orb sky-orb--sun" />
        <div className="sky-orb sky-orb--cloud" />
      </div>

      <main className="main-content">
        <div className="container">
          <section className="glass-card not-found-card">
            <CloudOff size={48} color="#FFD452" aria-hidden="true" />
            <p className="not-found-card__code">404</p>
            <h1>Page Not Found</h1>
            <p className="hero-card__summary">
              The page you requested does not exist or has moved.
            </p>
            <Link to="/" className="btn-pill btn-pill--primary" style={{ textDecoration: 'none' }}>
              {isAdminSite ? 'Back to Admin Login' : 'Back to Weather Home'}
            </Link>
          </section>
        </div>
      </main>
    </div>
  );
}
