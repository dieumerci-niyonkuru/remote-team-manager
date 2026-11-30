import React, { useState, useEffect, useRef } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useStore } from '../../store'
import { auth } from '../../services/api'
import { getT } from '../../i18n'
import toast from 'react-hot-toast'
import NotificationBadge from './NotificationBadge'
import ThemeSwitcher from './ThemeSwitcher'
import { Button } from '../common/Button'
import {
  Globe, ChevronDown, LayoutDashboard, FolderKanban, CheckSquare,
  MessageSquare, BookOpen, BarChart3, Calendar, Target, Zap,
  Briefcase, Users, Shield, Settings, Blocks, Sparkles,
  FolderOpen, Video, Phone, Search, ArrowRight
} from 'lucide-react'

const LANGS = [
  { code: 'en', label: 'EN', flag: '\u{1F1EC}\u{1F1E7}', name: 'English' },
  { code: 'fr', label: 'FR', flag: '\u{1F1EB}\u{1F1F7}', name: 'Français' },
  { code: 'rw', label: 'RW', flag: '\u{1F1F7}\u{1F1FC}', name: 'Kinyarwanda' },
]

const PRODUCT_MEGA = {
  columns: [
    {
      title: 'COLLABORATE',
      items: [
        { label: 'Dashboard', to: '/dashboard', desc: 'Overview of all your work', icon: <LayoutDashboard size={16} /> },
        { label: 'Projects', to: '/projects', desc: 'Manage boards & milestones', icon: <FolderKanban size={16} /> },
        { label: 'Tasks', to: '/tasks', desc: 'Track and assign work items', icon: <CheckSquare size={16} /> },
        { label: 'Chat', to: '/chat', desc: 'Real-time team messaging', icon: <MessageSquare size={16} /> },
        { label: 'Wiki', to: '/wiki', desc: 'Knowledge base and docs', icon: <BookOpen size={16} /> },
      ],
    },
    {
      title: 'COMMUNICATE',
      items: [
        { label: 'Video Meetings', to: '/call', desc: 'HD video with screen share', icon: <Video size={16} /> },
        { label: 'Voice Calls', to: '/call', desc: 'Quick audio huddles', icon: <Phone size={16} /> },
        { label: 'Threads', to: '/chat', desc: 'Focused conversations', icon: <MessageSquare size={16} /> },
        { label: 'File Sharing', to: '/files', desc: 'Store and share assets', icon: <FolderOpen size={16} /> },
      ],
    },
  ],
  featured: { title: "What's New", desc: 'AI Assistant, OKR tracking, and 3-language support', link: '/ai', linkLabel: 'Explore AI' },
}

const SOLUTIONS_MEGA = {
  columns: [
    {
      title: 'BY TEAM',
      items: [
        { label: 'Engineering', to: '/projects', desc: 'Sprint boards & CI tracking' },
        { label: 'Product', to: '/okr', desc: 'OKRs and roadmap planning' },
        { label: 'Marketing', to: '/tasks', desc: 'Campaign task management' },
        { label: 'HR & People', to: '/hr', desc: 'Onboarding & team health' },
        { label: 'Customer Service', to: '/chat', desc: 'Ticket routing & SLA' },
      ],
    },
    {
      title: 'BY USE CASE',
      items: [
        { label: 'Project Management', to: '/projects', desc: 'End-to-end delivery' },
        { label: 'Team Collaboration', to: '/chat', desc: 'Real-time co-working' },
        { label: 'Goal Tracking', to: '/okr', desc: 'OKRs and key results' },
        { label: 'Workflow Automation', to: '/automations', desc: 'Rules and triggers' },
        { label: 'Resource Planning', to: '/schedule', desc: 'Schedules & capacity' },
      ],
    },
  ],
  featured: { title: 'Template Gallery', desc: 'Start faster with ready-made project templates', link: '/projects', linkLabel: 'Browse templates' },
}

const ENTERPRISE_MEGA = {
  columns: [
    {
      title: 'MANAGE',
      items: [
        { label: 'Workspaces', to: '/workspaces', desc: 'Isolated environments', icon: <Briefcase size={16} /> },
        { label: 'Team Members', to: '/team', desc: 'Roles & permissions', icon: <Users size={16} /> },
        { label: 'HR Module', to: '/hr', desc: 'Onboarding & reviews', icon: <Users size={16} /> },
        { label: 'Settings', to: '/settings', desc: 'Security & preferences', icon: <Settings size={16} /> },
      ],
    },
    {
      title: 'SECURITY & SCALE',
      items: [
        { label: 'Role-based Access', to: '/settings', desc: 'Fine-grained controls', icon: <Shield size={16} /> },
        { label: 'Audit Logs', to: '/activity', desc: 'Track all workspace events', icon: <BarChart3 size={16} /> },
        { label: 'Integrations', to: '/integrations', desc: 'Connect 50+ tools', icon: <Blocks size={16} /> },
        { label: 'AI Assistant', to: '/ai', desc: 'AI-powered insights', icon: <Sparkles size={16} /> },
      ],
    },
  ],
}

