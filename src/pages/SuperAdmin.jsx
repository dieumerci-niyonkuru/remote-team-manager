import { useState, useMemo } from 'react';
import { useStore } from '../store';
import {
  Shield, Users, ToggleLeft, ToggleRight, Search, UserPlus, UserMinus,
  Crown, Eye, EyeOff, BarChart3, Activity, Settings, Lock, Unlock,
  CheckCircle2, XCircle, AlertTriangle, TrendingUp, Clock, Globe,
  LayoutDashboard, FolderKanban, CheckSquare, MessageSquare, Video,
  Calendar, BookOpen, Target, Sparkles, PieChart, CreditCard, Heart,
  Briefcase, Zap, FileText, Rocket, Brain, Map, GraduationCap,
  Package, Plane, Banknote, Store, Headphones, Workflow, ChevronDown,
  ChevronUp, MoreVertical, Mail, RefreshCw, Download, Filter
} from 'lucide-react';

const MOCK_USERS = [
  { id: 1, name: 'Dieu Merci', email: 'admin@nexuslabs.io', role: 'super_admin', status: 'active', lastActive: '2 min ago', avatar: 'DM', joined: 'Oct 2024' },
  { id: 2, name: 'Sarah Chen', email: 'sarah@nexuslabs.io', role: 'admin', status: 'active', lastActive: '15 min ago', avatar: 'SC', joined: 'Nov 2024' },
  { id: 3, name: 'James Wilson', email: 'james@nexuslabs.io', role: 'manager', status: 'active', lastActive: '1 hr ago', avatar: 'JW', joined: 'Dec 2024' },
  { id: 4, name: 'Maria Garcia', email: 'maria@nexuslabs.io', role: 'member', status: 'active', lastActive: '3 hrs ago', avatar: 'MG', joined: 'Jan 2025' },
  { id: 5, name: 'Alex Kim', email: 'alex@nexuslabs.io', role: 'member', status: 'suspended', lastActive: '2 days ago', avatar: 'AK', joined: 'Feb 2025' },
  { id: 6, name: 'Demo User', email: 'demo@nexuslabs.io', role: 'member', status: 'active', lastActive: '5 min ago', avatar: 'DU', joined: 'Mar 2025' },
  { id: 7, name: 'Priya Patel', email: 'priya@nexuslabs.io', role: 'manager', status: 'active', lastActive: '30 min ago', avatar: 'PP', joined: 'Apr 2025' },
  { id: 8, name: 'Tom Baker', email: 'tom@nexuslabs.io', role: 'member', status: 'inactive', lastActive: '14 days ago', avatar: 'TB', joined: 'May 2025' },
];

const PLATFORM_MODULES = [
  { key: 'dashboard', name: 'Dashboard', icon: LayoutDashboard, category: 'Core', enabled: true },
  { key: 'projects', name: 'Projects', icon: FolderKanban, category: 'Core', enabled: true },
  { key: 'tasks', name: 'Tasks', icon: CheckSquare, category: 'Core', enabled: true },
  { key: 'chat', name: 'Chat', icon: MessageSquare, category: 'Communication', enabled: true },
  { key: 'video', name: 'Video Call', icon: Video, category: 'Communication', enabled: true },
  { key: 'calendar', name: 'Calendar', icon: Calendar, category: 'Communication', enabled: true },
  { key: 'hr', name: 'HR', icon: Users, category: 'People', enabled: true },
  { key: 'payroll', name: 'Payroll', icon: Banknote, category: 'Finance', enabled: true },
  { key: 'invoices', name: 'Invoices', icon: CreditCard, category: 'Finance', enabled: true },
  { key: 'wiki', name: 'Wiki', icon: BookOpen, category: 'Knowledge', enabled: true },
  { key: 'okr', name: 'OKRs', icon: Target, category: 'Core', enabled: true },
  { key: 'analytics', name: 'Analytics', icon: PieChart, category: 'Core', enabled: true },
  { key: 'ai', name: 'AI Assistant', icon: Sparkles, category: 'Tools', enabled: true },
  { key: 'automations', name: 'Automations', icon: Zap, category: 'Tools', enabled: true },
  { key: 'workflows', name: 'Workflows', icon: Workflow, category: 'Tools', enabled: false },
  { key: 'sprints', name: 'Sprints', icon: Rocket, category: 'Core', enabled: true },
  { key: 'knowledge', name: 'Knowledge Base', icon: Brain, category: 'Knowledge', enabled: true },
  { key: 'roadmap', name: 'Roadmap', icon: Map, category: 'Core', enabled: true },
  { key: 'learning', name: 'Learning', icon: GraduationCap, category: 'People', enabled: false },
  { key: 'assets', name: 'Assets', icon: Package, category: 'Operations', enabled: true },
  { key: 'travel', name: 'Travel', icon: Plane, category: 'Operations', enabled: false },
  { key: 'vendors', name: 'Vendors', icon: Store, category: 'Operations', enabled: true },
  { key: 'service_desk', name: 'Service Desk', icon: Headphones, category: 'Operations', enabled: true },
  { key: 'benefits', name: 'Benefits', icon: Heart, category: 'People', enabled: true },
  { key: 'contracts', name: 'Contracts', icon: FileText, category: 'Finance', enabled: true },
  { key: 'proposals', name: 'Proposals', icon: Briefcase, category: 'Finance', enabled: true },
];

