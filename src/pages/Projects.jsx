import { useState, useEffect, useMemo } from 'react';
import { proj, task, ws, unwrapData } from '../services/api';
import { useStore } from '../store';
import useLinkParam from '../hooks/useLinkParam';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { movedToTrash } from '../utils/trashToast';
import { getT } from '../i18n';
import { format, differenceInDays, isPast } from 'date-fns';
import {
  FolderKanban, Plus, Trash2, Pencil, ChevronDown, ChevronRight, Search,
  LayoutGrid, List, BarChart3, Clock, Users, CheckSquare, AlertTriangle,
  Star, Archive, Pause, Play, Filter, ArrowUpDown, Calendar, Target,
  TrendingUp, Eye, Copy, MoreHorizontal, Zap
} from 'lucide-react';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';

const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
const miniCard = { padding: '10px 14px', background: 'var(--bg3)', borderRadius: 10, border: '1px solid var(--border)' };

const STATUS_CONFIG = {
  active: { label: 'Active', variant: 'success', color: '#10b981', icon: Play },
  completed: { label: 'Completed', variant: 'primary', color: 'var(--brand)', icon: CheckSquare },
  on_hold: { label: 'On Hold', variant: 'warning', color: '#f59e0b', icon: Pause },
  archived: { label: 'Archived', variant: 'ghost', color: 'var(--text3)', icon: Archive },
};

const TASK_STATUS_VARIANT = { todo: 'secondary', in_progress: 'primary', review: 'warning', done: 'success' };
const TASK_STATUS_LABEL = { todo: 'To Do', in_progress: 'In Progress', review: 'Review', done: 'Done' };
const TASK_STATUS_CYCLE = ['todo', 'in_progress', 'review', 'done'];

const PRIORITY_COLORS = { urgent: '#ef4444', high: '#f59e0b', medium: 'var(--brand)', low: 'var(--text3)' };

const TEMPLATES = [
  { name: 'Software Development', desc: 'Agile project with sprints, backlog, and releases', icon: '🚀', status: 'active' },
  { name: 'Marketing Campaign', desc: 'Campaign planning with content calendar and analytics', icon: '📢', status: 'active' },
  { name: 'Product Launch', desc: 'End-to-end product launch with go-to-market strategy', icon: '🎯', status: 'active' },
  { name: 'Design Sprint', desc: '5-day design sprint framework for rapid prototyping', icon: '🎨', status: 'active' },
  { name: 'Client Onboarding', desc: 'Structured onboarding flow for new clients', icon: '🤝', status: 'active' },
  { name: 'Bug Bash', desc: 'Organized bug hunting and fixing sprint', icon: '🐛', status: 'active' },
];

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'name', label: 'Name A-Z' },
  { value: 'tasks', label: 'Most Tasks' },
];

function ProgressBar({ value, size = 'md', color }) {
  const h = size === 'sm' ? 4 : 6;
  return (
    <div style={{ width: '100%', height: h, background: 'var(--bg3)', borderRadius: h, overflow: 'hidden' }}>
      <div style={{ height: '100%', width: `${Math.min(100, Math.max(0, value))}%`, background: color || 'var(--brand)', borderRadius: h, transition: 'width 0.5s ease' }} />
    </div>
  );
}

