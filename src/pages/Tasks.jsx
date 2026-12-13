import { useState, useEffect, useMemo } from 'react';
import { task, proj, ws, taskComments, taskReactions, unwrapData } from '../services/api';
import { useStore } from '../store';
import toast from 'react-hot-toast';
import { getT } from '../i18n';
import { format, isPast, isToday, differenceInDays, formatDistanceToNow, addDays, startOfDay, differenceInCalendarDays } from 'date-fns';
import {
  CheckSquare, Plus, Trash2, Flag, Pencil, Search, LayoutGrid, List,
  Calendar, Clock, AlertTriangle, Filter, ArrowUpDown, Target,
  CheckCircle2, Circle, Loader2, Eye, MoreHorizontal, Timer,
  TrendingUp, Zap, Users, ChevronDown, Send, MessageSquare, GanttChart
} from 'lucide-react';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';

const miniCard = { padding: '10px 14px', background: 'var(--bg3)', borderRadius: 10, border: '1px solid var(--border)' };

const STATUS_CONFIG = {
  todo: { label: 'To Do', variant: 'secondary', color: 'var(--text3)', icon: Circle },
  in_progress: { label: 'In Progress', variant: 'primary', color: 'var(--brand)', icon: Loader2 },
  review: { label: 'Review', variant: 'warning', color: '#f59e0b', icon: Eye },
  done: { label: 'Done', variant: 'success', color: '#10b981', icon: CheckCircle2 },
};

const STATUS_CYCLE = ['todo', 'in_progress', 'review', 'done'];

const PRIORITY_CONFIG = {
  urgent: { label: 'Urgent', variant: 'danger', color: '#ef4444' },
  high: { label: 'High', variant: 'warning', color: '#f59e0b' },
  medium: { label: 'Medium', variant: 'primary', color: 'var(--brand)' },
  low: { label: 'Low', variant: 'ghost', color: 'var(--text3)' },
};

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'priority', label: 'Priority' },
  { value: 'due_date', label: 'Due Date' },
  { value: 'title', label: 'Name A-Z' },
];

const PRIORITY_ORDER = { urgent: 0, high: 1, medium: 2, low: 3 };

const REACTION_EMOJIS = ['👍', '❤️', '🎉', '😄', '😢', '😮'];

function displayName(u) {
  if (!u) return 'Unknown';
  return [u.first_name, u.last_name].filter(Boolean).join(' ') || u.username || u.email || 'Unknown';
}