const RESOURCES_MEGA = {
  columns: [
    {
      title: 'LEARN',
      items: [
        { label: 'About Us', to: '/about', desc: 'Our story and values' },
        { label: 'Analytics', to: '/analytics', desc: 'Reports & dashboards' },
        { label: 'Calendar', to: '/calendar', desc: 'Sprint & event planning' },
        { label: 'Activity Feed', to: '/activity', desc: 'Live workspace events' },
      ],
    },
    {
      title: 'SUPPORT',
      items: [
        { label: 'OKR Guide', to: '/okr', desc: 'Master goal tracking' },
        { label: 'Automations', to: '/automations', desc: 'Build workflows' },
        { label: 'File Management', to: '/files', desc: 'Organize your assets' },
        { label: 'Notifications', to: '/notifications', desc: 'Stay in the loop' },
      ],
    },
  ],
}

export default function Header() {
  const { isAuth, user, logout, theme, setTheme, lang = 'en', setLang } = useStore()
  const t = getT(lang || 'en')
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [showMenu, setShowMenu] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [activeDropdown, setActiveDropdown] = useState(null)
  const [showLangMenu, setShowLangMenu] = useState(false)
  const langRef = useRef(null)
  const navRef = useRef(null)
  const dropdownTimeout = useRef(null)

  useEffect(() => {
    const handler = e => {
      if (langRef.current && !langRef.current.contains(e.target)) setShowLangMenu(false)
      if (navRef.current && !navRef.current.contains(e.target)) setActiveDropdown(null)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  useEffect(() => { setShowMenu(false); setActiveDropdown(null) }, [pathname])

  const handleLogout = async () => {
    try { await auth.logout(localStorage.getItem('rtm_refresh')) } catch {}
    logout(); toast.success('Signed out successfully'); navigate('/login')
  }

  const openDropdown = (label) => {
    clearTimeout(dropdownTimeout.current)
    setActiveDropdown(label)
  }
  const closeDropdown = () => {
    dropdownTimeout.current = setTimeout(() => setActiveDropdown(null), 150)
  }

  const MegaMenu = ({ label, mega }) => {
    const isActive = activeDropdown === label
    return (
      <div
        style={{ position: 'relative', height: '100%', display: 'flex', alignItems: 'center' }}
        onMouseEnter={() => openDropdown(label)}
        onMouseLeave={closeDropdown}
      >
        <button className={`nav-tab${isActive ? ' nav-tab-open' : ''}`}>
          {label}
          <ChevronDown size={12} className="nav-chevron" />
        </button>

        {isActive && (
          <div className="mega-panel" onMouseEnter={() => openDropdown(label)} onMouseLeave={closeDropdown}>
            <div className="mega-cols">
              {mega.columns.map(col => (
                <div key={col.title} className="mega-col">
                  <div className="mega-col-title">{col.title}</div>
                  {col.items.map(item => (
                    <Link key={item.label + item.to} to={item.to} className="mega-item">
                      {item.icon && <span className="mega-item-icon">{item.icon}</span>}
                      <div>
                        <div className="mega-item-label">{item.label}</div>
                        <div className="mega-item-desc">{item.desc}</div>
                      </div>
                    </Link>
                  ))}
                </div>
              ))}
            </div>
            {mega.featured && (
              <div className="mega-featured">
                <div className="mega-featured-inner">
                  <h4 className="mega-featured-title">{mega.featured.title}</h4>
                  <p className="mega-featured-desc">{mega.featured.desc}</p>
                  <Link to={mega.featured.link} className="mega-featured-link">
                    {mega.featured.linkLabel} <ArrowRight size={12} />
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    )
  }

  return (
    <>
      <header className="hdr-main" style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1000,
        background: scrolled ? 'rgba(var(--bg-rgb), 0.95)' : 'transparent',
        backdropFilter: scrolled ? 'blur(30px)' : 'none',
        borderBottom: scrolled ? '1px solid var(--border)' : '1px solid transparent',
        height: scrolled ? 64 : 72, transition: '0.4s cubic-bezier(0.4, 0, 0.2, 1)'
      }}>
        <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', maxWidth: 1300, margin: '0 auto', padding: '0 clamp(12px,3vw,24px)' }}>

          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none', flexShrink: 0 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg, var(--brand), var(--accent))', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', boxShadow: '0 4px 12px -2px rgba(8,145,178,0.4)', overflow: 'hidden', padding: 6 }}>
              <img src="/logo.png" alt="RemoteTeam" style={{ width: '100%', height: '100%', objectFit: 'contain' }} onError={e => { e.target.style.display = 'none' }} />
            </div>
            <span style={{ fontSize: 18, fontWeight: 900, letterSpacing: '-0.03em', color: 'var(--text)' }}>
              Remote<span style={{ color: 'var(--brand)' }}>Team</span>
            </span>
          </Link>

          <nav ref={navRef} className="hdr-desktop" style={{ display: 'flex', alignItems: 'center', gap: 2, height: '100%' }}>
            <MegaMenu label={t('nav.product', 'Product')} mega={PRODUCT_MEGA} />
            <MegaMenu label={t('nav.solutions', 'Solutions')} mega={SOLUTIONS_MEGA} />
            <MegaMenu label="Enterprise" mega={ENTERPRISE_MEGA} />
            <MegaMenu label="Resources" mega={RESOURCES_MEGA} />
            <Link to="/about" className={`nav-tab${pathname === '/about' ? ' nav-tab-active' : ''}`}>
              About
            </Link>
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div className="hdr-desktop" style={{ position: 'relative' }} ref={langRef}>
              <button
                onClick={() => setShowLangMenu(v => !v)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6,
                  background: showLangMenu ? 'var(--brand-bg)' : 'var(--bg3)',
                  border: `1px solid ${showLangMenu ? 'var(--brand)' : 'var(--border)'}`,
                  color: showLangMenu ? 'var(--brand)' : 'var(--text2)',
                  borderRadius: 10, padding: '7px 12px', fontSize: 12, fontWeight: 800, cursor: 'pointer', transition: '0.2s'
                }}
              >
                <Globe size={13} />
                {LANGS.find(l => l.code === (lang || 'en'))?.flag} {LANGS.find(l => l.code === (lang || 'en'))?.label}
                <ChevronDown size={11} style={{ opacity: 0.6, transform: showLangMenu ? 'rotate(180deg)' : 'none', transition: '0.2s' }} />
              </button>
              {showLangMenu && (
                <div style={{
                  position: 'absolute', top: 'calc(100% + 8px)', right: 0, minWidth: 160,
                  background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 14,
                  padding: 6, boxShadow: '0 20px 50px rgba(0,0,0,0.25)', zIndex: 500,
                }}>
                  {LANGS.map(l => (
                    <button key={l.code} onClick={() => { setLang && setLang(l.code); setShowLangMenu(false); }}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '9px 12px',
                        borderRadius: 10, background: (lang || 'en') === l.code ? 'var(--brand-bg)' : 'transparent',
                        border: 'none', color: (lang || 'en') === l.code ? 'var(--brand)' : 'var(--text2)',
                        fontSize: 13, fontWeight: 700, cursor: 'pointer', transition: '0.15s', textAlign: 'left'
                      }}>
                      <span style={{ fontSize: 16 }}>{l.flag}</span>
                      <span>{l.name}</span>
                      {(lang || 'en') === l.code && <span style={{ marginLeft: 'auto', fontSize: 10, color: 'var(--brand)' }}>{'✓'}</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {isAuth && <NotificationBadge />}
            <div className="hdr-desktop"><ThemeSwitcher /></div>

            {isAuth ? (
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <Button variant="secondary" onClick={() => navigate('/dashboard')} size="sm" className="font-black hdr-desktop">{t('nav.dashboard', 'Dashboard')}</Button>
                <Button variant="ghost" onClick={handleLogout} size="sm" className="font-black">{t('auth.logout', 'Sign Out')}</Button>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: 8 }}>
                <Button variant="secondary" size="sm" className="hdr-desktop font-black" onClick={() => navigate('/login')}>{t('auth.login.submit', 'Sign In')}</Button>
                <button onClick={() => navigate('/register')} className="hdr-signup-btn">
                  {t('auth.register.submit', 'CREATE WORKSPACE')}
                </button>
              </div>
            )}

            <button className="hdr-mobile" onClick={() => setShowMenu(!showMenu)}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 12, padding: '8px 12px', color: 'var(--text)', cursor: 'pointer', fontSize: 20, lineHeight: 1, display: 'none', alignItems: 'center', justifyContent: 'center' }}>
              {showMenu ? '✕' : '☰'}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Menu */}
      {showMenu && (
        <div className="hdr-mobile-menu" style={{
          position: 'fixed', top: scrolled ? 64 : 72, left: 0, right: 0, bottom: 0,
          background: 'var(--bg)', backdropFilter: 'blur(40px)', zIndex: 1001,
          padding: 'clamp(12px,3vw,24px)', overflowY: 'auto',
        }}>
          <div style={{ display: 'flex', gap: 8, marginBottom: 20, justifyContent: 'center' }}>
            {LANGS.map(l => (
              <button key={l.code} onClick={() => { setLang && setLang(l.code); }}
                style={{ background: (lang || 'en') === l.code ? 'var(--brand)' : 'var(--bg3)', color: (lang || 'en') === l.code ? '#fff' : 'var(--text)', border: 'none', borderRadius: 10, padding: '8px 16px', fontSize: 13, fontWeight: 800, cursor: 'pointer' }}>
                {l.flag} {l.label}
              </button>
            ))}
          </div>

          {[
            { label: 'Product', cols: PRODUCT_MEGA.columns },
            { label: 'Solutions', cols: SOLUTIONS_MEGA.columns },
            { label: 'Enterprise', cols: ENTERPRISE_MEGA.columns },
            { label: 'Resources', cols: RESOURCES_MEGA.columns },
          ].map(section => (
            <div key={section.label} style={{ marginBottom: 16 }}>
              {section.cols.map(col => (
                <div key={col.title} style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 10, fontWeight: 900, color: 'var(--brand)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 8, paddingLeft: 4 }}>{col.title}</div>
                  <div style={{ display: 'grid', gap: 6 }}>
                    {col.items.map(item => (
                      <Link key={item.label + item.to} to={item.to} onClick={() => setShowMenu(false)} className="mobile-nav-link"
                        style={{ display: 'flex', flexDirection: 'column', gap: 2, padding: '10px 14px' }}>
                        <span style={{ fontSize: 13, fontWeight: 700 }}>{item.label}</span>
                        <span style={{ fontSize: 11, color: 'var(--text3)', fontWeight: 500 }}>{item.desc}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ))}

          <div style={{ marginTop: 20, display: 'grid', gap: 10 }}>
            <Link to="/about" onClick={() => setShowMenu(false)} className="mobile-nav-link" style={{ textAlign: 'center', fontWeight: 900 }}>About Us</Link>
            {!isAuth ? (
              <>
                <Link to="/login" onClick={() => setShowMenu(false)} className="btn btn-secondary" style={{ padding: 16, textAlign: 'center', borderRadius: 14 }}>{t('auth.login.submit', 'Sign In')}</Link>
                <Link to="/register" onClick={() => setShowMenu(false)} className="btn btn-primary" style={{ padding: 16, textAlign: 'center', borderRadius: 14 }}>Create Workspace</Link>
              </>
            ) : (
              <>
                <Link to="/dashboard" onClick={() => setShowMenu(false)} className="btn btn-primary" style={{ padding: 16, textAlign: 'center', borderRadius: 14 }}>{t('nav.dashboard', 'Dashboard')}</Link>
                <button onClick={handleLogout} className="btn btn-secondary" style={{ padding: 16, borderRadius: 14 }}>{t('auth.logout', 'Sign Out')}</button>
              </>
            )}
            <button onClick={() => { setTheme(theme === 'dark' ? 'light' : 'dark'); }} className="btn btn-secondary" style={{ padding: 14, borderRadius: 14 }}>Toggle Theme</button>
          </div>
        </div>
      )}

      <style>{`
        .hdr-desktop { display: flex !important; }
        .hdr-mobile { display: none !important; }
        @media (max-width: 1024px) {
          .hdr-desktop { display: none !important; }
          .hdr-mobile { display: flex !important; }
        }

        .hdr-signup-btn {
          padding: 9px 20px;
          border-radius: 10px;
          background: linear-gradient(135deg, #0891b2, #06b6d4);
          color: #fff;
          font-size: 12px;
          font-weight: 800;
          letter-spacing: 0.04em;
          border: none;
          cursor: pointer;
          transition: all 0.2s;
          font-family: inherit;
          box-shadow: 0 4px 14px rgba(8,145,178,0.3);
          white-space: nowrap;
        }
        .hdr-signup-btn:hover {
          transform: translateY(-1px);
          box-shadow: 0 8px 20px rgba(8,145,178,0.4);
        }

        .nav-tab {
          position: relative;
          display: inline-flex; align-items: center; gap: 5px;
          padding: 9px 15px;
          font-family: inherit; font-size: 14px; font-weight: 700;
          letter-spacing: -0.01em; line-height: 1; white-space: nowrap;
          color: var(--text2);
          background: transparent; border: none; border-radius: 11px;
          text-decoration: none; cursor: pointer;
          transition: color .18s ease, background .18s ease;
        }
        .nav-tab:hover { color: var(--brand); background: var(--brand-bg); }
        .nav-tab:focus-visible { outline: 2px solid var(--brand); outline-offset: 2px; }
        .nav-tab-open { color: var(--brand); background: var(--brand-bg); }
        .nav-tab-active { color: var(--brand); background: var(--brand-bg); font-weight: 800; }
        .nav-tab-active::after {
          content: ''; position: absolute; left: 50%; bottom: 3px;
          width: 16px; height: 2px; border-radius: 2px;
          background: var(--brand); transform: translateX(-50%);
        }
        .nav-chevron { opacity: .55; transition: transform .2s ease; }
        .nav-tab-open .nav-chevron { transform: rotate(180deg); opacity: 1; }

        /* ── Mega Menu Panel ── */
        .mega-panel {
          position: absolute;
          top: 100%;
          left: 50%;
          transform: translateX(-50%);
          display: flex;
          background: var(--bg);
          border: 1px solid var(--border);
          border-radius: 16px;
          box-shadow: 0 24px 80px -8px rgba(0,0,0,0.18), 0 0 0 1px var(--border);
          z-index: 100;
          animation: mega-in 0.18s ease;
          overflow: hidden;
          min-width: 520px;
        }
        .mega-cols {
          display: flex;
          flex: 1;
          padding: 20px 8px;
          gap: 8px;
        }
        .mega-col {
          flex: 1;
          min-width: 200px;
          padding: 0 12px;
        }
        .mega-col-title {
          font-size: 11px;
          font-weight: 800;
          color: var(--text3);
          text-transform: uppercase;
          letter-spacing: 0.1em;
          margin: 0 0 12px 8px;
        }
        .mega-item {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          padding: 10px 10px;
          border-radius: 10px;
          text-decoration: none;
          transition: background 0.15s;
          cursor: pointer;
        }
        .mega-item:hover {
          background: var(--brand-bg);
        }
        .mega-item-icon {
          color: var(--text3);
          flex-shrink: 0;
          margin-top: 1px;
          transition: color 0.15s;
        }
        .mega-item:hover .mega-item-icon {
          color: var(--brand);
        }
        .mega-item-label {
          font-size: 14px;
          font-weight: 700;
          color: var(--text);
          margin-bottom: 2px;
          transition: color 0.15s;
        }
        .mega-item:hover .mega-item-label {
          color: var(--brand);
        }
        .mega-item-desc {
          font-size: 12px;
          color: var(--text3);
          line-height: 1.4;
        }

        /* Featured sidebar inside mega */
        .mega-featured {
          width: 220px;
          background: var(--bg2);
          border-left: 1px solid var(--border);
          padding: 20px;
          display: flex;
          flex-direction: column;
          justify-content: center;
        }
        .mega-featured-inner {
          padding: 16px;
          border-radius: 12px;
          background: linear-gradient(145deg, rgba(8,145,178,0.08), rgba(6,182,212,0.04));
          border: 1px solid rgba(8,145,178,0.15);
        }
        .mega-featured-title {
          font-size: 14px;
          font-weight: 800;
          color: var(--text);
          margin: 0 0 6px;
        }
        .mega-featured-desc {
          font-size: 12px;
          color: var(--text3);
          line-height: 1.5;
          margin: 0 0 12px;
        }
        .mega-featured-link {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-size: 12px;
          font-weight: 700;
          color: var(--brand);
          text-decoration: none;
          transition: gap 0.2s;
        }
        .mega-featured-link:hover {
          gap: 8px;
        }

        .mobile-nav-link {
          padding: 12px 16px; font-size: 13px; font-weight: 700; color: var(--text); text-decoration: none;
          border-radius: 12px; background: var(--bg3); border: 1px solid var(--border); transition: 0.2s; display: block;
        }
        .mobile-nav-link:hover { background: var(--bg2); border-color: var(--brand); }

        @keyframes mega-in {
          from { opacity: 0; transform: translateX(-50%) translateY(-6px); }
          to   { opacity: 1; transform: translateX(-50%) translateY(0); }
        }
      `}</style>
    </>
  )
}
