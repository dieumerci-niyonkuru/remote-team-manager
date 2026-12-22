// Team Structure: the real people of the workspace, who they report to and
// which department they're in, saved on the server. Everyone can look;
// owners and admins arrange it (people can set their own job title).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Building2, ChevronDown, ChevronRight, Clock, LayoutList, MapPin, Network, Pencil, RefreshCw, Search, Trash2, UserPlus, Users, X,
} from 'lucide-react';
import { useStore } from '../store';
import { ws as wsApi, unwrapData } from '../services/api';
import { Avatar } from '../components/common/Avatar';
import { Modal } from '../components/common/Modal';
import { nameOf } from '../components/chat/chatUtils';
import { localTime } from '../components/chat/PersonCard';

const BLUE = '#1976D2';
const DARK = '#0D47A1';
const SOFT = 'rgba(25,118,210,0.08)';
const SOFT_2 = 'rgba(25,118,210,0.14)';
const RED = '#C62828';
const ROLE_LABEL = { owner: 'Owner', manager: 'Admin', developer: 'Member', viewer: 'Guest' };
const SUGGESTED_DEPARTMENTS = ['Leadership', 'Engineering', 'Product', 'Design', 'Marketing', 'Sales', 'Customer Support', 'People & HR', 'Finance', 'Operations'];

const errText = (err, fallback) => {
  const d = err?.response?.data;
  if (d?.detail) return d.detail;
  if (d?.error) return d.error;
  if (d && typeof d === 'object') {
    const v = Object.values(d).find(x => (Array.isArray(x) ? x.length : typeof x === 'string'));
    if (v) return Array.isArray(v) ? String(v[0]) : v;
  }
  return fallback;
};

