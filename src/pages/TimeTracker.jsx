import { useState, useEffect, useRef, useMemo } from 'react';
import {
  Clock, Play, Pause, Square, Plus, Trash2, Calendar, Tag,
  BarChart3, TrendingUp, ChevronDown, Edit3, Check, X
} from 'lucide-react';

const LS_KEY = 'rtm-timetracker';
const getData = () => { try { return JSON.parse(localStorage.getItem(LS_KEY) || '{"entries":[],"projects":["General","Development","Design","Meetings","Admin"]}'); } catch { return { entries: [], projects: ['General'] }; } };
const saveData = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const COLORS = ['#1976D2', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#3b82f6', '#ec4899', '#6b7280'];

export default function TimeTracker() {
  const [data, setData] = useState(getData);
  const [isTracking, setIsTracking] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [description, setDescription] = useState('');
  const [project, setProject] = useState('General');
  const [startTime, setStartTime] = useState(null);
  const [tab, setTab] = useState('tracker');
  const [editId, setEditId] = useState(null);
  const [editDesc, setEditDesc] = useState('');
  const [newProject, setNewProject] = useState('');
  const [dateFilter, setDateFilter] = useState('week');
  const intervalRef = useRef(null);

  const save = (next) => { setData(next); saveData(next); };

  useEffect(() => {
    if (isTracking) {
      intervalRef.current = setInterval(() => {
        setElapsed(Math.floor((Date.now() - startTime) / 1000));
      }, 1000);
    }
    return () => clearInterval(intervalRef.current);
  }, [isTracking, startTime]);

  const startTimer = () => {
    setStartTime(Date.now());
    setElapsed(0);
    setIsTracking(true);
  };

  const stopTimer = () => {
    clearInterval(intervalRef.current);
    setIsTracking(false);
    if (elapsed < 5) return;
    const entry = {
      id: Date.now(), description: description.trim() || 'Untitled', project,
      start: new Date(startTime).toISOString(), end: new Date().toISOString(),
      duration: elapsed, date: new Date().toISOString().split('T')[0],
    };
    save({ ...data, entries: [entry, ...data.entries] });
    setDescription('');
    setElapsed(0);
  };

  const addManual = () => {
    if (!description.trim()) return;
    const entry = {
      id: Date.now(), description: description.trim(), project,
      start: new Date().toISOString(), end: new Date().toISOString(),
      duration: 3600, date: new Date().toISOString().split('T')[0], manual: true,
    };
    save({ ...data, entries: [entry, ...data.entries] });
    setDescription('');
  };

  const deleteEntry = (id) => save({ ...data, entries: data.entries.filter(e => e.id !== id) });

  const saveEdit = (id) => {
    save({ ...data, entries: data.entries.map(e => e.id === id ? { ...e, description: editDesc.trim() || e.description } : e) });
    setEditId(null);
  };

  const addProject = () => {
    if (!newProject.trim() || data.projects.includes(newProject.trim())) return;
    save({ ...data, projects: [...data.projects, newProject.trim()] });
    setNewProject('');
  };

  const formatDuration = (secs) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  };

  const formatTime = (secs) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const filteredEntries = useMemo(() => {
    const now = new Date();
    return data.entries.filter(e => {
      const d = new Date(e.date);
      if (dateFilter === 'today') return e.date === now.toISOString().split('T')[0];
      if (dateFilter === 'week') { const start = new Date(now); start.setDate(start.getDate() - 7); return d >= start; }
      if (dateFilter === 'month') { const start = new Date(now); start.setDate(start.getDate() - 30); return d >= start; }
      return true;
    });
  }, [data.entries, dateFilter]);

  const totalTime = filteredEntries.reduce((s, e) => s + e.duration, 0);
  const todayTime = data.entries.filter(e => e.date === new Date().toISOString().split('T')[0]).reduce((s, e) => s + e.duration, 0);

  const projectBreakdown = useMemo(() => {
    const map = {};
    filteredEntries.forEach(e => {
      map[e.project] = (map[e.project] || 0) + e.duration;
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]).map(([name, dur]) => ({ name, duration: dur, pct: totalTime > 0 ? Math.round((dur / totalTime) * 100) : 0 }));
  }, [filteredEntries, totalTime]);

  const dailyBreakdown = useMemo(() => {
    const map = {};
    filteredEntries.forEach(e => {
      map[e.date] = (map[e.date] || 0) + e.duration;
    });
    return Object.entries(map).sort((a, b) => b[0].localeCompare(a[0])).map(([date, dur]) => ({ date, duration: dur }));
  }, [filteredEntries]);

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div>
        <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)' }}>Time Tracker</h1>
        <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
          {data.entries.length} entries &middot; {formatDuration(todayTime)} today &middot; Track where your time goes
        </p>
      </div>

      {/* Timer Widget */}
      <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <input value={description} onChange={e => setDescription(e.target.value)} placeholder="What are you working on?"
            style={{ flex: 1, minWidth: 150, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '10px 12px', color: 'var(--text)', fontSize: 14, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
          <select value={project} onChange={e => setProject(e.target.value)}
            style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '10px 12px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
            {data.projects.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
          <div style={{ fontSize: 28, fontWeight: 800, fontFamily: 'monospace', color: isTracking ? '#10b981' : 'var(--text)', minWidth: 100, textAlign: 'center' }}>
            {formatTime(elapsed)}
          </div>
          {isTracking ? (
            <button onClick={stopTimer}
              style={{ width: 42, height: 42, borderRadius: 10, border: 'none', background: '#ef4444', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
              <Square size={18} fill="#fff" />
            </button>
          ) : (
            <button onClick={startTimer}
              style={{ width: 42, height: 42, borderRadius: 10, border: 'none', background: '#10b981', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
              <Play size={18} fill="#fff" />
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4 }}>
        {[
          { id: 'tracker', label: 'Entries', icon: Clock },
          { id: 'reports', label: 'Reports', icon: BarChart3 },
          { id: 'projects', label: 'Projects', icon: Tag },
        ].map(t => {
          const Icon = t.icon;
          return (
            <button key={t.id} onClick={() => setTab(t.id)}
              style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '7px 14px', borderRadius: 8, border: tab === t.id ? '1px solid var(--brand)' : '1px solid var(--border)', background: tab === t.id ? 'rgba(25,118,210,0.08)' : 'var(--bg2)', color: tab === t.id ? 'var(--brand)' : 'var(--text3)', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
              <Icon size={13} /> {t.label}
            </button>
          );
        })}
        <div style={{ flex: 1 }} />
        <select value={dateFilter} onChange={e => setDateFilter(e.target.value)}
          style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '5px 10px', color: 'var(--text)', fontSize: 11, fontFamily: 'inherit', outline: 'none' }}>
          <option value="today">Today</option>
          <option value="week">This Week</option>
          <option value="month">This Month</option>
          <option value="all">All Time</option>
        </select>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
        {[
          { label: 'Total Time', value: formatDuration(totalTime), color: 'var(--brand)' },
          { label: 'Entries', value: filteredEntries.length, color: '#8b5cf6' },
          { label: 'Avg / Entry', value: formatDuration(filteredEntries.length > 0 ? Math.round(totalTime / filteredEntries.length) : 0), color: '#10b981' },
          { label: 'Projects Used', value: projectBreakdown.length, color: '#f59e0b' },
        ].map((s, i) => (
          <div key={i} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 14px' }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4 }}>{s.label}</div>
            <div style={{ fontSize: 20, fontWeight: 800, color: s.color }}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Entries Tab */}
      {tab === 'tracker' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {filteredEntries.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 30, color: 'var(--text3)', fontSize: 13 }}>No entries for this period</div>
          ) : filteredEntries.map(e => (
            <div key={e.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8 }}>
              <div style={{ width: 4, height: 32, borderRadius: 2, background: COLORS[data.projects.indexOf(e.project) % COLORS.length] }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                {editId === e.id ? (
                  <div style={{ display: 'flex', gap: 4 }}>
                    <input value={editDesc} onChange={ev => setEditDesc(ev.target.value)} autoFocus
                      onKeyDown={ev => { if (ev.key === 'Enter') saveEdit(e.id); if (ev.key === 'Escape') setEditId(null); }}
                      style={{ flex: 1, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 6, padding: '4px 6px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
                    <button onClick={() => saveEdit(e.id)} style={{ background: 'var(--brand)', border: 'none', borderRadius: 6, padding: '4px 8px', cursor: 'pointer', color: '#fff', display: 'flex', alignItems: 'center' }}><Check size={10} /></button>
                  </div>
                ) : (
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', cursor: 'pointer' }}
                    onClick={() => { setEditId(e.id); setEditDesc(e.description); }}>
                    {e.description}
                  </span>
                )}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 10, color: 'var(--text3)', marginTop: 2 }}>
                  <span style={{ fontWeight: 600, color: COLORS[data.projects.indexOf(e.project) % COLORS.length] }}>{e.project}</span>
                  <span>{e.date}</span>
                  {e.manual && <span style={{ fontStyle: 'italic' }}>manual</span>}
                </div>
              </div>
              <span style={{ fontSize: 14, fontWeight: 800, color: 'var(--text)', fontFamily: 'monospace' }}>{formatDuration(e.duration)}</span>
              <button onClick={() => deleteEntry(e.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 2, display: 'flex' }}
                onMouseEnter={ev => ev.currentTarget.style.color = '#ef4444'}
                onMouseLeave={ev => ev.currentTarget.style.color = 'var(--text3)'}>
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Reports Tab */}
      {tab === 'reports' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' }}>
            <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Tag size={14} style={{ color: 'var(--brand)' }} /> By Project
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {projectBreakdown.length === 0 ? (
                <p style={{ fontSize: 12, color: 'var(--text3)', textAlign: 'center' }}>No data</p>
              ) : projectBreakdown.map((p, i) => (
                <div key={i}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>{p.name}</span>
                    <span style={{ fontSize: 11, fontWeight: 700, color: COLORS[i % COLORS.length] }}>{formatDuration(p.duration)} ({p.pct}%)</span>
                  </div>
                  <div style={{ height: 6, background: 'var(--bg3)', borderRadius: 3, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${p.pct}%`, background: COLORS[i % COLORS.length], borderRadius: 3, transition: 'width 0.3s' }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' }}>
            <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Calendar size={14} style={{ color: '#f59e0b' }} /> By Day
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {dailyBreakdown.length === 0 ? (
                <p style={{ fontSize: 12, color: 'var(--text3)', textAlign: 'center' }}>No data</p>
              ) : dailyBreakdown.slice(0, 10).map((d, i) => {
                const max = Math.max(...dailyBreakdown.map(x => x.duration), 1);
                return (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text3)', width: 70, flexShrink: 0 }}>{d.date}</span>
                    <div style={{ flex: 1, height: 8, background: 'var(--bg3)', borderRadius: 4, overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${(d.duration / max) * 100}%`, background: d.duration > 28800 ? '#ef4444' : d.duration > 14400 ? '#f59e0b' : '#10b981', borderRadius: 4, transition: 'width 0.3s' }} />
                    </div>
                    <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text)', width: 50, textAlign: 'right' }}>{formatDuration(d.duration)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Projects Tab */}
      {tab === 'projects' && (
        <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' }}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>Manage Projects</h3>
          <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
            <input value={newProject} onChange={e => setNewProject(e.target.value)} placeholder="New project name..."
              onKeyDown={e => { if (e.key === 'Enter') addProject(); }}
              style={{ flex: 1, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <button onClick={addProject} disabled={!newProject.trim()}
              style={{ padding: '8px 16px', borderRadius: 8, border: 'none', background: newProject.trim() ? 'var(--brand)' : 'var(--bg3)', color: newProject.trim() ? '#fff' : 'var(--text3)', cursor: newProject.trim() ? 'pointer' : 'default', fontSize: 12, fontWeight: 700, fontFamily: 'inherit' }}>
              Add
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {data.projects.map((p, i) => {
              const time = data.entries.filter(e => e.project === p).reduce((s, e) => s + e.duration, 0);
              return (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', background: 'var(--bg3)', borderRadius: 8, border: '1px solid var(--border)' }}>
                  <div style={{ width: 10, height: 10, borderRadius: 3, background: COLORS[i % COLORS.length] }} />
                  <span style={{ flex: 1, fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{p}</span>
                  <span style={{ fontSize: 11, color: 'var(--text3)' }}>{formatDuration(time)}</span>
                  <span style={{ fontSize: 10, color: 'var(--text3)' }}>{data.entries.filter(e => e.project === p).length} entries</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
