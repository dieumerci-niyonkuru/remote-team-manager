import { useState, useMemo } from 'react';
import {
  CalendarCheck, Plus, Trash2, ChevronLeft, ChevronRight, Check,
  Clock, Target, Flame, Coffee, Moon, Sun, Sunrise, GripVertical,
  Circle,
} from 'lucide-react';

const LS_KEY = 'rtm-daily-planner';
const today = () => new Date().toISOString().slice(0, 10);
const SEED_PLANNER = (() => {
  const d = today();
  return { [d]: { tasks: [
    { id: 1, text: 'Review pull requests', block: 'morning', done: false, priority: 'high' },
    { id: 2, text: 'Sprint planning meeting', block: 'morning', done: false, priority: 'medium' },
    { id: 3, text: 'Code review for auth feature', block: 'afternoon', done: false, priority: 'high' },
    { id: 4, text: 'Write API documentation', block: 'afternoon', done: false, priority: 'low' },
    { id: 5, text: 'Team retrospective', block: 'evening', done: false, priority: 'medium' },
  ], goal: 'Finish auth feature review and unblock the team' } };
})();
const load = () => { try { const d = JSON.parse(localStorage.getItem(LS_KEY)); return d && Object.keys(d).length ? d : SEED_PLANNER; } catch { return SEED_PLANNER; } };
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const TIME_BLOCKS = [
  { key: 'morning', label: 'Morning', icon: <Sunrise size={14} />, color: '#1976D2', hours: '6am–12pm' },
  { key: 'afternoon', label: 'Afternoon', icon: <Sun size={14} />, color: '#2196F3', hours: '12pm–5pm' },
  { key: 'evening', label: 'Evening', icon: <Moon size={14} />, color: '#0D47A1', hours: '5pm–10pm' },
];

const PRIORITIES = [
  { key: 'must', label: 'Must Do', color: '#C62828', Icon: Circle },
  { key: 'should', label: 'Should Do', color: '#1976D2', Icon: Circle },
  { key: 'could', label: 'Could Do', color: '#2196F3', Icon: Circle },
];

const ENERGY_LEVELS = [
  { key: 'high', label: 'High Energy', icon: <Flame size={12} />, color: '#C62828' },
  { key: 'medium', label: 'Medium', icon: <Target size={12} />, color: '#1976D2' },
  { key: 'low', label: 'Low Energy', icon: <Coffee size={12} />, color: '#2196F3' },
];

const dateKey = (d) => d.toISOString().slice(0, 10);

