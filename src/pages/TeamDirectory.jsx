import { useState, useMemo } from 'react';
import {
  Users, Plus, Trash2, Search, MapPin, Clock, Mail,
  Phone, Globe, Star, StarOff, Grid, List, Filter
} from 'lucide-react';

const LS_KEY = 'rtm-directory';
const TIMEZONES = [
  'UTC-12:00','UTC-11:00','UTC-10:00','UTC-09:00','UTC-08:00','UTC-07:00',
  'UTC-06:00','UTC-05:00','UTC-04:00','UTC-03:00','UTC-02:00','UTC-01:00',
  'UTC+00:00','UTC+01:00','UTC+02:00','UTC+03:00','UTC+04:00','UTC+05:00',
  'UTC+05:30','UTC+06:00','UTC+07:00','UTC+08:00','UTC+09:00','UTC+10:00',
  'UTC+11:00','UTC+12:00',
];
const DEPARTMENTS = ['Engineering','Product','Design','Marketing','Sales','People & HR','Finance','Operations','Leadership','Support'];
const STATUSES = ['Active','On Leave','Remote','In Office','Travel'];
const STATUS_COLORS = { Active: '#10b981', 'On Leave': '#f59e0b', Remote: '#3b82f6', 'In Office': '#8b5cf6', Travel: '#06b6d4' };

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || 'null') || [
      { id: 1, name: 'Sarah Chen', role: 'Engineering Manager', department: 'Engineering', email: 'sarah@nexuslabs.io', phone: '+1 (555) 234-5678', location: 'San Francisco, CA', timezone: 'UTC-08:00', status: 'Active', skills: ['React', 'TypeScript', 'Python', 'Leadership'], starred: false, avatar: '', joinDate: '2024-03-15' },
      { id: 2, name: 'Marcus Johnson', role: 'Senior Developer', department: 'Engineering', email: 'marcus@nexuslabs.io', phone: '+1 (555) 345-6789', location: 'New York, NY', timezone: 'UTC-05:00', status: 'Remote', skills: ['Go', 'Kubernetes', 'AWS', 'Docker'], starred: false, avatar: '', joinDate: '2024-06-01' },
      { id: 3, name: 'Aiko Tanaka', role: 'Product Designer', department: 'Design', email: 'aiko@nexuslabs.io', phone: '+81 (90) 1234-5678', location: 'Tokyo, Japan', timezone: 'UTC+09:00', status: 'Active', skills: ['Figma', 'UX Research', 'Prototyping'], starred: false, avatar: '', joinDate: '2024-01-10' },
      { id: 4, name: 'Priya Patel', role: 'Product Manager', department: 'Product', email: 'priya@nexuslabs.io', phone: '+91 98765 43210', location: 'Mumbai, India', timezone: 'UTC+05:30', status: 'In Office', skills: ['Strategy', 'Analytics', 'Roadmapping', 'Agile'], starred: false, avatar: '', joinDate: '2023-11-20' },
      { id: 5, name: 'Lars Eriksson', role: 'DevOps Engineer', department: 'Engineering', email: 'lars@nexuslabs.io', phone: '+46 70 123 4567', location: 'Stockholm, Sweden', timezone: 'UTC+01:00', status: 'Active', skills: ['Terraform', 'CI/CD', 'Linux', 'Monitoring'], starred: false, avatar: '', joinDate: '2024-04-05' },
      { id: 6, name: 'Maria Silva', role: 'Marketing Lead', department: 'Marketing', email: 'maria@nexuslabs.io', phone: '+55 11 91234-5678', location: 'São Paulo, Brazil', timezone: 'UTC-03:00', status: 'Travel', skills: ['SEO', 'Content', 'Analytics', 'Growth'], starred: false, avatar: '', joinDate: '2024-02-28' },
    ];
  } catch { return []; }
};
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

function getLocalTime(tz) {
  const offset = parseFloat(tz.replace('UTC','').replace(':','.'));
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const local = new Date(utc + offset * 3600000);
  return local.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
}

function getInitials(name) {
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0,2);
}

const AVATAR_COLORS = ['#0891b2','#8b5cf6','#10b981','#f59e0b','#ef4444','#3b82f6','#ec4899','#06b6d4'];

