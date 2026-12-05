import React, { useState, useEffect } from 'react';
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

const MailIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>
  </svg>
);
const PhoneIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
  </svg>
);

const SOCIALS = [
  { icon: <GithubIcon />, href: 'https://github.com/dieumerci-niyonkuru', label: 'GitHub', color: '#181717' },
  { icon: <LinkedInIcon />, href: 'https://www.linkedin.com/in/dieu-merci-niyonkuru-7725b1363/', label: 'LinkedIn', color: '#0A66C2' },
  { icon: <TwitterIcon />, href: 'https://x.com/dieumercin21', label: 'X', color: '#000000' },
  { icon: <MailIcon />, href: 'mailto:dieumercin21@gmail.com', label: 'Email', color: '#EA4335' },
  { icon: <PhoneIcon />, href: 'tel:+250793516483', label: 'Phone', color: '#25D366' },
];

const YEAR = new Date().getFullYear();

const WHY_LINKS = [
  { label: 'RemoTeam vs. Email', to: '/about' },
  { label: 'RemoTeam vs. Slack', to: '/about' },
  { label: 'Enterprise', to: '/about' },
  { label: 'Small Business', to: '/about' },
  { label: 'Productivity', to: '/about' },
  { label: 'Task Management', to: '/tasks' },
  { label: 'Scale', to: '/about' },
  { label: 'Trust', to: '/about' },
];

const FOOTER_COLS = [
  {
    title: 'PRODUCT',
    links: [
      { label: 'Watch Demo', to: '/login' },
      { label: 'Pricing', to: '/' },
      { label: 'Paid vs. Free', to: '/' },
      { label: 'Accessibility', to: '/about' },
      { label: 'Featured Releases', to: '/changelog' },
      { label: 'Changelog', to: '/changelog' },
      { label: 'Status', to: '/status' },
    ],
  },
  {
    title: 'FEATURES',
    links: [
      { label: 'Channels', to: '/chat' },
      { label: 'Video & Huddles', to: '/call' },
      { label: 'Workflow Builder', to: '/workflow-builder' },
      { label: 'Messaging', to: '/chat' },
      { label: 'Whiteboard', to: '/whiteboard' },
      { label: 'Wiki & Docs', to: '/wiki' },
      { label: 'AI Assistant', to: '/ai' },
      { label: 'Automations', to: '/automations' },
      { label: 'File Sharing', to: '/files' },
      { label: 'Enterprise Search', to: '/search' },
      { label: 'Security', to: '/about' },
      { label: 'See all features', to: '/' },
    ],
  },
  {
    title: 'SOLUTIONS',
    links: [
      { label: 'Engineering', to: '/projects' },
      { label: 'IT', to: '/service-desk' },
      { label: 'Customer Service', to: '/service-desk' },
      { label: 'Sales', to: '/clients' },
      { label: 'Project Management', to: '/projects' },
      { label: 'Marketing', to: '/tasks' },
      { label: 'HR & People', to: '/hr' },
      { label: 'Technology', to: '/about' },
      { label: 'Financial Services', to: '/invoices' },
      { label: 'Education', to: '/learning' },
      { label: 'Health & Life Sciences', to: '/about' },
      { label: 'See all solutions', to: '/about' },
    ],
  },
  {
    title: 'RESOURCES',
    links: [
      { label: 'Help Center', to: '/about' },
      { label: 'What\'s New', to: '/changelog' },
      { label: 'Resources Library', to: '/wiki' },
      { label: 'Blog', to: '/about' },
      { label: 'Community', to: '/about' },
      { label: 'Customer Stories', to: '/about' },
      { label: 'Events', to: '/calendar' },
      { label: 'Developers', href: 'https://github.com/dieumerci-niyonkuru/remote-team-manager' },
      { label: 'Partner Program', to: '/about' },
    ],
  },
  {
    title: 'COMPANY',
    links: [
      { label: 'About Us', to: '/about' },
      { label: 'News', to: '/about' },
      { label: 'Media Kit', to: '/about' },
      { label: 'Brand Center', to: '/about' },
      { label: 'Careers', to: '/about' },
      { label: 'Engineering Blog', to: '/about' },
      { label: 'Design Blog', to: '/about' },
      { label: 'Contact Us', to: '/about' },
    ],
  },
];

