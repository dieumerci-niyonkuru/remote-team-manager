import { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import * as tokens from '../styles/tokens';
import { useStore, usePresenceStore } from '../store';
import { hr, ws, timeOff, unwrapData } from '../services/api';
import { TimeOffBoard } from './LeaveTracker';
import toast from 'react-hot-toast';
import { getT } from '../i18n';
import { format } from 'date-fns';
import {
  Users, Briefcase, Clock, TrendingUp, Award, UserCheck, Building2, Plus,
  DollarSign, Calendar, FileText, Search, ChevronDown, Mail, MapPin,
  Heart, Shield, Star, Eye, Trash2, Edit2, CheckCircle2, XCircle, AlertTriangle,
  ExternalLink, Tag, ShieldCheck, MessageSquare, X
} from 'lucide-react';
import { Modal } from '../components/common/Modal';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';
import { Button } from '../components/common/Button';
import Avatar from '../components/common/Avatar';
import { Badge } from '../components/common/Badge';
import { AWAY, GREEN, nameOf } from '../components/chat/chatUtils';
import { PRESENCE_LABEL, mergePresence, statusIcon } from '../utils/status';

const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: tokens.radius.lg, padding: 'clamp(16px,2vw,20px)' };
const miniCard = { padding: '10px 14px', background: 'var(--bg3)', borderRadius: tokens.radius.md, border: '1px solid var(--border)' };
const pillStyle = (color, bg) => ({ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 8px', borderRadius: 20, fontSize: 10, fontWeight: 600, color, background: bg });
const inputStyle = { width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '9px 12px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' };
const labelStyle = { fontSize: 12, fontWeight: 700, color: 'var(--text2)', marginBottom: 6, display: 'block' };

function HoverCard({ children, style = {}, onClick }) {
  return (
    <div style={{ ...cardBase, ...style, transition: 'border-color 0.2s, box-shadow 0.2s, transform 0.2s' }}
      onClick={onClick}
      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--brand)'; e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 8px 24px -8px rgba(0,0,0,0.25)'; }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}>
      {children}
    </div>
  );
}

const emptyJobForm = { title: '', department: '', job_type: 'Full-time', location: '', deadline: '', skills: '', apply_url: '', description: '', requirements: '' };

const jobPill = (open) => (open
  ? pillStyle('#1565C0', 'rgba(21,101,192,0.1)')
  : pillStyle('#78909C', 'rgba(120,144,156,0.12)'));

// The dot beside a name: green here now, light blue away, an empty ring offline.
function PresenceDot({ state, size = 8 }) {
  const color = state === 'online' ? GREEN : state === 'away' ? AWAY : null;
  return (
    <span aria-hidden="true" style={{ width: size, height: size, borderRadius: '50%', flexShrink: 0, display: 'inline-block', boxSizing: 'border-box',
      background: color || 'transparent', border: color ? 'none' : '1.5px solid var(--text3)' }} />
  );
}

const PRESENCE_FILTERS = [['all', 'Everyone'], ['online', 'Active'], ['away', 'Away'], ['offline', 'Offline']];

const chipStyle = (on) => ({
  display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 11px', borderRadius: 8, cursor: 'pointer', whiteSpace: 'nowrap',
  border: `1px solid ${on ? 'var(--brand)' : 'var(--border)'}`, background: on ? 'rgba(25,118,210,0.08)' : 'var(--bg2)',
  color: on ? 'var(--brand)' : 'var(--text2)', fontSize: 12, fontWeight: 700, fontFamily: 'inherit',
});

const DEPARTMENTS = ['Engineering', 'Product', 'Design', 'Marketing', 'Sales', 'HR', 'Finance', 'Operations', 'Support', 'Legal'];
const JOB_TYPES = ['Full-time', 'Part-time', 'Contract', 'Internship'];

