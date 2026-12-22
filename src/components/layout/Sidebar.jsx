import { useState, useEffect, useRef } from 'react';
import * as tokens from '../../styles/tokens';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../../store';
import { auth } from '../../services/api';
import toast from 'react-hot-toast';
import { useUIStore } from '../../store/uiStore';
import { getT } from '../../i18n';
import CreateWorkspaceModal from '../workspaces/CreateWorkspaceModal';
import WorkspaceLogo from '../workspaces/WorkspaceLogo';
import {
  LayoutDashboard, CheckSquare, FileText,
  Settings, X, ChevronLeft, ChevronDown,
  Users, Activity, Shield,
  LayoutTemplate, Clock, StickyNote, Mic, Bell, Palette,
  Keyboard, HelpCircle, LogOut, Trash2, Plus,
} from 'lucide-react';
import { Badge } from '../common/Badge';
import { NAV_SECTIONS, navLabel } from './navConfig';
import FocusTrap from '../common/FocusTrap';
import ResizeHandle, { usePanelWidth } from '../common/ResizeHandle';

const WIDE = '(min-width: 768px)'; // below this the sidebar is a drawer

function CollapsibleSection({ id, title, children, collapsed, containsActive = false }) {
  const [open, setOpen] = useState(containsActive);
  // Landing on a page inside this section (from search, a link, a bookmark)
  // should reveal where you are instead of hiding it in a closed group.
  useEffect(() => { if (containsActive) setOpen(true); }, [containsActive]);
  if (collapsed) {
    return <div data-tour-section={id}>{children}</div>;
  }
  return (
    <div data-tour-section={id}>
      <button
        onClick={() => setOpen(v => !v)}
        data-section={id}
        aria-expanded={open}
        style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          width: '100%', padding: '6px 16px', margin: '12px 0 2px',
          background: 'none', border: 'none', cursor: 'pointer',
          fontSize: 10, fontWeight: 700, color: 'var(--text3)',
          textTransform: 'uppercase', letterSpacing: '0.08em',
          fontFamily: 'inherit',
        }}
      >
        {title}
        <ChevronDown size={12} style={{ transition: 'transform 0.2s', transform: open ? 'rotate(0deg)' : 'rotate(-90deg)' }} />
      </button>
      {open && children}
    </div>
  );
}

