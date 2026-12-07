import type * as React from 'react';
import { useEffect, useState } from 'react';
import { RefreshCw, Clock3 } from 'lucide-react';
import './maintenance.css';

/** Drawn in code (no image file): a "final UI" window being uploaded, gears, a wrench and a cone. */
const Illustration: React.FC = () => (
  <svg className="mt-art" viewBox="0 0 520 340" role="img" aria-label="Site under maintenance" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="260" cy="312" rx="205" ry="14" className="mt-shadow" />

    {/* big gear */}
    <g transform="translate(432 92)">
      <g className="mt-gear mt-gear-a">
        <circle r="40" className="mt-gear-teeth" strokeWidth="14" strokeDasharray="15.7 15.7" fill="none" />
        <circle r="38" className="mt-gear-body" />
        <circle r="13" className="mt-gear-hole" />
      </g>
    </g>
    {/* small gear */}
    <g transform="translate(378 46)">
      <g className="mt-gear mt-gear-b">
        <circle r="24" className="mt-gear-teeth mt-gear-teeth-2" strokeWidth="10" strokeDasharray="9.4 9.4" fill="none" />
        <circle r="22" className="mt-gear-body mt-gear-body-2" />
        <circle r="8" className="mt-gear-hole" />
      </g>
    </g>

    {/* browser window = the final UI being uploaded */}
    <g className="mt-window">
      <rect x="62" y="64" width="324" height="216" rx="18" className="mt-win" />
      <path d="M62 82a18 18 0 0 1 18-18h288a18 18 0 0 1 18 18v22H62z" className="mt-win-bar" />
      <circle cx="84" cy="84" r="5" fill="#f87171" />
      <circle cx="102" cy="84" r="5" fill="#fbbf24" />
      <circle cx="120" cy="84" r="5" fill="#34d399" />

      {/* logo drop */}
      <path d="M118 128c-10 12-16 20-16 29a16 16 0 0 0 32 0c0-9-6-17-16-29z" className="mt-drop" />
      <rect x="146" y="132" width="110" height="12" rx="6" className="mt-skel mt-skel-1" />
      <rect x="146" y="152" width="70" height="10" rx="5" className="mt-skel mt-skel-2" />

      <rect x="86" y="186" width="136" height="48" rx="12" className="mt-skel mt-skel-3" />
      <rect x="232" y="186" width="136" height="48" rx="12" className="mt-skel mt-skel-4" />

      {/* upload progress */}
      <rect x="86" y="250" width="282" height="10" rx="5" className="mt-track" />
      <rect x="86" y="250" width="282" height="10" rx="5" className="mt-progress" />
    </g>

    {/* upload arrow badge */}
    <g className="mt-badge" transform="translate(372 244)">
      <circle r="26" className="mt-badge-bg" />
      <path d="M0 12V-10M-10 0L0 -10L10 0" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </g>

    {/* wrench */}
    <g className="mt-wrench" transform="translate(448 232) rotate(-38)">
      <rect x="-7" y="-4" width="14" height="86" rx="7" className="mt-tool" />
      <path d="M-20 -52a22 22 0 0 1 14-20v22h12v-22a22 22 0 0 1 14 20c0 10-6 20-20 24-14-4-20-14-20-24z" className="mt-tool" transform="translate(0 20)" />
    </g>

    {/* cone */}
    <g transform="translate(36 236)">
      <path d="M22 0h12l18 62H4z" className="mt-cone" />
      <path d="M13 32h30l3 10H10z" fill="#fff" />
      <rect x="-4" y="60" width="64" height="10" rx="4" className="mt-cone-base" />
    </g>
  </svg>
);

/** how long the site is closed, shown on the page - change it here */
const DOWNTIME = '1 hour';

interface Props {
  /** re-checks the server; true = it is back (this page then goes away by itself) */
  onCheck?: () => Promise<boolean>;
}

const Maintenance: React.FC<Props> = ({ onCheck }) => {
  const [checking, setChecking] = useState(false);
  const [stillDown, setStillDown] = useState(false);

  useEffect(() => {
    const prev = document.title;
    document.title = 'MilkShell – Under maintenance';
    return () => {
      document.title = prev;
    };
  }, []);

  const check = async () => {
    if (!onCheck) {
      window.location.reload();
      return;
    }
    setChecking(true);
    setStillDown(false);
    const ok = await onCheck();
    setChecking(false);
    if (!ok) setStillDown(true);
  };

  return (
    <main className="mt-page" lang="en">
      <div className="mt-card">
        <div className="mt-brand">
          <span className="mt-logo" aria-hidden>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="#fff">
              <path d="M12 2.5c-3.6 4.2-6 7.2-6 10.6a6 6 0 0 0 12 0c0-3.4-2.4-6.4-6-10.6z" />
            </svg>
          </span>
          <span className="mt-brand-name">
            Milk<b>Shell</b>
          </span>
        </div>

        <div className="mt-grid">
          <div className="mt-art-wrap">
            <Illustration />
          </div>

          <div className="mt-copy">
            <span className="mt-pill">
              <i aria-hidden /> Maintenance in progress
            </span>
            <h1>We’ll be back shortly</h1>
            <p className="mt-body">Maintenance work is in progress. The site will be closed for about {DOWNTIME}.</p>

            <p className="mt-note">
              <Clock3 size={18} aria-hidden />
              <span>The site will be live again in about {DOWNTIME}. Please refresh this page and check again after that.</span>
            </p>

            <div className="mt-actions" role="status" aria-live="polite">
              <button type="button" className="mt-btn" onClick={check} disabled={checking}>
                <RefreshCw size={16} aria-hidden className={checking ? 'mt-spin' : ''} /> {checking ? 'Checking…' : 'Check again'}
              </button>
              {stillDown && <span className="mt-thanks">Still under maintenance. Please try again shortly.</span>}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
};

export default Maintenance;
