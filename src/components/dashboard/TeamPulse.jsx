import { useState, useMemo } from 'react';
import { Heart, Smile, Frown, Meh, TrendingUp, MessageSquare, Send, Clock,
  Flame,
  Annoyed,
} from 'lucide-react';

const LS_KEY = 'rtm-checkins';

const MOODS = [
  { Icon: Flame, label: 'On Fire', value: 5, color: '#C62828' },
  { Icon: Smile, label: 'Great', value: 4, color: '#1565C0' },
  { Icon: Meh, label: 'Okay', value: 3, color: '#1976D2' },
  { Icon: Frown, label: 'Stressed', value: 2, color: '#1976D2' },
  { Icon: Annoyed, label: 'Burnt Out', value: 1, color: '#C62828' },
];

const getHistory = () => { try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]'); } catch { return []; } };
const saveHistory = (data) => { try { localStorage.setItem(LS_KEY, JSON.stringify(data.slice(-30))); } catch {} };

export default function TeamPulse({ userName }) {
  const [history, setHistory] = useState(getHistory);
  const [selectedMood, setSelectedMood] = useState(null);
  const [note, setNote] = useState('');
  const [showHistory, setShowHistory] = useState(false);

  const today = new Date().toISOString().split('T')[0];
  const todayEntry = history.find(h => h.date === today);

  const stats = useMemo(() => {
    const last7 = history.filter(h => {
      const d = new Date(h.date);
      const now = new Date();
      return (now - d) / (1000 * 60 * 60 * 24) <= 7;
    });
    const avg = last7.length > 0 ? (last7.reduce((s, h) => s + h.value, 0) / last7.length).toFixed(1) : '—';
    const streak = (() => {
      let count = 0;
      const d = new Date();
      for (let i = 0; i < 30; i++) {
        const dateStr = d.toISOString().split('T')[0];
        if (history.find(h => h.date === dateStr)) count++;
        else break;
        d.setDate(d.getDate() - 1);
      }
      return count;
    })();
    return { avg, streak, total: history.length };
  }, [history]);

  const handleSubmit = () => {
    if (!selectedMood) return;
    const entry = {
      date: today,
      value: selectedMood.value,
      emoji: selectedMood.emoji,
      label: selectedMood.label,
      note: note.trim(),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    const updated = [...history.filter(h => h.date !== today), entry];
    setHistory(updated);
    saveHistory(updated);
    setSelectedMood(null);
    setNote('');
  };

  return (
    <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Heart size={16} style={{ color: '#2196F3' }} />
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Daily Pulse</span>
        </div>
        <button onClick={() => setShowHistory(!showHistory)}
          style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: 10, fontWeight: 600, color: 'var(--brand)' }}>
          {showHistory ? 'Check-in' : 'History'}
        </button>
      </div>

      {!showHistory ? (
        <>
          {todayEntry ? (
            <div style={{ textAlign: 'center', padding: '12px 0' }}>
              <div style={{ fontSize: 36, marginBottom: 6 }}><todayEntry.Icon size={12} aria-hidden="true" style={{ verticalAlign: '-2px', flexShrink: 0 }} /></div>
              <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', margin: '0 0 4px' }}>
                You're feeling <span style={{ color: MOODS.find(m => m.value === todayEntry.value)?.color }}>{todayEntry.label}</span>
              </p>
              {todayEntry.note && <p style={{ fontSize: 11, color: 'var(--text3)', margin: '4px 0 0', fontStyle: 'italic' }}>"{todayEntry.note}"</p>}
              <p style={{ fontSize: 10, color: 'var(--text3)', marginTop: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                <Clock size={10} /> Checked in at {todayEntry.time}
              </p>
            </div>
          ) : (
            <>
              <p style={{ fontSize: 12, color: 'var(--text3)', margin: '0 0 12px', textAlign: 'center' }}>
                How are you feeling today{userName ? `, ${userName}` : ''}?
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 12 }}>
                {MOODS.map((mood, i) => (
                  <button key={i} onClick={() => setSelectedMood(mood)}
                    style={{
                      width: 44, height: 44, borderRadius: 12, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, transition: '0.15s',
                      border: selectedMood?.value === mood.value ? `2px solid ${mood.color}` : '1px solid var(--border)',
                      background: selectedMood?.value === mood.value ? `${mood.color}10` : 'var(--bg3)',
                      transform: selectedMood?.value === mood.value ? 'scale(1.1)' : 'scale(1)',
                    }}>
                    <mood.Icon size={12} aria-hidden="true" style={{ verticalAlign: '-2px', flexShrink: 0 }} />
                  </button>
                ))}
              </div>
              {selectedMood && (
                <div style={{ fontSize: 12, textAlign: 'center', color: selectedMood.color, fontWeight: 600, marginBottom: 10 }}>
                  {selectedMood.label}
                </div>
              )}
              <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
                <input value={note} onChange={e => setNote(e.target.value)} placeholder="Quick note (optional)..."
                  onKeyDown={e => { if (e.key === 'Enter') handleSubmit(); }}
                  style={{ flex: 1, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
                <button onClick={handleSubmit} disabled={!selectedMood}
                  style={{ padding: '7px 12px', borderRadius: 8, border: 'none', background: selectedMood ? '#2196F3' : 'var(--bg3)', color: selectedMood ? '#fff' : 'var(--text3)', cursor: selectedMood ? 'pointer' : 'default', display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 600 }}>
                  <Send size={11} /> Check In
                </button>
              </div>
            </>
          )}

          {/* Stats */}
          <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
            {[
              { label: '7-day avg', value: stats.avg, color: 'var(--brand)' },
              { label: 'Streak', value: `${stats.streak}d`, color: '#1976D2' },
              { label: 'Total', value: stats.total, color: '#1565C0' },
            ].map((s, i) => (
              <div key={i} style={{ flex: 1, padding: '8px 6px', background: 'var(--bg3)', borderRadius: 8, textAlign: 'center' }}>
                <div style={{ fontSize: 14, fontWeight: 800, color: s.color }}>{s.value}</div>
                <div style={{ fontSize: 9, color: 'var(--text3)' }}>{s.label}</div>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div style={{ maxHeight: 240, overflowY: 'auto' }}>
          {history.length === 0 ? (
            <p style={{ fontSize: 12, color: 'var(--text3)', textAlign: 'center', padding: 20 }}>No check-ins yet</p>
          ) : (
            [...history].reverse().slice(0, 14).map((entry, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                <entry.Icon size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>{entry.label}</span>
                    <span style={{ fontSize: 10, color: 'var(--text3)' }}>{entry.date}</span>
                  </div>
                  {entry.note && <p style={{ fontSize: 11, color: 'var(--text3)', margin: '2px 0 0' }}>{entry.note}</p>}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
