import { useState, useMemo } from 'react';
import {
  Network, Plus, Trash2, Search, ChevronDown, ChevronUp,
  Users, Mail, MapPin, Phone, Globe, Building2, Edit3
} from 'lucide-react';

const LS_KEY = 'rtm-orgchart';
const SEED_ORG = [
  { id: 1, name: 'Dieu Merci', title: 'Founder & CEO of RemoTeam', department: 'leadership', email: '', managerId: null, location: 'Remote' },
  { id: 2, name: 'Sarah Chen', title: 'Lead Engineer', department: 'engineering', email: 'sarah@example.com', managerId: 1, location: 'San Francisco' },
  { id: 3, name: 'James Wilson', title: 'Product Designer', department: 'design', email: 'james@example.com', managerId: 1, location: 'London' },
  { id: 4, name: 'Maria Garcia', title: 'Backend Developer', department: 'engineering', email: 'maria@example.com', managerId: 2, location: 'Berlin' },
  { id: 5, name: 'Alex Kim', title: 'DevOps Engineer', department: 'engineering', email: 'alex@example.com', managerId: 2, location: 'Seoul' },
  { id: 6, name: 'Emily Brown', title: 'Marketing Manager', department: 'marketing', email: 'emily@example.com', managerId: 1, location: 'New York' },
];
const load = () => { try { const d = JSON.parse(localStorage.getItem(LS_KEY)); return d?.length ? d : SEED_ORG; } catch { return SEED_ORG; } };
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const DEPARTMENTS = [
  { key: 'engineering', label: 'Engineering', color: '#3b82f6', emoji: '💻' },
  { key: 'product', label: 'Product', color: '#8b5cf6', emoji: '📦' },
  { key: 'design', label: 'Design', color: '#ec4899', emoji: '🎨' },
  { key: 'marketing', label: 'Marketing', color: '#f59e0b', emoji: '📢' },
  { key: 'sales', label: 'Sales', color: '#10b981', emoji: '💼' },
  { key: 'hr', label: 'People & HR', color: '#14b8a6', emoji: '👥' },
  { key: 'finance', label: 'Finance', color: '#2196F3', emoji: '💰' },
  { key: 'ops', label: 'Operations', color: '#ef4444', emoji: '⚙️' },
  { key: 'leadership', label: 'Leadership', color: '#dc2626', emoji: '👑' },
];

