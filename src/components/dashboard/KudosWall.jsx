import { useState, useMemo } from 'react';
import { Award, Send, Star, Heart, Zap, ThumbsUp, Trophy, Sparkles, Flame, Brain, Handshake, Rocket, Dumbbell, Medal } from 'lucide-react';

const LS_KEY = 'rtm-kudos';
const getKudos = () => { try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]'); } catch { return []; } };
const saveKudos = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d.slice(-100))); } catch {} };

const BADGES = [
  { Icon: Star, label: 'Star Player', color: '#1976D2' },
  { Icon: Flame, label: 'On Fire', color: '#C62828' },
  { Icon: Brain, label: 'Big Brain', color: '#0D47A1' },
  { Icon: Handshake, label: 'Team Spirit', color: '#1565C0' },
  { Icon: Rocket, label: 'Ship It', color: '#1976D2' },
  { Icon: Dumbbell, label: 'Power Move', color: '#1976D2' },
];
// Saved kudos keep the badge's label and colour; the icon is looked up by label.
const badgeOf = (k) => BADGES.find(b => b.label === k?.badge?.label) || BADGES[0];
const MEDAL_TONES = ['#0D47A1', '#1976D2', '#42A5F5'];

export default function KudosWall({ userName, teamMembers = [] }) {
  const [kudos, setKudos] = useState(getKudos);
  const [showForm, setShowForm] = useState(false);
  const [recipient, setRecipient] = useState('');
  const [message, setMessage] = useState('');
  const [selectedBadge, setSelectedBadge] = useState(null);

  const recentKudos = useMemo(() => [...kudos].reverse().slice(0, 10), [kudos]);
  const topReceivers = useMemo(() => {
    const counts = {};
    kudos.forEach(k => { counts[k.to] = (counts[k.to] || 0) + 1; });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3);
  }, [kudos]);

  const handleSend = () => {
    if (!recipient.trim() || !message.trim() || !selectedBadge) return;
    const entry = {
      id: Date.now(),
      from: userName || 'You',
      to: recipient.trim(),
      message: message.trim(),
      badge: { label: selectedBadge.label, color: selectedBadge.color },
      date: new Date().toISOString().split('T')[0],
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    const updated = [...kudos, entry];
    setKudos(updated);
    saveKudos(updated);
    setRecipient('');
    setMessage('');
    setSelectedBadge(null);
    setShowForm(false);
  };

  return (
    <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Award size={16} style={{ color: '#1976D2' }} />
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Kudos Wall</span>
          <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', background: 'var(--bg3)', padding: '2px 7px', borderRadius: 6 }}>{kudos.length}</span>
        </div>
        <button onClick={() => setShowForm(!showForm)}
          style={{ background: showForm ? 'var(--bg3)' : '#1976D2', border: 'none', cursor: 'pointer', fontSize: 10, fontWeight: 700, color: showForm ? 'var(--text3)' : '#fff', padding: '5px 12px', borderRadius: 6, fontFamily: 'inherit' }}>
          {showForm ? 'Cancel' : '+ Give Kudos'}
        </button>
      </div>

      {showForm && (
        <div style={{ padding: '12px 14px', background: 'var(--bg3)', borderRadius: 10, marginBottom: 14, border: '1px solid var(--border)' }}>
          <input value={recipient} onChange={e => setRecipient(e.target.value)} placeholder="Who deserves kudos?"
            style={{ width: '100%', background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', marginBottom: 8, boxSizing: 'border-box' }} />
          <div style={{ display: 'flex', gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
            {BADGES.map((b, i) => (
              <button key={i} onClick={() => setSelectedBadge(b)}
                style={{
                  padding: '4px 10px', borderRadius: 8, cursor: 'pointer', fontSize: 12, transition: '0.15s',
                  border: selectedBadge?.label === b.label ? `2px solid ${b.color}` : '1px solid var(--border)',
                  background: selectedBadge?.label === b.label ? `${b.color}15` : 'var(--bg)',
                  display: 'flex', alignItems: 'center', gap: 4,
                }}>
                <b.Icon size={13} aria-hidden="true" style={{ color: b.color }} />
                <span style={{ fontSize: 10, fontWeight: 600, color: selectedBadge?.label === b.label ? b.color : 'var(--text3)' }}>{b.label}</span>
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <input value={message} onChange={e => setMessage(e.target.value)} placeholder="What did they do great?"
              onKeyDown={e => { if (e.key === 'Enter') handleSend(); }}
              style={{ flex: 1, background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <button onClick={handleSend} disabled={!recipient.trim() || !message.trim() || !selectedBadge}
              style={{
                padding: '8px 14px', borderRadius: 8, border: 'none', cursor: (recipient.trim() && message.trim() && selectedBadge) ? 'pointer' : 'default',
                background: (recipient.trim() && message.trim() && selectedBadge) ? '#1976D2' : 'var(--bg)',
                color: (recipient.trim() && message.trim() && selectedBadge) ? '#fff' : 'var(--text3)',
                display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 700, fontFamily: 'inherit',
              }}>
              <Send size={11} /> Send
            </button>
          </div>
        </div>
      )}

      {/* Top receivers */}
      {topReceivers.length > 0 && (
        <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
          {topReceivers.map(([name, count], i) => (
            <div key={i} style={{ flex: 1, padding: '7px 6px', background: 'var(--bg3)', borderRadius: 8, textAlign: 'center', border: '1px solid var(--border)' }}>
              <Medal size={14} aria-label={`Number ${i + 1}`} style={{ color: MEDAL_TONES[i], display: 'block', margin: '0 auto 2px' }} />
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</div>
              <div style={{ fontSize: 9, color: 'var(--text3)' }}>{count} kudos</div>
            </div>
          ))}
        </div>
      )}

      {/* Recent kudos feed */}
      <div style={{ maxHeight: 220, overflowY: 'auto' }}>
        {recentKudos.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '20px 0' }}>
            <Sparkles size={20} style={{ color: 'var(--text3)', margin: '0 auto 8px', display: 'block' }} />
            <p style={{ fontSize: 12, color: 'var(--text3)', margin: 0 }}>No kudos yet. Be the first to recognize a teammate!</p>
          </div>
        ) : (
          recentKudos.map((k, i) => (
            <div key={k.id || i} style={{ display: 'flex', gap: 10, padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
              {(() => { const B = badgeOf(k); return <B.Icon size={18} aria-hidden="true" style={{ color: B.color, flexShrink: 0, marginTop: 2 }} />; })()}
              <div style={{ flex: 1 }}>
                <p style={{ fontSize: 12, margin: '0 0 2px', color: 'var(--text2)' }}>
                  <strong style={{ color: 'var(--text)' }}>{k.from}</strong> → <strong style={{ color: k.badge?.color || '#1976D2' }}>{k.to}</strong>
                </p>
                <p style={{ fontSize: 11, color: 'var(--text3)', margin: '0 0 2px', lineHeight: 1.4 }}>"{k.message}"</p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 9, color: 'var(--text3)' }}>
                  <span style={{ padding: '1px 6px', background: `${k.badge?.color || '#1976D2'}12`, borderRadius: 4, color: k.badge?.color || '#1976D2', fontWeight: 600 }}>
                    {k.badge?.label}
                  </span>
                  <span>{k.date} {k.time}</span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
