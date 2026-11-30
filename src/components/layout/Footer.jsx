import React from 'react';
import { Link } from 'react-router-dom';

const GithubIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
    <path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z" />
  </svg>
);
const TwitterIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);
const LinkedInIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
  </svg>
);

const SOCIALS = [
  { icon: <TwitterIcon />, href: 'https://x.com/dieumercin21', label: 'X' },
  { icon: <LinkedInIcon />, href: 'https://www.linkedin.com/in/dieu-merci-niyonkuru-7725b1363/', label: 'LinkedIn' },
  { icon: <GithubIcon />, href: 'https://github.com/dieumerci-niyonkuru/remote-team-manager', label: 'GitHub' },
];

const YEAR = new Date().getFullYear();

const FOOTER_COLS = [
  {
    title: 'PRODUCT',
    links: [
      { label: 'Dashboard', to: '/dashboard' },
      { label: 'Projects', to: '/projects' },
      { label: 'Tasks', to: '/tasks' },
      { label: 'Team Chat', to: '/chat' },
      { label: 'Video Calls', to: '/call' },
      { label: 'Voice Calls', to: '/call' },
      { label: 'Threads', to: '/chat' },
      { label: 'File Sharing', to: '/files' },
    ],
  },
  {
    title: 'FEATURES',
    links: [
      { label: 'AI Assistant', to: '/ai' },
      { label: 'OKR Tracking', to: '/okr' },
      { label: 'Advanced Analytics', to: '/analytics' },
      { label: 'Wiki & Docs', to: '/wiki' },
      { label: 'Automations', to: '/automations' },
      { label: 'Calendar', to: '/calendar' },
      { label: 'Activity Feed', to: '/activity' },
      { label: 'Notifications', to: '/notifications' },
    ],
  },
  {
    title: 'SOLUTIONS',
    links: [
      { label: 'Engineering', to: '/projects' },
      { label: 'Product Teams', to: '/okr' },
      { label: 'Marketing', to: '/tasks' },
      { label: 'HR & People', to: '/hr' },
      { label: 'Customer Service', to: '/chat' },
      { label: 'Project Management', to: '/projects' },
      { label: 'Goal Tracking', to: '/okr' },
      { label: 'Workflow Automation', to: '/automations' },
    ],
  },
  {
    title: 'RESOURCES',
    links: [
      { label: 'Workspaces', to: '/workspaces' },
      { label: 'Team Management', to: '/team' },
      { label: 'Integrations', to: '/integrations' },
      { label: 'HR Module', to: '/hr' },
      { label: 'Schedule Planner', to: '/schedule' },
      { label: 'Search', to: '/search' },
      { label: 'Invitations', to: '/invitations' },
      { label: 'Settings', to: '/settings' },
    ],
  },
  {
    title: 'COMPANY',
    links: [
      { label: 'About Us', to: '/about' },
      { label: 'Privacy Policy', to: '/about' },
      { label: 'Terms of Service', to: '/about' },
      { label: 'Contact', to: '/about' },
      { label: 'Careers', to: '/about' },
      { label: 'Open Source', href: 'https://github.com/dieumerci-niyonkuru/remote-team-manager' },
    ],
  },
];

function ScrollToTop() {
  return (
    <button
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      className="ft-scroll-top"
      aria-label="Scroll to top"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 19V5M5 12l7-7 7 7" />
      </svg>
    </button>
  );
}

