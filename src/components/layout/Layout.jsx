import React, { useEffect, useState, useRef } from 'react'
import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import { useStore } from '../../store'
import { auth } from '../../services/api'
import Header from './Header'
import Footer from './Footer'
import Sidebar from './Sidebar'
import QuickSearch from '../common/QuickSearch'
import { openQuickSearch, MOD_KEY } from '../../utils/searchKit'
import CreateWorkspaceModal from '../workspaces/CreateWorkspaceModal'
import Avatar from '../common/Avatar'
import NotificationBadge from './NotificationBadge'
import TimerChip from './TimerChip'
import HistoryNav from './HistoryNav'
import { AILauncher } from './AIPanel'
import ShortcutsHost, { openShortcuts } from './Shortcuts'

import ErrorBoundary from '../ErrorBoundary'
import ScrollToTopButton from '../common/ScrollToTopButton'
import AIGuide from '../common/AIGuide'
import WelcomeTour from '../common/WelcomeTour'
import { ws, presence } from '../../services/api'
import { a11yStyles } from '../../styles/a11y'
import {
  ChevronDown, Plus, Check, Settings, LogOut, Bell, Globe,
  User, Shield, Search, Menu, Sparkles, Keyboard,
} from 'lucide-react'
import toast from 'react-hot-toast'
import RegionSwitcher from './RegionSwitcher'
import { useUIStore } from '../../store/uiStore'
import { useWorkspaceStore } from '../../store/workspaceStore'

