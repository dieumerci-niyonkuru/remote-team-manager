import { useState, useEffect, useMemo } from 'react';
import * as tokens from '../styles/tokens';
import { useStore } from '../store';
import { task, proj, unwrapData } from '../services/api';
import toast from 'react-hot-toast';
import { getT } from '../i18n';
import { format, isAfter, startOfDay, isPast, isToday, differenceInDays, addDays } from 'date-fns';
import {
  CalendarDays, Clock, Plus, ChevronRight, Search, AlertTriangle,
  CheckCircle2, Circle, Loader2, Eye, Calendar, Target, TrendingUp,
  Filter, RefreshCw, Flag, Zap
} from 'lucide-react';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';

const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
const miniCard = { padding: '10px 14px', background: 'var(--bg3)', borderRadius: 10, border: '1px solid var(--border)' };

const STATUS_CONFIG = {
  todo: { color: 'var(--text3)', label: 'To Do', icon: Circle },
  in_progress: { color: 'var(--brand)', label: 'In Progress', icon: Loader2 },
  review: { color: '#f59e0b', label: 'Review', icon: Eye },
  done: { color: '#10b981', label: 'Done', icon: CheckCircle2 },
};

const STATUS_CYCLE = ['todo', 'in_progress', 'review', 'done'];

const PRIORITY_COLORS = { urgent: '#ef4444', high: '#f59e0b', medium: 'var(--brand)', low: 'var(--text3)' };