export default function Footer() {
  return (
    <footer className="ft-root">
      <style>{`
        .ft-root {
          font-family: var(--font-body);
        }

        /* ── Main footer links ── */
        .ft-main {
          background: var(--bg);
          border-top: 1px solid var(--border);
          padding: clamp(40px, 6vw, 72px) clamp(16px, 4vw, 32px) clamp(32px, 4vw, 48px);
        }
        .ft-main-inner {
          max-width: 1200px;
          margin: 0 auto;
          display: flex;
          gap: clamp(24px, 4vw, 48px);
        }

        /* Brand column */
        .ft-brand-col {
          flex: 0 0 220px;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }
        .ft-brand-name {
          font-family: var(--font-display);
          font-size: 22px;
          font-weight: 900;
          letter-spacing: -0.03em;
          color: var(--text);
          line-height: 1;
        }
        .ft-brand-name span {
          color: #0891b2;
        }
        .ft-brand-desc {
          font-size: 13px;
          color: var(--text3);
          line-height: 1.6;
        }
        .ft-brand-socials {
          display: flex;
          gap: 8px;
          margin-top: 8px;
        }

        /* Link columns */
        .ft-cols {
          flex: 1;
          display: grid;
          grid-template-columns: repeat(5, 1fr);
          gap: clamp(16px, 3vw, 32px);
        }
        .ft-col-title {
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          margin: 0 0 16px;
          color: var(--text);
        }
        .ft-col-list {
          list-style: none;
          margin: 0;
          padding: 0;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .ft-col-link {
          color: var(--text3);
          text-decoration: none;
          font-size: 13px;
          font-weight: 500;
          transition: color 0.15s;
          display: inline-block;
        }
        .ft-col-link:hover {
          color: #0891b2;
        }

        /* ── Bottom bar ── */
        .ft-bottom {
          background: var(--bg2);
          border-top: 1px solid var(--border);
        }
        .ft-bottom-inner {
          max-width: 1200px;
          margin: 0 auto;
          padding: 16px clamp(16px, 4vw, 32px);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          flex-wrap: wrap;
        }
        .ft-copyright {
          font-size: 12px;
          color: var(--text3);
        }
        .ft-bottom-links {
          display: flex;
          gap: 20px;
          flex-wrap: wrap;
        }
        .ft-bottom-link {
          color: var(--text3);
          text-decoration: none;
          font-size: 12px;
          font-weight: 500;
          transition: color 0.15s;
        }
        .ft-bottom-link:hover {
          color: #0891b2;
        }
        .ft-bottom-right {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .ft-social {
          width: 34px;
          height: 34px;
          border-radius: 8px;
          background: var(--bg3);
          border: 1px solid var(--border);
          color: var(--text3);
          display: flex;
          align-items: center;
          justify-content: center;
          text-decoration: none;
          transition: all 0.2s;
        }
        .ft-social:hover {
          background: #0891b2;
          color: #fff;
          border-color: #0891b2;
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(8,145,178,0.3);
        }
        .ft-scroll-top {
          width: 34px;
          height: 34px;
          border-radius: 8px;
          background: var(--bg3);
          border: 1px solid var(--border);
          color: var(--text3);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.2s;
        }
        .ft-scroll-top:hover {
          background: #0891b2;
          color: #fff;
          border-color: #0891b2;
          transform: translateY(-2px);
        }

        /* ── Responsive ── */
        @media (max-width: 1024px) {
          .ft-main-inner {
            flex-direction: column;
          }
          .ft-brand-col {
            flex: none;
            flex-direction: row;
            align-items: center;
            gap: 20px;
          }
          .ft-brand-desc { display: none; }
          .ft-cols {
            grid-template-columns: repeat(3, 1fr);
          }
        }
        @media (max-width: 640px) {
          .ft-cols {
            grid-template-columns: repeat(2, 1fr);
            gap: 24px 16px;
          }
          .ft-bottom-inner {
            flex-direction: column;
            text-align: center;
          }
          .ft-bottom-links {
            justify-content: center;
          }
          .ft-bottom-right {
            justify-content: center;
          }
        }
        @media (max-width: 400px) {
          .ft-cols {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      {/* ── Main Footer ── */}
      <div className="ft-main">
        <div className="ft-main-inner">
          <div className="ft-brand-col">
            <div>
              <div className="ft-brand-name">
                Remote<span>Team</span>
              </div>
              <p className="ft-brand-desc">
                The all-in-one workspace for remote teams. Projects, chat, video, wiki, and AI — unified.
              </p>
              <div className="ft-brand-socials">
                {SOCIALS.map(s => (
                  <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label} className="ft-social">
                    {s.icon}
                  </a>
                ))}
              </div>
            </div>
          </div>

          <div className="ft-cols">
            {FOOTER_COLS.map(col => (
              <div key={col.title}>
                <h4 className="ft-col-title">{col.title}</h4>
                <ul className="ft-col-list">
                  {col.links.map(l => (
                    <li key={l.label}>
                      {l.href ? (
                        <a href={l.href} target="_blank" rel="noopener noreferrer" className="ft-col-link">{l.label}</a>
                      ) : (
                        <Link to={l.to} className="ft-col-link">{l.label}</Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Bottom Bar ── */}
      <div className="ft-bottom">
        <div className="ft-bottom-inner">
          <span className="ft-copyright">&copy; {YEAR} RemoteTeam Manager. All rights reserved.</span>
          <div className="ft-bottom-links">
            <Link to="/about" className="ft-bottom-link">Privacy Policy</Link>
            <Link to="/about" className="ft-bottom-link">Terms of Service</Link>
            <Link to="/about" className="ft-bottom-link">Cookie Settings</Link>
            <a href="https://github.com/dieumerci-niyonkuru/remote-team-manager" target="_blank" rel="noopener noreferrer" className="ft-bottom-link">Report an Issue</a>
          </div>
          <div className="ft-bottom-right">
            <ScrollToTop />
          </div>
        </div>
      </div>
    </footer>
  );
}
