import React, { useEffect, useState, useRef } from 'react'
import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import { useStore } from '../../store'
import { auth } from '../../services/api'
import Header from './Header'
import Footer from './Footer'
import Sidebar from './Sidebar'
import CommandPalette from '../common/CommandPalette'
import CreateWorkspaceModal from '../workspaces/CreateWorkspaceModal'
import Avatar from '../common/Avatar'
import NotificationBadge from './NotificationBadge'

import ErrorBoundary from '../ErrorBoundary'
import ScrollToTopButton from '../common/ScrollToTopButton'
import { ws } from '../../services/api'
import { a11yStyles } from '../../styles/a11y'
import {
  ChevronDown, Plus, Check, Settings, LogOut, Bell, Globe,
  User, Shield, Search,
} from 'lucide-react'
import toast from 'react-hot-toast'
import RegionSwitcher from './RegionSwitcher'

function TopBar() {
  const { user, logout, lang = 'en', setLang } = useStore();
  const navigate = useNavigate();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setShowUserMenu(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleLogout = async () => {
    try { await auth.logout(localStorage.getItem('rtm_refresh')); } catch {}
    logout();
    toast.success('Signed out successfully');
    navigate('/login');
  };

  const displayName = user?.first_name ? `${user.first_name} ${user.last_name || ''}`.trim() : user?.username || 'User';
  const userRole = user?.role || 'member';

  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      height: 52, padding: '0 20px', flexShrink: 0,
      background: 'var(--bg)', borderBottom: '1px solid var(--border)',
    }}>
      {/* Left: Search */}
      <button
        onClick={() => {
          const ev = new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true });
          document.dispatchEvent(ev);
        }}
        style={{
          display: 'flex', alignItems: 'center', gap: 8,
          padding: '7px 14px', borderRadius: 10,
          background: 'var(--bg2)', border: '1px solid var(--border)',
          color: 'var(--text3)', fontSize: 13, cursor: 'pointer',
          fontFamily: 'inherit', minWidth: 200,
        }}
      >
        <Search size={14} />
        <span>Search...</span>
        <span style={{ marginLeft: 'auto', fontSize: 11, opacity: 0.5, fontWeight: 600 }}>Ctrl+K</span>
      </button>

      {/* Right: Region, Language, Notifications, User */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {/* Region / Language Switcher (Google Translate) */}
        <RegionSwitcher />

        {/* Notifications */}
        <NotificationBadge />

        {/* User Menu */}
        <div ref={menuRef} style={{ position: 'relative' }}>
          <button
            onClick={() => setShowUserMenu(v => !v)}
            style={{
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '4px 10px 4px 4px', borderRadius: 10,
              background: showUserMenu ? 'var(--bg3)' : 'transparent',
              border: '1px solid transparent', cursor: 'pointer',
              transition: '0.15s',
            }}
            onMouseEnter={e => { if (!showUserMenu) e.currentTarget.style.background = 'var(--bg2)'; }}
            onMouseLeave={e => { if (!showUserMenu) e.currentTarget.style.background = 'transparent'; }}
          >
            <Avatar user={user} size={30} status="online" />
            <div style={{ textAlign: 'left', display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text)', lineHeight: 1.2 }}>{displayName}</span>
              <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--text3)', textTransform: 'capitalize' }}>{userRole.replace('_', ' ')}</span>
            </div>
            <ChevronDown size={12} style={{ color: 'var(--text3)', transition: '0.2s', transform: showUserMenu ? 'rotate(180deg)' : 'none' }} />
          </button>

          {showUserMenu && (
            <div style={{
              position: 'absolute', top: '100%', right: 0, marginTop: 6,
              background: 'var(--bg)', border: '1px solid var(--border)',
              borderRadius: 12, boxShadow: '0 12px 40px rgba(0,0,0,0.12)',
              minWidth: 220, padding: 6, zIndex: 200,
            }}>
              {/* User Info Header */}
              <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--border)', marginBottom: 4 }}>
                <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', margin: 0 }}>{displayName}</p>
                <p style={{ fontSize: 11.5, color: 'var(--text3)', margin: '2px 0 0' }}>{user?.email}</p>
              </div>

              {/* Menu Items */}
              {[
                { label: 'My Profile', icon: User, onClick: () => { navigate('/settings'); setShowUserMenu(false); } },
                { label: 'Settings', icon: Settings, onClick: () => { navigate('/settings'); setShowUserMenu(false); } },
                { label: 'Notifications', icon: Bell, onClick: () => { navigate('/notifications'); setShowUserMenu(false); } },
                ...(userRole === 'super_admin' || userRole === 'admin' || userRole === 'owner' ? [
                  { label: 'Super Admin', icon: Shield, onClick: () => { navigate('/super-admin'); setShowUserMenu(false); } },
                ] : []),
              ].map((item, i) => {
                const Icon = item.icon;
                return (
                  <button
                    key={i}
                    onClick={item.onClick}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 10, width: '100%',
                      padding: '9px 12px', borderRadius: 8,
                      background: 'transparent', border: 'none', cursor: 'pointer',
                      fontSize: 13, fontWeight: 500, color: 'var(--text2)',
                      fontFamily: 'inherit', transition: '0.15s', textAlign: 'left',
                    }}
                    onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg2)'; e.currentTarget.style.color = 'var(--text)'; }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text2)'; }}
                  >
                    <Icon size={15} />
                    {item.label}
                  </button>
                );
              })}

              {/* Logout */}
              <div style={{ borderTop: '1px solid var(--border)', marginTop: 4, paddingTop: 4 }}>
                <button
                  onClick={handleLogout}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 10, width: '100%',
                    padding: '9px 12px', borderRadius: 8,
                    background: 'transparent', border: 'none', cursor: 'pointer',
                    fontSize: 13, fontWeight: 600, color: '#dc2626',
                    fontFamily: 'inherit', transition: '0.15s', textAlign: 'left',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.background = 'rgba(220,38,38,0.06)'; }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
                >
                  <LogOut size={15} />
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export default function Layout({ showFooter = true }) {
  const { theme, isAuth, user, setUser, setWorkspaces, workspaces, activeWorkspace, setActiveWorkspace, logout } = useStore()
  const [showWsMenu, setShowWsMenu] = useState(false)
  const [showCreateWs, setShowCreateWs] = useState(false)
  const [authChecked, setAuthChecked] = useState(false)

  React.useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(theme);
  }, [theme]);

  React.useEffect(() => {
    const token = localStorage.getItem('rtm_access');
    if (token && !user) {
      auth.me().then(res => {
        const data = res.data?.data || res.data;
        if (data) setUser(data);
      }).catch(() => {
        logout();
      }).finally(() => setAuthChecked(true));
    } else {
      setAuthChecked(true);
    }
  }, []);

  React.useEffect(() => {
    if (isAuth) {
      ws.list().then(res => {
        const data = res.data.data || res.data || []
        setWorkspaces(data)
        if (data.length > 0 && !activeWorkspace) {
          setActiveWorkspace(data[0])
        }
      }).catch(() => {})
    }
  }, [isAuth])

  React.useEffect(() => {
    const handler = (e) => {
      if (!e.target.closest('[data-ws-switcher]')) setShowWsMenu(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <>
      <ScrollToTop />
      <a href="#main-content" className="skip-link">Skip to main content</a>
      <style dangerouslySetInnerHTML={{ __html: a11yStyles }} />
      <div id="main-content" className={`${theme} min-h-screen bg-[var(--bg)] text-[var(--text)] transition-colors duration-500`}>
      {isAuth ? (
        <div className="flex flex-col md:flex-row h-screen overflow-hidden" style={{ background: 'var(--bg)' }}>
          <Sidebar />

          <main className="flex-1 flex flex-col min-h-0 overflow-hidden relative">
            <CommandPalette />

            {/* Top Bar with user menu */}
            <TopBar />

            {/* Main Content Area */}
            <div className="flex-1 overflow-y-auto relative">
              <ErrorBoundary>
                <Outlet />
              </ErrorBoundary>
            </div>
          </main>

          <CreateWorkspaceModal
            isOpen={showCreateWs}
            onClose={() => setShowCreateWs(false)}
            onCreated={(newWs) => { setActiveWorkspace(newWs); setWorkspaces(prev => [...prev, newWs]); }}
          />
        </div>
      ) : (
        <div className="flex flex-col min-h-screen relative">
          <Header />
          <main className="flex-1" style={{ paddingTop: 72 }}>
            <ErrorBoundary>
              <Outlet />
            </ErrorBoundary>
          </main>
          {showFooter && <Footer />}
          <ScrollToTopButton />
        </div>
      )}

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 6px; height: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(156, 163, 175, 0.3); border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(156, 163, 175, 0.5); }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </div></>
  )
}