const ROLES = [
  { value: 'super_admin', label: 'Super Admin', color: '#C62828', bg: 'rgba(198,40,40,0.08)' },
  { value: 'admin', label: 'Admin', color: '#1976D2', bg: 'rgba(25,118,210,0.08)' },
  { value: 'manager', label: 'Manager', color: '#0D47A1', bg: 'rgba(13,71,161,0.08)' },
  { value: 'member', label: 'Member', color: '#1565C0', bg: 'rgba(21,101,192,0.08)' },
];

const STATUSES = {
  active: { label: 'Active', color: '#1565C0', bg: 'rgba(21,101,192,0.08)', icon: CheckCircle2 },
  suspended: { label: 'Suspended', color: '#1976D2', bg: 'rgba(25,118,210,0.08)', icon: AlertTriangle },
  inactive: { label: 'Inactive', color: '#94a3b8', bg: 'rgba(148,163,184,0.08)', icon: XCircle },
};

const AUDIT_LOG = [
  { id: 1, action: 'User role changed', detail: 'Sarah Chen → Admin', by: 'Dieu Merci', time: '2 min ago', type: 'role' },
  { id: 2, action: 'Module disabled', detail: 'Travel Planner', by: 'Dieu Merci', time: '15 min ago', type: 'module' },
  { id: 3, action: 'User suspended', detail: 'Alex Kim', by: 'Sarah Chen', time: '1 hr ago', type: 'user' },
  { id: 4, action: 'New user registered', detail: 'Tom Baker', by: 'System', time: '3 hrs ago', type: 'user' },
  { id: 5, action: 'Module enabled', detail: 'Service Desk', by: 'Dieu Merci', time: '5 hrs ago', type: 'module' },
  { id: 6, action: 'Password reset', detail: 'Maria Garcia', by: 'System', time: '1 day ago', type: 'security' },
];