const FT_REGIONS = [
  { title: 'AMERICAS', items: [
    { code: 'es', cc: 'MX', name: 'Latinoamérica (español)' },
    { code: 'pt', cc: 'BR', name: 'Brasil (português)' },
    { code: 'en', cc: 'US', name: 'United States (English)' },
  ]},
  { title: 'EUROPE', items: [
    { code: 'de', cc: 'DE', name: 'Deutschland (Deutsch)' },
    { code: 'es', cc: 'ES', name: 'España (español)' },
    { code: 'fr', cc: 'FR', name: 'France (français)' },
    { code: 'it', cc: 'IT', name: 'Italia (italiano)' },
    { code: 'en', cc: 'GB', name: 'United Kingdom (English)' },
    { code: 'nl', cc: 'NL', name: 'Nederland (Nederlands)' },
    { code: 'pl', cc: 'PL', name: 'Polska (Polski)' },
    { code: 'ru', cc: 'RU', name: 'Россия (Русский)' },
    { code: 'tr', cc: 'TR', name: 'Türkiye (Türkçe)' },
  ]},
  { title: 'AFRICA', items: [
    { code: 'rw', cc: 'RW', name: 'Rwanda (Kinyarwanda)' },
    { code: 'sw', cc: 'KE', name: 'Kenya (Kiswahili)' },
    { code: 'fr', cc: 'CD', name: 'Congo (RDC) (français)' },
    { code: 'en', cc: 'NG', name: 'Nigeria (English)' },
    { code: 'en', cc: 'ZA', name: 'South Africa (English)' },
    { code: 'ar', cc: 'EG', name: 'مصر (العربية)' },
  ]},
  { title: 'ASIA PACIFIC', items: [
    { code: 'zh-CN', cc: 'CN', name: '简体中文' },
    { code: 'zh-TW', cc: 'TW', name: '繁體中文' },
    { code: 'hi', cc: 'IN', name: 'India (English)' },
    { code: 'ja', cc: 'JP', name: '日本 (日本語)' },
    { code: 'ko', cc: 'KR', name: '대한민국 (한국어)' },
    { code: 'vi', cc: 'VN', name: 'Việt Nam (Tiếng Việt)' },
    { code: 'th', cc: 'TH', name: 'ไทย' },
    { code: 'id', cc: 'ID', name: 'Indonesia (Bahasa)' },
  ]},
];

const FT_ALL = FT_REGIONS.flatMap(r => r.items);