export default function TeamDirectory() {
  const [members, setMembers] = useState(load);
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState('');
  const [filterDept, setFilterDept] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [view, setView] = useState('grid');
  const [expanded, setExpanded] = useState(null);
  const [form, setForm] = useState({ name:'', role:'', department:'Engineering', email:'', phone:'', location:'', timezone:'UTC+00:00', status:'Active', skills:'', joinDate: new Date().toISOString().split('T')[0] });

  const persist = (next) => { setMembers(next); save(next); };

  const filtered = useMemo(() => {
    let r = members;
    if (filterDept !== 'all') r = r.filter(m => m.department === filterDept);
    if (filterStatus !== 'all') r = r.filter(m => m.status === filterStatus);
    if (search) {
      const s = search.toLowerCase();
      r = r.filter(m => m.name.toLowerCase().includes(s) || m.role.toLowerCase().includes(s) || m.skills.some(sk => sk.toLowerCase().includes(s)) || m.location.toLowerCase().includes(s));
    }
    return r.sort((a,b) => (b.starred?1:0) - (a.starred?1:0) || a.name.localeCompare(b.name));
  }, [members, filterDept, filterStatus, search]);

  const deptCounts = useMemo(() => {
    const c = {};
    members.forEach(m => { c[m.department] = (c[m.department]||0)+1; });
    return c;
  }, [members]);

  const tzGroups = useMemo(() => {
    const g = {};
    members.forEach(m => { if (!g[m.timezone]) g[m.timezone] = []; g[m.timezone].push(m); });
    return g;
  }, [members]);

  const addMember = () => {
    if (!form.name.trim()) return;
    const m = { ...form, id: Date.now(), name: form.name.trim(), role: form.role.trim(), email: form.email.trim(), phone: form.phone.trim(), location: form.location.trim(), skills: form.skills.split(',').map(s=>s.trim()).filter(Boolean), starred: false, avatar: '' };
    persist([...members, m]);
    setForm({ name:'', role:'', department:'Engineering', email:'', phone:'', location:'', timezone:'UTC+00:00', status:'Active', skills:'', joinDate: new Date().toISOString().split('T')[0] });
    setShowAdd(false);
  };

  const toggleStar = (id) => persist(members.map(m => m.id === id ? { ...m, starred: !m.starred } : m));
  const deleteMember = (id) => persist(members.filter(m => m.id !== id));

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });
  const inputStyle = { background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', width: '100%' };

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Users size={22} style={{ color: '#0891b2' }} /> Team Directory
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {members.length} members &middot; {Object.keys(tzGroups).length} timezones
          </p>
        </div>
        <button onClick={() => setShowAdd(!showAdd)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showAdd ? 'var(--bg3)' : 'var(--brand)', color: showAdd ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showAdd ? 'Cancel' : <><Plus size={14} /> Add Member</>}
        </button>
      </div>

      {/* Stats bar */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8 }}>
        {STATUSES.map(s => {
          const count = members.filter(m => m.status === s).length;
          return (
            <div key={s} style={{ ...cardBase, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: STATUS_COLORS[s] }} />
              <div>
                <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>{count}</div>
                <div style={{ fontSize: 10, color: 'var(--text3)', fontWeight: 700 }}>{s}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Timezone World Map */}
      <div style={cardBase}>
        <h3 style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', margin: '0 0 10px', display: 'flex', alignItems: 'center', gap: 6 }}>
          <Globe size={14} style={{ color: '#06b6d4' }} /> Team Across Timezones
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
                  <div key={p.id} title={p.name}
                    style={{ width: 22, height: 22, borderRadius: '50%', background: AVATAR_COLORS[p.id % AVATAR_COLORS.length], color: '#fff', fontSize: 8, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {getInitials(p.name)}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Search & Filters */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 200px' }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name, role, skill, location..."
            style={{ ...inputStyle, paddingLeft: 30 }} />
        </div>
        <select value={filterDept} onChange={e => setFilterDept(e.target.value)} style={{ ...inputStyle, width: 'auto', fontSize: 12 }}>
          <option value="all">All Departments</option>
          {DEPARTMENTS.map(d => <option key={d} value={d}>{d} ({deptCounts[d]||0})</option>)}
        </select>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{ ...inputStyle, width: 'auto', fontSize: 12 }}>
          <option value="all">All Statuses</option>
          {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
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

      {/* Add Form */}
      {showAdd && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>Add Team Member</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 8 }}>
            <input value={form.name} onChange={e => setForm({...form,name:e.target.value})} placeholder="Full name..." style={inputStyle} />
            <input value={form.role} onChange={e => setForm({...form,role:e.target.value})} placeholder="Role / Title..." style={inputStyle} />
            <select value={form.department} onChange={e => setForm({...form,department:e.target.value})} style={{ ...inputStyle, fontSize: 12 }}>
              {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
            <input value={form.email} onChange={e => setForm({...form,email:e.target.value})} placeholder="Email..." style={inputStyle} />
            <input value={form.phone} onChange={e => setForm({...form,phone:e.target.value})} placeholder="Phone..." style={inputStyle} />
            <input value={form.location} onChange={e => setForm({...form,location:e.target.value})} placeholder="City, Country..." style={inputStyle} />
            <select value={form.timezone} onChange={e => setForm({...form,timezone:e.target.value})} style={{ ...inputStyle, fontSize: 12 }}>
              {TIMEZONES.map(tz => <option key={tz} value={tz}>{tz}</option>)}
            </select>
            <select value={form.status} onChange={e => setForm({...form,status:e.target.value})} style={{ ...inputStyle, fontSize: 12 }}>
              {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <input value={form.skills} onChange={e => setForm({...form,skills:e.target.value})} placeholder="Skills (comma separated)..." style={inputStyle} />
            <input type="date" value={form.joinDate} onChange={e => setForm({...form,joinDate:e.target.value})} style={{ ...inputStyle, fontSize: 12 }} />
          </div>
          <button onClick={addMember} disabled={!form.name.trim()}
            style={{ width: '100%', marginTop: 12, padding: '10px', borderRadius: 10, border: 'none', background: form.name.trim() ? 'var(--brand)' : 'var(--bg3)', color: form.name.trim() ? '#fff' : 'var(--text3)', cursor: form.name.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Add Member
          </button>
        </div>
      )}

      {/* Members Grid/List */}
      <div style={view === 'grid' ? { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 8 } : { display: 'flex', flexDirection: 'column', gap: 6 }}>
        {filtered.map(m => {
          const color = AVATAR_COLORS[m.id % AVATAR_COLORS.length];
          const statusColor = STATUS_COLORS[m.status] || '#6b7280';
          const isExpanded = expanded === m.id;
          return (
            <div key={m.id} style={cardBase}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', cursor: 'pointer' }} onClick={() => setExpanded(isExpanded ? null : m.id)}>
                <div style={{ width: 44, height: 44, borderRadius: '50%', background: color, color: '#fff', fontSize: 14, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, position: 'relative' }}>
                  {getInitials(m.name)}
                  <div style={{ position: 'absolute', bottom: 0, right: 0, width: 10, height: 10, borderRadius: '50%', background: statusColor, border: '2px solid var(--bg2)' }} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.name}</span>
                    {m.starred && <Star size={10} fill="#f59e0b" stroke="#f59e0b" />}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text3)', margin: '1px 0' }}>{m.role}</div>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 4 }}>
                    <span style={pillStyle(statusColor)}>{m.status}</span>
                    <span style={pillStyle('#6b7280')}>{m.department}</span>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                  <button onClick={e => { e.stopPropagation(); toggleStar(m.id); }}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: m.starred ? '#f59e0b' : 'var(--text3)', padding: 0, display: 'flex' }}>
                    {m.starred ? <Star size={12} fill="#f59e0b" /> : <StarOff size={12} />}
                  </button>
                  <button onClick={e => { e.stopPropagation(); deleteMember(m.id); }}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                    onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                    onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>

              {/* Expanded details */}
              {isExpanded && (
                <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text2)' }}>
                    <MapPin size={12} style={{ color: '#06b6d4' }} /> {m.location || 'Not set'}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text2)' }}>
                    <Clock size={12} style={{ color: '#8b5cf6' }} /> {m.timezone} ({getLocalTime(m.timezone)})
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text2)' }}>
                    <Mail size={12} style={{ color: '#3b82f6' }} /> {m.email || 'Not set'}
                  </div>
                  {m.phone && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text2)' }}>
                      <Phone size={12} style={{ color: '#10b981' }} /> {m.phone}
                    </div>
                  )}
                  {m.skills && m.skills.length > 0 && (
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 2 }}>
                      {m.skills.map((sk, i) => (
                        <span key={i} style={{ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${color}14`, color }}>{sk}</span>
                      ))}
                    </div>
                  )}
                  {m.joinDate && (
                    <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 2 }}>
                      Joined {new Date(m.joinDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </div>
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
    </div>
  );
}
