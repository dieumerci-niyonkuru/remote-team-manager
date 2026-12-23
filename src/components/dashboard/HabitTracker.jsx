import { useState, useMemo } from 'react';
import { Flame, Plus, Trash2, Check, X, TrendingUp, Sun, Search, Footprints, Brain, Users, BookOpen, CheckCircle2, PartyPopper } from 'lucide-react';

const LS_KEY = 'rtm-habits';
const getHabits = () => { try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]'); } catch { return []; } };
const saveHabits = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

// Habits save an icon name; anything else (older habits saved an emoji)
// shows the plain check icon.
const HABIT_ICONS = { sun: Sun, search: Search, walk: Footprints, brain: Brain, users: Users, book: BookOpen, check: CheckCircle2 };
const habitIcon = (key) => HABIT_ICONS[key] || CheckCircle2;

const DEFAULT_HABITS = [
  { name: 'Morning standup', icon: 'sun', color: '#1976D2' },
  { name: 'Code review', icon: 'search', color: '#0D47A1' },
  { name: 'Exercise break', icon: 'walk', color: '#1565C0' },
  { name: 'Deep work block', icon: 'brain', color: '#1976D2' },
  { name: 'Team check-in', icon: 'users', color: '#2196F3' },
  { name: 'Learning time', icon: 'book', color: '#42A5F5' },
];

