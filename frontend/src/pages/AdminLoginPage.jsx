import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { fetchCurrentAdmin, loginAdmin } from '../services/authApi';
import { getPublicSiteUrl, getSiteMode } from '../utils/siteMode';

/**
 * Private Administrator Login Page (/admin/login).
 * Never stores or hardcodes admin credentials in frontend code.
 */
export default function AdminLoginPage() {
  useTheme();
  useDocumentMeta({
    title: 'Admin Sign In — Weather Admin',
    description: 'Private administrator login for Weather analytics.',
    noIndex: true,
  });
  const siteMode = getSiteMode();
  const publicSiteUrl = getPublicSiteUrl();
  const navigate = useNavigate();
  const location = useLocation();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(location.state?.notice || '');

  // If already logged in, redirect straight to dashboard
  useEffect(() => {
    let active = true;
    fetchCurrentAdmin()
      .then(() => {
        if (active) navigate('/admin/dashboard', { replace: true });
      })
      .catch(() => {
        // Stay on login page
      });
    return () => {
      active = false;
    };
  }, [navigate]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const trimmedId = identifier.trim();
    if (!trimmedId || !password) {
      setErrorMsg('Please enter both your username or email and your password.');
      return;
    }

    setErrorMsg('');
    setIsSubmitting(true);

    try {
      await loginAdmin({ identifier: trimmedId, password });
      const target = location.state?.from || '/admin/dashboard';
      navigate(target, { replace: true });
    } catch (error) {
      setErrorMsg(error.message || 'Invalid login credentials.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="app-shell">
      <div className="sky-backdrop" aria-hidden="true">
        <div className="sky-orb sky-orb--sun" />
        <div className="sky-orb sky-orb--cloud" />
      </div>

      <main className="main-content" style={{ paddingTop: '32px' }}>
        <div className="container">
          <div style={{ marginBottom: '20px' }}>
            {siteMode === 'admin' ? (
              <a
                href={publicSiteUrl}
                className="btn-pill"
                style={{ textDecoration: 'none' }}
                rel="noopener noreferrer"
              >
                <ArrowLeft size={16} aria-hidden="true" />
                <span>Public Weather Site</span>
              </a>
            ) : (
              <Link to="/" className="btn-pill" style={{ textDecoration: 'none' }}>
                <ArrowLeft size={16} aria-hidden="true" />
                <span>Back to Weather</span>
              </Link>
            )}
          </div>

          <section className="glass-card admin-auth-card" aria-label="Administrator login">
            <div className="admin-auth-card__header">
              <div className="brand__mark" aria-hidden="true">
                <ShieldCheck size={24} color="#84EBFF" />
              </div>
              <div>
                <h1 className="admin-auth-card__title">Admin Sign In</h1>
                <p className="hero-card__date">Authorized Weather administrators only</p>
              </div>
            </div>

            {errorMsg && (
              <div className="error-card" role="alert" style={{ marginBottom: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <AlertCircle size={18} aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              </div>
            )}

            <form className="admin-auth-form" onSubmit={handleSubmit} noValidate>
              <div className="form-field">
                <label htmlFor="admin-identifier" className="form-field__label">
                  Username or Email
                </label>
                <input
                  id="admin-identifier"
                  type="text"
                  className="form-field__input"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Enter admin username or email"
                  autoComplete="username"
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="admin-password" className="form-field__label">
                  Password
                </label>
                <div className="password-wrap">
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    className="form-field__input form-field__input--password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="btn-pill btn-pill--primary"
                style={{ width: '100%', marginTop: '6px' }}
                disabled={isSubmitting}
              >
                <Lock size={16} aria-hidden="true" />
                <span>{isSubmitting ? 'Signing in...' : 'Sign In to Dashboard'}</span>
              </button>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
