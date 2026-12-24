import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { format, differenceInCalendarDays } from 'date-fns';
import {
  CalendarDays, Clock, Search, AlertTriangle, CheckCircle2, Circle, Loader2, Eye,
  Calendar, Target, RefreshCw, Flag, FolderKanban, ChevronRight,
} from 'lucide-react';
import { useStore } from '../store';
import { task, proj, unwrapData } from '../services/api';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { Button } from '../components/common/Button';
import AssigneeChip from '../components/common/AssigneeChip';
import { STATUS, STATUS_CYCLE, PRIORITY, OVERDUE, dueInfo } from '../utils/taskDisplay';

// Deadlines: every task with a due date, grouped by day, showing who is
// working on each one. Only real tasks; if loading fails the page says so.

const card = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12 };
const pill = (c) => ({ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}16`, color: c, whiteSpace: 'nowrap' });

export default function Schedule() {
  const { activeWorkspace, user } = useStore();
  const navigate = useNavigate();
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [view, setView] = useState('upcoming');
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [who, setWho] = useState('all');

  const load = useCallback(async () => {
    if (!activeWorkspace) return;
    setLoading(true);
    try {
      const d = unwrapData(await task.list(activeWorkspace.id));
      setTasks(Array.isArray(d) ? d : []);
      setLoadError(false);
      try { const p = unwrapData(await proj.list(activeWorkspace.id)); setProjects(Array.isArray(p) ? p : []); } catch { setProjects([]); }
    } catch {
      setTasks([]);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace?.id]);

  useEffect(() => { load(); }, [load]);

  const cycleStatus = async (tk) => {
    const next = STATUS_CYCLE[(STATUS_CYCLE.indexOf(tk.status) + 1) % STATUS_CYCLE.length];
    setTasks(prev => prev.map(x => (x.id === tk.id ? { ...x, status: next } : x)));
    try {
      await task.update(activeWorkspace.id, tk.project, tk.id, { status: next });
    } catch {
      setTasks(prev => prev.map(x => (x.id === tk.id ? { ...x, status: tk.status } : x)));
      toast.error("Couldn't change the status. Try again.");
    }
  };

  const projectName = (tk) => (tk.project && typeof tk.project === 'object'
    ? tk.project.name
    : projects.find(p => p.id === tk.project)?.name);

  const today = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }, []);
  const dated = useMemo(() => tasks.filter(t => t.due_date).map(t => ({ ...t, _due: dueInfo(t.due_date) })), [tasks]);

  const groups = useMemo(() => {
    const diff = (t) => differenceInCalendarDays(t._due.day, today);
    return {
      upcoming: dated.filter(t => diff(t) >= 0),
      today: dated.filter(t => diff(t) === 0),
      week: dated.filter(t => diff(t) >= 0 && diff(t) <= 7),
      overdue: dated.filter(t => diff(t) < 0 && t.status !== 'done'),
      all: dated,
    };
  }, [dated, today]);

  const people = useMemo(() => {
    const map = new Map();
    dated.forEach(t => { if (t.assignee && t.assignee_name) map.set(String(t.assignee), t.assignee_name); });
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [dated]);

  const filtered = useMemo(() => {
    let list = groups[view] || groups.all;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(t => t.title.toLowerCase().includes(q)
        || (projectName(t) || '').toLowerCase().includes(q)
        || (t.assignee_name || '').toLowerCase().includes(q));
    }
    if (priorityFilter !== 'all') list = list.filter(t => t.priority === priorityFilter);
    if (who === 'me') list = list.filter(t => String(t.assignee) === String(user?.id));
    else if (who === 'none') list = list.filter(t => !t.assignee);
    else if (who !== 'all') list = list.filter(t => String(t.assignee) === who);
    return list;
  }, [groups, view, search, priorityFilter, who, projects, user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const byDay = useMemo(() => {
    const g = {};
    filtered.forEach(t => { (g[t._due.key] = g[t._due.key] || []).push(t); });
    const keys = Object.keys(g).sort();
    if (view === 'overdue') keys.reverse();
    return keys.map(k => ({
      key: k,
      day: g[k][0]._due.day,
      items: g[k].sort((a, b) => (a._due.time || '').localeCompare(b._due.time || '') || a.title.localeCompare(b.title)),
    }));
  }, [filtered, view]);

  const tabs = [
    { key: 'upcoming', label: 'Upcoming', count: groups.upcoming.length, Icon: Calendar },
    { key: 'today', label: 'Today', count: groups.today.length, Icon: Target },
    { key: 'week', label: 'Next 7 days', count: groups.week.length, Icon: CalendarDays },
    { key: 'overdue', label: 'Overdue', count: groups.overdue.length, Icon: AlertTriangle },
    { key: 'all', label: 'All', count: groups.all.length, Icon: CheckCircle2 },
  ];

  const relative = (day) => {
    const n = differenceInCalendarDays(day, today);
    if (n === 0) return 'Today';
    if (n === 1) return 'Tomorrow';
    if (n === -1) return 'Yesterday';
    return n > 0 ? `In ${n} days` : `${-n} days ago`;
  };

  const selectStyle = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, fontWeight: 600, cursor: 'pointer', outline: 'none', fontFamily: 'inherit' };

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
            <CalendarDays size={21} style={{ color: 'var(--brand)' }} /> Deadlines
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>Every task with a due date, and who is working on it.</p>
        </div>
        <Button variant="ghost" size="sm" leftIcon={<RefreshCw size={13} />} onClick={load}>Refresh</Button>
      </div>

      {/* Summary */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
        {[
          { label: 'Due today', value: groups.today.length, Icon: Target, color: 'var(--brand)' },
          { label: 'Next 7 days', value: groups.week.length, Icon: CalendarDays, color: 'var(--brand)' },
          { label: 'Overdue', value: groups.overdue.length, Icon: AlertTriangle, color: groups.overdue.length ? OVERDUE : 'var(--brand)' },
          { label: 'Done', value: dated.filter(t => t.status === 'done').length, Icon: CheckCircle2, color: 'var(--brand)' },
        ].map(s => (
          <div key={s.label} style={{ ...card, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 34, height: 34, borderRadius: 10, background: 'rgba(25,118,210,0.1)', color: s.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <s.Icon size={16} />
            </div>
            <div>
              <div style={{ fontSize: 19, fontWeight: 800, color: 'var(--text)', lineHeight: 1.1 }}>{s.value}</div>
              <div style={{ fontSize: 11, color: 'var(--text3)', fontWeight: 600 }}>{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
        {tabs.map(tab => {
          const on = view === tab.key;
          const warn = tab.key === 'overdue' && tab.count > 0 && !on;
          return (
            <button key={tab.key} onClick={() => setView(tab.key)}
              style={{
                display: 'flex', alignItems: 'center', gap: 6, padding: '7px 14px', borderRadius: 8, fontSize: 12, fontWeight: 700,
                cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0, fontFamily: 'inherit',
                background: on ? 'var(--brand)' : 'var(--bg2)',
                border: `1px solid ${on ? 'var(--brand)' : warn ? 'rgba(211,47,47,0.3)' : 'var(--border)'}`,
                color: on ? '#fff' : warn ? OVERDUE : 'var(--text3)',
              }}>
              <tab.Icon size={13} /> {tab.label}
              <span style={{ fontSize: 10, fontWeight: 800, padding: '1px 6px', borderRadius: 10, background: on ? 'rgba(255,255,255,0.22)' : 'var(--bg3)', color: on ? '#fff' : warn ? OVERDUE : 'var(--text3)' }}>{tab.count}</span>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: 320 }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search tasks, projects or people…" aria-label="Search deadlines"
            style={{ width: '100%', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px 8px 30px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
        </div>
        <select value={who} onChange={e => setWho(e.target.value)} style={selectStyle} aria-label="Who is working on it">
          <option value="all">Everyone</option>
          <option value="me">Me</option>
          <option value="none">Unassigned</option>
          {people.filter(([id]) => id !== String(user?.id)).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
        <select value={priorityFilter} onChange={e => setPriorityFilter(e.target.value)} style={selectStyle} aria-label="Priority">
          <option value="all">Any priority</option>
          {Object.entries(PRIORITY).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}
        </select>
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><LoadingSpinner size={28} /></div>
      ) : loadError ? (
        <div style={{ ...card, padding: 36, textAlign: 'center' }}>
          <p style={{ color: 'var(--text2)', fontSize: 13, margin: '0 0 12px' }}>Couldn't load your tasks.</p>
          <Button variant="primary" size="sm" onClick={load}>Try again</Button>
        </div>
      ) : byDay.length === 0 ? (
        <div style={{ ...card, padding: 44, textAlign: 'center' }}>
          <CalendarDays size={30} style={{ color: 'var(--text3)', margin: '0 auto 10px' }} />
          <p style={{ fontSize: 14, fontWeight: 800, color: 'var(--text)', margin: 0 }}>
            {search || priorityFilter !== 'all' || who !== 'all' ? 'Nothing matches' : view === 'overdue' ? 'Nothing is overdue' : 'No deadlines here'}
          </p>
          <p style={{ fontSize: 12, color: 'var(--text3)', margin: '6px 0 0' }}>
            {search || priorityFilter !== 'all' || who !== 'all' ? 'Try another filter.' : 'Give tasks a due date and they show up here.'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {byDay.map(({ key, day, items }) => {
            const n = differenceInCalendarDays(day, today);
            const isToday = n === 0;
            const past = n < 0;
            return (
              <section key={key}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
                  <div style={{
                    width: 46, flexShrink: 0, textAlign: 'center', borderRadius: 10, padding: '5px 0',
                    background: isToday ? 'var(--brand)' : 'var(--bg2)', border: `1px solid ${isToday ? 'var(--brand)' : 'var(--border)'}`,
                  }}>
                    <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.06em', color: isToday ? 'rgba(255,255,255,0.85)' : 'var(--brand)' }}>{format(day, 'EEE').toUpperCase()}</div>
                    <div style={{ fontSize: 18, fontWeight: 800, lineHeight: 1.1, color: isToday ? '#fff' : 'var(--text)' }}>{format(day, 'd')}</div>
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text)' }}>{format(day, 'EEEE, MMMM d')}</div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: past && view === 'overdue' ? OVERDUE : isToday ? 'var(--brand)' : 'var(--text3)' }}>
                      {relative(day)} · {items.length} {items.length === 1 ? 'task' : 'tasks'}
                    </div>
                  </div>
                  <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
                </div>

                <div style={{ ...card, overflow: 'hidden' }}>
                  {items.map((tk, i) => {
                    const st = STATUS[tk.status] || STATUS.todo;
                    const pr = PRIORITY[tk.priority];
                    const late = past && tk.status !== 'done';
                    const project = projectName(tk);
                    return (
                      <div key={tk.id} data-task-id={tk.id} className="deadline-row"
                        onClick={() => navigate(`/tasks?task=${tk.id}`)}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', cursor: 'pointer', flexWrap: 'wrap',
                          borderTop: i ? '1px solid var(--border)' : 'none', borderLeft: `3px solid ${late ? OVERDUE : st.color}`,
                          transition: 'background 0.15s',
                        }}
                        onMouseEnter={e => { e.currentTarget.style.background = 'rgba(25,118,210,0.05)'; }}
                        onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}>
                        <button onClick={(e) => { e.stopPropagation(); cycleStatus(tk); }} title={`${st.label} — click to move it on`} aria-label={`Status: ${st.label}`}
                          style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', display: 'flex', color: st.color, flexShrink: 0 }}>
                          <st.Icon size={19} />
                        </button>

                        <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                          <div style={{ fontSize: 14, fontWeight: 700, color: tk.status === 'done' ? 'var(--text3)' : 'var(--text)', textDecoration: tk.status === 'done' ? 'line-through' : 'none', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {tk.title}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
                            {pr && <span style={pill(pr.color)}><Flag size={10} /> {pr.label}</span>}
                            {project && <span style={{ ...pill('#607D8B'), fontWeight: 600 }}><FolderKanban size={10} /> {project}</span>}
                            {late && <span style={pill(OVERDUE)}><AlertTriangle size={10} /> Overdue</span>}
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexShrink: 0, marginLeft: 'auto' }}>
                          <div style={{ width: 150, maxWidth: '40vw', overflow: 'hidden' }}>
                            <AssigneeChip task={tk} size={26} me={user?.id} />
                          </div>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: 'var(--text3)', width: 72 }}>
                            <Clock size={12} /> {tk._due.time || 'Any time'}
                          </span>
                          <span style={{ ...pill(st.color), minWidth: 82, justifyContent: 'center' }}>{st.label}</span>
                          <ChevronRight size={16} style={{ color: 'var(--text3)' }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
