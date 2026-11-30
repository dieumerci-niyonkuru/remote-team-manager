import { useState, useMemo } from 'react';
import { Sunset, Clock, Coffee, Moon, Sun, TrendingUp, AlertTriangle, CheckCircle2 } from 'lucide-react';

const LS_KEY = 'rtm-worklife';
const getLog = () => { try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]'); } catch { return []; } };
const saveLog = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d.slice(-30))); } catch {} };

const IDEAL_HOURS = 8;
const MAX_HEALTHY = 9;

export default function WorkLifeBalance() {
  const [log, setLog] = useState(getLog);
  const [clockedIn, setClockedIn] = useState(() => {
    const today = new Date().toISOString().split('T')[0];
    const entry = log.find(l => l.date === today);
    return entry?.clockIn && !entry?.clockOut;
  });

  const today = new Date().toISOString().split('T')[0];
  const todayEntry = log.find(l => l.date === today);

  const handleClockIn = () => {
    const now = new Date();
    const updated = log.filter(l => l.date !== today);
    updated.push({
      date: today,
      clockIn: now.toISOString(),
      clockOut: null,
      breaks: todayEntry?.breaks || 0,
    });
    setLog(updated);
    saveLog(updated);
    setClockedIn(true);
  };

  const handleClockOut = () => {
    if (!todayEntry?.clockIn) return;
    const now = new Date();
    const updated = log.map(l => l.date === today ? { ...l, clockOut: now.toISOString() } : l);
    setLog(updated);
    saveLog(updated);
    setClockedIn(false);
  };

  const handleBreak = () => {
    if (!todayEntry) return;
    const updated = log.map(l => l.date === today ? { ...l, breaks: (l.breaks || 0) + 1 } : l);
    setLog(updated);
    saveLog(updated);
  };

  const stats = useMemo(() => {
    const last7 = log.filter(l => {
      const d = new Date(l.date);
      return (Date.now() - d.getTime()) / 86400000 <= 7 && l.clockIn && l.clockOut;
    });

    const hours = last7.map(l => {
      const start = new Date(l.clockIn);
      const end = new Date(l.clockOut);
      return (end - start) / (1000 * 60 * 60);
    });

    const avgHours = hours.length > 0 ? (hours.reduce((a, b) => a + b, 0) / hours.length) : 0;
    const totalBreaks = last7.reduce((s, l) => s + (l.breaks || 0), 0);
    const overtimeDays = hours.filter(h => h > MAX_HEALTHY).length;

    let balanceScore = 100;
    if (avgHours > MAX_HEALTHY) balanceScore -= (avgHours - MAX_HEALTHY) * 10;
    if (avgHours < 6 && hours.length > 0) balanceScore -= (6 - avgHours) * 8;
    if (totalBreaks < last7.length) balanceScore -= 10;
    if (overtimeDays > 2) balanceScore -= overtimeDays * 5;
    balanceScore = Math.max(0, Math.min(100, Math.round(balanceScore)));

    let todayHours = 0;
    if (todayEntry?.clockIn) {
      const start = new Date(todayEntry.clockIn);
      const end = todayEntry.clockOut ? new Date(todayEntry.clockOut) : new Date();
      todayHours = (end - start) / (1000 * 60 * 60);
    }

    return { avgHours: avgHours.toFixed(1), totalBreaks, overtimeDays, balanceScore, todayHours: todayHours.toFixed(1), daysTracked: last7.length };
  }, [log, todayEntry]);

  const scoreColor = stats.balanceScore >= 70 ? '#10b981' : stats.balanceScore >= 40 ? '#f59e0b' : '#ef4444';
  const hoursColor = parseFloat(stats.todayHours) > MAX_HEALTHY ? '#ef4444' : parseFloat(stats.todayHours) > 7 ? '#f59e0b' : '#10b981';

  const tips = useMemo(() => {
    const t = [];
    if (parseFloat(stats.avgHours) > MAX_HEALTHY) t.push('You\'re averaging over 9 hours — consider setting boundaries');
    if (stats.totalBreaks < stats.daysTracked) t.push('Take more breaks to stay sharp');
    if (stats.overtimeDays > 2) t.push(`${stats.overtimeDays} overtime days this week — pace yourself`);
    if (stats.balanceScore >= 80) t.push('Great balance! Keep maintaining healthy hours');
    if (t.length === 0) t.push('Track your hours to get personalized insights');
    return t;
  }, [stats]);

  return (
    <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
        <Sunset size={16} style={{ color: '#f59e0b' }} />
        <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Work-Life Balance</span>
      </div>

      {/* Clock in/out */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', background: 'var(--bg3)', borderRadius: 10, marginBottom: 14, border: '1px solid var(--border)' }}>
        <div style={{ width: 40, height: 40, borderRadius: 10, background: clockedIn ? 'rgba(16,185,129,0.1)' : 'rgba(100,116,139,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          {clockedIn ? <Sun size={18} style={{ color: '#10b981' }} /> : <Moon size={18} style={{ color: '#64748b' }} />}
        </div>
        <div style={{ flex: 1 }}>
          <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', margin: 0 }}>
            {clockedIn ? 'Working' : todayEntry?.clockOut ? 'Day completed' : 'Not clocked in'}
          </p>
          <p style={{ fontSize: 11, color: 'var(--text3)', margin: '2px 0 0' }}>
            {clockedIn ? `${stats.todayHours}h today` : todayEntry?.clockOut ? `${stats.todayHours}h logged` : 'Start tracking your day'}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {clockedIn && (
            <button onClick={handleBreak}
              style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, fontWeight: 600, color: 'var(--text3)', fontFamily: 'inherit' }}>
              <Coffee size={11} /> Break
            </button>
          )}
          <button onClick={clockedIn ? handleClockOut : handleClockIn}
            style={{
              padding: '6px 14px', borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: 11, fontWeight: 700, fontFamily: 'inherit',
              background: clockedIn ? '#ef4444' : '#10b981', color: '#fff',
            }}>
            {clockedIn ? 'Clock Out' : 'Clock In'}
          </button>
        </div>
      </div>

      {/* Stats grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginBottom: 12 }}>
        {[
          { label: 'Balance', value: stats.balanceScore, suffix: '', color: scoreColor, icon: <CheckCircle2 size={10} /> },
          { label: 'Avg hours', value: stats.avgHours, suffix: 'h', color: 'var(--brand)', icon: <Clock size={10} /> },
          { label: 'Breaks', value: stats.totalBreaks, suffix: '', color: '#10b981', icon: <Coffee size={10} /> },
        ].map((s, i) => (
          <div key={i} style={{ padding: '8px 6px', background: 'var(--bg3)', borderRadius: 8, textAlign: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, marginBottom: 2 }}>
              <span style={{ color: s.color }}>{s.icon}</span>
              <span style={{ fontSize: 9, color: 'var(--text3)', fontWeight: 600 }}>{s.label}</span>
            </div>
            <div style={{ fontSize: 16, fontWeight: 800, color: s.color }}>{s.value}{s.suffix}</div>
          </div>
        ))}
      </div>

      {/* Weekly bar chart */}
      <div style={{ marginBottom: 12 }}>
        <p style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8, marginTop: 0 }}>This week</p>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 48 }}>
          {(() => {
            const days = [];
            for (let i = 6; i >= 0; i--) {
              const d = new Date();
              d.setDate(d.getDate() - i);
              const ds = d.toISOString().split('T')[0];
              const entry = log.find(l => l.date === ds);
              let hours = 0;
              if (entry?.clockIn && entry?.clockOut) {
                hours = (new Date(entry.clockOut) - new Date(entry.clockIn)) / (1000 * 60 * 60);
              } else if (entry?.clockIn && ds === today) {
                hours = (Date.now() - new Date(entry.clockIn).getTime()) / (1000 * 60 * 60);
              }
              days.push({ day: d.toLocaleDateString('en', { weekday: 'short' }).charAt(0), hours, isToday: ds === today });
            }
            return days.map((d, i) => (
              <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
                <div style={{
                  width: '100%', borderRadius: 4, transition: '0.3s',
                  height: Math.max(4, (d.hours / 12) * 48),
                  background: d.hours > MAX_HEALTHY ? '#ef4444' : d.hours > 0 ? '#10b981' : 'var(--bg3)',
                  opacity: d.isToday ? 1 : 0.7,
                  border: d.isToday ? '1px solid var(--brand)' : 'none',
                }} title={`${d.hours.toFixed(1)}h`} />
                <span style={{ fontSize: 9, color: d.isToday ? 'var(--brand)' : 'var(--text3)', fontWeight: d.isToday ? 700 : 500 }}>{d.day}</span>
              </div>
            ));
          })()}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4, fontSize: 9, color: 'var(--text3)' }}>
          <span>Healthy: ≤{MAX_HEALTHY}h</span>
          <span style={{ color: '#ef4444' }}>Overtime: &gt;{MAX_HEALTHY}h</span>
        </div>
      </div>

      {/* Tips */}
      <div style={{ padding: '8px 10px', background: `${scoreColor}08`, borderRadius: 8, border: `1px solid ${scoreColor}20` }}>
        {tips.map((tip, i) => (
          <p key={i} style={{ fontSize: 11, color: 'var(--text2)', margin: i < tips.length - 1 ? '0 0 4px' : 0, display: 'flex', alignItems: 'center', gap: 6, lineHeight: 1.4 }}>
            <span style={{ color: scoreColor, fontSize: 8 }}>●</span> {tip}
          </p>
        ))}
      </div>
    </div>
  );
}
