// Team Members: everyone in the workspace, from the server. Titles and
// departments come from Team Structure; headline, bio, place and local time
// come from each person's own profile; task counts from the task list.
// Owners and admins manage people here; anyone can set their own job title.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertTriangle, BellOff, Building2, CalendarDays, CheckCircle2, Clock, LayoutGrid, LayoutList, Mail, MapPin, MessageSquare,
  Network, Pencil, RefreshCw, Search, Trash2, UserPlus, Users, X,
} from 'lucide-react';
import { useStore, usePresenceStore } from '../store';
import useLinkParam from '../hooks/useLinkParam';
import { ws, task, unwrapData } from '../services/api';
import { Avatar } from '../components/common/Avatar';
import { Modal } from '../components/common/Modal';
import { nameOf } from '../components/chat/chatUtils';
import { localTime } from '../components/chat/PersonCard';
import { PRESENCE_LABEL, hoursText, mergePresence, statusIcon, whenText } from '../utils/status';

const BLUE = '#1976D2';
const DARK = '#0D47A1';
const SOFT = 'rgba(25,118,210,0.08)';
const SOFT_2 = 'rgba(25,118,210,0.14)';
const RED = '#C62828';
const GREEN = '#2E7D32';
const presenceColor = state => (state === 'online' ? GREEN : state === 'away' ? 'var(--text2)' : 'var(--text3)');

const ROLE_LABEL = { owner: 'Owner', manager: 'Admin', developer: 'Member', viewer: 'Guest' };
const ROLE_ABOUT = {
  owner: 'Can do everything, including deleting the workspace.',
  manager: 'Manages people, projects and settings.',
  developer: 'Creates and edits projects, tasks and documents.',
  viewer: 'Sees the work and comments, but can’t change it.',
};
const ROLE_ORDER = { owner: 0, manager: 1, developer: 2, viewer: 3 };
const DONE = new Set(['done', 'completed']);

const errText = (err, fallback) => {
  const d = err?.response?.data;
  if (d?.detail) return d.detail;
  if (d?.error) return d.error;
  return err?.friendlyMessage || fallback;
};