export default function Tasks() {
  const { activeWorkspace, workspaces, setActiveWorkspace, user, lang = 'en' } = useStore();
  const t = getT(lang || 'en');
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [showCreate, setShowCreate] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState('list');
  const [sortBy, setSortBy] = useState('newest');
  const [selectedTasks, setSelectedTasks] = useState(new Set());
  const [showDetail, setShowDetail] = useState(null);

  useEffect(() => {
    if (activeWorkspace) loadTasks();
  }, [activeWorkspace]);

  const DEMO_TASKS = [
    { id: 'd1', title: 'Set up CI/CD pipeline', status: 'in_progress', priority: 'high', due_date: new Date(Date.now() + 2*86400000).toISOString(), created_at: new Date(Date.now() - 3*86400000).toISOString(), project: { id: 'p1', name: 'Platform' }, assigned_to: user?.id },
    { id: 'd2', title: 'Design new dashboard layout', status: 'review', priority: 'medium', due_date: new Date(Date.now() + 1*86400000).toISOString(), created_at: new Date(Date.now() - 5*86400000).toISOString(), project: { id: 'p1', name: 'Platform' } },
    { id: 'd3', title: 'Write API documentation', status: 'todo', priority: 'medium', due_date: new Date(Date.now() + 7*86400000).toISOString(), created_at: new Date(Date.now() - 1*86400000).toISOString(), project: { id: 'p2', name: 'Backend' } },
    { id: 'd4', title: 'Fix authentication bug on mobile', status: 'in_progress', priority: 'urgent', due_date: new Date(Date.now()).toISOString(), created_at: new Date(Date.now() - 2*86400000).toISOString(), project: { id: 'p1', name: 'Platform' }, assigned_to: user?.id },
    { id: 'd5', title: 'Implement notifications system', status: 'todo', priority: 'high', due_date: new Date(Date.now() + 5*86400000).toISOString(), created_at: new Date(Date.now() - 4*86400000).toISOString(), project: { id: 'p2', name: 'Backend' } },
    { id: 'd6', title: 'User onboarding flow', status: 'done', priority: 'high', due_date: new Date(Date.now() - 1*86400000).toISOString(), created_at: new Date(Date.now() - 10*86400000).toISOString(), project: { id: 'p1', name: 'Platform' } },
    { id: 'd7', title: 'Performance optimization', status: 'todo', priority: 'low', due_date: new Date(Date.now() + 14*86400000).toISOString(), created_at: new Date(Date.now()).toISOString(), project: { id: 'p2', name: 'Backend' } },
    { id: 'd8', title: 'Set up monitoring & alerts', status: 'in_progress', priority: 'medium', due_date: new Date(Date.now() + 3*86400000).toISOString(), created_at: new Date(Date.now() - 6*86400000).toISOString(), project: { id: 'p3', name: 'DevOps' }, assigned_to: user?.id },
    { id: 'd9', title: 'Create team meeting agenda', status: 'done', priority: 'low', due_date: new Date(Date.now() - 2*86400000).toISOString(), created_at: new Date(Date.now() - 7*86400000).toISOString(), project: { id: 'p1', name: 'Platform' } },
    { id: 'd10', title: 'Update privacy policy page', status: 'review', priority: 'medium', due_date: new Date(Date.now() + 4*86400000).toISOString(), created_at: new Date(Date.now() - 3*86400000).toISOString(), project: { id: 'p1', name: 'Platform' } },
  ];

  const [demoMode, setDemoMode] = useState(false);

  const loadTasks = async () => {
    setLoading(true);
    try {
      const res = await task.list(activeWorkspace.id);
      setTasks(unwrapData(res));
      setDemoMode(false);
    } catch {
      setTasks(DEMO_TASKS);
      setDemoMode(true);
    }
    finally { setLoading(false); }
  };

  const cycleStatus = async (t) => {
    const idx = STATUS_CYCLE.indexOf(t.status);
    const next = STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length];
    moveTaskToStatus(t, next);
  };

  // Shared by the chevron-cycle button and Kanban drag-and-drop - both just
  // move a task to an arbitrary target status (not necessarily the next one).
  const moveTaskToStatus = async (t, newStatus) => {
    if (t.status === newStatus) return;
    const prevStatus = t.status;
    setTasks(prev => prev.map(item => item.id === t.id ? { ...item, status: newStatus } : item));
    if (demoMode) return;
    try { await task.update(activeWorkspace.id, t.project?.id, t.id, { status: newStatus }); }
    catch {
      toast.error('Failed to update status');
      setTasks(prev => prev.map(item => item.id === t.id ? { ...item, status: prevStatus } : item));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    if (demoMode) {
      setTasks(prev => prev.filter(t => t.id !== deleteTarget.id));
      setDeleteTarget(null);
      setDeleting(false);
      toast.success('Task deleted');
      return;
    }
    try {
      await task.delete(activeWorkspace.id, deleteTarget.project?.id, deleteTarget.id);
      toast.success('Task deleted');
      setTasks(prev => prev.filter(t => t.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch { toast.error('Failed to delete task'); }
    finally { setDeleting(false); }
  };

  const bulkUpdateStatus = async (newStatus) => {
    const ids = [...selectedTasks];
    setTasks(prev => prev.map(t => ids.includes(t.id) ? { ...t, status: newStatus } : t));
    setSelectedTasks(new Set());
    if (demoMode) { toast.success(`${ids.length} tasks updated`); return; }
    for (const id of ids) {
      const t = tasks.find(x => x.id === id);
      if (t) {
        try { await task.update(activeWorkspace.id, t.project?.id, t.id, { status: newStatus }); }
        catch { /* individual failures are ok */ }
      }
    }
    toast.success(`${ids.length} tasks updated`);
  };

  const toggleSelect = (id) => {
    setSelectedTasks(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    if (selectedTasks.size === filtered.length) setSelectedTasks(new Set());
    else setSelectedTasks(new Set(filtered.map(t => t.id)));
  };

  const filtered = useMemo(() => {
    let list = tasks;
    if (statusFilter !== 'all') list = list.filter(t => t.status === statusFilter);
    if (priorityFilter !== 'all') list = list.filter(t => t.priority === priorityFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(t => t.title.toLowerCase().includes(q) || (t.description || '').toLowerCase().includes(q) || (t.project?.name || '').toLowerCase().includes(q));
    }
    list = [...list].sort((a, b) => {
      if (sortBy === 'newest') return new Date(b.created_at || 0) - new Date(a.created_at || 0);
      if (sortBy === 'oldest') return new Date(a.created_at || 0) - new Date(b.created_at || 0);
      if (sortBy === 'priority') return (PRIORITY_ORDER[a.priority] ?? 9) - (PRIORITY_ORDER[b.priority] ?? 9);
      if (sortBy === 'due_date') return new Date(a.due_date || '9999') - new Date(b.due_date || '9999');
      if (sortBy === 'title') return (a.title || '').localeCompare(b.title || '');
      return 0;
    });
    return list;
  }, [tasks, statusFilter, priorityFilter, search, sortBy]);

  const stats = useMemo(() => ({
    total: tasks.length,
    todo: tasks.filter(t => t.status === 'todo').length,
    inProgress: tasks.filter(t => t.status === 'in_progress').length,
    review: tasks.filter(t => t.status === 'review').length,
    done: tasks.filter(t => t.status === 'done').length,
    overdue: tasks.filter(t => t.due_date && isPast(new Date(t.due_date)) && t.status !== 'done').length,
    urgent: tasks.filter(t => t.priority === 'urgent').length,
  }), [tasks]);

  const completionRate = tasks.length > 0 ? Math.round((stats.done / tasks.length) * 100) : 0;

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', margin: 0 }}>Tasks</h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>{tasks.length} tasks in {activeWorkspace?.name || 'workspace'}</p>
        </div>
        <Button variant="primary" leftIcon={<Plus size={14} />} onClick={() => setShowCreate(true)}>New Task</Button>
      </div>

      {/* Stats */}
      <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 4 }}>
        {[
          { label: 'Total', value: stats.total, icon: <CheckSquare size={12} />, color: 'var(--brand)' },
          { label: 'To Do', value: stats.todo, icon: <Circle size={12} />, color: 'var(--text3)' },
          { label: 'In Progress', value: stats.inProgress, icon: <Loader2 size={12} />, color: 'var(--brand)' },
          { label: 'Done', value: stats.done, icon: <CheckCircle2 size={12} />, color: '#10b981' },
          { label: 'Overdue', value: stats.overdue, icon: <AlertTriangle size={12} />, color: '#ef4444' },
          { label: 'Rate', value: `${completionRate}%`, icon: <TrendingUp size={12} />, color: completionRate >= 70 ? '#10b981' : completionRate >= 40 ? '#f59e0b' : '#ef4444' },
        ].map((s, i) => (
          <div key={i} style={{ ...miniCard, display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap', flex: '0 0 auto' }}>
            <span style={{ color: s.color }}>{s.icon}</span>
            <span style={{ fontSize: 11, color: 'var(--text3)' }}>{s.label}</span>
            <span style={{ fontSize: 14, fontWeight: 800, color: s.color }}>{s.value}</span>
          </div>
        ))}
      </div>

      {/* Search + Filters */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 200px', maxWidth: 280 }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search tasks..."
            style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px 8px 30px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
        </div>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          {['all', ...STATUS_CYCLE].map(s => (
            <button key={s} onClick={() => setStatusFilter(s)}
              style={{
                padding: '6px 12px', borderRadius: 6,
                border: statusFilter === s ? '1px solid var(--brand)' : '1px solid var(--border)',
                background: statusFilter === s ? 'rgba(25,118,210,0.08)' : 'var(--bg2)',
                color: statusFilter === s ? 'var(--brand)' : 'var(--text3)',
                fontSize: 11, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap', transition: '0.15s',
              }}>
              {s === 'all' ? 'All' : STATUS_CONFIG[s]?.label}
            </button>
          ))}
        </div>
        <select value={priorityFilter} onChange={e => setPriorityFilter(e.target.value)}
          style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 10px', color: 'var(--text)', fontSize: 12, fontWeight: 600, cursor: 'pointer', outline: 'none' }}>
          <option value="all">All Priorities</option>
          {Object.entries(PRIORITY_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <select value={sortBy} onChange={e => setSortBy(e.target.value)}
          style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 10px', color: 'var(--text)', fontSize: 12, fontWeight: 600, cursor: 'pointer', outline: 'none' }}>
          {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <div style={{ display: 'flex', gap: 2, background: 'var(--bg3)', borderRadius: 8, padding: 2, border: '1px solid var(--border)' }}>
          {[{ mode: 'list', icon: List }, { mode: 'kanban', icon: LayoutGrid }, { mode: 'timeline', icon: GanttChart }].map(({ mode, icon: Icon }) => (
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

      {/* Bulk Actions */}
      {selectedTasks.size > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', background: 'rgba(25,118,210,0.06)', border: '1px solid rgba(25,118,210,0.15)', borderRadius: 10 }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--brand)' }}>{selectedTasks.size} selected</span>
          <div style={{ display: 'flex', gap: 4 }}>
            {STATUS_CYCLE.map(s => (
              <Button key={s} variant="ghost" size="sm" onClick={() => bulkUpdateStatus(s)}>
                Mark {STATUS_CONFIG[s].label}
              </Button>
            ))}
          </div>
          <Button variant="ghost" size="sm" onClick={() => setSelectedTasks(new Set())}>Clear</Button>
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '60px 0' }}><LoadingSpinner size={28} /></div>
      ) : tasks.length === 0 ? (
        <EmptyState icon={<CheckSquare size={24} />} title="No tasks yet" description="Create your first task to get started." actionLabel="Create Task" onAction={() => setShowCreate(true)} />
      ) : viewMode === 'kanban' ? (
        <KanbanBoard tasks={filtered} onCycleStatus={cycleStatus} onMoveTask={moveTaskToStatus} onEdit={setEditTarget} onDelete={setDeleteTarget} onDetail={setShowDetail} />
      ) : viewMode === 'timeline' ? (
        <TimelineView tasks={filtered} onDetail={setShowDetail} />
      ) : (
        <>
          {filtered.length === 0 ? (
            <EmptyState icon={<Search size={24} />} title="No matching tasks" description="Try adjusting your filters." />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {/* Select all */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0' }}>
                <input type="checkbox" checked={selectedTasks.size === filtered.length && filtered.length > 0} onChange={selectAll}
                  style={{ accentColor: 'var(--brand)', width: 14, height: 14, cursor: 'pointer' }} />
                <span style={{ fontSize: 11, color: 'var(--text3)', fontWeight: 600 }}>Select all ({filtered.length})</span>
              </div>
              {filtered.map(t => <TaskRow key={t.id} task={t} selected={selectedTasks.has(t.id)} onToggleSelect={toggleSelect} onCycleStatus={cycleStatus} onEdit={setEditTarget} onDelete={setDeleteTarget} onDetail={setShowDetail} />)}
            </div>
          )}
        </>
      )}

      {/* Modals */}
      <CreateTaskModal isOpen={showCreate} onClose={() => setShowCreate(false)} onCreated={loadTasks} demoMode={demoMode} onDemoCreate={(t) => setTasks(prev => [t, ...prev])} />

      {editTarget && (
        <EditTaskModal isOpen onClose={() => setEditTarget(null)} task={editTarget}
          onUpdated={updated => { setTasks(prev => prev.map(t => t.id === updated.id ? updated : t)); setEditTarget(null); }} />
      )}

      {deleteTarget && (
        <Modal isOpen onClose={() => setDeleteTarget(null)} title="Delete Task"
          footer={<div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><Button variant="ghost" onClick={() => setDeleteTarget(null)}>Cancel</Button><Button variant="danger" onClick={handleDelete} loading={deleting}>Delete</Button></div>}>
          <p style={{ fontSize: 13, color: 'var(--text2)', margin: 0 }}>Are you sure you want to delete <strong>{deleteTarget.title}</strong>?</p>
        </Modal>
      )}

      {showDetail && <TaskDetailModal task={showDetail} onClose={() => setShowDetail(null)} onEdit={setEditTarget} onCycleStatus={cycleStatus} />}
    </div>
  );
}

function TaskRow({ task: t, selected, onToggleSelect, onCycleStatus, onEdit, onDelete, onDetail }) {
  const cfg = STATUS_CONFIG[t.status] || STATUS_CONFIG.todo;
  const pCfg = PRIORITY_CONFIG[t.priority] || PRIORITY_CONFIG.medium;
  const isOverdue = t.due_date && isPast(new Date(t.due_date)) && t.status !== 'done';
  const isDueToday = t.due_date && isToday(new Date(t.due_date));

  return (
    <div style={{
      background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10,
      padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 10,
      transition: 'border-color 0.2s, box-shadow 0.2s, transform 0.2s',
      borderLeft: `3px solid ${cfg.color}`,
    }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--brand)'; e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 4px 12px -4px rgba(0,0,0,0.15)'; }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.borderLeftColor = cfg.color; e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}>
      <input type="checkbox" checked={selected} onChange={() => onToggleSelect(t.id)}
        style={{ accentColor: 'var(--brand)', width: 14, height: 14, cursor: 'pointer', flexShrink: 0 }} />

      <button onClick={() => onCycleStatus(t)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', display: 'flex', color: cfg.color, flexShrink: 0 }} title={`Status: ${cfg.label}`}>
        <cfg.icon size={18} />
      </button>

      <div style={{ flex: 1, minWidth: 0, cursor: 'pointer' }} onClick={() => onDetail(t)}>
        <span style={{ fontSize: 13, fontWeight: 700, color: t.status === 'done' ? 'var(--text3)' : 'var(--text)', textDecoration: t.status === 'done' ? 'line-through' : 'none' }}>{t.title}</span>
        {t.description && <p style={{ fontSize: 11, color: 'var(--text3)', margin: '2px 0 0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.description}</p>}
      </div>

      {t.project && (
        <span className="hidden sm:inline" style={{ fontSize: 11, color: 'var(--text3)', flexShrink: 0, padding: '2px 8px', background: 'var(--bg3)', borderRadius: 6, maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {t.project.name || t.project}
        </span>
      )}

      {t.due_date && (
        <span className="hidden sm:flex" style={{
          alignItems: 'center', gap: 3, flexShrink: 0, fontSize: 11, fontWeight: 600,
          color: isOverdue ? '#ef4444' : isDueToday ? '#f59e0b' : 'var(--text3)',
          padding: '2px 6px', borderRadius: 6,
          background: isOverdue ? 'rgba(239,68,68,0.08)' : isDueToday ? 'rgba(245,158,11,0.08)' : 'transparent',
        }}>
          {isOverdue && <AlertTriangle size={10} />}
          <Calendar size={10} />
          {format(new Date(t.due_date), 'MMM d')}
        </span>
      )}

      <Badge variant={pCfg.variant} size="xs">
        <Flag size={8} style={{ marginRight: 2 }} /> {pCfg.label}
      </Badge>

      <button onClick={() => onCycleStatus(t)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit' }}
        title={`Click to change to ${STATUS_CONFIG[STATUS_CYCLE[(STATUS_CYCLE.indexOf(t.status) + 1) % STATUS_CYCLE.length]]?.label}`}>
        <Badge variant={cfg.variant} size="xs">{cfg.label}</Badge>
      </button>

      <button onClick={() => onEdit(t)} style={{ background: 'none', border: 'none', padding: 4, cursor: 'pointer', color: 'var(--text3)', borderRadius: 6, display: 'flex', transition: 'color 0.15s' }}
        onMouseEnter={e => { e.currentTarget.style.color = 'var(--brand)'; }} onMouseLeave={e => { e.currentTarget.style.color = 'var(--text3)'; }}>
        <Pencil size={13} />
      </button>
      <button onClick={() => onDelete(t)} style={{ background: 'none', border: 'none', padding: 4, cursor: 'pointer', color: 'var(--text3)', borderRadius: 6, display: 'flex', transition: 'color 0.15s' }}
        onMouseEnter={e => { e.currentTarget.style.color = '#ef4444'; }} onMouseLeave={e => { e.currentTarget.style.color = 'var(--text3)'; }}>
        <Trash2 size={13} />
      </button>
    </div>
  );
}

function KanbanBoard({ tasks, onCycleStatus, onMoveTask, onEdit, onDelete, onDetail }) {
  const [dragOverCol, setDragOverCol] = useState(null);

  const handleDrop = (e, newStatus) => {
    e.preventDefault();
    setDragOverCol(null);
    const taskId = e.dataTransfer.getData('text/plain');
    const t = tasks.find(x => String(x.id) === taskId);
    if (t) onMoveTask(t, newStatus);
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(240px, 1fr))', gap: 12, overflowX: 'auto', minWidth: 0 }} className="kanban-grid">
      {STATUS_CYCLE.map(status => {
        const cfg = STATUS_CONFIG[status];
        const columnTasks = tasks.filter(t => t.status === status);
        const isDragOver = dragOverCol === status;
        return (
          <div key={status} style={{ minWidth: 220 }}
            onDragOver={e => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (dragOverCol !== status) setDragOverCol(status); }}
            onDragLeave={() => setDragOverCol(prev => prev === status ? null : prev)}
            onDrop={e => handleDrop(e, status)}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', marginBottom: 8, background: `${cfg.color}08`, borderRadius: 10, border: `1px solid ${cfg.color}20` }}>
              <cfg.icon size={14} style={{ color: cfg.color }} />
              <span style={{ fontSize: 12, fontWeight: 800, color: cfg.color }}>{cfg.label}</span>
              <span style={{ fontSize: 11, fontWeight: 700, color: cfg.color, background: `${cfg.color}15`, padding: '1px 7px', borderRadius: 10, marginLeft: 'auto' }}>{columnTasks.length}</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minHeight: 100, padding: 4, margin: -4, borderRadius: 12, background: isDragOver ? 'rgba(25,118,210,0.06)' : 'transparent', outline: isDragOver ? '1.5px dashed var(--brand)' : 'none', transition: 'background 0.15s' }}>
              {columnTasks.map(t => (
                <KanbanCard key={t.id} task={t} onCycleStatus={onCycleStatus} onEdit={onEdit} onDelete={onDelete} onDetail={onDetail} />
              ))}
              {columnTasks.length === 0 && (
                <div style={{ padding: '24px 12px', textAlign: 'center', border: '2px dashed var(--border)', borderRadius: 10, color: 'var(--text3)', fontSize: 12 }}>
                  {isDragOver ? 'Drop here' : 'No tasks'}
                </div>
              )}
            </div>
          </div>
        );
      })}
      <style>{`
        @media (max-width: 900px) {
          .kanban-grid { grid-template-columns: repeat(2, 1fr) !important; }
        }
        @media (max-width: 540px) {
          .kanban-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}

function KanbanCard({ task: t, onCycleStatus, onEdit, onDelete, onDetail }) {
  const pCfg = PRIORITY_CONFIG[t.priority] || PRIORITY_CONFIG.medium;
  const isOverdue = t.due_date && isPast(new Date(t.due_date)) && t.status !== 'done';

  return (
    <div
      draggable
      onDragStart={e => {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(t.id));
        e.currentTarget.style.opacity = '0.4';
        e.currentTarget.style.transform = 'rotate(2deg)';
      }}
      onDragEnd={e => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.transform = ''; }}
      style={{
        background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10,
        padding: '10px 12px', cursor: 'grab',
        borderTop: `2px solid ${pCfg.color}`,
        transition: 'border-color 0.2s, box-shadow 0.2s, opacity 0.15s',
      }}
      onClick={() => onDetail(t)}
      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--brand)'; e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 6px 20px -6px rgba(0,0,0,0.25)'; }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.borderTopColor = pCfg.color; e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}>
      <h4 style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', margin: '0 0 6px', lineHeight: 1.3 }}>{t.title}</h4>
      {t.description && <p style={{ fontSize: 11, color: 'var(--text3)', margin: '0 0 8px', lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{t.description}</p>}

      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <Badge variant={pCfg.variant} size="xs"><Flag size={8} style={{ marginRight: 2 }} /> {pCfg.label}</Badge>
        {t.project && <span style={{ fontSize: 10, color: 'var(--text3)', padding: '1px 6px', background: 'var(--bg3)', borderRadius: 4, maxWidth: 100, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.project.name || t.project}</span>}
      </div>

      {t.due_date && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 6, fontSize: 10, fontWeight: 600, color: isOverdue ? '#ef4444' : 'var(--text3)' }}>
          {isOverdue && <AlertTriangle size={9} />}
          <Calendar size={9} />
          {format(new Date(t.due_date), 'MMM d, yyyy')}
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 4, marginTop: 8 }}>
        <button onClick={e => { e.stopPropagation(); onEdit(t); }} style={{ background: 'var(--bg3)', border: 'none', padding: 4, cursor: 'pointer', color: 'var(--text3)', borderRadius: 4, display: 'flex' }}
          onMouseEnter={e => { e.currentTarget.style.color = 'var(--brand)'; }} onMouseLeave={e => { e.currentTarget.style.color = 'var(--text3)'; }}>
          <Pencil size={11} />
        </button>
        <button onClick={e => { e.stopPropagation(); onCycleStatus(t); }} style={{ background: 'var(--bg3)', border: 'none', padding: 4, cursor: 'pointer', color: 'var(--text3)', borderRadius: 4, display: 'flex' }}
          onMouseEnter={e => { e.currentTarget.style.color = 'var(--brand)'; }} onMouseLeave={e => { e.currentTarget.style.color = 'var(--text3)'; }}>
          <ChevronDown size={11} />
        </button>
      </div>
    </div>
  );
}

const TIMELINE_DAY_WIDTH = 42;
const TIMELINE_DAYS = 28;

function TimelineView({ tasks, onDetail }) {
  const rangeStart = useMemo(() => addDays(startOfDay(new Date()), -7), []);
  const days = useMemo(() => Array.from({ length: TIMELINE_DAYS }, (_, i) => addDays(rangeStart, i)), [rangeStart]);
  const gridWidth = TIMELINE_DAYS * TIMELINE_DAY_WIDTH;

  const dated = tasks.filter(t => t.due_date);
  const undated = tasks.filter(t => !t.due_date);

  const barFor = (t) => {
    const end = startOfDay(new Date(t.due_date));
    const start = t.created_at ? startOfDay(new Date(t.created_at)) : end;
    let startOffset = differenceInCalendarDays(start, rangeStart);
    let endOffset = differenceInCalendarDays(end, rangeStart);
    if (endOffset < startOffset) endOffset = startOffset;
    startOffset = Math.max(0, Math.min(startOffset, TIMELINE_DAYS - 1));
    endOffset = Math.max(startOffset, Math.min(endOffset, TIMELINE_DAYS - 1));
    return { left: startOffset * TIMELINE_DAY_WIDTH, width: (endOffset - startOffset + 1) * TIMELINE_DAY_WIDTH - 6 };
  };

  if (dated.length === 0) {
    return <EmptyState icon={<GanttChart size={24} />} title="No scheduled tasks" description="Give a task a due date to see it on the timeline." />;
  }

  return (
    <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden' }}>
      <div style={{ display: 'flex' }}>
        {/* Fixed task list */}
        <div style={{ minWidth: 180, maxWidth: 220, flexShrink: 0, borderRight: '1px solid var(--border)' }}>
          <div style={{ height: 36, borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', padding: '0 12px', fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Task
          </div>
          {dated.map(t => {
            const pCfg = PRIORITY_CONFIG[t.priority] || PRIORITY_CONFIG.medium;
            return (
              <div key={t.id} onClick={() => onDetail(t)}
                style={{ height: 44, display: 'flex', alignItems: 'center', padding: '0 12px', borderBottom: '1px solid var(--border)', cursor: 'pointer', gap: 6 }}>
                <Flag size={9} style={{ color: pCfg.color, flexShrink: 0 }} />
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.title}</span>
              </div>
            );
          })}
        </div>

        {/* Scrollable day grid */}
        <div style={{ overflowX: 'auto', flex: 1 }}>
          <div style={{ width: gridWidth, display: 'flex', height: 36, borderBottom: '1px solid var(--border)' }}>
            {days.map((d, i) => (
              <div key={i} style={{
                width: TIMELINE_DAY_WIDTH, flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                fontSize: 9, fontWeight: 700, color: isToday(d) ? 'var(--brand)' : 'var(--text3)',
                background: isToday(d) ? 'rgba(25,118,210,0.06)' : 'transparent',
                borderRight: '1px solid var(--border)',
              }}>
                <span>{format(d, 'EEE')}</span>
                <span>{format(d, 'd')}</span>
              </div>
            ))}
          </div>
          {dated.map(t => {
            const cfg = STATUS_CONFIG[t.status] || STATUS_CONFIG.todo;
            const bar = barFor(t);
            const progress = t.progress || 0;
            return (
              <div key={t.id} style={{ position: 'relative', height: 44, borderBottom: '1px solid var(--border)', width: gridWidth }}>
                {days.map((d, i) => (
                  <div key={i} style={{ position: 'absolute', left: i * TIMELINE_DAY_WIDTH, top: 0, bottom: 0, width: TIMELINE_DAY_WIDTH, borderRight: '1px solid var(--border)', background: isToday(d) ? 'rgba(25,118,210,0.04)' : 'transparent' }} />
                ))}
                <div onClick={() => onDetail(t)} title={`${t.title} — ${progress}% complete`}
                  style={{
                    position: 'absolute', left: bar.left, width: Math.max(bar.width, 26), top: 10, height: 24,
                    borderRadius: 6, background: `${cfg.color}18`, border: `1px solid ${cfg.color}50`,
                    cursor: 'pointer', overflow: 'hidden', display: 'flex', alignItems: 'center',
                  }}>
                  <div style={{ position: 'absolute', inset: 0, right: 'auto', width: `${progress}%`, background: cfg.color, opacity: 0.5 }} />
                  <span style={{ position: 'relative', fontSize: 10, fontWeight: 700, color: 'var(--text)', padding: '0 8px', whiteSpace: 'nowrap' }}>
                    {progress}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {undated.length > 0 && (
        <div style={{ padding: '8px 14px', borderTop: '1px solid var(--border)', fontSize: 11, color: 'var(--text3)' }}>
          {undated.length} task{undated.length === 1 ? '' : 's'} without a due date (not shown on timeline)
        </div>
      )}
    </div>
  );
}

function TaskDetailModal({ task: t, onClose, onEdit, onCycleStatus }) {
  const { user } = useStore();
  const cfg = STATUS_CONFIG[t.status] || STATUS_CONFIG.todo;
  const pCfg = PRIORITY_CONFIG[t.priority] || PRIORITY_CONFIG.medium;
  const isOverdue = t.due_date && isPast(new Date(t.due_date)) && t.status !== 'done';

  const [comments, setComments] = useState(t.comments || []);
  const [newComment, setNewComment] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [reactions, setReactions] = useState([]);

  useEffect(() => {
    let active = true;
    taskComments.list(t.id).then(r => { if (active) setComments(unwrapData(r)); }).catch(() => {});
    taskReactions.list(t.id).then(r => { if (active) setReactions(unwrapData(r)); }).catch(() => {});
    return () => { active = false; };
  }, [t.id]);

  const postComment = async (e) => {
    e.preventDefault();
    const content = newComment.trim();
    if (!content) return;
    setPostingComment(true);
    try {
      const r = await taskComments.create(t.id, content);
      setComments(prev => [...prev, unwrapData(r)]);
      setNewComment('');
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not post comment');
    } finally {
      setPostingComment(false);
    }
  };

  const deleteComment = async (id) => {
    try {
      await taskComments.delete(id);
      setComments(prev => prev.filter(c => c.id !== id));
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not delete comment');
    }
  };

  const toggleReaction = async (emoji) => {
    const mine = reactions.find(r => r.emoji === emoji && r.user?.id === user?.id);
    try {
      if (mine) {
        await taskReactions.delete(mine.id);
        setReactions(prev => prev.filter(r => r.id !== mine.id));
      } else {
        const r = await taskReactions.create(t.id, emoji);
        setReactions(prev => [...prev, unwrapData(r)]);
      }
    } catch (err) {
      toast.error(err.friendlyMessage || 'Could not react');
    }
  };

  return (
    <Modal isOpen onClose={onClose} title={t.title} size="lg"
      footer={<div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><Button variant="ghost" onClick={onClose}>Close</Button><Button variant="primary" onClick={() => { onClose(); onEdit(t); }}>Edit Task</Button></div>}>
      <div className="space-y-4">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button onClick={() => onCycleStatus(t)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit' }}>
            <Badge variant={cfg.variant}>{cfg.label}</Badge>
          </button>
          <Badge variant={pCfg.variant}><Flag size={10} style={{ marginRight: 3 }} /> {pCfg.label}</Badge>
          {t.project && <Badge variant="ghost">{t.project.name || t.project}</Badge>}
        </div>

        {t.description && (
          <div>
            <h4 style={{ fontSize: 12, fontWeight: 700, color: 'var(--text3)', marginBottom: 6 }}>Description</h4>
            <p style={{ fontSize: 13, color: 'var(--text2)', lineHeight: 1.7, margin: 0, whiteSpace: 'pre-wrap' }}>{t.description}</p>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12 }}>
          {t.due_date && (
            <div style={{ padding: 12, background: isOverdue ? 'rgba(239,68,68,0.06)' : 'var(--bg3)', borderRadius: 10, border: isOverdue ? '1px solid rgba(239,68,68,0.15)' : '1px solid var(--border)' }}>
              <span style={{ fontSize: 11, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 4 }}><Calendar size={10} /> Due Date</span>
              <span style={{ fontSize: 14, fontWeight: 700, color: isOverdue ? '#ef4444' : 'var(--text)', marginTop: 4, display: 'block' }}>
                {format(new Date(t.due_date), 'MMMM d, yyyy')}
              </span>
              {isOverdue && <span style={{ fontSize: 11, color: '#ef4444', fontWeight: 600 }}>{differenceInDays(new Date(), new Date(t.due_date))} days overdue</span>}
            </div>
          )}
          {t.assignee && (
            <div style={{ padding: 12, background: 'var(--bg3)', borderRadius: 10, border: '1px solid var(--border)' }}>
              <span style={{ fontSize: 11, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 4 }}><Users size={10} /> Assignee</span>
              <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginTop: 4, display: 'block' }}>{t.assignee.name || t.assignee.email || 'Assigned'}</span>
            </div>
          )}
          {t.created_at && (
            <div style={{ padding: 12, background: 'var(--bg3)', borderRadius: 10, border: '1px solid var(--border)' }}>
              <span style={{ fontSize: 11, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 4 }}><Clock size={10} /> Created</span>
              <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginTop: 4, display: 'block' }}>{format(new Date(t.created_at), 'MMM d, yyyy')}</span>
            </div>
          )}
        </div>

        {/* Reactions */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {REACTION_EMOJIS.map(emoji => {
            const forEmoji = reactions.filter(r => r.emoji === emoji);
            const mine = forEmoji.some(r => r.user?.id === user?.id);
            return (
              <button key={emoji} type="button" onClick={() => toggleReaction(emoji)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 5, padding: '4px 9px', borderRadius: 14,
                  border: mine ? '1px solid var(--brand)' : '1px solid var(--border)',
                  background: mine ? 'rgba(25,118,210,0.08)' : 'var(--bg3)',
                  cursor: 'pointer', fontSize: 13, lineHeight: 1,
                }}>
                <span>{emoji}</span>
                {forEmoji.length > 0 && <span style={{ fontSize: 11, fontWeight: 700, color: mine ? 'var(--brand)' : 'var(--text3)' }}>{forEmoji.length}</span>}
              </button>
            );
          })}
        </div>

        {/* Comments */}
        <div>
          <h4 style={{ fontSize: 12, fontWeight: 700, color: 'var(--text3)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 5 }}>
            <MessageSquare size={12} /> Comments {comments.length > 0 && `(${comments.length})`}
          </h4>
          <div className="space-y-2" style={{ maxHeight: 220, overflowY: 'auto', marginBottom: 10 }}>
            {comments.length === 0 ? (
              <p style={{ fontSize: 12, color: 'var(--text3)' }}>No comments yet. Start the discussion below.</p>
            ) : comments.map(c => (
              <div key={c.id} style={{ padding: '8px 10px', background: 'var(--bg3)', borderRadius: 8, border: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>{displayName(c.user)}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 10, color: 'var(--text3)' }}>{formatDistanceToNow(new Date(c.created_at), { addSuffix: true })}</span>
                    {c.user?.id === user?.id && (
                      <button onClick={() => deleteComment(c.id)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--text3)', display: 'flex' }}>
                        <Trash2 size={11} />
                      </button>
                    )}
                  </div>
                </div>
                <p style={{ fontSize: 13, color: 'var(--text2)', margin: '4px 0 0', whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>{c.content}</p>
              </div>
            ))}
          </div>
          <form onSubmit={postComment} style={{ display: 'flex', gap: 8 }}>
            <input value={newComment} onChange={e => setNewComment(e.target.value)} placeholder="Write a comment…"
              style={{ flex: 1, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 12px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit' }} />
            <Button type="submit" variant="primary" disabled={postingComment || !newComment.trim()} leftIcon={<Send size={13} />}>Send</Button>
          </form>
        </div>
      </div>
    </Modal>
  );
}

function CreateTaskModal({ isOpen, onClose, onCreated, demoMode, onDemoCreate }) {
  const { activeWorkspace, workspaces } = useStore();
  const [selectedWs, setSelectedWs] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('todo');
  const [priority, setPriority] = useState('medium');
  const [deadline, setDeadline] = useState('');
  const [projectId, setProjectId] = useState('');
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => { if (isOpen && activeWorkspace) setSelectedWs(String(activeWorkspace.id)); }, [isOpen, activeWorkspace]);

  useEffect(() => {
    if (selectedWs) {
      proj.list(Number(selectedWs)).then(res => {
        const list = unwrapData(res) || [];
        setProjects(list);
        if (list.length > 0 && !projectId) setProjectId(String(list[0].id));
      }).catch(() => {
        const demo = [{ id: 'p1', name: 'Platform' }, { id: 'p2', name: 'Backend' }, { id: 'p3', name: 'DevOps' }];
        setProjects(demo);
        if (!projectId) setProjectId('p1');
      });
    } else { setProjects([]); setProjectId(''); }
  }, [selectedWs]);

  const resetForm = () => { setTitle(''); setDescription(''); setStatus('todo'); setPriority('medium'); setDeadline(''); setProjectId(''); };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !selectedWs || !projectId) return;
    setLoading(true);
    if (demoMode) {
      const p = projects.find(pr => String(pr.id) === projectId);
      onDemoCreate?.({ id: `d${Date.now()}`, title, description, status, priority, due_date: deadline || undefined, created_at: new Date().toISOString(), project: p || { id: projectId, name: 'Project' } });
      toast.success('Task created!');
      resetForm(); onClose();
      setLoading(false);
      return;
    }
    try {
      await task.create(Number(selectedWs), Number(projectId), { title, description, status, priority, due_date: deadline || undefined });
      toast.success('Task created!');
      resetForm(); onClose(); onCreated?.();
    } catch (err) { toast.error(err.response?.data?.detail || 'Failed to create task'); }
    finally { setLoading(false); }
  };

  const inputStyle = { width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '9px 12px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' };
  const labelStyle = { fontSize: 12, fontWeight: 700, color: 'var(--text2)', marginBottom: 6, display: 'block' };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create Task" size="lg"
      footer={<div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={handleSubmit} loading={loading}>Create Task</Button></div>}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div><label style={labelStyle}>Workspace *</label><select value={selectedWs} onChange={e => setSelectedWs(e.target.value)} style={{ ...inputStyle, cursor: 'pointer' }} required><option value="">Select workspace</option>{(workspaces || []).map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select></div>
        <div><label style={labelStyle}>Title *</label><input value={title} onChange={e => setTitle(e.target.value)} placeholder="Task title" required style={inputStyle} /></div>
        <div><label style={labelStyle}>Description</label><textarea value={description} onChange={e => setDescription(e.target.value)} rows={3} placeholder="Task description" style={{ ...inputStyle, resize: 'vertical' }} /></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))', gap: 12 }}>
          <div><label style={labelStyle}>Status</label><select value={status} onChange={e => setStatus(e.target.value)} style={{ ...inputStyle, cursor: 'pointer' }}><option value="todo">To Do</option><option value="in_progress">In Progress</option><option value="review">Review</option><option value="done">Done</option></select></div>
          <div><label style={labelStyle}>Priority</label>
            <div style={{ display: 'flex', gap: 6 }}>
              {Object.entries(PRIORITY_CONFIG).map(([k, v]) => (
                <button key={k} type="button" onClick={() => setPriority(k)}
                  style={{
                    flex: 1, padding: '7px 4px', borderRadius: 8, cursor: 'pointer', fontSize: 11, fontWeight: 700, textAlign: 'center',
                    border: priority === k ? `2px solid ${v.color}` : '1px solid var(--border)',
                    background: priority === k ? `${v.color}10` : 'var(--bg3)',
                    color: priority === k ? v.color : 'var(--text3)',
                    transition: '0.15s',
                  }}>
                  {v.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))', gap: 12 }}>
          <div><label style={labelStyle}>Due Date</label><input type="date" value={deadline} onChange={e => setDeadline(e.target.value)} style={inputStyle} /></div>
          <div><label style={labelStyle}>Project *</label><select value={projectId} onChange={e => setProjectId(e.target.value)} style={{ ...inputStyle, cursor: 'pointer' }} required><option value="">Select project</option>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
        </div>
      </form>
    </Modal>
  );
}

function EditTaskModal({ isOpen, onClose, task: editTask, onUpdated }) {
  const { activeWorkspace } = useStore();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('todo');
  const [priority, setPriority] = useState('medium');
  const [deadline, setDeadline] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen && editTask) {
      setTitle(editTask.title || ''); setDescription(editTask.description || '');
      setStatus(editTask.status || 'todo'); setPriority(editTask.priority || 'medium');
      setDeadline(editTask.due_date ? editTask.due_date.split('T')[0] : '');
    }
  }, [isOpen, editTask]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    setLoading(true);
    try {
      const payload = { title, description, status, priority, due_date: deadline || undefined };
      const res = await task.update(activeWorkspace.id, editTask.project?.id, editTask.id, payload);
      const updated = unwrapData(res);
      toast.success('Task updated!');
      onUpdated?.(updated || { ...editTask, ...payload });
    } catch (err) { toast.error(err.response?.data?.detail || 'Failed to update task'); }
    finally { setLoading(false); }
  };

  const inputStyle = { width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '9px 12px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' };
  const labelStyle = { fontSize: 12, fontWeight: 700, color: 'var(--text2)', marginBottom: 6, display: 'block' };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Edit Task" size="lg"
      footer={<div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={handleSubmit} loading={loading}>Save Changes</Button></div>}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* TaskSerializer returns `project` as a flat id for real tasks (only the
            hardcoded demo fallback uses a nested {id, name} object) — fall back
            to the id like the other project displays in this file already do,
            instead of always rendering blank. */}
        <div><label style={labelStyle}>Project</label><input value={editTask?.project?.name || editTask?.project || ''} readOnly style={{ ...inputStyle, opacity: 0.6, cursor: 'not-allowed' }} /></div>
        <div><label style={labelStyle}>Title *</label><input value={title} onChange={e => setTitle(e.target.value)} placeholder="Task title" required style={inputStyle} /></div>
        <div><label style={labelStyle}>Description</label><textarea value={description} onChange={e => setDescription(e.target.value)} rows={3} placeholder="Task description" style={{ ...inputStyle, resize: 'vertical' }} /></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))', gap: 12 }}>
          <div><label style={labelStyle}>Status</label><select value={status} onChange={e => setStatus(e.target.value)} style={{ ...inputStyle, cursor: 'pointer' }}><option value="todo">To Do</option><option value="in_progress">In Progress</option><option value="review">Review</option><option value="done">Done</option></select></div>
          <div><label style={labelStyle}>Priority</label><select value={priority} onChange={e => setPriority(e.target.value)} style={{ ...inputStyle, cursor: 'pointer' }}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="urgent">Urgent</option></select></div>
        </div>
        <div><label style={labelStyle}>Due Date</label><input type="date" value={deadline} onChange={e => setDeadline(e.target.value)} style={inputStyle} /></div>
      </form>
    </Modal>
  );
}
