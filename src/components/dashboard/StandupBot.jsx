import { useState, useMemo } from 'react';
import { MessageCircle, Send, ChevronDown, ChevronUp, Clock, AlertTriangle, CheckCircle2, Zap, Users } from 'lucide-react';

const LS_KEY = 'rtm-standups';
const getStandups = () => { try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]'); } catch { return []; } };
const saveStandups = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d.slice(-60))); } catch {} };

export default function StandupBot({ userName, teamMembers = [] }) {
  const [standups, setStandups] = useState(getStandups);
  const [yesterday, setYesterday] = useState('');
  const [today, setToday] = useState('');
  const [blockers, setBlockers] = useState('');
  const [expanded, setExpanded] = useState(true);
  const [showTeam, setShowTeam] = useState(false);

  const todayStr = new Date().toISOString().split('T')[0];
  const myEntry = standups.find(s => s.date === todayStr && s.user === (userName || 'You'));

  const todayEntries = useMemo(() => standups.filter(s => s.date === todayStr), [standups, todayStr]);
  const stats = useMemo(() => {
    const last7 = standups.filter(s => {
      const d = new Date(s.date);
      return (Date.now() - d.getTime()) / 86400000 <= 7;
    });
    const withBlockers = last7.filter(s => s.blockers?.trim()).length;
    return { streak: (() => {
      let count = 0;
      const d = new Date();
      for (let i = 0; i < 30; i++) {
        const ds = d.toISOString().split('T')[0];
        if (standups.find(s => s.date === ds && s.user === (userName || 'You'))) count++;
        else break;
        d.setDate(d.getDate() - 1);
      }
      return count;
    })(), total: standups.filter(s => s.user === (userName || 'You')).length, blockers: withBlockers };
  }, [standups, userName]);

  const handleSubmit = () => {
    if (!yesterday.trim() && !today.trim()) return;
    const entry = {
      date: todayStr,
      user: userName || 'You',
      yesterday: yesterday.trim(),
      today: today.trim(),
      blockers: blockers.trim(),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    const updated = [...standups.filter(s => !(s.date === todayStr && s.user === entry.user)), entry];
    setStandups(updated);
    saveStandups(updated);
    setYesterday('');
    setToday('');
    setBlockers('');
  };

  const inputStyle = {
    width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8,
    padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit',
    resize: 'vertical', minHeight: 32, boxSizing: 'border-box',
  };

  return (
    <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: expanded ? 14 : 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <MessageCircle size={16} style={{ color: '#8b5cf6' }} />
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Daily Standup</span>
          {myEntry && <CheckCircle2 size={12} style={{ color: '#10b981' }} />}
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button onClick={() => setShowTeam(!showTeam)}
            style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: 10, fontWeight: 600, color: 'var(--brand)' }}>
            {showTeam ? 'My Standup' : `Team (${todayEntries.length})`}
          </button>
          <button onClick={() => setExpanded(!expanded)}
            style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 2 }}>
            {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>
      </div>

      {expanded && !showTeam && (
        <>
          {myEntry ? (
            <div style={{ padding: '8px 0' }}>
              <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', marginBottom: 10 }}>
                Today's standup <span style={{ fontSize: 10, fontWeight: 500, color: 'var(--text3)' }}>submitted at {myEntry.time}</span>
              </p>
              {[
                { label: 'Yesterday', text: myEntry.yesterday, color: '#10b981', icon: <CheckCircle2 size={10} /> },
                { label: 'Today', text: myEntry.today, color: '#1976D2', icon: <Zap size={10} /> },
                { label: 'Blockers', text: myEntry.blockers, color: '#ef4444', icon: <AlertTriangle size={10} /> },
              ].filter(r => r.text).map((r, i) => (
                <div key={i} style={{ marginBottom: 8, padding: '8px 10px', background: 'var(--bg3)', borderRadius: 8, borderLeft: `3px solid ${r.color}` }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 3 }}>
                    <span style={{ color: r.color }}>{r.icon}</span>
                    <span style={{ fontSize: 10, fontWeight: 700, color: r.color, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{r.label}</span>
                  </div>
                  <p style={{ fontSize: 12, color: 'var(--text2)', margin: 0, lineHeight: 1.5 }}>{r.text}</p>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, fontWeight: 700, color: '#10b981', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>
                  <CheckCircle2 size={10} /> What I did yesterday
                </label>
                <textarea value={yesterday} onChange={e => setYesterday(e.target.value)} placeholder="Completed feature X, fixed bug Y..." style={inputStyle} rows={2} />
              </div>
              <div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, fontWeight: 700, color: '#1976D2', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>
                  <Zap size={10} /> What I'm doing today
                </label>
                <textarea value={today} onChange={e => setToday(e.target.value)} placeholder="Working on feature Z, reviewing PRs..." style={inputStyle} rows={2} />
              </div>
              <div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, fontWeight: 700, color: '#ef4444', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>
                  <AlertTriangle size={10} /> Blockers
                </label>
                <textarea value={blockers} onChange={e => setBlockers(e.target.value)} placeholder="Any blockers? (optional)" style={inputStyle} rows={1} />
              </div>
              <button onClick={handleSubmit} disabled={!yesterday.trim() && !today.trim()}
                style={{
                  padding: '8px 14px', borderRadius: 8, border: 'none', cursor: (yesterday.trim() || today.trim()) ? 'pointer' : 'default',
                  background: (yesterday.trim() || today.trim()) ? '#8b5cf6' : 'var(--bg3)',
                  color: (yesterday.trim() || today.trim()) ? '#fff' : 'var(--text3)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 12, fontWeight: 700, fontFamily: 'inherit',
                }}>
                <Send size={12} /> Submit Standup
              </button>
            </div>
          )}

          <div style={{ display: 'flex', gap: 6, marginTop: 12 }}>
            {[
              { label: 'Streak', value: `${stats.streak}d`, color: '#f59e0b' },
              { label: 'Submitted', value: stats.total, color: '#10b981' },
              { label: 'w/ Blockers', value: stats.blockers, color: '#ef4444' },
            ].map((s, i) => (
              <div key={i} style={{ flex: 1, padding: '7px 6px', background: 'var(--bg3)', borderRadius: 8, textAlign: 'center' }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: s.color }}>{s.value}</div>
                <div style={{ fontSize: 9, color: 'var(--text3)' }}>{s.label}</div>
              </div>
            ))}
          </div>
        </>
      )}

      {expanded && showTeam && (
        <div style={{ maxHeight: 300, overflowY: 'auto' }}>
          {todayEntries.length === 0 ? (
            <p style={{ fontSize: 12, color: 'var(--text3)', textAlign: 'center', padding: 16 }}>No standups submitted today yet</p>
          ) : (
            todayEntries.map((entry, i) => (
              <div key={i} style={{ marginBottom: 10, padding: '10px 12px', background: 'var(--bg3)', borderRadius: 10, border: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ width: 24, height: 24, borderRadius: 7, background: 'linear-gradient(135deg, #8b5cf6, #6d28d9)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 10, fontWeight: 800 }}>
                      {(entry.user || 'U').charAt(0).toUpperCase()}
                    </div>
                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>{entry.user}</span>
                  </div>
                  <span style={{ fontSize: 10, color: 'var(--text3)' }}>{entry.time}</span>
                </div>
                {entry.yesterday && (
                  <p style={{ fontSize: 11, color: 'var(--text2)', margin: '0 0 4px', lineHeight: 1.5 }}>
                    <span style={{ color: '#10b981', fontWeight: 700 }}>Done:</span> {entry.yesterday}
                  </p>
                )}
                {entry.today && (
                  <p style={{ fontSize: 11, color: 'var(--text2)', margin: '0 0 4px', lineHeight: 1.5 }}>
                    <span style={{ color: '#1976D2', fontWeight: 700 }}>Doing:</span> {entry.today}
                  </p>
                )}
                {entry.blockers && (
                  <p style={{ fontSize: 11, color: '#ef4444', margin: 0, lineHeight: 1.5 }}>
                    <span style={{ fontWeight: 700 }}>Blocked:</span> {entry.blockers}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