function TopBar({ onReplayTour }) {
  const { user, logout, lang = 'en', setLang, activeWorkspace } = useStore();
  const { setMobileSidebarOpen } = useUIStore();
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
  // Everyone signs up with the platform role "guest", so showing user.role
  // labelled workspace owners as "Guest". What people care about is their
  // role in the workspace they're looking at.
  const WORKSPACE_ROLE_LABEL = { owner: 'Owner', manager: 'Admin', developer: 'Member', viewer: 'Guest' };
  const roleLabel = userRole === 'super_admin'
    ? 'Super Admin'
    : WORKSPACE_ROLE_LABEL[activeWorkspace?.role] || (activeWorkspace ? 'Member' : 'No workspace yet');

  return (
    <div className="topbar-root">
      {/* Mobile: Hamburger */}
      <button
        className="topbar-hamburger"
        data-tour="menu"
        onClick={() => setMobileSidebarOpen(true)}
      >
        <Menu size={20} />
      </button>

      {/* Left: back / forward, then search */}
      <div className="topbar-left">
        <HistoryNav />
        <button
          onClick={() => openQuickSearch()}
          className="topbar-search"
          data-tour="search"
          aria-label={`Search or ask a question (${MOD_KEY}K)`}
        >
          <Search size={14} />
          <span className="topbar-search-text">Search or ask…</span>
          <span className="topbar-search-kbd">{MOD_KEY}K</span>
        </button>
      </div>

      {/* Right: RemoTeam AI, Region, timer, Notifications, User */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <AILauncher />

        <div className="topbar-hide-mobile">
          <RegionSwitcher />
        </div>

        <TimerChip />

        <NotificationBadge />

        {/* User Menu */}
        <div ref={menuRef} data-tour="account" style={{ position: 'relative' }}>
          <button
            onClick={() => setShowUserMenu(v => !v)}
            className="topbar-user-btn"
            style={{ background: showUserMenu ? 'var(--bg3)' : 'transparent' }}
          >
            <Avatar user={user} size={30} status="online" />
            <div className="topbar-user-info">
              <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text)', lineHeight: 1.2 }}>{displayName}</span>
              <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--text3)' }}>{roleLabel}</span>
            </div>
            <ChevronDown size={12} style={{ color: 'var(--text3)', transition: '0.2s', transform: showUserMenu ? 'rotate(180deg)' : 'none' }} />
          </button>

          {showUserMenu && (
            <div className="topbar-user-menu">
              <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--border)', marginBottom: 4 }}>
                <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', margin: 0 }}>{displayName}</p>
                <p style={{ fontSize: 11.5, color: 'var(--text3)', margin: '2px 0 0', wordBreak: 'break-all' }}>{user?.email}</p>
              </div>

              {[
                { label: 'My Profile', icon: User, onClick: () => { navigate('/settings'); setShowUserMenu(false); } },
                { label: 'Settings', icon: Settings, onClick: () => { navigate('/settings'); setShowUserMenu(false); } },
                { label: 'Notifications', icon: Bell, onClick: () => { navigate('/notifications'); setShowUserMenu(false); } },
                { label: 'Keyboard shortcuts', icon: Keyboard, hint: '?', onClick: () => { setShowUserMenu(false); openShortcuts(); } },
                { label: 'Take the Tour', icon: Sparkles, onClick: () => { onReplayTour?.(); setShowUserMenu(false); } },
                ...(userRole === 'super_admin' ? [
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
                    {item.hint && <kbd style={{ marginLeft: 'auto', minWidth: 20, height: 20, padding: '0 5px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 5, border: '1px solid var(--border)', borderBottomWidth: 2, background: 'var(--bg3)', fontSize: 11, fontWeight: 700, fontFamily: 'inherit', color: 'var(--text2)' }}>{item.hint}</kbd>}
                  </button>
                );
              })}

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
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) return; // let the target page scroll to its own anchor instead
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

export default function Layout({ showFooter = true }) {
  const { theme, isAuth, user, setUser, setWorkspaces, workspaces, activeWorkspace, setActiveWorkspace, logout, tourOpen: showTour, setTourOpen: setShowTour } = useStore()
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
        // The selection is persisted in localStorage, so it can outlive the
        // user's access to it (expired session → different user logs in on
        // this browser, workspace deleted, member removed). Never trust it
        // without checking it against the workspaces the server says we have.
        // Read the latest choice: a link may have switched workspace while this loaded.
        const chosen = useWorkspaceStore.getState().activeWorkspace
        const current = chosen && data.find(w => w.id === chosen.id)
        setActiveWorkspace(current || data[0] || null)
      }).catch(() => {})
    }
  }, [isAuth])

  // Links from notifications carry ?ws=<workspace id> so they open in the
  // workspace the activity happened in. Switch to it, then drop the param so
  // picking another workspace by hand isn't undone.
  const location = useLocation()
  const navigate = useNavigate()
  React.useEffect(() => {
    const params = new URLSearchParams(location.search)
    const target = params.get('ws')
    if (!target || !workspaces?.length) return
    const match = workspaces.find(w => String(w.id) === target)
    if (!match) return
    if (String(activeWorkspace?.id) !== target) setActiveWorkspace(match)
    params.delete('ws')
    const search = params.toString()
    navigate({ pathname: location.pathname, search: search ? `?${search}` : '', hash: location.hash }, { replace: true })
  }, [location.search, workspaces])

  // Keep this user's presence ("online") fresh while the app is open, so
  // teammates' online/away/offline indicators (Chat, Team, Directory) are real.
  React.useEffect(() => {
    if (!isAuth) return;
    presence.heartbeat().catch(() => {});
    const interval = setInterval(() => { presence.heartbeat().catch(() => {}); }, 60000);
    return () => clearInterval(interval);
  }, [isAuth])

  React.useEffect(() => {
    const handler = (e) => {
      if (!e.target.closest('[data-ws-switcher]')) setShowWsMenu(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // First-ever login, anywhere in the app: show the welcome tour once. The
  // flag is persisted server-side (not just localStorage) so it follows the
  // user across devices/browsers instead of re-showing on each new one.
  // Not on an invitation page, though: someone who just signed up there
  // sees the tour once they're inside the workspace.
  React.useEffect(() => {
    if (location.pathname.startsWith('/join/')) return;
    if (authChecked && isAuth && user && user.has_completed_onboarding === false) {
      setShowTour(true);
    }
  }, [authChecked, isAuth, user?.has_completed_onboarding, location.pathname]);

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
            <QuickSearch />
            <ShortcutsHost />

            {/* Top Bar with user menu */}
            <TopBar onReplayTour={() => setShowTour(true)} />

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
            onCreated={(newWs) => setActiveWorkspace(newWs)}
          />

          {showTour && <WelcomeTour onFinish={() => setShowTour(false)} />}
        </div>
      ) : (
        <div className="flex flex-col min-h-screen relative">
          <Header />
          <main className="flex-1" style={{ paddingTop: 64 }}>
            <ErrorBoundary>
              <Outlet />
            </ErrorBoundary>
          </main>
          {showFooter && <Footer />}
          <ScrollToTopButton />
          <AIGuide />
        </div>
      )}

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 6px; height: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(156, 163, 175, 0.3); border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(156, 163, 175, 0.5); }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }

        @keyframes rtm-spin { to { transform: rotate(360deg); } }
        .rtm-spin { animation: rtm-spin 1s linear infinite; }

        /* ── TopBar responsive ── */
        .topbar-left { display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1; }
        .topbar-root {
          display: flex; align-items: center; justify-content: space-between;
          height: 52px; padding: 0 20px; flex-shrink: 0;
          background: var(--bg); border-bottom: 1px solid var(--border);
        }
        .topbar-search {
          display: flex; align-items: center; gap: 8px;
          padding: 7px 14px; border-radius: 10px;
          background: var(--bg2); border: 1px solid var(--border);
          color: var(--text3); font-size: 13px; cursor: pointer;
          font-family: inherit; min-width: 240px; flex-shrink: 1;
          transition: border-color 0.15s, color 0.15s;
        }
        .topbar-search:hover { border-color: rgba(25,118,210,0.45); color: var(--text2); }
        .topbar-search-text { white-space: nowrap; }
        .topbar-search-kbd { margin-left: auto; font-size: 11px; opacity: 0.5; font-weight: 600; }
        .topbar-user-btn {
          display: flex; align-items: center; gap: 8px;
          padding: 4px 10px 4px 4px; border-radius: 10px;
          border: 1px solid transparent; cursor: pointer; transition: 0.15s;
        }
        .topbar-user-info { text-align: left; display: flex; flex-direction: column; }
        .topbar-user-menu {
          position: absolute; top: 100%; right: 0; margin-top: 6px;
          background: var(--bg); border: 1px solid var(--border);
          border-radius: 12px; box-shadow: 0 12px 40px rgba(0,0,0,0.12);
          min-width: 220px; padding: 6px; z-index: 200;
        }
        .topbar-hamburger {
          display: none; padding: 6px; border-radius: 8px;
          background: var(--bg2); border: 1px solid var(--border);
          color: var(--text); cursor: pointer; flex-shrink: 0;
        }
        .topbar-hide-mobile {}

        /* RemoTeam AI: the button and its panel */
        .topbar-ai {
          display: inline-flex; align-items: center; gap: 8px; height: 36px; padding: 0 14px 0 6px;
          border-radius: 999px; border: none; cursor: pointer; font-family: inherit;
          background: linear-gradient(135deg, #0D47A1 0%, #1976D2 55%, #42A5F5 100%);
          color: #fff; font-size: 13px; font-weight: 800; letter-spacing: 0.1px;
          box-shadow: 0 4px 14px rgba(25,118,210,0.35); transition: transform 0.15s, box-shadow 0.15s;
          position: relative; isolation: isolate;
        }
        .topbar-ai::after {
          content: ''; position: absolute; inset: -3px; border-radius: inherit; z-index: -1;
          background: linear-gradient(135deg, rgba(66,165,245,0.55), rgba(13,71,161,0.15));
          filter: blur(6px); opacity: 0.7; animation: ai-glow 3.2s ease-in-out infinite;
        }
        .topbar-ai:hover { transform: translateY(-1px); box-shadow: 0 8px 22px rgba(25,118,210,0.45); }
        .topbar-ai:focus-visible { outline: 2px solid #42A5F5; outline-offset: 2px; }
        .topbar-ai-mark { width: 26px; height: 26px; border-radius: 50%; background: rgba(255,255,255,0.16); display: inline-flex; align-items: center; justify-content: center; }
        @keyframes ai-glow { 0%, 100% { opacity: 0.45; } 50% { opacity: 0.9; } }
        @media (prefers-reduced-motion: reduce) { .topbar-ai::after { animation: none; } }
        .ai-panel-scrim { position: fixed; inset: 0; z-index: 900; background: rgba(13,27,52,0.18); }
        .ai-panel {
          position: fixed; top: 0; right: 0; bottom: 0; width: 420px; max-width: 100vw; z-index: 901;
          background: var(--bg2); border-left: 1px solid var(--border); box-shadow: -18px 0 48px rgba(13,71,161,0.18);
          display: flex; flex-direction: column; animation: ai-in 0.2s ease-out;
        }
        @keyframes ai-in { from { transform: translateX(24px); opacity: 0; } to { transform: none; opacity: 1; } }
        .ai-icon-btn { width: 32px; height: 32px; border-radius: 8px; border: 1px solid var(--border); background: var(--bg2); color: var(--text2); display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
        .ai-icon-btn:hover { background: var(--bg3); color: var(--text); }
        .ai-hero-mark { width: 84px; height: 84px; border-radius: 24px; display: flex; align-items: center; justify-content: center; background: radial-gradient(circle at 30% 25%, rgba(66,165,245,0.22), rgba(25,118,210,0.06) 70%); border: 1px solid rgba(25,118,210,0.18); }
        .ai-suggestion { text-align: left; padding: 10px 12px; border-radius: 10px; border: 1px solid var(--border); background: var(--bg); color: var(--text); font-size: 13.5px; font-weight: 600; font-family: inherit; cursor: pointer; transition: border-color 0.15s, background 0.15s; }
        .ai-suggestion:hover { border-color: rgba(25,118,210,0.5); background: rgba(25,118,210,0.06); }
        .ai-rules-toggle { display: inline-flex; align-items: center; gap: 6px; background: none; border: none; padding: 0 0 8px; color: var(--text2); font-size: 12.5px; font-weight: 700; font-family: inherit; cursor: pointer; }
        .ai-composer { display: flex; align-items: flex-end; gap: 8px; border: 1.5px solid var(--border); border-radius: 12px; padding: 8px 8px 8px 12px; background: var(--bg); }
        .ai-composer:focus-within { border-color: #1976D2; box-shadow: 0 0 0 3px rgba(25,118,210,0.12); }
        .ai-composer textarea { flex: 1; resize: none; border: none; outline: none; background: transparent !important; color: var(--text); font-family: inherit; font-size: 13.5px; line-height: 1.5; max-height: 140px; min-height: 22px; field-sizing: content; }
        .ai-composer button { width: 32px; height: 32px; border-radius: 9px; border: none; background: #1976D2; color: #fff; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; }
        .ai-composer button:disabled { background: var(--bg3); color: var(--text3); cursor: default; }
        /* The region button is styled for the dark marketing header (white
           text); on the light app top bar that made it nearly invisible. */
        .topbar-root .gt-trigger { border: 1px solid var(--border); color: var(--text2); background: var(--bg2); }
        .topbar-root .gt-trigger:hover { border-color: var(--brand); color: var(--brand); }

        @media (max-width: 768px) {
          .topbar-hamburger { display: flex; align-items: center; justify-content: center; }
          .topbar-root { padding: 0 12px; height: 48px; gap: 8px; }
          .topbar-search { min-width: 0; flex: 1; padding: 6px 10px; font-size: 12px; }
          .topbar-search-text { display: none; }
          .topbar-search-kbd { display: none; }
          .topbar-user-info { display: none; }
          .topbar-user-btn { padding: 4px; gap: 0; }
          .topbar-user-menu { right: -8px; min-width: 200px; }
          .topbar-hide-mobile { display: none; }
          .topbar-history [data-history="forward"] { display: none !important; }
          .topbar-ai { padding: 0 5px; height: 34px; }
          .topbar-ai-text { display: none; }
          .ai-panel { width: 100vw; }
        }
        /* On phones the bell menu spans the screen under the top bar. */
        @media (max-width: 560px) {
          .bell-menu { position: fixed !important; top: 54px !important; left: 8px !important; right: 8px !important; width: auto !important; }
          .bell-menu > div:nth-child(3) { max-height: calc(100vh - 210px) !important; }
        }

        /* ── Global page responsive overrides ── */
        @media (max-width: 768px) {
          .page-container, [class*="page-"] > div:first-child {
            padding-left: 12px !important;
            padding-right: 12px !important;
          }
        }
      `}</style>
    </div></>
  )
}
