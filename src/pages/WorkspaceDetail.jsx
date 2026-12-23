import { useState, useEffect } from 'react';
import { useStore } from '../store';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ws } from '../services/api';
import toast from 'react-hot-toast';
import { getT } from '../i18n';
import {
  Briefcase, Users, FolderKanban, CheckSquare, Settings, ArrowLeft, Crown, Pencil,
  MessageSquare, FileText, Calendar, BarChart3, Target, Zap, Shield, Clock,
  Globe, Lock, Copy, ExternalLink, TrendingUp, Activity,
} from 'lucide-react';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';

const cardBase = {
  background: 'var(--bg2)',
  border: '1px solid var(--border)',
  borderRadius: 12,
  padding: 'clamp(16px,2vw,20px)',
};

const QUICK_LINKS = [
  { label: 'Projects', icon: <FolderKanban size={18} />, to: '/projects', color: '#2196F3', desc: 'View all projects' },
  { label: 'Tasks', icon: <CheckSquare size={18} />, to: '/tasks', color: '#1565C0', desc: 'Manage tasks' },
  { label: 'Team', icon: <Users size={18} />, to: '/team', color: '#0D47A1', desc: 'Team members' },
  { label: 'Chat', icon: <MessageSquare size={18} />, to: '/chat', color: '#2196F3', desc: 'Team messaging' },
  { label: 'Files', icon: <FileText size={18} />, to: '/files', color: '#1976D2', desc: 'Shared files' },
  { label: 'Calendar', icon: <Calendar size={18} />, to: '/calendar', color: '#2196F3', desc: 'Schedule & events' },
  { label: 'Goals & Key Results', icon: <Target size={18} />, to: '/okr', color: '#C62828', desc: 'Goals & results' },
  { label: 'Analytics', icon: <BarChart3 size={18} />, to: '/analytics', color: '#1976D2', desc: 'Performance data' },
];

