import React from 'react';
import { Link } from 'react-router-dom';

/**
 * Clean public footer — displays only Weather info and a link to the Privacy Policy.
 * Keeps ordinary visitors separated from the private admin area.
 */
export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer__inner">
        <p>
          <strong>Weather</strong> • Clean, responsive local forecasts.
        </p>
        <div className="footer__links">
          <Link to="/privacy" className="footer__link">
            Privacy Policy &amp; Analytics Settings
          </Link>
        </div>
      </div>
    </footer>
  );
}
