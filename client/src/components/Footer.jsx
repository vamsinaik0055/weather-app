import React from 'react';

/**
 * Clean public footer — displays only public weather app information and privacy link.
 * Does NOT expose any private admin dashboard links or visitor analytics.
 */
export default function Footer({ onPrivacyClick }) {
  return (
    <footer className="footer">
      <div className="container footer__inner">
        <p>
          <strong>SkyWeather</strong> • Clear forecasts designed for mobile, tablet &amp; desktop.
        </p>
        <div className="footer__links">
          <a
            href="#privacy"
            className="footer__link"
            onClick={(event) => {
              event.preventDefault();
              onPrivacyClick?.();
            }}
          >
            Privacy Policy
          </a>
        </div>
      </div>
    </footer>
  );
}
