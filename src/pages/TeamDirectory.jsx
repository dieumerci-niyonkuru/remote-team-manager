import { useState, useEffect, useMemo } from 'react';
import { useStore } from '../store';
import { ws, presence, unwrapData } from '../services/api';
import toast from 'react-hot-toast';
import {
  Users, Plus, Search, MapPin, Clock, Mail,
  Phone, Globe, Star, StarOff, Grid, List,
} from 'lucide-react';
import LoadingSpinner from '../components/common/LoadingSpinner';
import InviteMemberModal from '../components/team/InviteMemberModal';

const ROLE_LABELS = { owner: 'Owner', manager: 'Admin', developer: 'Member', viewer: 'Guest' };
const STATUS_LABELS = { online: 'Online', away: 'Away', busy: 'Busy', dnd: 'Do Not Disturb', offline: 'Offline' };
const STATUS_COLORS = { online: '#10b981', away: '#f59e0b', busy: '#ef4444', dnd: '#8b5cf6', offline: '#6b7280' };

// Shared with Team.jsx's member profile editor — same key, so skills/timezone/
// title set there (the only place that currently edits them) show up here too.
function getStoredProfiles() {
  try { return JSON.parse(localStorage.getItem('rtm-team-profiles') || '{}'); } catch { return {}; }
}
const STAR_KEY = 'rtm-directory-starred';
function getStarred() {
  try { return JSON.parse(localStorage.getItem(STAR_KEY) || '[]'); } catch { return []; }
}
function saveStarred(ids) { try { localStorage.setItem(STAR_KEY, JSON.stringify(ids)); } catch {} }

function getLocalTime(tz) {
  const offset = parseFloat(tz.replace('UTC','').replace(':','.'));
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const local = new Date(utc + offset * 3600000);
  return local.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
}

function getInitials(name) {
  return (name || '?').split(' ').filter(Boolean).map(w => w[0]).join('').toUpperCase().slice(0,2);
}

const AVATAR_COLORS = ['#1976D2','#8b5cf6','#10b981','#f59e0b','#ef4444','#3b82f6','#ec4899','#2196F3'];