export default function HR() {
  const { activeWorkspace, user: me, lang = 'en' } = useStore();
  const presenceUsers = usePresenceStore(s => s.onlineUsers);
  const t = getT(lang || 'en');
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  // The open tab lives in the URL so the sidebar can link straight to it:
  // /jobs opens Job Postings, /hr?tab=leaves opens Leave, plain /hr the directory.
  const location = useLocation();
  const navigate = useNavigate();
  const activeTab = location.pathname === '/jobs'
    ? 'jobs'
    : (new URLSearchParams(location.search).get('tab') || 'directory');
  const setActiveTab = (id) => {
    const to = id === 'jobs' ? '/jobs' : id === 'directory' ? '/hr' : `/hr?tab=${id}`;
    navigate(to, { replace: true });
  };
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [presenceFilter, setPresenceFilter] = useState('all');

  const [members, setMembers] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [addForm, setAddForm] = useState({ user_id: '', employee_id: '', position: '', department: '', hire_date: '', salary: '', phone: '' });
  const [addLoading, setAddLoading] = useState(false);

  const [showJobModal, setShowJobModal] = useState(false);
  const [jobForm, setJobForm] = useState(emptyJobForm);
  const [jobSubmitting, setJobSubmitting] = useState(false);
  const [jobs, setJobs] = useState([]);
  const [jobsUnavailable, setJobsUnavailable] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [selectedJob, setSelectedJob] = useState(null);
  // Owners and managers ("Admins") run HR: post jobs, add or change
  // employee records and see pay. The server enforces the same rule.
  const isHRAdmin = activeWorkspace?.role === 'owner' || activeWorkspace?.role === 'manager';
  const canManageJobs = isHRAdmin;

  const [pendingTimeOff, setPendingTimeOff] = useState(0);

  useEffect(() => { if (activeWorkspace) load(); }, [activeWorkspace?.id]);

  // Only real records from this workspace. If the server can't be reached
  // the page says so; it never fills in made-up people.
  const load = async () => {
    if (!activeWorkspace) return;
    const wid = activeWorkspace.id;
    setLoading(true);
    const asList = (r) => (Array.isArray(unwrapData(r)) ? unwrapData(r) : []);
    const [empRes, memRes, jobRes, offRes] = await Promise.allSettled([hr.employees(wid), ws.members(wid), hr.jobs(wid), timeOff.list(wid)]);
    setLoadError(empRes.status !== 'fulfilled');
    setEmployees(empRes.status === 'fulfilled' ? asList(empRes.value) : []);
    setMembers(memRes.status === 'fulfilled' ? asList(memRes.value) : []);
    setJobsUnavailable(jobRes.status !== 'fulfilled');
    setJobs(jobRes.status === 'fulfilled' ? asList(jobRes.value) : []);
    setPendingTimeOff(offRes.status === 'fulfilled' ? asList(offRes.value).filter(r => r.status === 'pending').length : 0);
    setLoading(false);
  };

  const handleAddEmployee = async (e) => {
    e.preventDefault();
    if (!addForm.user_id || !addForm.employee_id.trim() || !addForm.position.trim() || !addForm.hire_date) return;
    setAddLoading(true);
    try {
      await hr.createEmployee({
        user_id: addForm.user_id,
        workspace: activeWorkspace.id,
        employee_id: addForm.employee_id,
        position: addForm.position,
        department: addForm.department,
        hire_date: addForm.hire_date,
        salary: addForm.salary || null,
        phone: addForm.phone,
      });
      toast.success('Employee added!');
      setAddForm({ user_id: '', employee_id: '', position: '', department: '', hire_date: '', salary: '', phone: '' });
      setShowAddModal(false);
      load();
    } catch (err) { toast.error(err.response?.data?.detail || 'Failed to add employee'); }
    finally { setAddLoading(false); }
  };

  const handleAddJob = async () => {
    if (!jobForm.title.trim() || !jobForm.location.trim() || !jobForm.deadline) return;
    setJobSubmitting(true);
    try {
      await hr.createJob({
        workspace: activeWorkspace.id,
        title: jobForm.title.trim(),
        department: jobForm.department,
        job_type: jobForm.job_type,
        location: jobForm.location.trim(),
        deadline: jobForm.deadline,
        skills: jobForm.skills.trim(),
        apply_url: jobForm.apply_url.trim(),
        description: jobForm.description.trim(),
        requirements: jobForm.requirements.trim(),
      });
      toast.success('Job posting created!');
      setShowJobModal(false);
      setJobForm(emptyJobForm);
      load();
    } catch (err) {
      toast.error(err.response?.status === 403
        ? 'Only workspace owners or managers can post jobs.'
        : (err.response?.data?.detail || 'Failed to create job posting'));
    } finally {
      setJobSubmitting(false);
    }
  };

  const removeJob = async (id) => {
    try {
      await hr.deleteJob(id);
      setJobs(prev => prev.filter(j => j.id !== id));
      toast.success('Job removed');
    } catch (err) {
      toast.error(err.response?.status === 403
        ? 'Only workspace owners or managers can remove job postings.'
        : 'Failed to remove job posting');
    }
  };

  // Employee records don't carry presence; the workspace member list does,
  // and the live roster says who is here right now.
  const presenceById = useMemo(() => {
    const live = new Map((presenceUsers || []).map(u => [u.id, u]));
    return new Map(members.filter(m => m.user?.id).map(m => [m.user.id, mergePresence(m, live)]));
  }, [members, presenceUsers]);
  const presenceOf = (emp) => presenceById.get(emp.user?.id) || { status: 'offline' };
  const stateOf = (emp) => presenceOf(emp).status || 'offline';
  const isOnline = (emp) => stateOf(emp) !== 'offline';

  const departments = useMemo(
    () => [...new Set(employees.map(e => e.department).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [employees]);
  const query = search.trim().toLowerCase();
  const matchesText = (e) => {
    if (!query) return true;
    const u = e.user || {};
    return [nameOf(u), u.email, e.department, e.position, e.job_title, e.employee_id]
      .some(v => (v || '').toLowerCase().includes(query));
  };
  const inDept = (e) => deptFilter === 'all' || (e.department || '') === deptFilter;
  // The counts on the presence chips follow the search and department.
  const beforePresence = employees.filter(e => matchesText(e) && inDept(e));
  const presenceCounts = beforePresence.reduce((acc, e) => { acc[stateOf(e)] = (acc[stateOf(e)] || 0) + 1; return acc; }, { all: beforePresence.length });
  const filtered = beforePresence.filter(e => presenceFilter === 'all' || stateOf(e) === presenceFilter);
  const filtering = Boolean(query) || deptFilter !== 'all' || presenceFilter !== 'all';
  const clearFilters = () => { setSearch(''); setDeptFilter('all'); setPresenceFilter('all'); };
  const messagePerson = (u) => navigate(`/chat?dm=${u.id}`);
  const deptCount = new Set(employees.map(e => e.department).filter(Boolean)).size;
  const onlineCount = employees.filter(isOnline).length;
  const deptGroups = useMemo(() => {
    const groups = {};
    employees.forEach(e => {
      const dept = e.department || 'Unassigned';
      if (!groups[dept]) groups[dept] = [];
      groups[dept].push(e);
    });
    return groups;
  }, [employees]);

  const TABS = [
    { id: 'directory', label: 'Directory', icon: Users },
    { id: 'jobs', label: 'Job Postings', icon: Briefcase },
    { id: 'leaves', label: 'Time Off', icon: Calendar },
    { id: 'orgchart', label: 'Team Structure', icon: Building2 },
    // Pay is private, so only admins get this tab.
    ...(isHRAdmin ? [{ id: 'payroll', label: 'Payroll', icon: DollarSign }] : []),
  ];

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)' }}>{activeTab === 'jobs' ? 'Job Postings' : t('hr.title', 'Human Resources')}</h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {employees.length} employees &middot; {deptCount} departments &middot; {jobs.filter(j => j.is_active).length} open positions
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {activeTab === 'directory' && isHRAdmin && <Button variant="primary" leftIcon={<Plus size={14} />} onClick={() => setShowAddModal(true)}>Add Employee</Button>}
          {activeTab === 'jobs' && canManageJobs && <Button variant="primary" leftIcon={<Plus size={14} />} onClick={() => setShowJobModal(true)}>Post Job</Button>}
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4, overflowX: 'auto', paddingBottom: 4 }}>
        {TABS.map(tab => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              style={{
                display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 8,
                border: active ? '1px solid var(--brand)' : '1px solid var(--border)',
                background: active ? 'rgba(25,118,210,0.08)' : 'var(--bg2)',
                color: active ? 'var(--brand)' : 'var(--text3)',
                fontSize: 12, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap', transition: '0.2s',
              }}>
              <Icon size={14} /> {tab.label}
            </button>
          );
        })}
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[
          { label: 'Total Staff', value: employees.length, icon: <Users size={16} /> },
          { label: 'Online Now', value: onlineCount, icon: <UserCheck size={16} /> },
          { label: 'Departments', value: deptCount || '—', icon: <Building2 size={16} /> },
          { label: 'Open Jobs', value: jobs.filter(j => j.is_active).length, icon: <Briefcase size={16} /> },
          { label: 'Time Off Waiting', value: pendingTimeOff, icon: <Calendar size={16} /> },
        ].map((s, i) => (
          <HoverCard key={i}>
            <div className="flex items-center justify-between mb-2">
              <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{s.label}</span>
              <span style={{ color: 'var(--brand)' }}>{s.icon}</span>
            </div>
            <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text)' }}>{s.value}</div>
          </HoverCard>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20"><LoadingSpinner size={28} /></div>
      ) : (
        <>
          {/* ===== DIRECTORY TAB ===== */}
          {activeTab === 'directory' && (
            <div className="space-y-4">
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }} data-hr-filters>
                <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: 340 }}>
                  <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
                  <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name, role or department"
                    aria-label="Search employees" data-hr-search style={{ ...inputStyle, paddingLeft: 30 }} />
                </div>
                <select value={deptFilter} onChange={e => setDeptFilter(e.target.value)} aria-label="Department" data-hr-dept
                  style={{ ...inputStyle, width: 'auto', minWidth: 170, cursor: 'pointer' }}>
                  <option value="all">All departments</option>
                  {departments.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
                <div role="group" aria-label="Show people who are" style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {PRESENCE_FILTERS.map(([id, label]) => (
                    <button key={id} type="button" aria-pressed={presenceFilter === id} onClick={() => setPresenceFilter(id)}
                      data-hr-presence-filter={id} style={chipStyle(presenceFilter === id)}>
                      {id !== 'all' && <PresenceDot state={id} size={7} />}
                      {label}
                      <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)' }}>{presenceCounts[id] || 0}</span>
                    </button>
                  ))}
                </div>
                {filtering && (
                  <button type="button" onClick={clearFilters} data-hr-clear
                    style={{ ...chipStyle(false), border: 'none', background: 'none', color: 'var(--text3)' }}>
                    <X size={13} /> Clear
                  </button>
                )}
              </div>
              {!loadError && employees.length > 0 && (
                <p style={{ fontSize: 12, color: 'var(--text3)', margin: 0 }} data-hr-count>
                  {filtering ? `${filtered.length} of ${employees.length} people` : `${employees.length} ${employees.length === 1 ? 'person' : 'people'}`}
                  {' '}&middot; Message anyone straight from their row.
                </p>
              )}
              {loadError ? (
                <div style={{ ...cardBase, textAlign: 'center', padding: 28 }}>
                  <p style={{ color: 'var(--text2)', fontSize: 13, margin: '0 0 12px' }}>Couldn't load the employee list. Check your connection and try again.</p>
                  <Button variant="primary" onClick={load}>Try again</Button>
                </div>
              ) : filtered.length === 0 ? (
                <EmptyState icon={<Users size={24} />}
                  title={filtering ? 'No one matches those filters' : 'No employee records yet'}
                  description={filtering ? 'Try another name or role, or clear the filters.'
                    : isHRAdmin ? 'Add a record for each person on your team: their role, department and start date.'
                      : 'Workspace owners and admins add employee records here.'}
                  actionLabel={filtering ? 'Clear filters' : isHRAdmin ? 'Add Employee' : undefined}
                  onAction={filtering ? clearFilters : isHRAdmin ? () => setShowAddModal(true) : undefined} />
              ) : (
                <>
                {/* Phones: one card per person, the Message button in reach */}
                <div className="sm:hidden" style={{ display: 'flex', flexDirection: 'column', gap: 8 }} data-hr-cards>
                  {filtered.map((emp, i) => {
                    const u = emp.user || {};
                    const name = nameOf(u);
                    const state = stateOf(emp);
                    const isMe = u.id === me?.id;
                    return (
                      <div key={emp.id || i} data-hr-card={u.id} style={{ ...cardBase, padding: 12, display: 'flex', alignItems: 'center', gap: 10 }}>
                        <Avatar user={u} size={36} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}{isMe && <span style={{ fontWeight: 600, color: 'var(--text3)' }}> (you)</span>}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--text3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{[emp.position || emp.job_title, emp.department].filter(Boolean).join(' \u00b7 ') || '\u2014'}</div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 3, fontSize: 11.5, fontWeight: 600, color: state === 'offline' ? 'var(--text3)' : 'var(--text2)' }}>
                            <PresenceDot state={state} size={7} /> {PRESENCE_LABEL[state] || 'Offline'}
                          </div>
                        </div>
                        {!isMe && u.id && (
                          <button type="button" onClick={() => messagePerson(u)} aria-label={`Message ${name}`} data-hr-card-message={u.id}
                            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 40, height: 40, borderRadius: 10, border: '1px solid var(--brand)', background: 'transparent', color: 'var(--brand)', cursor: 'pointer', flexShrink: 0 }}>
                            <MessageSquare size={16} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="hidden sm:block" style={cardBase}>
                  <div className="overflow-x-auto" style={{ WebkitOverflowScrolling: 'touch' }}>
                    <table style={{ width: '100%', minWidth: 820, borderCollapse: 'collapse', fontSize: 13 }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid var(--border)' }}>
                          {['Employee', 'Role', 'Department', 'Status', 'Started', ''].map((h, hi) => (
                            <th key={h || hi} style={{ textAlign: h ? 'left' : 'right', padding: '8px 12px', fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.map((emp, i) => {
                          const u = emp.user || {};
                          const name = nameOf(u);
                          const presence = presenceOf(emp);
                          const state = presence.status || 'offline';
                          const StatusIcon = presence.status_text ? statusIcon(presence.status_icon) : null;
                          const isMe = u.id === me?.id;
                          return (
                            <tr key={emp.id || i} data-hr-row={u.id} style={{ borderBottom: '1px solid var(--border)', transition: 'background 0.15s' }}
                              onMouseEnter={e => e.currentTarget.style.background = 'var(--bg3)'}
                              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                              <td style={{ padding: '10px 12px' }}>
                                <div className="flex items-center gap-3">
                                  <Avatar user={u} size={28} />
                                  <div style={{ minWidth: 0 }}>
                                    <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', margin: 0 }}>{name}{isMe && <span style={{ fontWeight: 600, color: 'var(--text3)' }}> (you)</span>}</p>
                                    <p style={{ fontSize: 11, color: 'var(--text3)', margin: 0 }}>{u.email || emp.email}</p>
                                  </div>
                                </div>
                              </td>
                              <td style={{ padding: '10px 12px' }}><Badge variant="secondary">{emp.position || emp.job_title || emp.role || '—'}</Badge></td>
                              <td style={{ padding: '10px 12px', fontSize: 12, color: 'var(--text3)' }}>{emp.department || '—'}</td>
                              <td style={{ padding: '10px 12px', maxWidth: 220 }}>
                                <div className="flex items-center gap-2" data-hr-presence={state}>
                                  <PresenceDot state={state} size={7} />
                                  <span style={{ fontSize: 12, color: state === 'offline' ? 'var(--text3)' : 'var(--text2)', fontWeight: 600 }}>{PRESENCE_LABEL[state] || 'Offline'}</span>
                                </div>
                                {StatusIcon && (
                                  <div title={presence.status_text} data-hr-status style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 3, fontSize: 11, color: 'var(--text3)', overflow: 'hidden' }}>
                                    <StatusIcon size={11} style={{ flexShrink: 0, color: 'var(--brand)' }} />
                                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{presence.status_text}</span>
                                  </div>
                                )}
                              </td>
                              <td style={{ padding: '10px 12px', fontSize: 12, color: 'var(--text3)' }}>{emp.hire_date ? format(new Date(`${emp.hire_date}T00:00:00`), 'MMM d, yyyy') : '—'}</td>
                              <td style={{ padding: '10px 12px', textAlign: 'right' }}>
                                {!isMe && u.id && (
                                  <button type="button" onClick={() => messagePerson(u)} aria-label={`Message ${name}`} title={`Send ${name} a direct message`} data-hr-message={u.id}
                                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 8, border: '1px solid var(--brand)', background: 'transparent', color: 'var(--brand)', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', transition: 'background 0.15s, color 0.15s' }}
                                    onMouseEnter={e => { e.currentTarget.style.background = 'var(--brand)'; e.currentTarget.style.color = '#fff'; }}
                                    onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--brand)'; }}>
                                    <MessageSquare size={13} /> Message
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
                </>
              )}
            </div>
          )}

          {/* ===== JOB POSTINGS TAB ===== */}
          {activeTab === 'jobs' && (
            <div className="space-y-4">
              {jobsUnavailable && (
                <div style={{ ...miniCard, display: 'flex', alignItems: 'center', gap: 8, borderLeft: '3px solid var(--brand)' }}>
                  <AlertTriangle size={14} style={{ color: 'var(--brand)', flexShrink: 0 }} />
                  <span style={{ fontSize: 12, color: 'var(--text2)' }}>Couldn't reach the server — job postings can't be loaded or created right now.</span>
                </div>
              )}
              {jobs.length === 0 ? (
                <EmptyState icon={<Briefcase size={24} />} title="No job postings" description={canManageJobs ? 'Create your first job posting to start recruiting.' : 'No open positions right now. Workspace owners and admins can post new jobs here.'} actionLabel={canManageJobs ? 'Post Job' : undefined} onAction={canManageJobs ? () => setShowJobModal(true) : undefined} />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {jobs.map((job, i) => {
                    const deadlinePassed = job.deadline && new Date(job.deadline) < new Date();
                    const isOpen = job.is_active && !deadlinePassed;
                    const skillList = (job.skills || '').split(',').map(s => s.trim()).filter(Boolean);
                    return (
                    <HoverCard key={job.id || i} onClick={() => setSelectedJob(job)} style={{ cursor: 'pointer' }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
                        <div style={{ width: 42, height: 42, borderRadius: 10, background: 'rgba(25,118,210,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--brand)', flexShrink: 0 }}>
                          <Briefcase size={18} />
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
                            <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>{job.title}</span>
                            <span style={jobPill(isOpen)}>
                              {isOpen ? 'Open' : deadlinePassed ? 'Deadline passed' : 'Closed'}
                            </span>
                            <Badge variant="secondary">{job.job_type}</Badge>
                            {job.screening && <span style={pillStyle('var(--brand)', 'rgba(25,118,210,0.08)')} title="Applicants apply on RemoTeam and are checked by AI Candidate Screening"><ShieldCheck size={10} /> AI screening</span>}
                          </div>
                          <div style={{ display: 'flex', gap: 16, fontSize: 11, color: 'var(--text3)', marginBottom: 6, flexWrap: 'wrap' }}>
                            {job.department && <span className="flex items-center gap-1"><Building2 size={10} /> {job.department}</span>}
                            {job.location && <span className="flex items-center gap-1"><MapPin size={10} /> {job.location}</span>}
                            <span className="flex items-center gap-1"><Clock size={10} /> Posted {job.posted_at ? format(new Date(job.posted_at), 'MMM d') : '—'}</span>
                            {job.deadline && <span className="flex items-center gap-1"><Calendar size={10} /> Apply by {format(new Date(job.deadline), 'MMM d, yyyy')}</span>}
                          </div>
                          {job.description && <p style={{ fontSize: 12, color: 'var(--text3)', margin: '0 0 8px', lineHeight: 1.5 }}>{job.description}</p>}
                          {skillList.length > 0 && (
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                              {skillList.map((s, si) => (
                                <span key={si} style={pillStyle('var(--text2)', 'var(--bg3)')}><Tag size={9} /> {s}</span>
                              ))}
                            </div>
                          )}
                          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
                            {job.apply_url && (
                              <a href={job.apply_url} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()}
                                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: 'var(--brand)', textDecoration: 'none' }}>
                                {job.screening ? 'Apply on RemoTeam' : 'Apply on official form'} <ExternalLink size={12} />
                              </a>
                            )}
                            {job.screening && canManageJobs && (
                              <button onClick={e => { e.stopPropagation(); navigate(`/recruitment/vacancies/${job.screening.vacancy}`); }}
                                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: 'var(--text2)', background: 'none', border: 'none', padding: 0, cursor: 'pointer', minHeight: 0, fontFamily: 'inherit' }}>
                                <Users size={12} /> See applicants
                              </button>
                            )}
                          </div>
                        </div>
                        {canManageJobs && (
                          <button onClick={e => { e.stopPropagation(); removeJob(job.id); }} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: 4, flexShrink: 0 }} title="Remove">
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </HoverCard>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ===== LEAVE MANAGEMENT TAB ===== */}
          {activeTab === 'leaves' && <TimeOffBoard embedded />}

          {/* ===== ORG CHART TAB ===== */}
          {activeTab === 'orgchart' && (
            <div className="space-y-4">
              {Object.keys(deptGroups).length === 0 ? (
                <EmptyState icon={<Building2 size={24} />} title="No organization data" description="Add employees with departments to build an org chart." />
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
                  {Object.entries(deptGroups).map(([dept, members]) => (
                    <HoverCard key={dept}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                        <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(25,118,210,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--brand)' }}>
                          <Building2 size={16} />
                        </div>
                        <div>
                          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{dept}</div>
                          <div style={{ fontSize: 11, color: 'var(--text3)' }}>{members.length} member{members.length !== 1 ? 's' : ''}</div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {members.map((emp, i) => {
                          const u = emp.user || {};
                          const name = nameOf(u);
                          const state = stateOf(emp);
                          return (
                            <div key={emp.id || i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 0' }}>
                              <Avatar user={u} size={28} />
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>{name}</div>
                                <div style={{ fontSize: 10, color: 'var(--text3)' }}>{emp.position || emp.job_title || emp.role || '—'}</div>
                              </div>
                              <span title={PRESENCE_LABEL[state] || 'Offline'} style={{ display: 'inline-flex' }}><PresenceDot state={state} size={7} /></span>
                              {u.id && u.id !== me?.id && (
                                <button type="button" onClick={() => messagePerson(u)} aria-label={`Message ${name}`} title="Message"
                                  style={{ background: 'none', border: 'none', width: 28, height: 28, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text3)', cursor: 'pointer' }}
                                  onMouseEnter={e => { e.currentTarget.style.color = 'var(--brand)'; e.currentTarget.style.background = 'var(--bg3)'; }}
                                  onMouseLeave={e => { e.currentTarget.style.color = 'var(--text3)'; e.currentTarget.style.background = 'none'; }}>
                                  <MessageSquare size={14} />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </HoverCard>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ===== PAYROLL TAB (owners and admins only) ===== */}
          {activeTab === 'payroll' && !isHRAdmin && (
            <EmptyState icon={<Shield size={24} />} title="Payroll is private" description="Only workspace owners and admins can see pay." />
          )}
          {activeTab === 'payroll' && isHRAdmin && (() => {
            // employee.salary is the stored annual salary (EmployeeProfile.salary).
            // People without one are left out of the totals, not counted as $0.
            const salaried = employees.map(e => parseFloat(e.salary)).filter(v => !isNaN(v) && v > 0);
            const totalAnnual = salaried.reduce((a, v) => a + v, 0);
            const avgAnnual = salaried.length > 0 ? totalAnnual / salaried.length : 0;
            const money = (v) => `$${Math.round(v).toLocaleString()}`;
            return (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  { label: 'Monthly Payroll', value: salaried.length ? money(totalAnnual / 12) : '—', icon: <DollarSign size={16} />, desc: 'All annual salaries ÷ 12' },
                  { label: 'Average Salary', value: avgAnnual > 0 ? money(avgAnnual) : '—', icon: <TrendingUp size={16} />, desc: 'Per year, per person' },
                  { label: 'Salaries on File', value: `${salaried.length} of ${employees.length}`, icon: <Users size={16} />,
                    desc: salaried.length < employees.length ? 'Add the missing ones to complete the totals' : 'Everyone has a salary recorded' },
                ].map((s, i) => (
                  <HoverCard key={i}>
                    <div className="flex items-center justify-between mb-2">
                      <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{s.label}</span>
                      <span style={{ color: 'var(--brand)' }}>{s.icon}</span>
                    </div>
                    <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)' }}>{s.value}</div>
                    <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 2 }}>{s.desc}</div>
                  </HoverCard>
                ))}
              </div>

              <HoverCard>
                <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 4px' }} className="flex items-center gap-2">
                  <DollarSign size={14} style={{ color: 'var(--brand)' }} /> Employee pay
                </h3>
                <p style={{ fontSize: 11, color: 'var(--text3)', margin: '0 0 14px' }}>Only workspace owners and admins can see this.</p>
                {employees.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: 20, color: 'var(--text3)', fontSize: 12 }}>No employee records yet</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table style={{ width: '100%', minWidth: 600, borderCollapse: 'collapse', fontSize: 13 }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid var(--border)' }}>
                          {['Employee', 'Department', 'Role', 'Per year', 'Per month'].map(h => (
                            <th key={h} style={{ textAlign: 'left', padding: '8px 12px', fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {employees.map((emp, i) => {
                          const u = emp.user || {};
                          const name = u.first_name ? `${u.first_name} ${u.last_name || ''}` : u.username || '—';
                          const salary = parseFloat(emp.salary);
                          const hasSalary = !isNaN(salary) && salary > 0;
                          return (
                            <tr key={emp.id || i} style={{ borderBottom: '1px solid var(--border)', transition: 'background 0.15s' }}
                              onMouseEnter={e => e.currentTarget.style.background = 'var(--bg3)'}
                              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                              <td style={{ padding: '10px 12px' }}>
                                <div className="flex items-center gap-3">
                                  <Avatar user={u} size={24} />
                                  <span style={{ fontWeight: 600, color: 'var(--text)' }}>{name}</span>
                                </div>
                              </td>
                              <td style={{ padding: '10px 12px', color: 'var(--text3)' }}>{emp.department || '—'}</td>
                              <td style={{ padding: '10px 12px', color: 'var(--text3)' }}>{emp.position || '—'}</td>
                              <td style={{ padding: '10px 12px', fontWeight: 700, color: 'var(--text)' }}>{hasSalary ? money(salary) : <span style={{ color: 'var(--text3)', fontWeight: 400 }}>Not set</span>}</td>
                              <td style={{ padding: '10px 12px', color: 'var(--text2)' }}>{hasSalary ? money(salary / 12) : '—'}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </HoverCard>
            </div>
            );
          })()}
        </>
      )}

      {/* Add Employee Modal */}
      <Modal isOpen={showAddModal} onClose={() => setShowAddModal(false)} title="Add Employee"
        footer={<div className="flex gap-2 justify-end"><Button variant="ghost" onClick={() => setShowAddModal(false)}>Cancel</Button><Button variant="primary" onClick={handleAddEmployee} loading={addLoading}>Add Employee</Button></div>}>
        <form onSubmit={handleAddEmployee} className="space-y-4">
          <div><label style={labelStyle}>Workspace Member *</label>
            <select value={addForm.user_id} onChange={e => setAddForm({...addForm, user_id: e.target.value})} required style={inputStyle}>
              <option value="">Select a member...</option>
              {members.map(m => (
                <option key={m.user.id} value={m.user.id}>
                  {m.user.first_name ? `${m.user.first_name} ${m.user.last_name || ''}`.trim() : m.user.username} ({m.user.email})
                </option>
              ))}
            </select>
          </div>
          <div><label style={labelStyle}>Employee ID *</label><input value={addForm.employee_id} onChange={e => setAddForm({...addForm, employee_id: e.target.value})} placeholder="e.g. EMP-1042" required style={inputStyle} /></div>
          <div><label style={labelStyle}>Position *</label><input value={addForm.position} onChange={e => setAddForm({...addForm, position: e.target.value})} placeholder="e.g. Software Engineer" required style={inputStyle} /></div>
          <div><label style={labelStyle}>Department</label>
            <select value={addForm.department} onChange={e => setAddForm({...addForm, department: e.target.value})} style={inputStyle}>
              <option value="">Select department...</option>
              {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <div><label style={labelStyle}>Hire Date *</label><input type="date" value={addForm.hire_date} onChange={e => setAddForm({...addForm, hire_date: e.target.value})} required style={inputStyle} /></div>
          <div><label style={labelStyle}>Salary</label><input type="number" value={addForm.salary} onChange={e => setAddForm({...addForm, salary: e.target.value})} placeholder="e.g. 85000" style={inputStyle} /></div>
          <div><label style={labelStyle}>Phone</label><input value={addForm.phone} onChange={e => setAddForm({...addForm, phone: e.target.value})} placeholder="Optional" style={inputStyle} /></div>
        </form>
      </Modal>

      {/* Post Job Modal */}
      <Modal isOpen={showJobModal} onClose={() => setShowJobModal(false)} title="Post New Job"
        footer={<div className="flex gap-2 justify-end"><Button variant="ghost" onClick={() => setShowJobModal(false)}>Cancel</Button><Button variant="primary" onClick={handleAddJob} loading={jobSubmitting}>Post Job</Button></div>}>
        <div className="space-y-4">
          <div><label style={labelStyle}>Job Title *</label><input value={jobForm.title} onChange={e => setJobForm({...jobForm, title: e.target.value})} placeholder="e.g. Senior React Developer" style={inputStyle} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label style={labelStyle}>Department</label>
              <select value={jobForm.department} onChange={e => setJobForm({...jobForm, department: e.target.value})} style={inputStyle}>
                <option value="">Select department...</option>
                {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div><label style={labelStyle}>Job Type</label>
              <select value={jobForm.job_type} onChange={e => setJobForm({...jobForm, job_type: e.target.value})} style={inputStyle}>
                {JOB_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label style={labelStyle}>Location *</label><input value={jobForm.location} onChange={e => setJobForm({...jobForm, location: e.target.value})} placeholder="e.g. Remote, New York" style={inputStyle} /></div>
            <div><label style={labelStyle}>Application Deadline *</label><input type="date" value={jobForm.deadline} onChange={e => setJobForm({...jobForm, deadline: e.target.value})} style={inputStyle} /></div>
          </div>
          <div><label style={labelStyle}>Skills Required</label><input value={jobForm.skills} onChange={e => setJobForm({...jobForm, skills: e.target.value})} placeholder="e.g. React, Python, SQL (comma-separated)" style={inputStyle} /></div>
          <div><label style={labelStyle}>Application Link</label><input type="url" value={jobForm.apply_url} onChange={e => setJobForm({...jobForm, apply_url: e.target.value})} placeholder="https://... — where applicants click to apply" style={inputStyle} />
            <p style={{ fontSize: 12, color: 'var(--text3)', margin: '6px 0 0', lineHeight: 1.5 }}>
              Want people to apply on RemoTeam, with AI checking each applicant against your criteria? Create the job in{' '}
              <button type="button" onClick={() => { setShowJobModal(false); navigate('/recruitment'); }} style={{ background: 'none', border: 'none', padding: 0, color: 'var(--brand)', fontWeight: 700, cursor: 'pointer', fontSize: 12, minHeight: 0, fontFamily: 'inherit' }}>AI Candidate Screening</button>
              {' '}and show it here in one click.
            </p>
          </div>
          <div><label style={labelStyle}>Description</label><textarea value={jobForm.description} onChange={e => setJobForm({...jobForm, description: e.target.value})} placeholder="Job description..." rows={3} style={{ ...inputStyle, resize: 'vertical' }} /></div>
          <div><label style={labelStyle}>Requirements</label><textarea value={jobForm.requirements} onChange={e => setJobForm({...jobForm, requirements: e.target.value})} placeholder="Experience, qualifications..." rows={2} style={{ ...inputStyle, resize: 'vertical' }} /></div>
        </div>
      </Modal>

      {/* Job Detail Modal */}
      {selectedJob && (() => {
        const deadlinePassed = selectedJob.deadline && new Date(selectedJob.deadline) < new Date();
        const isOpen = selectedJob.is_active && !deadlinePassed;
        const skillList = (selectedJob.skills || '').split(',').map(s => s.trim()).filter(Boolean);
        return (
          <Modal isOpen={!!selectedJob} onClose={() => setSelectedJob(null)} title={selectedJob.title}
            footer={selectedJob.apply_url ? (
              <a href={selectedJob.apply_url} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
                <Button variant="primary" rightIcon={<ExternalLink size={14} />}>{selectedJob.screening ? 'Apply on RemoTeam' : 'Apply on official form'}</Button>
              </a>
            ) : null}>
            <div className="space-y-4">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={jobPill(isOpen)}>
                  {isOpen ? 'Open' : deadlinePassed ? 'Deadline passed' : 'Closed'}
                </span>
                <Badge variant="secondary">{selectedJob.job_type}</Badge>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, color: 'var(--text2)' }}>
                {selectedJob.department && <span className="flex items-center gap-2"><Building2 size={13} /> {selectedJob.department}</span>}
                {selectedJob.location && <span className="flex items-center gap-2"><MapPin size={13} /> {selectedJob.location}</span>}
                {selectedJob.deadline && <span className="flex items-center gap-2"><Calendar size={13} /> Apply by {format(new Date(selectedJob.deadline), 'MMM d, yyyy')}</span>}
                <span className="flex items-center gap-2"><Clock size={13} /> Posted {selectedJob.posted_at ? format(new Date(selectedJob.posted_at), 'MMM d, yyyy') : '—'}{selectedJob.posted_by_name ? ` by ${selectedJob.posted_by_name}` : ''}</span>
              </div>
              {skillList.length > 0 && (
                <div>
                  <label style={labelStyle}>Skills</label>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {skillList.map((s, si) => <span key={si} style={pillStyle('var(--text2)', 'var(--bg3)')}><Tag size={9} /> {s}</span>)}
                  </div>
                </div>
              )}
              {selectedJob.description && (
                <div>
                  <label style={labelStyle}>Description</label>
                  <p style={{ fontSize: 13, color: 'var(--text2)', margin: 0, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{selectedJob.description}</p>
                </div>
              )}
              {selectedJob.requirements && (
                <div>
                  <label style={labelStyle}>Requirements</label>
                  <p style={{ fontSize: 13, color: 'var(--text2)', margin: 0, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{selectedJob.requirements}</p>
                </div>
              )}
            </div>
          </Modal>
        );
      })()}

    </div>
  );
}