function FooterLangPicker() {
  const [open, setOpen] = useState(false);
  const [currentCC, setCurrentCC] = useState(() => {
    try { return localStorage.getItem('rtm-region') || 'US'; } catch { return 'US'; }
  });
  useEffect(() => {
    if (!open) return;
    const h = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [open]);

  const select = (item) => {
    try { localStorage.setItem('rtm-region', item.cc); } catch {}
    setCurrentCC(item.cc);
    if (item.code === 'en') {
      document.cookie = 'googtrans=; path=/; expires=Thu, 01 Jan 1970 00:00:00 UTC';
      document.cookie = 'googtrans=; path=/; domain=.' + window.location.hostname + '; expires=Thu, 01 Jan 1970 00:00:00 UTC';
      window.location.reload();
    } else {
      const el = document.querySelector('#google_translate_element select');
      if (el) { el.value = item.code; el.dispatchEvent(new Event('change')); }
    }
    setOpen(false);
  };

  return (
    <div className="notranslate">
      <button onClick={() => setOpen(v => !v)} className="ft-lang-btn">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"/></svg>
        Select Region
      </button>
      {open && (
        <>
          <div className="gt-region-backdrop" onClick={() => setOpen(false)} />
          <div className="gt-region-panel">
            <button className="gt-region-close" onClick={() => setOpen(false)}>&times;</button>
            <div className="gt-region-header">
              <h3>Change Region</h3>
              <p>Selecting a different region will change the language and content of remoteam.app.</p>
            </div>
            <div className="gt-region-grid">
              {FT_REGIONS.map(region => (
                <div key={region.title}>
                  <div className="gt-region-title">{region.title}</div>
                  {region.items.map((item, idx) => (
                    <button key={item.name + idx}
                      className={`gt-region-item${currentCC === item.cc ? ' gt-region-active' : ''}`}
                      onClick={() => select(item)}>
                      <span className="gt-cc">{item.cc}</span>
                      <span>{item.name}</span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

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
          max-width: 1280px;
          margin: 0 auto;
          display: flex;
          gap: clamp(24px, 4vw, 48px);
        }

        /* Left column (brand + why) */
        .ft-left-col {
          flex: 0 0 200px;
          display: flex;
          flex-direction: column;
          gap: 32px;
        }
        .ft-why-col {
          display: flex;
          flex-direction: column;
        }
        .ft-brand-col {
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
          color: #1976D2;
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
          color: #1976D2;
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
          color: #1976D2;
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
          background: color-mix(in srgb, var(--ft-sc, #1976D2) 8%, var(--bg3));
          border: 1px solid color-mix(in srgb, var(--ft-sc, #1976D2) 15%, var(--border));
          color: var(--ft-sc, #1976D2);
          display: flex;
          align-items: center;
          justify-content: center;
          text-decoration: none;
          transition: all 0.25s;
        }
        .ft-social:hover {
          background: var(--ft-sc, #1976D2);
          color: #fff;
          border-color: var(--ft-sc, #1976D2);
          transform: translateY(-2px);
          box-shadow: 0 4px 12px color-mix(in srgb, var(--ft-sc, #1976D2) 35%, transparent);
        }
        .ft-lang-btn {
          display: flex;
          align-items: center;
          gap: 6px;
          background: var(--bg3);
          border: 1px solid var(--border);
          border-radius: 8px;
          padding: 7px 14px;
          font-size: 12px;
          font-weight: 600;
          color: var(--text3);
          cursor: pointer;
          font-family: inherit;
          transition: all 0.2s;
          white-space: nowrap;
        }
        .ft-lang-btn:hover {
          border-color: #1976D2;
          color: #1976D2;
        }
        /* Footer uses shared .gt-region-* classes from index.html */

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
          background: #1976D2;
          color: #fff;
          border-color: #1976D2;
          transform: translateY(-2px);
        }

        /* ── Responsive ── */
        @media (max-width: 1024px) {
          .ft-main-inner {
            flex-direction: column;
          }
          .ft-left-col {
            flex: none;
            flex-direction: row;
            align-items: flex-start;
            gap: 40px;
          }
          .ft-brand-desc { display: none; }
          .ft-cols {
            grid-template-columns: repeat(3, 1fr);
          }
        }
        @media (max-width: 640px) {
          .ft-left-col {
            flex-direction: column;
            gap: 24px;
          }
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
          <div className="ft-left-col">
            <div className="ft-brand-col">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
                <img src="/remoteteam-logo.png" alt="RemoTeam" style={{ width: 36, height: 36, borderRadius: '50%', objectFit: 'cover' }} />
                <div className="ft-brand-name">
                  Remo<span>Team</span>
                </div>
              </div>
              <p className="ft-brand-desc">
                The all-in-one workspace for remote teams. Projects, chat, video, wiki, and AI — unified.
              </p>
              <div className="ft-brand-socials">
                {SOCIALS.map(s => (
                  <a key={s.label} href={s.href} target={s.href.startsWith('mailto:') || s.href.startsWith('tel:') ? undefined : '_blank'} rel="noopener noreferrer" aria-label={s.label} className="ft-social" style={{ '--ft-sc': s.color }}>
                    {s.icon}
                  </a>
                ))}
              </div>
            </div>
            <div className="ft-why-col">
              <h4 className="ft-col-title">WHY REMOTEAM?</h4>
              <ul className="ft-col-list">
                {WHY_LINKS.map(l => (
                  <li key={l.label}>
                    <Link to={l.to} className="ft-col-link">{l.label}</Link>
                  </li>
                ))}
              </ul>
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
          <span className="ft-copyright">&copy; {YEAR} RemoTeam. All rights reserved.</span>
          <div className="ft-bottom-links">
            <Link to="/about" className="ft-bottom-link">Privacy Policy</Link>
            <Link to="/about" className="ft-bottom-link">Terms of Service</Link>
            <Link to="/about" className="ft-bottom-link">Cookie Settings</Link>
            <a href="https://github.com/dieumerci-niyonkuru/remote-team-manager" target="_blank" rel="noopener noreferrer" className="ft-bottom-link">Report an Issue</a>
          </div>
          <div className="ft-bottom-right">
            <FooterLangPicker />
            <ScrollToTop />
          </div>
        </div>
      </div>
    </footer>
  );
}
