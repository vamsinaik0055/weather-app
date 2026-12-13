import React from 'react';
import { Link } from 'react-router-dom';
import { getPublicSiteUrl, getSiteMode } from '../../utils/siteMode';
import {
  BarChart3,
  Camera,
  CloudSun,
  LayoutDashboard,
  LogOut,
  Moon,
  Shield,
  Sun,
  Users,
} from 'lucide-react';

/**
 * Modern collapsible sidebar for the private Weather Admin Dashboard.
 */
export default function AdminSidebar({
  admin,
  theme,
  onToggleTheme,
  onLogout,
  activeSection = 'overview',
}) {
  return (
    <aside className="admin-sidebar glass-card" aria-label="Admin navigation">
      <div className="admin-sidebar__brand">
        <div className="brand__mark" aria-hidden="true">
          <CloudSun size={22} color="#FFD452" />
        </div>
        <div>
          <p className="brand__name" style={{ fontSize: '1.1rem' }}>
            Weather Admin
          </p>
          <p className="brand__tag">{admin?.username || 'Administrator'}</p>
        </div>
      </div>

      <nav className="admin-sidebar__nav">
        <a
          href="#overview"
          className={`sidebar-link ${activeSection === 'overview' ? 'sidebar-link--active' : ''}`}
        >
          <LayoutDashboard size={17} aria-hidden="true" />
          <span>Overview</span>
        </a>
        <a href="#charts" className="sidebar-link">
          <BarChart3 size={17} aria-hidden="true" />
          <span>Analytics Charts</span>
        </a>
        <a href="#recent-visitors" className="sidebar-link">
          <Users size={17} aria-hidden="true" />
          <span>Recent Visitors</span>
        </a>
        <a href="#camera-requests" className="sidebar-link">
          <Camera size={17} aria-hidden="true" />
          <span>Camera Requests</span>
        </a>
        {getSiteMode() === 'admin' ? (
          <a
            href={getPublicSiteUrl()}
            className="sidebar-link"
            target="_blank"
            rel="noopener noreferrer"
          >
            <CloudSun size={17} aria-hidden="true" />
            <span>Public Weather</span>
          </a>
        ) : (
          <Link to="/" className="sidebar-link">
            <CloudSun size={17} aria-hidden="true" />
            <span>Public Weather</span>
          </Link>
        )}
        <Link to="/privacy" className="sidebar-link">
          <Shield size={17} aria-hidden="true" />
          <span>Privacy Policy</span>
        </Link>
      </nav>

      <div className="admin-sidebar__footer">
        <button type="button" className="btn-pill" onClick={onToggleTheme} style={{ width: '100%' }}>
          {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
          <span>{theme === 'light' ? 'Dark Mode' : 'Light Mode'}</span>
        </button>

        <button
          type="button"
          className="btn-pill btn-pill--primary"
          onClick={onLogout}
          style={{ width: '100%' }}
        >
          <LogOut size={16} aria-hidden="true" />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
}
