import { useMemo } from 'react';
import { Trophy, Medal, TrendingUp, Zap, CheckCircle2, Star } from 'lucide-react';

// First, second and third place, in the logo's blues.
const MEDAL_TONES = ['#0D47A1', '#1976D2', '#42A5F5'];

export default function TeamLeaderboard({ tasks = [], members = [] }) {
  const leaderboard = useMemo(() => {
    if (members.length === 0) return [];
    return members.map(m => {
      const u = m.user || {};
      const uid = m.id || u.id;
      const memberTasks = tasks.filter(t => (t.assigned_to || t.assignee) === uid);
      const completed = memberTasks.filter(t => t.status === 'done' || t.status === 'completed').length;
      const inProgress = memberTasks.filter(t => t.status === 'in_progress').length;
      const onTime = memberTasks.filter(t => (t.status === 'done' || t.status === 'completed') && t.due_date && new Date(t.completed_at || t.updated_at || Date.now()) <= new Date(t.due_date)).length;

      let points = completed * 10 + inProgress * 3 + onTime * 5;

      return {
        id: uid,
        name: u.first_name ? `${u.first_name} ${u.last_name || ''}`.trim() : u.username || 'Unknown',
        initial: (u.first_name || u.username || 'U').charAt(0).toUpperCase(),
        completed,
        total: memberTasks.length,
        points,
        rate: memberTasks.length > 0 ? Math.round((completed / memberTasks.length) * 100) : 0,
      };
    }).sort((a, b) => b.points - a.points).slice(0, 8);
  }, [tasks, members]);

  if (leaderboard.length === 0) {
    return (
      <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <Trophy size={16} style={{ color: '#1976D2' }} />
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Leaderboard</span>
        </div>
        <p style={{ fontSize: 12, color: 'var(--text3)', textAlign: 'center', padding: 16 }}>No team data yet</p>
      </div>
    );
  }

  const maxPoints = leaderboard[0]?.points || 1;

  return (
    <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Trophy size={16} style={{ color: '#1976D2' }} />
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Leaderboard</span>
        </div>
        <span style={{ fontSize: 10, color: 'var(--text3)', fontWeight: 600 }}>By productivity points</span>
      </div>

      {/* Top 3 podium */}
      {leaderboard.length >= 3 && (
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 8, marginBottom: 16, padding: '0 10px' }}>
          {[1, 0, 2].map(idx => {
            const p = leaderboard[idx];
            if (!p) return null;
            const isFirst = idx === 0;
            const colors = ['#1976D2', '#94a3b8', '#cd7f32'];
            return (
              <div key={idx} style={{ flex: 1, textAlign: 'center' }}>
                <div style={{
                  width: isFirst ? 44 : 36, height: isFirst ? 44 : 36, borderRadius: 12, margin: '0 auto 6px',
                  background: `linear-gradient(135deg, ${colors[idx]}, ${colors[idx]}88)`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: isFirst ? 16 : 13, fontWeight: 800,
                  boxShadow: `0 4px 12px ${colors[idx]}40`,
                }}>
                  {p.initial}
                </div>
                <Medal size={16} aria-label={`Place ${idx + 1}`} style={{ color: MEDAL_TONES[idx], display: 'block', margin: '0 auto 2px' }} />
                <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--text)', margin: '0 0 2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</p>
                <p style={{ fontSize: 12, fontWeight: 800, color: colors[idx], margin: 0 }}>{p.points} pts</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Full list */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {leaderboard.map((p, i) => (
          <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 8px', background: i < 3 ? `${MEDAL_TONES[i]}10` : 'transparent', borderRadius: 8 }}>
            <span style={{ fontSize: 11, fontWeight: 800, color: i < 3 ? MEDAL_TONES[i] : 'var(--text3)', width: 18, textAlign: 'center', display: 'inline-flex', justifyContent: 'center' }}>
              {i < 3 ? <Medal size={14} aria-label={`Place ${i + 1}`} /> : `${i + 1}`}
            </span>
            <div style={{ width: 26, height: 26, borderRadius: 7, background: 'linear-gradient(135deg, var(--brand), #1565C0)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 10, fontWeight: 800, flexShrink: 0 }}>
              {p.initial}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</p>
              <div style={{ height: 3, background: 'var(--bg3)', borderRadius: 2, marginTop: 3, overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${(p.points / maxPoints) * 100}%`, background: i === 0 ? '#1976D2' : 'var(--brand)', borderRadius: 2, transition: 'width 0.3s' }} />
              </div>
            </div>
            <div style={{ textAlign: 'right', flexShrink: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: i === 0 ? '#1976D2' : 'var(--text)' }}>{p.points}</div>
              <div style={{ fontSize: 9, color: 'var(--text3)' }}>{p.completed} done</div>
            </div>
          </div>
        ))}
      </div>

      {/* Scoring legend */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: 12, marginTop: 10, fontSize: 9, color: 'var(--text3)' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><CheckCircle2 size={8} /> +10 done</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><Zap size={8} /> +3 active</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><Star size={8} /> +5 on-time</span>
      </div>
    </div>
  );
}