export default function Schedule() {
  const { activeWorkspace, lang = 'en' } = useStore();
  const t = getT(lang || 'en');
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('upcoming');
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('all');

  useEffect(() => { if (activeWorkspace) load(); }, [activeWorkspace]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await task.list(activeWorkspace.id);
      setTasks(unwrapData(res));
      try { setProjects(unwrapData(await proj.list(activeWorkspace.id))); } catch { setProjects([]); }
    }
    catch {
      setTasks([
        { id: 1, title: 'Sprint planning', status: 'done', priority: 'high', due_date: new Date(Date.now() - 2*86400000).toISOString(), project: { id: 'p1', name: 'Platform' } },
        { id: 2, title: 'API endpoint design', status: 'in_progress', priority: 'medium', due_date: new Date().toISOString(), project: { id: 'p2', name: 'Backend' } },
        { id: 3, title: 'UI component library', status: 'todo', priority: 'high', due_date: new Date(Date.now() + 1*86400000).toISOString(), project: { id: 'p1', name: 'Platform' } },
        { id: 4, title: 'Database migration', status: 'todo', priority: 'urgent', due_date: new Date(Date.now() + 2*86400000).toISOString(), project: { id: 'p2', name: 'Backend' } },
        { id: 5, title: 'Write unit tests', status: 'in_progress', priority: 'medium', due_date: new Date(Date.now() + 4*86400000).toISOString(), project: { id: 'p1', name: 'Platform' } },
        { id: 6, title: 'Performance optimization', status: 'todo', priority: 'low', due_date: new Date(Date.now() + 10*86400000).toISOString() },
        { id: 7, title: 'Security audit', status: 'todo', priority: 'high', due_date: new Date(Date.now() - 1*86400000).toISOString() },
      ]);
    }
    finally { setLoading(false); }
  };

  const cycleStatus = async (t) => {
    const idx = STATUS_CYCLE.indexOf(t.status);
    const next = STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length];
    setTasks(prev => prev.map(item => item.id === t.id ? { ...item, status: next } : item));
    try { await task.update(activeWorkspace.id, t.project?.id, t.id, { status: next }); }
    catch {}
  };

  // Real tasks carry `project` as a plain id; only the demo fallback shapes it as {id, name}.
  const projectName = (t) => {
    if (t.project && typeof t.project === 'object') return t.project.name;
    return projects.find(p => p.id === t.project)?.name;
  };

  const now = startOfDay(new Date());

  const groups = useMemo(() => {
    const upcoming = tasks.filter(t => t.due_date && (isAfter(new Date(t.due_date), now) || format(new Date(t.due_date), 'yyyy-MM-dd') === format(now, 'yyyy-MM-dd')));
    const overdue = tasks.filter(t => t.due_date && new Date(t.due_date) < now && t.status !== 'done');
    const today = tasks.filter(t => t.due_date && isToday(new Date(t.due_date)));
    const weekEnd = addDays(now, 7);
    const thisWeek = tasks.filter(t => {
      if (!t.due_date) return false;
      const d = new Date(t.due_date);
      return d > now && d <= weekEnd && !isToday(d);
    });
    return { upcoming, overdue, today, thisWeek, all: tasks };
  }, [tasks, now]);

  const stats = useMemo(() => ({
    total: tasks.length,
    withDeadline: tasks.filter(t => t.due_date).length,
    overdue: groups.overdue.length,
    today: groups.today.length,
    thisWeek: groups.thisWeek.length,
    done: tasks.filter(t => t.status === 'done').length,
  }), [tasks, groups]);

  const source = groups[view] || groups.all;

  const filtered = useMemo(() => {
    let list = source;
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(t => t.title.toLowerCase().includes(q) || (projectName(t) || '').toLowerCase().includes(q));
    }
    if (priorityFilter !== 'all') list = list.filter(t => t.priority === priorityFilter);
    return list;
  }, [source, search, priorityFilter, projects]);

  const grouped = useMemo(() => {
    const g = {};
    filtered.forEach(t => {
      const key = t.due_date ? format(new Date(t.due_date), 'yyyy-MM-dd') : 'No Date';
      (g[key] = g[key] || []).push(t);
    });
    return g;
  }, [filtered]);

  const sortedDates = Object.keys(grouped).sort((a, b) => {
    if (a === 'No Date') return 1;
    if (b === 'No Date') return -1;
    return a.localeCompare(b);
  });

  const tabs = [
    { key: 'upcoming', label: 'Upcoming', count: groups.upcoming.length, icon: Calendar },
    { key: 'today', label: 'Today', count: groups.today.length, icon: Target },
    { key: 'thisWeek', label: 'This Week', count: groups.thisWeek.length, icon: CalendarDays },
    { key: 'overdue', label: 'Overdue', count: groups.overdue.length, icon: AlertTriangle },
    { key: 'all', label: 'All', count: tasks.length, icon: CheckCircle2 },
  ];

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)' }}>{t('schedule.title', 'Schedule')}</h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>Task deadlines and timelines</p>
        </div>
        <Button variant="ghost" size="sm" leftIcon={<RefreshCw size={12} />} onClick={load}>Refresh</Button>
      </div>

      {/* Stats */}
      <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 4 }}>
        {[
          { label: 'Total', value: stats.total, icon: <CheckCircle2 size={12} />, color: 'var(--brand)' },
          { label: 'With Deadline', value: stats.withDeadline, icon: <Calendar size={12} />, color: '#8b5cf6' },
          { label: 'Due Today', value: stats.today, icon: <Target size={12} />, color: '#f59e0b' },
          { label: 'This Week', value: stats.thisWeek, icon: <CalendarDays size={12} />, color: 'var(--brand)' },
          { label: 'Overdue', value: stats.overdue, icon: <AlertTriangle size={12} />, color: '#ef4444' },
          { label: 'Completed', value: stats.done, icon: <CheckCircle2 size={12} />, color: '#10b981' },
        ].map((s, i) => (
          <div key={i} style={{ ...miniCard, display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap', flex: '0 0 auto' }}>
            <span style={{ color: s.color }}>{s.icon}</span>
            <span style={{ fontSize: 11, color: 'var(--text3)' }}>{s.label}</span>
            <span style={{ fontSize: 14, fontWeight: 800, color: s.color }}>{s.value}</span>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4 }}>
        {tabs.map(tab => {
          const Icon = tab.icon;
          const isActive = view === tab.key;
          const isOverdue = tab.key === 'overdue' && tab.count > 0;
          return (
            <button key={tab.key} onClick={() => setView(tab.key)}
              style={{
                display: 'flex', alignItems: 'center', gap: 6, padding: '7px 14px', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap', transition: '0.15s', flexShrink: 0,
                background: isActive ? 'var(--brand)' : isOverdue ? 'rgba(239,68,68,0.06)' : 'var(--bg2)',
                border: isActive ? '1px solid var(--brand)' : isOverdue ? '1px solid rgba(239,68,68,0.15)' : '1px solid var(--border)',
                color: isActive ? '#fff' : isOverdue ? '#ef4444' : 'var(--text3)',
              }}>
              <Icon size={12} />
              {tab.label}
              <span style={{
                fontSize: 10, fontWeight: 800, padding: '1px 6px', borderRadius: 10,
                background: isActive ? 'rgba(255,255,255,0.2)' : isOverdue ? 'rgba(239,68,68,0.1)' : 'var(--bg3)',
                color: isActive ? '#fff' : isOverdue ? '#ef4444' : 'var(--text3)',
              }}>{tab.count}</span>
            </button>
          );
        })}
      </div>

      {/* Search + Priority Filter */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 200px', maxWidth: 280 }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search schedule..."
            style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px 8px 30px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
        </div>
        <select value={priorityFilter} onChange={e => setPriorityFilter(e.target.value)}
          style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 10px', color: 'var(--text)', fontSize: 12, fontWeight: 600, cursor: 'pointer', outline: 'none' }}>
          <option value="all">All Priorities</option>
          <option value="urgent">Urgent</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex items-center justify-center py-20"><LoadingSpinner size={28} /></div>
      ) : sortedDates.length === 0 ? (
        <EmptyState icon={<CalendarDays size={24} />} title={search || priorityFilter !== 'all' ? 'No matching tasks' : 'No tasks'} description={search || priorityFilter !== 'all' ? 'Try adjusting your filters.' : 'Nothing scheduled for this view.'} />
      ) : (
        <div className="space-y-6">
          {sortedDates.map(date => {
            const dateStr = date === 'No Date' ? 'No Deadline' : format(new Date(date + 'T00:00:00'), 'EEEE, MMMM d, yyyy');
            const isDateToday = date !== 'No Date' && isToday(new Date(date + 'T00:00:00'));
            const isDatePast = date !== 'No Date' && isPast(new Date(date + 'T23:59:59')) && !isDateToday;
            const daysUntil = date !== 'No Date' ? differenceInDays(new Date(date + 'T00:00:00'), now) : null;

            return (
              <div key={date}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {isDatePast && <AlertTriangle size={12} style={{ color: '#ef4444' }} />}
                    <span style={{ fontSize: 12, fontWeight: 800, color: isDatePast ? '#ef4444' : isDateToday ? 'var(--brand)' : 'var(--text)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                      {dateStr}
                    </span>
                  </div>
                  {daysUntil !== null && (
                    <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 10, background: isDatePast ? 'rgba(239,68,68,0.08)' : isDateToday ? 'rgba(25,118,210,0.08)' : 'var(--bg3)', color: isDatePast ? '#ef4444' : isDateToday ? 'var(--brand)' : 'var(--text3)' }}>
                      {isDateToday ? 'Today' : isDatePast ? `${Math.abs(daysUntil)} days ago` : daysUntil === 1 ? 'Tomorrow' : `in ${daysUntil} days`}
                    </span>
                  )}
                  <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
                  <span style={{ fontSize: 10, color: 'var(--text3)', background: 'var(--bg3)', padding: '2px 8px', borderRadius: 10 }}>{grouped[date].length}</span>
                </div>
                <div className="space-y-2">
                  {grouped[date].sort((a, b) => {
                    if (!a.due_date) return 1;
                    if (!b.due_date) return -1;
                    return new Date(a.due_date) - new Date(b.due_date);
                  }).map((tk, i) => {
                    const st = STATUS_CONFIG[tk.status] || STATUS_CONFIG.todo;
                    const isOverdue = tk.due_date && isPast(new Date(tk.due_date)) && tk.status !== 'done';
                    const StIcon = st.icon;
                    return (
                      <div key={tk.id || i} style={{
                        ...cardBase, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12,
                        transition: 'border-color 0.2s, transform 0.2s, box-shadow 0.2s',
                        borderLeft: `3px solid ${isOverdue ? '#ef4444' : st.color}`,
                      }}
                        onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--brand)'; e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 4px 12px -4px rgba(0,0,0,0.15)'; }}
                        onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.borderLeftColor = isOverdue ? '#ef4444' : st.color; e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}>

                        <button onClick={() => cycleStatus(tk)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', display: 'flex', color: st.color, flexShrink: 0 }} title={`Status: ${st.label}`}>
                          <StIcon size={18} />
                        </button>

                        <div style={{ width: 6, height: 6, borderRadius: 2, background: PRIORITY_COLORS[tk.priority] || 'var(--text3)', flexShrink: 0 }} title={tk.priority} />

                        <div className="flex-1 min-w-0">
                          <span style={{ fontSize: 13, fontWeight: 700, color: tk.status === 'done' ? 'var(--text3)' : 'var(--text)', textDecoration: tk.status === 'done' ? 'line-through' : 'none' }}>{tk.title}</span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3 }}>
                            {tk.priority && (
                              <Badge variant={tk.priority === 'urgent' ? 'danger' : tk.priority === 'high' ? 'warning' : tk.priority === 'medium' ? 'primary' : 'ghost'} size="xs">
                                <Flag size={8} style={{ marginRight: 2 }} /> {tk.priority}
                              </Badge>
                            )}
                            {projectName(tk) && <span style={{ fontSize: 11, color: 'var(--text3)', padding: '1px 6px', background: 'var(--bg3)', borderRadius: 4 }}>{projectName(tk)}</span>}
                          </div>
                        </div>

                        {tk.due_date && (
                          <span className="hidden sm:flex" style={{ alignItems: 'center', gap: 4, flexShrink: 0, fontSize: 11, color: 'var(--text3)' }}>
                            <Clock size={11} />
                            {format(new Date(tk.due_date), 'h:mm a')}
                          </span>
                        )}

                        <button onClick={() => cycleStatus(tk)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit' }}>
                          <div style={{ padding: '3px 8px', borderRadius: 6, fontSize: 10, fontWeight: 700, background: `${st.color}15`, color: st.color, textTransform: 'uppercase', letterSpacing: '0.05em', transition: '0.15s' }}>
                            {st.label}
                          </div>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