export default function TeamDirectory() {
  const { activeWorkspace } = useStore();
  const [members, setMembers] = useState([]);
  const [onlineStatus, setOnlineStatus] = useState({});
  const [loading, setLoading] = useState(true);
  const [showInvite, setShowInvite] = useState(false);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [view, setView] = useState('grid');
  const [expanded, setExpanded] = useState(null);
  const [starred, setStarred] = useState(getStarred);
  const [profileVer, setProfileVer] = useState(0);

  useEffect(() => { if (activeWorkspace) load(); }, [activeWorkspace]);

  const load = async () => {
    setLoading(true);
    try {
      const [memRes, presRes] = await Promise.allSettled([
        ws.members(activeWorkspace.id),
        presence.onlineUsers(),
      ]);
      setMembers(memRes.status === 'fulfilled' ? (unwrapData(memRes.value) || []) : []);
      if (presRes.status === 'fulfilled') {
        const byId = {};
        (unwrapData(presRes.value) || []).forEach(p => { byId[p.id] = p.status; });
        setOnlineStatus(byId);
      }
    } catch { toast.error('Failed to load directory'); }
    finally { setLoading(false); setProfileVer(v => v + 1); }
  };

  const profiles = useMemo(() => getStoredProfiles(), [profileVer]);

  const roster = useMemo(() => members.map(m => {
    const u = m.user || {};
    const uid = m.id || u.id;
    const profile = profiles[uid] || {};
    const name = u.first_name ? `${u.first_name} ${u.last_name || ''}`.trim() : (u.username || u.email || 'Unknown');
    return {
      uid, memberId: m.id, userId: u.id, name,
      role: ROLE_LABELS[m.role] || m.role,
      email: u.email || '', phone: u.phone || '',
      status: onlineStatus[u.id] || 'offline',
      title: profile.title || '', timezone: profile.timezone || '',
      location: profile.location || '', skills: profile.skills || [],
      starred: starred.includes(uid),
    };
  }), [members, profiles, onlineStatus, starred]);

  const filtered = useMemo(() => {
    let r = roster;
    if (filterStatus !== 'all') r = r.filter(m => m.status === filterStatus);
    if (search) {
      const s = search.toLowerCase();
      r = r.filter(m => m.name.toLowerCase().includes(s) || m.title.toLowerCase().includes(s) ||
        m.skills.some(sk => sk.toLowerCase().includes(s)) || m.location.toLowerCase().includes(s));
    }
    return r.sort((a,b) => (b.starred?1:0) - (a.starred?1:0) || a.name.localeCompare(b.name));
  }, [roster, filterStatus, search]);

  const tzGroups = useMemo(() => {
    const g = {};
    roster.forEach(m => { if (m.timezone) { if (!g[m.timezone]) g[m.timezone] = []; g[m.timezone].push(m); } });
    return g;
  }, [roster]);

  const toggleStar = (uid) => {
    const next = starred.includes(uid) ? starred.filter(s => s !== uid) : [...starred, uid];
    setStarred(next);
    saveStarred(next);
  };

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });
  const inputStyle = { background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', width: '100%' };

  if (loading) return <div className="p-4 md:p-6" style={{ background: 'var(--bg)', minHeight: '100vh', display: 'flex', justifyContent: 'center', paddingTop: 80 }}><LoadingSpinner size={28} /></div>;

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Users size={22} style={{ color: '#1976D2' }} /> Team Directory
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {members.length} member{members.length !== 1 ? 's' : ''} &middot; {Object.keys(tzGroups).length} timezones set
          </p>
        </div>
        <button onClick={() => setShowInvite(true)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: 'var(--brand)', color: '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          <Plus size={14} /> Invite Member
        </button>
      </div>

      {/* Stats bar */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8 }}>
        {Object.keys(STATUS_LABELS).map(s => {
          const count = roster.filter(m => m.status === s).length;
          return (
            <div key={s} style={{ ...cardBase, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: STATUS_COLORS[s] }} />
              <div>
                <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>{count}</div>
                <div style={{ fontSize: 10, color: 'var(--text3)', fontWeight: 700 }}>{STATUS_LABELS[s]}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Timezone World Map */}
      {Object.keys(tzGroups).length > 0 && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', margin: '0 0 10px', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Globe size={14} style={{ color: '#2196F3' }} /> Team Across Timezones
          </h3>
          <div style={{ display: 'flex', gap: 4, overflowX: 'auto', paddingBottom: 4 }}>
            {Object.entries(tzGroups).sort((a,b) => {
              const pa = parseFloat(a[0].replace('UTC','').replace(':','.'));
              const pb = parseFloat(b[0].replace('UTC','').replace(':','.'));
              return pa - pb;
            }).map(([tz, ppl]) => (
              <div key={tz} style={{ minWidth: 90, background: 'var(--bg3)', borderRadius: 8, padding: '8px 10px', textAlign: 'center', flexShrink: 0 }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--brand)' }}>{tz}</div>
                <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text)', margin: '2px 0' }}>{getLocalTime(tz)}</div>
                <div style={{ display: 'flex', justifyContent: 'center', gap: 2, flexWrap: 'wrap' }}>
                  {ppl.map(p => (
                    <div key={p.uid} title={p.name}
                      style={{ width: 22, height: 22, borderRadius: '50%', background: AVATAR_COLORS[p.userId % AVATAR_COLORS.length], color: '#fff', fontSize: 8, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {getInitials(p.name)}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 200px' }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name, title, skill, location..."
            style={{ ...inputStyle, paddingLeft: 30 }} />
        </div>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{ ...inputStyle, width: 'auto', fontSize: 12 }}>
          <option value="all">All Statuses</option>
          {Object.entries(STATUS_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select>
        <div style={{ display: 'flex', gap: 2 }}>
          {[{ k: 'grid', i: <Grid size={14} /> }, { k: 'list', i: <List size={14} /> }].map(v => (
            <button key={v.k} onClick={() => setView(v.k)}
              style={{ padding: '6px 8px', borderRadius: 6, border: 'none', background: view === v.k ? 'var(--brand)' : 'var(--bg2)', color: view === v.k ? '#fff' : 'var(--text3)', cursor: 'pointer', display: 'flex' }}>
              {v.i}
            </button>
          ))}
        </div>
      </div>

      {/* Members Grid/List */}
      <div style={view === 'grid' ? { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 8 } : { display: 'flex', flexDirection: 'column', gap: 6 }}>
        {filtered.map(m => {
          const color = AVATAR_COLORS[m.userId % AVATAR_COLORS.length];
          const statusColor = STATUS_COLORS[m.status];
          const isExpanded = expanded === m.uid;
          return (
            <div key={m.uid} style={cardBase}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', cursor: 'pointer' }} onClick={() => setExpanded(isExpanded ? null : m.uid)}>
                <div style={{ width: 44, height: 44, borderRadius: '50%', background: color, color: '#fff', fontSize: 14, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, position: 'relative' }}>
                  {getInitials(m.name)}
                  <div style={{ position: 'absolute', bottom: 0, right: 0, width: 10, height: 10, borderRadius: '50%', background: statusColor, border: '2px solid var(--bg2)' }} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.name}</span>
                    {m.starred && <Star size={10} fill="#f59e0b" stroke="#f59e0b" />}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text3)', margin: '1px 0' }}>{m.title || m.role}</div>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 4 }}>
                    <span style={pillStyle(statusColor)}>{STATUS_LABELS[m.status]}</span>
                    <span style={pillStyle('#6b7280')}>{m.role}</span>
                  </div>
                </div>
                <button onClick={e => { e.stopPropagation(); toggleStar(m.uid); }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: m.starred ? '#f59e0b' : 'var(--text3)', padding: 0, display: 'flex', flexShrink: 0 }}>
                  {m.starred ? <Star size={12} fill="#f59e0b" /> : <StarOff size={12} />}
                </button>
              </div>

              {/* Expanded details */}
              {isExpanded && (
                <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {m.location && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text2)' }}>
                      <MapPin size={12} style={{ color: '#2196F3' }} /> {m.location}
                    </div>
                  )}
                  {m.timezone && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text2)' }}>
                      <Clock size={12} style={{ color: '#8b5cf6' }} /> {m.timezone} ({getLocalTime(m.timezone)})
                    </div>
                  )}
                  {m.email && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text2)' }}>
                      <Mail size={12} style={{ color: '#3b82f6' }} /> {m.email}
                    </div>
                  )}
                  {m.phone && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text2)' }}>
                      <Phone size={12} style={{ color: '#10b981' }} /> {m.phone}
                    </div>
                  )}
                  {m.skills.length > 0 && (
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 2 }}>
                      {m.skills.map((sk, i) => (
                        <span key={i} style={{ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${color}14`, color }}>{sk}</span>
                      ))}
                    </div>
                  )}
                  {!m.location && !m.timezone && m.skills.length === 0 && (
                    <p style={{ fontSize: 11, color: 'var(--text3)', margin: 0 }}>
                      No extra profile info yet — set skills, timezone & location from the Team page.
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div style={{ textAlign: 'center', padding: 40, color: 'var(--text3)', fontSize: 13 }}>
          No team members found matching your filters.
        </div>
      )}

      <InviteMemberModal isOpen={showInvite} onClose={() => setShowInvite(false)} onInvited={load} />
    </div>
  );
}
