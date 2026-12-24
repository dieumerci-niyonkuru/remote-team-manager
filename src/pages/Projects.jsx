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
  TrendingUp, Eye, Copy, MoreHorizontal, Zap, Rocket, Megaphone, Palette, Handshake, Bug, RotateCw, ListChecks
} from 'lucide-react';
import { Avatar } from '../components/common/Avatar';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';

const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
const miniCard = { padding: '10px 14px', background: 'var(--bg3)', borderRadius: 10, border: '1px solid var(--border)' };

// The brand blues, plus red for what's late.
const BLUE = '#1976D2';
const MID = '#1565C0';
const DARK = '#0D47A1';
const LIGHT = '#42A5F5';
const PALE = '#90CAF9';
const RED = '#C62828';

const STATUS_CONFIG = {
  active: { label: 'Active', color: BLUE, bg: 'rgba(25,118,210,0.10)', icon: Play },
  on_hold: { label: 'On hold', color: MID, bg: 'rgba(144,202,249,0.28)', icon: Pause },
  completed: { label: 'Completed', color: DARK, bg: 'rgba(13,71,161,0.10)', icon: CheckSquare },
  archived: { label: 'Archived', color: 'var(--text3)', bg: 'var(--bg3)', icon: Archive },
};

const TASK_STATUS_LABEL = { todo: 'To do', in_progress: 'In progress', review: 'Review', done: 'Done' };
const TASK_STATUS_COLOR = { todo: '#90A4AE', in_progress: BLUE, review: LIGHT, done: DARK };
const TASK_STATUS_CYCLE = ['todo', 'in_progress', 'review', 'done'];

const PRIORITY_COLORS = { urgent: RED, high: DARK, medium: BLUE, low: PALE };

const TEMPLATES = [
  { name: 'Software Development', desc: 'Sprints, a backlog and releases', Icon: Rocket, status: 'active' },
  { name: 'Marketing Campaign', desc: 'Plan the campaign, its content calendar and results', Icon: Megaphone, status: 'active' },
  { name: 'Product Launch', desc: 'Everything from the plan to launch day', Icon: Target, status: 'active' },
  { name: 'Design Sprint', desc: 'Five days from a problem to a tested prototype', Icon: Palette, status: 'active' },
  { name: 'Client Onboarding', desc: 'The steps to welcome a new client', Icon: Handshake, status: 'active' },
  { name: 'Bug Bash', desc: 'Find and fix bugs together', Icon: Bug, status: 'active' },
];

// A project's status as a small chip; a button when it can be changed.
function StatusChip({ status, onClick }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.active;
  const Icon = cfg.icon;
  const chip = (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 9px', borderRadius: 20, fontSize: 11, fontWeight: 700, color: cfg.color, background: cfg.bg, whiteSpace: 'nowrap' }}>
      <Icon size={11} /> {cfg.label}
    </span>
  );
  if (!onClick) return chip;
  return (
    <button type="button" onClick={onClick} title="Change status" data-project-status={status}
      style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit', display: 'inline-flex' }}>
      {chip}
    </button>
  );
}

// A task's status, in the same blues. Clicking moves it to the next one.
function TaskChip({ status, onClick }) {
  return (
    <button type="button" onClick={onClick} title="Move to the next status"
      style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '2px 8px', borderRadius: 20, border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text2)', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}>
      <span style={{ width: 7, height: 7, borderRadius: '50%', background: TASK_STATUS_COLOR[status] || '#90A4AE' }} />
      {TASK_STATUS_LABEL[status] || status}
    </button>
  );
}