const CSS = `
.tm-page { padding: clamp(16px, 2.4vw, 28px); max-width: 1400px; margin: 0 auto; }
.tm-btn { display: inline-flex; align-items: center; gap: 7px; height: 40px; padding: 0 16px; border-radius: 10px; border: none; background: ${BLUE}; color: #fff; font-size: 13.5px; font-weight: 700; font-family: inherit; cursor: pointer; text-decoration: none; }
.tm-btn.ghost { background: var(--bg2); color: var(--text); border: 1px solid var(--border); }
.tm-btn.small { height: 34px; padding: 0 12px; font-size: 13px; }
.tm-btn:disabled { opacity: 0.6; cursor: default; }
.tm-tools { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; margin: 18px 0 14px; }
.tm-search { flex: 1; min-width: 220px; display: flex; align-items: center; gap: 8px; padding: 0 12px; height: 40px; border-radius: 10px; border: 1px solid var(--border); background: var(--bg2); }
.tm-search input { flex: 1; min-width: 0; border: none; outline: none; background: transparent; color: var(--text); font-size: 13.5px; font-family: inherit; }
.tm-select { height: 40px; border-radius: 10px; border: 1px solid var(--border); background: var(--bg2); color: var(--text); font-size: 13.5px; font-family: inherit; padding: 0 10px; cursor: pointer; }
.tm-seg { display: inline-flex; padding: 3px; border-radius: 10px; background: var(--bg3); gap: 2px; }
.tm-seg button { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 12px; border-radius: 8px; border: none; background: transparent; color: var(--text2); font-size: 13px; font-weight: 700; font-family: inherit; cursor: pointer; }
.tm-seg button.on { background: var(--bg2); color: ${DARK}; box-shadow: 0 1px 3px rgba(13,71,161,0.15); }
.tm-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.tm-stat { border: 1px solid var(--border); border-radius: 14px; background: var(--bg2); padding: 14px 16px; }
.tm-stat b { display: block; font-size: 22px; font-weight: 800; color: var(--text); line-height: 1.1; }
.tm-stat span { font-size: 12.5px; color: var(--text3); font-weight: 600; }
.tm-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px; margin-top: 16px; }
.tm-card { text-align: left; border: 1px solid var(--border); border-radius: 14px; background: var(--bg2); padding: 16px; cursor: pointer; font-family: inherit; color: inherit; display: flex; flex-direction: column; gap: 10px; transition: border-color .15s, box-shadow .15s, transform .15s; }
.tm-card:hover, .tm-card:focus-visible { border-color: rgba(25,118,210,0.45); box-shadow: 0 8px 22px rgba(13,71,161,0.12); transform: translateY(-1px); outline: none; }
.tm-chip { display: inline-flex; align-items: center; gap: 4px; max-width: 100%; font-size: 11.5px; font-weight: 700; color: ${DARK}; background: ${SOFT_2}; padding: 2px 8px; border-radius: 20px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tm-chip.plain { color: var(--text2); background: var(--bg3); }
.tm-bar { height: 5px; border-radius: 3px; background: var(--bg3); overflow: hidden; }
.tm-bar > i { display: block; height: 100%; border-radius: 3px; background: ${BLUE}; }
.tm-table { width: 100%; border-collapse: collapse; font-size: 13.5px; }
.tm-table th { text-align: left; font-size: 11.5px; letter-spacing: 0.4px; text-transform: uppercase; color: var(--text3); padding: 10px 12px; border-bottom: 1px solid var(--border); white-space: nowrap; }
.tm-table td { padding: 10px 12px; border-bottom: 1px solid var(--border); color: var(--text); vertical-align: middle; }
.tm-table tr { cursor: pointer; }
.tm-table tr:hover td { background: ${SOFT}; }
.tm-field label { display: block; font-size: 12.5px; font-weight: 700; color: var(--text2); margin-bottom: 6px; }
.tm-field input, .tm-field select { width: 100%; box-sizing: border-box; height: 40px; border-radius: 9px; border: 1.5px solid var(--border); background: var(--bg); color: var(--text); padding: 0 11px; font-size: 13.5px; font-family: inherit; outline: none; }
.tm-field input:focus, .tm-field select:focus { border-color: ${BLUE}; }
.tm-row { display: flex; align-items: center; gap: 8px; font-size: 13.5px; color: var(--text2); }
.tm-row svg { flex-shrink: 0; color: var(--text3); }
@media (max-width: 860px) { .tm-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 700px) { .tm-hide-phone { display: none; } .tm-seg button span { display: none; } }
`;

function PersonFace({ p, size = 44 }) {
  return <Avatar user={p.user} size={size} status={p.state === 'away' ? 'away' : p.online ? 'online' : 'offline'} />;
}

// "In a meeting · until 3:30 PM", with its icon.
function StatusLine({ presence, big = false }) {
  const Icon = statusIcon(presence.status_icon);
  return (
    <div className="tm-row" data-team-status style={{ fontSize: big ? 13.5 : 12.5, color: 'var(--text)', minWidth: 0 }}>
      <Icon size={big ? 15 : 13} style={{ color: BLUE }} />
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: big ? 'normal' : 'nowrap', fontWeight: 600 }}>{presence.status_text}</span>
      {big && presence.status_expires_at && <span style={{ color: 'var(--text3)', whiteSpace: 'nowrap' }}>· until {whenText(presence.status_expires_at)}</span>}
    </div>
  );
}

function TaskLine({ p }) {
  if (!p.tasks) return <span style={{ fontSize: 12.5, color: 'var(--text3)' }}>No tasks yet</span>;
  return (
    <span style={{ fontSize: 12.5, color: 'var(--text2)' }}>
      {p.open} open · {p.done} done{p.overdue > 0 && <span style={{ color: RED, fontWeight: 700 }}> · {p.overdue} overdue</span>}
    </span>
  );
}

