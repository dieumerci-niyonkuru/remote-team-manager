import { useState, useMemo } from 'react';
import {
  Target, Plus, Trash2, Check, Flame, TrendingUp, Calendar,
  ChevronDown, ChevronUp, Star, Award, Zap, BarChart3, Edit3,
  Briefcase, Heart, Library, Users,
} from 'lucide-react';

const LS_KEY = 'rtm-goals-habits';
const SEED = { goals: [
  { id: 1, title: 'Ship v2.0 of the platform', type: 'career', progress: 65, target: 100, deadline: new Date(Date.now()+30*86400000).toISOString().slice(0,10), created: Date.now()-14*86400000 },
  { id: 2, title: 'Learn TypeScript', type: 'skill', progress: 40, target: 100, deadline: new Date(Date.now()+60*86400000).toISOString().slice(0,10), created: Date.now()-30*86400000 },
  { id: 3, title: 'Mentor 2 junior developers', type: 'team', progress: 50, target: 100, deadline: new Date(Date.now()+45*86400000).toISOString().slice(0,10), created: Date.now()-20*86400000 },
], habits: [
  { id: 1, title: 'Morning code review', frequency: 'weekday', streak: 5, completions: {}, created: Date.now()-10*86400000 },
  { id: 2, title: 'Write documentation', frequency: 'daily', streak: 3, completions: {}, created: Date.now()-7*86400000 },
  { id: 3, title: 'Team standup', frequency: 'weekday', streak: 8, completions: {}, created: Date.now()-14*86400000 },
]};
const load = () => { try { const d = JSON.parse(localStorage.getItem(LS_KEY)); return d && (d.goals?.length || d.habits?.length) ? d : SEED; } catch { return SEED; } };
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const GOAL_TYPES = [
  { key: 'career', label: 'Career', color: '#2196F3', Icon: Briefcase },
  { key: 'skill', label: 'Skill', color: '#1565C0', Icon: Target },
  { key: 'health', label: 'Health', color: '#C62828', Icon: Heart },
  { key: 'learning', label: 'Learning', color: '#0D47A1', Icon: Library },
  { key: 'team', label: 'Team', color: '#2196F3', Icon: Users },
  { key: 'personal', label: 'Personal', color: '#1976D2', Icon: Star },
];

const FREQUENCIES = [
  { key: 'daily', label: 'Daily' },
  { key: 'weekday', label: 'Weekdays' },
  { key: 'weekly', label: 'Weekly' },
];

const today = () => new Date().toISOString().slice(0, 10);

