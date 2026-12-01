import { useState, useMemo, useEffect } from 'react';
import { Globe, Sun, Moon, Clock } from 'lucide-react';

const TZ_OFFSETS = {
  'UTC-8 (PST)': -8, 'UTC-7 (MST)': -7, 'UTC-6 (CST)': -6, 'UTC-5 (EST)': -5,
  'UTC-3 (BRT)': -3, 'UTC+0 (GMT)': 0, 'UTC+1 (CET)': 1, 'UTC+2 (EET)': 2,
  'UTC+3 (EAT)': 3, 'UTC+5:30 (IST)': 5.5, 'UTC+8 (CST)': 8, 'UTC+9 (JST)': 9, 'UTC+10 (AEST)': 10,
};

function getLocalHour(offset) {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const local = new Date(utc + offset * 3600000);
  return local.getHours() + local.getMinutes() / 60;
}

function formatTime(offset) {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const local = new Date(utc + offset * 3600000);
  return local.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
}

function isWorkingHours(hour) { return hour >= 9 && hour < 17; }
function isLateNight(hour) { return hour >= 22 || hour < 6; }

export default function TeamTimezones({ teamMembers = [] }) {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const profiles = useMemo(() => {
    try { return JSON.parse(localStorage.getItem('rtm-team-profiles') || '{}'); } catch { return {}; }
  }, []);

  const tzGroups = useMemo(() => {
    const groups = {};
    teamMembers.forEach(m => {
      const uid = m.id || m.user?.id;
      const tz = profiles[uid]?.timezone;
      if (!tz || !TZ_OFFSETS.hasOwnProperty(tz)) return;
      if (!groups[tz]) groups[tz] = { tz, offset: TZ_OFFSETS[tz], members: [] };
      groups[tz].members.push(m);
    });
    return Object.values(groups).sort((a, b) => a.offset - b.offset);
  }, [teamMembers, profiles]);

  const overlapHours = useMemo(() => {
    if (tzGroups.length < 2) return null;
    let best = 0;
    for (let h = 0; h < 24; h++) {
      const all = tzGroups.every(g => {
        const localH = (h + g.offset + 24) % 24;
        return localH >= 9 && localH < 17;
      });
      if (all) best++;
    }
    return best;
  }, [tzGroups]);

  if (tzGroups.length === 0) {
    return (
      <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <Globe size={16} style={{ color: '#3b82f6' }} />
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Team Timezones</span>
        </div>
        <p style={{ fontSize: 12, color: 'var(--text3)', textAlign: 'center', padding: 16 }}>
          Set timezones in team member profiles to see the world clock
        </p>
      </div>
    );
  }

  return (
    <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Globe size={16} style={{ color: '#3b82f6' }} />
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Team Timezones</span>
        </div>
        {overlapHours != null && (
          <span style={{ fontSize: 10, fontWeight: 700, color: overlapHours > 0 ? '#10b981' : '#ef4444', background: overlapHours > 0 ? 'rgba(16,185,129,0.08)' : 'rgba(239,68,68,0.08)', padding: '3px 8px', borderRadius: 6 }}>
            {overlapHours}h overlap
          </span>
        )}
      </div>

      {/* 24h timeline */}
      <div style={{ marginBottom: 14, padding: '10px 12px', background: 'var(--bg3)', borderRadius: 10 }}>
        <div style={{ display: 'flex', gap: 1, height: 20, borderRadius: 4, overflow: 'hidden', marginBottom: 6 }}>
          {Array.from({ length: 24 }, (_, h) => {
            const allWorking = tzGroups.every(g => {
              const local = (h + g.offset + 24) % 24;
              return local >= 9 && local < 17;
            });
            const someWorking = tzGroups.some(g => {
              const local = (h + g.offset + 24) % 24;
              return local >= 9 && local < 17;
            });
            return (
              <div key={h} style={{
                flex: 1, background: allWorking ? '#10b981' : someWorking ? '#f59e0b40' : 'var(--bg)',
                transition: '0.2s',
              }} title={`${h}:00 UTC — ${allWorking ? 'All working' : someWorking ? 'Some working' : 'Outside hours'}`} />
            );
          })}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 8, color: 'var(--text3)' }}>
          <span>0:00 UTC</span>
          <span>12:00</span>
          <span>24:00</span>
        </div>
      </div>

      {/* Timezone rows */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {tzGroups.map((g, i) => {
          const hour = getLocalHour(g.offset);
          const working = isWorkingHours(hour);
          const late = isLateNight(hour);
          return (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', background: 'var(--bg3)', borderRadius: 8, borderLeft: `3px solid ${working ? '#10b981' : late ? '#6366f1' : '#f59e0b'}` }}>
              <div style={{ width: 28, height: 28, borderRadius: 8, background: working ? 'rgba(16,185,129,0.1)' : late ? 'rgba(99,102,241,0.1)' : 'rgba(245,158,11,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                {working ? <Sun size={14} style={{ color: '#10b981' }} /> : late ? <Moon size={14} style={{ color: '#6366f1' }} /> : <Clock size={14} style={{ color: '#f59e0b' }} />}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 14, fontWeight: 800, color: 'var(--text)', fontVariantNumeric: 'tabular-nums' }}>{formatTime(g.offset)}</span>
                  <span style={{ fontSize: 10, color: 'var(--text3)', fontWeight: 600 }}>{g.tz}</span>
                </div>
                <div style={{ display: 'flex', gap: 4, marginTop: 3 }}>
                  {g.members.slice(0, 4).map((m, j) => {
                    const name = m.user?.first_name || m.user?.username || 'U';
                    return (
                      <div key={j} style={{ width: 20, height: 20, borderRadius: 6, background: 'linear-gradient(135deg, var(--brand), #1565C0)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 8, fontWeight: 800 }}>
                        {name.charAt(0).toUpperCase()}
                      </div>
                    );
                  })}
                  {g.members.length > 4 && <span style={{ fontSize: 9, color: 'var(--text3)', alignSelf: 'center' }}>+{g.members.length - 4}</span>}
                </div>
              </div>
              <span style={{ fontSize: 9, fontWeight: 600, color: working ? '#10b981' : late ? '#6366f1' : '#f59e0b' }}>
                {working ? 'Working' : late ? 'Sleeping' : 'Off hours'}
              </span>
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: 16, marginTop: 10, fontSize: 9, color: 'var(--text3)' }}>
        {[
          { label: 'All overlap', color: '#10b981' },
          { label: 'Partial', color: '#f59e0b' },
          { label: 'No overlap', color: 'var(--bg)' },
        ].map((l, i) => (
          <span key={i} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 8, height: 8, borderRadius: 2, background: l.color, border: '1px solid var(--border)' }} />
            {l.label}
          </span>
        ))}
      </div>
    </div>
  );
}