export default function HabitTracker() {
  const [habits, setHabits] = useState(getHabits);
  const [showAdd, setShowAdd] = useState(false);
  const [newHabit, setNewHabit] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState(null);

  const today = new Date().toISOString().split('T')[0];

  const getLast7Days = () => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      days.push(d.toISOString().split('T')[0]);
    }
    return days;
  };
  const last7 = getLast7Days();

  const addHabit = (name, icon, color) => {
    if (!name.trim()) return;
    const habit = { id: Date.now(), name: name.trim(), icon: icon || 'check', color: color || '#1976D2', completedDates: [] };
    const updated = [...habits, habit];
    setHabits(updated);
    saveHabits(updated);
    setNewHabit('');
    setShowAdd(false);
    setSelectedTemplate(null);
  };

  const toggleCompletion = (habitId, date) => {
    const updated = habits.map(h => {
      if (h.id !== habitId) return h;
      const done = h.completedDates || [];
      const next = done.includes(date) ? done.filter(d => d !== date) : [...done, date];
      return { ...h, completedDates: next };
    });
    setHabits(updated);
    saveHabits(updated);
  };

  const deleteHabit = (id) => {
    const updated = habits.filter(h => h.id !== id);
    setHabits(updated);
    saveHabits(updated);
  };

  const getStreak = (habit) => {
    let count = 0;
    const d = new Date();
    for (let i = 0; i < 30; i++) {
      const ds = d.toISOString().split('T')[0];
      if ((habit.completedDates || []).includes(ds)) count++;
      else break;
      d.setDate(d.getDate() - 1);
    }
    return count;
  };

  const totalCompletedToday = habits.filter(h => (h.completedDates || []).includes(today)).length;
  const completionRate = habits.length > 0 ? Math.round((totalCompletedToday / habits.length) * 100) : 0;

  return (
    <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Flame size={16} style={{ color: '#C62828' }} />
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Daily Habits</span>
          {habits.length > 0 && (
            <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 6, background: completionRate === 100 ? 'rgba(21,101,192,0.1)' : 'var(--bg3)', color: completionRate === 100 ? '#1565C0' : 'var(--text3)' }}>
              {totalCompletedToday}/{habits.length}
            </span>
          )}
        </div>
        <button onClick={() => setShowAdd(!showAdd)}
          style={{ background: showAdd ? 'var(--bg3)' : '#C62828', border: 'none', cursor: 'pointer', fontSize: 10, fontWeight: 700, color: showAdd ? 'var(--text3)' : '#fff', padding: '5px 12px', borderRadius: 6, fontFamily: 'inherit' }}>
          {showAdd ? 'Cancel' : '+ Add'}
        </button>
      </div>

      {showAdd && (
        <div style={{ padding: '12px', background: 'var(--bg3)', borderRadius: 10, marginBottom: 12, border: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
            {DEFAULT_HABITS.filter(dh => !habits.find(h => h.name === dh.name)).map((dh, i) => (
              <button key={i} onClick={() => addHabit(dh.name, dh.icon, dh.color)}
                style={{ padding: '4px 10px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg)', cursor: 'pointer', fontSize: 11, display: 'flex', alignItems: 'center', gap: 4, color: 'var(--text2)' }}>
                {(() => { const I = habitIcon(dh.icon); return <I size={12} aria-hidden="true" style={{ flexShrink: 0 }} />; })()} {dh.name}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <input value={newHabit} onChange={e => setNewHabit(e.target.value)} placeholder="Custom habit..."
              onKeyDown={e => { if (e.key === 'Enter') addHabit(newHabit); }}
              style={{ flex: 1, background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <button onClick={() => addHabit(newHabit)} disabled={!newHabit.trim()}
              style={{ padding: '7px 14px', borderRadius: 8, border: 'none', background: newHabit.trim() ? '#C62828' : 'var(--bg)', color: newHabit.trim() ? '#fff' : 'var(--text3)', cursor: newHabit.trim() ? 'pointer' : 'default', fontSize: 11, fontWeight: 700, fontFamily: 'inherit' }}>
              Add
            </button>
          </div>
        </div>
      )}

      {habits.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 20 }}>
          <Flame size={20} style={{ color: 'var(--text3)', margin: '0 auto 8px', display: 'block', opacity: 0.5 }} />
          <p style={{ fontSize: 12, color: 'var(--text3)', margin: 0 }}>Add habits to build streaks</p>
        </div>
      ) : (
        <>
          {/* Day headers */}
          <div style={{ display: 'flex', gap: 0, marginBottom: 6, paddingLeft: 100 }}>
            {last7.map((d, i) => {
              const day = new Date(d);
              const isToday = d === today;
              return (
                <div key={i} style={{ flex: 1, textAlign: 'center', fontSize: 9, fontWeight: isToday ? 800 : 500, color: isToday ? 'var(--brand)' : 'var(--text3)' }}>
                  {day.toLocaleDateString('en', { weekday: 'short' }).charAt(0)}
                </div>
              );
            })}
            <div style={{ width: 36 }} />
          </div>

          {/* Habits */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {habits.map(habit => {
              const streak = getStreak(habit);
              return (
                <div key={habit.id} style={{ display: 'flex', alignItems: 'center', gap: 0, padding: '4px 0' }}>
                  <div style={{ width: 100, display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, overflow: 'hidden' }}>
                    {(() => { const I = habitIcon(habit.icon); return <I size={15} aria-hidden="true" style={{ color: habit.color || '#1976D2', flexShrink: 0 }} />; })()}
                    <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{habit.name}</span>
                  </div>
                  {last7.map((d, i) => {
                    const done = (habit.completedDates || []).includes(d);
                    return (
                      <div key={i} style={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
                        <button onClick={() => toggleCompletion(habit.id, d)}
                          style={{
                            width: 22, height: 22, borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: '0.15s',
                            border: done ? 'none' : '1px solid var(--border)',
                            background: done ? (habit.color || '#1565C0') : 'var(--bg3)',
                            color: done ? '#fff' : 'var(--text3)',
                          }}>
                          {done ? <Check size={11} /> : ''}
                        </button>
                      </div>
                    );
                  })}
                  <div style={{ width: 36, textAlign: 'center' }}>
                    {streak > 0 ? (
                      <span style={{ fontSize: 10, fontWeight: 800, color: '#1976D2', display: 'inline-flex', alignItems: 'center', gap: 2 }} title={`${streak}-day streak`}>{streak}<Flame size={10} aria-hidden="true" /></span>
                    ) : (
                      <button onClick={() => deleteHabit(habit.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 2, display: 'flex' }}
                        onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                        onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                        <Trash2 size={10} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Today's progress */}
          <div style={{ marginTop: 12, height: 4, background: 'var(--bg3)', borderRadius: 2, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${completionRate}%`, background: completionRate === 100 ? '#1565C0' : '#1976D2', borderRadius: 2, transition: 'width 0.3s' }} />
          </div>
          <p style={{ fontSize: 10, color: 'var(--text3)', margin: '4px 0 0', textAlign: 'center' }}>
            {completionRate === 100 ? <><PartyPopper size={12} aria-hidden="true" style={{ verticalAlign: '-2px' }} /> All habits done today!</> : `${completionRate}% complete today`}
          </p>
        </>
      )}
    </div>
  );
}