const CSS = `
.oc-page { padding: clamp(16px, 2.4vw, 28px); max-width: 1400px; margin: 0 auto; }
.oc-tools { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; margin: 18px 0 16px; }
.oc-search { flex: 1; min-width: 220px; display: flex; align-items: center; gap: 8px; padding: 0 12px; height: 40px; border-radius: 10px; border: 1px solid var(--border); background: var(--bg2); }
.oc-search input { flex: 1; border: none; outline: none; background: transparent; color: var(--text); font-size: 13.5px; font-family: inherit; }
.oc-select { height: 40px; border-radius: 10px; border: 1px solid var(--border); background: var(--bg2); color: var(--text); font-size: 13.5px; font-family: inherit; padding: 0 10px; cursor: pointer; }
.oc-seg { display: inline-flex; padding: 3px; border-radius: 10px; background: var(--bg3); gap: 2px; }
.oc-seg button { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 12px; border-radius: 8px; border: none; background: transparent; color: var(--text2); font-size: 13px; font-weight: 700; font-family: inherit; cursor: pointer; }
.oc-seg button.on { background: var(--bg2); color: ${DARK}; box-shadow: 0 1px 3px rgba(13,71,161,0.15); }
.oc-btn { display: inline-flex; align-items: center; gap: 7px; height: 40px; padding: 0 16px; border-radius: 10px; border: none; background: ${BLUE}; color: #fff; font-size: 13.5px; font-weight: 700; font-family: inherit; cursor: pointer; }
.oc-btn.ghost { background: var(--bg2); color: var(--text); border: 1px solid var(--border); }
.oc-btn:disabled { opacity: 0.6; cursor: default; }
.oc-chart { overflow: auto; padding: 8px 4px 24px; border: 1px solid var(--border); border-radius: 16px; background: var(--bg); }
.oc-tree { display: inline-flex; min-width: 100%; justify-content: center; padding: 18px 12px 4px; box-sizing: border-box; }
.oc-tree ul { position: relative; display: flex; justify-content: center; margin: 0; padding: 22px 0 0; }
.oc-tree > ul { padding-top: 0; gap: 28px; }
.oc-tree li { list-style: none; position: relative; padding: 22px 7px 0; display: flex; flex-direction: column; align-items: center; }
.oc-tree > ul > li { padding-top: 0; }
.oc-tree li::before, .oc-tree li::after { content: ''; position: absolute; top: 0; right: 50%; width: 50%; height: 22px; border-top: 2px solid #90CAF9; }
.oc-tree li::after { right: auto; left: 50%; border-left: 2px solid #90CAF9; }
.oc-tree li:only-child::before, .oc-tree li:only-child::after { display: none; }
.oc-tree li:only-child { padding-top: 22px; }
.oc-tree li:only-child::after { display: block; border-top: none; left: 50%; width: 0; }
.oc-tree li:first-child::before, .oc-tree li:last-child::after { border: 0 none; }
.oc-tree li:last-child::before { border-right: 2px solid #90CAF9; border-radius: 0 8px 0 0; }
.oc-tree li:first-child::after { border-radius: 8px 0 0 0; }
.oc-tree > ul > li::before, .oc-tree > ul > li::after { display: none !important; }
.oc-tree ul ul::before { content: ''; position: absolute; top: 0; left: 50%; height: 22px; border-left: 2px solid #90CAF9; }
.oc-node { width: 210px; box-sizing: border-box; text-align: left; border: 1px solid var(--border); border-top: 3px solid ${BLUE}; border-radius: 12px; background: var(--bg2); padding: 12px; cursor: pointer; font-family: inherit; transition: box-shadow 0.15s, transform 0.15s; }
.oc-node:hover { box-shadow: 0 8px 22px rgba(13,71,161,0.14); transform: translateY(-1px); }
.oc-node-main { display: block; width: 100%; padding: 0; margin: 0; border: none; background: none; text-align: left; font: inherit; color: inherit; cursor: pointer; border-radius: 8px; }
.oc-node-main:focus-visible, .oc-fold:focus-visible { outline: 2px solid ${BLUE}; outline-offset: 3px; }
.oc-node.match { outline: 2px solid #42A5F5; outline-offset: 2px; }
.oc-node.dim { opacity: 0.45; }
.oc-chip { display: inline-flex; align-items: center; gap: 4px; max-width: 100%; font-size: 11.5px; font-weight: 700; color: ${DARK}; background: ${SOFT_2}; padding: 2px 8px; border-radius: 20px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.oc-fold { margin-top: 8px; display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 700; color: ${BLUE}; background: none; border: none; padding: 0; cursor: pointer; font-family: inherit; }
.oc-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 12px; }
.oc-table { width: 100%; border-collapse: collapse; font-size: 13.5px; }
.oc-table th { text-align: left; font-size: 11.5px; letter-spacing: 0.4px; text-transform: uppercase; color: var(--text3); padding: 10px 12px; border-bottom: 1px solid var(--border); }
.oc-table td { padding: 10px 12px; border-bottom: 1px solid var(--border); color: var(--text); vertical-align: middle; }
.oc-table tr:hover td { background: ${SOFT}; }
.oc-icon { width: 32px; height: 32px; border-radius: 8px; border: 1px solid var(--border); background: var(--bg2); color: var(--text2); display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
.oc-icon:hover { color: ${BLUE}; border-color: rgba(25,118,210,0.4); }
.oc-icon.danger:hover { color: ${RED}; border-color: rgba(198,40,40,0.4); }
.oc-field label { display: block; font-size: 12.5px; font-weight: 700; color: var(--text2); margin-bottom: 6px; }
.oc-field input, .oc-field select { width: 100%; box-sizing: border-box; height: 40px; border-radius: 9px; border: 1.5px solid var(--border); background: var(--bg); color: var(--text); padding: 0 11px; font-size: 13.5px; font-family: inherit; outline: none; }
.oc-field input:focus, .oc-field select:focus { border-color: ${BLUE}; }
@media (max-width: 700px) { .oc-hide-phone { display: none; } .oc-node { width: 180px; } }
`;

