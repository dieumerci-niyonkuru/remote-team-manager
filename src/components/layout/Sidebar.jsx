import { useState, useEffect, useRef } from 'react';
import * as tokens from '../../styles/tokens';
import { NavLink, useLocation } from 'react-router-dom';
import { useStore } from '../../store';
import { useUIStore } from '../../store/uiStore';
import { getT } from '../../i18n';
import CreateWorkspaceModal from '../workspaces/CreateWorkspaceModal';
import {
  LayoutDashboard, Briefcase, FolderKanban, CheckSquare,
  MessageSquare, Calendar, CalendarDays, FolderOpen, BookOpen,
  Settings, Menu, X, ChevronLeft, ChevronDown, ChevronRight,
  Users, Mail, PieChart, Target, Sparkles, Video,
  Activity, Search, Zap, BarChart3, Timer, Brain, Map,
  Receipt, FileText, AlertTriangle, CreditCard,
  Shield, Rocket, Banknote, Building2,
  Store, ShieldCheck, UserCheck, Headphones, Heart, Workflow,
  Package, FileSignature, Network, Blocks,
  LayoutTemplate, Clock, StickyNote, Mic, Bell, Palette,
  Keyboard, HelpCircle, LogOut, Trash2, Plus,
} from 'lucide-react';
import { Tooltip } from '../common/Tooltip';
import { Badge } from '../common/Badge';
import FocusTrap from '../common/FocusTrap';