export default function SuperAdmin() {
  const { user } = useStore();
  const [activeTab, setActiveTab] = useState('overview');
  const [users, setUsers] = useState(MOCK_USERS);
  const [modules, setModules] = useState(PLATFORM_MODULES);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [expandedUser, setExpandedUser] = useState(null);
  const [moduleCategory, setModuleCategory] = useState('all');

  const stats = useMemo(() => ({
    totalUsers: users.length,
    activeUsers: users.filter(u => u.status === 'active').length,
    suspendedUsers: users.filter(u => u.status === 'suspended').length,
    inactiveUsers: users.filter(u => u.status === 'inactive').length,
    admins: users.filter(u => u.role === 'admin' || u.role === 'super_admin').length,
    enabledModules: modules.filter(m => m.enabled).length,
    totalModules: modules.length,
  }), [users, modules]);

  const filteredUsers = useMemo(() => {
    return users.filter(u => {
      const matchesSearch = !searchQuery ||
        u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.email.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesRole = roleFilter === 'all' || u.role === roleFilter;
      const matchesStatus = statusFilter === 'all' || u.status === statusFilter;
      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [users, searchQuery, roleFilter, statusFilter]);

  const filteredModules = useMemo(() => {
    return modules.filter(m => moduleCategory === 'all' || m.category === moduleCategory);
  }, [modules, moduleCategory]);

  const moduleCategories = [...new Set(modules.map(m => m.category))];

  const toggleUserStatus = (userId) => {
    setUsers(prev => prev.map(u => {
      if (u.id !== userId) return u;
      const next = u.status === 'active' ? 'suspended' : 'active';
      return { ...u, status: next };
    }));
  };

  const changeUserRole = (userId, newRole) => {
    setUsers(prev => prev.map(u => u.id === userId ? { ...u, role: newRole } : u));
  };

  const toggleModule = (key) => {
    setModules(prev => prev.map(m => m.key === key ? { ...m, enabled: !m.enabled } : m));
  };

  const tabs = [
    { key: 'overview', label: 'Overview', icon: BarChart3 },
    { key: 'users', label: 'User Management', icon: Users },
    { key: 'modules', label: 'Feature Control', icon: Settings },
    { key: 'audit', label: 'Audit Log', icon: Activity },
  ];

  const cardStyle = {
    background: '#fff',
    border: '1px solid var(--border, #e2e8f0)',
    borderRadius: 16,
    padding: 24,
  };

  return (
    <div style={{ padding: '32px 24px', maxWidth: 1400, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 32 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{
            width: 52, height: 52, borderRadius: 14,
            background: 'linear-gradient(135deg, #1976D2, #1565C0)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 4px 14px rgba(25,118,210,0.3)',
          }}>
            <Shield size={26} color="#fff" />
          </div>
          <div>
            <h1 style={{ fontSize: 26, fontWeight: 800, color: '#0f172a', margin: 0, letterSpacing: '-0.02em' }}>
              Super Admin
            </h1>
            <p style={{ fontSize: 13, color: '#64748b', margin: 0, marginTop: 2 }}>
              Full platform management and access control
            </p>
          </div>
        </div>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          padding: '8px 16px', borderRadius: 10,
          background: 'rgba(198,40,40,0.06)', border: '1px solid rgba(198,40,40,0.15)',
        }}>
          <Crown size={16} color="#C62828" />
          <span style={{ fontSize: 12, fontWeight: 700, color: '#C62828', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Super Admin Access
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 28, borderBottom: '1px solid var(--border, #e2e8f0)', paddingBottom: 0 }}>
        {tabs.map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              style={{
                display: 'flex', alignItems: 'center', gap: 8,
                padding: '12px 20px', fontSize: 13.5, fontWeight: isActive ? 700 : 500,
                color: isActive ? '#1976D2' : '#64748b',
                background: 'none', border: 'none', cursor: 'pointer',
                borderBottom: isActive ? '2.5px solid #1976D2' : '2.5px solid transparent',
                marginBottom: -1, transition: 'all 0.15s', fontFamily: 'inherit',
              }}
            >
              <Icon size={16} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div>
          {/* Stats Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 28 }}>
            {[
              { label: 'Total Users', value: stats.totalUsers, icon: Users, color: '#1976D2', bg: 'rgba(25,118,210,0.08)', trend: '+3 this month' },
              { label: 'Active Now', value: stats.activeUsers, icon: Activity, color: '#1565C0', bg: 'rgba(21,101,192,0.08)', trend: `${Math.round(stats.activeUsers/stats.totalUsers*100)}% of total` },
              { label: 'Suspended', value: stats.suspendedUsers, icon: AlertTriangle, color: '#1976D2', bg: 'rgba(25,118,210,0.08)', trend: 'Needs review' },
              { label: 'Active Modules', value: `${stats.enabledModules}/${stats.totalModules}`, icon: Settings, color: '#0D47A1', bg: 'rgba(13,71,161,0.08)', trend: `${stats.totalModules - stats.enabledModules} disabled` },
            ].map((stat, i) => {
              const Icon = stat.icon;
              return (
                <div key={i} style={{ ...cardStyle, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                  <div>
                    <p style={{ fontSize: 12, fontWeight: 600, color: '#94a3b8', margin: 0, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{stat.label}</p>
                    <p style={{ fontSize: 32, fontWeight: 800, color: '#0f172a', margin: '8px 0 4px', letterSpacing: '-0.03em' }}>{stat.value}</p>
                    <p style={{ fontSize: 11.5, color: '#94a3b8', margin: 0 }}>{stat.trend}</p>
                  </div>
                  <div style={{ width: 44, height: 44, borderRadius: 12, background: stat.bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Icon size={20} color={stat.color} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Quick Actions + Role Distribution */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 28 }}>
            {/* Role Distribution */}
            <div style={cardStyle}>
              <h3 style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', margin: '0 0 20px' }}>Role Distribution</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {ROLES.map(role => {
                  const count = users.filter(u => u.role === role.value).length;
                  const pct = Math.round(count / users.length * 100);
                  return (
                    <div key={role.value}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                        <span style={{ fontSize: 13, fontWeight: 600, color: '#334155' }}>{role.label}</span>
                        <span style={{ fontSize: 12, color: '#94a3b8' }}>{count} users ({pct}%)</span>
                      </div>
                      <div style={{ height: 8, borderRadius: 4, background: '#f1f5f9', overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${pct}%`, borderRadius: 4, background: role.color, transition: 'width 0.5s ease' }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Quick Admin Actions */}
            <div style={cardStyle}>
              <h3 style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', margin: '0 0 20px' }}>Quick Actions</h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                {[
                  { label: 'Add User', icon: UserPlus, color: '#1976D2', action: () => setActiveTab('users') },
                  { label: 'Manage Modules', icon: Settings, color: '#0D47A1', action: () => setActiveTab('modules') },
                  { label: 'View Audit Log', icon: Activity, color: '#1565C0', action: () => setActiveTab('audit') },
                  { label: 'Export Users', icon: Download, color: '#1976D2', action: () => {} },
                  { label: 'Security Settings', icon: Lock, color: '#C62828', action: () => {} },
                  { label: 'Platform Settings', icon: Globe, color: '#1976D2', action: () => {} },
                ].map((item, i) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={i}
                      onClick={item.action}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 10,
                        padding: '12px 14px', borderRadius: 10,
                        background: '#f8fafc', border: '1px solid var(--border, #e2e8f0)',
                        cursor: 'pointer', fontFamily: 'inherit', transition: 'all 0.15s',
                        fontSize: 13, fontWeight: 600, color: '#334155',
                      }}
                      onMouseEnter={e => { e.currentTarget.style.borderColor = item.color; e.currentTarget.style.color = item.color; }}
                      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border, #e2e8f0)'; e.currentTarget.style.color = '#334155'; }}
                    >
                      <Icon size={16} color={item.color} />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Recent Activity */}
          <div style={cardStyle}>
            <h3 style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', margin: '0 0 16px' }}>Recent Admin Activity</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
              {AUDIT_LOG.slice(0, 4).map((log, i) => (
                <div key={log.id} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '14px 0',
                  borderBottom: i < 3 ? '1px solid var(--border, #e2e8f0)' : 'none',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{
                      width: 32, height: 32, borderRadius: 8,
                      background: log.type === 'role' ? 'rgba(25,118,210,0.08)' : log.type === 'module' ? 'rgba(13,71,161,0.08)' : log.type === 'security' ? 'rgba(198,40,40,0.08)' : 'rgba(21,101,192,0.08)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      {log.type === 'role' && <Crown size={14} color="#1976D2" />}
                      {log.type === 'module' && <Settings size={14} color="#0D47A1" />}
                      {log.type === 'user' && <Users size={14} color="#1565C0" />}
                      {log.type === 'security' && <Lock size={14} color="#C62828" />}
                    </div>
                    <div>
                      <p style={{ fontSize: 13, fontWeight: 600, color: '#0f172a', margin: 0 }}>{log.action}</p>
                      <p style={{ fontSize: 12, color: '#94a3b8', margin: 0 }}>{log.detail} — by {log.by}</p>
                    </div>
                  </div>
                  <span style={{ fontSize: 11.5, color: '#94a3b8', whiteSpace: 'nowrap' }}>{log.time}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Users Tab */}
      {activeTab === 'users' && (
        <div>
          {/* Toolbar */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
            <div style={{
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '8px 14px', borderRadius: 10,
              background: '#fff', border: '1px solid var(--border, #e2e8f0)',
              flex: '1 1 240px', maxWidth: 360,
            }}>
              <Search size={16} color="#94a3b8" />
              <input
                type="text"
                placeholder="Search users by name or email..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                style={{
                  border: 'none', outline: 'none', background: 'none',
                  fontSize: 13, color: '#0f172a', width: '100%', fontFamily: 'inherit',
                }}
              />
            </div>
            <select
              value={roleFilter}
              onChange={e => setRoleFilter(e.target.value)}
              style={{
                padding: '8px 14px', borderRadius: 10, fontSize: 13,
                border: '1px solid var(--border, #e2e8f0)', background: '#fff',
                color: '#334155', fontFamily: 'inherit', cursor: 'pointer',
              }}
            >
              <option value="all">All Roles</option>
              {ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              style={{
                padding: '8px 14px', borderRadius: 10, fontSize: 13,
                border: '1px solid var(--border, #e2e8f0)', background: '#fff',
                color: '#334155', fontFamily: 'inherit', cursor: 'pointer',
              }}
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
              <option value="inactive">Inactive</option>
            </select>
            <div style={{ marginLeft: 'auto', fontSize: 12, color: '#94a3b8' }}>
              {filteredUsers.length} of {users.length} users
            </div>
          </div>

          {/* Users Table */}
          <div style={{ ...cardStyle, padding: 0, overflow: 'hidden' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: '#f8fafc' }}>
                  {['User', 'Role', 'Status', 'Last Active', 'Joined', 'Actions'].map(h => (
                    <th key={h} style={{
                      padding: '12px 20px', textAlign: 'left', fontSize: 11,
                      fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase',
                      letterSpacing: '0.06em', borderBottom: '1px solid var(--border, #e2e8f0)',
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map(u => {
                  const role = ROLES.find(r => r.value === u.role);
                  const st = STATUSES[u.status];
                  const StIcon = st.icon;
                  return (
                    <tr key={u.id} style={{ borderBottom: '1px solid var(--border, #e2e8f0)' }}
                      onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                    >
                      <td style={{ padding: '14px 20px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          <div style={{
                            width: 36, height: 36, borderRadius: 10,
                            background: 'linear-gradient(135deg, #1976D2, #42A5F5)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: 12, fontWeight: 700, color: '#fff',
                          }}>{u.avatar}</div>
                          <div>
                            <p style={{ fontSize: 13, fontWeight: 600, color: '#0f172a', margin: 0 }}>{u.name}</p>
                            <p style={{ fontSize: 11.5, color: '#94a3b8', margin: 0 }}>{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '14px 20px' }}>
                        <select
                          value={u.role}
                          onChange={e => changeUserRole(u.id, e.target.value)}
                          disabled={u.role === 'super_admin'}
                          style={{
                            padding: '4px 10px', borderRadius: 8, fontSize: 12, fontWeight: 600,
                            color: role.color, background: role.bg,
                            border: `1px solid ${role.color}20`,
                            cursor: u.role === 'super_admin' ? 'not-allowed' : 'pointer',
                            fontFamily: 'inherit', opacity: u.role === 'super_admin' ? 0.7 : 1,
                          }}
                        >
                          {ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                        </select>
                      </td>
                      <td style={{ padding: '14px 20px' }}>
                        <div style={{
                          display: 'inline-flex', alignItems: 'center', gap: 6,
                          padding: '4px 10px', borderRadius: 8, fontSize: 12, fontWeight: 600,
                          color: st.color, background: st.bg,
                        }}>
                          <StIcon size={12} />
                          {st.label}
                        </div>
                      </td>
                      <td style={{ padding: '14px 20px', fontSize: 12.5, color: '#64748b' }}>{u.lastActive}</td>
                      <td style={{ padding: '14px 20px', fontSize: 12.5, color: '#64748b' }}>{u.joined}</td>
                      <td style={{ padding: '14px 20px' }}>
                        <div style={{ display: 'flex', gap: 6 }}>
                          {u.role !== 'super_admin' && (
                            <button
                              onClick={() => toggleUserStatus(u.id)}
                              title={u.status === 'active' ? 'Suspend user' : 'Activate user'}
                              style={{
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                width: 32, height: 32, borderRadius: 8,
                                background: u.status === 'active' ? 'rgba(25,118,210,0.08)' : 'rgba(21,101,192,0.08)',
                                border: 'none', cursor: 'pointer', transition: 'all 0.15s',
                              }}
                            >
                              {u.status === 'active' ? <UserMinus size={14} color="#1976D2" /> : <UserPlus size={14} color="#1565C0" />}
                            </button>
                          )}
                          <button
                            title="View details"
                            style={{
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              width: 32, height: 32, borderRadius: 8,
                              background: 'rgba(25,118,210,0.08)',
                              border: 'none', cursor: 'pointer',
                            }}
                          >
                            <Eye size={14} color="#1976D2" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modules Tab */}
      {activeTab === 'modules' && (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
            <p style={{ fontSize: 13, color: '#64748b', margin: 0 }}>
              Enable or disable platform features. Disabled modules won't appear in the sidebar for any user.
            </p>
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
              <button
                onClick={() => setModuleCategory('all')}
                style={{
                  padding: '6px 14px', borderRadius: 8, fontSize: 12, fontWeight: 600,
                  background: moduleCategory === 'all' ? '#1976D2' : '#f1f5f9',
                  color: moduleCategory === 'all' ? '#fff' : '#64748b',
                  border: 'none', cursor: 'pointer', fontFamily: 'inherit',
                }}
              >All</button>
              {moduleCategories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setModuleCategory(cat)}
                  style={{
                    padding: '6px 14px', borderRadius: 8, fontSize: 12, fontWeight: 600,
                    background: moduleCategory === cat ? '#1976D2' : '#f1f5f9',
                    color: moduleCategory === cat ? '#fff' : '#64748b',
                    border: 'none', cursor: 'pointer', fontFamily: 'inherit',
                  }}
                >{cat}</button>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 14 }}>
            {filteredModules.map(mod => {
              const Icon = mod.icon;
              return (
                <div key={mod.key} style={{
                  ...cardStyle,
                  padding: '18px 20px',
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  opacity: mod.enabled ? 1 : 0.55,
                  transition: 'all 0.2s',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <div style={{
                      width: 40, height: 40, borderRadius: 10,
                      background: mod.enabled ? 'rgba(25,118,210,0.08)' : '#f1f5f9',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      <Icon size={18} color={mod.enabled ? '#1976D2' : '#94a3b8'} />
                    </div>
                    <div>
                      <p style={{ fontSize: 13.5, fontWeight: 600, color: '#0f172a', margin: 0 }}>{mod.name}</p>
                      <p style={{ fontSize: 11, color: '#94a3b8', margin: 0 }}>{mod.category}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => toggleModule(mod.key)}
                    style={{
                      background: 'none', border: 'none', cursor: 'pointer', padding: 4,
                      display: 'flex', alignItems: 'center',
                    }}
                  >
                    {mod.enabled
                      ? <ToggleRight size={28} color="#1976D2" />
                      : <ToggleLeft size={28} color="#cbd5e1" />
                    }
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Audit Log Tab */}
      {activeTab === 'audit' && (
        <div style={cardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <h3 style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', margin: 0 }}>Admin Audit Log</h3>
            <button style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '8px 14px', borderRadius: 8, fontSize: 12, fontWeight: 600,
              background: '#f8fafc', border: '1px solid var(--border, #e2e8f0)',
              color: '#64748b', cursor: 'pointer', fontFamily: 'inherit',
            }}>
              <Download size={14} />
              Export Log
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            {AUDIT_LOG.map((log, i) => (
              <div key={log.id} style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '16px 0',
                borderBottom: i < AUDIT_LOG.length - 1 ? '1px solid var(--border, #e2e8f0)' : 'none',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{
                    width: 36, height: 36, borderRadius: 10,
                    background: log.type === 'role' ? 'rgba(25,118,210,0.08)' : log.type === 'module' ? 'rgba(13,71,161,0.08)' : log.type === 'security' ? 'rgba(198,40,40,0.08)' : 'rgba(21,101,192,0.08)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    {log.type === 'role' && <Crown size={16} color="#1976D2" />}
                    {log.type === 'module' && <Settings size={16} color="#0D47A1" />}
                    {log.type === 'user' && <Users size={16} color="#1565C0" />}
                    {log.type === 'security' && <Lock size={16} color="#C62828" />}
                  </div>
                  <div>
                    <p style={{ fontSize: 13.5, fontWeight: 600, color: '#0f172a', margin: 0 }}>{log.action}</p>
                    <p style={{ fontSize: 12, color: '#94a3b8', margin: 0 }}>{log.detail}</p>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <p style={{ fontSize: 12.5, color: '#64748b', margin: 0 }}>{log.by}</p>
                  <p style={{ fontSize: 11, color: '#94a3b8', margin: 0 }}>{log.time}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
