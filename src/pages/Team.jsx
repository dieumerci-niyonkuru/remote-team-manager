import { useState, useEffect, useMemo } from 'react';
import * as tokens from '../styles/tokens';
import { useStore } from '../store';
import useLinkParam from '../hooks/useLinkParam';
import { ws, task, proj, unwrapData } from '../services/api';
import toast from 'react-hot-toast';
import { getT } from '../i18n';
import {
  Users, Plus, Search, Crown, Mail, Shield, Globe, Clock, Briefcase, Award,
  TrendingUp, AlertTriangle, Heart, Star, ChevronDown, ChevronUp, Zap,
  CheckCircle2, BarChart2, Target, Code, Palette, MessageSquare, Settings, Trash2
} from 'lucide-react';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';
import { Button } from '../components/common/Button';
import { Avatar } from '../components/common/Avatar';
import { Badge } from '../components/common/Badge';
import InviteMemberModal from '../components/team/InviteMemberModal';

const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: tokens.radius.lg, padding: 'clamp(16px,2vw,20px)' };
const miniCard = { padding: '10px 14px', background: 'var(--bg3)', borderRadius: tokens.radius.md, border: '1px solid var(--border)' };
const pillStyle = (color, bg) => ({ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 8px', borderRadius: 20, fontSize: 10, fontWeight: 600, color, background: bg });

const ROLE_VARIANT = { owner: 'primary', admin: 'warning', member: 'secondary' };

const SKILLS_POOL = [
  'React', 'Python', 'TypeScript', 'Node.js', 'Django', 'AWS', 'Docker', 'Figma',
  'PostgreSQL', 'GraphQL', 'Go', 'Rust', 'Kubernetes', 'TailwindCSS', 'Next.js',
  'Vue.js', 'Swift', 'Kotlin', 'DevOps', 'UI/UX', 'Machine Learning', 'Data Science',
  'Product Management', 'Agile/Scrum', 'Technical Writing', 'QA Testing', 'Security',
  'Mobile Dev', 'System Design', 'Communication',
];

const TIMEZONE_OPTIONS = [
  'UTC-8 (PST)', 'UTC-7 (MST)', 'UTC-6 (CST)', 'UTC-5 (EST)', 'UTC-3 (BRT)',
  'UTC+0 (GMT)', 'UTC+1 (CET)', 'UTC+2 (EET)', 'UTC+3 (EAT)', 'UTC+5:30 (IST)',
  'UTC+8 (CST)', 'UTC+9 (JST)', 'UTC+10 (AEST)',
];

function getStoredProfiles() {
  try { return JSON.parse(localStorage.getItem('rtm-team-profiles') || '{}'); } catch { return {}; }
}
function saveProfiles(profiles) {
  try { localStorage.setItem('rtm-team-profiles', JSON.stringify(profiles)); } catch {}
}

// WorkspaceMember.role on the backend is one of owner/manager/developer/viewer;
// the UI offers a richer, friendlier vocabulary. Keep both directions in sync.
const UI_TO_BACKEND_ROLE = { owner: 'owner', admin: 'manager', member: 'developer', limited_member: 'viewer', guest: 'viewer' };
const BACKEND_TO_UI_ROLE = { owner: 'owner', manager: 'admin', developer: 'member', viewer: 'guest' };

const ROLE_TYPES = [
  { key: 'owner', label: 'Owner', desc: 'Full access. Can manage billing, delete workspace.', color: '#7c3aed', icon: Crown },
  { key: 'admin', label: 'Admin', desc: 'Can manage members, channels, and all settings.', color: '#f59e0b', icon: Shield },
  { key: 'member', label: 'Member', desc: 'Can create tasks, channels, and use all features.', color: '#1976D2', icon: Users },
  { key: 'limited_member', label: 'Limited Member', desc: 'Can view and comment, but cannot create or delete.', color: '#6b7280', icon: Globe },
  { key: 'guest', label: 'Guest', desc: 'View-only access to shared items. Cannot edit.', color: '#9ca3af', icon: Mail },
];

function MemberDetailModal({ member, tasks, workspaceId, onClose, onSave, onRoleChanged }) {
  const u = member.user || {};
  const uid = member.id || u.id;
  const stored = getStoredProfiles();
  const profile = stored[uid] || {};

  const [skills, setSkills] = useState(profile.skills || []);
  const [timezone, setTimezone] = useState(profile.timezone || '');
  const [title, setTitle] = useState(profile.title || '');
  const [bio, setBio] = useState(profile.bio || '');
  const [addSkill, setAddSkill] = useState('');
  const [showSkillPicker, setShowSkillPicker] = useState(false);
  const [memberRole, setMemberRole] = useState(BACKEND_TO_UI_ROLE[member.role] || 'member');
  const [showRolePicker, setShowRolePicker] = useState(false);
  const [changingRole, setChangingRole] = useState(false);

  // member.id is the membership row, not the person: tasks point at user ids.
  const memberTasks = tasks.filter(t => (t.assigned_to || t.assignee) === u.id);
  const completed = memberTasks.filter(t => t.status === 'done' || t.status === 'completed').length;
  const inProgress = memberTasks.filter(t => t.status === 'in_progress' || t.status === 'active').length;
  const overdue = memberTasks.filter(t => t.due_date && new Date(t.due_date) < new Date() && t.status !== 'done' && t.status !== 'completed').length;
  const completionRate = memberTasks.length > 0 ? Math.round((completed / memberTasks.length) * 100) : 0;

  const handleRoleChange = async (newRole) => {
    if (!u.id || !workspaceId || changingRole) return;
    const previousRole = memberRole;
    setMemberRole(newRole);
    setShowRolePicker(false);
    setChangingRole(true);
    try {
      await ws.updateMember(workspaceId, u.id, { role: UI_TO_BACKEND_ROLE[newRole] || 'viewer' });
      const profiles = getStoredProfiles();
      profiles[uid] = { ...profiles[uid], role: newRole };
      saveProfiles(profiles);
      onRoleChanged?.();
      toast.success(`Role changed to ${ROLE_TYPES.find(r => r.key === newRole)?.label || newRole}`);
    } catch (err) {
      setMemberRole(previousRole);
      toast.error(err.friendlyMessage || 'Could not change role');
    } finally {
      setChangingRole(false);
    }
  };

  const handleSave = () => {
    const profiles = getStoredProfiles();
    profiles[uid] = { skills, timezone, title, bio, role: memberRole };
    saveProfiles(profiles);
    onSave?.();
    toast.success('Profile updated');
  };

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
      onClick={onClose}>
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }} />
      <div style={{ position: 'relative', width: '100%', maxWidth: 600, maxHeight: '90vh', overflow: 'auto', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 16, padding: 24 }}
        onClick={e => e.stopPropagation()}>
        <button onClick={onClose} style={{ position: 'absolute', top: 12, right: 12, background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', fontSize: 18 }}>&times;</button>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20 }}>
          <Avatar user={u} size={56} status={member.is_online ? 'online' : 'offline'} />
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 800, color: 'var(--text)', margin: 0 }}>
              {u.first_name ? `${u.first_name} ${u.last_name || ''}` : u.username || 'Unknown'}
            </h2>
            <p style={{ fontSize: 12, color: 'var(--text3)', margin: '2px 0' }}>{u.email}</p>
            <div style={{ position: 'relative', display: 'inline-block' }}>
              <button onClick={() => setShowRolePicker(!showRolePicker)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 600, color: ROLE_TYPES.find(r => r.key === memberRole)?.color || 'var(--brand)', background: `${ROLE_TYPES.find(r => r.key === memberRole)?.color || 'var(--brand)'}15`, border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}>
                {memberRole === 'owner' && <Crown size={9} />}
                {memberRole === 'admin' && <Shield size={9} />}
                {ROLE_TYPES.find(r => r.key === memberRole)?.label || memberRole}
                <ChevronDown size={10} />
              </button>
              {showRolePicker && (
                <div style={{ position: 'absolute', top: '100%', left: 0, marginTop: 4, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, boxShadow: '0 12px 32px rgba(0,0,0,0.25)', zIndex: 20, width: 280, padding: 6, overflow: 'hidden' }}>
                  <div style={{ padding: '6px 10px 8px', borderBottom: '1px solid var(--border)', marginBottom: 4 }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Change Role</span>
                  </div>
                  {ROLE_TYPES.map(role => (
                    <button key={role.key} onClick={() => handleRoleChange(role.key)}
                      style={{ display: 'flex', alignItems: 'flex-start', gap: 10, width: '100%', padding: '8px 10px', border: 'none', background: memberRole === role.key ? 'rgba(25,118,210,0.08)' : 'transparent', borderRadius: 6, cursor: 'pointer', textAlign: 'left', transition: 'background 0.12s' }}
                      onMouseEnter={e => { if (memberRole !== role.key) e.currentTarget.style.background = 'var(--bg3)'; }}
                      onMouseLeave={e => { if (memberRole !== role.key) e.currentTarget.style.background = 'transparent'; }}>
                      <div style={{ width: 28, height: 28, borderRadius: 8, background: `${role.color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1 }}>
                        <role.icon size={14} style={{ color: role.color }} />
                      </div>
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 700, color: memberRole === role.key ? 'var(--brand)' : 'var(--text)', display: 'flex', alignItems: 'center', gap: 6 }}>
                          {role.label}
                          {memberRole === role.key && <CheckCircle2 size={12} style={{ color: 'var(--brand)' }} />}
                        </div>
                        <div style={{ fontSize: 10, color: 'var(--text3)', lineHeight: 1.4, marginTop: 1 }}>{role.desc}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Stats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))', gap: 8, marginBottom: 20 }}>
          {[
            { label: 'Tasks', value: memberTasks.length, color: 'var(--brand)' },
            { label: 'Done', value: completed, color: '#10b981' },
            { label: 'Active', value: inProgress, color: '#f59e0b' },
            { label: 'Overdue', value: overdue, color: '#ef4444' },
          ].map((s, i) => (
            <div key={i} style={{ textAlign: 'center', padding: 10, background: 'var(--bg3)', borderRadius: 8 }}>
              <div style={{ fontSize: 20, fontWeight: 800, color: s.color }}>{s.value}</div>
              <div style={{ fontSize: 10, color: 'var(--text3)' }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* Completion Rate */}
        <div style={{ marginBottom: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
            <span style={{ color: 'var(--text3)' }}>Completion Rate</span>
            <span style={{ fontWeight: 700, color: 'var(--text)' }}>{completionRate}%</span>
          </div>
          <div style={{ height: 8, background: 'var(--bg3)', borderRadius: 4, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${completionRate}%`, background: completionRate >= 70 ? '#10b981' : completionRate >= 40 ? '#f59e0b' : '#ef4444', borderRadius: 4, transition: 'width 0.3s' }} />
          </div>
        </div>

        {/* Editable Fields */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4, display: 'block' }}>Job Title</label>
            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Senior Engineer"
              style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 12px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
          </div>
          <div>
            <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4, display: 'block' }}>Timezone</label>
            <select value={timezone} onChange={e => setTimezone(e.target.value)}
              style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 12px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit' }}>
              <option value="">Select timezone...</option>
              {TIMEZONE_OPTIONS.map(tz => <option key={tz} value={tz}>{tz}</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4, display: 'block' }}>Bio</label>
            <textarea value={bio} onChange={e => setBio(e.target.value)} placeholder="Short bio..." rows={2}
              style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 12px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', resize: 'vertical', boxSizing: 'border-box' }} />
          </div>
          <div>
            <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6, display: 'block' }}>Skills</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
              {skills.map((s, i) => (
                <span key={i} style={{ ...pillStyle('var(--brand)', 'rgba(25,118,210,0.1)'), cursor: 'pointer' }}
                  onClick={() => setSkills(skills.filter((_, j) => j !== i))} title="Click to remove">
                  {s} &times;
                </span>
              ))}
              {skills.length === 0 && <span style={{ fontSize: 11, color: 'var(--text3)' }}>No skills added yet</span>}
            </div>
            <div style={{ position: 'relative' }}>
              <button onClick={() => setShowSkillPicker(!showSkillPicker)}
                style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '6px 10px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--bg3)', color: 'var(--text3)', fontSize: 11, cursor: 'pointer', fontWeight: 600 }}>
                <Plus size={12} /> Add Skill
              </button>
              {showSkillPicker && (
                <div style={{ position: 'absolute', top: '100%', left: 0, marginTop: 4, maxHeight: 200, overflow: 'auto', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, boxShadow: '0 8px 24px rgba(0,0,0,0.3)', zIndex: 10, width: 220, padding: 4 }}>
                  {SKILLS_POOL.filter(s => !skills.includes(s)).map(s => (
                    <button key={s} onClick={() => { setSkills([...skills, s]); setShowSkillPicker(false); }}
                      style={{ display: 'block', width: '100%', padding: '6px 10px', border: 'none', background: 'transparent', color: 'var(--text)', fontSize: 12, cursor: 'pointer', textAlign: 'left', borderRadius: 4 }}
                      onMouseEnter={e => e.currentTarget.style.background = 'var(--bg3)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 20 }}>
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button variant="primary" size="sm" onClick={handleSave}>Save Profile</Button>
        </div>
      </div>
    </div>
  );
}

const ONE_ON_ONE_LS = 'rtm-1on1-notes';
function getOneOnOneNotes() { try { return JSON.parse(localStorage.getItem(ONE_ON_ONE_LS) || '{}'); } catch { return {}; } }
function saveOneOnOneNotes(d) { try { localStorage.setItem(ONE_ON_ONE_LS, JSON.stringify(d)); } catch {} }

function OneOnOneNotes({ members }) {
  const [notes, setNotes] = useState(getOneOnOneNotes);
  const [activeNote, setActiveNote] = useState(null);
  const [newNote, setNewNote] = useState('');

  const addNote = (uid) => {
    if (!newNote.trim()) return;
    const existing = notes[uid] || [];
    const updated = { ...notes, [uid]: [{ id: Date.now(), text: newNote.trim(), date: new Date().toISOString() }, ...existing] };
    setNotes(updated); saveOneOnOneNotes(updated); setNewNote('');
  };

  const deleteNote = (uid, nid) => {
    const updated = { ...notes, [uid]: (notes[uid] || []).filter(n => n.id !== nid) };
    setNotes(updated); saveOneOnOneNotes(updated);
  };

  return (
    <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: tokens.radius.lg, padding: 'clamp(16px,2vw,20px)' }}>
      <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
        <MessageSquare size={14} style={{ color: '#8b5cf6' }} /> 1:1 Meeting Notes
      </h3>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
        {members.map((m, i) => {
          const u = m.user || {};
          const uid = m.id || u.id;
          const noteCount = (notes[uid] || []).length;
          const isActive = activeNote === uid;
          return (
            <button key={i} onClick={() => setActiveNote(isActive ? null : uid)}
              style={{ padding: '5px 10px', borderRadius: 8, border: isActive ? '1px solid #8b5cf6' : '1px solid var(--border)', background: isActive ? 'rgba(139,92,246,0.08)' : 'var(--bg3)', cursor: 'pointer', fontSize: 11, fontWeight: 600, color: isActive ? '#8b5cf6' : 'var(--text2)', display: 'flex', alignItems: 'center', gap: 4, fontFamily: 'inherit' }}>
              {(u.first_name || u.username || 'U').charAt(0)}. {u.last_name?.charAt(0) || ''}
              {noteCount > 0 && <span style={{ fontSize: 9, fontWeight: 700, padding: '1px 5px', borderRadius: 10, background: 'rgba(139,92,246,0.15)', color: '#8b5cf6' }}>{noteCount}</span>}
            </button>
          );
        })}
      </div>
      {activeNote && (() => {
        const memberNotes = notes[activeNote] || [];
        const m = members.find(m => (m.id || m.user?.id) === activeNote);
        const u = m?.user || {};
        return (
          <div style={{ background: 'var(--bg3)', borderRadius: 10, padding: 12, border: '1px solid var(--border)' }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#8b5cf6', marginBottom: 10 }}>
              Notes with {u.first_name || u.username || 'Unknown'}
            </div>
            <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
              <input value={newNote} onChange={e => setNewNote(e.target.value)} placeholder="Add a note..."
                onKeyDown={e => { if (e.key === 'Enter') addNote(activeNote); }}
                style={{ flex: 1, background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
              <button onClick={() => addNote(activeNote)} disabled={!newNote.trim()}
                style={{ padding: '7px 14px', borderRadius: 8, border: 'none', background: newNote.trim() ? '#8b5cf6' : 'var(--bg)', color: newNote.trim() ? '#fff' : 'var(--text3)', cursor: newNote.trim() ? 'pointer' : 'default', fontSize: 11, fontWeight: 700, fontFamily: 'inherit' }}>
                Add
              </button>
            </div>
            {memberNotes.length === 0 ? (
              <p style={{ fontSize: 11, color: 'var(--text3)', textAlign: 'center', margin: 0 }}>No notes yet</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 200, overflowY: 'auto' }}>
                {memberNotes.map(n => (
                  <div key={n.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '6px 8px', background: 'var(--bg)', borderRadius: 6, border: '1px solid var(--border)' }}>
                    <p style={{ flex: 1, fontSize: 11, color: 'var(--text2)', margin: 0, lineHeight: 1.4 }}>{n.text}</p>
                    <span style={{ fontSize: 9, color: 'var(--text3)', whiteSpace: 'nowrap', flexShrink: 0 }}>{new Date(n.date).toLocaleDateString()}</span>
                    <button onClick={() => deleteNote(activeNote, n.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex', flexShrink: 0 }}
                      onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                      onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                      <Trash2 size={10} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}

export default function Team() {
  const { activeWorkspace, lang = 'en' } = useStore();
  const t = getT(lang || 'en');
  const [members, setMembers] = useState([]);
  const [allTasks, setAllTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showInvite, setShowInvite] = useState(false);
  const [selectedMember, setSelectedMember] = useState(null);
  const [viewMode, setViewMode] = useState('grid');
  const [profileVer, setProfileVer] = useState(0);

  useEffect(() => {
    if (activeWorkspace) load();
    else setLoading(false);
  }, [activeWorkspace]);

  const load = async () => {
    setLoading(true);
    try {
      const wid = activeWorkspace.id;
      const [memRes, taskRes] = await Promise.allSettled([
        ws.members(wid),
        task.list(wid, undefined, {}),
      ]);
      if (memRes.status === 'fulfilled') setMembers(Array.isArray(unwrapData(memRes.value)) ? unwrapData(memRes.value) : []);
      if (taskRes.status === 'fulfilled') setAllTasks(Array.isArray(unwrapData(taskRes.value)) ? unwrapData(taskRes.value) : []);
    } catch { toast.error('Failed to load team'); }
    finally { setLoading(false); }
  };

  const profiles = useMemo(() => getStoredProfiles(), [profileVer]);

  const enrichedMembers = useMemo(() => {
    return members.map(m => {
      const u = m.user || {};
      const uid = m.id || u.id;
      const profile = profiles[uid] || {};
      // uid (membership id) only keys locally saved profiles; tasks are
      // assigned to user ids, so match those or every count reads zero.
      const memberTasks = allTasks.filter(t => (t.assigned_to || t.assignee) === u.id);
      const completed = memberTasks.filter(t => t.status === 'done' || t.status === 'completed').length;
      const overdue = memberTasks.filter(t => t.due_date && new Date(t.due_date) < new Date() && t.status !== 'done' && t.status !== 'completed').length;
      const workload = memberTasks.length > 8 ? 'high' : memberTasks.length > 4 ? 'medium' : memberTasks.length > 0 ? 'low' : 'none';
      return { ...m, profile, taskCount: memberTasks.length, completed, overdue, workload, completionRate: memberTasks.length > 0 ? Math.round((completed / memberTasks.length) * 100) : 0 };
    });
  }, [members, allTasks, profiles]);

  // /team?member=7 (links from search) opens that person's profile.
  const [linkedMember, setLinkedMember] = useState(null);
  useLinkParam('member', v => setLinkedMember(Number(v)));
  useEffect(() => {
    if (!linkedMember || loading) return;
    const m = enrichedMembers.find(x => (x.user?.id ?? x.user_id) === linkedMember);
    if (!m) return;
    setLinkedMember(null);
    setSelectedMember(m);
  }, [linkedMember, enrichedMembers, loading]);
  useEffect(() => {
    if (!linkedMember) return undefined;
    const t = setTimeout(() => { setLinkedMember(null); toast.error('That person isn’t in this workspace any more.'); }, 8000);
    return () => clearTimeout(t);
  }, [linkedMember]);

  const filtered = enrichedMembers.filter(m => {
    const u = m.user || {};
    const p = m.profile || {};
    const q = search.toLowerCase();
    return u.first_name?.toLowerCase().includes(q) || u.last_name?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) || p.title?.toLowerCase().includes(q) ||
      p.skills?.some(s => s.toLowerCase().includes(q));
  });

  const workloadColors = { high: '#ef4444', medium: '#f59e0b', low: '#10b981', none: '#6b7280' };
  const workloadLabels = { high: 'Heavy', medium: 'Moderate', low: 'Light', none: 'No tasks' };

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)' }}>{t('team.title', 'Team')}</h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>{members.length} {members.length === 1 ? 'person' : 'people'} &middot; Click anyone to see their tasks, role and skills</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <div style={{ display: 'flex', borderRadius: 8, overflow: 'hidden', border: '1px solid var(--border)' }}>
            {['grid', 'list'].map(mode => (
              <button key={mode} onClick={() => setViewMode(mode)}
                style={{ padding: '6px 12px', border: 'none', cursor: 'pointer', fontSize: 11, fontWeight: 600, background: viewMode === mode ? 'var(--brand)' : 'var(--bg2)', color: viewMode === mode ? '#fff' : 'var(--text3)' }}>
                {mode === 'grid' ? 'Grid' : 'List'}
              </button>
            ))}
          </div>
          <Button variant="primary" leftIcon={<Plus size={14} />} onClick={() => setShowInvite(true)}>Invite Member</Button>
        </div>
      </div>

      <div style={{ position: 'relative', maxWidth: 320 }}>
        <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name, skill, or role..."
          style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px 8px 30px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', transition: 'border-color 0.2s, box-shadow 0.2s', boxSizing: 'border-box' }}
          onFocus={e => { e.target.style.borderColor = 'var(--brand)'; e.target.style.boxShadow = '0 0 0 3px rgba(25,118,210,0.1)'; }}
          onBlur={e => { e.target.style.borderColor = 'var(--border)'; e.target.style.boxShadow = 'none'; }}
        />
      </div>

      {/* Team Stats Bar */}
      {!loading && members.length > 0 && (
        <div style={{ display: 'flex', gap: 12, overflowX: 'auto', paddingBottom: 4 }}>
          {[
            { label: 'Total', value: members.length, icon: <Users size={12} />, color: 'var(--brand)' },
            { label: 'Online', value: members.filter(m => m.is_online).length, icon: <CheckCircle2 size={12} />, color: '#10b981' },
            { label: 'Heavy Load', value: enrichedMembers.filter(m => m.workload === 'high').length, icon: <AlertTriangle size={12} />, color: '#ef4444' },
            { label: 'With Skills', value: enrichedMembers.filter(m => m.profile?.skills?.length > 0).length, icon: <Star size={12} />, color: '#f59e0b' },
          ].map((s, i) => (
            <div key={i} style={{ ...miniCard, display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap', flex: '0 0 auto' }}>
              <span style={{ color: s.color }}>{s.icon}</span>
              <span style={{ fontSize: 11, color: 'var(--text3)' }}>{s.label}</span>
              <span style={{ fontSize: 14, fontWeight: 800, color: s.color }}>{s.value}</span>
            </div>
          ))}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20"><LoadingSpinner size={28} /></div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={<Users size={32} />} title="No team members" description="Invite your team to start collaborating." actionLabel="Invite Member" onAction={() => setShowInvite(true)} />
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((m, i) => {
            const u = m.user || {};
            // m.role is the raw backend value (owner/manager/developer/viewer);
            // translate to the friendlier label ROLE_VARIANT/badges below expect.
            const role = BACKEND_TO_UI_ROLE[m.role] || m.role || 'member';
            const p = m.profile || {};
            return (
              <div key={m.id || i}
                style={{ ...cardBase, transition: 'border-color 0.25s, box-shadow 0.25s, transform 0.25s', cursor: 'pointer' }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--brand)'; e.currentTarget.style.transform = 'translateY(-4px)'; e.currentTarget.style.boxShadow = '0 16px 40px -8px rgba(0,0,0,0.25)'; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}
                onClick={() => setSelectedMember(m)}>
                <div className="flex justify-center mb-3">
                  <Avatar user={u} size={48} status={m.is_online ? 'online' : 'offline'} />
                </div>
                <h3 style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', margin: 0, textAlign: 'center' }}>
                  {u.first_name ? `${u.first_name} ${u.last_name || ''}` : u.username || 'Unknown'}
                </h3>
                {p.title && <p style={{ fontSize: 11, color: 'var(--brand)', textAlign: 'center', margin: '2px 0 0', fontWeight: 600 }}>{p.title}</p>}
                <p style={{ fontSize: 10, color: 'var(--text3)', margin: '3px 0 8px', textAlign: 'center' }}>{u.email}</p>

                {/* Workload Indicator */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 8 }}>
                  <Badge variant={ROLE_VARIANT[role] || 'secondary'} size="xs">
                    {role === 'owner' && <Crown size={9} className="mr-1" />}{role}
                  </Badge>
                  <span style={pillStyle(workloadColors[m.workload], `${workloadColors[m.workload]}15`)}>
                    {workloadLabels[m.workload]}
                  </span>
                </div>

                {/* Timezone */}
                {p.timezone && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, marginBottom: 8, fontSize: 10, color: 'var(--text3)' }}>
                    <Globe size={10} /> {p.timezone}
                  </div>
                )}

                {/* Task Stats Mini */}
                <div style={{ display: 'flex', justifyContent: 'center', gap: 12, fontSize: 10, color: 'var(--text3)', marginBottom: 8 }}>
                  <span>{m.taskCount} tasks</span>
                  <span style={{ color: '#10b981' }}>{m.completed} done</span>
                  {m.overdue > 0 && <span style={{ color: '#ef4444' }}>{m.overdue} late</span>}
                </div>

                {/* Skills */}
                {p.skills?.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, justifyContent: 'center' }}>
                    {p.skills.slice(0, 4).map((s, j) => (
                      <span key={j} style={pillStyle('var(--brand)', 'rgba(25,118,210,0.08)')}>{s}</span>
                    ))}
                    {p.skills.length > 4 && <span style={pillStyle('var(--text3)', 'var(--bg3)')}>+{p.skills.length - 4}</span>}
                  </div>
                )}

                {/* Completion bar */}
                <div style={{ marginTop: 10, height: 3, background: 'var(--bg3)', borderRadius: 2, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${m.completionRate}%`, background: m.completionRate >= 70 ? '#10b981' : m.completionRate >= 40 ? '#f59e0b' : 'var(--brand)', borderRadius: 2, transition: 'width 0.3s' }} />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* List View */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {filtered.map((m, i) => {
            const u = m.user || {};
            const role = BACKEND_TO_UI_ROLE[m.role] || m.role || 'member';
            const p = m.profile || {};
            return (
              <div key={m.id || i}
                style={{ ...miniCard, display: 'flex', alignItems: 'center', gap: 14, cursor: 'pointer', transition: 'border-color 0.2s, background 0.2s' }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--brand)'; e.currentTarget.style.background = 'var(--bg2)'; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.background = 'var(--bg3)'; }}
                onClick={() => setSelectedMember(m)}>
                <Avatar user={u} size={36} status={m.is_online ? 'online' : 'offline'} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>
                      {u.first_name ? `${u.first_name} ${u.last_name || ''}` : u.username || 'Unknown'}
                    </span>
                    <Badge variant={ROLE_VARIANT[role] || 'secondary'} size="xs">{role}</Badge>
                    <span style={pillStyle(workloadColors[m.workload], `${workloadColors[m.workload]}15`)}>{workloadLabels[m.workload]}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>
                    {p.title && <span style={{ fontWeight: 600, color: 'var(--brand)' }}>{p.title}</span>}
                    {p.timezone && <span><Globe size={9} /> {p.timezone}</span>}
                    <span>{m.taskCount} tasks</span>
                    <span style={{ color: '#10b981' }}>{m.completed} done</span>
                  </div>
                </div>
                {p.skills?.length > 0 && (
                  <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                    {p.skills.slice(0, 3).map((s, j) => (
                      <span key={j} style={pillStyle('var(--brand)', 'rgba(25,118,210,0.08)')}>{s}</span>
                    ))}
                  </div>
                )}
                <div style={{ textAlign: 'right', flexShrink: 0, minWidth: 50 }}>
                  <div style={{ fontSize: 15, fontWeight: 800, color: m.completionRate >= 70 ? '#10b981' : m.completionRate >= 40 ? '#f59e0b' : 'var(--text3)' }}>{m.completionRate}%</div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Skill Matrix ── */}
      {!loading && enrichedMembers.length > 0 && (() => {
        const allSkills = [...new Set(enrichedMembers.flatMap(m => m.profile?.skills || []))].sort();
        if (allSkills.length === 0) return null;
        return (
          <div style={{ ...cardBase, overflowX: 'auto' }}>
            <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Code size={14} style={{ color: 'var(--brand)' }} /> Team Skill Matrix
            </h3>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
              <thead>
                <tr>
                  <th style={{ textAlign: 'left', padding: '6px 8px', borderBottom: '1px solid var(--border)', color: 'var(--text3)', fontWeight: 600, whiteSpace: 'nowrap' }}>Member</th>
                  {allSkills.map(s => (
                    <th key={s} style={{ textAlign: 'center', padding: '6px 4px', borderBottom: '1px solid var(--border)', color: 'var(--text3)', fontWeight: 600, fontSize: 9, minWidth: 50, whiteSpace: 'nowrap' }}>{s}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {enrichedMembers.filter(m => m.profile?.skills?.length > 0).map((m, i) => {
                  const u = m.user || {};
                  return (
                    <tr key={i}>
                      <td style={{ padding: '6px 8px', borderBottom: '1px solid var(--border)', fontWeight: 600, color: 'var(--text)', whiteSpace: 'nowrap' }}>
                        {u.first_name ? `${u.first_name} ${(u.last_name || '').charAt(0)}.` : u.username || 'Unknown'}
                      </td>
                      {allSkills.map(s => {
                        const has = (m.profile?.skills || []).includes(s);
                        return (
                          <td key={s} style={{ textAlign: 'center', padding: '4px', borderBottom: '1px solid var(--border)' }}>
                            {has ? (
                              <span style={{ display: 'inline-block', width: 16, height: 16, borderRadius: 4, background: 'rgba(25,118,210,0.15)', color: 'var(--brand)', lineHeight: '16px', fontSize: 10, fontWeight: 800 }}>✓</span>
                            ) : (
                              <span style={{ color: 'var(--bg3)' }}>·</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td style={{ padding: '6px 8px', fontWeight: 700, color: 'var(--text3)', fontSize: 10 }}>Coverage</td>
                  {allSkills.map(s => {
                    const count = enrichedMembers.filter(m => (m.profile?.skills || []).includes(s)).length;
                    const ratio = members.length > 0 ? count / members.length : 0;
                    return (
                      <td key={s} style={{ textAlign: 'center', padding: '4px', fontSize: 10, fontWeight: 700, color: ratio >= 0.5 ? '#10b981' : ratio >= 0.25 ? '#f59e0b' : '#ef4444' }}>
                        {count}
                      </td>
                    );
                  })}
                </tr>
              </tfoot>
            </table>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 16, marginTop: 10, fontSize: 9, color: 'var(--text3)' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: '#10b981' }} /> 50%+ coverage</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: '#f59e0b' }} /> 25-49%</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: '#ef4444' }} /> Under 25%</span>
            </div>
          </div>
        );
      })()}

      {/* ── 1:1 Meeting Notes ── */}
      {!loading && enrichedMembers.length > 0 && (
        <OneOnOneNotes members={enrichedMembers} />
      )}

      <InviteMemberModal isOpen={showInvite} onClose={() => setShowInvite(false)} onInvited={load} />
      {selectedMember && (
        <MemberDetailModal member={selectedMember} tasks={allTasks} workspaceId={activeWorkspace?.id}
          onClose={() => setSelectedMember(null)} onSave={() => setProfileVer(v => v + 1)} onRoleChanged={load} />
      )}
    </div>
  );
}
