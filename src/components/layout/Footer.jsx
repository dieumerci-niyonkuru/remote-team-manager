import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { SITE_MAX, SITE_PAD } from '../../styles/site';

const TwitterIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);
const LinkedInIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
  </svg>
);
const InstagramIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect width="20" height="20" x="2" y="2" rx="5" /><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" /><path d="M17.5 6.5h.01" />
  </svg>
);
const YoutubeIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
    <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" opacity=".001" />
    <path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" />
    <path fill="currentColor" stroke="none" d="M9.75 15.02 15.5 11.75 9.75 8.48v6.54z" />
  </svg>
);
const MailIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>
  </svg>
);
const PhoneIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
  </svg>
);
const DownloadIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 5v12M6 12l6 6 6-6" />
  </svg>
);
const ChevronIcon = () => (
  <svg className="ft-col-chevron" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

const SOCIALS = [
  { icon: <LinkedInIcon />, href: 'https://www.linkedin.com/in/dieu-merci-niyonkuru-7725b1363/', label: 'LinkedIn' },
  { icon: <InstagramIcon />, href: 'https://instagram.com', label: 'Instagram' },
  { icon: <TwitterIcon />, href: 'https://x.com/dieumercin21', label: 'X' },
  { icon: <YoutubeIcon />, href: 'https://youtube.com', label: 'YouTube' },
  { icon: <MailIcon />, href: 'mailto:dieumercin21@gmail.com', label: 'Email' },
  { icon: <PhoneIcon />, href: 'tel:+250793516483', label: 'Phone' },
];

const YEAR = new Date().getFullYear();

const WHY_LINKS = [
  { label: 'How It Works', to: '/docs' },
  { label: 'Use Cases', to: '/solutions' },
  { label: 'Enterprise', to: '/pricing' },
  { label: 'Small Business', to: '/pricing' },
  { label: 'Productivity', to: '/docs' },
  { label: 'Task Management', to: '/tasks' },
  { label: 'Scale', to: '/solutions' },
  { label: 'Trust', to: '/security-info' },
];

const FOOTER_COLS = [
  {
    title: 'PRODUCT',
    links: [
      { label: 'Try It Free', to: '/register' },
      { label: 'Pricing', to: '/pricing' },
      { label: 'Paid vs. Free', to: '/pricing' },
      { label: 'Accessibility', to: '/accessibility-info' },
      { label: 'Featured Releases', to: '/changelog' },
      { label: 'Changelog', to: '/changelog' },
      { label: 'Status', to: '/status' },
    ],
  },
  {
    title: 'FEATURES',
    links: [
      { label: 'Channels', to: '/chat' },
      { label: 'Video Calls', to: '/call' },
      { label: 'Workflow Builder', to: '/workflow-builder' },
      { label: 'Messaging', to: '/chat' },
      { label: 'Whiteboard', to: '/whiteboard' },
      { label: 'Wiki & Docs', to: '/wiki' },
      { label: 'AI Assistant', to: '/ai' },
      { label: 'Automations', to: '/automations' },
      { label: 'File Sharing', to: '/files' },
      { label: 'Enterprise Search', to: '/search' },
      { label: 'Security', to: '/security-info' },
      { label: 'See all features', to: '/docs' },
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
      { label: 'Technology', to: '/solutions' },
      { label: 'Financial Services', to: '/invoices' },
      { label: 'Education', to: '/learning' },
      { label: 'Health & Life Sciences', to: '/solutions' },
      { label: 'See all solutions', to: '/solutions' },
    ],
  },
  {
    title: 'RESOURCES',
    links: [
      { label: 'Help Center', to: '/help' },
      { label: 'What\'s New', to: '/changelog' },
      { label: 'Resources Library', to: '/wiki' },
      { label: 'Blog', to: '/blog' },
      { label: 'Community', to: '/community' },
      { label: 'Customer Stories', to: '/customer-stories' },
      { label: 'Events', to: '/calendar' },
      { label: 'Developers', to: '/integrations' },
      { label: 'Partner Program', to: '/partner-program' },
    ],
  },
  {
    title: 'COMPANY',
    links: [
      { label: 'About Us', to: '/about' },
      { label: 'News', to: '/news' },
      { label: 'Media Kit', to: '/media-kit' },
      { label: 'Brand Center', to: '/brand' },
      { label: 'Careers', to: '/careers' },
      { label: 'Engineering Blog', to: '/engineering-blog' },
      { label: 'Design Blog', to: '/design-blog' },
      { label: 'Contact Us', to: '/help#contact' },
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
        Change Region
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg>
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

// Pages where people are already signing in or up: no "Get Started" band.
const AUTH_PATHS = ['/login', '/register', '/forgot-password', '/reset-password', '/join/'];

export default function Footer() {
  const { pathname } = useLocation();
  const onAuthPage = AUTH_PATHS.some(p => pathname === p || pathname.startsWith(p.endsWith('/') ? p : `${p}/`));
  const [openCols, setOpenCols] = useState({});
  const toggleCol = (title) => setOpenCols(prev => ({ ...prev, [title]: !prev[title] }));

  return (
    <footer className="ft-root">
      <style>{`
        .ft-root {
          font-family: var(--font-body);
          background: var(--bg);
        }

        /* ── CTA band ── */
        .ft-cta-band {
          position: relative;
          background: linear-gradient(135deg, #1976D2, #0d47a1);
          padding: clamp(40px, 6vw, 64px) clamp(16px, 4vw, 32px) clamp(56px, 7vw, 76px);
        }
        .ft-cta-content {
          position: relative;
          z-index: 1;
          max-width: ${SITE_MAX}px;
          margin: 0 auto;
          text-align: center;
        }
        .ft-cta-content h2 {
          font-size: clamp(22px, 3.2vw, 32px);
          font-weight: 800;
          color: #fff;
          margin: 0 0 24px;
          letter-spacing: -0.02em;
        }
        .ft-cta-btn {
          display: inline-block;
          padding: 13px 32px;
          border-radius: 6px;
          background: #fff;
          color: #0d47a1;
          font-size: 14px;
          font-weight: 800;
          letter-spacing: 0.02em;
          text-transform: uppercase;
          text-decoration: none;
          transition: background 0.15s;
        }
        .ft-cta-btn:hover { background: rgba(255,255,255,0.9); }
        .ft-cta-wave {
          position: absolute;
          left: 0; right: 0; bottom: -1px;
          width: 100%; height: 40px;
          display: block;
        }

        /* ── Top utility bar ── */
        .ft-top-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          max-width: ${SITE_MAX}px;
          margin: 0 auto;
          padding: 16px ${SITE_PAD};
          border-bottom: 1px solid var(--border);
        }
        .ft-top-socials {
          display: flex;
          gap: 6px;
        }

        /* ── Main footer links ── */
        .ft-main {
          padding: clamp(32px, 5vw, 56px) ${SITE_PAD} clamp(28px, 4vw, 40px);
        }
        .ft-main-inner {
          max-width: ${SITE_MAX}px;
          margin: 0 auto;
          display: flex;
          align-items: flex-start;
          gap: clamp(24px, 4vw, 48px);
        }

        .ft-logo-col {
          flex: 0 0 auto;
          padding-top: 2px;
        }
        .ft-logo-col img {
          width: 34px;
          height: 34px;
          border-radius: 8px;
          object-fit: cover;
          display: block;
        }

        /* Link columns */
        .ft-cols {
          flex: 1;
          display: grid;
          grid-template-columns: repeat(5, 1fr);
          gap: clamp(16px, 3vw, 32px);
        }
        .ft-col-title {
          display: block;
          width: 100%;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          margin: 0 0 14px;
          padding: 0;
          color: var(--text3);
          background: none;
          border: none;
          font-family: inherit;
          text-align: left;
          cursor: default;
        }
        .ft-col-chevron {
          display: none;
          color: var(--text3);
          flex-shrink: 0;
          transition: transform 0.2s;
        }
        .ft-why-title {
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          margin: 0 0 14px;
          color: var(--text3);
        }
        .ft-why-block { margin-top: 26px; }
        .ft-col-list {
          list-style: none;
          margin: 0;
          padding: 0;
          display: flex;
          flex-direction: column;
          gap: 9px;
        }
        .ft-col-link {
          color: var(--text2);
          text-decoration: none;
          font-size: 13px;
          font-weight: 500;
          transition: color 0.15s;
          display: inline-block;
        }
        .ft-col-link:hover {
          color: #1565C0;
        }

        /* ── Bottom bar ── */
        .ft-bottom {
          border-top: 1px solid var(--border);
        }
        .ft-bottom-inner {
          max-width: ${SITE_MAX}px;
          margin: 0 auto;
          padding: 18px ${SITE_PAD};
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          flex-wrap: wrap;
        }
        .ft-bottom-left {
          display: flex;
          align-items: center;
          gap: 20px;
          flex-wrap: wrap;
        }
        .ft-download-btn {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          background: #1565C0;
          color: #fff;
          padding: 8px 14px;
          border-radius: 6px;
          font-size: 13px;
          font-weight: 700;
          text-decoration: none;
          transition: background 0.15s;
        }
        .ft-download-btn:hover { background: #0d47a1; }
        .ft-copyright {
          font-size: 12px;
          color: var(--text3);
          text-align: right;
        }
        .ft-bottom-links {
          display: flex;
          gap: 18px;
          flex-wrap: wrap;
        }
        .ft-bottom-link {
          color: var(--text3);
          text-decoration: none;
          font-size: 12.5px;
          font-weight: 500;
          transition: color 0.15s;
        }
        .ft-bottom-link:hover {
          color: #1565C0;
        }

        .ft-social {
          width: 30px;
          height: 30px;
          border-radius: 6px;
          background: transparent;
          color: var(--text2);
          display: flex;
          align-items: center;
          justify-content: center;
          text-decoration: none;
          transition: all 0.15s;
        }
        .ft-social:hover {
          background: var(--bg2);
          color: #1565C0;
        }
        .ft-lang-btn {
          display: flex;
          align-items: center;
          gap: 7px;
          background: none;
          border: none;
          padding: 4px 0;
          font-size: 13px;
          font-weight: 600;
          color: var(--text);
          cursor: pointer;
          font-family: inherit;
          transition: color 0.15s;
          white-space: nowrap;
        }
        .ft-lang-btn:hover {
          color: #1565C0;
        }
        /* Footer uses shared .gt-region-* classes from index.html */

        /* ── Responsive ── */
        @media (max-width: 1024px) {
          .ft-main-inner {
            flex-direction: column;
            align-items: stretch;
          }
          .ft-cols {
            grid-template-columns: repeat(3, 1fr);
          }
        }
        @media (max-width: 640px) {
          .ft-top-bar { flex-direction: column; align-items: flex-start; gap: 12px; }
          .ft-cols {
            grid-template-columns: 1fr;
            gap: 0;
          }
          .ft-col {
            border-bottom: 1px solid var(--border);
            padding: 14px 0;
          }
          .ft-col-title {
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin: 0;
            cursor: pointer;
            -webkit-tap-highlight-color: transparent;
          }
          .ft-col-chevron { display: inline-block; }
          .ft-col-open .ft-col-chevron { transform: rotate(180deg); }
          .ft-col .ft-col-list {
            margin-top: 14px;
          }
          .ft-col:not(.ft-col-open) .ft-col-list,
          .ft-col:not(.ft-col-open) .ft-why-block {
            display: none;
          }
          .ft-bottom-inner {
            flex-direction: column;
            align-items: flex-start;
          }
          .ft-copyright { text-align: left; }
        }
      `}</style>

      {/* ── CTA band ── */}
      {!onAuthPage && (
      <div className="ft-cta-band">
        <div className="ft-cta-content">
          <h2>Try RemoTeam with your team for free</h2>
          <Link to="/register" className="ft-cta-btn">Get Started</Link>
        </div>
        <svg className="ft-cta-wave" viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0,0 L0,16 Q720,70 1440,8 L1440,0 Z" fill="var(--bg)" />
        </svg>
      </div>
      )}

      {/* ── Top utility bar ── */}
      <div className="ft-top-bar">
        <FooterLangPicker />
        <div className="ft-top-socials">
          {SOCIALS.map(s => (
            <a key={s.label} href={s.href} target={s.href.startsWith('mailto:') || s.href.startsWith('tel:') ? undefined : '_blank'} rel="noopener noreferrer" aria-label={s.label} className="ft-social">
              {s.icon}
            </a>
          ))}
        </div>
      </div>

      {/* ── Main Footer ── */}
      <div className="ft-main">
        <div className="ft-main-inner">
          <div className="ft-logo-col">
            <img src="/remoteteam-logo.png" alt="RemoTeam" />
          </div>

          <div className="ft-cols">
            {FOOTER_COLS.map((col, i) => (
              <div className={`ft-col${openCols[col.title] ? ' ft-col-open' : ''}`} key={col.title}>
                <button type="button" className="ft-col-title" onClick={() => toggleCol(col.title)} aria-expanded={!!openCols[col.title]}>
                  {col.title}
                  <ChevronIcon />
                </button>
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
                {i === 0 && (
                  <div className="ft-why-block">
                    <h4 className="ft-why-title">WHY REMOTEAM?</h4>
                    <ul className="ft-col-list">
                      {WHY_LINKS.map(l => (
                        <li key={l.label}>
                          <Link to={l.to} className="ft-col-link">{l.label}</Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Bottom Bar ── */}
      <div className="ft-bottom">
        <div className="ft-bottom-inner">
          <div className="ft-bottom-left">
            <Link to="/register" className="ft-download-btn"><DownloadIcon /> Get RemoTeam</Link>
            <div className="ft-bottom-links">
              <Link to="/privacy" className="ft-bottom-link">Privacy</Link>
              <Link to="/terms" className="ft-bottom-link">Terms</Link>
              <Link to="/cookies" className="ft-bottom-link">Cookies</Link>
              <Link to="/service-desk" className="ft-bottom-link">Report an Issue</Link>
            </div>
          </div>
          <span className="ft-copyright">&copy; {YEAR} RemoTeam. All rights reserved.</span>
        </div>
      </div>
    </footer>
  );
}