function CollapsibleSection({ title, children, collapsed, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  if (collapsed) {
    return <>{children}</>;
  }
  return (
    <div>
      <button
        onClick={() => setOpen(v => !v)}
        data-section={title}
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
  const { workspaces, activeWorkspace, setActiveWorkspace, user, status, isSyncing, lang = 'en' } = useStore();
  const { mobileSidebarOpen: mobileOpen, setMobileSidebarOpen: setMobileOpen } = useUIStore();
  const t = getT(lang || 'en');
  const [collapsed, setCollapsed] = useState(false);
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
  const isAdmin = userRole === 'admin' || userRole === 'owner' || userRole === 'super_admin';
  // Platform Super Admin is a global capability (apps/accounts User.role),
  // not a per-workspace one — a workspace "owner" must not see it just for
  // owning their own workspace.
  const isSuperAdmin = user?.role === 'super_admin';

  const mainLinks = [
    { to: '/dashboard', label: t('nav.dashboard', 'Dashboard'), icon: <LayoutDashboard size={18} /> },
    { to: '/projects', label: t('nav.projects', 'Projects'), icon: <FolderKanban size={18} /> },
    { to: '/tasks', label: t('nav.tasks', 'Tasks'), icon: <CheckSquare size={18} /> },
    { to: '/sprints', label: 'Sprints', icon: <Rocket size={18} /> },
    { to: '/schedule', label: t('nav.schedule', 'Schedule'), icon: <CalendarDays size={18} /> },
  ];

  const commLinks = [
    { to: '/chat', label: t('nav.chat', 'Chat'), icon: <MessageSquare size={18} /> },
    { to: '/call', label: 'Video Call', icon: <Video size={18} /> },
    { to: '/calendar', label: t('nav.calendar', 'Calendar'), icon: <Calendar size={18} /> },
  ];

  const teamLinks = [
    { to: '/team', label: t('nav.team', 'Team'), icon: <Users size={18} /> },
    { to: '/hr', label: 'HR', icon: <Users size={18} /> },
    { to: '/invitations', label: t('invitations.title', 'Invitations'), icon: <Mail size={18} />, badge: true },
    { to: '/org-chart', label: 'Org Chart', icon: <Network size={18} /> },
  ];

  const financeLinks = [
    { to: '/invoices', label: 'Invoices', icon: <CreditCard size={18} /> },
    { to: '/payroll', label: 'Payroll', icon: <Banknote size={18} /> },
    { to: '/expenses', label: 'Expenses', icon: <Receipt size={18} /> },
    { to: '/contracts', label: 'Contracts', icon: <FileSignature size={18} /> },
    { to: '/proposals', label: 'Proposals', icon: <FileText size={18} /> },
  ];

  const knowledgeLinks = [
    { to: '/wiki', label: t('nav.wiki', 'Wiki'), icon: <BookOpen size={18} /> },
    { to: '/files', label: t('nav.files', 'Files'), icon: <FolderOpen size={18} /> },
    { to: '/knowledge', label: 'Knowledge Base', icon: <Brain size={18} /> },
    { to: '/meetings', label: 'Meeting Notes', icon: <FileText size={18} /> },
  ];

  const opsLinks = [
    { to: '/clients', label: 'Clients', icon: <Building2 size={18} /> },
    { to: '/vendors', label: 'Vendors', icon: <Store size={18} /> },
    { to: '/service-desk', label: 'Service Desk', icon: <Headphones size={18} /> },
    { to: '/sla', label: 'SLA Monitor', icon: <ShieldCheck size={18} /> },
    { to: '/incidents', label: 'Incidents', icon: <AlertTriangle size={18} /> },
    { to: '/assets', label: 'Assets', icon: <Package size={18} /> },
  ];

  const toolsLinks = [
    { to: '/okr', label: t('okr.title', 'OKRs'), icon: <Target size={18} /> },
    { to: '/roadmap', label: 'Roadmap', icon: <Map size={18} /> },
    { to: '/time-tracker', label: 'Time Tracker', icon: <Timer size={18} /> },
    { to: '/automations', label: 'Automations', icon: <Zap size={18} /> },
    { to: '/workflow-builder', label: 'Workflows', icon: <Workflow size={18} /> },
    { to: '/ai', label: t('nav.ai_assistant', 'AI Assistant'), icon: <Sparkles size={18} /> },
    { to: '/analytics', label: t('nav.analytics', 'Analytics'), icon: <PieChart size={18} /> },
    { to: '/integrations', label: 'Integrations', icon: <Blocks size={18} /> },
  ];

  const moreLinks = [
    { to: '/workspaces', label: 'Workspaces', icon: <Briefcase size={18} /> },
    { to: '/templates', label: 'Templates', icon: <LayoutTemplate size={18} /> },
    { to: '/polls', label: 'Polls', icon: <BarChart3 size={18} /> },
    { to: '/surveys', label: 'Surveys', icon: <BarChart3 size={18} /> },
    { to: '/goals', label: 'Goals', icon: <Target size={18} /> },
    { to: '/leaves', label: 'Leave Tracker', icon: <Calendar size={18} /> },
    { to: '/benefits', label: 'Benefits', icon: <Heart size={18} /> },
    { to: '/interviews', label: 'Interviews', icon: <UserCheck size={18} /> },
    { to: '/search', label: 'Search', icon: <Search size={18} /> },
  ];

  const adminLinks = [
    ...(isSuperAdmin ? [{ to: '/super-admin', label: 'Super Admin', icon: <Shield size={18} /> }] : []),
    ...(isAdmin ? [
      { to: '/settings', label: t('nav.settings', 'Settings'), icon: <Settings size={18} /> },
      { to: '/activity', label: 'Activity', icon: <Activity size={18} /> },
    ] : []),
  ];

  const SidebarContent = () => (
    <div className="flex flex-col h-full" style={{ background: 'var(--bg2)', color: 'var(--text2)', borderRight: '1px solid var(--border)', transition: 'all 0.3s' }}>

      {/* Workspace Switcher */}
      <div className="relative px-3 py-3" data-tour="workspace-switcher" style={{ borderBottom: '1px solid var(--border)' }}>
        <button
          onClick={() => setShowWorkspaceMenu(!showWorkspaceMenu)}
          className={`flex items-center gap-3 w-full p-2 transition-all ${collapsed ? 'justify-center' : ''}`}
          style={{ borderRadius: tokens.radius.md, background: 'var(--bg3)', border: '1px solid var(--border)' }}
        >
          <div
            className="w-7 h-7 flex items-center justify-center text-white shrink-0 font-bold"
            style={{ borderRadius: tokens.radius.sm, background: 'var(--brand)', fontSize: 11 }}
          >
            {activeWorkspace?.name?.charAt(0) || 'W'}
          </div>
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
                <div style={{ width: 24, height: 24, borderRadius: 6, background: 'var(--bg3)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700 }}>
                  {ws.name.charAt(0)}
                </div>
                <span title={ws.name} style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{ws.name}</span>
              </button>
            ))}
            <div style={{ borderTop: '1px solid var(--border)', marginTop: 4, paddingTop: 4 }}>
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
        {/* Main */}
        {!collapsed && <SectionLabel>Main</SectionLabel>}
        {collapsed && <Divider />}
        <NavGroup links={mainLinks} collapsed={collapsed} />

        {/* Communication */}
        {!collapsed && <SectionLabel>Communication</SectionLabel>}
        {collapsed && <Divider />}
        <NavGroup links={commLinks} collapsed={collapsed} />

        {/* Team */}
        {!collapsed && <SectionLabel>Team & HR</SectionLabel>}
        {collapsed && <Divider />}
        <NavGroup links={teamLinks} collapsed={collapsed} />

        {/* Collapsible: Finance */}
        <CollapsibleSection title="Finance" collapsed={collapsed}>
          <NavGroup links={financeLinks} collapsed={collapsed} />
        </CollapsibleSection>

        {/* Collapsible: Knowledge */}
        <CollapsibleSection title="Knowledge" collapsed={collapsed}>
          <NavGroup links={knowledgeLinks} collapsed={collapsed} />
        </CollapsibleSection>

        {/* Collapsible: Operations */}
        <CollapsibleSection title="Operations" collapsed={collapsed}>
          <NavGroup links={opsLinks} collapsed={collapsed} />
        </CollapsibleSection>

        {/* Collapsible: Tools */}
        <CollapsibleSection title="Tools & Analytics" collapsed={collapsed}>
          <NavGroup links={toolsLinks} collapsed={collapsed} />
        </CollapsibleSection>

        {/* Collapsible: More */}
        <CollapsibleSection title="More" collapsed={collapsed}>
          <NavGroup links={moreLinks} collapsed={collapsed} />
        </CollapsibleSection>

        {/* Admin */}
        {(isAdmin || isSuperAdmin) && adminLinks.length > 0 && (
          <>
            {!collapsed && <SectionLabel style={{ color: '#dc2626' }}>Admin</SectionLabel>}
            {collapsed && <Divider />}
            <NavGroup links={adminLinks} collapsed={collapsed} />
          </>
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
                { icon: <StickyNote size={15} />, label: 'Notepad', to: '/wiki' },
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
              {[
                { icon: <Trash2 size={15} />, label: 'Trash', to: '/files' },
                { icon: <LogOut size={15} />, label: 'Log out', action: 'logout' },
              ].map(item => (
                <button key={item.label}
                  onClick={() => {
                    setShowQuickTools(false);
                    if (item.action === 'logout') {
                      localStorage.removeItem('rtm_access');
                      localStorage.removeItem('rtm_refresh');
                      window.location.href = '/';
                    }
                  }}
                  style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 12px', borderRadius: 8, fontSize: 13, fontWeight: 500, color: item.action === 'logout' ? '#ef4444' : 'var(--text2)', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', width: '100%', textAlign: 'left', transition: 'background 0.15s' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--bg3)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >
                  <span style={{ color: item.action === 'logout' ? '#ef4444' : 'var(--text3)' }}>{item.icon}</span>
                  {item.label}
                </button>
              ))}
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
        data-tour="sidebar"
        className={`fixed md:sticky top-0 left-0 h-screen z-[100] transition-all duration-300 shadow-lg md:shadow-none
          ${collapsed ? 'w-[72px]' : 'w-60'}
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}
      >
        <div className="relative h-full">
          {mobileOpen ? (
            <FocusTrap>
              <SidebarContent />
            </FocusTrap>
          ) : (
            <SidebarContent />
          )}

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

function NavGroup({ links, collapsed }) {
  return (
    <div className="flex flex-col gap-0.5 px-2">
      {links.map((link) => (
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
          title={collapsed ? link.label : ''}
        >
          {({ isActive }) => (
            <Tooltip content={link.label} position="right">
              <div className="flex items-center gap-3 w-full relative" style={{ color: isActive ? 'var(--brand)' : 'var(--text3)' }}>
                {isActive && (
                  <div className="absolute" style={{ left: -8, top: '50%', transform: 'translateY(-50%)', width: 3, height: 20, background: 'var(--brand)', borderRadius: '0 2px 2px 0' }} />
                )}
                <span className="shrink-0">{link.icon}</span>
                {!collapsed && (
                  <span className="flex-1 truncate" style={{ fontSize: 13, fontWeight: isActive ? 700 : 500 }}>{link.label}</span>
                )}
                {link.badge && !collapsed && (
                  <Badge variant="primary" size="xs">New</Badge>
                )}
              </div>
            </Tooltip>
          )}
        </NavLink>
      ))}
    </div>
  );
}