export default function Team() {
  const { activeWorkspace, user: me } = useStore();
  const presenceUsers = usePresenceStore(s => s.onlineUsers);
  const navigate = useNavigate();
  const wid = activeWorkspace?.id;
  const [members, setMembers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [dept, setDept] = useState('all');
  const [view, setView] = useState(() => { try { return localStorage.getItem('rtm-team-view') || 'grid'; } catch { return 'grid'; } });
  const [viewingId, setViewingId] = useState(null);
  const [editing, setEditing] = useState(null); // {person, title, department, role}
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!wid) { setLoading(false); return; }
    setLoading(true);
    setFailed(false);
    const [memRes, taskRes] = await Promise.allSettled([ws.members(wid), task.list(wid, undefined, {})]);
    if (memRes.status === 'fulfilled') setMembers(unwrapData(memRes.value) || []);
    else setFailed(true);
    if (taskRes.status === 'fulfilled') { const list = unwrapData(taskRes.value); setTasks(Array.isArray(list) ? list : []); }
    setLoading(false);
  }, [wid]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { try { localStorage.setItem('rtm-team-view', view); } catch { /* private mode */ } }, [view]);

  const myRole = members.find(m => m.user?.id === me?.id)?.role;
  const isArranger = myRole === 'owner' || myRole === 'manager';

  const people = useMemo(() => {
    const now = Date.now();
    const live = new Map((presenceUsers || []).map(u => [u.id, u]));
    return members.filter(m => m.user).map(m => {
      const presence = mergePresence(m, live);
      const state = presence.status || 'offline';
      const mine = tasks.filter(t => (t.assigned_to ?? t.assignee) === m.user.id);
      const done = mine.filter(t => DONE.has(t.status)).length;
      const overdue = mine.filter(t => !DONE.has(t.status) && t.due_date && new Date(t.due_date).getTime() < now).length;
      return {
        id: m.user.id, user: m.user, name: nameOf(m.user), role: m.role, presence, state, online: state !== 'offline',
        title: m.job_title || '', department: m.department || '', managerId: m.reports_to || null,
        tasks: mine.length, done, open: mine.length - done, overdue,
        rate: mine.length ? Math.round((done / mine.length) * 100) : 0,
      };
    }).sort((a, b) => (ROLE_ORDER[a.role] ?? 9) - (ROLE_ORDER[b.role] ?? 9) || a.name.localeCompare(b.name));
  }, [members, tasks, presenceUsers]);
  const byId = useMemo(() => new Map(people.map(p => [p.id, p])), [people]);
  const departments = useMemo(() => [...new Set(people.map(p => p.department).filter(Boolean))].sort(), [people]);
  const viewing = viewingId ? byId.get(viewingId) : null;

  // /team?member=7 (links from search) opens that person.
  const [linked, setLinked] = useState(null);
  useLinkParam('member', v => setLinked(Number(v)));
  useEffect(() => {
    if (!linked || loading) return;
    if (byId.has(linked)) setViewingId(linked);
    else toast.error('That person isn’t in this workspace any more.');
    setLinked(null);
  }, [linked, loading, byId]);

  const words = q.trim().toLowerCase();
  const shown = people.filter(p =>
    (!words || [p.name, p.title, p.department, p.user.headline, p.user.location, ROLE_LABEL[p.role]].some(v => (v || '').toLowerCase().includes(words)))
    && (roleFilter === 'all' || p.role === roleFilter)
    && (dept === 'all' || (dept === 'none' ? !p.department : p.department === dept)));

  const onlineCount = people.filter(p => p.online).length;
  const openCount = people.reduce((n, p) => n + p.open, 0);
  const overdueCount = people.reduce((n, p) => n + p.overdue, 0);

  const canEdit = p => isArranger || p.id === me?.id;
  const canChangeRole = p => myRole === 'owner' && p.role !== 'owner' && p.id !== me?.id;
  const canRemove = p => p.id !== me?.id && p.role !== 'owner'
    && (myRole === 'owner' || (myRole === 'manager' && (p.role === 'developer' || p.role === 'viewer')));

  const startEdit = p => { setViewingId(null); setEditing({ person: p, title: p.title, department: p.department, role: p.role }); };

  const saveEdit = async () => {
    const { person, title, department, role } = editing;
    const body = { job_title: title.trim() };
    if (isArranger) body.department = department.trim();
    if (canChangeRole(person) && role !== person.role) body.role = role;
    setBusy(true);
    try {
      await ws.updateMember(wid, person.id, body);
      toast.success(person.id === me?.id ? 'Your details are saved.' : `${person.name}'s details are saved.`);
      setEditing(null);
      load();
    } catch (err) { toast.error(errText(err, 'Couldn’t save that.')); }
    finally { setBusy(false); }
  };

  const remove = async () => {
    const p = removing;
    setBusy(true);
    try {
      await ws.removeMember(wid, p.id);
      toast.success(`${p.name} was removed from ${activeWorkspace?.name || 'the workspace'}.`);
      setRemoving(null);
      setViewingId(null);
      load();
    } catch (err) { toast.error(errText(err, 'Couldn’t remove them.')); }
    finally { setBusy(false); }
  };

  if (!wid) {
    return <div className="tm-page"><style>{CSS}</style><h1 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text)' }}>Team Members</h1><p style={{ color: 'var(--text2)' }}>Choose or create a workspace to see its people.</p></div>;
  }

  const filtering = !!words || roleFilter !== 'all' || dept !== 'all';

  return (
    <div className="tm-page" data-team-page>
      <style>{CSS}</style>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 240 }}>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ width: 38, height: 38, borderRadius: 10, background: SOFT_2, color: DARK, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Users size={20} /></span>
            Team Members
          </h1>
          <p style={{ margin: '8px 0 0', color: 'var(--text2)', fontSize: 14, lineHeight: 1.5, maxWidth: 680 }}>
            Everyone in {activeWorkspace?.name || 'this workspace'}: what they do, when they’re around, and what they’re working on. Open anyone to message them or see more.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="tm-btn ghost" onClick={load} title="Refresh" aria-label="Refresh"><RefreshCw size={15} /></button>
          <button type="button" className="tm-btn ghost" onClick={() => navigate('/org-chart')} data-team-structure><Network size={15} /> Team Structure</button>
          {isArranger && <button type="button" className="tm-btn" onClick={() => navigate('/invitations')} data-team-invite><UserPlus size={16} /> Invite people</button>}
        </div>
      </div>

      {!loading && !failed && people.length > 0 && (
        <div className="tm-stats" style={{ marginTop: 18 }} data-team-stats>
          <div className="tm-stat"><b>{people.length}</b><span>{people.length === 1 ? 'Person' : 'People'}</span></div>
          <div className="tm-stat"><b style={{ color: onlineCount ? GREEN : 'var(--text)' }}>{onlineCount}</b><span>Online now</span></div>
          <div className="tm-stat"><b>{openCount}</b><span>Open tasks</span></div>
          <div className="tm-stat"><b style={{ color: overdueCount ? RED : 'var(--text)' }}>{overdueCount}</b><span>Overdue tasks</span></div>
        </div>
      )}

      <div className="tm-tools">
        <label className="tm-search"><Search size={15} style={{ color: 'var(--text3)' }} />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by name, title, department or place" aria-label="Search people" data-team-search />
          {q && <button type="button" onClick={() => setQ('')} aria-label="Clear search" style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', display: 'flex' }}><X size={15} /></button>}
        </label>
        <select className="tm-select" value={roleFilter} onChange={e => setRoleFilter(e.target.value)} aria-label="Role" data-team-role-filter>
          <option value="all">All roles</option>
          {Object.entries(ROLE_LABEL).map(([k, label]) => <option key={k} value={k}>{label}s</option>)}
        </select>
        {departments.length > 0 && (
          <select className="tm-select" value={dept} onChange={e => setDept(e.target.value)} aria-label="Department" data-team-dept>
            <option value="all">All departments</option>
            {departments.map(d => <option key={d} value={d}>{d}</option>)}
            <option value="none">No department</option>
          </select>
        )}
        <div className="tm-seg" role="tablist" aria-label="View">
          {[['grid', 'Cards', LayoutGrid], ['list', 'List', LayoutList]].map(([k, label, Icon]) => (
            <button key={k} type="button" role="tab" aria-selected={view === k} className={view === k ? 'on' : ''} onClick={() => setView(k)} data-team-view={k}><Icon size={15} /> <span>{label}</span></button>
          ))}
        </div>
      </div>

      {loading ? (
        <div style={{ padding: 40, textAlign: 'center', color: 'var(--text3)' }}>Loading the team…</div>
      ) : failed ? (
        <div style={{ padding: 30, textAlign: 'center', color: 'var(--text2)' }}>Couldn’t load the team. <button type="button" className="tm-btn ghost small" onClick={load} style={{ marginLeft: 8 }}>Try again</button></div>
      ) : !shown.length ? (
        <div style={{ padding: 40, textAlign: 'center', color: 'var(--text2)', border: '1px dashed var(--border)', borderRadius: 14, marginTop: 16 }} data-team-empty>
          {filtering ? 'No one matches that.' : 'No one here yet.'}
          {filtering && <div><button type="button" className="tm-btn ghost small" style={{ marginTop: 12 }} onClick={() => { setQ(''); setRoleFilter('all'); setDept('all'); }}>Show everyone</button></div>}
        </div>
      ) : view === 'grid' ? (
        <div className="tm-grid" data-team-grid>
          {shown.map(p => {
            const when = localTime(p.user.timezone);
            return (
              <button key={p.id} type="button" className="tm-card" onClick={() => setViewingId(p.id)} data-team-card={p.name}>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center', width: '100%' }}>
                  <PersonFace p={p} />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 800, fontSize: 14.5, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}{p.id === me?.id ? ' (you)' : ''}</div>
                    <div style={{ fontSize: 12.5, color: p.title || p.user.headline ? 'var(--text2)' : 'var(--text3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.title || p.user.headline || 'No job title yet'}</div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <span className={`tm-chip${p.role === 'owner' || p.role === 'manager' ? '' : ' plain'}`}>{ROLE_LABEL[p.role] || 'Member'}</span>
                  {p.department && <span className="tm-chip plain"><Building2 size={11} /> {p.department}</span>}
                </div>
                {p.presence?.status_text && <StatusLine presence={p.presence} />}
                <div className="tm-row" style={{ fontSize: 12.5 }}>
                  <Clock size={13} />
                  <span style={{ color: presenceColor(p.state), fontWeight: 700 }} data-team-presence={p.state}>{PRESENCE_LABEL[p.state]}</span>
                  {when && <span>· {when.time} their time</span>}
                </div>
                <div>
                  <TaskLine p={p} />
                  {p.tasks > 0 && <div className="tm-bar" style={{ marginTop: 6 }} title={`${p.rate}% of their tasks are done`}><i style={{ width: `${p.rate}%` }} /></div>}
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div style={{ overflowX: 'auto', border: '1px solid var(--border)', borderRadius: 14, background: 'var(--bg2)', marginTop: 16 }}>
          <table className="tm-table" data-team-list>
            <thead><tr><th>Person</th><th>Job title</th><th className="tm-hide-phone">Department</th><th>Role</th><th className="tm-hide-phone">Local time</th><th className="tm-hide-phone">Tasks</th></tr></thead>
            <tbody>
              {shown.map(p => {
                const when = localTime(p.user.timezone);
                return (
                  <tr key={p.id} onClick={() => setViewingId(p.id)} data-team-row={p.name}>
                    <td>
                      <button type="button" onClick={e => { e.stopPropagation(); setViewingId(p.id); }} style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit', color: 'var(--text)', textAlign: 'left' }}>
                        <PersonFace p={p} size={32} />
                        <span style={{ fontWeight: 700 }}>{p.name}{p.id === me?.id ? ' (you)' : ''}</span>
                      </button>
                    </td>
                    <td style={{ color: p.title ? 'var(--text)' : 'var(--text3)' }}>{p.title || '—'}</td>
                    <td className="tm-hide-phone">{p.department ? <span className="tm-chip plain">{p.department}</span> : <span style={{ color: 'var(--text3)' }}>—</span>}</td>
                    <td>{ROLE_LABEL[p.role] || 'Member'}</td>
                    <td className="tm-hide-phone" style={{ color: 'var(--text2)' }}>{when ? when.time : '—'}</td>
                    <td className="tm-hide-phone"><TaskLine p={p} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Someone's details */}
      <Modal isOpen={!!viewing} onClose={() => setViewingId(null)} title={viewing?.name || ''} size="sm">
        {viewing && (() => {
          const p = viewing;
          const when = localTime(p.user.timezone);
          const manager = byId.get(p.managerId);
          return (
            <div data-team-details={p.name}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <PersonFace p={p} size={56} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 800, fontSize: 16, color: 'var(--text)' }}>{p.name}</div>
                  <div style={{ fontSize: 13.5, color: 'var(--text2)' }}>{p.title || 'No job title yet'}</div>
                  <div style={{ fontSize: 12.5, color: presenceColor(p.state), fontWeight: 700 }} data-team-details-presence={p.state}>{PRESENCE_LABEL[p.state]}</div>
                </div>
              </div>
              {p.presence?.status_text && (
                <div style={{ marginTop: 12, padding: '8px 10px', borderRadius: 10, background: 'rgba(25,118,210,0.08)' }}>
                  <StatusLine presence={p.presence} big />
                </div>
              )}
              {p.user.headline && <p style={{ margin: '12px 0 0', fontSize: 13.5, color: 'var(--text)' }}>{p.user.headline}</p>}
              {p.user.bio && <p style={{ margin: '8px 0 0', fontSize: 13, color: 'var(--text2)', whiteSpace: 'pre-line' }}>{p.user.bio}</p>}
              <div style={{ display: 'grid', gap: 8, marginTop: 14 }}>
                <div className="tm-row"><Users size={14} /> <span><strong style={{ color: 'var(--text)' }}>{ROLE_LABEL[p.role]}</strong> · {ROLE_ABOUT[p.role]}</span></div>
                <div className="tm-row"><Building2 size={14} /> {p.department || 'No department'}</div>
                <div className="tm-row"><Network size={14} /> Reports to {manager ? <strong style={{ color: 'var(--text)' }}>{manager.name}</strong> : 'nobody'}</div>
                {p.user.location && <div className="tm-row"><MapPin size={14} /> {p.user.location}</div>}
                {when && <div className="tm-row"><Clock size={14} /> {when.time} their time{when.gap ? ` · ${when.gap}` : ''}</div>}
                {hoursText(p.presence?.work) && (
                  <div className="tm-row" data-team-hours><CalendarDays size={14} /> <span>Works {hoursText(p.presence.work)}{p.presence.working_now === false ? <span style={{ color: 'var(--text3)' }}> · outside working hours now</span> : null}</span></div>
                )}
                {p.presence?.paused && (
                  <div className="tm-row" data-team-paused><BellOff size={14} /> Notifications paused{p.presence.notifications_paused_until ? ` until ${whenText(p.presence.notifications_paused_until)}` : ''}</div>
                )}
                {p.user.email && <div className="tm-row"><Mail size={14} /> <a href={`mailto:${p.user.email}`} style={{ color: BLUE, textDecoration: 'none', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.user.email}</a></div>}
              </div>
              <div style={{ marginTop: 14, padding: 12, borderRadius: 12, background: 'var(--bg3)', display: 'flex', alignItems: 'center', gap: 10 }}>
                {p.overdue > 0 ? <AlertTriangle size={16} style={{ color: RED }} /> : <CheckCircle2 size={16} style={{ color: BLUE }} />}
                <div style={{ flex: 1 }}>
                  <TaskLine p={p} />
                  {p.tasks > 0 && <div className="tm-bar" style={{ marginTop: 6 }}><i style={{ width: `${p.rate}%` }} /></div>}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
                {p.id !== me?.id && <button type="button" className="tm-btn" onClick={() => navigate(`/chat?dm=${p.id}`)} data-team-message><MessageSquare size={15} /> Message</button>}
                {p.id === me?.id && <button type="button" className="tm-btn ghost" onClick={() => navigate('/settings')} data-team-profile>Edit my profile</button>}
                {canEdit(p) && <button type="button" className="tm-btn ghost" onClick={() => startEdit(p)} data-team-edit><Pencil size={15} /> {isArranger ? 'Edit' : 'Edit my title'}</button>}
                {canRemove(p) && <button type="button" className="tm-btn ghost" style={{ color: RED }} onClick={() => { setViewingId(null); setRemoving(p); }} data-team-remove><Trash2 size={15} /> Remove</button>}
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Edit title, department and role */}
      <Modal isOpen={!!editing} onClose={() => setEditing(null)} title={editing ? (editing.person.id === me?.id ? 'Your details' : `${editing.person.name}'s details`) : ''} size="sm">
        {editing && (
          <form onSubmit={e => { e.preventDefault(); saveEdit(); }} style={{ display: 'grid', gap: 14 }} data-team-form>
            <div className="tm-field">
              <label htmlFor="tm-title">Job title</label>
              <input id="tm-title" value={editing.title} maxLength={120} onChange={e => setEditing(s => ({ ...s, title: e.target.value }))} placeholder="Like Product designer" autoFocus />
            </div>
            {isArranger && (
              <div className="tm-field">
                <label htmlFor="tm-dept">Department</label>
                <input id="tm-dept" list="tm-dept-list" value={editing.department} maxLength={80} onChange={e => setEditing(s => ({ ...s, department: e.target.value }))} placeholder="Like Engineering" />
                <datalist id="tm-dept-list">{departments.map(d => <option key={d} value={d} />)}</datalist>
              </div>
            )}
            {canChangeRole(editing.person) && (
              <div className="tm-field">
                <label htmlFor="tm-role">Role in the workspace</label>
                <select id="tm-role" value={editing.role} onChange={e => setEditing(s => ({ ...s, role: e.target.value }))}>
                  <option value="manager">Admin: manages people, projects and settings</option>
                  <option value="developer">Member: creates and edits the work</option>
                  <option value="viewer">Guest: sees the work and comments</option>
                </select>
              </div>
            )}
            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text3)' }}>
              {isArranger ? 'Choose who they report to on the Team Structure page.' : 'Your headline, bio and time zone are in your profile.'}
            </p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="tm-btn ghost" onClick={() => setEditing(null)}>Cancel</button>
              <button type="submit" className="tm-btn" disabled={busy} data-team-save>{busy ? 'Saving…' : 'Save'}</button>
            </div>
          </form>
        )}
      </Modal>

      {/* Remove from the workspace */}
      <Modal isOpen={!!removing} onClose={() => setRemoving(null)} title={removing ? `Remove ${removing.name}?` : ''} size="sm">
        {removing && (
          <div data-team-confirm>
            <p style={{ margin: 0, fontSize: 14, color: 'var(--text)', lineHeight: 1.55 }}>
              {removing.name} will lose access to {activeWorkspace?.name || 'this workspace'}: its projects, chats and files. Anyone who reports to them will report to their manager instead.
            </p>
            <p style={{ margin: '10px 0 0', fontSize: 13, color: 'var(--text3)' }}>Their account stays; you can invite them again later.</p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 18 }}>
              <button type="button" className="tm-btn ghost" onClick={() => setRemoving(null)}>Cancel</button>
              <button type="button" className="tm-btn" style={{ background: RED }} disabled={busy} onClick={remove} data-team-confirm-remove>{busy ? 'Removing…' : 'Remove'}</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