export default function OrgChart() {
  const [people, setPeople] = useState(load);
  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [dept, setDept] = useState('engineering');
  const [email, setEmail] = useState('');
  const [location, setLocation] = useState('');
  const [timezone, setTimezone] = useState('');
  const [reportsTo, setReportsTo] = useState('');
  const [skills, setSkills] = useState('');
  const [phone, setPhone] = useState('');
  const [searchQ, setSearchQ] = useState('');
  const [filterDept, setFilterDept] = useState('all');
  const [view, setView] = useState('tree');
  const [expandedId, setExpandedId] = useState(null);

  const persist = (next) => { setPeople(next); save(next); };

  const addPerson = () => {
    if (!name.trim()) return;
    const p = {
      id: Date.now(), name: name.trim(), role: role.trim(), dept,
      email: email.trim(), location: location.trim(), timezone: timezone.trim(),
      reportsTo: reportsTo.trim(), phone: phone.trim(),
      skills: skills.split(',').map(s => s.trim()).filter(Boolean),
      created: Date.now(),
    };
    persist([...people, p]);
    setName(''); setRole(''); setEmail(''); setLocation(''); setTimezone('');
    setReportsTo(''); setSkills(''); setPhone(''); setShowNew(false);
  };

  const deletePerson = (id) => persist(people.filter(p => p.id !== id));

  const filtered = useMemo(() => {
    let list = people;
    if (filterDept !== 'all') list = list.filter(p => p.dept === filterDept);
    if (searchQ.trim()) {
      const q = searchQ.toLowerCase();
      list = list.filter(p => p.name.toLowerCase().includes(q) || p.role.toLowerCase().includes(q) || p.skills.some(s => s.toLowerCase().includes(q)));
    }
    return list;
  }, [people, filterDept, searchQ]);

  const treeData = useMemo(() => {
    const roots = filtered.filter(p => !p.reportsTo || !people.find(x => x.name.toLowerCase() === p.reportsTo.toLowerCase()));
    const getChildren = (parentName) => filtered.filter(p => p.reportsTo && p.reportsTo.toLowerCase() === parentName.toLowerCase());
    return { roots, getChildren };
  }, [filtered, people]);

  const deptCounts = useMemo(() => {
    const map = {};
    people.forEach(p => { map[p.dept] = (map[p.dept] || 0) + 1; });
    return map;
  }, [people]);

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });

  const PersonCard = ({ person, depth = 0 }) => {
    const d = DEPARTMENTS.find(x => x.key === person.dept) || DEPARTMENTS[0];
    const children = treeData.getChildren(person.name);
    const isExpanded = expandedId === person.id;
    const initials = person.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
    return (
      <div style={{ marginLeft: depth * 24 }}>
        <div style={{ ...cardBase, padding: '10px 14px', marginBottom: 6, borderLeft: `3px solid ${d.color}` }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 36, height: 36, borderRadius: '50%', background: `${d.color}20`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 800, color: d.color, flexShrink: 0 }}>
              {initials}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{person.name}</div>
              <div style={{ fontSize: 11, color: 'var(--text3)' }}>{person.role}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2, flexWrap: 'wrap' }}>
                <span style={pillStyle(d.color)}>{d.emoji} {d.label}</span>
                {person.location && <span style={{ fontSize: 8, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 2 }}><MapPin size={8} /> {person.location}</span>}
                {person.timezone && <span style={{ fontSize: 8, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 2 }}><Globe size={8} /> {person.timezone}</span>}
              </div>
            </div>
            {children.length > 0 && (
              <span style={{ fontSize: 9, color: 'var(--text3)', fontWeight: 700 }}>{children.length} reports</span>
            )}
            <button onClick={() => setExpandedId(isExpanded ? null : person.id)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}>
              {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            </button>
            <button onClick={() => deletePerson(person.id)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
              onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
              onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
              <Trash2 size={10} />
            </button>
          </div>
          {isExpanded && (
            <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--border)', display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              {person.email && <span style={{ fontSize: 10, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 3 }}><Mail size={10} /> {person.email}</span>}
              {person.phone && <span style={{ fontSize: 10, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 3 }}><Phone size={10} /> {person.phone}</span>}
              {person.reportsTo && <span style={{ fontSize: 10, color: 'var(--text3)' }}>Reports to: <strong>{person.reportsTo}</strong></span>}
              {person.skills.length > 0 && (
                <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
                  {person.skills.map(s => <span key={s} style={{ ...pillStyle('#2196F3'), fontSize: 8 }}>{s}</span>)}
                </div>
              )}
            </div>
          )}
        </div>
        {children.map(child => <PersonCard key={child.id} person={child} depth={depth + 1} />)}
      </div>
    );
  };

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Network size={22} style={{ color: 'var(--brand)' }} /> Team Structure
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {people.length} people &middot; {Object.keys(deptCounts).length} departments
          </p>
        </div>
        <button onClick={() => setShowNew(!showNew)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showNew ? 'var(--bg3)' : 'var(--brand)', color: showNew ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showNew ? 'Cancel' : <><Plus size={14} /> Add Person</>}
        </button>
      </div>

      {/* Department pills */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {DEPARTMENTS.filter(d => deptCounts[d.key]).map(d => (
          <div key={d.key} style={{ ...pillStyle(d.color), fontSize: 10, padding: '3px 10px' }}>
            {d.emoji} {d.label} ({deptCounts[d.key]})
          </div>
        ))}
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 200, display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '0 12px' }}>
          <Search size={14} style={{ color: 'var(--text3)' }} />
          <input value={searchQ} onChange={e => setSearchQ(e.target.value)} placeholder="Search by name, role, or skill..."
            style={{ flex: 1, background: 'transparent', border: 'none', padding: '10px 0', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit' }} />
        </div>
        <select value={filterDept} onChange={e => setFilterDept(e.target.value)}
          style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 12px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
          <option value="all">All Departments</option>
          {DEPARTMENTS.map(d => <option key={d.key} value={d.key}>{d.emoji} {d.label}</option>)}
        </select>
        <div style={{ display: 'flex', gap: 4 }}>
          {['tree', 'list'].map(v => (
            <button key={v} onClick={() => setView(v)}
              style={{ padding: '6px 12px', borderRadius: 6, border: 'none', background: view === v ? 'var(--brand)' : 'var(--bg2)', color: view === v ? '#fff' : 'var(--text3)', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', textTransform: 'capitalize' }}>
              {v}
            </button>
          ))}
        </div>
      </div>

      {/* New Person */}
      {showNew && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>Add Team Member</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input value={name} onChange={e => setName(e.target.value)} placeholder="Full name..."
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
              <input value={role} onChange={e => setRole(e.target.value)} placeholder="Job title..."
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
              <select value={dept} onChange={e => setDept(e.target.value)}
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
                {DEPARTMENTS.map(d => <option key={d.key} value={d.key}>{d.emoji} {d.label}</option>)}
              </select>
              <input value={email} onChange={e => setEmail(e.target.value)} placeholder="Email..."
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
              <input value={reportsTo} onChange={e => setReportsTo(e.target.value)} placeholder="Reports to..."
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
              <input value={location} onChange={e => setLocation(e.target.value)} placeholder="Location..."
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
              <input value={timezone} onChange={e => setTimezone(e.target.value)} placeholder="Timezone (e.g. UTC+2)..."
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
              <input value={phone} onChange={e => setPhone(e.target.value)} placeholder="Phone..."
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            </div>
            <input value={skills} onChange={e => setSkills(e.target.value)} placeholder="Skills (comma-separated)..."
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
          </div>
          <button onClick={addPerson} disabled={!name.trim()}
            style={{ width: '100%', marginTop: 12, padding: '10px', borderRadius: 10, border: 'none', background: name.trim() ? 'var(--brand)' : 'var(--bg3)', color: name.trim() ? '#fff' : 'var(--text3)', cursor: name.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Add Person
          </button>
        </div>
      )}

      {/* Chart */}
      {filtered.length === 0 && (
        <div style={{ ...cardBase, textAlign: 'center', padding: 40 }}>
          <Network size={32} style={{ color: 'var(--text3)', margin: '0 auto 8px' }} />
          <p style={{ color: 'var(--text3)', fontSize: 13, margin: 0 }}>No team members found</p>
        </div>
      )}

      {view === 'tree' && treeData.roots.map(p => <PersonCard key={p.id} person={p} />)}

      {view === 'list' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {filtered.map(p => <PersonCard key={p.id} person={p} depth={0} />)}
        </div>
      )}
    </div>
  );
}