export default function DailyPlanner() {
  const [data, setData] = useState(load);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [newTask, setNewTask] = useState('');
  const [newPriority, setNewPriority] = useState('should');
  const [newBlock, setNewBlock] = useState('morning');
  const [newEstimate, setNewEstimate] = useState('30');
  const [dailyGoal, setDailyGoal] = useState('');
  const [editGoal, setEditGoal] = useState(false);
  const [reflection, setReflection] = useState('');
  const [editReflection, setEditReflection] = useState(false);

  const key = dateKey(selectedDate);
  const dayData = data[key] || { tasks: [], goal: '', reflection: '', energy: '' };

  const persist = (nextDay) => {
    const next = { ...data, [key]: nextDay };
    setData(next); save(next);
  };

  const addTask = () => {
    if (!newTask.trim()) return;
    const task = { id: Date.now(), text: newTask.trim(), priority: newPriority, block: newBlock, estimate: parseInt(newEstimate) || 30, done: false };
    persist({ ...dayData, tasks: [...dayData.tasks, task] });
    setNewTask('');
  };

  const toggleTask = (id) => persist({ ...dayData, tasks: dayData.tasks.map(t => t.id === id ? { ...t, done: !t.done } : t) });
  const deleteTask = (id) => persist({ ...dayData, tasks: dayData.tasks.filter(t => t.id !== id) });
  const saveGoal = () => { persist({ ...dayData, goal: dailyGoal }); setEditGoal(false); };
  const saveReflection = () => { persist({ ...dayData, reflection }); setEditReflection(false); };
  const setEnergy = (e) => persist({ ...dayData, energy: e });

  const navigate = (dir) => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + dir);
    setSelectedDate(d);
  };
  const goToday = () => setSelectedDate(new Date());

  const totalTasks = dayData.tasks.length;
  const doneTasks = dayData.tasks.filter(t => t.done).length;
  const totalMinutes = dayData.tasks.reduce((s, t) => s + t.estimate, 0);
  const doneMinutes = dayData.tasks.filter(t => t.done).reduce((s, t) => s + t.estimate, 0);
  const completionPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

  const isToday = dateKey(selectedDate) === dateKey(new Date());
  const weekDays = useMemo(() => {
    const start = new Date(selectedDate);
    start.setDate(start.getDate() - start.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(d.getDate() + i);
      const dk = dateKey(d);
      const dd = data[dk];
      const total = dd?.tasks?.length || 0;
      const done = dd?.tasks?.filter(t => t.done).length || 0;
      return { date: d, key: dk, total, done };
    });
  }, [selectedDate, data]);

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <CalendarCheck size={22} style={{ color: 'var(--brand)' }} /> Daily Planner
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            Plan your day, track energy, reflect on progress
          </p>
        </div>
        {!isToday && (
          <button onClick={goToday}
            style={{ padding: '6px 14px', borderRadius: 8, border: '1px solid var(--brand)', background: 'rgba(25,118,210,0.08)', color: 'var(--brand)', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
            Today
          </button>
        )}
      </div>

      {/* Date Nav */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button onClick={() => navigate(-1)} style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 10px', cursor: 'pointer', color: 'var(--text3)', display: 'flex' }}><ChevronLeft size={14} /></button>
        <div style={{ flex: 1, textAlign: 'center' }}>
          <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>
            {selectedDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
          </div>
          {isToday && <span style={{ fontSize: 9, fontWeight: 700, padding: '1px 8px', borderRadius: 4, background: 'rgba(25,118,210,0.1)', color: 'var(--brand)' }}>TODAY</span>}
        </div>
        <button onClick={() => navigate(1)} style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 10px', cursor: 'pointer', color: 'var(--text3)', display: 'flex' }}><ChevronRight size={14} /></button>
      </div>

      {/* Week overview */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(42px, 1fr))', gap: 4 }}>
        {weekDays.map(wd => {
          const isSel = wd.key === key;
          const pct = wd.total > 0 ? Math.round((wd.done / wd.total) * 100) : 0;
          return (
            <div key={wd.key} onClick={() => setSelectedDate(wd.date)}
              style={{ ...cardBase, padding: '8px 4px', textAlign: 'center', cursor: 'pointer', border: isSel ? '1px solid var(--brand)' : '1px solid var(--border)', background: isSel ? 'rgba(25,118,210,0.06)' : 'var(--bg2)' }}>
              <div style={{ fontSize: 9, color: 'var(--text3)', fontWeight: 600 }}>{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][wd.date.getDay()]}</div>
              <div style={{ fontSize: 14, fontWeight: 800, color: isSel ? 'var(--brand)' : 'var(--text)' }}>{wd.date.getDate()}</div>
              {wd.total > 0 && (
                <div style={{ width: '100%', height: 3, background: 'var(--bg3)', borderRadius: 2, marginTop: 4, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${pct}%`, background: pct === 100 ? '#1565C0' : 'var(--brand)', borderRadius: 2 }} />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Stats + Energy + Goal */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
        {/* Progress */}
        <div style={cardBase}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <div style={{ width: 40, height: 40, borderRadius: '50%', border: `3px solid ${completionPct === 100 ? '#1565C0' : 'var(--brand)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 800, color: completionPct === 100 ? '#1565C0' : 'var(--brand)' }}>{completionPct}%</span>
            </div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{doneTasks}/{totalTasks} tasks</div>
              <div style={{ fontSize: 10, color: 'var(--text3)' }}>{doneMinutes}m of {totalMinutes}m planned</div>
            </div>
          </div>
          <div style={{ height: 4, background: 'var(--bg3)', borderRadius: 2, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${completionPct}%`, background: completionPct === 100 ? '#1565C0' : 'var(--brand)', borderRadius: 2, transition: 'width 0.3s' }} />
          </div>
        </div>

        {/* Energy */}
        <div style={cardBase}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', marginBottom: 6, textTransform: 'uppercase' }}>Energy Level</div>
          <div style={{ display: 'flex', gap: 6 }}>
            {ENERGY_LEVELS.map(e => (
              <button key={e.key} onClick={() => setEnergy(e.key)}
                style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, padding: '6px 8px', borderRadius: 8, border: dayData.energy === e.key ? `1px solid ${e.color}` : '1px solid var(--border)', background: dayData.energy === e.key ? `${e.color}14` : 'var(--bg3)', color: dayData.energy === e.key ? e.color : 'var(--text3)', fontSize: 10, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
                {e.icon} {e.label}
              </button>
            ))}
          </div>
        </div>

        {/* Daily Goal */}
        <div style={cardBase}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', marginBottom: 6, textTransform: 'uppercase' }}>Daily Goal</div>
          {editGoal ? (
            <div style={{ display: 'flex', gap: 4 }}>
              <input value={dailyGoal} onChange={e => setDailyGoal(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && saveGoal()} autoFocus
                style={{ flex: 1, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 8px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
              <button onClick={saveGoal} style={{ background: 'var(--brand)', border: 'none', borderRadius: 6, padding: '6px 10px', color: '#fff', cursor: 'pointer', fontSize: 11, fontWeight: 700, fontFamily: 'inherit' }}>Save</button>
            </div>
          ) : (
            <div onClick={() => { setDailyGoal(dayData.goal || ''); setEditGoal(true); }}
              style={{ cursor: 'pointer', fontSize: 13, fontWeight: 600, color: dayData.goal ? 'var(--text)' : 'var(--text3)', minHeight: 20 }}>
              {dayData.goal || 'Click to set your #1 goal for today...'}
            </div>
          )}
        </div>
      </div>

      {/* Add Task */}
      <div style={{ ...cardBase, padding: '12px 16px' }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <input value={newTask} onChange={e => setNewTask(e.target.value)} placeholder="Add a task..."
            onKeyDown={e => e.key === 'Enter' && addTask()}
            style={{ flex: 1, minWidth: 150, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
          <select value={newPriority} onChange={e => setNewPriority(e.target.value)}
            style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 8px', color: 'var(--text)', fontSize: 11, fontFamily: 'inherit', outline: 'none' }}>
            {PRIORITIES.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}
          </select>
          <select value={newBlock} onChange={e => setNewBlock(e.target.value)}
            style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 8px', color: 'var(--text)', fontSize: 11, fontFamily: 'inherit', outline: 'none' }}>
            {TIME_BLOCKS.map(b => <option key={b.key} value={b.key}>{b.label}</option>)}
          </select>
          <select value={newEstimate} onChange={e => setNewEstimate(e.target.value)}
            style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 8px', color: 'var(--text)', fontSize: 11, fontFamily: 'inherit', outline: 'none' }}>
            {[15, 30, 45, 60, 90, 120].map(m => <option key={m} value={m}>{m}m</option>)}
          </select>
          <button onClick={addTask} disabled={!newTask.trim()}
            style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: newTask.trim() ? 'var(--brand)' : 'var(--bg3)', color: newTask.trim() ? '#fff' : 'var(--text3)', cursor: newTask.trim() ? 'pointer' : 'default', fontSize: 12, fontWeight: 700, fontFamily: 'inherit' }}>
            <Plus size={14} />
          </button>
        </div>
      </div>

      {/* Time blocks */}
      {TIME_BLOCKS.map(block => {
        const tasks = dayData.tasks.filter(t => t.block === block.key);
        const blockDone = tasks.filter(t => t.done).length;
        return (
          <div key={block.key} style={cardBase}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: tasks.length > 0 ? 10 : 0 }}>
              <div style={{ color: block.color }}>{block.icon}</div>
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{block.label}</span>
              <span style={{ fontSize: 10, color: 'var(--text3)' }}>{block.hours}</span>
              {tasks.length > 0 && <span style={{ fontSize: 10, fontWeight: 700, color: blockDone === tasks.length && tasks.length > 0 ? '#1565C0' : 'var(--text3)', marginLeft: 'auto' }}>{blockDone}/{tasks.length}</span>}
            </div>
            {tasks.length === 0 && <p style={{ fontSize: 11, color: 'var(--text3)', margin: '4px 0 0' }}>No tasks scheduled</p>}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {tasks.map(task => {
                const pri = PRIORITIES.find(p => p.key === task.priority) || PRIORITIES[1];
                return (
                  <div key={task.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', background: task.done ? 'var(--bg3)' : 'var(--bg)', borderRadius: 8, border: '1px solid var(--border)', opacity: task.done ? 0.7 : 1 }}>
                    <button onClick={() => toggleTask(task.id)}
                      style={{ width: 20, height: 20, borderRadius: 6, border: task.done ? `2px solid #1565C0` : `2px solid ${pri.color}`, background: task.done ? '#1565C0' : 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, padding: 0 }}>
                      {task.done && <Check size={12} style={{ color: '#fff' }} />}
                    </button>
                    <span style={{ flex: 1, fontSize: 13, fontWeight: 600, color: task.done ? 'var(--text3)' : 'var(--text)', textDecoration: task.done ? 'line-through' : 'none' }}>{task.text}</span>
                    <span style={pillStyle(pri.color)}><pri.Icon size={12} aria-hidden="true" fill={pri.Icon === Circle ? pri.color : 'none'} style={{ color: pri.color, verticalAlign: '-2px', flexShrink: 0 }} /></span>
                    <span style={{ fontSize: 10, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 2 }}><Clock size={9} /> {task.estimate}m</span>
                    <button onClick={() => deleteTask(task.id)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                      onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                      onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                      <Trash2 size={11} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* Reflection */}
      <div style={cardBase}>
        <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', marginBottom: 6, textTransform: 'uppercase' }}>End of Day Reflection</div>
        {editReflection ? (
          <div>
            <textarea value={reflection} onChange={e => setReflection(e.target.value)} rows={3} placeholder="How did your day go? What would you do differently?"
              style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', resize: 'none', boxSizing: 'border-box', lineHeight: 1.6 }} />
            <button onClick={saveReflection}
              style={{ marginTop: 4, padding: '6px 14px', borderRadius: 6, border: 'none', background: 'var(--brand)', color: '#fff', cursor: 'pointer', fontSize: 11, fontWeight: 700, fontFamily: 'inherit' }}>
              Save
            </button>
          </div>
        ) : (
          <div onClick={() => { setReflection(dayData.reflection || ''); setEditReflection(true); }}
            style={{ cursor: 'pointer', fontSize: 12, color: dayData.reflection ? 'var(--text2)' : 'var(--text3)', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
            {dayData.reflection || 'Click to add your reflection...'}
          </div>
        )}
      </div>
    </div>
  );
}
