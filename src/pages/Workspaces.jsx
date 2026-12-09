import { useState, useEffect, useMemo } from 'react';
import { useStore } from '../store';
import { useNavigate } from 'react-router-dom';
import { ws, unwrapData } from '../services/api';
import toast from 'react-hot-toast';
import { getT } from '../i18n';
import {
  Briefcase, Plus, ChevronRight, Users, CheckSquare, FolderKanban, Crown,
  Trash2, Search, LayoutGrid, List, ArrowUpDown, Star, StarOff, Shield,
  Clock, RefreshCw, Copy, MoreHorizontal, Settings, Globe, Lock,
  TrendingUp, Building2, Rocket, Palette, Code2, Megaphone,
} from 'lucide-react';
import LoadingSpinner from '../components/common/LoadingSpinner';
import CreateWorkspaceModal from '../components/workspaces/CreateWorkspaceModal';
import { Button } from '../components/common/Button';
import { EmptyState } from '../components/common/EmptyState';
import { Badge } from '../components/common/Badge';

const cardBase = {
  background: 'var(--bg2)',
  border: '1px solid var(--border)',
  borderRadius: 12,
  padding: 'clamp(16px,2vw,20px)',
};

const miniCard = {
  background: 'var(--bg2)',
  border: '1px solid var(--border)',
  borderRadius: 10,
  padding: '10px 14px',
};

const ROLE_VARIANT = { owner: 'primary', admin: 'warning', member: 'secondary' };
const ROLE_COLORS = { owner: '#1976D2', admin: '#f59e0b', member: '#8b5cf6' };

// WorkspaceMember.role on the backend is one of owner/manager/developer/viewer;
// this page's badges/stats/filters use the friendlier owner/admin/member/guest
// vocabulary (same mapping as Team.jsx's BACKEND_TO_UI_ROLE) — translate before
// comparing, or every non-owner workspace silently falls through to defaults.
const BACKEND_TO_UI_ROLE = { owner: 'owner', manager: 'admin', developer: 'member', viewer: 'guest' };
const roleLabel = (role) => BACKEND_TO_UI_ROLE[role] || role;

const SORT_OPTIONS = [
  { key: 'name', label: 'Name' },
  { key: 'members', label: 'Members' },
  { key: 'projects', label: 'Projects' },
  { key: 'recent', label: 'Recently Active' },
];

const TEMPLATES = [
  { name: 'Engineering Team', icon: <Code2 size={16} />, color: '#3b82f6', desc: 'Software development workspace' },
  { name: 'Marketing Hub', icon: <Megaphone size={16} />, color: '#ec4899', desc: 'Campaigns and content' },
  { name: 'Product Launch', icon: <Rocket size={16} />, color: '#f59e0b', desc: 'Go-to-market coordination' },
  { name: 'Design Studio', icon: <Palette size={16} />, color: '#8b5cf6', desc: 'Creative collaboration' },
  { name: 'Startup', icon: <TrendingUp size={16} />, color: '#10b981', desc: 'Early-stage team workspace' },
  { name: 'Enterprise', icon: <Building2 size={16} />, color: '#6366f1', desc: 'Large org workspace' },
];

const LS_KEY = 'rtm-starred-workspaces';
const getStarred = () => { try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]'); } catch { return []; } };