export default function Goals() {
  const [data, setData] = useState(load);
  const [tab, setTab] = useState('goals');
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState('');
  const [type, setType] = useState('career');
  const [target, setTargetVal] = useState('');
  const [unit, setUnit] = useState('');
  const [deadline, setDeadline] = useState('');
  const [frequency, setFrequency] = useState('daily');
  const [expandedId, setExpandedId] = useState(null);

  const persist = (next) => { setData(next); save(next); };

  const addGoal = () => {
    if (!title.trim()) return;
    const goal = {
      id: Date.now(), title: title.trim(), type, target: parseFloat(target) || 0,
      unit: unit.trim(), current: 0, deadline, milestones: [], created: Date.now(),
    };
    persist({ ...data, goals: [...data.goals, goal] });
    setTitle(''); setTargetVal(''); setUnit(''); setDeadline(''); setShowNew(false);
  };

  const addHabit = () => {
    if (!title.trim()) return;
    const habit = {
      id: Date.now(), title: title.trim(), type, frequency,
      completions: {}, streak: 0, bestStreak: 0, created: Date.now(),
    };
    persist({ ...data, habits: [...data.habits, habit] });
    setTitle(''); setShowNew(false);
  };

  const updateGoalProgress = (id, value) => {
    persist({ ...data, goals: data.goals.map(g => g.id === id ? { ...g, current: Math.max(0, value) } : g) });
  };

  const deleteGoal = (id) => persist({ ...data, goals: data.goals.filter(g => g.id !== id) });
  const deleteHabit = (id) => persist({ ...data, habits: data.habits.filter(h => h.id !== id) });

  const toggleHabitDay = (id, date) => {
    persist({ ...data, habits: data.habits.map(h => {
      if (h.id !== id) return h;
      const c = { ...h.completions };
      if (c[date]) delete c[date]; else c[date] = true;
      let streak = 0;
      const d = new Date();
      while (true) {
        const dk = d.toISOString().slice(0, 10);
        if (c[dk]) { streak++; d.setDate(d.getDate() - 1); }
        else break;
      }
      return { ...h, completions: c, streak, bestStreak: Math.max(h.bestStreak || 0, streak) };
    }) });
  };

  const getLast7 = () => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      days.push(d.toISOString().slice(0, 10));
    }
    return days;
  };

  const last7 = getLast7();

  const totalGoals = data.goals.length;
  const completedGoals = data.goals.filter(g => g.target > 0 && g.current >= g.target).length;
  const avgProgress = totalGoals > 0 ? Math.round(data.goals.reduce((s, g) => s + (g.target > 0 ? Math.min((g.current / g.target) * 100, 100) : 0), 0) / totalGoals) : 0;
  const totalHabits = data.habits.length;
  const todayCompleted = data.habits.filter(h => h.completions[today()]).length;
  const longestStreak = data.habits.reduce((m, h) => Math.max(m, h.bestStreak || 0), 0);

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Target size={22} style={{ color: 'var(--brand)' }} /> Personal Goals
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {totalGoals} goals &middot; {totalHabits} habits &middot; Track progress and build consistency
          </p>
        </div>
        <button onClick={() => setShowNew(!showNew)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showNew ? 'var(--bg3)' : 'var(--brand)', color: showNew ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showNew ? 'Cancel' : <><Plus size={14} /> Add {tab === 'goals' ? 'Goal' : 'Habit'}</>}
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
        {[
          { label: 'Goals Progress', value: `${avgProgress}%`, icon: <TrendingUp size={14} />, color: '#2196F3' },
          { label: 'Completed', value: `${completedGoals}/${totalGoals}`, icon: <Check size={14} />, color: '#1565C0' },
          { label: 'Today\'s Habits', value: `${todayCompleted}/${totalHabits}`, icon: <Zap size={14} />, color: '#1976D2' },
          { label: 'Best Streak', value: `${longestStreak}d`, icon: <Flame size={14} />, color: '#C62828' },
        ].map(s => (
          <div key={s.label} style={{ ...cardBase, display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px' }}>
            <div style={{ color: s.color }}>{s.icon}</div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>{s.value}</div>
              <div style={{ fontSize: 10, color: 'var(--text3)', fontWeight: 600 }}>{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4 }}>
        {[{ id: 'goals', label: `Goals (${totalGoals})` }, { id: 'habits', label: `Habits (${totalHabits})` }].map(t => (
          <button key={t.id} onClick={() => { setTab(t.id); setShowNew(false); }}
            style={{ padding: '6px 14px', borderRadius: 8, border: tab === t.id ? '1px solid var(--brand)' : '1px solid var(--border)', background: tab === t.id ? 'rgba(25,118,210,0.08)' : 'transparent', color: tab === t.id ? 'var(--brand)' : 'var(--text3)', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
            {t.label}
          </button>
        ))}
      </div>

      {/* New Form */}
      {showNew && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>
            New {tab === 'goals' ? 'Goal' : 'Habit'}
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
            <input value={title} onChange={e => setTitle(e.target.value)} placeholder={tab === 'goals' ? 'Goal title...' : 'Habit name...'}
              style={{ gridColumn: '1 / -1', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 14, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <select value={type} onChange={e => setType(e.target.value)}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
              {GOAL_TYPES.map(t => <option key={t.key} value={t.key}>{t.label}</option>)}
            </select>
            {tab === 'goals' ? (
              <>
                <div style={{ display: 'flex', gap: 4 }}>
                  <input value={target} onChange={e => setTargetVal(e.target.value)} placeholder="Target" type="number"
                    style={{ flex: 1, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
                  <input value={unit} onChange={e => setUnit(e.target.value)} placeholder="Unit"
                    style={{ width: 60, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
                </div>
                <input value={deadline} onChange={e => setDeadline(e.target.value)} type="date"
                  style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
              </>
            ) : (
              <select value={frequency} onChange={e => setFrequency(e.target.value)}
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
                {FREQUENCIES.map(f => <option key={f.key} value={f.key}>{f.label}</option>)}
              </select>
            )}
          </div>
          <button onClick={tab === 'goals' ? addGoal : addHabit} disabled={!title.trim()}
            style={{ width: '100%', padding: '10px', borderRadius: 10, border: 'none', background: title.trim() ? 'var(--brand)' : 'var(--bg3)', color: title.trim() ? '#fff' : 'var(--text3)', cursor: title.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Create {tab === 'goals' ? 'Goal' : 'Habit'}
          </button>
        </div>
      )}

      {/* Goals List */}
      {tab === 'goals' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {data.goals.length === 0 && (
            <div style={{ ...cardBase, textAlign: 'center', padding: 40 }}>
              <Target size={32} style={{ color: 'var(--text3)', margin: '0 auto 8px' }} />
              <p style={{ color: 'var(--text3)', fontSize: 13, margin: 0 }}>No goals yet — set your first one</p>
            </div>
          )}
          {data.goals.map(goal => {
            const gt = GOAL_TYPES.find(t => t.key === goal.type) || GOAL_TYPES[0];
            const pct = goal.target > 0 ? Math.min(Math.round((goal.current / goal.target) * 100), 100) : 0;
            const done = pct >= 100;
            const isExpanded = expandedId === goal.id;
            return (
              <div key={goal.id} style={{ ...cardBase, borderLeft: `3px solid ${gt.color}`, opacity: done ? 0.8 : 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
                  onClick={() => setExpandedId(isExpanded ? null : goal.id)}>
                  <gt.Icon size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', textDecoration: done ? 'line-through' : 'none' }}>{goal.title}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                      <span style={pillStyle(gt.color)}>{gt.label}</span>
                      {goal.deadline && <span style={{ fontSize: 9, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 2 }}><Calendar size={8} /> {goal.deadline}</span>}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 16, fontWeight: 800, color: done ? '#1565C0' : 'var(--brand)' }}>{pct}%</div>
                    <div style={{ fontSize: 9, color: 'var(--text3)' }}>{goal.current}{goal.unit ? ` ${goal.unit}` : ''} / {goal.target}{goal.unit ? ` ${goal.unit}` : ''}</div>
                  </div>
                  <button onClick={e => { e.stopPropagation(); deleteGoal(goal.id); }}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                    onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                    onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                    <Trash2 size={12} />
                  </button>
                </div>
                <div style={{ height: 4, background: 'var(--bg3)', borderRadius: 2, overflow: 'hidden', marginTop: 8 }}>
                  <div style={{ height: '100%', width: `${pct}%`, background: done ? '#1565C0' : gt.color, borderRadius: 2, transition: 'width 0.3s' }} />
                </div>
                {isExpanded && (
                  <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 11, color: 'var(--text3)' }}>Update progress:</span>
                    <input type="range" min={0} max={goal.target || 100} value={goal.current}
                      onChange={e => updateGoalProgress(goal.id, Number(e.target.value))}
                      style={{ flex: 1 }} />
                    <input type="number" value={goal.current}
                      onChange={e => updateGoalProgress(goal.id, Number(e.target.value))}
                      style={{ width: 60, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 6, padding: '4px 6px', color: 'var(--text)', fontSize: 12, textAlign: 'center', outline: 'none', fontFamily: 'inherit' }} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Habits List */}
      {tab === 'habits' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {data.habits.length === 0 && (
            <div style={{ ...cardBase, textAlign: 'center', padding: 40 }}>
              <Flame size={32} style={{ color: 'var(--text3)', margin: '0 auto 8px' }} />
              <p style={{ color: 'var(--text3)', fontSize: 13, margin: 0 }}>No habits yet — start building consistency</p>
            </div>
          )}
          {data.habits.map(habit => {
            const gt = GOAL_TYPES.find(t => t.key === habit.type) || GOAL_TYPES[0];
            const todayDone = habit.completions[today()];
            const weekCount = last7.filter(d => habit.completions[d]).length;
            return (
              <div key={habit.id} style={{ ...cardBase, borderLeft: `3px solid ${todayDone ? '#1565C0' : gt.color}` }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <button onClick={() => toggleHabitDay(habit.id, today())}
                    style={{ width: 28, height: 28, borderRadius: 8, border: todayDone ? '2px solid #1565C0' : `2px solid ${gt.color}`, background: todayDone ? '#1565C0' : 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, padding: 0 }}>
                    {todayDone && <Check size={14} style={{ color: '#fff' }} />}
                  </button>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{habit.title}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                      <span style={pillStyle(gt.color)}><gt.Icon size={12} aria-hidden="true" style={{ verticalAlign: '-2px', flexShrink: 0 }} /> {gt.label}</span>
                      <span style={{ fontSize: 9, color: 'var(--text3)' }}>{habit.frequency}</span>
                      {habit.streak > 0 && (
                        <span style={{ fontSize: 9, fontWeight: 700, color: '#C62828', display: 'flex', alignItems: 'center', gap: 2 }}>
                          <Flame size={9} /> {habit.streak}d streak
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Week view */}
                  <div style={{ display: 'flex', gap: 3 }}>
                    {last7.map(d => {
                      const done = habit.completions[d];
                      const isToday = d === today();
                      return (
                        <button key={d} onClick={() => toggleHabitDay(habit.id, d)}
                          style={{ width: 22, height: 22, borderRadius: 4, border: isToday ? `2px solid var(--brand)` : '1px solid var(--border)', background: done ? '#1565C0' : 'var(--bg3)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}>
                          {done && <Check size={10} style={{ color: '#fff' }} />}
                        </button>
                      );
                    })}
                  </div>
                  <span style={{ fontSize: 10, fontWeight: 700, color: weekCount === 7 ? '#1565C0' : 'var(--text3)', minWidth: 24, textAlign: 'right' }}>{weekCount}/7</span>
                  <button onClick={() => deleteHabit(habit.id)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                    onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                    onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                    <Trash2 size={12} />
                  </button>
                </div>
                {habit.bestStreak > 0 && (
                  <div style={{ fontSize: 9, color: 'var(--text3)', marginTop: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                    <Award size={9} /> Best streak: {habit.bestStreak}d
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