// The people working on a project: overlapping faces, then "+3".
function PeopleStack({ people = [], total = 0, max = 4 }) {
  if (!people.length) return <span style={{ fontSize: 12, color: 'var(--text3)' }}>Nobody assigned yet</span>;
  const shown = people.slice(0, max);
  const more = Math.max(total, people.length) - shown.length;
  const names = people.map(u => [u.first_name, u.last_name].filter(Boolean).join(' ') || 'Someone').join(', ');
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center' }} title={`Working on it: ${names}`} aria-label={`Working on it: ${names}`} data-project-people={Math.max(total, people.length)}>
      {shown.map((u, i) => (
        <span key={u.id} title={`${[u.first_name, u.last_name].filter(Boolean).join(' ')}: ${u.tasks} ${u.tasks === 1 ? 'task' : 'tasks'}`}
          style={{ marginLeft: i ? -6 : 0, borderRadius: '50%', boxShadow: '0 0 0 2px var(--bg2)', display: 'inline-flex', position: 'relative', zIndex: max - i }}>
          <Avatar user={u} size={28} round />
        </span>
      ))}
      {more > 0 && (
        <span style={{ marginLeft: -6, width: 28, height: 28, borderRadius: '50%', boxShadow: '0 0 0 2px var(--bg2)', background: 'rgba(25,118,210,0.12)', color: DARK, fontSize: 11, fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>+{more}</span>
      )}
    </span>
  );
}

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
      <div style={{ height: '100%', width: `${Math.min(100, Math.max(0, value))}%`, background: color || BLUE, borderRadius: h, transition: 'width 0.5s ease' }} />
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
  }, [activeWorkspace?.id]);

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

  const [loadError, setLoadError] = useState('');

  const loadProjects = async () => {
    setLoading(true);
    try {
      const res = await proj.list(activeWorkspace.id);
      setProjects(unwrapData(res) || []);
      setLoadError('');
    } catch {
      setLoadError('Couldn’t load your projects. Check your connection and try again.');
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

  // Done tasks out of all of them: from the server's counts, or from the
  // tasks once they're open (they may have changed since).
  const getProgress = (p) => {
    const tasks = projectTasks[p.id];
    const total = tasks ? tasks.length : (p.task_count || 0);
    const done = tasks ? tasks.filter(t => t.status === 'done').length : (p.done_count || 0);
    if (!total) return p.status === 'completed' ? 100 : 0;
    return Math.round((done / total) * 100);
  };

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', margin: 0 }}>Projects</h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>{projects.length} {projects.length === 1 ? 'project' : 'projects'} in {activeWorkspace?.name || 'workspace'}</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button variant="ghost" size="sm" leftIcon={<Zap size={12} />} onClick={() => setShowTemplates(true)}>Templates</Button>
          <Button variant="primary" leftIcon={<Plus size={14} />} onClick={() => setShowCreate(true)}>New Project</Button>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 4 }}>
        {[
          { label: 'Projects', value: stats.total, icon: <FolderKanban size={12} />, color: BLUE },
          { label: 'Active', value: stats.active, icon: <Play size={12} />, color: BLUE },
          { label: 'On hold', value: stats.onHold, icon: <Pause size={12} />, color: MID },
          { label: 'Completed', value: stats.completed, icon: <CheckSquare size={12} />, color: DARK },
          { label: 'Tasks', value: stats.totalTasks, icon: <ListChecks size={12} />, color: DARK },
        ].map((s, i) => (
          <div key={i} style={{ ...miniCard, display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap', flex: '0 0 auto' }} data-project-stat={s.label}>
            <span style={{ color: s.color, display: 'inline-flex' }}>{s.icon}</span>
            <span style={{ fontSize: 11, color: 'var(--text3)' }}>{s.label}</span>
            <span style={{ fontSize: 14, fontWeight: 800, color: 'var(--text)' }}>{s.value}</span>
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
          {[{ mode: 'grid', icon: LayoutGrid, label: 'Cards' }, { mode: 'list', icon: List, label: 'List' }, { mode: 'board', icon: FolderKanban, label: 'Board' }].map(({ mode, icon: Icon, label }) => (
            <button key={mode} type="button" onClick={() => setViewMode(mode)} aria-label={`${label} view`} title={`${label} view`} aria-pressed={viewMode === mode} data-project-view={mode}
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
      ) : loadError ? (
        <div role="alert" data-projects-error style={{ ...cardBase, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <AlertTriangle size={18} style={{ color: RED }} />
          <span style={{ flex: 1, minWidth: 200, fontSize: 13.5, color: 'var(--text)' }}>{loadError}</span>
          <Button variant="primary" size="sm" leftIcon={<RotateCw size={13} />} onClick={loadProjects}>Try again</Button>
        </div>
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
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '0 0 16px' }}>Pick one to make a project with its name and description. You can change both later.</p>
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
                <span style={{ width: 40, height: 40, borderRadius: 11, background: 'rgba(25,118,210,0.10)', color: BLUE, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><tmpl.Icon size={19} /></span>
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

// The numbers on a card: tasks, done, overdue.
function Count({ value, label, danger = false }) {
  return (
    <div style={{ padding: '8px 10px', borderRadius: 10, background: 'var(--bg3)', minWidth: 0 }}>
      <div style={{ fontSize: 18, fontWeight: 800, color: danger ? RED : 'var(--text)', lineHeight: 1.15 }}>{value}</div>
      <div style={{ fontSize: 11, fontWeight: 600, color: danger ? RED : 'var(--text3)' }}>{label}</div>
    </div>
  );
}

// Counts from the open task list when it's loaded (it may have changed),
// otherwise from the server's numbers.
function projectCounts(p, projectTasks) {
  const tasks = projectTasks[p.id];
  if (!tasks) return { total: p.task_count || 0, done: p.done_count || 0, overdue: p.overdue_count || 0 };
  return {
    total: tasks.length,
    done: tasks.filter(t => t.status === 'done').length,
    overdue: tasks.filter(t => t.status !== 'done' && t.due_date && isPast(new Date(t.due_date))).length,
  };
}

function startedText(createdAt) {
  const days = differenceInDays(new Date(), new Date(createdAt));
  if (days <= 0) return 'Started today';
  if (days === 1) return 'Started yesterday';
  if (days < 30) return `Started ${days} days ago`;
  return `Started ${format(new Date(createdAt), 'MMM d, yyyy')}`;
}

function TaskRows({ tasks, loading, cycleTaskStatus, limit }) {
  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', padding: '12px 0' }}><LoadingSpinner size={16} /></div>;
  if (!tasks.length) return <p style={{ fontSize: 12.5, color: 'var(--text3)', textAlign: 'center', padding: '8px 0', margin: 0 }}>No tasks yet. Add them on the Tasks page or the board.</p>;
  const shown = limit ? tasks.slice(0, limit) : tasks;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {shown.map(t => {
        const late = t.due_date && t.status !== 'done' && isPast(new Date(t.due_date));
        return (
          <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 9px', background: 'var(--bg3)', borderRadius: 8 }} data-project-task={t.id}>
            <span title={`${t.priority} priority`} style={{ width: 7, height: 7, borderRadius: 2, background: PRIORITY_COLORS[t.priority] || PALE, flexShrink: 0 }} />
            <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text)', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.title}</span>
            {t.due_date && <span style={{ fontSize: 11, fontWeight: late ? 700 : 500, color: late ? RED : 'var(--text3)', flexShrink: 0 }}>{format(new Date(t.due_date), 'MMM d')}</span>}
            <TaskChip status={t.status} onClick={() => cycleTaskStatus(t)} />
          </div>
        );
      })}
      {limit && tasks.length > limit && <span style={{ fontSize: 11.5, color: 'var(--text3)', textAlign: 'center' }}>and {tasks.length - limit} more</span>}
    </div>
  );
}

const lift = {
  onMouseEnter: e => { e.currentTarget.style.borderColor = BLUE; e.currentTarget.style.boxShadow = '0 10px 26px -12px rgba(13,71,161,0.35)'; },
  onMouseLeave: e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.boxShadow = ''; },
};

function ProjectCard({ project: p, starred, onToggleStar, onEdit, onDelete, onCycleStatus, onDuplicate, onExpand, expandedId, projectTasks, loadingTasks, cycleTaskStatus, getProgress }) {
  const [showMenu, setShowMenu] = useState(false);
  const progress = getProgress(p);
  const tasks = projectTasks[p.id] || [];
  const isStarred = starred.includes(p.id);
  const isExpanded = expandedId === p.id;
  const { total, done, overdue } = projectCounts(p, projectTasks);

  return (
    <div data-project-id={p.id} data-project-card style={{ ...cardBase, display: 'flex', flexDirection: 'column', gap: 14, position: 'relative', transition: 'border-color 0.2s, box-shadow 0.2s' }}
      onMouseEnter={lift.onMouseEnter} onMouseLeave={e => { lift.onMouseLeave(e); setShowMenu(false); }}>
      {/* Name, status and the menu */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
        <div aria-hidden="true" style={{ width: 42, height: 42, borderRadius: 12, background: 'linear-gradient(135deg, #1565C0, #42A5F5)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, fontWeight: 800, flexShrink: 0 }}>
          {(p.name || '?').charAt(0).toUpperCase()}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <h3 title={p.name} style={{ fontSize: 15, fontWeight: 800, color: 'var(--text)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</h3>
            {isStarred && <Star size={12} aria-label="Starred" style={{ color: BLUE, fill: BLUE, flexShrink: 0 }} />}
          </div>
          <div style={{ marginTop: 6 }}><StatusChip status={p.status} onClick={() => onCycleStatus(p)} /></div>
        </div>
        <div style={{ position: 'relative' }}>
          <button type="button" onClick={() => setShowMenu(!showMenu)} aria-label={`More for ${p.name}`} aria-expanded={showMenu} data-project-menu={p.id}
            style={{ background: 'none', border: 'none', width: 30, height: 30, cursor: 'pointer', color: 'var(--text3)', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 8 }}
            onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg3)'; e.currentTarget.style.color = 'var(--text)'; }} onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = 'var(--text3)'; }}>
            <MoreHorizontal size={17} />
          </button>
          {showMenu && (
            <div role="menu" style={{ position: 'absolute', right: 0, top: '100%', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: 4, minWidth: 170, zIndex: 50, boxShadow: '0 12px 32px -8px rgba(13,71,161,0.3)' }}>
              {[
                { label: isStarred ? 'Unstar' : 'Star', icon: Star, action: () => onToggleStar(p.id) },
                { label: 'Edit', icon: Pencil, action: () => onEdit(p) },
                { label: 'Duplicate', icon: Copy, action: () => onDuplicate(p) },
                { label: 'Change Status', icon: Play, action: () => onCycleStatus(p) },
                { label: 'Move to Trash', icon: Trash2, action: () => onDelete(p), danger: true },
              ].map((item, i) => (
                <button key={i} type="button" role="menuitem" onClick={() => { item.action(); setShowMenu(false); }} data-project-action={item.label}
                  style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '8px 10px', background: 'none', border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: 12.5, fontWeight: 600, color: item.danger ? RED : 'var(--text)', transition: '0.15s', textAlign: 'left', fontFamily: 'inherit' }}
                  onMouseEnter={e => { e.currentTarget.style.background = item.danger ? 'rgba(198,40,40,0.08)' : 'var(--bg3)'; }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'none'; }}>
                  <item.icon size={13} /> {item.label === 'Change Status' ? 'Change status' : item.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* What it's about */}
      <p title={p.description || undefined} style={{ fontSize: 12.5, color: p.description ? 'var(--text2)' : 'var(--text3)', margin: 0, lineHeight: 1.5, minHeight: 37, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
        {p.description || 'No description yet.'}
      </p>

      {/* Task numbers */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }} data-project-counts={`${total}/${done}/${overdue}`}>
        <Count value={total} label={total === 1 ? 'task' : 'tasks'} />
        <Count value={done} label="done" />
        <Count value={overdue} label="overdue" danger={overdue > 0} />
      </div>

      {/* Progress */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <span style={{ fontSize: 11.5, color: 'var(--text3)' }}>{total ? `${done} of ${total} done` : 'No tasks yet'}</span>
          <span style={{ fontSize: 12, fontWeight: 800, color: progress === 100 ? DARK : BLUE }}>{progress}%</span>
        </div>
        <ProgressBar value={progress} size="sm" color={progress === 100 ? DARK : BLUE} />
      </div>

      {/* Who's on it, and when it started */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderTop: '1px solid var(--border)', paddingTop: 12, minHeight: 30 }}>
        <PeopleStack people={p.people || []} total={p.people_count || 0} />
        <span style={{ fontSize: 11.5, color: 'var(--text3)', display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }} title={format(new Date(p.created_at), 'PPP')}>
          <Calendar size={11} /> {startedText(p.created_at)}
        </span>
      </div>

      <button type="button" onClick={() => onExpand(p)} aria-expanded={isExpanded} data-project-expand={p.id}
        style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: BLUE, fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', alignSelf: 'flex-start' }}>
        {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        {isExpanded ? 'Hide tasks' : `Show tasks${total ? ` (${total})` : ''}`}
      </button>

      {isExpanded && (
        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10 }}>
          <TaskRows tasks={tasks} loading={loadingTasks[p.id]} cycleTaskStatus={cycleTaskStatus} limit={6} />
        </div>
      )}
    </div>
  );
}

function ProjectListItem({ project: p, starred, onToggleStar, onEdit, onDelete, onCycleStatus, onExpand, expandedId, projectTasks, loadingTasks, cycleTaskStatus, getProgress }) {
  const progress = getProgress(p);
  const tasks = projectTasks[p.id] || [];
  const isStarred = starred.includes(p.id);
  const isExpanded = expandedId === p.id;
  const { total, overdue } = projectCounts(p, projectTasks);
  const iconBtn = { background: 'none', border: 'none', width: 30, height: 30, cursor: 'pointer', color: 'var(--text3)', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 8, transition: 'color 0.15s, background 0.15s', flexShrink: 0 };

  return (
    <div data-project-id={p.id} data-project-row style={{ ...cardBase, padding: '12px 14px', transition: 'border-color 0.2s, box-shadow 0.2s' }} {...lift}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }} onClick={() => onExpand(p)}>
        <button type="button" onClick={e => { e.stopPropagation(); onToggleStar(p.id); }} aria-label={isStarred ? `Unstar ${p.name}` : `Star ${p.name}`} aria-pressed={isStarred} style={{ ...iconBtn, width: 24, color: isStarred ? BLUE : 'var(--text3)' }}>
          <Star size={14} style={isStarred ? { fill: BLUE } : {}} />
        </button>
        <div aria-hidden="true" style={{ width: 32, height: 32, borderRadius: 9, background: 'linear-gradient(135deg, #1565C0, #42A5F5)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 800, flexShrink: 0 }}>
          {(p.name || '?').charAt(0).toUpperCase()}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <span style={{ fontSize: 14, fontWeight: 800, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
            <span onClick={e => e.stopPropagation()} style={{ display: 'inline-flex' }}><StatusChip status={p.status} onClick={() => onCycleStatus(p)} /></span>
          </div>
          <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {total} {total === 1 ? 'task' : 'tasks'}{overdue > 0 && <span style={{ color: RED, fontWeight: 700 }}> · {overdue} overdue</span>}{p.description ? ` · ${p.description}` : ''}
          </div>
        </div>
        <span className="hidden md:inline-flex"><PeopleStack people={p.people || []} total={p.people_count || 0} max={3} /></span>
        <div className="hidden sm:block" style={{ width: 90 }}><ProgressBar value={progress} size="sm" color={progress === 100 ? DARK : BLUE} /></div>
        <span style={{ fontSize: 12, fontWeight: 800, color: progress === 100 ? DARK : 'var(--text2)', minWidth: 34, textAlign: 'right' }}>{progress}%</span>
        <button type="button" onClick={e => { e.stopPropagation(); onEdit(p); }} aria-label={`Edit ${p.name}`} title="Edit" style={iconBtn}
          onMouseEnter={e => { e.currentTarget.style.color = BLUE; e.currentTarget.style.background = 'var(--bg3)'; }} onMouseLeave={e => { e.currentTarget.style.color = 'var(--text3)'; e.currentTarget.style.background = 'none'; }}>
          <Pencil size={14} />
        </button>
        <button type="button" onClick={e => { e.stopPropagation(); onDelete(p); }} aria-label={`Delete ${p.name}`} title="Move to Trash" style={iconBtn}
          onMouseEnter={e => { e.currentTarget.style.color = RED; e.currentTarget.style.background = 'rgba(198,40,40,0.08)'; }} onMouseLeave={e => { e.currentTarget.style.color = 'var(--text3)'; e.currentTarget.style.background = 'none'; }}>
          <Trash2 size={14} />
        </button>
        {isExpanded ? <ChevronDown size={14} style={{ color: 'var(--text3)', flexShrink: 0 }} /> : <ChevronRight size={14} style={{ color: 'var(--text3)', flexShrink: 0 }} />}
      </div>

      {isExpanded && (
        <div style={{ borderTop: '1px solid var(--border)', marginTop: 12, paddingTop: 12 }}>
          <TaskRows tasks={tasks} loading={loadingTasks[p.id]} cycleTaskStatus={cycleTaskStatus} />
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
    color: TASK_STATUS_COLOR[status],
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
                    <span style={{ fontSize: 10, fontWeight: 600, color: isPast(new Date(t.due_date)) && t.status !== 'done' ? RED : 'var(--text3)', display: 'flex', alignItems: 'center', gap: 2 }}>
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
