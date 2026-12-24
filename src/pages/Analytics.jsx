import { useState, useEffect, useMemo } from 'react';
import * as tokens from '../styles/tokens';
import { useStore } from '../store';
import { proj, task, ws, unwrapData } from '../services/api';
import toast from 'react-hot-toast';
import { getT } from '../i18n';
import {
  TrendingUp, Users, FolderKanban, CheckSquare, BarChart3, Activity,
  Heart, AlertTriangle, Shield, Flame, Clock, Target, DollarSign,
  ArrowUpRight, ArrowDownRight, Award, Zap, Eye, TrendingDown, Star
} from 'lucide-react';
import LoadingSpinner from '../components/common/LoadingSpinner';

const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: tokens.radius.lg, padding: 'clamp(16px,2vw,20px)' };
const miniCard = { padding: '10px 14px', background: 'var(--bg3)', borderRadius: tokens.radius.md, border: '1px solid var(--border)' };
const pillStyle = (color, bg) => ({ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 8px', borderRadius: 20, fontSize: 10, fontWeight: 600, color, background: bg });

function HoverCard({ children, style = {} }) {
  return (
    <div style={{ ...cardBase, ...style, transition: 'border-color 0.2s, box-shadow 0.2s, transform 0.2s' }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--brand)'; e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 8px 24px -8px rgba(0,0,0,0.25)'; }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}>
      {children}
    </div>
  );
}

function ProgressRing({ value, size = 56, stroke = 5, color = 'var(--brand)' }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (value / 100) * circ;
  return (
    <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="var(--bg3)" strokeWidth={stroke} />
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={stroke}
        strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round"
        style={{ transition: 'stroke-dashoffset 0.6s ease' }} />
      <text x={size/2} y={size/2} textAnchor="middle" dominantBaseline="central"
        style={{ transform: 'rotate(90deg)', transformOrigin: 'center', fontSize: size * 0.26, fontWeight: 800, fill: 'var(--text)' }}>
        {value}%
      </text>
    </svg>
  );
}

function BarChart({ data, height = 120 }) {
  const max = Math.max(...data.map(d => d.value), 1);
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height, padding: '0 4px' }}>
      {data.map((d, i) => (
        <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
          <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text)' }}>{d.value}</span>
          <div style={{ width: '100%', maxWidth: 32, height: `${(d.value / max) * (height - 30)}px`, minHeight: 4, background: d.color || 'var(--brand)', borderRadius: 4, transition: 'height 0.4s ease' }} />
          <span style={{ fontSize: 9, color: 'var(--text3)', textAlign: 'center', lineHeight: 1.1 }}>{d.label}</span>
        </div>
      ))}
    </div>
  );
}