export default function Projects() {
  const { activeWorkspace, lang = 'en' } = useStore();
  const t = getT(lang || 'en');
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [projectTasks, setProjectTasks] = useState({});
  const [loadingTasks, setLoadingTasks] = useState({});
  const [editTarget, setEditTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [viewMode, setViewMode] = useState('grid');
  const [sortBy, setSortBy] = useState('newest');
  const [showTemplates, setShowTemplates] = useState(false);
  const [starred, setStarred] = useState(() => {
    try { return JSON.parse(localStorage.getItem('rtm-starred-projects') || '[]'); } catch { return []; }
  });

  useEffect(() => {
    if (activeWorkspace) loadProjects();
  }, [activeWorkspace]);

  useEffect(() => {
    try { localStorage.setItem('rtm-starred-projects', JSON.stringify(starred)); } catch {}
  }, [starred]);

  // Links from search (/projects?project=12) open that project, and ?new=1
  // opens the New Project form.
  const [linkedProject, setLinkedProject] = useState(null);
  useLinkParam('project', v => setLinkedProject(Number(v)));
  useLinkParam('new', () => setShowCreate(true));
  useEffect(() => {
    if (!linkedProject || loading) return;
    const p = projects.find(x => x.id === linkedProject);
    if (!p) return;
    setLinkedProject(null);
    setSearch('');
    setStatusFilter('all');
    setViewMode(v => (v === 'board' ? 'grid' : v));
    if (expandedId !== p.id) toggleExpand(p);
    setTimeout(() => document.querySelector(`[data-project-id="${p.id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 200);
  }, [linkedProject, projects, loading]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!linkedProject) return undefined;
    const t = setTimeout(() => { setLinkedProject(null); toast.error('That project can’t be found. If it was deleted, look in the Trash.'); }, 8000);
    return () => clearTimeout(t);
  }, [linkedProject]);

  const DEMO_PROJECTS = [
    { id: 'p1', name: 'Platform', description: 'Main product platform development', status: 'active', created_at: new Date(Date.now() - 30*86400000).toISOString(), task_count: 12, completed_count: 5 },
    { id: 'p2', name: 'Backend API', description: 'REST API and microservices', status: 'active', created_at: new Date(Date.now() - 20*86400000).toISOString(), task_count: 8, completed_count: 3 },
    { id: 'p3', name: 'DevOps', description: 'CI/CD, infrastructure, and monitoring', status: 'active', created_at: new Date(Date.now() - 15*86400000).toISOString(), task_count: 6, completed_count: 4 },
    { id: 'p4', name: 'Mobile App', description: 'iOS and Android companion app', status: 'planning', created_at: new Date(Date.now() - 5*86400000).toISOString(), task_count: 3, completed_count: 0 },
    { id: 'p5', name: 'Documentation', description: 'User guides and API docs', status: 'active', created_at: new Date(Date.now() - 10*86400000).toISOString(), task_count: 4, completed_count: 2 },
  ];

  const [demoMode, setDemoMode] = useState(false);

  const loadProjects = async () => {
    setLoading(true);
    try {
      const res = await proj.list(activeWorkspace.id);
      setProjects(unwrapData(res));
      setDemoMode(false);
    } catch {
      setProjects(DEMO_PROJECTS);
      setDemoMode(true);
    } finally {
      setLoading(false);
    }
  };

  const [boardTasks, setBoardTasks] = useState([]);
  const [boardLoading, setBoardLoading] = useState(false);

  const toggleStar = (id) => {
    setStarred(prev => prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]);
  };

  const loadBoardTasks = async () => {
    if (!activeWorkspace || projects.length === 0) return;
    setBoardLoading(true);
    try {
      const results = await Promise.all(
        projects.map(p =>
          task.list(activeWorkspace.id, p.id)
            .then(res => unwrapData(res).map(t => ({ ...t, _projectName: p.name, _projectId: p.id })))
            .catch(() => [])
        )
      );
      setBoardTasks(results.flat());
    } catch {}
    setBoardLoading(false);
  };

  useEffect(() => {
    if (viewMode === 'board' && projects.length > 0) loadBoardTasks();
  }, [viewMode, projects.length]);

  const boardStatusChange = async (taskId, projectId, oldStatus, newStatus) => {
    setBoardTasks(prev => prev.map(t => t.id === Number(taskId) ? { ...t, status: newStatus } : t));
    try {
      await task.update(activeWorkspace.id, Number(projectId), Number(taskId), { status: newStatus });
    } catch {
      setBoardTasks(prev => prev.map(t => t.id === Number(taskId) ? { ...t, status: oldStatus } : t));
      toast.error('Failed to update');
    }
  };

  const boardAddTask = async (projectId, title, status, dueDate) => {
    try {
      await task.create(activeWorkspace.id, Number(projectId), { title, status, priority: 'medium', due_date: dueDate || undefined });
      toast.success('Task created');
      loadBoardTasks();
    } catch { toast.error('Failed to create task'); }
  };

  const toggleExpand = async (p) => {
    if (expandedId === p.id) { setExpandedId(null); return; }
    setExpandedId(p.id);
    if (!projectTasks[p.id]) {
      setLoadingTasks(prev => ({ ...prev, [p.id]: true }));
      try {
        const res = await task.list(activeWorkspace.id, p.id);
        setProjectTasks(prev => ({ ...prev, [p.id]: unwrapData(res) }));
      } catch { toast.error('Failed to load tasks'); }
      finally { setLoadingTasks(prev => ({ ...prev, [p.id]: false })); }
    }
  };

  const cycleTaskStatus = async (t) => {
    // TaskSerializer uses fields = '__all__' with no override, so DRF emits
    // `project` as a flat PK integer, not a nested {id, ...} object — `t.project`
    // IS the id. (t.project?.id would silently write the optimistic update to a
    // bogus projectTasks[undefined] entry instead of the real project's list.)
    const idx = TASK_STATUS_CYCLE.indexOf(t.status);
    const next = TASK_STATUS_CYCLE[(idx + 1) % TASK_STATUS_CYCLE.length];
    setProjectTasks(prev => {
      const updated = { ...prev };
      updated[t.project] = (updated[t.project] || []).map(item => item.id === t.id ? { ...item, status: next } : item);
      return updated;
    });
    try { await task.update(activeWorkspace.id, t.project, t.id, { status: next }); }
    catch {
      toast.error('Failed to update status');
      setProjectTasks(prev => {
        const updated = { ...prev };
        updated[t.project] = (updated[t.project] || []).map(item => item.id === t.id ? { ...item, status: t.status } : item);
        return updated;
      });
    }
  };

  const cycleProjectStatus = async (p) => {
    const cycle = ['active', 'on_hold', 'completed', 'archived'];
    const idx = cycle.indexOf(p.status);
    const next = cycle[(idx + 1) % cycle.length];
    setProjects(prev => prev.map(item => item.id === p.id ? { ...item, status: next } : item));
    try { await proj.update(activeWorkspace.id, p.id, { status: next }); toast.success(`Status: ${STATUS_CONFIG[next]?.label}`); }
    catch {
      toast.error('Failed to update');
      setProjects(prev => prev.map(item => item.id === p.id ? { ...item, status: p.status } : item));
    }
  };

  const duplicateProject = async (p) => {
    try {
      await proj.create(activeWorkspace.id, { name: `${p.name} (Copy)`, description: p.description, status: 'active' });
      toast.success('Project duplicated');
      loadProjects();
    } catch { toast.error('Failed to duplicate'); }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await proj.delete(activeWorkspace.id, deleteTarget.id);
      movedToTrash({ wid: activeWorkspace.id, kind: 'project', id: deleteTarget.id, title: deleteTarget.name, onUndone: loadProjects, navigate });
      setProjects(prev => prev.filter(p => p.id !== deleteTarget.id));
      setDeleteTarget(null);
      if (expandedId === deleteTarget.id) setExpandedId(null);
    } catch (err) { toast.error(err?.response?.data?.detail || 'Couldn’t delete the project. Try again.'); }
    finally { setDeleting(false); }
  };

  const filtered = useMemo(() => {
    let list = projects;
    if (statusFilter !== 'all') list = list.filter(p => p.status === statusFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(p => p.name.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q));
    }
    const starredSet = new Set(starred);
    list = [...list].sort((a, b) => {
      const aStar = starredSet.has(a.id) ? 0 : 1;
      const bStar = starredSet.has(b.id) ? 0 : 1;
      if (aStar !== bStar) return aStar - bStar;
      if (sortBy === 'newest') return new Date(b.created_at) - new Date(a.created_at);
      if (sortBy === 'oldest') return new Date(a.created_at) - new Date(b.created_at);
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'tasks') return (b.task_count || 0) - (a.task_count || 0);
      return 0;
    });
    return list;
  }, [projects, statusFilter, search, sortBy, starred]);

  const stats = useMemo(() => ({
    total: projects.length,
    active: projects.filter(p => p.status === 'active').length,
    completed: projects.filter(p => p.status === 'completed').length,
    onHold: projects.filter(p => p.status === 'on_hold').length,
    totalTasks: projects.reduce((sum, p) => sum + (p.task_count || 0), 0),
  }), [projects]);

  const getProgress = (p) => {
    const tasks = projectTasks[p.id];
    if (!tasks || tasks.length === 0) return p.status === 'completed' ? 100 : 0;
    return Math.round((tasks.filter(t => t.status === 'done').length / tasks.length) * 100);
  };

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', margin: 0 }}>Projects</h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>{projects.length} projects in {activeWorkspace?.name || 'workspace'}</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button variant="ghost" size="sm" leftIcon={<Zap size={12} />} onClick={() => setShowTemplates(true)}>Templates</Button>
          <Button variant="primary" leftIcon={<Plus size={14} />} onClick={() => setShowCreate(true)}>New Project</Button>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 4 }}>
        {[
          { label: 'Total', value: stats.total, icon: <FolderKanban size={12} />, color: 'var(--brand)' },
          { label: 'Active', value: stats.active, icon: <Play size={12} />, color: '#10b981' },
          { label: 'Completed', value: stats.completed, icon: <CheckSquare size={12} />, color: 'var(--brand)' },
          { label: 'On Hold', value: stats.onHold, icon: <Pause size={12} />, color: '#f59e0b' },
          { label: 'Tasks', value: stats.totalTasks, icon: <Target size={12} />, color: '#8b5cf6' },
        ].map((s, i) => (
          <div key={i} style={{ ...miniCard, display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap', flex: '0 0 auto' }}>
            <span style={{ color: s.color }}>{s.icon}</span>
            <span style={{ fontSize: 11, color: 'var(--text3)' }}>{s.label}</span>
            <span style={{ fontSize: 14, fontWeight: 800, color: s.color }}>{s.value}</span>
          </div>
        ))}
      </div>

      {/* Search + Filters + View Toggle */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 200px', maxWidth: 280 }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search projects..."
            style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px 8px 30px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
        </div>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          {['all', 'active', 'on_hold', 'completed', 'archived'].map(s => (
            <button key={s} onClick={() => setStatusFilter(s)}
              style={{
                padding: '6px 12px', borderRadius: 6,
                border: statusFilter === s ? '1px solid var(--brand)' : '1px solid var(--border)',
                background: statusFilter === s ? 'rgba(25,118,210,0.08)' : 'var(--bg2)',
                color: statusFilter === s ? 'var(--brand)' : 'var(--text3)',
                fontSize: 11, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap', transition: '0.15s',
              }}>
              {s === 'all' ? 'All' : STATUS_CONFIG[s]?.label || s}
            </button>
          ))}
        </div>
        <select value={sortBy} onChange={e => setSortBy(e.target.value)}
          style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 10px', color: 'var(--text)', fontSize: 12, fontWeight: 600, cursor: 'pointer', outline: 'none' }}>
          {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <div style={{ display: 'flex', gap: 2, background: 'var(--bg3)', borderRadius: 8, padding: 2, border: '1px solid var(--border)' }}>
          {[{ mode: 'grid', icon: LayoutGrid }, { mode: 'list', icon: List }, { mode: 'board', icon: FolderKanban }].map(({ mode, icon: Icon }) => (
            <button key={mode} onClick={() => setViewMode(mode)}
              style={{
                padding: '5px 8px', borderRadius: 6, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center',
                background: viewMode === mode ? 'var(--bg2)' : 'transparent',
                color: viewMode === mode ? 'var(--brand)' : 'var(--text3)',
                transition: '0.15s',
              }}>
              <Icon size={14} />
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '60px 0' }}><LoadingSpinner size={28} /></div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<FolderKanban size={24} />}
          title={search || statusFilter !== 'all' ? 'No matching projects' : 'No projects yet'}
          description={search || statusFilter !== 'all' ? 'Try adjusting your filters.' : 'Create your first project to get started.'}
          actionLabel={!search && statusFilter === 'all' ? 'Create Project' : undefined}
          onAction={!search && statusFilter === 'all' ? () => setShowCreate(true) : undefined}
        />
      ) : viewMode === 'board' ? (
        <KanbanBoard tasks={boardTasks} projects={projects} onStatusChange={boardStatusChange} onAddTask={boardAddTask} loading={boardLoading} />
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(p => <ProjectCard key={p.id} project={p} starred={starred} onToggleStar={toggleStar} onEdit={setEditTarget} onDelete={setDeleteTarget} onCycleStatus={cycleProjectStatus} onDuplicate={duplicateProject} onExpand={toggleExpand} expandedId={expandedId} projectTasks={projectTasks} loadingTasks={loadingTasks} cycleTaskStatus={cycleTaskStatus} getProgress={getProgress} />)}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(p => <ProjectListItem key={p.id} project={p} starred={starred} onToggleStar={toggleStar} onEdit={setEditTarget} onDelete={setDeleteTarget} onCycleStatus={cycleProjectStatus} onExpand={toggleExpand} expandedId={expandedId} projectTasks={projectTasks} loadingTasks={loadingTasks} cycleTaskStatus={cycleTaskStatus} getProgress={getProgress} />)}
        </div>
      )}

      {/* Modals */}
      <CreateProjectModal isOpen={showCreate} onClose={() => setShowCreate(false)} onCreated={loadProjects} />

      {editTarget && (
        <EditProjectModal isOpen onClose={() => setEditTarget(null)} project={editTarget}
          onUpdated={updated => { setProjects(prev => prev.map(p => p.id === updated.id ? updated : p)); setEditTarget(null); }} />
      )}

      {deleteTarget && (
        <Modal isOpen onClose={() => setDeleteTarget(null)} title="Delete project?"
          footer={<div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><Button variant="ghost" onClick={() => setDeleteTarget(null)}>Cancel</Button><Button variant="danger" onClick={handleDelete} loading={deleting}>Move to Trash</Button></div>}>
          <p style={{ fontSize: 13.5, color: 'var(--text)', margin: 0, lineHeight: 1.5 }} data-delete-note><strong>{deleteTarget.name}</strong> and its tasks move to the Trash. Anyone who can delete projects can restore them from there for 30 days.</p>
        </Modal>
      )}

      {showTemplates && (
        <Modal isOpen onClose={() => setShowTemplates(false)} title="Project Templates" size="lg">
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '0 0 16px' }}>Start with a pre-built template to save time</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {TEMPLATES.map((tmpl, i) => (
              <div key={i} style={{ ...cardBase, cursor: 'pointer', display: 'flex', gap: 12, alignItems: 'flex-start', transition: 'border-color 0.2s, transform 0.2s, box-shadow 0.2s' }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--brand)'; e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 8px 24px -8px rgba(0,0,0,0.25)'; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}
                onClick={async () => {
                  try {
                    await proj.create(activeWorkspace.id, { name: tmpl.name, description: tmpl.desc, status: tmpl.status });
                    toast.success(`Created "${tmpl.name}"`);
                    setShowTemplates(false);
                    loadProjects();
                  } catch { toast.error('Failed to create from template'); }
                }}>
                <span style={{ fontSize: 28 }}>{tmpl.icon}</span>
                <div>
                  <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 4px' }}>{tmpl.name}</h3>
                  <p style={{ fontSize: 12, color: 'var(--text3)', margin: 0, lineHeight: 1.5 }}>{tmpl.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </Modal>
      )}
    </div>
  );
}

function ProjectCard({ project: p, starred, onToggleStar, onEdit, onDelete, onCycleStatus, onDuplicate, onExpand, expandedId, projectTasks, loadingTasks, cycleTaskStatus, getProgress }) {
  const [showMenu, setShowMenu] = useState(false);
  const cfg = STATUS_CONFIG[p.status] || STATUS_CONFIG.active;
  const progress = getProgress(p);
  const tasks = projectTasks[p.id] || [];
  const isStarred = starred.includes(p.id);
  const isExpanded = expandedId === p.id;
  const daysAgo = differenceInDays(new Date(), new Date(p.created_at));

  return (
    <div data-project-id={p.id} style={{ ...cardBase, display: 'flex', flexDirection: 'column', gap: 12, transition: 'border-color 0.2s, box-shadow 0.2s, transform 0.2s', position: 'relative' }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--brand)'; e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 8px 24px -8px rgba(0,0,0,0.25)'; }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; setShowMenu(false); }}>
      {/* Top row */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
        <div style={{ width: 38, height: 38, borderRadius: 10, background: `${cfg.color}15`, border: `1px solid ${cfg.color}25`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: cfg.color, flexShrink: 0, fontSize: 15, fontWeight: 800 }}>
          {p.name.charAt(0).toUpperCase()}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</h3>
            {isStarred && <Star size={11} style={{ color: '#f59e0b', fill: '#f59e0b', flexShrink: 0 }} />}
          </div>
          {p.description && (
            <p style={{ fontSize: 12, color: 'var(--text3)', margin: '2px 0 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.description}</p>
          )}
        </div>
        <div style={{ position: 'relative' }}>
          <button type="button" onClick={() => setShowMenu(!showMenu)} aria-label={`More for ${p.name}`} aria-expanded={showMenu} data-project-menu={p.id} style={{ background: 'none', border: 'none', padding: 4, cursor: 'pointer', color: 'var(--text3)', display: 'flex', borderRadius: 6 }}
            onMouseEnter={e => { e.currentTarget.style.color = 'var(--text)'; }} onMouseLeave={e => { e.currentTarget.style.color = 'var(--text3)'; }}>
            <MoreHorizontal size={16} />
          </button>
          {showMenu && (
            <div style={{ position: 'absolute', right: 0, top: '100%', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: 4, minWidth: 160, zIndex: 50, boxShadow: '0 12px 32px -8px rgba(0,0,0,0.3)' }}>
              {[
                { label: isStarred ? 'Unstar' : 'Star', icon: Star, action: () => onToggleStar(p.id) },
                { label: 'Edit', icon: Pencil, action: () => onEdit(p) },
                { label: 'Duplicate', icon: Copy, action: () => onDuplicate(p) },
                { label: 'Change Status', icon: Play, action: () => onCycleStatus(p) },
                { label: 'Move to Trash', icon: Trash2, action: () => onDelete(p), danger: true },
              ].map((item, i) => (
                <button key={i} type="button" onClick={() => { item.action(); setShowMenu(false); }} data-project-action={item.label}
                  style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '7px 10px', background: 'none', border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: 12, fontWeight: 600, color: item.danger ? '#C62828' : 'var(--text)', transition: '0.15s', textAlign: 'left' }}
                  onMouseEnter={e => { e.currentTarget.style.background = item.danger ? 'rgba(198,40,40,0.08)' : 'var(--bg3)'; }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'none'; }}>
                  <item.icon size={13} /> {item.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Status + meta */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <button onClick={() => onCycleStatus(p)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit' }}>
          <Badge variant={cfg.variant} size="xs">{cfg.label}</Badge>
        </button>
        <span style={{ fontSize: 11, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 3 }}>
          <CheckSquare size={10} /> {p.task_count ?? 0} tasks
        </span>
        <span style={{ fontSize: 11, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 3 }}>
          <Calendar size={10} /> {daysAgo === 0 ? 'Today' : `${daysAgo}d ago`}
        </span>
      </div>

      {/* Progress */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
          <span style={{ fontSize: 11, color: 'var(--text3)' }}>Progress</span>
          <span style={{ fontSize: 11, fontWeight: 700, color: progress === 100 ? '#10b981' : 'var(--brand)' }}>{progress}%</span>
        </div>
        <ProgressBar value={progress} size="sm" color={progress === 100 ? '#10b981' : 'var(--brand)'} />
      </div>

      {/* Expand tasks */}
      <button onClick={() => onExpand(p)}
        style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', cursor: 'pointer', padding: '6px 0 0', color: 'var(--brand)', fontSize: 12, fontWeight: 600 }}>
        {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        {isExpanded ? 'Hide Tasks' : 'View Tasks'}
      </button>

      {isExpanded && (
        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10 }}>
          {loadingTasks[p.id] ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '12px 0' }}><LoadingSpinner size={16} /></div>
          ) : tasks.length === 0 ? (
            <p style={{ fontSize: 12, color: 'var(--text3)', textAlign: 'center', padding: '8px 0', margin: 0 }}>No tasks yet</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {tasks.slice(0, 5).map(t => (
                <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', background: 'var(--bg3)', borderRadius: 8 }}>
                  <div style={{ width: 6, height: 6, borderRadius: 2, background: PRIORITY_COLORS[t.priority] || 'var(--text3)', flexShrink: 0 }} />
                  <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.title}</span>
                  {t.due_date && <span style={{ fontSize: 10, color: isPast(new Date(t.due_date)) && t.status !== 'done' ? '#ef4444' : 'var(--text3)', flexShrink: 0 }}>{format(new Date(t.due_date), 'MMM d')}</span>}
                  <button onClick={() => cycleTaskStatus(t)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit' }}>
                    <Badge variant={TASK_STATUS_VARIANT[t.status] || 'secondary'} size="xs">{TASK_STATUS_LABEL[t.status] || t.status}</Badge>
                  </button>
                </div>
              ))}
              {tasks.length > 5 && <span style={{ fontSize: 11, color: 'var(--text3)', textAlign: 'center' }}>+{tasks.length - 5} more</span>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ProjectListItem({ project: p, starred, onToggleStar, onEdit, onDelete, onCycleStatus, onExpand, expandedId, projectTasks, loadingTasks, cycleTaskStatus, getProgress }) {
  const cfg = STATUS_CONFIG[p.status] || STATUS_CONFIG.active;
  const progress = getProgress(p);
  const tasks = projectTasks[p.id] || [];
  const isStarred = starred.includes(p.id);
  const isExpanded = expandedId === p.id;

  return (
    <div data-project-id={p.id} style={{ ...cardBase, transition: 'border-color 0.2s, box-shadow 0.2s, transform 0.2s' }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--brand)'; e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 6px 16px -6px rgba(0,0,0,0.25)'; }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }} onClick={() => onExpand(p)}>
        <button onClick={e => { e.stopPropagation(); onToggleStar(p.id); }} style={{ background: 'none', border: 'none', padding: 2, cursor: 'pointer', color: isStarred ? '#f59e0b' : 'var(--text3)', display: 'flex' }}>
          <Star size={14} style={isStarred ? { fill: '#f59e0b' } : {}} />
        </button>
        <div style={{ width: 10, height: 10, borderRadius: '50%', background: cfg.color, flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{p.name}</span>
            <Badge variant={cfg.variant} size="xs">{cfg.label}</Badge>
          </div>
          {p.description && <p style={{ fontSize: 12, color: 'var(--text3)', margin: '2px 0 0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.description}</p>}
        </div>
        <div style={{ width: 80 }}><ProgressBar value={progress} size="sm" color={progress === 100 ? '#10b981' : 'var(--brand)'} /></div>
        <span style={{ fontSize: 11, fontWeight: 700, color: progress === 100 ? '#10b981' : 'var(--text3)', minWidth: 32, textAlign: 'right' }}>{progress}%</span>
        <span className="hidden sm:inline" style={{ fontSize: 11, color: 'var(--text3)', flexShrink: 0 }}>{p.task_count ?? 0} tasks</span>
        <span className="hidden md:inline" style={{ fontSize: 11, color: 'var(--text3)', flexShrink: 0 }}>{format(new Date(p.created_at), 'MMM d, yyyy')}</span>
        <button type="button" onClick={e => { e.stopPropagation(); onEdit(p); }} aria-label={`Edit ${p.name}`} title="Edit" style={{ background: 'none', border: 'none', padding: 4, cursor: 'pointer', color: 'var(--text3)', display: 'flex', borderRadius: 6, transition: 'color 0.15s' }}
          onMouseEnter={e => { e.currentTarget.style.color = 'var(--brand)'; }} onMouseLeave={e => { e.currentTarget.style.color = 'var(--text3)'; }}>
          <Pencil size={14} />
        </button>
        <button type="button" onClick={e => { e.stopPropagation(); onDelete(p); }} aria-label={`Delete ${p.name}`} title="Move to Trash" style={{ background: 'none', border: 'none', padding: 4, cursor: 'pointer', color: 'var(--text3)', display: 'flex', borderRadius: 6, transition: 'color 0.15s' }}
          onMouseEnter={e => { e.currentTarget.style.color = '#C62828'; }} onMouseLeave={e => { e.currentTarget.style.color = 'var(--text3)'; }}>
          <Trash2 size={14} />
        </button>
        {isExpanded ? <ChevronDown size={14} style={{ color: 'var(--text3)', flexShrink: 0 }} /> : <ChevronRight size={14} style={{ color: 'var(--text3)', flexShrink: 0 }} />}
      </div>

      {isExpanded && (
        <div style={{ borderTop: '1px solid var(--border)', marginTop: 12, paddingTop: 12 }}>
          {loadingTasks[p.id] ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '16px 0' }}><LoadingSpinner size={18} /></div>
          ) : tasks.length === 0 ? (
            <p style={{ fontSize: 12, color: 'var(--text3)', textAlign: 'center', padding: '12px 0', margin: 0 }}>No tasks</p>
          ) : (
            <div className="space-y-2">
              {tasks.map(t => (
                <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', background: 'var(--bg3)', borderRadius: 8 }}>
                  <div style={{ width: 6, height: 6, borderRadius: 2, background: PRIORITY_COLORS[t.priority] || 'var(--text3)', flexShrink: 0 }} />
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.title}</span>
                  <Badge variant={t.priority === 'urgent' ? 'danger' : t.priority === 'high' ? 'warning' : t.priority === 'medium' ? 'primary' : 'ghost'} size="xs">{t.priority}</Badge>
                  {t.due_date && <span style={{ fontSize: 11, color: 'var(--text3)', flexShrink: 0 }}>{format(new Date(t.due_date), 'MMM d')}</span>}
                  <button onClick={() => cycleTaskStatus(t)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit' }}>
                    <Badge variant={TASK_STATUS_VARIANT[t.status] || 'secondary'} size="xs">{TASK_STATUS_LABEL[t.status] || t.status}</Badge>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function KanbanBoard({ tasks, projects, onStatusChange, onAddTask, loading }) {
  const [dragOverCol, setDragOverCol] = useState(null);
  const [addingIn, setAddingIn] = useState(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskProject, setNewTaskProject] = useState('');
  const [newTaskDeadline, setNewTaskDeadline] = useState('');

  const columns = TASK_STATUS_CYCLE.map(status => ({
    status,
    label: TASK_STATUS_LABEL[status],
    tasks: tasks.filter(t => t.status === status),
    color: status === 'todo' ? '#6b7280' : status === 'in_progress' ? '#1976D2' : status === 'review' ? '#f59e0b' : '#10b981',
  }));

  const handleDragStart = (e, t) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', JSON.stringify({ id: t.id, projectId: t._projectId || t.project?.id, status: t.status }));
    e.currentTarget.style.opacity = '0.4';
    e.currentTarget.style.transform = 'rotate(2deg)';
  };

  const handleDragEnd = (e) => {
    e.currentTarget.style.opacity = '1';
    e.currentTarget.style.transform = '';
    setDragOverCol(null);
  };

  const handleDrop = (e, newStatus) => {
    e.preventDefault();
    setDragOverCol(null);
    try {
      const data = JSON.parse(e.dataTransfer.getData('text/plain'));
      if (data.status !== newStatus) onStatusChange(data.id, data.projectId, data.status, newStatus);
    } catch {}
  };

  const handleAddTask = () => {
    if (!newTaskTitle.trim() || !newTaskProject) return;
    onAddTask(newTaskProject, newTaskTitle.trim(), addingIn, newTaskDeadline);
    setNewTaskTitle('');
    setNewTaskProject('');
    setNewTaskDeadline('');
    setAddingIn(null);
  };

  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', padding: '60px 0' }}><LoadingSpinner size={28} /></div>;
  if (tasks.length === 0 && projects.length > 0) return (
    <EmptyState icon={<FolderKanban size={24} />} title="No tasks yet" description="Create tasks in your projects to see them on the board." />
  );

  return (
    <div style={{ display: 'flex', gap: 14, overflowX: 'auto', paddingBottom: 16, minHeight: 420 }}>
      {columns.map(col => (
        <div key={col.status}
          onDragOver={e => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setDragOverCol(col.status); }}
          onDragLeave={() => setDragOverCol(null)}
          onDrop={e => handleDrop(e, col.status)}
          style={{
            flex: '0 0 280px', minWidth: 280, background: dragOverCol === col.status ? 'rgba(25,118,210,0.04)' : 'var(--bg2)',
            borderRadius: 14, border: `1.5px solid ${dragOverCol === col.status ? 'var(--brand)' : 'var(--border)'}`,
            display: 'flex', flexDirection: 'column', transition: 'border-color 0.2s, background 0.2s',
          }}>
          {/* Column header */}
          <div style={{ padding: '14px 14px 10px', display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 10, height: 10, borderRadius: '50%', background: col.color, flexShrink: 0 }} />
            <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--text)', flex: 1, letterSpacing: '-0.01em' }}>{col.label}</span>
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', background: 'var(--bg3)', padding: '2px 8px', borderRadius: 10, minWidth: 20, textAlign: 'center' }}>{col.tasks.length}</span>
            <button onClick={() => { setAddingIn(col.status); setNewTaskProject(projects[0]?.id ? String(projects[0].id) : ''); }}
              style={{ background: 'none', border: 'none', padding: 2, cursor: 'pointer', color: col.color, display: 'flex', borderRadius: 4, transition: 'color 0.15s' }}
              onMouseEnter={e => { e.currentTarget.style.color = 'var(--brand)'; }}
              onMouseLeave={e => { e.currentTarget.style.color = col.color; }}>
              <Plus size={16} />
            </button>
          </div>
          <div style={{ width: '100%', height: 2, background: col.color, opacity: 0.6 }} />

          {/* Task cards */}
          <div style={{ flex: 1, padding: 8, display: 'flex', flexDirection: 'column', gap: 8, overflowY: 'auto', maxHeight: 'calc(100vh - 340px)' }}>
            {col.tasks.map(t => (
              <div key={t.id} draggable onDragStart={e => handleDragStart(e, t)} onDragEnd={handleDragEnd}
                style={{
                  background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 10, padding: '12px 14px',
                  cursor: 'grab', transition: 'box-shadow 0.2s, transform 0.15s, border-color 0.15s',
                }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = `${col.color}60`; e.currentTarget.style.boxShadow = '0 4px 14px rgba(0,0,0,0.07)'; e.currentTarget.style.transform = 'translateY(-1px)'; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.boxShadow = ''; e.currentTarget.style.transform = ''; }}>
                {/* Project breadcrumb */}
                <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text3)', marginBottom: 6, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <FolderKanban size={9} />
                  {t._projectName || 'Project'}
                </div>
                {/* Task title */}
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', lineHeight: 1.4, marginBottom: 10 }}>{t.title}</div>
                {/* Meta row */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {/* Priority flag */}
                  <div title={t.priority} style={{ width: 16, height: 5, borderRadius: 3, background: PRIORITY_COLORS[t.priority] || 'var(--text3)' }} />
                  {/* Due date */}
                  {t.due_date && (
                    <span style={{ fontSize: 10, fontWeight: 600, color: isPast(new Date(t.due_date)) && t.status !== 'done' ? '#ef4444' : 'var(--text3)', display: 'flex', alignItems: 'center', gap: 2 }}>
                      <Calendar size={9} /> {format(new Date(t.due_date), 'MMM d')}
                    </span>
                  )}
                  <div style={{ flex: 1 }} />
                  {/* Assignee avatar */}
                  {(t.assigned_to_name || t.assigned_to) && (
                    <div style={{ width: 24, height: 24, borderRadius: '50%', background: `${col.color}20`, border: `1.5px solid ${col.color}40`, color: col.color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 800 }}>
                      {(t.assigned_to_name || 'U').charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Add task area */}
          <div style={{ padding: '6px 8px 10px' }}>
            {addingIn === col.status ? (
              <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 10, padding: 10 }}>
                <input autoFocus value={newTaskTitle} onChange={e => setNewTaskTitle(e.target.value)}
                  placeholder="Task name..." onKeyDown={e => { if (e.key === 'Escape') { setAddingIn(null); setNewTaskTitle(''); } if (e.key === 'Enter') handleAddTask(); }}
                  style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', marginBottom: 6 }} />
                <select value={newTaskProject} onChange={e => setNewTaskProject(e.target.value)}
                  style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 10px', color: 'var(--text)', fontSize: 11, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', cursor: 'pointer', marginBottom: 6 }}>
                  <option value="">Select project</option>
                  {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <input type="date" value={newTaskDeadline} onChange={e => setNewTaskDeadline(e.target.value)}
                  title="Deadline (optional)"
                  style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 10px', color: 'var(--text)', fontSize: 11, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', cursor: 'pointer', marginBottom: 8 }} />
                <div style={{ display: 'flex', gap: 6 }}>
                  <button onClick={() => { setAddingIn(null); setNewTaskTitle(''); setNewTaskProject(''); setNewTaskDeadline(''); }}
                    style={{ padding: '5px 12px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text3)', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>Cancel</button>
                  <button onClick={handleAddTask}
                    style={{ padding: '5px 12px', borderRadius: 6, border: 'none', background: 'var(--brand)', color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', opacity: !newTaskTitle.trim() || !newTaskProject ? 0.5 : 1 }}>Save</button>
                </div>
              </div>
            ) : (
              <button onClick={() => { setAddingIn(col.status); setNewTaskProject(projects[0]?.id ? String(projects[0].id) : ''); }}
                style={{ width: '100%', padding: '8px 12px', borderRadius: 8, background: 'transparent', border: '1px dashed var(--border)', color: 'var(--text3)', fontSize: 12, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, transition: 'all 0.15s', fontFamily: 'inherit' }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--brand)'; e.currentTarget.style.color = 'var(--brand)'; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text3)'; }}>
                <Plus size={12} /> NEW TASK
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function CreateProjectModal({ isOpen, onClose, onCreated }) {
  const { activeWorkspace, workspaces, setActiveWorkspace } = useStore();
  const [selectedWs, setSelectedWs] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('active');
  const [loading, setLoading] = useState(false);

  useEffect(() => { if (isOpen && activeWorkspace) setSelectedWs(String(activeWorkspace.id)); }, [isOpen, activeWorkspace]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !selectedWs) return;
    setLoading(true);
    try {
      await proj.create(Number(selectedWs), { name, description, status });
      toast.success('Project created!');
      setName(''); setDescription(''); setStatus('active');
      onClose(); onCreated?.();
    } catch (err) { toast.error(err.response?.data?.detail || 'Failed to create project'); }
    finally { setLoading(false); }
  };

  const inputStyle = { width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '9px 12px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' };
  const labelStyle = { fontSize: 12, fontWeight: 700, color: 'var(--text2)', marginBottom: 6, display: 'block' };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create Project"
      footer={<div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={handleSubmit} loading={loading}>Create Project</Button></div>}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div><label style={labelStyle}>Workspace *</label><select value={selectedWs} onChange={e => setSelectedWs(e.target.value)} style={{ ...inputStyle, cursor: 'pointer' }} required><option value="">Select workspace</option>{(workspaces || []).map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select></div>
        <div><label style={labelStyle}>Project Name *</label><input value={name} onChange={e => setName(e.target.value)} placeholder="Project name" required style={inputStyle} /></div>
        <div><label style={labelStyle}>Description</label><textarea value={description} onChange={e => setDescription(e.target.value)} rows={3} placeholder="Project description" style={{ ...inputStyle, resize: 'vertical' }} /></div>
        <div><label style={labelStyle}>Status</label><select value={status} onChange={e => setStatus(e.target.value)} style={{ ...inputStyle, cursor: 'pointer' }}><option value="active">Active</option><option value="on_hold">On Hold</option><option value="completed">Completed</option><option value="archived">Archived</option></select></div>
      </form>
    </Modal>
  );
}

function EditProjectModal({ isOpen, onClose, project, onUpdated }) {
  const { activeWorkspace } = useStore();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('active');
  const [loading, setLoading] = useState(false);

  useEffect(() => { if (isOpen && project) { setName(project.name); setDescription(project.description || ''); setStatus(project.status); } }, [isOpen, project]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    try {
      const res = await proj.update(activeWorkspace.id, project.id, { name, description, status });
      const updated = unwrapData(res);
      toast.success('Project updated!');
      onClose(); onUpdated?.(updated);
    } catch (err) { toast.error(err.response?.data?.detail || 'Failed to update project'); }
    finally { setLoading(false); }
  };

  const inputStyle = { width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '9px 12px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' };
  const labelStyle = { fontSize: 12, fontWeight: 700, color: 'var(--text2)', marginBottom: 6, display: 'block' };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Edit Project"
      footer={<div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={handleSubmit} loading={loading}>Save Changes</Button></div>}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div><label style={labelStyle}>Project Name *</label><input value={name} onChange={e => setName(e.target.value)} placeholder="Project name" required style={inputStyle} /></div>
        <div><label style={labelStyle}>Description</label><textarea value={description} onChange={e => setDescription(e.target.value)} rows={3} placeholder="Project description" style={{ ...inputStyle, resize: 'vertical' }} /></div>
        <div><label style={labelStyle}>Status</label><select value={status} onChange={e => setStatus(e.target.value)} style={{ ...inputStyle, cursor: 'pointer' }}><option value="active">Active</option><option value="on_hold">On Hold</option><option value="completed">Completed</option><option value="archived">Archived</option></select></div>
      </form>
    </Modal>
  );
}