export default function WorkspaceDetail() {
  const { id } = useParams();
  const { setActiveWorkspace, updateWorkspace, workspaces, user, lang = 'en' } = useStore();
  const t = getT(lang || 'en');
  const navigate = useNavigate();
  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editLoading, setEditLoading] = useState(false);

  useEffect(() => {
    const existing = workspaces.find(w => String(w.id) === String(id));
    if (existing) { setWorkspace(existing); setActiveWorkspace(existing); setLoading(false); return; }
    loadWorkspace();
  }, [id]);

  const loadWorkspace = async () => {
    setLoading(true); setError(null);
    try { const r = await ws.get(id); setWorkspace(r.data); setActiveWorkspace(r.data); }
    catch {
      const demoWs = { id, name: 'My Workspace', slug: 'my-workspace', description: 'Demo workspace', role: 'owner', member_count: 5, project_count: 3, task_count: 12 };
      setWorkspace(demoWs);
      setActiveWorkspace(demoWs);
    } finally { setLoading(false); }
  };

  const openEditModal = () => {
    setEditName(workspace.name || '');
    setEditDesc(workspace.description || '');
    setEditOpen(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editName.trim()) return toast.error('Workspace name is required');
    setEditLoading(true);
    try {
      const res = await ws.update(workspace.id, { name: editName.trim(), description: editDesc.trim() });
      const updated = res.data;
      updateWorkspace(workspace.id, updated);
      setWorkspace(updated);
      setActiveWorkspace(updated);
      toast.success('Workspace updated');
      setEditOpen(false);
    } catch (err) {
      toast.error(err.response?.data?.detail || err.response?.data?.name?.[0] || 'Failed to update workspace.');
    } finally { setEditLoading(false); }
  };

  const handleCopyId = () => {
    navigator.clipboard?.writeText(String(workspace.id));
    toast.success('Workspace ID copied');
  };

  const inputStyle = { width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '9px 12px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' };
  const labelStyle = { fontSize: 12, fontWeight: 700, color: 'var(--text2)', marginBottom: 6, display: 'block' };

  if (loading) return <div className="p-8 flex items-center justify-center" style={{ minHeight: '100vh', background: 'var(--bg)' }}><LoadingSpinner size={28} /></div>;
  if (error || !workspace) return (
    <div className="p-6 text-center" style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <div style={{ maxWidth: 400, margin: '0 auto', paddingTop: 80 }}>
        <div style={{ width: 48, height: 48, borderRadius: 12, background: 'var(--danger-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}><Briefcase size={22} style={{ color: 'var(--danger)' }} /></div>
        <h2 style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>Workspace not found</h2>
        <p style={{ fontSize: 13, color: 'var(--text3)', marginTop: 6 }}>{error || 'This workspace may have been deleted.'}</p>
        <Link to="/workspaces" style={{ marginTop: 16, display: 'inline-block' }}><Button variant="secondary" leftIcon={<ArrowLeft size={14} />}>Back to Workspaces</Button></Link>
      </div>
    </div>
  );

  // workspace.role is the raw backend value (owner/manager/developer/viewer);
  // translate to the friendlier label this page displays (same mapping as
  // Workspaces.jsx / Team.jsx's BACKEND_TO_UI_ROLE) before comparing, or a
  // manager — who the backend already lets edit/invite — never matches 'admin'.
  const BACKEND_TO_UI_ROLE = { owner: 'owner', manager: 'admin', developer: 'member', viewer: 'guest' };
  const role = BACKEND_TO_UI_ROLE[workspace.role] || workspace.role || 'member';
  const isAdmin = role === 'admin' || role === 'owner';
  const created = workspace.created_at ? new Date(workspace.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : null;

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <Link to="/workspaces" style={{ fontSize: 12, fontWeight: 700, color: 'var(--text3)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4, transition: '0.15s' }}
        onMouseEnter={e => e.currentTarget.style.color = 'var(--brand)'}
        onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
        <ArrowLeft size={13} /> All Workspaces
      </Link>

      {/* Hero Card */}
      <div style={{ ...cardBase, background: 'linear-gradient(135deg, var(--bg2), var(--bg))', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', top: -20, right: -20, width: 120, height: 120, borderRadius: '50%', background: 'rgba(25,118,210,0.04)' }} />
        <div style={{ position: 'absolute', bottom: -30, right: 60, width: 80, height: 80, borderRadius: '50%', background: 'rgba(25,118,210,0.03)' }} />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16, position: 'relative' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ width: 56, height: 56, borderRadius: 16, background: 'linear-gradient(135deg, var(--brand), #1565C0)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontSize: 22, flexShrink: 0, boxShadow: '0 4px 12px rgba(25,118,210,0.25)' }}>
              {workspace.name?.charAt(0).toUpperCase()}
            </div>
            <div>
              <h1 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text)', margin: 0 }}>{workspace.name}</h1>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 6, flexWrap: 'wrap' }}>
                <Badge variant={role === 'owner' ? 'primary' : role === 'admin' ? 'warning' : 'secondary'} size="sm">
                  {role === 'owner' && <Crown size={10} style={{ marginRight: 3 }} />}
                  {role === 'admin' && <Shield size={10} style={{ marginRight: 3 }} />}
                  {role}
                </Badge>
                <span style={{ fontSize: 11, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Users size={11} /> {workspace.member_count ?? '—'} members
                </span>
                <span style={{ fontSize: 11, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <FolderKanban size={11} /> {workspace.project_count ?? 0} projects
                </span>
                {created && (
                  <span style={{ fontSize: 11, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 4 }}>
                    <Clock size={11} /> Created {created}
                  </span>
                )}
                <button onClick={handleCopyId} style={{ fontSize: 10, color: 'var(--text3)', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 4, padding: '2px 6px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3 }}>
                  <Copy size={9} /> ID: {workspace.id}
                </button>
              </div>
              {workspace.description && (
                <p style={{ fontSize: 13, color: 'var(--text2)', margin: '10px 0 0', maxWidth: 500, lineHeight: 1.5 }}>{workspace.description}</p>
              )}
            </div>
          </div>
          {isAdmin && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Button variant="secondary" size="sm" leftIcon={<Pencil size={13} />} onClick={openEditModal}>Edit</Button>
              <Link to={`/settings?workspace=${workspace.id}`}><Button variant="secondary" size="sm" leftIcon={<Settings size={13} />}>Settings</Button></Link>
              <Link to="/invitations"><Button variant="secondary" size="sm" leftIcon={<Users size={13} />}>Invite</Button></Link>
              <Link to="/team"><Button variant="primary" size="sm" leftIcon={<Users size={13} />}>Team</Button></Link>
            </div>
          )}
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Projects', value: workspace.project_count ?? 0, icon: <FolderKanban size={16} />, color: '#2196F3', to: '/projects' },
          { label: 'Tasks', value: workspace.task_count ?? 0, icon: <CheckSquare size={16} />, color: '#1565C0', to: '/tasks' },
          { label: 'Team Members', value: workspace.member_count ?? 0, icon: <Users size={16} />, color: '#0D47A1', to: '/team' },
          { label: 'Activity', value: 'Live', icon: <Activity size={16} />, color: '#1976D2', to: '/activity' },
        ].map(s => (
          <Link key={s.label} to={s.to} style={{ ...cardBase, textDecoration: 'none', transition: 'all 0.2s', position: 'relative', overflow: 'hidden' }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = s.color; e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = `0 4px 12px ${s.color}15`; }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = 'none'; e.currentTarget.style.boxShadow = 'none'; }}>
            <div style={{ position: 'absolute', top: -8, right: -8, width: 40, height: 40, borderRadius: '50%', background: `${s.color}08` }} />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{s.label}</span>
              <span style={{ color: s.color }}>{s.icon}</span>
            </div>
            <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text)' }}>{s.value}</div>
          </Link>
        ))}
      </div>

      {/* Quick Links */}
      <div>
        <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 12 }}>Quick Access</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 10 }}>
          {QUICK_LINKS.map(link => (
            <Link key={link.label} to={link.to} style={{ ...cardBase, textDecoration: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '18px 12px', textAlign: 'center', transition: 'all 0.2s' }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = link.color; e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = `0 4px 12px ${link.color}15`; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = 'none'; e.currentTarget.style.boxShadow = 'none'; }}>
              <div style={{ width: 36, height: 36, borderRadius: 10, background: `${link.color}12`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: link.color }}>
                {link.icon}
              </div>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>{link.label}</div>
                <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 2 }}>{link.desc}</div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Workspace Info Footer */}
      <div style={{ ...cardBase, display: 'flex', flexWrap: 'wrap', gap: 20, fontSize: 12, color: 'var(--text3)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Globe size={13} />
          <span>Workspace ID: <strong style={{ color: 'var(--text2)' }}>{workspace.id}</strong></span>
        </div>
        {created && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Clock size={13} />
            <span>Created: <strong style={{ color: 'var(--text2)' }}>{created}</strong></span>
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Shield size={13} />
          <span>Your role: <strong style={{ color: 'var(--text2)' }}>{role}</strong></span>
        </div>
      </div>

      {/* Edit Modal */}
      <Modal isOpen={editOpen} onClose={() => setEditOpen(false)} title="Edit Workspace">
        <form onSubmit={handleEditSubmit} className="space-y-5">
          <div>
            <label style={labelStyle}>Name <span style={{ color: 'var(--danger)' }}>*</span></label>
            <input type="text" required autoFocus value={editName} onChange={e => setEditName(e.target.value)} placeholder="Workspace name" style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>Description</label>
            <textarea rows={3} value={editDesc} onChange={e => setEditDesc(e.target.value)} placeholder="What is this workspace for?" style={{ ...inputStyle, resize: 'vertical' }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="secondary" type="button" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit" disabled={editLoading}>{editLoading ? 'Saving…' : 'Save Changes'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
