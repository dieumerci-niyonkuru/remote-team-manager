import React, { useState, useEffect, useRef } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useStore } from '../../store'
import { auth } from '../../services/api'
import { getT } from '../../i18n'
import toast from 'react-hot-toast'
import NotificationBadge from './NotificationBadge'
import { Button } from '../common/Button'
import {
  ChevronDown, LayoutDashboard, FolderKanban, CheckSquare,
  MessageSquare, BookOpen, BarChart3, Calendar, Target, Zap,
  Briefcase, Users, Shield, Settings, Blocks, Sparkles,
  FolderOpen, Video, Phone, Search, ArrowRight, Menu, X
} from 'lucide-react'
import RegionSwitcher from './RegionSwitcher'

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
  featured: { title: "What's New", desc: 'AI Assistant, OKR tracking, and 20+ language support', link: '/ai', linkLabel: 'Explore AI' },
  bottomLinks: [
    { label: 'Watch Demo', to: '/login' },
    { label: 'Start Free', to: '/register' },
  ],
}

const SOLUTIONS_MEGA = {
  columns: [
    {
      title: 'BY TEAM',
      items: [
        { label: 'Engineering', to: '/projects', desc: 'Sprint boards & CI tracking', icon: <FolderKanban size={16} /> },
        { label: 'Product', to: '/okr', desc: 'OKRs and roadmap planning', icon: <Target size={16} /> },
        { label: 'Marketing', to: '/tasks', desc: 'Campaign task management', icon: <Sparkles size={16} /> },
        { label: 'HR & People', to: '/hr', desc: 'Onboarding & team health', icon: <Users size={16} /> },
        { label: 'Customer Service', to: '/chat', desc: 'Ticket routing & SLA', icon: <MessageSquare size={16} /> },
      ],
    },
    {
      title: 'BY USE CASE',
      items: [
        { label: 'Project Management', to: '/projects', desc: 'End-to-end delivery', icon: <FolderKanban size={16} /> },
        { label: 'Team Collaboration', to: '/chat', desc: 'Real-time co-working', icon: <Users size={16} /> },
        { label: 'Goal Tracking', to: '/okr', desc: 'OKRs and key results', icon: <Target size={16} /> },
        { label: 'Workflow Automation', to: '/automations', desc: 'Rules and triggers', icon: <Zap size={16} /> },
        { label: 'Resource Planning', to: '/schedule', desc: 'Schedules & capacity', icon: <Calendar size={16} /> },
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
  featured: { title: 'Enterprise Security', desc: 'SOC 2 Type II, SSO, and fine-grained permissions for your team', link: '/settings', linkLabel: 'Learn more' },
}

const TOOLS_MEGA = {
  columns: [
    {
      title: 'PRODUCTIVITY',
      items: [
        { label: 'Wiki & Docs', to: '/wiki', desc: 'Knowledge base with version control', icon: <BookOpen size={16} /> },
        { label: 'Whiteboard', to: '/whiteboard', desc: 'Collaborative drawing & diagrams', icon: <FolderOpen size={16} /> },
        { label: 'Form Builder', to: '/form-builder', desc: 'Custom forms & data collection', icon: <CheckSquare size={16} /> },
        { label: 'Time Tracker', to: '/time-tracker', desc: 'Track hours & billable time', icon: <Calendar size={16} /> },
      ],
    },
    {
      title: 'AUTOMATION',
      items: [
        { label: 'Workflow Builder', to: '/workflow-builder', desc: 'No-code process automation', icon: <Zap size={16} /> },
        { label: 'API Playground', to: '/api-playground', desc: 'Test & debug API endpoints', icon: <Blocks size={16} /> },
        { label: 'Data Export', to: '/data-export', desc: 'Export data in any format', icon: <BarChart3 size={16} /> },
        { label: 'Automations', to: '/automations', desc: 'Rules & triggers', icon: <Sparkles size={16} /> },
      ],
    },
  ],
  featured: { title: 'Workflow Builder', desc: 'Automate repetitive tasks with no-code workflows and triggers', link: '/workflow-builder', linkLabel: 'Build a workflow' },
}

const RESOURCES_MEGA = {
  columns: [
    {
      title: 'LEARN',
      items: [
        { label: 'About Us', to: '/about', desc: 'Our story and values', icon: <Users size={16} /> },
        { label: 'Analytics', to: '/analytics', desc: 'Reports & dashboards', icon: <BarChart3 size={16} /> },
        { label: 'Calendar', to: '/calendar', desc: 'Sprint & event planning', icon: <Calendar size={16} /> },
        { label: 'Activity Feed', to: '/activity', desc: 'Live workspace events', icon: <Zap size={16} /> },
      ],
    },
    {
      title: 'SUPPORT',
      items: [
        { label: 'Changelog', to: '/changelog', desc: 'Latest updates & releases', icon: <BookOpen size={16} /> },
        { label: 'Help Center', to: '/help', desc: 'Guides, policies & support', icon: <Shield size={16} /> },
        { label: 'Status Page', to: '/status', desc: 'System uptime & incidents', icon: <Shield size={16} /> },
        { label: 'Learning Paths', to: '/learning', desc: 'Courses & certifications', icon: <Target size={16} /> },
      ],
    },
  ],
  featured: { title: 'Community', desc: 'Join teams worldwide sharing best practices and workflows', link: '/community', linkLabel: 'Join community' },
  bottomLinks: [
    { label: 'Documentation', to: '/docs' },
    { label: 'Pricing', to: '/pricing' },
    { label: 'Blog', to: '/blog' },
  ],
}

export default function Header() {
  const { isAuth, user, logout, lang = 'en', setLang } = useStore()
  const t = getT(lang || 'en')
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [showMenu, setShowMenu] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [activeDropdown, setActiveDropdown] = useState(null)
  const navRef = useRef(null)
  const dropdownTimeout = useRef(null)

  useEffect(() => {
    const handler = e => {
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
          <>
            <div className="mega-backdrop" onClick={() => setActiveDropdown(null)} />
            <div className="mega-panel" style={{ top: 64 }}
              onMouseEnter={() => openDropdown(label)} onMouseLeave={closeDropdown}>
              <div className="mega-inner">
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
                    <div className="mega-featured-visual">
                      <Sparkles size={28} />
                    </div>
                    <h4 className="mega-featured-title">{mega.featured.title}</h4>
                    <p className="mega-featured-desc">{mega.featured.desc}</p>
                    <Link to={mega.featured.link} className="mega-featured-link">
                      {mega.featured.linkLabel} <ArrowRight size={12} />
                    </Link>
                  </div>
                )}
              </div>
              {mega.bottomLinks && (
                <div className="mega-bottom">
                  <div className="mega-bottom-inner">
                    {mega.bottomLinks.map(bl => (
                      <Link key={bl.label} to={bl.to} className="mega-bottom-link">
                        {bl.label}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    )
  }

  return (
    <>
      <header className="hdr-main" style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1000,
        background: '#1565C0',
        borderBottom: '1px solid rgba(255,255,255,0.1)',
        height: 64, transition: '0.3s ease'
      }}>
        <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', maxWidth: 1300, margin: '0 auto', padding: '0 clamp(12px,3vw,24px)' }}>

          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none', flexShrink: 0 }}>
            <img src="/remoteteam-logo.png" alt="RemoTeam" style={{ width: 38, height: 38, borderRadius: '50%', objectFit: 'cover', background: '#fff', padding: 2 }} />
            <span style={{ fontSize: 18, fontWeight: 900, letterSpacing: '-0.03em', color: '#fff' }}>
              Remo<span style={{ color: 'rgba(255,255,255,0.85)' }}>Team</span>
            </span>
          </Link>

          <nav ref={navRef} className="hdr-desktop" style={{ display: 'flex', alignItems: 'center', gap: 2, height: '100%' }}>
            <MegaMenu label={t('nav.product', 'Product')} mega={PRODUCT_MEGA} />
            <MegaMenu label={t('nav.solutions', 'Solutions')} mega={SOLUTIONS_MEGA} />
            <MegaMenu label="Tools" mega={TOOLS_MEGA} />
            <MegaMenu label="Enterprise" mega={ENTERPRISE_MEGA} />
            <MegaMenu label="Resources" mega={RESOURCES_MEGA} />
            <Link to="/about" className={`nav-tab${pathname === '/about' ? ' nav-tab-active' : ''}`}>
              About
            </Link>
            <Link to="/help" className={`nav-tab${pathname === '/help' ? ' nav-tab-active' : ''}`}>
              Help
            </Link>
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button className="hdr-desktop hdr-search-btn" onClick={() => navigate('/help')} aria-label="Search">
              <Search size={18} />
            </button>
            <div className="hdr-desktop">
              <RegionSwitcher />
            </div>

            {isAuth && <NotificationBadge />}

            {isAuth ? (
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <button className="hdr-login-btn hdr-desktop" onClick={() => navigate('/dashboard')}>Dashboard</button>
                <button className="hdr-login-btn" onClick={handleLogout}>{t('auth.logout', 'Sign Out')}</button>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="hdr-desktop hdr-login-btn" onClick={() => navigate('/login')}>Login</button>
                <button onClick={() => navigate('/register')} className="hdr-signup-btn">
                  GET STARTED
                </button>
              </div>
            )}

            <button className="hdr-mobile" onClick={() => setShowMenu(!showMenu)}
              style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 8, padding: '8px 12px', color: '#fff', cursor: 'pointer', fontSize: 20, lineHeight: 1, display: 'none', alignItems: 'center', justifyContent: 'center' }}>
              {showMenu ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Menu */}
      {showMenu && (
        <div className="hdr-mobile-menu" style={{
          position: 'fixed', top: 64, left: 0, right: 0, bottom: 0,
          background: 'var(--bg)', backdropFilter: 'blur(40px)', zIndex: 1001,
          padding: 'clamp(12px,3vw,24px)', overflowY: 'auto',
        }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }} className="notranslate">
            <RegionSwitcher />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {[
              { label: 'Product', to: '/dashboard' },
              { label: 'Solutions', to: '/projects' },
              { label: 'Tools', to: '/wiki' },
              { label: 'Enterprise', to: '/workspaces' },
              { label: 'Resources', to: '/analytics' },
              { label: 'About', to: '/about' },
              { label: 'Help', to: '/help' },
            ].map(item => (
              <Link key={item.label} to={item.to} onClick={() => setShowMenu(false)} className="mobile-nav-item">
                <span>{item.label}</span>
                <ArrowRight size={16} style={{ opacity: 0.3 }} />
              </Link>
            ))}
          </div>

          <div style={{ marginTop: 20, display: 'grid', gap: 10, paddingBottom: 24 }}>
            {!isAuth ? (
              <>
                <Link to="/login" onClick={() => setShowMenu(false)} style={{ display: 'block', padding: 14, textAlign: 'center', borderRadius: 12, background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text)', fontWeight: 700, fontSize: 14, textDecoration: 'none', fontFamily: 'inherit' }}>Login</Link>
                <Link to="/register" onClick={() => setShowMenu(false)} className="hdr-signup-btn" style={{ display: 'block', padding: 14, textAlign: 'center', borderRadius: 12, fontSize: 14 }}>Create Workspace</Link>
              </>
            ) : (
              <>
                <Link to="/dashboard" onClick={() => setShowMenu(false)} className="hdr-signup-btn" style={{ display: 'block', padding: 14, textAlign: 'center', borderRadius: 12, fontSize: 14 }}>{t('nav.dashboard', 'Dashboard')}</Link>
                <button onClick={handleLogout} style={{ padding: 14, borderRadius: 12, background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text)', fontWeight: 700, fontSize: 14, cursor: 'pointer', fontFamily: 'inherit' }}>{t('auth.logout', 'Sign Out')}</button>
              </>
            )}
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
          border-radius: 4px;
          background: #fff;
          color: #1565C0;
          font-size: 13px;
          font-weight: 800;
          letter-spacing: 0.02em;
          border: 1px solid #fff;
          cursor: pointer;
          transition: all 0.15s;
          font-family: inherit;
          white-space: nowrap;
        }
        .hdr-signup-btn:hover {
          background: rgba(255,255,255,0.9);
        }

        .hdr-login-btn {
          padding: 9px 20px;
          border-radius: 4px;
          background: transparent;
          color: #fff;
          font-size: 13px;
          font-weight: 700;
          letter-spacing: 0.02em;
          border: 1px solid rgba(255,255,255,0.5);
          cursor: pointer;
          transition: all 0.15s;
          font-family: inherit;
          white-space: nowrap;
        }
        .hdr-login-btn:hover {
          border-color: #fff;
          background: rgba(255,255,255,0.08);
        }

        .hdr-search-btn {
          background: none; border: none; color: rgba(255,255,255,0.8);
          cursor: pointer; padding: 6px; border-radius: 6px;
          display: flex; align-items: center; justify-content: center;
          transition: all 0.15s;
        }
        .hdr-search-btn:hover { color: #fff; background: rgba(255,255,255,0.1); }

        .nav-tab {
          position: relative;
          display: inline-flex; align-items: center; gap: 5px;
          padding: 9px 15px;
          font-family: inherit; font-size: 14px; font-weight: 600;
          letter-spacing: 0; line-height: 1; white-space: nowrap;
          color: rgba(255,255,255,0.9);
          background: transparent; border: none; border-radius: 8px;
          text-decoration: none; cursor: pointer;
          transition: color .15s ease, background .15s ease;
        }
        .nav-tab:hover { color: #fff; background: rgba(255,255,255,0.12); }
        .nav-tab:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
        .nav-tab-open { color: #fff; background: rgba(255,255,255,0.15); }
        .nav-tab-active { color: #fff; background: rgba(255,255,255,0.15); font-weight: 700; }
        .nav-tab-active::after {
          content: ''; position: absolute; left: 50%; bottom: 3px;
          width: 16px; height: 2px; border-radius: 2px;
          background: #fff; transform: translateX(-50%);
        }
        .nav-chevron { opacity: .7; transition: transform .2s ease; }
        .nav-tab-open .nav-chevron { transform: rotate(180deg); opacity: 1; }

        /* ── Mega Menu Backdrop ── */
        .mega-backdrop {
          position: fixed;
          inset: 0;
          z-index: 99;
          background: rgba(0,0,0,0.06);
        }

        /* ── Mega Menu Panel ── */
        .mega-panel {
          position: fixed;
          left: 0;
          right: 0;
          background: var(--bg);
          border-top: 2px solid #1565C0;
          box-shadow: 0 20px 60px rgba(0,0,0,0.12);
          z-index: 100;
          animation: mega-in 0.2s cubic-bezier(0.4,0,0.2,1);
        }
        .mega-inner {
          max-width: 1300px;
          margin: 0 auto;
          padding: 32px clamp(20px, 4vw, 40px);
          display: flex;
          gap: 40px;
        }
        .mega-cols {
          flex: 1;
          display: flex;
          gap: 12px;
        }
        .mega-col {
          flex: 1;
          min-width: 0;
          padding: 0 4px;
        }
        .mega-col-title {
          font-size: 11px;
          font-weight: 800;
          color: var(--text3);
          text-transform: uppercase;
          letter-spacing: 0.1em;
          margin: 0 0 14px;
          padding-bottom: 10px;
          border-bottom: 1px solid var(--border);
        }
        .mega-item {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          padding: 9px 8px;
          border-radius: 10px;
          text-decoration: none;
          transition: background 0.15s;
          cursor: pointer;
        }
        .mega-item:hover {
          background: var(--bg2);
        }
        .mega-item-icon {
          color: var(--text3);
          flex-shrink: 0;
          margin-top: 2px;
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
          line-height: 1.3;
          transition: color 0.15s;
        }
        .mega-item:hover .mega-item-label {
          color: var(--text);
        }
        .mega-item-desc {
          font-size: 12.5px;
          color: var(--text3);
          line-height: 1.4;
        }

        /* Featured sidebar */
        .mega-featured {
          width: 260px;
          flex-shrink: 0;
          border-left: 1px solid var(--border);
          padding-left: 32px;
        }
        .mega-featured-visual {
          width: 100%;
          height: 120px;
          border-radius: 14px;
          margin-bottom: 14px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: rgba(255,255,255,0.7);
          background: linear-gradient(135deg, #1565C0, #1976D2 40%, #42A5F5);
          position: relative;
          overflow: hidden;
        }
        .mega-featured-visual::before {
          content: '';
          position: absolute;
          top: -20px; right: -20px;
          width: 80px; height: 80px;
          border-radius: 50%;
          background: rgba(255,255,255,0.08);
        }
        .mega-featured-visual::after {
          content: '';
          position: absolute;
          bottom: -15px; left: -15px;
          width: 60px; height: 60px;
          border-radius: 50%;
          background: rgba(255,255,255,0.06);
        }
        .mega-featured-title {
          font-size: 15px;
          font-weight: 800;
          color: var(--text);
          margin: 0 0 4px;
        }
        .mega-featured-desc {
          font-size: 13px;
          color: var(--text3);
          line-height: 1.5;
          margin: 0 0 12px;
        }
        .mega-featured-link {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          font-size: 13px;
          font-weight: 700;
          color: var(--brand);
          text-decoration: none;
          transition: gap 0.2s;
        }
        .mega-featured-link:hover {
          gap: 8px;
        }

        /* Bottom action links */
        .mega-bottom {
          border-top: 1px solid var(--border);
        }
        .mega-bottom-inner {
          max-width: 1300px;
          margin: 0 auto;
          padding: 14px clamp(20px, 4vw, 40px);
          display: flex;
          gap: 32px;
        }
        .mega-bottom-link {
          font-size: 14px;
          font-weight: 700;
          color: var(--text);
          text-decoration: none;
          transition: color 0.15s;
        }
        .mega-bottom-link:hover {
          color: var(--brand);
        }

        .mobile-nav-item {
          display: flex; align-items: center; justify-content: space-between;
          padding: 16px 18px; font-size: 16px; font-weight: 700;
          color: var(--text); text-decoration: none;
          border-bottom: 1px solid var(--border);
          transition: all 0.15s;
        }
        .mobile-nav-item:active { background: var(--bg2); }
        .mobile-nav-item:hover { color: var(--brand); }

        @keyframes mega-in {
          from { opacity: 0; transform: translateY(-8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </>
  )
}
