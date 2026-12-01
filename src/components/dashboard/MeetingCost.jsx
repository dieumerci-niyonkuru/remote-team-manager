import { useState, useMemo } from 'react';
import { DollarSign, Users, Clock, TrendingDown, Calculator, Minus, Plus } from 'lucide-react';

const LS_KEY = 'rtm-meeting-cost';
const getSettings = () => { try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}'); } catch { return {}; } };
const saveSettings = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

export default function MeetingCost() {
  const saved = getSettings();
  const [attendees, setAttendees] = useState(saved.attendees || 4);
  const [duration, setDuration] = useState(saved.duration || 30);
  const [avgRate, setAvgRate] = useState(saved.avgRate || 50);
  const [meetingsPerWeek, setMeetingsPerWeek] = useState(saved.meetingsPerWeek || 5);

  const cost = useMemo(() => {
    const perMeeting = (duration / 60) * attendees * avgRate;
    const weekly = perMeeting * meetingsPerWeek;
    const monthly = weekly * 4.33;
    const yearly = monthly * 12;
    const hoursPerWeek = (duration / 60) * meetingsPerWeek * attendees;
    return { perMeeting: Math.round(perMeeting), weekly: Math.round(weekly), monthly: Math.round(monthly), yearly: Math.round(yearly), hoursPerWeek: hoursPerWeek.toFixed(1) };
  }, [attendees, duration, avgRate, meetingsPerWeek]);

  const handleChange = (key, val) => {
    const setters = { attendees: setAttendees, duration: setDuration, avgRate: setAvgRate, meetingsPerWeek: setMeetingsPerWeek };
    setters[key](val);
    const current = { attendees, duration, avgRate, meetingsPerWeek, [key]: val };
    saveSettings(current);
  };

  const Counter = ({ label, value, min, max, step, onChange, suffix, color }) => (
    <div style={{ flex: 1, textAlign: 'center' }}>
      <p style={{ fontSize: 9, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6, marginTop: 0 }}>{label}</p>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
        <button onClick={() => onChange(Math.max(min, value - step))}
          style={{ width: 24, height: 24, borderRadius: 6, border: '1px solid var(--border)', background: 'var(--bg3)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text3)' }}>
          <Minus size={10} />
        </button>
        <span style={{ fontSize: 18, fontWeight: 800, color: color || 'var(--text)', minWidth: 36 }}>{value}{suffix || ''}</span>
        <button onClick={() => onChange(Math.min(max, value + step))}
          style={{ width: 24, height: 24, borderRadius: 6, border: '1px solid var(--border)', background: 'var(--bg3)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text3)' }}>
          <Plus size={10} />
        </button>
      </div>
    </div>
  );

  return (
    <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
        <Calculator size={16} style={{ color: '#10b981' }} />
        <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Meeting Cost Calculator</span>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16, padding: '12px 8px', background: 'var(--bg3)', borderRadius: 10 }}>
        <Counter label="People" value={attendees} min={1} max={50} step={1} onChange={v => handleChange('attendees', v)} color="var(--brand)" />
        <Counter label="Minutes" value={duration} min={5} max={180} step={5} onChange={v => handleChange('duration', v)} suffix="m" color="#f59e0b" />
        <Counter label="$/hr" value={avgRate} min={10} max={500} step={5} onChange={v => handleChange('avgRate', v)} suffix="" color="#10b981" />
        <Counter label="Mtgs/wk" value={meetingsPerWeek} min={1} max={40} step={1} onChange={v => handleChange('meetingsPerWeek', v)} color="#8b5cf6" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8, marginBottom: 12 }}>
        {[
          { label: 'Per Meeting', value: `$${cost.perMeeting.toLocaleString()}`, color: '#1976D2' },
          { label: 'Per Week', value: `$${cost.weekly.toLocaleString()}`, color: '#f59e0b' },
          { label: 'Per Month', value: `$${cost.monthly.toLocaleString()}`, color: '#ef4444' },
          { label: 'Per Year', value: `$${cost.yearly.toLocaleString()}`, color: '#8b5cf6' },
        ].map((s, i) => (
          <div key={i} style={{ padding: '10px 8px', background: 'var(--bg3)', borderRadius: 8, textAlign: 'center' }}>
            <div style={{ fontSize: 9, color: 'var(--text3)', fontWeight: 600, marginBottom: 2 }}>{s.label}</div>
            <div style={{ fontSize: 16, fontWeight: 800, color: s.color }}>{s.value}</div>
          </div>
        ))}
      </div>

      <div style={{ padding: '8px 10px', background: 'rgba(239,68,68,0.06)', borderRadius: 8, border: '1px solid rgba(239,68,68,0.15)' }}>
        <p style={{ fontSize: 11, color: 'var(--text2)', margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
          <TrendingDown size={11} style={{ color: '#ef4444' }} />
          <strong style={{ color: '#ef4444' }}>{cost.hoursPerWeek}h</strong> of team time spent in meetings per week
        </p>
      </div>
    </div>
  );
}
