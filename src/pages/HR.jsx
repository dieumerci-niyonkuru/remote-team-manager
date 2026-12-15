import { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import * as tokens from '../styles/tokens';
import { useStore } from '../store';
import { hr, ws, unwrapData } from '../services/api';
import toast from 'react-hot-toast';
import { getT } from '../i18n';
import { format } from 'date-fns';
import {
  Users, Briefcase, Clock, TrendingUp, Award, UserCheck, Building2, Plus,
  DollarSign, Calendar, FileText, Search, ChevronDown, Mail, MapPin,
  Heart, Shield, Star, Eye, Trash2, Edit2, CheckCircle2, XCircle, AlertTriangle,
  ExternalLink, Tag
} from 'lucide-react';
import { Modal } from '../components/common/Modal';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';
import { Button } from '../components/common/Button';
import Avatar from '../components/common/Avatar';
import { Badge } from '../components/common/Badge';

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

function getStoredLeaves() {
  try { return JSON.parse(localStorage.getItem('rtm-hr-leaves') || '[]'); } catch { return []; }
}
function saveLeaves(leaves) {
  try { localStorage.setItem('rtm-hr-leaves', JSON.stringify(leaves)); } catch {}
}
const emptyJobForm = { title: '', department: '', job_type: 'Full-time', location: '', deadline: '', skills: '', apply_url: '', description: '', requirements: '' };

// Blue-only status colours (brand rule); the icon and word carry the meaning.
const LEAVE_STATUS = {
  pending: { color: '#42A5F5', label: 'Pending' },
  approved: { color: '#1565C0', label: 'Approved' },
  rejected: { color: '#78909C', label: 'Declined' },
};
const jobPill = (open) => (open
  ? pillStyle('#1565C0', 'rgba(21,101,192,0.1)')
  : pillStyle('#78909C', 'rgba(120,144,156,0.12)'));

const DEPARTMENTS = ['Engineering', 'Product', 'Design', 'Marketing', 'Sales', 'HR', 'Finance', 'Operations', 'Support', 'Legal'];
const LEAVE_TYPES = ['Vacation', 'Sick Leave', 'Personal', 'Parental', 'Bereavement', 'Jury Duty'];
const JOB_TYPES = ['Full-time', 'Part-time', 'Contract', 'Internship'];

export default function HR() {
  const { activeWorkspace, lang = 'en' } = useStore();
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

  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [leaveForm, setLeaveForm] = useState({ employee: '', type: 'Vacation', start: '', end: '', reason: '' });
  const [leaves, setLeaves] = useState(() => getStoredLeaves());

  useEffect(() => { if (activeWorkspace) load(); }, [activeWorkspace]);

  // Only real records from this workspace. If the server can't be reached
  // the page says so; it never fills in made-up people.
  const load = async () => {
    if (!activeWorkspace) return;
    const wid = activeWorkspace.id;
    setLoading(true);
    const asList = (r) => (Array.isArray(unwrapData(r)) ? unwrapData(r) : []);
    const [empRes, memRes, jobRes] = await Promise.allSettled([hr.employees(wid), ws.members(wid), hr.jobs(wid)]);
    setLoadError(empRes.status !== 'fulfilled');
    setEmployees(empRes.status === 'fulfilled' ? asList(empRes.value) : []);
    setMembers(memRes.status === 'fulfilled' ? asList(memRes.value) : []);
    setJobsUnavailable(jobRes.status !== 'fulfilled');
    setJobs(jobRes.status === 'fulfilled' ? asList(jobRes.value) : []);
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

  const handleAddLeave = () => {
    if (!leaveForm.employee.trim() || !leaveForm.start) return;
    const newLeave = { id: Date.now(), ...leaveForm, status: 'pending', created: new Date().toISOString() };
    const updated = [newLeave, ...leaves];
    setLeaves(updated);
    saveLeaves(updated);
    setShowLeaveModal(false);
    setLeaveForm({ employee: '', type: 'Vacation', start: '', end: '', reason: '' });
    toast.success('Leave request submitted!');
  };

  const updateLeaveStatus = (id, status) => {
    const updated = leaves.map(l => l.id === id ? { ...l, status } : l);
    setLeaves(updated);
    saveLeaves(updated);
    toast.success(`Leave ${status}`);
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

  const filtered = employees.filter(e => {
    const u = e.user || {};
    const q = search.toLowerCase();
    return !q || (u.first_name || '').toLowerCase().includes(q) || (u.last_name || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q) || (e.department || '').toLowerCase().includes(q) || (e.position || e.job_title || '').toLowerCase().includes(q);
  });

  // Employee records don't carry presence; the workspace member list does.
  const onlineUserIds = useMemo(
    () => new Set(members.filter(m => m.is_online).map(m => m.user?.id)),
    [members]);
  const isOnline = (emp) => onlineUserIds.has(emp.user?.id);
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
    { id: 'leaves', label: 'Leave Management', icon: Calendar },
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
          {activeTab === 'leaves' && <Button variant="primary" leftIcon={<Plus size={14} />} onClick={() => setShowLeaveModal(true)}>Request Leave</Button>}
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
          { label: 'Pending Leaves', value: leaves.filter(l => l.status === 'pending').length, icon: <Calendar size={16} /> },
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
              <div style={{ position: 'relative', maxWidth: 320 }}>
                <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
                <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search employees..."
                  style={{ ...inputStyle, paddingLeft: 30, maxWidth: 320 }} />
              </div>
              {loadError ? (
                <div style={{ ...cardBase, textAlign: 'center', padding: 28 }}>
                  <p style={{ color: 'var(--text2)', fontSize: 13, margin: '0 0 12px' }}>Couldn't load the employee list. Check your connection and try again.</p>
                  <Button variant="primary" onClick={load}>Try again</Button>
                </div>
              ) : filtered.length === 0 ? (
                <EmptyState icon={<Users size={24} />}
                  title={search ? 'No one matches that search' : 'No employee records yet'}
                  description={search ? 'Try a name, email, department or role.'
                    : isHRAdmin ? 'Add a record for each person on your team: their role, department and start date.'
                      : 'Workspace owners and admins add employee records here.'}
                  actionLabel={!search && isHRAdmin ? 'Add Employee' : undefined}
                  onAction={!search && isHRAdmin ? () => setShowAddModal(true) : undefined} />
              ) : (
                <div style={cardBase}>
                  <div className="overflow-x-auto" style={{ WebkitOverflowScrolling: 'touch' }}>
                    <table style={{ width: '100%', minWidth: 700, borderCollapse: 'collapse', fontSize: 13 }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid var(--border)' }}>
                          {['Employee', 'Role', 'Department', 'Status', 'Started'].map(h => (
                            <th key={h} style={{ textAlign: 'left', padding: '8px 12px', fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.map((emp, i) => {
                          const u = emp.user || {};
                          const name = u.first_name ? `${u.first_name} ${u.last_name || ''}` : u.username || emp.name || '—';
                          return (
                            <tr key={emp.id || i} style={{ borderBottom: '1px solid var(--border)', transition: 'background 0.15s' }}
                              onMouseEnter={e => e.currentTarget.style.background = 'var(--bg3)'}
                              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                              <td style={{ padding: '10px 12px' }}>
                                <div className="flex items-center gap-3">
                                  <Avatar user={u} size={28} />
                                  <div>
                                    <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', margin: 0 }}>{name}</p>
                                    <p style={{ fontSize: 11, color: 'var(--text3)', margin: 0 }}>{u.email || emp.email}</p>
                                  </div>
                                </div>
                              </td>
                              <td style={{ padding: '10px 12px' }}><Badge variant="secondary">{emp.position || emp.job_title || emp.role || '—'}</Badge></td>
                              <td style={{ padding: '10px 12px', fontSize: 12, color: 'var(--text3)' }}>{emp.department || '—'}</td>
                              <td style={{ padding: '10px 12px' }}>
                                <div className="flex items-center gap-1">
                                  <div style={{ width: 6, height: 6, borderRadius: '50%', background: isOnline(emp) ? '#10b981' : 'var(--text3)' }} />
                                  <span style={{ fontSize: 11, color: isOnline(emp) ? 'var(--text2)' : 'var(--text3)', fontWeight: 600 }}>{isOnline(emp) ? 'Online' : 'Offline'}</span>
                                </div>
                              </td>
                              <td style={{ padding: '10px 12px', fontSize: 12, color: 'var(--text3)' }}>{emp.hire_date ? format(new Date(`${emp.hire_date}T00:00:00`), 'MMM d, yyyy') : '—'}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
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
                          {job.apply_url && (
                            <a href={job.apply_url} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()}
                              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: 'var(--brand)', textDecoration: 'none' }}>
                              Apply on official form <ExternalLink size={12} />
                            </a>
                          )}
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
          {activeTab === 'leaves' && (
            <div className="space-y-4">
              {/* Leave Stats */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: 'Pending', count: leaves.filter(l => l.status === 'pending').length, color: LEAVE_STATUS.pending.color, icon: <Clock size={14} /> },
                  { label: 'Approved', count: leaves.filter(l => l.status === 'approved').length, color: LEAVE_STATUS.approved.color, icon: <CheckCircle2 size={14} /> },
                  { label: 'Declined', count: leaves.filter(l => l.status === 'rejected').length, color: LEAVE_STATUS.rejected.color, icon: <XCircle size={14} /> },
                  { label: 'Total', count: leaves.length, color: 'var(--brand)', icon: <Calendar size={14} /> },
                ].map((s, i) => (
                  <div key={i} style={miniCard}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                      <span style={{ color: s.color }}>{s.icon}</span>
                      <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase' }}>{s.label}</span>
                    </div>
                    <div style={{ fontSize: 20, fontWeight: 800, color: s.color }}>{s.count}</div>
                  </div>
                ))}
              </div>

              {leaves.length === 0 ? (
                <EmptyState icon={<Calendar size={24} />} title="No leave requests" description="Submit a leave request to get started." actionLabel="Request Leave" onAction={() => setShowLeaveModal(true)} />
              ) : (
                <div style={cardBase}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {leaves.map((leave, i) => {
                      const statusIcons = { pending: <Clock size={12} />, approved: <CheckCircle2 size={12} />, rejected: <XCircle size={12} /> };
                      const c = (LEAVE_STATUS[leave.status] || LEAVE_STATUS.pending).color;
                      return (
                        <div key={leave.id || i} style={{ ...miniCard, borderLeft: `3px solid ${c}` }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                            <div style={{ flex: 1, minWidth: 150 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{leave.employee}</span>
                                <span style={pillStyle(c, `${c}15`)}>{statusIcons[leave.status]} {(LEAVE_STATUS[leave.status] || LEAVE_STATUS.pending).label}</span>
                              </div>
                              <div style={{ display: 'flex', gap: 12, fontSize: 11, color: 'var(--text3)' }}>
                                <span><Badge variant="secondary">{leave.type}</Badge></span>
                                <span>{leave.start}{leave.end ? ` → ${leave.end}` : ''}</span>
                              </div>
                              {leave.reason && <p style={{ fontSize: 11, color: 'var(--text3)', margin: '4px 0 0' }}>{leave.reason}</p>}
                            </div>
                            {leave.status === 'pending' && (
                              <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                                <Button variant="primary" size="sm" leftIcon={<CheckCircle2 size={12} />} onClick={() => updateLeaveStatus(leave.id, 'approved')}>Approve</Button>
                                <Button variant="ghost" size="sm" leftIcon={<XCircle size={12} />} onClick={() => updateLeaveStatus(leave.id, 'rejected')}>Decline</Button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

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
                          const name = u.first_name ? `${u.first_name} ${u.last_name || ''}` : u.username || '—';
                          return (
                            <div key={emp.id || i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 0' }}>
                              <Avatar user={u} size={28} />
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>{name}</div>
                                <div style={{ fontSize: 10, color: 'var(--text3)' }}>{emp.position || emp.job_title || emp.role || '—'}</div>
                              </div>
                              <div style={{ width: 6, height: 6, borderRadius: '50%', background: isOnline(emp) ? '#10b981' : 'var(--text3)', flexShrink: 0 }} title={isOnline(emp) ? 'Online' : 'Offline'} />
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
          <div><label style={labelStyle}>Application Link</label><input type="url" value={jobForm.apply_url} onChange={e => setJobForm({...jobForm, apply_url: e.target.value})} placeholder="https://... — where applicants click to apply" style={inputStyle} /></div>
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
                <Button variant="primary" rightIcon={<ExternalLink size={14} />}>Apply on official form</Button>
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

      {/* Request Leave Modal */}
      <Modal isOpen={showLeaveModal} onClose={() => setShowLeaveModal(false)} title="Request Leave"
        footer={<div className="flex gap-2 justify-end"><Button variant="ghost" onClick={() => setShowLeaveModal(false)}>Cancel</Button><Button variant="primary" onClick={handleAddLeave}>Submit Request</Button></div>}>
        <div className="space-y-4">
          <div><label style={labelStyle}>Employee Name *</label><input value={leaveForm.employee} onChange={e => setLeaveForm({...leaveForm, employee: e.target.value})} placeholder="Your name" style={inputStyle} /></div>
          <div><label style={labelStyle}>Leave Type</label>
            <select value={leaveForm.type} onChange={e => setLeaveForm({...leaveForm, type: e.target.value})} style={inputStyle}>
              {LEAVE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label style={labelStyle}>Start Date *</label><input type="date" value={leaveForm.start} onChange={e => setLeaveForm({...leaveForm, start: e.target.value})} style={inputStyle} /></div>
            <div><label style={labelStyle}>End Date</label><input type="date" value={leaveForm.end} onChange={e => setLeaveForm({...leaveForm, end: e.target.value})} style={inputStyle} /></div>
          </div>
          <div><label style={labelStyle}>Reason</label><textarea value={leaveForm.reason} onChange={e => setLeaveForm({...leaveForm, reason: e.target.value})} placeholder="Optional reason..." rows={2} style={{ ...inputStyle, resize: 'vertical' }} /></div>
        </div>
      </Modal>
    </div>
  );
}