function Person({ p, size = 38 }) {
  return (
    <span style={{ position: 'relative', display: 'inline-flex', flexShrink: 0 }}>
      <Avatar user={p.user} size={size} />
      {p.online && <span title="Online" style={{ position: 'absolute', right: -1, bottom: -1, width: 11, height: 11, borderRadius: '50%', background: '#2E7D32', border: '2px solid var(--bg2)' }} />}
    </span>
  );
}

// A card on the chart: the person (opens their details) and, below, a
// separate button that folds or unfolds the people who report to them.
function Node({ p, reports, open, onToggle, onOpen, state }) {
  return (
    <div className={`oc-node${state === 'match' ? ' match' : state === 'dim' ? ' dim' : ''}`} data-org-node={p.name}>
      <button type="button" className="oc-node-main" onClick={() => onOpen(p)} aria-label={`${p.name}${p.title ? `, ${p.title}` : ''}: details`}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        <Person p={p} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 800, fontSize: 14, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</div>
          <div style={{ fontSize: 12.5, color: p.title ? 'var(--text2)' : 'var(--text3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.title || 'No job title yet'}</div>
        </div>
      </div>
      <div style={{ marginTop: 8, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {p.department && <span className="oc-chip"><Building2 size={11} /> {p.department}</span>}
        {p.role === 'owner' && <span className="oc-chip" style={{ background: SOFT, color: BLUE }}>Owner</span>}
      </div>
      </button>
      {reports > 0 && (
        <button type="button" className="oc-fold" onClick={() => onToggle(p.id)} aria-expanded={open} data-org-fold
          aria-label={`${open ? 'Hide' : 'Show'} the ${reports} ${reports === 1 ? 'person' : 'people'} who report to ${p.name}`}>
          {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />} {reports} {reports === 1 ? 'direct report' : 'direct reports'}
        </button>
      )}
    </div>
  );
}

function Tree({ p, kids, closed, onToggle, onOpen, stateOf, seen = new Set() }) {
  if (seen.has(p.id)) return null; // never loop, even on bad data
  const next = new Set(seen).add(p.id);
  const children = kids.get(p.id) || [];
  const open = !closed.has(p.id);
  return (
    <li>
      <Node p={p} reports={children.length} open={open} onToggle={onToggle} onOpen={onOpen} state={stateOf(p)} />
      {open && children.length > 0 && (
        <ul>{children.map(c => <Tree key={c.id} p={c} kids={kids} closed={closed} onToggle={onToggle} onOpen={onOpen} stateOf={stateOf} seen={next} />)}</ul>
      )}
    </li>
  );
}

export default function OrgChart() {
  const { user: me, activeWorkspace } = useStore();
  const navigate = useNavigate();
  const wid = activeWorkspace?.id;
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState(() => { try { return localStorage.getItem('rtm-org-view') || 'chart'; } catch { return 'chart'; } });
  const [q, setQ] = useState('');
  const [dept, setDept] = useState('all');
  const [closed, setClosed] = useState(() => new Set());
  const [viewing, setViewing] = useState(null); // person in the details dialog
  const [editing, setEditing] = useState(null); // {person, title, department, managerId, role}
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!wid) { setLoading(false); return; }
    setLoading(true);
    setFailed(false);
    try {
      const res = await wsApi.members(wid);
      setMembers(unwrapData(res) || []);
    } catch { setFailed(true); }
    finally { setLoading(false); }
  }, [wid]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { try { localStorage.setItem('rtm-org-view', view); } catch { /* private mode */ } }, [view]);

  const myRole = members.find(m => m.user?.id === me?.id)?.role;
  const canArrange = myRole === 'owner' || myRole === 'manager';

  const people = useMemo(() => members.filter(m => m.user).map(m => ({
    id: m.user.id, role: m.role, title: m.job_title || '', department: m.department || '', managerId: m.reports_to || null,
    user: m.user, online: !!m.is_online, name: nameOf(m.user),
  })).sort((a, b) => a.name.localeCompare(b.name)), [members]);
  const byId = useMemo(() => new Map(people.map(p => [p.id, p])), [people]);
  const kids = useMemo(() => {
    const map = new Map();
    people.forEach(p => {
      if (p.managerId && p.managerId !== p.id && byId.has(p.managerId)) map.set(p.managerId, [...(map.get(p.managerId) || []), p]);
    });
    return map;
  }, [people, byId]);
  const tops = people.filter(p => !(p.managerId && byId.has(p.managerId)));
  const roots = tops.filter(p => kids.has(p.id) || p.role === 'owner')
    .sort((a, b) => (a.role === 'owner' ? -1 : 0) - (b.role === 'owner' ? -1 : 0) || a.name.localeCompare(b.name));
  const unplaced = tops.filter(p => !kids.has(p.id) && p.role !== 'owner');
  const departments = useMemo(() => [...new Set(people.map(p => p.department).filter(Boolean))].sort(), [people]);

  const words = q.trim().toLowerCase();
  const matches = p => (!words || [p.name, p.title, p.department, p.user?.headline, p.user?.location].some(v => (v || '').toLowerCase().includes(words)))
    && (dept === 'all' || (dept === 'none' ? !p.department : p.department === dept));
  const filtering = !!words || dept !== 'all';
  const stateOf = p => (!filtering ? '' : matches(p) ? 'match' : 'dim');
  const shown = people.filter(matches);

  // Everyone below someone: they can't become that person's manager.
  const below = id => {
    const out = new Set();
    const walk = x => (kids.get(x) || []).forEach(c => { if (!out.has(c.id)) { out.add(c.id); walk(c.id); } });
    walk(id);
    return out;
  };

  const toggle = id => setClosed(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const startEdit = p => { setViewing(null); setEditing({ person: p, title: p.title, department: p.department, managerId: p.managerId ? String(p.managerId) : '', role: p.role }); };

  const saveEdit = async () => {
    const { person, title, department, managerId, role } = editing;
    const body = { job_title: title.trim(), department: department.trim() };
    if (canArrange) body.reports_to = managerId ? Number(managerId) : null;
    if (myRole === 'owner' && person.role !== 'owner' && person.id !== me?.id && role !== person.role) body.role = role;
    setBusy(true);
    try {
      await wsApi.updateMember(wid, person.id, body);
      toast.success(`${person.name}'s place is saved.`);
      setEditing(null);
      load();
    } catch (err) { toast.error(errText(err, "Couldn't save that.")); }
    finally { setBusy(false); }
  };

  const remove = async () => {
    const p = removing;
    setBusy(true);
    try {
      await wsApi.removeMember(wid, p.id);
      toast.success(`${p.name} was removed from ${activeWorkspace?.name || 'the workspace'}.`);
      setRemoving(null);
      setEditing(null);
      setViewing(null);
      load();
    } catch (err) { toast.error(errText(err, "Couldn't remove them.")); }
    finally { setBusy(false); }
  };

  // One click for a new team: everyone not placed reports to the owner.
  const placeUnderOwner = async () => {
    const owner = people.find(p => p.role === 'owner');
    if (!owner) return;
    setBusy(true);
    try {
      for (const p of unplaced) await wsApi.updateMember(wid, p.id, { reports_to: owner.id }); // eslint-disable-line no-await-in-loop
      toast.success(`Everyone now reports to ${owner.name}. Change anyone with Edit.`);
      load();
    } catch (err) { toast.error(errText(err, "Couldn't place everyone.")); load(); }
    finally { setBusy(false); }
  };

  const canRemove = p => p.id !== me?.id && p.role !== 'owner' && (myRole === 'owner' || (myRole === 'manager' && (p.role === 'developer' || p.role === 'viewer')));
  const canEdit = p => canArrange || p.id === me?.id;

  if (!wid) {
    return <div className="oc-page"><style>{CSS}</style><h1 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text)' }}>Team Structure</h1><p style={{ color: 'var(--text2)' }}>Choose or create a workspace to see its structure.</p></div>;
  }

  const personCard = p => (
    <button key={p.id} type="button" className={`oc-node${stateOf(p) === 'dim' ? ' dim' : ''}`} style={{ width: '100%' }} onClick={() => setViewing(p)} data-org-unplaced={p.name}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        <Person p={p} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 800, fontSize: 14, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</div>
          <div style={{ fontSize: 12.5, color: 'var(--text3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.title || ROLE_LABEL[p.role] || 'Member'}</div>
        </div>
      </div>
    </button>
  );

  return (
    <div className="oc-page" data-org-page>
      <style>{CSS}</style>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 240 }}>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ width: 38, height: 38, borderRadius: 10, background: SOFT_2, color: DARK, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Network size={20} /></span>
            Team Structure
          </h1>
          <p style={{ margin: '8px 0 0', color: 'var(--text2)', fontSize: 14, lineHeight: 1.5, maxWidth: 680 }}>
            Who works on what, who reports to whom, and how departments fit together. {canArrange ? 'You can arrange it: open anyone to set their title, department and manager.' : 'Owners and admins arrange it; you can set your own job title.'}
          </p>
          <div style={{ marginTop: 6, fontSize: 13, color: 'var(--text3)' }} data-org-summary>
            {people.length} {people.length === 1 ? 'person' : 'people'} · {departments.length} {departments.length === 1 ? 'department' : 'departments'} · {people.length - unplaced.length} on the chart
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="oc-btn ghost" onClick={load} title="Refresh" aria-label="Refresh"><RefreshCw size={15} /></button>
          {canArrange && <button type="button" className="oc-btn" onClick={() => navigate('/invitations')} data-org-invite><UserPlus size={16} /> Invite someone</button>}
        </div>
      </div>

      <div className="oc-tools">
        <label className="oc-search"><Search size={15} style={{ color: 'var(--text3)' }} />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by name, title, department or place" aria-label="Search people" data-org-search />
          {q && <button type="button" onClick={() => setQ('')} aria-label="Clear search" style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', display: 'flex' }}><X size={15} /></button>}
        </label>
        <select className="oc-select" value={dept} onChange={e => setDept(e.target.value)} aria-label="Department" data-org-dept>
          <option value="all">All departments</option>
          {departments.map(d => <option key={d} value={d}>{d}</option>)}
          <option value="none">No department</option>
        </select>
        <div className="oc-seg" role="tablist" aria-label="View">
          {[['chart', 'Chart', Network], ['list', 'List', LayoutList], ['departments', 'Departments', Building2]].map(([k, label, Icon]) => (
            <button key={k} type="button" role="tab" aria-selected={view === k} className={view === k ? 'on' : ''} onClick={() => setView(k)} data-org-view={k}><Icon size={15} /> <span className="oc-hide-phone">{label}</span></button>
          ))}
        </div>
      </div>

      {loading ? (
        <div style={{ padding: 40, textAlign: 'center', color: 'var(--text3)' }}>Loading the team…</div>
      ) : failed ? (
        <div style={{ padding: 30, textAlign: 'center', color: 'var(--text2)' }}>Couldn't load the team. <button type="button" className="oc-btn ghost" onClick={load} style={{ marginLeft: 8 }}>Try again</button></div>
      ) : view === 'chart' ? (
        <>
          {roots.length > 0 ? (
            <div className="oc-chart" data-org-chart>
              <div className="oc-tree"><ul>{roots.map(r => <Tree key={r.id} p={r} kids={kids} closed={closed} onToggle={toggle} onOpen={setViewing} stateOf={stateOf} />)}</ul></div>
            </div>
          ) : null}
          {unplaced.length > 0 && (
            <section style={{ marginTop: 20 }} data-org-unplaced-section>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
                <h2 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: 'var(--text)' }}>Not on the chart yet ({unplaced.length})</h2>
                <span style={{ fontSize: 13, color: 'var(--text3)' }}>{canArrange ? 'Open someone and choose who they report to.' : 'An owner or admin can place them.'}</span>
                {canArrange && people.some(p => p.role === 'owner') && (
                  <button type="button" className="oc-btn ghost" style={{ height: 34, marginLeft: 'auto' }} disabled={busy} onClick={placeUnderOwner} data-org-place-all>
                    Put everyone under {people.find(p => p.role === 'owner')?.name}
                  </button>
                )}
              </div>
              <div className="oc-grid">{unplaced.map(personCard)}</div>
            </section>
          )}
        </>
      ) : view === 'list' ? (
        <div style={{ overflowX: 'auto', border: '1px solid var(--border)', borderRadius: 14, background: 'var(--bg2)' }}>
          <table className="oc-table" data-org-list>
            <thead><tr><th>Person</th><th>Job title</th><th className="oc-hide-phone">Department</th><th className="oc-hide-phone">Reports to</th><th className="oc-hide-phone">Local time</th><th>Role</th><th aria-label="Actions" /></tr></thead>
            <tbody>
              {shown.map(p => {
                const when = localTime(p.user?.timezone);
                return (
                  <tr key={p.id} data-org-row={p.name}>
                    <td><button type="button" onClick={() => setViewing(p)} style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit', color: 'var(--text)', textAlign: 'left' }}><Person p={p} size={32} /><span><span style={{ fontWeight: 700, display: 'block' }}>{p.name}</span>{p.user?.headline && <span style={{ fontSize: 12, color: 'var(--text3)' }}>{p.user.headline}</span>}</span></button></td>
                    <td style={{ color: p.title ? 'var(--text)' : 'var(--text3)' }}>{p.title || '—'}</td>
                    <td className="oc-hide-phone">{p.department ? <span className="oc-chip">{p.department}</span> : <span style={{ color: 'var(--text3)' }}>—</span>}</td>
                    <td className="oc-hide-phone">{byId.get(p.managerId)?.name || <span style={{ color: 'var(--text3)' }}>—</span>}</td>
                    <td className="oc-hide-phone" style={{ color: 'var(--text2)' }}>{when ? when.time : '—'}</td>
                    <td>{ROLE_LABEL[p.role] || 'Member'}</td>
                    <td style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
                      {canEdit(p) && <button type="button" className="oc-icon" title={`Edit ${p.name}`} aria-label={`Edit ${p.name}`} onClick={() => startEdit(p)} data-org-edit={p.name}><Pencil size={14} /></button>}
                      {canRemove(p) && <button type="button" className="oc-icon danger" title={`Remove ${p.name}`} aria-label={`Remove ${p.name} from the workspace`} onClick={() => setRemoving(p)} style={{ marginLeft: 6 }} data-org-remove={p.name}><Trash2 size={14} /></button>}
                    </td>
                  </tr>
                );
              })}
              {!shown.length && <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--text3)', padding: 26 }}>No one matches that.</td></tr>}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="oc-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }} data-org-departments>
          {[...departments, ''].map(d => {
            const group = people.filter(p => p.department === d && matches(p));
            if (!group.length) return null;
            const head = group.find(p => !p.managerId || byId.get(p.managerId)?.department !== d) || group[0];
            return (
              <section key={d || 'none'} style={{ border: '1px solid var(--border)', borderRadius: 14, background: 'var(--bg2)', padding: 14 }} data-org-department={d || 'No department'}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 30, height: 30, borderRadius: 8, background: SOFT_2, color: DARK, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Building2 size={15} /></span>
                  <div style={{ flex: 1, fontWeight: 800, color: 'var(--text)' }}>{d || 'No department'}</div>
                  <span style={{ fontSize: 12.5, color: 'var(--text3)', fontWeight: 700 }}><Users size={13} style={{ verticalAlign: -2 }} /> {group.length}</span>
                </div>
                {d && head && <div style={{ fontSize: 12.5, color: 'var(--text3)', margin: '8px 0 4px' }}>Led by <strong style={{ color: 'var(--text)' }}>{head.name}</strong></div>}
                <div style={{ display: 'grid', gap: 6, marginTop: 8 }}>
                  {group.map(p => (
                    <button key={p.id} type="button" onClick={() => setViewing(p)} style={{ display: 'flex', alignItems: 'center', gap: 9, padding: 6, borderRadius: 9, border: 'none', background: 'transparent', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>
                      <Person p={p} size={28} />
                      <span style={{ minWidth: 0 }}><span style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: 'var(--text)' }}>{p.name}</span><span style={{ fontSize: 12, color: 'var(--text3)' }}>{p.title || ROLE_LABEL[p.role]}</span></span>
                    </button>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Someone's details */}
      <Modal isOpen={!!viewing} onClose={() => setViewing(null)} title={viewing?.name || ''} size="sm">
        {viewing && (() => {
          const p = viewing;
          const when = localTime(p.user?.timezone);
          const manager = byId.get(p.managerId);
          const reports = kids.get(p.id) || [];
          return (
            <div data-org-details={p.name}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <Person p={p} size={56} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 800, fontSize: 16, color: 'var(--text)' }}>{p.name}</div>
                  <div style={{ fontSize: 13.5, color: 'var(--text2)' }}>{p.title || 'No job title yet'}</div>
                  <div style={{ fontSize: 12.5, color: p.online ? '#2E7D32' : 'var(--text3)', fontWeight: 700 }}>{p.online ? 'Online now' : 'Offline'} · {ROLE_LABEL[p.role]}</div>
                </div>
              </div>
              {p.user?.headline && <p style={{ margin: '12px 0 0', fontSize: 13.5, color: 'var(--text)' }}>{p.user.headline}</p>}
              {p.user?.bio && <p style={{ margin: '8px 0 0', fontSize: 13, color: 'var(--text2)', whiteSpace: 'pre-line' }}>{p.user.bio}</p>}
              <div style={{ display: 'grid', gap: 8, marginTop: 14, fontSize: 13.5, color: 'var(--text2)' }}>
                <div><Building2 size={14} style={{ verticalAlign: -2 }} /> {p.department || 'No department'}</div>
                <div><Network size={14} style={{ verticalAlign: -2 }} /> Reports to {manager ? <strong style={{ color: 'var(--text)' }}>{manager.name}</strong> : 'nobody'}{reports.length ? ` · ${reports.length} ${reports.length === 1 ? 'person reports' : 'people report'} to ${p.name.split(' ')[0]}` : ''}</div>
                {p.user?.location && <div><MapPin size={14} style={{ verticalAlign: -2 }} /> {p.user.location}</div>}
                {when && <div><Clock size={14} style={{ verticalAlign: -2 }} /> {when.time} local time{when.gap ? ` · ${when.gap}` : ''}</div>}
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 18, flexWrap: 'wrap' }}>
                {canEdit(p) && <button type="button" className="oc-btn" onClick={() => startEdit(p)} data-org-details-edit><Pencil size={15} /> {canArrange ? 'Edit place' : 'Edit my title'}</button>}
                {canRemove(p) && <button type="button" className="oc-btn ghost" style={{ color: RED }} onClick={() => setRemoving(p)} data-org-details-remove><Trash2 size={15} /> Remove from workspace</button>}
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Edit someone's place */}
      <Modal isOpen={!!editing} onClose={() => setEditing(null)} title={editing ? `${editing.person.name}'s place` : ''} size="sm">
        {editing && (() => {
          const p = editing.person;
          const blocked = below(p.id);
          const managers = people.filter(x => x.id !== p.id && !blocked.has(x.id));
          return (
            <form onSubmit={e => { e.preventDefault(); saveEdit(); }} style={{ display: 'grid', gap: 14 }} data-org-form>
              <div className="oc-field">
                <label htmlFor="oc-title">Job title</label>
                <input id="oc-title" value={editing.title} maxLength={120} onChange={e => setEditing(s => ({ ...s, title: e.target.value }))} placeholder="Like Product designer" />
              </div>
              {canArrange && (
                <>
                  <div className="oc-field">
                    <label htmlFor="oc-dept">Department</label>
                    <input id="oc-dept" list="oc-dept-list" value={editing.department} maxLength={80} onChange={e => setEditing(s => ({ ...s, department: e.target.value }))} placeholder="Like Engineering" />
                    <datalist id="oc-dept-list">{[...new Set([...departments, ...SUGGESTED_DEPARTMENTS])].map(d => <option key={d} value={d} />)}</datalist>
                  </div>
                  <div className="oc-field">
                    <label htmlFor="oc-manager">Reports to</label>
                    <select id="oc-manager" value={editing.managerId} onChange={e => setEditing(s => ({ ...s, managerId: e.target.value }))}>
                      <option value="">Nobody (top of the chart)</option>
                      {managers.map(x => <option key={x.id} value={x.id}>{x.name}{x.title ? ` · ${x.title}` : ''}</option>)}
                    </select>
                    {blocked.size > 0 && <span style={{ fontSize: 12, color: 'var(--text3)', display: 'block', marginTop: 5 }}>People who report to {p.name.split(' ')[0]} aren't listed, so the chart can't loop.</span>}
                  </div>
                  {myRole === 'owner' && p.role !== 'owner' && p.id !== me?.id && (
                    <div className="oc-field">
                      <label htmlFor="oc-role">Role in the workspace</label>
                      <select id="oc-role" value={editing.role} onChange={e => setEditing(s => ({ ...s, role: e.target.value }))}>
                        <option value="manager">Admin: can manage people and settings</option>
                        <option value="developer">Member: works on projects and chats</option>
                        <option value="viewer">Guest: can look, with limited changes</option>
                      </select>
                    </div>
                  )}
                </>
              )}
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                {canRemove(p) && <button type="button" className="oc-btn ghost" style={{ color: RED }} onClick={() => setRemoving(p)}><Trash2 size={15} /> Remove</button>}
                <span style={{ flex: 1 }} />
                <button type="button" className="oc-btn ghost" onClick={() => setEditing(null)}>Cancel</button>
                <button type="submit" className="oc-btn" disabled={busy} data-org-save>{busy ? 'Saving…' : 'Save'}</button>
              </div>
            </form>
          );
        })()}
      </Modal>

      {/* Remove from the workspace */}
      <Modal isOpen={!!removing} onClose={() => setRemoving(null)} title={removing ? `Remove ${removing.name}?` : ''} size="sm">
        {removing && (
          <div data-org-confirm>
            <p style={{ margin: 0, fontSize: 14, color: 'var(--text)', lineHeight: 1.55 }}>
              {removing.name} will lose access to {activeWorkspace?.name || 'this workspace'}: its projects, chats and files. {(kids.get(removing.id) || []).length > 0 ? `The people who report to them will report to ${byId.get(removing.managerId)?.name || 'nobody'} instead.` : ''}
            </p>
            <p style={{ margin: '10px 0 0', fontSize: 13, color: 'var(--text3)' }}>Their account stays; you can invite them again later.</p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 18 }}>
              <button type="button" className="oc-btn ghost" onClick={() => setRemoving(null)}>Cancel</button>
              <button type="button" className="oc-btn" style={{ background: RED }} disabled={busy} onClick={remove} data-org-confirm-remove>{busy ? 'Removing…' : 'Remove'}</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
