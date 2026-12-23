import React, { useState, useEffect, useRef } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useStore } from '../../store'
import { auth } from '../../services/api'
import { getT } from '../../i18n'
import toast from 'react-hot-toast'
import NotificationBadge from './NotificationBadge'
import { Button } from '../common/Button'
import { ChevronDown, Search, ArrowRight, Menu, X } from 'lucide-react'
import RegionSwitcher from './RegionSwitcher'
import SiteSearch from '../common/SiteSearch'
import { PRODUCT_MEGA, SOLUTIONS_MEGA, ENTERPRISE_MEGA, RESOURCES_MEGA } from './megaMenuData'
import { SITE_MAX, SITE_PAD } from '../../styles/site'

export default function Header() {
  const { isAuth, user, logout, lang = 'en', setLang } = useStore()
  const t = getT(lang || 'en')
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [showMenu, setShowMenu] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [activeDropdown, setActiveDropdown] = useState(null)
  const [searchOpen, setSearchOpen] = useState(false)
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
                      <img src={mega.featured.image} alt="" loading="lazy" />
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
        <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', maxWidth: SITE_MAX, margin: '0 auto', padding: `0 ${SITE_PAD}` }}>

          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none', flexShrink: 0 }}>
            <img src="/remoteteam-logo.png" alt="RemoTeam" style={{ width: 38, height: 38, borderRadius: '50%', objectFit: 'cover', background: '#fff', padding: 2 }} />
            <span style={{ fontSize: 18, fontWeight: 900, letterSpacing: '-0.03em', color: '#fff' }}>
              Remo<span style={{ color: 'rgba(255,255,255,0.85)' }}>Team</span>
            </span>
          </Link>

          <nav ref={navRef} className="hdr-desktop" style={{ display: 'flex', alignItems: 'center', gap: 2, height: '100%' }}>
            <MegaMenu label={t('nav.product', 'Product')} mega={PRODUCT_MEGA} />
            <MegaMenu label={t('nav.solutions', 'Solutions')} mega={SOLUTIONS_MEGA} />
            <MegaMenu label="Enterprise" mega={ENTERPRISE_MEGA} />
            <MegaMenu label="Resources" mega={RESOURCES_MEGA} />
            <Link to="/pricing" className={`nav-tab${pathname === '/pricing' ? ' nav-tab-active' : ''}`}>
              Pricing
            </Link>
            <Link to="/about" className={`nav-tab${pathname === '/about' ? ' nav-tab-active' : ''}`}>
              About
            </Link>
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button className="hdr-desktop hdr-search-btn" onClick={() => setSearchOpen(true)} aria-label="Search">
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
              { label: 'Enterprise', to: '/workspaces' },
              { label: 'Resources', to: '/analytics' },
              { label: 'Pricing', to: '/pricing' },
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

      <SiteSearch open={searchOpen} onClose={() => setSearchOpen(false)} />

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
          max-width: ${SITE_MAX}px;
          margin: 0 auto;
          padding: 32px ${SITE_PAD};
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
          border-radius: 8px;
          margin-bottom: 14px;
          border: 1px solid var(--border);
          overflow: hidden;
          background: var(--bg2);
        }
        .mega-featured-visual img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: top center;
          display: block;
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
          max-width: ${SITE_MAX}px;
          margin: 0 auto;
          padding: 14px ${SITE_PAD};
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