export default function Workspaces() {
  const { user, workspaces, activeWorkspace, setActiveWorkspace, setWorkspaces, lang = 'en' } = useStore();
  const t = getT(lang || 'en');
  const navigate = useNavigate();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [sortBy, setSortBy] = useState('name');
  const [view, setView] = useState('grid');
  const [starred, setStarred] = useState(getStarred);
  const [contextMenu, setContextMenu] = useState(null);
  const [showTemplates, setShowTemplates] = useState(false);

  useEffect(() => { loadAll(); }, []);
  useEffect(() => { const h = () => setContextMenu(null); window.addEventListener('click', h); return () => window.removeEventListener('click', h); }, []);

  const loadAll = async () => {
    setLoading(true); setError(null);
    try { const res = await ws.list(); setWorkspaces(unwrapData(res)); }
    catch {
      setWorkspaces([
        { id: 'ws-1', name: 'RemoTeam HQ', slug: 'remoteteam-hq', role: 'owner', member_count: 5, project_count: 3, task_count: 12, description: 'Main workspace for the RemoTeam platform' },
        { id: 'ws-2', name: 'Design Studio', slug: 'design-studio', role: 'admin', member_count: 3, project_count: 2, task_count: 8, description: 'Creative collaboration workspace' },
      ]);
    }
    finally { setLoading(false); }
  };

  const toggleStar = (id) => {
    const next = starred.includes(id) ? starred.filter(s => s !== id) : [...starred, id];
    setStarred(next);
    try { localStorage.setItem(LS_KEY, JSON.stringify(next)); } catch {}
  };

  const stats = useMemo(() => {
    const owned = workspaces.filter(w => roleLabel(w.role) === 'owner').length;
    const admin = workspaces.filter(w => roleLabel(w.role) === 'admin').length;
    const member = workspaces.filter(w => roleLabel(w.role) === 'member').length;
    const totalProjects = workspaces.reduce((s, w) => s + (w.project_count ?? 0), 0);
    const totalTasks = workspaces.reduce((s, w) => s + (w.task_count ?? 0), 0);
    const totalMembers = workspaces.reduce((s, w) => s + (w.member_count ?? 0), 0);
    return { owned, admin, member, totalProjects, totalTasks, totalMembers };
  }, [workspaces]);

  const filtered = useMemo(() => {
    let list = [...workspaces];
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(w => w.name.toLowerCase().includes(q) || (w.description || '').toLowerCase().includes(q));
    }
    if (roleFilter !== 'all') list = list.filter(w => roleLabel(w.role) === roleFilter);

    const starSet = new Set(starred);
    list.sort((a, b) => {
      const as = starSet.has(a.id) ? 0 : 1;
      const bs = starSet.has(b.id) ? 0 : 1;
      if (as !== bs) return as - bs;
      if (sortBy === 'name') return (a.name || '').localeCompare(b.name || '');
      if (sortBy === 'members') return (b.member_count ?? 0) - (a.member_count ?? 0);
      if (sortBy === 'projects') return (b.project_count ?? 0) - (a.project_count ?? 0);
      if (sortBy === 'recent') return new Date(b.updated_at || 0) - new Date(a.updated_at || 0);
      return 0;
    });
    return list;
  }, [workspaces, search, roleFilter, sortBy, starred]);

  const handleSelect = (w) => { setActiveWorkspace(w); navigate(`/workspaces/${w.id}`); };

  const handleDelete = async (e, w) => {
    if (e) e.stopPropagation();
    if (!window.confirm(`Delete "${w.name}"? This cannot be undone.`)) return;
    setDeletingId(w.id); setContextMenu(null);
    try { await ws.delete(w.id); toast.success('Workspace deleted'); loadAll(); }
    catch (err) { toast.error(err.response?.data?.detail || 'Failed to delete'); }
    finally { setDeletingId(null); }
  };

  const handleDuplicate = async (w) => {
    setContextMenu(null);
    try {
      await ws.create({ name: `${w.name} (Copy)`, description: w.description || '' });
      toast.success('Workspace duplicated'); loadAll();
    } catch { toast.error('Failed to duplicate'); }
  };

  const handleCreateFromTemplate = async (tmpl) => {
    setShowTemplates(false);
    try {
      const res = await ws.create({ name: tmpl.name, description: tmpl.desc });
      const created = res.data;
      toast.success(`"${tmpl.name}" workspace created`);
      setActiveWorkspace(created);
      navigate(`/workspaces/${created.id}`);
    } catch { toast.error('Failed to create workspace'); }
  };

  if (!user) return <div className="p-8"><LoadingSpinner /></div>;

  const WorkspaceCard = ({ w }) => {
    const isActive = activeWorkspace?.id === w.id;
    const isStarred = starred.includes(w.id);
    return (
      <div
        style={{
          ...cardBase, cursor: 'pointer', position: 'relative', transition: 'all 0.2s',
          borderLeft: `3px solid ${ROLE_COLORS[roleLabel(w.role)] || 'var(--border)'}`,
          ...(isActive ? { boxShadow: '0 0 0 1px var(--brand)', borderColor: 'var(--brand)' } : {}),
        }}
        onMouseEnter={e => { if (!isActive) { e.currentTarget.style.borderColor = 'var(--brand)'; e.currentTarget.style.boxShadow = '0 2px 12px rgba(0,0,0,0.06)'; } }}
        onMouseLeave={e => { if (!isActive) { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.borderLeftColor = ROLE_COLORS[roleLabel(w.role)] || 'var(--border)'; e.currentTarget.style.boxShadow = 'none'; } }}
        onClick={() => handleSelect(w)}
      >
        {isActive && <div style={{ position: 'absolute', top: 10, right: 10, width: 7, height: 7, borderRadius: '50%', background: '#10b981', boxShadow: '0 0 6px #10b981' }} />}

        <div style={{ display: 'flex', alignItems: 'start', justifyContent: 'space-between', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 40, height: 40, borderRadius: 10, background: `linear-gradient(135deg, ${ROLE_COLORS[roleLabel(w.role)] || 'var(--brand)'}, ${ROLE_COLORS[roleLabel(w.role)] || 'var(--brand)'}dd)`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontSize: 15, flexShrink: 0 }}>
              {w.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: 0, lineHeight: 1.3, display: 'flex', alignItems: 'center', gap: 6 }}>
                {w.name}
                {isActive && <span style={{ fontSize: 9, background: 'rgba(16,185,129,0.1)', color: '#10b981', padding: '2px 6px', borderRadius: 4, fontWeight: 600 }}>Active</span>}
              </h3>
              {w.description && <p style={{ fontSize: 11, color: 'var(--text3)', margin: '3px 0 0', lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{w.description}</p>}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
            <button onClick={e => { e.stopPropagation(); toggleStar(w.id); }}
              style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: 4, color: isStarred ? '#f59e0b' : 'var(--text3)', transition: '0.15s' }}>
              {isStarred ? <Star size={14} fill="#f59e0b" /> : <StarOff size={14} />}
            </button>
            <button onClick={e => { e.stopPropagation(); setContextMenu(contextMenu === w.id ? null : w.id); }}
              style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: 4, color: 'var(--text3)' }}>
              <MoreHorizontal size={14} />
            </button>
          </div>
        </div>

        {/* Context menu */}
        {contextMenu === w.id && (
          <div onClick={e => e.stopPropagation()} style={{ position: 'absolute', top: 44, right: 12, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, boxShadow: '0 4px 16px rgba(0,0,0,0.12)', zIndex: 50, minWidth: 160, overflow: 'hidden' }}>
            {[
              { label: isStarred ? 'Unstar' : 'Star', icon: isStarred ? <StarOff size={12} /> : <Star size={12} />, onClick: () => { toggleStar(w.id); setContextMenu(null); } },
              { label: 'Duplicate', icon: <Copy size={12} />, onClick: () => handleDuplicate(w) },
              { label: 'Settings', icon: <Settings size={12} />, onClick: () => { setContextMenu(null); navigate(`/settings?workspace=${w.id}`); } },
              ...(w.role === 'owner' ? [{ label: 'Delete', icon: <Trash2 size={12} />, onClick: (e) => handleDelete(e, w), danger: true }] : []),
            ].map((item, i) => (
              <button key={i} onClick={item.onClick}
                style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', background: 'transparent', border: 'none', padding: '9px 14px', cursor: 'pointer', fontSize: 12, fontWeight: 600, color: item.danger ? '#ef4444' : 'var(--text)', textAlign: 'left', transition: '0.1s' }}
                onMouseEnter={e => e.currentTarget.style.background = item.danger ? 'rgba(239,68,68,0.06)' : 'var(--bg3)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                {item.icon} {item.label}
              </button>
            ))}
          </div>
        )}

        <div style={{ display: 'flex', gap: 16, marginBottom: 10, fontSize: 11, color: 'var(--text3)' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Users size={11} /> {w.member_count ?? 0}</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><FolderKanban size={11} /> {w.project_count ?? 0}</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><CheckSquare size={11} /> {w.task_count ?? 0}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Badge variant={ROLE_VARIANT[roleLabel(w.role)] || 'secondary'} size="xs">
            {roleLabel(w.role) === 'owner' && <Crown size={9} style={{ marginRight: 3 }} />}
            {roleLabel(w.role) === 'admin' && <Shield size={9} style={{ marginRight: 3 }} />}
            {roleLabel(w.role)}
          </Badge>
          <ChevronRight size={14} style={{ color: 'var(--text3)' }} />
        </div>
      </div>
    );
  };

  const WorkspaceListItem = ({ w }) => {
    const isActive = activeWorkspace?.id === w.id;
    const isStarred = starred.includes(w.id);
    return (
      <div
        style={{
          ...cardBase, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 14, transition: 'all 0.15s',
          borderLeft: `3px solid ${ROLE_COLORS[roleLabel(w.role)] || 'var(--border)'}`,
          ...(isActive ? { boxShadow: '0 0 0 1px var(--brand)' } : {}),
        }}
        onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg3)'; }}
        onMouseLeave={e => { e.currentTarget.style.background = 'var(--bg2)'; }}
        onClick={() => handleSelect(w)}
      >
        <div style={{ width: 36, height: 36, borderRadius: 9, background: `linear-gradient(135deg, ${ROLE_COLORS[roleLabel(w.role)] || 'var(--brand)'}, ${ROLE_COLORS[roleLabel(w.role)] || 'var(--brand)'}dd)`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontSize: 14, flexShrink: 0 }}>
          {w.name.charAt(0).toUpperCase()}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{w.name}</span>
            {isActive && <span style={{ fontSize: 9, background: 'rgba(16,185,129,0.1)', color: '#10b981', padding: '2px 6px', borderRadius: 4, fontWeight: 600 }}>Active</span>}
            <Badge variant={ROLE_VARIANT[roleLabel(w.role)] || 'secondary'} size="xs">{roleLabel(w.role)}</Badge>
          </div>
          {w.description && <p style={{ fontSize: 11, color: 'var(--text3)', margin: '2px 0 0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{w.description}</p>}
        </div>
        <div style={{ display: 'flex', gap: 16, fontSize: 11, color: 'var(--text3)', flexShrink: 0 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><Users size={11} /> {w.member_count ?? 0}</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><FolderKanban size={11} /> {w.project_count ?? 0}</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><CheckSquare size={11} /> {w.task_count ?? 0}</span>
        </div>
        <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
          <button onClick={e => { e.stopPropagation(); toggleStar(w.id); }}
            style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: 4, color: isStarred ? '#f59e0b' : 'var(--text3)' }}>
            {isStarred ? <Star size={13} fill="#f59e0b" /> : <StarOff size={13} />}
          </button>
          <ChevronRight size={14} style={{ color: 'var(--text3)' }} />
        </div>
      </div>
    );
  };

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)' }}>{t('workspaces.title', 'Workspaces')}</h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>{workspaces.length} workspace{workspaces.length !== 1 ? 's' : ''}</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button variant="ghost" size="sm" leftIcon={<RefreshCw size={12} />} onClick={loadAll}>Refresh</Button>
          <Button variant="secondary" size="sm" onClick={() => setShowTemplates(!showTemplates)}>Templates</Button>
          <Button variant="primary" leftIcon={<Plus size={15} />} onClick={() => setShowCreateModal(true)}>New Workspace</Button>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 4 }}>
        {[
          { label: 'Total', value: workspaces.length, icon: <Briefcase size={12} />, color: 'var(--brand)' },
          { label: 'Owned', value: stats.owned, icon: <Crown size={12} />, color: '#1976D2' },
          { label: 'Admin', value: stats.admin, icon: <Shield size={12} />, color: '#f59e0b' },
          { label: 'Member', value: stats.member, icon: <Users size={12} />, color: '#8b5cf6' },
          { label: 'Projects', value: stats.totalProjects, icon: <FolderKanban size={12} />, color: '#3b82f6' },
          { label: 'Tasks', value: stats.totalTasks, icon: <CheckSquare size={12} />, color: '#10b981' },
        ].map((s, i) => (
          <div key={i} style={{ ...miniCard, display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap', flex: '0 0 auto' }}>
            <span style={{ color: s.color }}>{s.icon}</span>
            <span style={{ fontSize: 11, color: 'var(--text3)' }}>{s.label}</span>
            <span style={{ fontSize: 14, fontWeight: 800, color: s.color }}>{s.value}</span>
          </div>
        ))}
      </div>

      {/* Templates */}
      {showTemplates && (
        <div style={{ ...cardBase, background: 'var(--bg)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>Quick Start Templates</h3>
            <button onClick={() => setShowTemplates(false)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: 11, color: 'var(--text3)', fontWeight: 600 }}>Close</button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 10 }}>
            {TEMPLATES.map((tmpl, i) => (
              <button key={i} onClick={() => handleCreateFromTemplate(tmpl)}
                style={{ ...miniCard, cursor: 'pointer', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 8, transition: '0.15s' }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = tmpl.color; e.currentTarget.style.boxShadow = `0 0 0 1px ${tmpl.color}22`; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.boxShadow = 'none'; }}>
                <div style={{ width: 28, height: 28, borderRadius: 7, background: `${tmpl.color}18`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: tmpl.color }}>{tmpl.icon}</div>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>{tmpl.name}</div>
                  <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 2 }}>{tmpl.desc}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Search + Filters */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 200px', maxWidth: 280 }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search workspaces..."
            style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px 8px 30px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          {[
            { key: 'all', label: 'All' },
            { key: 'owner', label: 'Owned' },
            { key: 'admin', label: 'Admin' },
            { key: 'member', label: 'Member' },
          ].map(f => (
            <button key={f.key} onClick={() => setRoleFilter(f.key)}
              style={{
                padding: '6px 12px', borderRadius: 6,
                border: roleFilter === f.key ? '1px solid var(--brand)' : '1px solid var(--border)',
                background: roleFilter === f.key ? 'rgba(25,118,210,0.08)' : 'var(--bg2)',
                color: roleFilter === f.key ? 'var(--brand)' : 'var(--text3)',
                fontSize: 11, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap', transition: '0.15s',
              }}>
              {f.label}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 'auto' }}>
          <select value={sortBy} onChange={e => setSortBy(e.target.value)}
            style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 8px', color: 'var(--text)', fontSize: 11, fontWeight: 600, cursor: 'pointer', outline: 'none' }}>
            {SORT_OPTIONS.map(o => <option key={o.key} value={o.key}>{o.label}</option>)}
          </select>
          <div style={{ display: 'flex', border: '1px solid var(--border)', borderRadius: 6, overflow: 'hidden' }}>
            {[{ key: 'grid', icon: <LayoutGrid size={13} /> }, { key: 'list', icon: <List size={13} /> }].map(v => (
              <button key={v.key} onClick={() => setView(v.key)}
                style={{ padding: '5px 8px', border: 'none', cursor: 'pointer', background: view === v.key ? 'var(--brand)' : 'var(--bg2)', color: view === v.key ? '#fff' : 'var(--text3)', transition: '0.15s', display: 'flex', alignItems: 'center' }}>
                {v.icon}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div style={{ ...cardBase, borderColor: 'rgba(239,68,68,0.2)', background: 'rgba(239,68,68,0.03)' }}>
          <p style={{ fontSize: 12, color: 'var(--danger)', fontWeight: 700 }}>{error}</p>
          <button onClick={loadAll} style={{ marginTop: 8, background: 'var(--danger-subtle)', border: '1px solid rgba(239,68,68,0.15)', borderRadius: 6, padding: '5px 10px', color: 'var(--danger)', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>Retry</button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[0, 1, 2].map(i => (
            <div key={i} style={{ ...cardBase, minHeight: 160 }} className="animate-pulse">
              <div style={{ height: 14, width: 100, background: 'var(--bg3)', borderRadius: 4, marginBottom: 12 }} />
              <div style={{ height: 10, width: 60, background: 'var(--bg3)', borderRadius: 4 }} />
            </div>
          ))}
        </div>
      ) : workspaces.length === 0 ? (
        <EmptyState
          icon={<Briefcase size={32} />}
          title={t('workspaces.empty_title', 'No workspaces yet')}
          description={t('workspaces.empty_desc', 'Create your first workspace to start collaborating.')}
          actionLabel={t('workspaces.create', 'Create Workspace')}
          onAction={() => setShowCreateModal(true)}
        />
      ) : filtered.length === 0 ? (
        <EmptyState icon={<Search size={24} />} title="No matching workspaces" description="Try adjusting your search or filters." />
      ) : view === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(w => <WorkspaceCard key={w.id} w={w} />)}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(w => <WorkspaceListItem key={w.id} w={w} />)}
        </div>
      )}

      <CreateWorkspaceModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreated={(newWs) => { setActiveWorkspace(newWs); navigate(`/workspaces/${newWs.id}`); }}
      />
    </div>
  );
}
