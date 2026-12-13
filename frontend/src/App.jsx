import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary';
import HomePage from './pages/HomePage';
import ErrorPage from './pages/ErrorPage';
import ProtectedAdminRoute from './components/ProtectedAdminRoute';
import { getRoutesForSiteMode, getSiteMode } from './utils/siteMode';

// Code-split secondary & admin routes so the public weather homepage stays fast
const PrivacyPolicyPage = lazy(() => import('./pages/PrivacyPolicyPage'));
const AdminLoginPage = lazy(() => import('./pages/AdminLoginPage'));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage'));
const VisitorDetailsPage = lazy(() => import('./pages/VisitorDetailsPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

function RouteLoader() {
  return (
    <div className="app-shell">
      <div className="sky-backdrop" aria-hidden="true">
        <div className="sky-orb sky-orb--sun" />
        <div className="sky-orb sky-orb--cloud" />
      </div>
      <main className="main-content" style={{ paddingTop: '60px' }}>
        <div className="container">
          <div className="glass-card loading-banner" style={{ maxWidth: '420px', margin: '0 auto' }}>
            <div className="spinner" aria-hidden="true" />
            <span>Loading page...</span>
          </div>
        </div>
      </main>
    </div>
  );
}

/**
 * Application router wrapped in an ErrorBoundary.
 * Strictly separates public Weather vs. private Admin routes by configured/active domain.
 */
export default function App() {
  const siteMode = getSiteMode();
  const routePolicy = getRoutesForSiteMode(siteMode);

  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Suspense fallback={<RouteLoader />}>
          <Routes>
            {routePolicy.rootBehavior === 'admin_login' ? (
              <Route path="/" element={<AdminLoginPage />} />
            ) : (
              <Route path="/" element={<HomePage />} />
            )}

            <Route path="/privacy" element={<PrivacyPolicyPage />} />
            <Route path="/error" element={<ErrorPage />} />

            {routePolicy.allowAdminRoutes ? (
              <>
                <Route path="/login" element={<Navigate to="/admin/login" replace />} />
                <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
                <Route path="/admin/login" element={<AdminLoginPage />} />
                <Route
                  path="/admin/dashboard"
                  element={
                    <ProtectedAdminRoute>
                      {({ admin }) => <AdminDashboardPage admin={admin} />}
                    </ProtectedAdminRoute>
                  }
                />
                <Route
                  path="/admin/visitors/:visitorId"
                  element={
                    <ProtectedAdminRoute>
                      {({ admin }) => <VisitorDetailsPage admin={admin} />}
                    </ProtectedAdminRoute>
                  }
                />
              </>
            ) : (
              <>
                <Route path="/admin" element={<NotFoundPage />} />
                <Route path="/admin/*" element={<NotFoundPage />} />
              </>
            )}

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