export default function Sidebar() {
  const { workspaces, activeWorkspace, setActiveWorkspace, user, status, isSyncing, lang = 'en', logout } = useStore();
  const navigate = useNavigate();
  // The same sign out as the user menu: the server forgets the refresh
  // token, then the app forgets the user.
  const signOut = async () => {
    try { await auth.logout(localStorage.getItem('rtm_refresh')); } catch { /* signed out here anyway */ }
    logout();
    toast.success('Signed out successfully');
    navigate('/login');
  };
  const { mobileSidebarOpen: mobileOpen, setMobileSidebarOpen: setMobileOpen } = useUIStore();
  const t = getT(lang || 'en');
  const [collapsed, setCollapsed] = useState(false);
  const [navWidth, setNavWidth, navLimits] = usePanelWidth('app-sidebar', { initial: 240, min: 200, max: 360, share: 0.25 });
  const [wide, setWide] = useState(() => window.matchMedia(WIDE).matches);
  useEffect(() => {
    const mq = window.matchMedia(WIDE);
    const on = () => setWide(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  const [showWorkspaceMenu, setShowWorkspaceMenu] = useState(false);
  const [showCreateWsModal, setShowCreateWsModal] = useState(false);
  const [showQuickTools, setShowQuickTools] = useState(false);
  const quickToolsRef = useRef(null);
  const location = useLocation();

  useEffect(() => {
    if (mobileOpen) setMobileOpen(false);
    if (showQuickTools) setShowQuickTools(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!showQuickTools) return;
    const handler = e => {
      if (quickToolsRef.current && !quickToolsRef.current.contains(e.target)) setShowQuickTools(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showQuickTools]);

  const userRole = activeWorkspace?.role || user?.role || 'member';
  // activeWorkspace.role is the backend membership role: owner/manager/
  // developer/viewer. "manager" is what the app calls Admin.
  const isAdmin = ['owner', 'manager', 'admin', 'super_admin'].includes(userRole);
  // Platform Super Admin is a global capability (apps/accounts User.role),
  // not a per-workspace one — a workspace "owner" must not see it just for
  // owning their own workspace.
  const isSuperAdmin = user?.role === 'super_admin';

  const adminLinks = [
    ...(isSuperAdmin ? [{ to: '/super-admin', label: 'Super Admin', icon: Shield, desc: 'Manage the whole platform' }] : []),
    ...(isAdmin ? [
      { to: '/settings', i18n: 'nav.settings', label: 'Settings', icon: Settings, desc: 'Workspace settings and permissions' },
      { to: '/activity', label: 'Activity', icon: Activity, desc: 'Everything that changed, and who changed it' },
    ] : []),
  ];

  const isActiveLink = (to) => location.pathname === to || location.pathname.startsWith(`${to}/`);

  // A plain element, not a component defined in here: a component created on
  // every render would remount the whole nav each time the route or store
  // changed, snapping every open section shut.
  const sidebarContent = (
    <div className="flex flex-col h-full" style={{ background: 'var(--bg2)', color: 'var(--text2)', borderRight: '1px solid var(--border)', transition: 'all 0.3s' }}>

      {/* Workspace Switcher */}
      <div className="relative px-3 py-3" data-tour="workspace-switcher" style={{ borderBottom: '1px solid var(--border)' }}>
        <button
          onClick={() => setShowWorkspaceMenu(!showWorkspaceMenu)}
          className={`flex items-center gap-3 w-full p-2 transition-all ${collapsed ? 'justify-center' : ''}`}
          style={{ borderRadius: tokens.radius.md, background: 'var(--bg3)', border: '1px solid var(--border)' }}
        >
          <WorkspaceLogo workspace={activeWorkspace} size={28} radius={7} />
          {!collapsed && (
            <>
              <div className="flex-1 text-left">
                <p style={{ fontSize: 10, color: 'var(--text3)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', margin: 0 }}>Workspace</p>
                <p title={activeWorkspace?.name || 'Select Workspace'} style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{activeWorkspace?.name || 'Select Workspace'}</p>
              </div>
              <ChevronDown size={14} style={{ color: 'var(--text3)', transition: 'transform 0.2s', transform: showWorkspaceMenu ? 'rotate(180deg)' : 'none' }} />
            </>
          )}
        </button>

        {showWorkspaceMenu && !collapsed && (
          <div
            className="absolute top-full left-3 right-3 mt-1 overflow-y-auto py-1"
            style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: tokens.radius.md, boxShadow: 'var(--shadow-lg)', zIndex: 150, maxHeight: 280 }}
          >
            {workspaces.map(ws => (
              <button
                key={ws.id}
                onClick={() => { setActiveWorkspace(ws); setShowWorkspaceMenu(false); }}
                className="flex items-center gap-3 w-full px-3 py-2 text-left transition-colors"
                style={{ background: activeWorkspace?.id === ws.id ? 'var(--brand-bg)' : 'transparent', color: activeWorkspace?.id === ws.id ? 'var(--brand)' : 'var(--text2)', minHeight: 36 }}
              >
                <WorkspaceLogo workspace={ws} size={24} radius={6} />
                <span title={ws.name} style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{ws.name}</span>
              </button>
            ))}
            <div style={{ borderTop: '1px solid var(--border)', marginTop: 4, paddingTop: 4 }}>
              {activeWorkspace && (
                <button
                  onClick={() => { navigate('/settings?tab=workspace'); setShowWorkspaceMenu(false); }}
                  className="w-full px-3 py-2 text-left transition-colors"
                  style={{ fontSize: 12, fontWeight: 700, color: 'var(--text2)', minHeight: 36 }}
                >
                  Workspace settings and picture
                </button>
              )}
              <button
                onClick={() => { setShowCreateWsModal(true); setShowWorkspaceMenu(false); }}
                className="w-full px-3 py-2 text-left transition-colors"
                style={{ fontSize: 12, fontWeight: 700, color: 'var(--brand)', minHeight: 36 }}
              >
                + Create New Workspace
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Nav Content */}
      <div className="flex-1 overflow-y-auto py-2 custom-scrollbar">
        {NAV_SECTIONS.map(section => (
          section.fixed ? (
            <div key={section.id} data-tour-section={section.id}>
              {!collapsed && <SectionLabel>{section.title}</SectionLabel>}
              {collapsed && <Divider />}
              <NavGroup links={section.links} collapsed={collapsed} t={t} />
            </div>
          ) : (
            <CollapsibleSection
              key={section.id}
              id={section.id}
              title={section.title}
              collapsed={collapsed}
              containsActive={section.links.some(l => isActiveLink(l.to))}
            >
              <NavGroup links={section.links} collapsed={collapsed} t={t} />
            </CollapsibleSection>
          )
        ))}

        {/* Admin */}
        {adminLinks.length > 0 && (
          <div data-tour-section="admin">
            {!collapsed && <SectionLabel>Admin</SectionLabel>}
            {collapsed && <Divider />}
            <NavGroup links={adminLinks} collapsed={collapsed} t={t} />
          </div>
        )}
      </div>

      {/* Quick Tools */}
      <div ref={quickToolsRef} className="px-3 py-2" style={{ borderTop: '1px solid var(--border)', position: 'relative' }}>
        <button
          onClick={() => setShowQuickTools(!showQuickTools)}
          className={`flex items-center gap-3 w-full p-2 transition-all ${collapsed ? 'justify-center' : ''}`}
          style={{ borderRadius: tokens.radius.md, background: showQuickTools ? 'var(--bg3)' : 'transparent', border: 'none', cursor: 'pointer', fontFamily: 'inherit', color: 'var(--text2)' }}
        >
          <div style={{ width: 28, height: 28, borderRadius: 8, background: 'var(--bg3)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            {user ? (
              <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--brand)' }}>{(user.first_name || user.name || 'U').charAt(0).toUpperCase()}</span>
            ) : (
              <Settings size={14} style={{ color: 'var(--text3)' }} />
            )}
          </div>
          {!collapsed && (
            <>
              <div style={{ flex: 1, textAlign: 'left' }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>{user?.first_name || 'User'}</div>
                <div style={{ fontSize: 10, color: 'var(--text3)' }}>Quick Tools</div>
              </div>
              <ChevronDown size={12} style={{ color: 'var(--text3)', transform: showQuickTools ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
            </>
          )}
        </button>

        {showQuickTools && !collapsed && (
          <div style={{
            position: 'absolute', bottom: '100%', left: 8, right: 8, marginBottom: 4,
            background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 14,
            boxShadow: '0 -8px 40px rgba(0,0,0,0.12)', zIndex: 160, overflow: 'hidden',
            maxHeight: 420, overflowY: 'auto',
          }}>
            <div style={{ padding: '8px 6px', borderBottom: '1px solid var(--border)' }}>
              {[
                { icon: <Settings size={15} />, label: 'Preferences', to: '/settings' },
                { icon: <Bell size={15} />, label: 'Notifications', to: '/notifications' },
                { icon: <Palette size={15} />, label: 'Themes', to: '/settings' },
                { icon: <Keyboard size={15} />, label: 'Keyboard shortcuts', to: '/settings', shortcut: 'Ctrl+K' },
                { icon: <HelpCircle size={15} />, label: 'Help', to: '/about' },
              ].map(item => (
                <NavLink key={item.label} to={item.to} onClick={() => setShowQuickTools(false)}
                  style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 12px', borderRadius: 8, fontSize: 13, fontWeight: 500, color: 'var(--text2)', textDecoration: 'none', transition: 'background 0.15s' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--bg3)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >
                  <span style={{ color: 'var(--text3)' }}>{item.icon}</span>
                  <span style={{ flex: 1 }}>{item.label}</span>
                  {item.shortcut && <span style={{ fontSize: 10, color: 'var(--text3)', background: 'var(--bg3)', padding: '2px 6px', borderRadius: 4, fontWeight: 600 }}>{item.shortcut}</span>}
                </NavLink>
              ))}
            </div>
            <div style={{ padding: '6px 6px 4px' }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em', padding: '4px 12px 6px' }}>Personal Tools</div>
              {[
                { icon: <Plus size={15} />, label: 'Create Task', to: '/tasks' },
                { icon: <CheckSquare size={15} />, label: 'My Work', to: '/dashboard' },
                { icon: <Clock size={15} />, label: 'Track Time', to: '/time-tracker' },
                { icon: <StickyNote size={15} />, label: 'Notepad', to: '/notepad' },
                { icon: <Mic size={15} />, label: 'Record a Clip', to: '/meetings' },
                { icon: <Bell size={15} />, label: 'Create Reminder', to: '/calendar' },
                { icon: <FileText size={15} />, label: 'Create Doc', to: '/wiki' },
                { icon: <LayoutTemplate size={15} />, label: 'Templates', to: '/templates' },
                { icon: <Users size={15} />, label: 'View People', to: '/team' },
                { icon: <LayoutDashboard size={15} />, label: 'Create Dashboard', to: '/dashboard' },
              ].map(item => (
                <NavLink key={item.label} to={item.to} onClick={() => setShowQuickTools(false)}
                  style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 12px', borderRadius: 8, fontSize: 13, fontWeight: 500, color: 'var(--text2)', textDecoration: 'none', transition: 'background 0.15s' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--bg3)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >
                  <span style={{ color: 'var(--text3)' }}>{item.icon}</span>
                  {item.label}
                </NavLink>
              ))}
            </div>
            <div style={{ padding: '4px 6px 8px', borderTop: '1px solid var(--border)' }}>
              <NavLink to="/trash" onClick={() => setShowQuickTools(false)} data-quick-trash
                style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 12px', borderRadius: 8, fontSize: 13, fontWeight: 500, color: 'var(--text2)', textDecoration: 'none', transition: 'background 0.15s' }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--bg3)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              >
                <span style={{ color: 'var(--text3)' }}><Trash2 size={15} /></span>
                Trash
              </NavLink>
              <button type="button" onClick={() => { setShowQuickTools(false); signOut(); }}
                style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 12px', borderRadius: 8, fontSize: 13, fontWeight: 500, color: '#C62828', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', width: '100%', textAlign: 'left', transition: 'background 0.15s' }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--bg3)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              >
                <span style={{ color: '#C62828' }}><LogOut size={15} /></span>
                Log out
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom: connection status */}
      <div className="px-3 py-2" style={{ borderTop: '1px solid var(--border)' }}>
        <div className="flex items-center gap-2 px-2 py-1">
          <div style={{ width: 7, height: 7, borderRadius: '50%', background: status === 'open' || user ? 'var(--success)' : status === 'connecting' ? 'var(--warning)' : 'var(--danger)', boxShadow: status === 'open' || user ? '0 0 6px var(--success)' : 'none' }} />
          {!collapsed && (
            <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              {status === 'open' || user ? 'Online' : status === 'connecting' ? 'Connecting...' : 'Offline'}
            </span>
          )}
          {!collapsed && isSyncing && (
            <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--brand)', marginLeft: 'auto' }}>Syncing</span>
          )}
        </div>
      </div>

      <CreateWorkspaceModal
        isOpen={showCreateWsModal}
        onClose={() => setShowCreateWsModal(false)}
        onCreated={(newWs) => setActiveWorkspace(newWs)}
      />
    </div>
  );

  return (
    <>
      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0"
          style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(2px)', zIndex: 90 }}
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar Container */}
      <aside
        data-tour="sidebar" data-resizable="app-sidebar"
        className={`fixed md:sticky top-0 left-0 h-screen z-[100] transition-all duration-300 shadow-lg md:shadow-none
          ${collapsed ? 'w-[72px]' : 'w-60'}
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}
        style={wide && !collapsed ? { width: navWidth } : undefined}
      >
        <div className="relative h-full">
          {mobileOpen ? (
            <FocusTrap>
              {sidebarContent}
            </FocusTrap>
          ) : (
            sidebarContent
          )}

          {wide && !collapsed && <ResizeHandle width={navWidth} onWidth={setNavWidth} limits={navLimits} edge="right" keep={640} label="Resize the sidebar" testId="app-sidebar" />}
          <button
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden md:flex absolute items-center justify-center transition-all"
            style={{ right: -12, top: 40, zIndex: 110, width: 24, height: 24, borderRadius: '50%', background: 'var(--bg2)', border: '1px solid var(--border)', color: 'var(--text3)' }}
          >
            <ChevronLeft size={14} className={`transition-transform duration-300 ${collapsed ? 'rotate-180' : ''}`} />
          </button>
          <button
            onClick={() => setMobileOpen(false)}
            className="md:hidden absolute top-3 right-3 p-1.5 rounded-lg transition-all"
            style={{ color: 'var(--text3)' }}
          >
            <X size={18} />
          </button>
        </div>
      </aside>
    </>
  );
}

function SectionLabel({ children, style }) {
  return (
    <div className="px-4 mt-4 mb-1" style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em', ...style }}>
      {children}
    </div>
  );
}

function Divider() {
  return <div style={{ height: 1, background: 'var(--border)', margin: '12px 16px' }} />;
}

function NavGroup({ links, collapsed, t }) {
  return (
    <div className="flex flex-col gap-0.5 px-2">
      {links.map((link) => {
        const label = navLabel(link, t);
        const Icon = link.icon;
        return (
          <NavLink
            key={link.to}
            to={link.to}
            style={({ isActive }) => ({
              borderRadius: tokens.radius.md,
              background: isActive ? 'rgba(25,118,210,0.1)' : 'transparent',
            })}
            className={({ isActive }) => `
              flex items-center gap-3 px-3 py-1.5 transition-all duration-200 group relative min-h-[34px]
              ${isActive ? 'font-bold' : 'hover:opacity-90'}
              ${collapsed ? 'justify-center' : ''}
            `}
            // Hover text explains the page in plain words; with the sidebar
            // collapsed to icons it also has to carry the name.
            title={collapsed ? `${label} — ${link.desc}` : link.desc}
          >
            {({ isActive }) => (
              <div className="flex items-center gap-3 w-full relative" style={{ color: isActive ? 'var(--brand)' : 'var(--text3)' }}>
                {isActive && (
                  <div className="absolute" style={{ left: -8, top: '50%', transform: 'translateY(-50%)', width: 3, height: 20, background: 'var(--brand)', borderRadius: '0 2px 2px 0' }} />
                )}
                <span className="shrink-0"><Icon size={18} /></span>
                {!collapsed && (
                  <span className="flex-1 truncate" style={{ fontSize: 13, fontWeight: isActive ? 700 : 500 }}>{label}</span>
                )}
                {link.badge && !collapsed && (
                  <Badge variant="primary" size="xs">New</Badge>
                )}
              </div>
            )}
          </NavLink>
        );
      })}
    </div>
  );
}