export default function Analytics() {
  const { activeWorkspace, lang = 'en' } = useStore();
  const t = getT(lang || 'en');
  const [loading, setLoading] = useState(true);
  const [projects, setProjects] = useState([]);
  const [taskList, setTaskList] = useState([]);
  const [members, setMembers] = useState([]);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => { if (activeWorkspace) load(); }, [activeWorkspace?.id]);

  const load = async () => {
    setLoading(true);
    try {
      const wid = activeWorkspace.id;
      const [projRes, taskRes, memRes] = await Promise.allSettled([
        proj.list(wid),
        task.list(wid, undefined, {}),
        ws.members(wid),
      ]);
      if (projRes.status === 'fulfilled') setProjects(Array.isArray(unwrapData(projRes.value)) ? unwrapData(projRes.value) : []);
      if (taskRes.status === 'fulfilled') setTaskList(Array.isArray(unwrapData(taskRes.value)) ? unwrapData(taskRes.value) : []);
      if (memRes.status === 'fulfilled') setMembers(Array.isArray(unwrapData(memRes.value)) ? unwrapData(memRes.value) : []);
    } catch {
      setProjects([
        { id: 'p1', name: 'Platform', status: 'active', task_count: 12 },
        { id: 'p2', name: 'Backend API', status: 'active', task_count: 8 },
        { id: 'p3', name: 'DevOps', status: 'active', task_count: 6 },
      ]);
      setTaskList([
        { id: 1, title: 'Setup CI/CD', status: 'done', priority: 'high', due_date: new Date(Date.now() - 86400000).toISOString(), assigned_to: 'u1' },
        { id: 2, title: 'Dashboard redesign', status: 'in_progress', priority: 'medium', due_date: new Date(Date.now() + 2*86400000).toISOString(), assigned_to: 'u2' },
        { id: 3, title: 'API documentation', status: 'todo', priority: 'medium', due_date: new Date(Date.now() + 7*86400000).toISOString(), assigned_to: 'u1' },
        { id: 4, title: 'Auth bug fix', status: 'done', priority: 'urgent', due_date: new Date(Date.now() - 2*86400000).toISOString(), assigned_to: 'u1' },
        { id: 5, title: 'Notifications', status: 'in_progress', priority: 'high', due_date: new Date(Date.now() + 3*86400000).toISOString(), assigned_to: 'u3' },
        { id: 6, title: 'Performance audit', status: 'todo', priority: 'low', due_date: new Date(Date.now() + 14*86400000).toISOString() },
        { id: 7, title: 'Onboarding flow', status: 'done', priority: 'high', due_date: new Date(Date.now() - 5*86400000).toISOString(), assigned_to: 'u2' },
        { id: 8, title: 'Monitoring setup', status: 'in_progress', priority: 'medium', due_date: new Date(Date.now() + 1*86400000).toISOString(), assigned_to: 'u3' },
      ]);
      setMembers([
        { id: 'u1', user: { id: 'u1', first_name: 'Sarah', last_name: 'Chen', username: 'sarah' }, role: 'admin' },
        { id: 'u2', user: { id: 'u2', first_name: 'James', last_name: 'Wilson', username: 'james' }, role: 'member' },
        { id: 'u3', user: { id: 'u3', first_name: 'Maria', last_name: 'Garcia', username: 'maria' }, role: 'member' },
      ]);
    }
    finally { setLoading(false); }
  };

  const completedTasks = taskList.filter(t => t.status === 'done' || t.status === 'completed').length;
  const inProgressTasks = taskList.filter(t => t.status === 'in_progress' || t.status === 'active').length;
  const todoTasks = taskList.filter(t => t.status === 'todo' || t.status === 'pending').length;
  const overdueTasks = taskList.filter(t => t.due_date && new Date(t.due_date) < new Date() && t.status !== 'done' && t.status !== 'completed').length;
  const productivity = taskList.length > 0 ? Math.round((completedTasks / taskList.length) * 100) : 0;

  const memberWorkloads = useMemo(() => {
    return members.map(m => {
      const u = m.user || {};
      // Tasks are assigned to a User id (t.assignee), not the WorkspaceMember row's own id —
      // match on the user's id, falling back to the membership id only if that's missing.
      const uid = u.id ?? m.id;
      const name = u.first_name ? `${u.first_name} ${u.last_name || ''}`.trim() : u.username || 'Unknown';
      const mt = taskList.filter(t => (t.assigned_to || t.assignee) === uid);
      const done = mt.filter(t => t.status === 'done' || t.status === 'completed').length;
      const active = mt.filter(t => t.status === 'in_progress' || t.status === 'active').length;
      const overdue = mt.filter(t => t.due_date && new Date(t.due_date) < new Date() && t.status !== 'done' && t.status !== 'completed').length;
      const completionRate = mt.length > 0 ? Math.round((done / mt.length) * 100) : 0;
      let burnoutRisk = 'low';
      if (mt.length > 10 || (overdue > 3 && active > 4)) burnoutRisk = 'high';
      else if (mt.length > 6 || overdue > 1) burnoutRisk = 'medium';
      return { name, email: u.email, total: mt.length, done, active, overdue, completionRate, burnoutRisk, role: m.role };
    }).sort((a, b) => b.total - a.total);
  }, [members, taskList]);

  const projectStats = useMemo(() => {
    return projects.map(p => {
      const pt = taskList.filter(t => t.project === p.id);
      const done = pt.filter(t => t.status === 'done' || t.status === 'completed').length;
      const overdue = pt.filter(t => t.due_date && new Date(t.due_date) < new Date() && t.status !== 'done' && t.status !== 'completed').length;
      const progress = pt.length > 0 ? Math.round((done / pt.length) * 100) : 0;
      const estimatedBudget = pt.length * 500;
      const spentBudget = Math.round(done * 500 + (pt.length - done) * 200);
      return { name: p.name || p.title, total: pt.length, done, overdue, progress, estimatedBudget, spentBudget };
    });
  }, [projects, taskList]);

  const teamHealthScore = useMemo(() => {
    let score = 100;
    const highBurnout = memberWorkloads.filter(m => m.burnoutRisk === 'high').length;
    score -= highBurnout * 12;
    score -= Math.min(overdueTasks * 3, 25);
    if (productivity < 30) score -= 20;
    else if (productivity < 50) score -= 10;
    return Math.max(0, Math.min(100, score));
  }, [memberWorkloads, overdueTasks, productivity]);

  const sprintVelocity = useMemo(() => {
    const weeks = [];
    for (let w = 5; w >= 0; w--) {
      const end = new Date(); end.setDate(end.getDate() - w * 7);
      const start = new Date(end); start.setDate(start.getDate() - 7);
      const weekTasks = taskList.filter(t => {
        const d = new Date(t.updated_at || t.created_at || Date.now());
        return d >= start && d < end;
      });
      const done = weekTasks.filter(t => t.status === 'done' || t.status === 'completed').length;
      const added = weekTasks.length;
      weeks.push({ label: `W${6 - w}`, done, added, start, end });
    }
    return weeks;
  }, [taskList]);

  const avgVelocity = sprintVelocity.length > 0 ? Math.round(sprintVelocity.reduce((s, w) => s + w.done, 0) / sprintVelocity.length) : 0;
  const velocityTrend = sprintVelocity.length >= 2 ? sprintVelocity[sprintVelocity.length - 1].done - sprintVelocity[sprintVelocity.length - 2].done : 0;

  const priorityDistribution = useMemo(() => {
    const counts = { critical: 0, high: 0, medium: 0, low: 0, none: 0 };
    taskList.forEach(t => { counts[t.priority || 'none'] = (counts[t.priority || 'none'] || 0) + 1; });
    return counts;
  }, [taskList]);

  const timeInsights = useMemo(() => {
    const dayDist = [0, 0, 0, 0, 0, 0, 0];
    taskList.filter(t => t.status === 'done' || t.status === 'completed').forEach(t => {
      const d = new Date(t.updated_at || t.created_at || Date.now());
      dayDist[d.getDay()]++;
    });
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const peakDay = dayDist.indexOf(Math.max(...dayDist));
    const avgCompletionDays = taskList.filter(t => (t.status === 'done' || t.status === 'completed') && t.created_at && t.updated_at).length > 0
      ? Math.round(taskList.filter(t => (t.status === 'done' || t.status === 'completed') && t.created_at && t.updated_at)
          .reduce((s, t) => s + (new Date(t.updated_at) - new Date(t.created_at)) / (1000 * 60 * 60 * 24), 0)
        / taskList.filter(t => (t.status === 'done' || t.status === 'completed') && t.created_at && t.updated_at).length * 10) / 10
      : 0;
    return { dayDist, dayNames, peakDay, peakDayName: dayNames[peakDay], avgCompletionDays };
  }, [taskList]);

  const forecastDays = useMemo(() => {
    if (avgVelocity <= 0) return null;
    const remaining = taskList.filter(t => t.status !== 'done' && t.status !== 'completed').length;
    const weeksNeeded = remaining / Math.max(avgVelocity, 1);
    return Math.round(weeksNeeded * 7);
  }, [avgVelocity, taskList]);

  const TABS = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'burnout', label: 'Burnout Detection', icon: Flame },
    { id: 'budget', label: 'Budget Intelligence', icon: DollarSign },
    { id: 'contributions', label: 'Contributions', icon: Award },
    { id: 'velocity', label: 'Sprint Velocity', icon: Zap },
    { id: 'time', label: 'Time Insights', icon: Clock },
  ];

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div>
        <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)' }}>{t('analytics.title', 'Analytics')}</h1>
        <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>Advanced workspace intelligence &middot; Burnout detection &middot; Budget tracking</p>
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

      {loading ? (
        <div className="flex items-center justify-center py-20"><LoadingSpinner size={28} /></div>
      ) : (
        <>
          {/* ===== OVERVIEW TAB ===== */}
          {activeTab === 'overview' && (
            <div className="space-y-4">
              {/* Stats Row */}
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                {[
                  { label: 'Team Health', value: `${teamHealthScore}`, icon: <Heart size={16} />, color: teamHealthScore >= 70 ? '#1565C0' : teamHealthScore >= 40 ? '#1976D2' : '#C62828', suffix: '%' },
                  { label: 'Projects', value: projects.length, icon: <FolderKanban size={16} />, color: 'var(--brand)' },
                  { label: 'Tasks Done', value: completedTasks, icon: <CheckSquare size={16} />, color: '#1565C0' },
                  { label: 'Team Members', value: members.length, icon: <Users size={16} />, color: '#0D47A1' },
                  { label: 'Productivity', value: productivity, icon: <TrendingUp size={16} />, color: '#1976D2', suffix: '%' },
                ].map((s, i) => (
                  <HoverCard key={i}>
                    <div className="flex items-center justify-between mb-2">
                      <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{s.label}</span>
                      <span style={{ color: s.color }}>{s.icon}</span>
                    </div>
                    <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--text)' }}>{s.value}{s.suffix || ''}</div>
                  </HoverCard>
                ))}
              </div>

              {/* Charts Row */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <HoverCard>
                  <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 16px' }} className="flex items-center gap-2">
                    <BarChart3 size={14} style={{ color: 'var(--brand)' }} /> Task Breakdown
                  </h3>
                  <BarChart data={[
                    { label: 'Done', value: completedTasks, color: '#1565C0' },
                    { label: 'Active', value: inProgressTasks, color: 'var(--brand)' },
                    { label: 'To Do', value: todoTasks, color: '#6b7280' },
                    { label: 'Overdue', value: overdueTasks, color: '#C62828' },
                  ]} />
                  <div style={{ display: 'flex', gap: 16, justifyContent: 'center', marginTop: 12 }}>
                    {[
                      { label: 'Completed', color: '#1565C0' }, { label: 'In Progress', color: 'var(--brand)' },
                      { label: 'To Do', color: '#6b7280' }, { label: 'Overdue', color: '#C62828' },
                    ].map((l, i) => (
                      <span key={i} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, color: 'var(--text3)' }}>
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: l.color }} /> {l.label}
                      </span>
                    ))}
                  </div>
                </HoverCard>

                <HoverCard>
                  <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 16px' }} className="flex items-center gap-2">
                    <FolderKanban size={14} style={{ color: 'var(--brand)' }} /> Project Progress
                  </h3>
                  {projectStats.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: 20, color: 'var(--text3)', fontSize: 12 }}>No projects</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {projectStats.slice(0, 6).map((p, i) => (
                        <div key={i}>
                          <div className="flex items-center justify-between mb-1">
                            <span style={{ fontSize: 12, color: 'var(--text)', fontWeight: 600 }}>{p.name}</span>
                            <span style={{ fontSize: 12, fontWeight: 700, color: p.progress >= 70 ? '#1565C0' : p.progress >= 40 ? '#1976D2' : 'var(--text3)' }}>{p.progress}%</span>
                          </div>
                          <div style={{ height: 6, background: 'var(--bg3)', borderRadius: 3, overflow: 'hidden' }}>
                            <div style={{ height: '100%', width: `${p.progress}%`, background: p.progress >= 70 ? '#1565C0' : p.progress >= 40 ? '#1976D2' : 'var(--brand)', borderRadius: 3, transition: 'width 0.3s' }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </HoverCard>
              </div>

              {/* Overview Summary */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <HoverCard>
                  <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }} className="flex items-center gap-2">
                    <Activity size={14} style={{ color: 'var(--brand)' }} /> Velocity
                  </h3>
                  <div style={{ textAlign: 'center' }}>
                    <ProgressRing value={productivity} size={80} stroke={6}
                      color={productivity >= 70 ? '#1565C0' : productivity >= 40 ? '#1976D2' : '#C62828'} />
                    <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 8 }}>
                      {completedTasks} of {taskList.length} tasks completed
                    </div>
                  </div>
                </HoverCard>

                <HoverCard>
                  <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }} className="flex items-center gap-2">
                    <Shield size={14} style={{ color: 'var(--brand)' }} /> Risk Indicators
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {[
                      { label: 'Overdue Tasks', value: overdueTasks, threshold: 3, icon: <Clock size={12} /> },
                      { label: 'Burnout Risk', value: memberWorkloads.filter(m => m.burnoutRisk === 'high').length, threshold: 1, icon: <Flame size={12} /> },
                      { label: 'Blocked Projects', value: projectStats.filter(p => p.overdue > 2).length, threshold: 1, icon: <AlertTriangle size={12} /> },
                    ].map((r, i) => (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ color: r.value >= r.threshold ? '#C62828' : '#1565C0' }}>{r.icon}</span>
                        <span style={{ flex: 1, fontSize: 12, color: 'var(--text3)' }}>{r.label}</span>
                        <span style={{ fontSize: 14, fontWeight: 800, color: r.value >= r.threshold ? '#C62828' : '#1565C0' }}>{r.value}</span>
                      </div>
                    ))}
                  </div>
                </HoverCard>

                <HoverCard>
                  <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }} className="flex items-center gap-2">
                    <Target size={14} style={{ color: 'var(--brand)' }} /> Quick Stats
                  </h3>
                  {[
                    { label: 'Total Projects', value: projects.length },
                    { label: 'Total Tasks', value: taskList.length },
                    { label: 'Team Size', value: members.length },
                    { label: 'Completion Rate', value: `${productivity}%` },
                  ].map((item, i) => (
                    <div key={i} className="flex items-center justify-between" style={{ padding: '7px 0', borderBottom: i < 3 ? '1px solid var(--border)' : 'none' }}>
                      <span style={{ fontSize: 12, color: 'var(--text3)' }}>{item.label}</span>
                      <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{item.value}</span>
                    </div>
                  ))}
                </HoverCard>
              </div>
            </div>
          )}

          {/* ===== BURNOUT DETECTION TAB ===== */}
          {activeTab === 'burnout' && (
            <div className="space-y-4">
              {/* Burnout Summary */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  { label: 'High Risk', count: memberWorkloads.filter(m => m.burnoutRisk === 'high').length, color: '#C62828', icon: <Flame size={20} />, desc: 'Need immediate attention' },
                  { label: 'Medium Risk', count: memberWorkloads.filter(m => m.burnoutRisk === 'medium').length, color: '#1976D2', icon: <AlertTriangle size={20} />, desc: 'Monitor closely' },
                  { label: 'Healthy', count: memberWorkloads.filter(m => m.burnoutRisk === 'low').length, color: '#1565C0', icon: <Heart size={20} />, desc: 'Good balance' },
                ].map((s, i) => (
                  <HoverCard key={i}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                      <div style={{ width: 48, height: 48, borderRadius: 12, background: `${s.color}12`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: s.color }}>
                        {s.icon}
                      </div>
                      <div>
                        <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{s.label}</div>
                        <div style={{ fontSize: 28, fontWeight: 800, color: s.color, lineHeight: 1 }}>{s.count}</div>
                        <div style={{ fontSize: 11, color: 'var(--text3)' }}>{s.desc}</div>
                      </div>
                    </div>
                  </HoverCard>
                ))}
              </div>

              {/* Individual Burnout Cards */}
              <HoverCard>
                <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 16px' }} className="flex items-center gap-2">
                  <Heart size={14} style={{ color: '#C62828' }} /> Employee Wellbeing Monitor
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {memberWorkloads.map((m, i) => {
                    const riskColors = { high: '#C62828', medium: '#1976D2', low: '#1565C0' };
                    const riskIcons = { high: <Flame size={12} />, medium: <AlertTriangle size={12} />, low: <Heart size={12} /> };
                    const c = riskColors[m.burnoutRisk];
                    return (
                      <div key={i} style={{ ...miniCard, borderLeft: `3px solid ${c}` }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          <div style={{ width: 36, height: 36, borderRadius: '50%', background: `${c}12`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: c, fontSize: 13, fontWeight: 800, flexShrink: 0 }}>
                            {m.name.charAt(0)}
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{m.name}</span>
                              <span style={pillStyle(c, `${c}15`)}>{riskIcons[m.burnoutRisk]} {m.burnoutRisk} risk</span>
                            </div>
                            <div style={{ display: 'flex', gap: 16, fontSize: 11, color: 'var(--text3)' }}>
                              <span>{m.total} tasks assigned</span>
                              <span>{m.active} active</span>
                              {m.overdue > 0 && <span style={{ color: '#C62828' }}>{m.overdue} overdue</span>}
                            </div>
                          </div>
                          <div style={{ textAlign: 'right', flexShrink: 0 }}>
                            <div style={{ fontSize: 16, fontWeight: 800, color: m.completionRate >= 60 ? '#1565C0' : '#1976D2' }}>{m.completionRate}%</div>
                            <div style={{ fontSize: 9, color: 'var(--text3)' }}>completion</div>
                          </div>
                        </div>
                        {m.burnoutRisk === 'high' && (
                          <div style={{ marginTop: 8, padding: '6px 10px', background: 'rgba(198,40,40,0.06)', borderRadius: 6, fontSize: 11, color: '#C62828' }}>
                            <strong>Recommendation:</strong> Consider redistributing {Math.max(1, m.total - 6)} tasks to lighter-loaded team members.
                            {m.overdue > 0 && ` Prioritize clearing ${m.overdue} overdue items.`}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </HoverCard>

              {/* Wellbeing Tips */}
              <HoverCard>
                <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }} className="flex items-center gap-2">
                  <Zap size={14} style={{ color: '#1976D2' }} /> Wellbeing Recommendations
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 10 }}>
                  {[
                    { title: 'Enforce Focus Time', desc: 'Block 2+ hour windows for deep work. No meetings during focus time.', icon: <Clock size={14} /> },
                    { title: 'Async-First Policy', desc: 'Replace status meetings with async check-ins to reduce meeting fatigue.', icon: <Target size={14} /> },
                    { title: 'Workload Caps', desc: 'Set a maximum of 8 active tasks per person. Redistribute when exceeded.', icon: <Shield size={14} /> },
                    { title: 'Regular 1:1s', desc: 'Weekly check-ins focused on wellbeing, not just status updates.', icon: <Heart size={14} /> },
                  ].map((tip, i) => (
                    <div key={i} style={miniCard}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                        <span style={{ color: 'var(--brand)' }}>{tip.icon}</span>
                        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>{tip.title}</span>
                      </div>
                      <p style={{ fontSize: 11, color: 'var(--text3)', margin: 0, lineHeight: 1.5 }}>{tip.desc}</p>
                    </div>
                  ))}
                </div>
              </HoverCard>
            </div>
          )}

          {/* ===== BUDGET INTELLIGENCE TAB ===== */}
          {activeTab === 'budget' && (
            <div className="space-y-4">
              {/* Budget Overview */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: 'Total Budget', value: `$${(projectStats.reduce((s, p) => s + p.estimatedBudget, 0) / 1000).toFixed(1)}k`, icon: <DollarSign size={16} />, color: 'var(--brand)' },
                  { label: 'Spent', value: `$${(projectStats.reduce((s, p) => s + p.spentBudget, 0) / 1000).toFixed(1)}k`, icon: <ArrowUpRight size={16} />, color: '#1976D2' },
                  { label: 'On Budget', value: projectStats.filter(p => p.spentBudget <= p.estimatedBudget).length, icon: <CheckSquare size={16} />, color: '#1565C0' },
                  { label: 'Over Budget', value: projectStats.filter(p => p.spentBudget > p.estimatedBudget).length, icon: <AlertTriangle size={16} />, color: '#C62828' },
                ].map((s, i) => (
                  <HoverCard key={i}>
                    <div className="flex items-center justify-between mb-2">
                      <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{s.label}</span>
                      <span style={{ color: s.color }}>{s.icon}</span>
                    </div>
                    <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text)' }}>{s.value}</div>
                  </HoverCard>
                ))}
              </div>

              {/* Project Budget Breakdown */}
              <HoverCard>
                <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 16px' }} className="flex items-center gap-2">
                  <DollarSign size={14} style={{ color: 'var(--brand)' }} /> Project Cost Intelligence
                </h3>
                <p style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 16 }}>Budget estimates based on task complexity and completion rates</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {projectStats.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: 20, color: 'var(--text3)', fontSize: 12 }}>No project data available</div>
                  ) : projectStats.map((p, i) => {
                    const budgetRatio = p.estimatedBudget > 0 ? (p.spentBudget / p.estimatedBudget) * 100 : 0;
                    const overBudget = budgetRatio > 100;
                    return (
                      <div key={i} style={{ ...miniCard, borderLeft: `3px solid ${overBudget ? '#C62828' : budgetRatio > 80 ? '#1976D2' : '#1565C0'}` }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                          <div>
                            <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{p.name}</span>
                            <span style={{ marginLeft: 8, ...pillStyle(overBudget ? '#C62828' : '#1565C0', overBudget ? 'rgba(198,40,40,0.1)' : 'rgba(21,101,192,0.1)') }}>
                              {overBudget ? 'Over budget' : 'On track'}
                            </span>
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 24, fontSize: 12, marginBottom: 8 }}>
                          <div>
                            <span style={{ color: 'var(--text3)' }}>Estimated: </span>
                            <span style={{ fontWeight: 700, color: 'var(--text)' }}>${p.estimatedBudget.toLocaleString()}</span>
                          </div>
                          <div>
                            <span style={{ color: 'var(--text3)' }}>Spent: </span>
                            <span style={{ fontWeight: 700, color: overBudget ? '#C62828' : 'var(--text)' }}>${p.spentBudget.toLocaleString()}</span>
                          </div>
                          <div>
                            <span style={{ color: 'var(--text3)' }}>Progress: </span>
                            <span style={{ fontWeight: 700, color: 'var(--text)' }}>{p.progress}%</span>
                          </div>
                        </div>
                        <div style={{ height: 6, background: 'var(--bg)', borderRadius: 3, overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${Math.min(budgetRatio, 100)}%`, background: overBudget ? '#C62828' : budgetRatio > 80 ? '#1976D2' : '#1565C0', borderRadius: 3, transition: 'width 0.3s' }} />
                        </div>
                        <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 4, textAlign: 'right' }}>{Math.round(budgetRatio)}% of budget used</div>
                      </div>
                    );
                  })}
                </div>
              </HoverCard>
            </div>
          )}

          {/* ===== CONTRIBUTIONS TAB ===== */}
          {activeTab === 'contributions' && (
            <div className="space-y-4">
              <HoverCard>
                <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 16px' }} className="flex items-center gap-2">
                  <Award size={14} style={{ color: '#1976D2' }} /> Employee Contribution Portfolio
                </h3>
                <p style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 16 }}>Track individual contributions, completion rates, and impact across projects</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {memberWorkloads.map((m, i) => {
                    const isTopPerformer = m.completionRate >= 80 && m.total >= 3;
                    return (
                      <div key={i} style={{ ...miniCard, borderLeft: `3px solid ${isTopPerformer ? '#1976D2' : 'var(--brand)'}` }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          <div style={{ position: 'relative' }}>
                            <div style={{ width: 42, height: 42, borderRadius: '50%', background: 'rgba(25,118,210,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--brand)', fontSize: 15, fontWeight: 800 }}>
                              {m.name.charAt(0)}
                            </div>
                            {isTopPerformer && (
                              <div style={{ position: 'absolute', top: -4, right: -4, width: 16, height: 16, borderRadius: '50%', background: '#1976D2', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <Star size={9} style={{ color: '#fff' }} />
                              </div>
                            )}
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                              <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{m.name}</span>
                              {isTopPerformer && <span style={pillStyle('#1976D2', 'rgba(25,118,210,0.1)')}>Top Performer</span>}
                              <span style={pillStyle('var(--text3)', 'var(--bg3)')}>{m.role}</span>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(80px, 1fr))', gap: 8, marginTop: 8 }}>
                              {[
                                { label: 'Total', value: m.total, color: 'var(--brand)' },
                                { label: 'Completed', value: m.done, color: '#1565C0' },
                                { label: 'Active', value: m.active, color: '#1976D2' },
                                { label: 'Overdue', value: m.overdue, color: '#C62828' },
                              ].map((s, j) => (
                                <div key={j} style={{ textAlign: 'center', padding: '4px 0' }}>
                                  <div style={{ fontSize: 16, fontWeight: 800, color: s.color }}>{s.value}</div>
                                  <div style={{ fontSize: 9, color: 'var(--text3)' }}>{s.label}</div>
                                </div>
                              ))}
                            </div>
                          </div>
                          <div style={{ textAlign: 'center', flexShrink: 0 }}>
                            <ProgressRing value={m.completionRate} size={52} stroke={4}
                              color={m.completionRate >= 70 ? '#1565C0' : m.completionRate >= 40 ? '#1976D2' : '#C62828'} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {memberWorkloads.length === 0 && (
                    <div style={{ textAlign: 'center', padding: 20, color: 'var(--text3)', fontSize: 12 }}>No contribution data available</div>
                  )}
                </div>
              </HoverCard>

              {/* Leaderboard */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <HoverCard>
                  <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }} className="flex items-center gap-2">
                    <TrendingUp size={14} style={{ color: '#1565C0' }} /> Top Completers
                  </h3>
                  {memberWorkloads.filter(m => m.done > 0).sort((a, b) => b.done - a.done).slice(0, 5).map((m, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                      <span style={{ fontSize: 14, fontWeight: 800, color: i === 0 ? '#1976D2' : i === 1 ? '#94a3b8' : i === 2 ? '#cd7f32' : 'var(--text3)', width: 20 }}>#{i + 1}</span>
                      <span style={{ flex: 1, fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{m.name}</span>
                      <span style={{ fontSize: 14, fontWeight: 800, color: '#1565C0' }}>{m.done}</span>
                    </div>
                  ))}
                </HoverCard>

                <HoverCard>
                  <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }} className="flex items-center gap-2">
                    <Award size={14} style={{ color: '#1976D2' }} /> Highest Completion Rate
                  </h3>
                  {memberWorkloads.filter(m => m.total >= 2).sort((a, b) => b.completionRate - a.completionRate).slice(0, 5).map((m, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                      <span style={{ fontSize: 14, fontWeight: 800, color: i === 0 ? '#1976D2' : i === 1 ? '#94a3b8' : i === 2 ? '#cd7f32' : 'var(--text3)', width: 20 }}>#{i + 1}</span>
                      <span style={{ flex: 1, fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{m.name}</span>
                      <span style={{ fontSize: 14, fontWeight: 800, color: m.completionRate >= 70 ? '#1565C0' : '#1976D2' }}>{m.completionRate}%</span>
                    </div>
                  ))}
                  {memberWorkloads.filter(m => m.total >= 2).length === 0 && (
                    <div style={{ textAlign: 'center', padding: 16, color: 'var(--text3)', fontSize: 12 }}>Not enough data yet</div>
                  )}
                </HoverCard>
              </div>
            </div>
          )}

          {/* ===== SPRINT VELOCITY TAB ===== */}
          {activeTab === 'velocity' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: 'Avg Velocity', value: `${avgVelocity}/wk`, icon: <Zap size={16} />, color: 'var(--brand)' },
                  { label: 'Trend', value: velocityTrend > 0 ? `+${velocityTrend}` : `${velocityTrend}`, icon: velocityTrend >= 0 ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />, color: velocityTrend >= 0 ? '#1565C0' : '#C62828' },
                  { label: 'Forecast', value: forecastDays ? `~${forecastDays}d` : 'N/A', icon: <Eye size={16} />, color: '#0D47A1' },
                  { label: 'Backlog', value: taskList.filter(t => t.status !== 'done' && t.status !== 'completed').length, icon: <Target size={16} />, color: '#1976D2' },
                ].map((s, i) => (
                  <HoverCard key={i}>
                    <div className="flex items-center justify-between mb-2">
                      <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{s.label}</span>
                      <span style={{ color: s.color }}>{s.icon}</span>
                    </div>
                    <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text)' }}>{s.value}</div>
                  </HoverCard>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <HoverCard>
                  <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 16px' }} className="flex items-center gap-2">
                    <Zap size={14} style={{ color: 'var(--brand)' }} /> Weekly Velocity
                  </h3>
                  <BarChart height={140} data={sprintVelocity.map(w => ({ label: w.label, value: w.done, color: w.done >= avgVelocity ? '#1565C0' : 'var(--brand)' }))} />
                  <div style={{ display: 'flex', justifyContent: 'center', gap: 16, marginTop: 10, fontSize: 10, color: 'var(--text3)' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: '#1565C0' }} /> Above avg</span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--brand)' }} /> Below avg</span>
                  </div>
                </HoverCard>

                <HoverCard>
                  <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 16px' }} className="flex items-center gap-2">
                    <Activity size={14} style={{ color: '#1976D2' }} /> Scope Change (Added vs Done)
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {sprintVelocity.map((w, i) => {
                      const max = Math.max(w.added, w.done, 1);
                      return (
                        <div key={i}>
                          <div className="flex items-center justify-between" style={{ marginBottom: 3 }}>
                            <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text3)' }}>{w.label}</span>
                            <span style={{ fontSize: 10, color: 'var(--text3)' }}>{w.added} added / {w.done} done</span>
                          </div>
                          <div style={{ display: 'flex', gap: 2, height: 8 }}>
                            <div style={{ width: `${(w.added / max) * 50}%`, background: '#1976D2', borderRadius: '4px 0 0 4px', minWidth: 2, transition: 'width 0.3s' }} />
                            <div style={{ width: `${(w.done / max) * 50}%`, background: '#1565C0', borderRadius: '0 4px 4px 0', minWidth: 2, transition: 'width 0.3s' }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'center', gap: 16, marginTop: 10, fontSize: 10, color: 'var(--text3)' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: '#1976D2' }} /> Added</span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: '#1565C0' }} /> Completed</span>
                  </div>
                </HoverCard>
              </div>

              {/* Priority distribution */}
              <HoverCard>
                <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 16px' }} className="flex items-center gap-2">
                  <AlertTriangle size={14} style={{ color: '#C62828' }} /> Priority Distribution
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  {[
                    { key: 'critical', label: 'Critical', color: '#C62828' },
                    { key: 'high', label: 'High', color: '#1976D2' },
                    { key: 'medium', label: 'Medium', color: 'var(--brand)' },
                    { key: 'low', label: 'Low', color: '#1565C0' },
                    { key: 'none', label: 'No Priority', color: '#6b7280' },
                  ].map(p => (
                    <div key={p.key} style={{ background: 'var(--bg3)', borderRadius: 10, padding: '10px 12px', textAlign: 'center', borderTop: `3px solid ${p.color}` }}>
                      <div style={{ fontSize: 20, fontWeight: 800, color: p.color }}>{priorityDistribution[p.key] || 0}</div>
                      <div style={{ fontSize: 10, color: 'var(--text3)', fontWeight: 600 }}>{p.label}</div>
                    </div>
                  ))}
                </div>
              </HoverCard>

              {/* Forecast */}
              {forecastDays !== null && (
                <HoverCard>
                  <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }} className="flex items-center gap-2">
                    <Eye size={14} style={{ color: '#0D47A1' }} /> Completion Forecast
                  </h3>
                  <div style={{ background: 'rgba(13,71,161,0.06)', borderRadius: 10, padding: 16, textAlign: 'center', border: '1px solid rgba(13,71,161,0.15)' }}>
                    <p style={{ fontSize: 14, color: 'var(--text2)', margin: '0 0 8px' }}>
                      At the current velocity of <strong style={{ color: 'var(--brand)' }}>{avgVelocity} tasks/week</strong>,
                      the remaining <strong style={{ color: '#1976D2' }}>{taskList.filter(t => t.status !== 'done' && t.status !== 'completed').length} tasks</strong> will
                      take approximately:
                    </p>
                    <div style={{ fontSize: 32, fontWeight: 800, color: '#0D47A1' }}>~{forecastDays} days</div>
                    <p style={{ fontSize: 11, color: 'var(--text3)', margin: '6px 0 0' }}>
                      Estimated completion: {new Date(Date.now() + forecastDays * 86400000).toLocaleDateString('en', { month: 'long', day: 'numeric', year: 'numeric' })}
                    </p>
                  </div>
                </HoverCard>
              )}
            </div>
          )}

          {/* ===== TIME INSIGHTS TAB ===== */}
          {activeTab === 'time' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: 'Avg Completion', value: `${timeInsights.avgCompletionDays}d`, icon: <Clock size={16} />, color: 'var(--brand)' },
                  { label: 'Peak Day', value: timeInsights.peakDayName, icon: <TrendingUp size={16} />, color: '#1565C0' },
                  { label: 'Total Completed', value: completedTasks, icon: <CheckSquare size={16} />, color: '#0D47A1' },
                  { label: 'Overdue Rate', value: `${taskList.length > 0 ? Math.round((overdueTasks / taskList.length) * 100) : 0}%`, icon: <AlertTriangle size={16} />, color: '#C62828' },
                ].map((s, i) => (
                  <HoverCard key={i}>
                    <div className="flex items-center justify-between mb-2">
                      <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{s.label}</span>
                      <span style={{ color: s.color }}>{s.icon}</span>
                    </div>
                    <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text)' }}>{s.value}</div>
                  </HoverCard>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <HoverCard>
                  <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 16px' }} className="flex items-center gap-2">
                    <BarChart3 size={14} style={{ color: 'var(--brand)' }} /> Completions by Day of Week
                  </h3>
                  <BarChart height={140} data={timeInsights.dayNames.map((name, i) => ({
                    label: name, value: timeInsights.dayDist[i],
                    color: i === timeInsights.peakDay ? '#1565C0' : 'var(--brand)'
                  }))} />
                  <p style={{ fontSize: 10, color: 'var(--text3)', textAlign: 'center', marginTop: 8 }}>
                    Your team is most productive on <strong style={{ color: '#1565C0' }}>{timeInsights.peakDayName}s</strong>
                  </p>
                </HoverCard>

                <HoverCard>
                  <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 16px' }} className="flex items-center gap-2">
                    <Activity size={14} style={{ color: '#1976D2' }} /> Task Lifecycle Analysis
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {[
                      { label: 'Quick wins (< 1 day)', count: taskList.filter(t => (t.status === 'done' || t.status === 'completed') && t.created_at && t.updated_at && (new Date(t.updated_at) - new Date(t.created_at)) < 86400000).length, color: '#1565C0' },
                      { label: 'Standard (1-7 days)', count: taskList.filter(t => { if (t.status !== 'done' && t.status !== 'completed') return false; if (!t.created_at || !t.updated_at) return false; const d = new Date(t.updated_at) - new Date(t.created_at); return d >= 86400000 && d < 604800000; }).length, color: 'var(--brand)' },
                      { label: 'Extended (7-30 days)', count: taskList.filter(t => { if (t.status !== 'done' && t.status !== 'completed') return false; if (!t.created_at || !t.updated_at) return false; const d = new Date(t.updated_at) - new Date(t.created_at); return d >= 604800000 && d < 2592000000; }).length, color: '#1976D2' },
                      { label: 'Long-running (30+ days)', count: taskList.filter(t => { if (t.status !== 'done' && t.status !== 'completed') return false; if (!t.created_at || !t.updated_at) return false; return (new Date(t.updated_at) - new Date(t.created_at)) >= 2592000000; }).length, color: '#C62828' },
                    ].map((item, i) => {
                      const max = Math.max(completedTasks, 1);
                      return (
                        <div key={i}>
                          <div className="flex items-center justify-between" style={{ marginBottom: 4 }}>
                            <span style={{ fontSize: 12, color: 'var(--text2)', fontWeight: 600 }}>{item.label}</span>
                            <span style={{ fontSize: 13, fontWeight: 800, color: item.color }}>{item.count}</span>
                          </div>
                          <div style={{ height: 6, background: 'var(--bg3)', borderRadius: 3, overflow: 'hidden' }}>
                            <div style={{ height: '100%', width: `${(item.count / max) * 100}%`, background: item.color, borderRadius: 3, transition: 'width 0.3s' }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </HoverCard>
              </div>

              {/* Actionable Insights */}
              <HoverCard>
                <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }} className="flex items-center gap-2">
                  <Zap size={14} style={{ color: '#1976D2' }} /> Time Optimization Tips
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
                  {[
                    { title: 'Schedule important work', desc: `${timeInsights.peakDayName} is your peak — schedule complex tasks then.`, icon: <Clock size={14} /> },
                    { title: timeInsights.avgCompletionDays > 5 ? 'Break down tasks' : 'Maintain pace', desc: timeInsights.avgCompletionDays > 5 ? 'Average completion time is high. Consider smaller task scopes.' : 'Great cycle time! Keep tasks small and focused.', icon: <Target size={14} /> },
                    { title: overdueTasks > 3 ? 'Address overdue items' : 'On-time delivery', desc: overdueTasks > 3 ? `${overdueTasks} tasks are overdue. Prioritize or reschedule them.` : 'The team is meeting deadlines well. Keep it up!', icon: <Shield size={14} /> },
                    { title: 'Automate estimation', desc: 'Track actual vs estimated times to improve future planning accuracy.', icon: <TrendingUp size={14} /> },
                  ].map((tip, i) => (
                    <div key={i} style={miniCard}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                        <span style={{ color: 'var(--brand)' }}>{tip.icon}</span>
                        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>{tip.title}</span>
                      </div>
                      <p style={{ fontSize: 11, color: 'var(--text3)', margin: 0, lineHeight: 1.5 }}>{tip.desc}</p>
                    </div>
                  ))}
                </div>
              </HoverCard>
            </div>
          )}
        </>
      )}
    </div>
  );
}
