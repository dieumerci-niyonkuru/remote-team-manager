import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { task, proj, ws, unwrapData } from '../services/api';
import { useStore } from '../store';
import { format, formatDistanceToNow } from 'date-fns';
import {
  CheckSquare, FolderKanban, Users, ArrowRight, MessageSquare, LayoutDashboard,
  RefreshCw, Calendar, FolderOpen, Zap, Activity, AlertTriangle, UserPlus,
  ChevronDown, Rocket, PlayCircle, Plus, Check, Briefcase, Sparkles,
  ListTodo, Timer, CheckCircle2, PieChart, CalendarClock,
} from 'lucide-react';
import LoadingSpinner from '../components/common/LoadingSpinner';
import CreateWorkspaceModal from '../components/workspaces/CreateWorkspaceModal';
import FocusTimerWidget from '../components/dashboard/FocusTimer';
import TeamPulse from '../components/dashboard/TeamPulse';
import StandupBot from '../components/dashboard/StandupBot';
import KudosWall from '../components/dashboard/KudosWall';
import ProductivityScore from '../components/dashboard/ProductivityScore';
import DecisionLog from '../components/dashboard/DecisionLog';
import WorkLifeBalance from '../components/dashboard/WorkLifeBalance';
import MeetingCost from '../components/dashboard/MeetingCost';
import TeamTimezones from '../components/dashboard/TeamTimezones';
import QuickNotes from '../components/dashboard/QuickNotes';
import PendingInvites from '../components/dashboard/PendingInvites';
import WorkspaceLogo from '../components/workspaces/WorkspaceLogo';
import HabitTracker from '../components/dashboard/HabitTracker';
import TeamLeaderboard from '../components/dashboard/TeamLeaderboard';
import RetroBoard from '../components/dashboard/RetroBoard';
import TeamAgreements from '../components/dashboard/TeamAgreements';
import Announcements from '../components/dashboard/Announcements';
import ResourceLibrary from '../components/dashboard/ResourceLibrary';

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

// Task statuses in shades of the brand blue: darker = further along.
const STATUS = {
  todo: { label: 'To do', color: '#90A4AE' },
  in_progress: { label: 'In progress', color: '#1E88E5' },
  review: { label: 'In review', color: '#42A5F5' },
  done: { label: 'Done', color: '#0D47A1' },
};

// Backend membership roles → the names the app uses everywhere else.
const ROLE_LABEL = { owner: 'Owner', manager: 'Admin', developer: 'Member', viewer: 'Guest' };

// The full nav already lives in the sidebar — this stays to the handful of
// "create something now" shortcuts a simple home view actually needs.
const heroQuickActions = [
  { label: 'New Project', to: '/projects', icon: FolderKanban, color: '#1976D2', bg: 'rgba(25,118,210,0.1)' },
  { label: 'New Task', to: '/tasks', icon: CheckSquare, color: '#2196F3', bg: 'rgba(33,150,243,0.1)' },
  { label: 'Schedule Meeting', to: '/calendar', icon: Calendar, color: '#1565C0', bg: 'rgba(21,101,192,0.1)' },
  { label: 'Invite Members', to: '/invitations', icon: UserPlus, color: '#0D47A1', bg: 'rgba(13,71,161,0.1)' },
];

export default function Dashboard() {
  const { user, activeWorkspace, workspaces = [], setActiveWorkspace, setTourOpen, tourOpen } = useStore();
  const [showCreateWs, setShowCreateWs] = useState(false);
  // "How will you use RemoTeam?" from sign up. Once the welcome tour is done,
  // Create a workspace opens with that answer already picked.
  const [signupKind, setSignupKind] = useState(() => {
    try { return sessionStorage.getItem('rtm-signup-kind') || ''; } catch { return ''; }
  });
  useEffect(() => {
    if (!signupKind || tourOpen || !user || user.has_completed_onboarding === false) return;
    try { sessionStorage.removeItem('rtm-signup-kind'); } catch { /* storage blocked */ }
    if (signupKind !== 'join' && !activeWorkspace && workspaces.length === 0) setShowCreateWs(true);
    else setSignupKind('');
  }, [signupKind, tourOpen, user, activeWorkspace, workspaces.length]);

  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [members, setMembers] = useState([]);
  const [activity, setActivity] = useState([]);
  const [workTab, setWorkTab] = useState(null);
  const [showMoreWidgets, setShowMoreWidgets] = useState(() => {
    try { return localStorage.getItem('rtm-dash-more') === '1'; } catch { return false; }
  });
  const toggleMoreWidgets = () => {
    setShowMoreWidgets(v => {
      try { localStorage.setItem('rtm-dash-more', v ? '0' : '1'); } catch {}
      return !v;
    });
  };

  useEffect(() => {
    if (!activeWorkspace) { setLoading(false); return; }
    let cancelled = false;

    async function load() {
      setLoading(true);
      const wid = activeWorkspace.id;
      const results = await Promise.allSettled([
        task.list(wid), proj.list(wid), ws.members(wid), ws.activity(wid),
      ]);
      if (cancelled) return;
      // A failed request shows as empty, never as made-up sample data.
      const list = (r) => {
        const d = r.status === 'fulfilled' ? unwrapData(r.value) : null;
        return Array.isArray(d) ? d : [];
      };
      const [tasksRes, projRes, memRes, actRes] = results;
      setTasks(list(tasksRes));
      setProjects(list(projRes));
      setMembers(list(memRes));
      setActivity(list(actRes));
      setLoading(false);
    }
    load();
    return () => { cancelled = true; };
  }, [activeWorkspace?.id]);

  const firstName = user?.first_name || user?.name?.split(' ')[0] || 'there';
  // Every number below comes from this workspace's tasks only.
  const now = new Date();
  const weekAhead = new Date(now.getTime() + 7 * 86400000);
  const isDone = (t) => t.status === 'done';
  const isLate = (t) => Boolean(t.due_date) && new Date(t.due_date) < now && !isDone(t);
  const totalTasks = tasks.length;
  const doneTasks = tasks.filter(isDone).length;
  const inProgressTasks = tasks.filter(t => t.status === 'in_progress').length;
  const reviewTasks = tasks.filter(t => t.status === 'review').length;
  const openTasks = totalTasks - doneTasks;
  const overdueTasks = tasks.filter(isLate).length;
  const dueThisWeek = tasks.filter(t => !isDone(t) && t.due_date && new Date(t.due_date) >= now && new Date(t.due_date) <= weekAhead).length;
  const completionPct = totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0;
  const projectCount = projects.length;
  const onlineMembers = members.filter(m => m.is_online);
  const projectNames = Object.fromEntries(projects.map(p => [p.id, p.name]));
  const assigneeLabel = (t) => (t.assignee && t.assignee === user?.id ? 'You' : t.assignee_name || (t.assignee ? null : 'Unassigned'));
  const byDue = (a, b) => (a.due_date ? new Date(a.due_date) : Infinity) - (b.due_date ? new Date(b.due_date) : Infinity);
  const comingUp = tasks
    .filter(t => !isDone(t) && t.due_date && new Date(t.due_date) <= weekAhead)
    .sort(byDue)
    .slice(0, 5);
  const workTabs = [
    { key: 'active', label: 'In progress', empty: 'Nothing in progress right now.',
      items: tasks.filter(t => t.status === 'in_progress' || t.status === 'review').sort(byDue) },
    { key: 'next', label: 'Up next', empty: 'No tasks waiting to start.',
      items: tasks.filter(t => t.status === 'todo').sort(byDue) },
    { key: 'done', label: 'Done', empty: 'Finished tasks will show up here.',
      items: tasks.filter(isDone).reverse() },
  ];
  // Open on the first tab that has something in it, until the user picks one.
  const activeWorkTab = workTabs.find(w => w.key === workTab) || workTabs.find(w => w.items.length) || workTabs[0];

  // Until a workspace has real work in it, a wall of zero-value stat cards
  // just looks broken — show a guided setup checklist instead.
  const isEmptyWorkspace = tasks.length === 0;
  const setupSteps = [
    { title: 'Create your first project', desc: 'Group related work and track its progress', to: '/projects', icon: FolderKanban, done: projectCount > 0 },
    { title: 'Add a task', desc: 'Assign it, set a deadline, move it across the board', to: '/tasks', icon: CheckSquare, done: tasks.length > 0 },
    { title: 'Invite your teammates', desc: 'Chat, meet and get work done together', to: '/invitations', icon: UserPlus, done: members.length > 1 },
  ];
  const setupDone = setupSteps.filter(s => s.done).length;

  return (
    <div className="dash-root">
      {!activeWorkspace ? (
        <div className="dash-welcome">
          <div className="dash-welcome-card">
            <span className="dash-welcome-badge">
              {workspaces.length > 0 ? `Welcome back, ${firstName}` : `Welcome to RemoTeam, ${firstName}`}
            </span>
            <h1 className="dash-welcome-title">
              {workspaces.length > 0 ? 'Pick a workspace to open' : "Let's create your first workspace"}
            </h1>
            <p className="dash-welcome-desc">
              A workspace is home for one team: its projects, tasks, chat and meetings, all in one place. Setting one up takes about a minute.
            </p>
            <div className="dash-welcome-actions">
              <button className="dash-hero-btn-primary" data-tour="create-workspace" onClick={() => setShowCreateWs(true)}>
                <Plus size={15} /> {workspaces.length > 0 ? 'Create a new workspace' : 'Create your first workspace'}
              </button>
              <button className="dash-hero-btn-secondary" onClick={() => setTourOpen(true)}>
                <PlayCircle size={15} /> Watch Tutorial
              </button>
            </div>

            <PendingInvites />

            {workspaces.length > 0 && (
              <div className="dash-welcome-open">
                <span className="dash-welcome-open-label">Open one of your workspaces</span>
                {workspaces.map(w => (
                  <button key={w.id} className="dash-welcome-open-item" onClick={() => setActiveWorkspace(w)}>
                    <WorkspaceLogo workspace={w} size={30} radius={8} />
                    <span className="dash-welcome-ws-name">{w.name}</span>
                    <ArrowRight size={14} />
                  </button>
                ))}
              </div>
            )}

            <div className="dash-welcome-steps">
              {[
                { icon: Briefcase, title: 'Create a workspace', desc: 'One for each team or client' },
                { icon: FolderKanban, title: 'Add projects & tasks', desc: 'Plan work on boards or lists' },
                { icon: UserPlus, title: 'Invite your team', desc: 'Chat, meet and ship together' },
              ].map((s, i) => (
                <div key={s.title} className="dash-welcome-step">
                  <span className="dash-welcome-step-icon"><s.icon size={16} /></span>
                  <div>
                    <div className="dash-welcome-step-title">{i + 1}. {s.title}</div>
                    <div className="dash-welcome-step-desc">{s.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : loading ? (
        <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <LoadingSpinner size={32} />
        </div>
      ) : (
      <div className="dash-container">

        {/* ── Hero ── */}
        <div className="dash-hero-row">
          <div className="dash-hero">
            <button onClick={() => window.location.reload()} className="dash-hero-refresh" title="Refresh">
              <RefreshCw size={13} />
            </button>
            <div className="dash-hero-content">
              <h1 className="dash-hero-title">{getGreeting()}, {firstName}</h1>
              <p className="dash-hero-desc">
                {format(new Date(), 'EEEE, MMMM d')} in <strong>{activeWorkspace?.name}</strong> &mdash; here's what's happening with your team today.
              </p>
              <div className="dash-hero-actions">
                <Link to="/projects" className="dash-hero-btn-primary">
                  <Rocket size={14} /> Get Started
                </Link>
                <button onClick={() => setTourOpen(true)} className="dash-hero-btn-secondary">
                  <PlayCircle size={14} /> Watch Tutorial
                </button>
              </div>
            </div>
            {/* A laptop running the workspace, with chat, people, calendar
                and files floating around it. Drawn in CSS, brand blues only. */}
            <div className="dash-hero-art" aria-hidden="true">
              <div className="dash-hero-laptop">
                <div className="dash-hero-screen">
                  <div className="dash-hero-screen-bar"><span /><span /><span /></div>
                  <div className="dash-hero-screen-body">
                    <div className="dash-hero-screen-side">
                      <div className="dash-hero-screen-logo"><LayoutDashboard size={9} /></div>
                      <i /><i /><i /><i />
                    </div>
                    <div className="dash-hero-screen-main">
                      <div className="dash-hero-screen-cards"><b /><b /><b /></div>
                      <svg className="dash-hero-screen-chart" viewBox="0 0 100 34" preserveAspectRatio="none">
                        <polyline points="0,28 16,22 30,25 46,14 62,17 78,7 100,10" />
                        <polyline className="area" points="0,28 16,22 30,25 46,14 62,17 78,7 100,10 100,34 0,34" />
                      </svg>
                      <div className="dash-hero-screen-rows"><em /><em /></div>
                    </div>
                  </div>
                </div>
                <div className="dash-hero-hinge" />
                <div className="dash-hero-base" />
              </div>
              <div className="dash-hero-art-chip dash-hero-chip-1"><MessageSquare size={14} /></div>
              <div className="dash-hero-art-chip dash-hero-chip-2"><Users size={14} /></div>
              <div className="dash-hero-art-chip dash-hero-chip-3"><Calendar size={14} /></div>
              <div className="dash-hero-art-chip dash-hero-chip-4"><FolderOpen size={14} /></div>
            </div>
          </div>

          <div className="dash-card dash-hero-quick" data-tour="quick-actions">
            <h3 className="dash-card-title" style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 14 }}>
              <Zap size={14} style={{ color: '#1976D2' }} /> Quick Actions
            </h3>
            <div className="dash-hero-quick-grid">
              {heroQuickActions.map(a => (
                <Link key={a.label} to={a.to} className="dash-hero-quick-item">
                  <div className="dash-hero-quick-icon" style={{ background: a.bg, color: a.color }}>
                    <a.icon size={17} />
                  </div>
                  <span>{a.label}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>

        {isEmptyWorkspace ? (
          <div className="dash-card dash-setup" data-tour="setup-checklist">
            <div className="dash-setup-head">
              <div>
                <h2 className="dash-setup-title">Let's set up {activeWorkspace.name}</h2>
                <p className="dash-setup-desc">Your stats, activity and team insights will appear here as soon as there's work in this workspace.</p>
              </div>
              <span className="dash-setup-progress">{setupDone} of {setupSteps.length} done</span>
            </div>
            <div className="dash-setup-bar">
              <div className="dash-setup-bar-fill" style={{ width: `${(setupDone / setupSteps.length) * 100}%` }} />
            </div>
            <div className="dash-setup-steps">
              {setupSteps.map(s => (
                <Link key={s.title} to={s.to} className={`dash-setup-step${s.done ? ' done' : ''}`}>
                  <span className="dash-setup-check">{s.done ? <Check size={15} /> : <s.icon size={16} />}</span>
                  <span className="dash-setup-text">
                    <span className="dash-setup-step-title">{s.title}</span>
                    <span className="dash-setup-step-desc">{s.done ? 'Done' : s.desc}</span>
                  </span>
                  <ArrowRight size={14} className="dash-setup-arrow" />
                </Link>
              ))}
            </div>
            <div className="dash-setup-foot">
              <span>Working on something else?</span>
              <button type="button" onClick={() => setShowCreateWs(true)}><Plus size={13} /> New workspace</button>
              <Link to="/workspaces"><Briefcase size={13} /> Switch workspace</Link>
            </div>
          </div>
        ) : (
        <>
        {/* ── Key numbers ── */}
        <div className="dash-kpis" data-tour="stats">
          {[
            { label: 'Open tasks', value: openTasks, icon: ListTodo, to: '/tasks',
              hint: dueThisWeek > 0 ? `${dueThisWeek} due in the next 7 days` : 'Nothing due this week' },
            { label: 'In progress', value: inProgressTasks, icon: Timer, to: '/tasks',
              hint: reviewTasks > 0 ? `${reviewTasks} waiting for review` : 'Being worked on now' },
            { label: 'Completed', value: doneTasks, icon: CheckCircle2, to: '/tasks',
              hint: `${completionPct}% of all tasks` },
            { label: 'Overdue', value: overdueTasks, icon: AlertTriangle, to: '/schedule', alert: overdueTasks > 0,
              hint: overdueTasks > 0 ? 'Past their due date' : 'Everything is on time' },
          ].map(k => (
            <Link key={k.label} to={k.to} className={`dash-kpi${k.alert ? ' alert' : ''}`}>
              <span className="dash-kpi-icon"><k.icon size={19} /></span>
              <span className="dash-kpi-body">
                <span className="dash-kpi-value">{k.value}</span>
                <span className="dash-kpi-label">{k.label}</span>
                <span className="dash-kpi-hint">{k.hint}</span>
              </span>
            </Link>
          ))}
        </div>

        {/* ── Tasks + progress ── */}
        <div className="dash-grid-main">
          <section className="dash-card">
            <div className="dash-card-header">
              <h3 className="dash-card-title"><ListTodo size={15} /> Tasks</h3>
              <div className="dash-seg" role="tablist" aria-label="Show tasks">
                {workTabs.map(tab => (
                  <button key={tab.key} type="button" role="tab" aria-selected={activeWorkTab.key === tab.key}
                    className={activeWorkTab.key === tab.key ? 'active' : ''} onClick={() => setWorkTab(tab.key)}>
                    {tab.label}<span>{tab.items.length}</span>
                  </button>
                ))}
              </div>
            </div>
            {activeWorkTab.items.length === 0 ? (
              <div className="dash-empty">
                <CheckCircle2 size={22} />
                <span>{activeWorkTab.empty}</span>
              </div>
            ) : (
              <ul className="dash-list">
                {activeWorkTab.items.slice(0, 6).map(t => {
                  const st = STATUS[t.status] || STATUS.todo;
                  return (
                    <li key={t.id}>
                      <Link to="/tasks" className="dash-row">
                        <span className="dash-dot" style={{ background: st.color }} />
                        <span className="dash-row-main">
                          <span className="dash-row-title">{t.title}</span>
                          <span className="dash-row-meta">
                            {[projectNames[t.project], assigneeLabel(t)].filter(Boolean).join(' · ')}
                          </span>
                        </span>
                        <span className="dash-pill" style={{ color: st.color, background: `${st.color}1A` }}>{st.label}</span>
                        <span className={`dash-due${isLate(t) ? ' late' : ''}`}>
                          {t.due_date ? (isLate(t) ? 'Overdue' : format(new Date(t.due_date), 'MMM d')) : ''}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
            <Link to="/tasks" className="dash-card-foot">Open all tasks <ArrowRight size={13} /></Link>
          </section>

          <section className="dash-card">
            <div className="dash-card-header">
              <h3 className="dash-card-title"><PieChart size={15} /> Progress</h3>
              <span className="dash-muted">{doneTasks} of {totalTasks} done</span>
            </div>
            <div className="dash-progress-wrap">
              <div className="dash-ring" role="img" aria-label={`${completionPct}% of tasks completed`}>
                <svg width={132} height={132} aria-hidden="true">
                  <circle cx={66} cy={66} r={56} fill="none" stroke="var(--bg3)" strokeWidth={12} />
                  <circle cx={66} cy={66} r={56} fill="none" stroke="url(#dashRing)" strokeWidth={12} strokeLinecap="round"
                    strokeDasharray={351.9} strokeDashoffset={351.9 - (completionPct / 100) * 351.9}
                    style={{ transition: 'stroke-dashoffset 0.8s ease' }} />
                  <defs>
                    <linearGradient id="dashRing" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#1565C0" />
                      <stop offset="100%" stopColor="#42A5F5" />
                    </linearGradient>
                  </defs>
                </svg>
                <span className="dash-ring-label"><strong>{completionPct}%</strong><span>complete</span></span>
              </div>
              <ul className="dash-status-bars">
                {['done', 'in_progress', 'review', 'todo'].map(key => {
                  const count = tasks.filter(t => t.status === key).length;
                  return (
                    <li key={key}>
                      <div className="dash-status-head"><span>{STATUS[key].label}</span><strong>{count}</strong></div>
                      <div className="dash-bar"><div style={{ width: `${totalTasks ? (count / totalTasks) * 100 : 0}%`, background: STATUS[key].color }} /></div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>
        </div>

        {/* ── Projects + team ── */}
        <div className="dash-two-col">
          <section className="dash-card">
            <div className="dash-card-header">
              <h3 className="dash-card-title"><FolderKanban size={15} /> Projects</h3>
              <Link to="/projects" className="dash-card-link">All projects <ArrowRight size={12} /></Link>
            </div>
            {projects.length === 0 ? (
              <div className="dash-empty">
                <FolderKanban size={22} />
                <span>No projects yet. A project groups related tasks.</span>
                <Link to="/projects" className="dash-btn-sm"><Plus size={13} /> New project</Link>
              </div>
            ) : (
              <ul className="dash-list">
                {projects.slice(0, 5).map(p => {
                  const pt = tasks.filter(t => t.project === p.id);
                  const pd = pt.filter(isDone).length;
                  const pct = pt.length ? Math.round((pd / pt.length) * 100) : 0;
                  return (
                    <li key={p.id}>
                      <Link to="/projects" className="dash-row">
                        <span className="dash-chip">{(p.name || 'P').charAt(0).toUpperCase()}</span>
                        <span className="dash-row-main">
                          <span className="dash-row-title">{p.name}</span>
                          <span className="dash-row-meta">{pt.length === 0 ? 'No tasks yet' : `${pd} of ${pt.length} tasks done`}</span>
                        </span>
                        <span className="dash-row-bar">
                          <span className="dash-bar"><span style={{ display: 'block', height: '100%', borderRadius: 6, width: `${pct}%`, background: 'linear-gradient(90deg, #1565C0, #42A5F5)' }} /></span>
                          <span className="dash-row-pct">{pct}%</span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="dash-card">
            <div className="dash-card-header">
              <h3 className="dash-card-title"><Users size={15} /> Team</h3>
              <span className="dash-muted">{onlineMembers.length} of {members.length} online</span>
            </div>
            <ul className="dash-list">
              {members.slice(0, 5).map(m => {
                const u = m.user || {};
                const name = `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.username || 'Member';
                const open = tasks.filter(t => t.assignee === u.id && !isDone(t)).length;
                return (
                  <li key={m.id}>
                    <Link to="/team" className="dash-row">
                      <span className="dash-avatar">
                        {name.charAt(0).toUpperCase()}
                        <i className={m.is_online ? 'on' : ''} title={m.is_online ? 'Online' : 'Offline'} />
                      </span>
                      <span className="dash-row-main">
                        <span className="dash-row-title">{name}{u.id === user?.id ? ' (you)' : ''}</span>
                        <span className="dash-row-meta">{ROLE_LABEL[m.role] || 'Member'}</span>
                      </span>
                      <span className="dash-muted">{open === 0 ? 'No open tasks' : `${open} open ${open === 1 ? 'task' : 'tasks'}`}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            {members.length <= 1 ? (
              <div className="dash-invite">
                <UserPlus size={18} style={{ color: '#1976D2', flexShrink: 0 }} />
                <p>Work is easier together. Invite your teammates to this workspace.</p>
                <Link to="/invitations" className="dash-btn-sm">Invite</Link>
              </div>
            ) : (
              <Link to="/team" className="dash-card-foot">See the whole team <ArrowRight size={13} /></Link>
            )}
          </section>
        </div>

        {/* ── Coming up + recent activity ── */}
        <div className="dash-two-col">
          <section className="dash-card">
            <div className="dash-card-header">
              <h3 className="dash-card-title"><CalendarClock size={15} /> Coming up</h3>
              <Link to="/schedule" className="dash-card-link">All deadlines <ArrowRight size={12} /></Link>
            </div>
            {comingUp.length === 0 ? (
              <div className="dash-empty">
                <CalendarClock size={22} />
                <span>Nothing due in the next 7 days.</span>
              </div>
            ) : (
              <ul className="dash-list">
                {comingUp.map(t => {
                  const due = new Date(t.due_date);
                  return (
                    <li key={t.id}>
                      <Link to="/tasks" className="dash-row">
                        <span className={`dash-date${isLate(t) ? ' late' : ''}`}>
                          <span>{format(due, 'MMM')}</span>
                          <strong>{format(due, 'd')}</strong>
                        </span>
                        <span className="dash-row-main">
                          <span className="dash-row-title">{t.title}</span>
                          <span className="dash-row-meta">
                            {[isLate(t) ? 'Overdue' : null, projectNames[t.project], assigneeLabel(t)].filter(Boolean).join(' · ')}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="dash-card">
            <div className="dash-card-header">
              <h3 className="dash-card-title"><Activity size={15} /> Recent activity</h3>
              <Link to="/activity" className="dash-card-link">View all <ArrowRight size={12} /></Link>
            </div>
            {activity.length === 0 ? (
              <div className="dash-empty">
                <Activity size={22} />
                <span>Activity shows up here as your team creates and updates work.</span>
              </div>
            ) : (
              <ul className="dash-list">
                {activity.slice(0, 5).map(a => (
                  <li key={a.id} className="dash-row">
                    <span className="dash-avatar sm">{(a.actor_name || '?').charAt(0).toUpperCase()}</span>
                    <span className="dash-row-main">
                      <span className="dash-row-text">
                        <strong>{a.actor_name || 'Someone'}</strong> {a.action} {a.object_type} <em>“{a.object_name}”</em>
                      </span>
                      {a.timestamp && <span className="dash-row-meta">{formatDistanceToNow(new Date(a.timestamp), { addSuffix: true })}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* ── Ask the AI ── */}
        <section className="dash-card dash-ai">
          <div className="dash-ai-head">
            <span className="dash-ai-icon"><Sparkles size={18} /></span>
            <div>
              <h3>Ask the AI assistant</h3>
              <p>Quick answers about {activeWorkspace.name}, written by AI from your real tasks.</p>
            </div>
          </div>
          <div className="dash-ai-chips">
            {['Summarize where we are this week', 'What should I work on next?', 'Which tasks are at risk of slipping?'].map(q => (
              <Link key={q} to={`/ai?ask=${encodeURIComponent(q)}`} className="dash-ai-chip">{q} <ArrowRight size={12} /></Link>
            ))}
          </div>
        </section>

        {/* ── More widgets (collapsed by default so the default view stays focused) ── */}
        <button type="button" className="dash-more-toggle" onClick={toggleMoreWidgets}>
          <span>{showMoreWidgets ? 'Hide extra widgets' : 'Show more widgets'}</span>
          <ChevronDown size={14} style={{ transition: 'transform 0.2s', transform: showMoreWidgets ? 'rotate(180deg)' : 'none' }} />
        </button>

        {showMoreWidgets && (
          <>
            <div className="dash-two-col">
              <FocusTimerWidget />
              <TeamPulse userName={firstName} />
            </div>

            <ProductivityScore tasks={tasks} projects={projects} />

            <div className="dash-two-col">
              <StandupBot userName={firstName} teamMembers={members} />
              <KudosWall userName={firstName} teamMembers={members} />
            </div>

            <div className="dash-two-col">
              <DecisionLog />
              <WorkLifeBalance />
            </div>

            <div className="dash-two-col">
              <QuickNotes />
              <HabitTracker />
            </div>

            <div className="dash-two-col">
              <TeamLeaderboard tasks={tasks} members={members} />
              <MeetingCost />
            </div>

            <div className="dash-two-col">
              <Announcements />
              <ResourceLibrary />
            </div>

            <div className="dash-two-col">
              <RetroBoard />
              <TeamAgreements />
            </div>

            <TeamTimezones teamMembers={members} />
          </>
        )}

        </>
        )}

        <div style={{ height: 40 }} />
      </div>
      )}

      <CreateWorkspaceModal
        isOpen={showCreateWs}
        onClose={() => { setShowCreateWs(false); setSignupKind(''); }}
        onCreated={(newWs) => setActiveWorkspace(newWs)}
        initialKind={signupKind}
      />

      <style>{`
        .dash-root {
          background: var(--bg);
          min-height: 100vh;
          overflow-y: auto;
        }
        .dash-container {
          padding: clamp(16px, 3vw, 28px);
          max-width: 1200px;
          margin: 0 auto;
          display: flex;
          flex-direction: column;
          gap: 20px;
        }

        /* ── Hero ── */
        .dash-hero-row {
          display: grid;
          grid-template-columns: minmax(0, 2fr) minmax(220px, 1fr);
          gap: clamp(10px, 2vw, 16px);
        }
        .dash-hero {
          position: relative;
          display: flex;
          align-items: center;
          gap: 16px;
          padding: clamp(20px, 3vw, 28px);
          border-radius: 16px;
          background: linear-gradient(135deg, rgba(25,118,210,0.12), rgba(66,165,245,0.08));
          border: 1px solid rgba(25,118,210,0.18);
          overflow: hidden;
        }
        .dash-hero-content { flex: 1; min-width: 0; }
        .dash-hero-title {
          font-size: clamp(19px, 2.6vw, 25px);
          font-weight: 800;
          color: var(--text);
          margin: 0 0 6px;
          letter-spacing: -0.02em;
        }
        .dash-hero-desc {
          font-size: 13px;
          color: var(--text2);
          line-height: 1.6;
          margin: 0 0 16px;
          max-width: 440px;
        }
        .dash-hero-actions { display: flex; flex-wrap: wrap; gap: 8px; }
        .dash-hero-btn-primary, .dash-hero-btn-secondary {
          display: flex; align-items: center; gap: 6px;
          padding: 9px 16px; border-radius: 10px;
          font-size: 12.5px; font-weight: 700; cursor: pointer;
          font-family: inherit; text-decoration: none; transition: all 0.15s;
        }
        .dash-hero-btn-primary {
          background: linear-gradient(135deg, #1976D2, #2196F3);
          color: #fff; border: none;
          box-shadow: 0 4px 12px rgba(25,118,210,0.3);
        }
        .dash-hero-btn-primary:hover { transform: translateY(-1px); box-shadow: 0 6px 16px rgba(25,118,210,0.38); }
        .dash-hero-btn-secondary {
          background: var(--bg2); color: var(--text); border: 1px solid var(--border);
        }
        .dash-hero-btn-secondary:hover { border-color: var(--brand); color: var(--brand); }
        .dash-hero-refresh {
          position: absolute; top: 14px; right: 14px;
          display: flex; align-items: center; justify-content: center;
          width: 26px; height: 26px; border-radius: 8px;
          background: rgba(255,255,255,0.5); border: 1px solid rgba(25,118,210,0.18);
          color: var(--text3); cursor: pointer; transition: all 0.15s;
        }
        .dash-hero-refresh:hover { color: var(--brand); border-color: var(--brand); }
        .dash-hero-art {
          position: relative;
          flex-shrink: 0;
          width: 220px; height: 150px;
          display: none;
        }
        .dash-hero-laptop {
          position: absolute; left: 50%; top: 14px; transform: translateX(-50%);
          width: 168px;
          filter: drop-shadow(0 12px 22px rgba(13,71,161,0.22));
        }
        .dash-hero-screen {
          height: 104px; border-radius: 10px 10px 4px 4px; padding: 5px;
          background: linear-gradient(160deg, #0D47A1, #1565C0);
        }
        .dash-hero-screen-bar { display: flex; gap: 3px; padding: 0 2px 4px; }
        .dash-hero-screen-bar span { width: 4px; height: 4px; border-radius: 50%; background: rgba(255,255,255,0.55); }
        .dash-hero-screen-body {
          display: flex; gap: 5px; height: calc(100% - 8px);
          background: var(--bg2); border-radius: 5px; padding: 5px; overflow: hidden;
        }
        .dash-hero-screen-side { width: 18px; display: flex; flex-direction: column; gap: 4px; align-items: center; }
        .dash-hero-screen-logo {
          width: 14px; height: 14px; border-radius: 4px; background: #1976D2; color: #fff;
          display: flex; align-items: center; justify-content: center;
        }
        .dash-hero-screen-side i { display: block; width: 12px; height: 3px; border-radius: 2px; background: rgba(25,118,210,0.25); }
        .dash-hero-screen-main { flex: 1; display: flex; flex-direction: column; gap: 4px; min-width: 0; }
        .dash-hero-screen-cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; }
        .dash-hero-screen-cards b { height: 14px; border-radius: 3px; background: rgba(25,118,210,0.12); border: 1px solid rgba(25,118,210,0.18); }
        .dash-hero-screen-cards b:first-child { background: #42A5F5; border-color: #42A5F5; }
        .dash-hero-screen-chart { width: 100%; height: 30px; }
        .dash-hero-screen-chart polyline { fill: none; stroke: #1976D2; stroke-width: 2; vector-effect: non-scaling-stroke; }
        .dash-hero-screen-chart polyline.area { fill: rgba(33,150,243,0.15); stroke: none; }
        .dash-hero-screen-rows { display: flex; flex-direction: column; gap: 3px; }
        .dash-hero-screen-rows em { display: block; height: 3px; border-radius: 2px; background: rgba(25,118,210,0.18); }
        .dash-hero-screen-rows em:last-child { width: 60%; }
        .dash-hero-hinge { height: 3px; margin: 0 6px; background: #0D47A1; opacity: 0.6; }
        .dash-hero-base {
          height: 8px; margin: 0 -14px; border-radius: 0 0 10px 10px;
          background: linear-gradient(180deg, #CFE3FA, #A9CBF2);
          border-top: 1px solid rgba(13,71,161,0.25);
        }
        .dash-hero-art-chip {
          position: absolute;
          width: 34px; height: 34px; border-radius: 10px;
          background: var(--bg2); border: 1px solid rgba(25,118,210,0.22);
          display: flex; align-items: center; justify-content: center;
          color: var(--brand); box-shadow: 0 6px 14px rgba(25,118,210,0.16);
          animation: dashHeroFloat 5s ease-in-out infinite;
        }
        .dash-hero-chip-1 { top: 0; left: 4px; }
        .dash-hero-chip-2 { top: 4px; right: 2px; animation-delay: -1.2s; }
        .dash-hero-chip-3 { bottom: 6px; left: 0; animation-delay: -2.4s; }
        .dash-hero-chip-4 { bottom: 0; right: 8px; animation-delay: -3.6s; }
        @keyframes dashHeroFloat {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-6px); }
        }
        @media (prefers-reduced-motion: reduce) {
          .dash-hero-art-chip { animation: none; }
        }
        @media (min-width: 720px) {
          .dash-hero-art { display: block; }
        }
        .dash-hero-quick { display: flex; flex-direction: column; }
        .dash-hero-quick-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 8px;
        }
        .dash-hero-quick-item {
          display: flex; flex-direction: column; align-items: flex-start; gap: 8px;
          padding: 12px 10px; border-radius: 10px;
          background: var(--bg); border: 1px solid var(--border);
          text-decoration: none; transition: all 0.15s;
        }
        .dash-hero-quick-item:hover { border-color: var(--brand); transform: translateY(-2px); }
        .dash-hero-quick-item span {
          font-size: 11px; font-weight: 700; color: var(--text2); line-height: 1.3;
        }
        .dash-hero-quick-icon {
          width: 30px; height: 30px; border-radius: 9px;
          display: flex; align-items: center; justify-content: center;
        }
        @media (max-width: 719px) {
          .dash-hero-row { grid-template-columns: 1fr; }
        }

        /* ── Key numbers ── */
        .dash-kpis {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: clamp(10px, 2vw, 16px);
        }
        .dash-kpi {
          display: flex; align-items: flex-start; gap: 14px;
          padding: 18px; border-radius: 16px;
          background: var(--bg2); border: 1px solid var(--border);
          box-shadow: 0 1px 2px rgba(15,23,42,0.04);
          text-decoration: none; color: inherit;
          transition: transform 0.15s, box-shadow 0.15s, border-color 0.15s;
        }
        .dash-kpi:hover {
          transform: translateY(-2px);
          border-color: rgba(25,118,210,0.35);
          box-shadow: 0 12px 28px -14px rgba(25,118,210,0.45);
        }
        .dash-kpi-icon {
          width: 42px; height: 42px; border-radius: 12px; flex-shrink: 0;
          display: flex; align-items: center; justify-content: center;
          background: rgba(25,118,210,0.1); color: #1976D2;
        }
        .dash-kpi-body { display: flex; flex-direction: column; min-width: 0; }
        .dash-kpi-value { font-size: 27px; font-weight: 800; color: var(--text); line-height: 1.05; letter-spacing: -0.02em; }
        .dash-kpi-label { font-size: 13px; font-weight: 700; color: var(--text2); margin-top: 3px; }
        .dash-kpi-hint {
          font-size: 11.5px; color: var(--text3); margin-top: 4px;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .dash-kpi.alert .dash-kpi-icon { background: rgba(198,40,40,0.1); color: #C62828; }
        .dash-kpi.alert .dash-kpi-value, .dash-kpi.alert .dash-kpi-hint { color: #C62828; }

        /* ── Cards ── */
        .dash-card {
          background: var(--bg2);
          border: 1px solid var(--border);
          border-radius: 14px;
          padding: clamp(16px, 2.5vw, 22px);
          transition: border-color 0.2s;
        }
        .dash-card:hover {
          border-color: rgba(25,118,210,0.2);
        }
        .dash-card-scroll {
          max-height: 380px;
          overflow-y: auto;
        }
        .dash-card-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 14px;
        }
        .dash-card-title {
          font-size: 14px;
          font-weight: 800;
          color: var(--text);
          margin: 0;
        }
        .dash-card-label {
          font-size: 13px;
          font-weight: 700;
          color: var(--text2);
        }
        .dash-card-link {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-size: 12px;
          font-weight: 700;
          color: var(--brand);
          text-decoration: none;
          transition: gap 0.2s;
        }
        .dash-card-link:hover { gap: 8px; }

        /* ── Layout ── */
        .dash-two-col {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr));
          gap: clamp(10px, 2vw, 16px);
        }

        .dash-more-toggle {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          width: 100%;
          padding: 10px;
          background: transparent;
          border: 1px dashed var(--border);
          border-radius: 10px;
          color: var(--text3);
          font-family: inherit;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.15s;
        }
        .dash-more-toggle:hover {
          color: var(--brand);
          border-color: var(--brand);
          background: var(--bg2);
        }

        /* ── Card internals ── */
        .dash-grid-main {
          display: grid;
          grid-template-columns: minmax(0, 2fr) minmax(260px, 1fr);
          gap: clamp(10px, 2vw, 16px);
        }
        /* Cards side by side share a row height: keep footers at the bottom
           and empty states centred instead of leaving a gap. */
        .dash-grid-main > .dash-card, .dash-two-col > section.dash-card { display: flex; flex-direction: column; }
        .dash-grid-main > .dash-card > .dash-card-foot,
        .dash-two-col > section.dash-card > .dash-card-foot { margin-top: auto; padding-top: 12px; align-self: flex-start; }
        .dash-two-col > section.dash-card > .dash-empty,
        .dash-grid-main > .dash-card > .dash-empty { flex: 1; justify-content: center; }
        .dash-card-header { flex-wrap: wrap; gap: 10px; }
        .dash-card-title { display: flex; align-items: center; gap: 8px; }
        .dash-card-title svg { color: var(--brand); }
        .dash-muted { font-size: 12px; color: var(--text3); font-weight: 600; white-space: nowrap; }
        .dash-card-foot {
          display: inline-flex; align-items: center; gap: 6px; margin-top: 12px;
          font-size: 12.5px; font-weight: 700; color: var(--brand); text-decoration: none;
          transition: gap 0.2s;
        }
        .dash-card-foot:hover { gap: 9px; }

        .dash-seg { display: inline-flex; padding: 3px; gap: 2px; background: var(--bg3); border-radius: 10px; }
        .dash-seg button {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 5px 11px; border: none; border-radius: 8px; background: transparent;
          font-family: inherit; font-size: 12px; font-weight: 700; color: var(--text3); cursor: pointer;
          transition: background 0.15s, color 0.15s;
        }
        .dash-seg button span {
          font-size: 10.5px; padding: 0 6px; border-radius: 10px; line-height: 16px;
          background: rgba(25,118,210,0.1); color: var(--brand);
        }
        .dash-seg button.active { background: var(--bg2); color: var(--text); box-shadow: 0 1px 3px rgba(15,23,42,0.12); }

        .dash-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; }
        .dash-row {
          display: flex; align-items: center; gap: 12px;
          padding: 9px 10px; margin: 0 -10px; border-radius: 10px;
          text-decoration: none; color: inherit; transition: background 0.15s;
        }
        a.dash-row:hover { background: var(--bg3); }
        .dash-row-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
        .dash-row-title, .dash-row-meta, .dash-row-text { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .dash-row-title { font-size: 13.5px; font-weight: 600; color: var(--text); }
        .dash-row-text { font-size: 13px; color: var(--text2); }
        .dash-row-text strong { color: var(--text); font-weight: 700; }
        .dash-row-text em { font-style: normal; color: var(--text); }
        .dash-row-meta { font-size: 11.5px; color: var(--text3); }
        .dash-dot { width: 9px; height: 9px; border-radius: 50%; flex-shrink: 0; }
        .dash-pill { font-size: 11px; font-weight: 700; padding: 3px 9px; border-radius: 20px; white-space: nowrap; }
        .dash-due { font-size: 11.5px; font-weight: 600; color: var(--text3); white-space: nowrap; min-width: 54px; text-align: right; }
        .dash-due.late { color: #C62828; }
        .dash-empty {
          display: flex; flex-direction: column; align-items: center; gap: 10px;
          padding: 24px 12px; text-align: center; font-size: 12.5px; color: var(--text3);
        }
        .dash-empty > svg { color: var(--brand); opacity: 0.55; }

        .dash-progress-wrap { display: flex; flex-direction: column; align-items: center; gap: 18px; }
        .dash-ring { position: relative; width: 132px; height: 132px; }
        .dash-ring svg { transform: rotate(-90deg); }
        .dash-ring-label {
          position: absolute; inset: 0; display: flex; flex-direction: column;
          align-items: center; justify-content: center;
        }
        .dash-ring-label strong { font-size: 28px; font-weight: 800; color: var(--text); line-height: 1; }
        .dash-ring-label span { font-size: 11px; color: var(--text3); font-weight: 600; margin-top: 4px; }
        .dash-status-bars { list-style: none; margin: 0; padding: 0; width: 100%; display: flex; flex-direction: column; gap: 10px; }
        .dash-status-head { display: flex; justify-content: space-between; font-size: 12px; color: var(--text2); font-weight: 600; margin-bottom: 5px; }
        .dash-status-head strong { color: var(--text); }
        .dash-bar { display: block; height: 6px; border-radius: 6px; background: var(--bg3); overflow: hidden; }
        .dash-bar > div { height: 100%; border-radius: 6px; transition: width 0.6s ease; }

        .dash-chip {
          width: 34px; height: 34px; border-radius: 10px; flex-shrink: 0;
          display: flex; align-items: center; justify-content: center;
          font-size: 13px; font-weight: 800; background: rgba(25,118,210,0.1); color: #1976D2;
        }
        .dash-row-bar { width: 96px; flex-shrink: 0; display: flex; flex-direction: column; gap: 4px; }
        .dash-row-pct { font-size: 11px; color: var(--text3); font-weight: 700; text-align: right; }

        .dash-avatar {
          position: relative; width: 34px; height: 34px; border-radius: 50%; flex-shrink: 0;
          display: flex; align-items: center; justify-content: center;
          font-size: 13px; font-weight: 800; color: #fff;
          background: linear-gradient(135deg, #1565C0, #42A5F5);
        }
        .dash-avatar.sm { width: 28px; height: 28px; font-size: 11px; }
        .dash-avatar i {
          position: absolute; right: -1px; bottom: -1px; width: 11px; height: 11px;
          border-radius: 50%; border: 2px solid var(--bg2); background: #94a3b8;
        }
        .dash-avatar i.on { background: #2E7D32; }
        .dash-invite {
          display: flex; align-items: center; gap: 12px; margin-top: 12px; padding: 12px 14px;
          border-radius: 12px; border: 1px dashed rgba(25,118,210,0.35); background: rgba(25,118,210,0.04);
        }
        .dash-invite p { margin: 0; flex: 1; font-size: 12.5px; color: var(--text2); line-height: 1.5; }
        .dash-btn-sm {
          display: inline-flex; align-items: center; gap: 6px; padding: 7px 13px;
          border-radius: 9px; border: none; background: #1976D2; color: #fff;
          font-size: 12px; font-weight: 700; text-decoration: none; cursor: pointer;
          font-family: inherit; white-space: nowrap; transition: background 0.15s;
        }
        .dash-btn-sm:hover { background: #1565C0; }

        .dash-date {
          width: 44px; flex-shrink: 0; text-align: center; border-radius: 10px; padding: 5px 0;
          background: rgba(25,118,210,0.08); color: #1565C0;
        }
        .dash-date span { display: block; font-size: 9.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; }
        .dash-date strong { display: block; font-size: 17px; font-weight: 800; line-height: 1.1; }
        .dash-date.late { background: rgba(198,40,40,0.08); color: #C62828; }

        .dash-ai {
          display: flex; align-items: center; gap: 18px; flex-wrap: wrap;
          background: linear-gradient(135deg, rgba(25,118,210,0.07), rgba(66,165,245,0.04));
          border-color: rgba(25,118,210,0.18);
        }
        .dash-ai-head { display: flex; align-items: center; gap: 12px; flex: 1 1 260px; min-width: 0; }
        .dash-ai-icon {
          width: 42px; height: 42px; border-radius: 12px; flex-shrink: 0;
          display: flex; align-items: center; justify-content: center;
          background: linear-gradient(135deg, #1976D2, #42A5F5); color: #fff;
          box-shadow: 0 6px 16px -6px rgba(25,118,210,0.6);
        }
        .dash-ai-head h3 { margin: 0; font-size: 14.5px; font-weight: 800; color: var(--text); }
        .dash-ai-head p { margin: 3px 0 0; font-size: 12px; color: var(--text3); line-height: 1.5; }
        .dash-ai-chips { display: flex; flex-wrap: wrap; gap: 8px; flex: 2 1 380px; }
        .dash-ai-chip {
          display: inline-flex; align-items: center; gap: 6px; padding: 8px 13px; border-radius: 20px;
          background: var(--bg2); border: 1px solid var(--border);
          font-size: 12px; font-weight: 600; color: var(--text2); text-decoration: none; transition: all 0.15s;
        }
        .dash-ai-chip:hover { border-color: var(--brand); color: var(--brand); transform: translateY(-1px); }

        /* ── Empty states ── */
        .dash-empty-text {
          font-size: 13px;
          color: var(--text3);
          margin: 0;
        }
        /* ── No workspace: welcome ── */
        .dash-welcome {
          min-height: calc(100vh - 80px);
          display: flex; align-items: center; justify-content: center;
          padding: clamp(16px, 4vw, 40px);
        }
        .dash-welcome-card {
          width: 100%; max-width: 640px; text-align: center;
          padding: clamp(28px, 5vw, 44px) clamp(20px, 4vw, 40px);
          border-radius: 20px;
          background: linear-gradient(160deg, rgba(25,118,210,0.10), rgba(66,165,245,0.04) 55%, var(--bg2));
          border: 1px solid rgba(25,118,210,0.18);
          box-shadow: 0 20px 50px rgba(25,118,210,0.08);
        }
        .dash-welcome-badge {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 5px 12px; border-radius: 20px; margin-bottom: 16px;
          background: rgba(25,118,210,0.1); color: #1976D2;
          font-size: 11.5px; font-weight: 700;
        }
        .dash-welcome-title {
          font-size: clamp(21px, 3.2vw, 28px); font-weight: 800; color: var(--text);
          margin: 0 0 10px; letter-spacing: -0.02em; line-height: 1.25;
        }
        .dash-welcome-desc {
          font-size: 14px; color: var(--text2); line-height: 1.65;
          margin: 0 auto 22px; max-width: 470px;
        }
        .dash-welcome-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; }
        .dash-welcome-open {
          display: flex; flex-direction: column; gap: 8px;
          margin: 26px auto 0; max-width: 420px; text-align: left;
        }
        .dash-welcome-open-label {
          font-size: 11px; font-weight: 700; color: var(--text3);
          text-transform: uppercase; letter-spacing: 0.06em;
        }
        .dash-welcome-open-item {
          display: flex; align-items: center; gap: 10px; width: 100%;
          padding: 10px 12px; border-radius: 12px; cursor: pointer;
          background: var(--bg2); border: 1px solid var(--border);
          color: var(--text3); font-family: inherit; transition: all 0.15s;
        }
        .dash-welcome-open-item:hover { border-color: var(--brand); color: var(--brand); transform: translateY(-1px); }
        .dash-welcome-ws-avatar {
          width: 30px; height: 30px; border-radius: 8px; flex-shrink: 0;
          display: flex; align-items: center; justify-content: center;
          background: var(--brand); color: #fff; font-size: 13px; font-weight: 800;
        }
        .dash-welcome-ws-name {
          flex: 1; text-align: left; font-size: 13.5px; font-weight: 700; color: var(--text);
          overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
        }
        .dash-welcome-steps {
          display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 10px;
          margin-top: 30px; padding-top: 24px; border-top: 1px solid var(--border); text-align: left;
        }
        .dash-welcome-step { display: flex; align-items: flex-start; gap: 10px; }
        .dash-welcome-step-icon {
          width: 32px; height: 32px; border-radius: 9px; flex-shrink: 0;
          display: flex; align-items: center; justify-content: center;
          background: rgba(25,118,210,0.1); color: #1976D2;
        }
        .dash-welcome-step-title { font-size: 12.5px; font-weight: 700; color: var(--text); }
        .dash-welcome-step-desc { font-size: 11.5px; color: var(--text3); margin-top: 2px; }

        /* ── Empty workspace: setup checklist ── */
        .dash-setup { padding: clamp(20px, 3vw, 28px); }
        .dash-setup-head {
          display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; flex-wrap: wrap;
        }
        .dash-setup-title { font-size: 17px; font-weight: 800; color: var(--text); margin: 0 0 4px; }
        .dash-setup-desc { font-size: 13px; color: var(--text3); margin: 0; max-width: 520px; line-height: 1.55; }
        .dash-setup-progress {
          padding: 5px 12px; border-radius: 20px; flex-shrink: 0;
          background: rgba(25,118,210,0.1); color: #1976D2; font-size: 12px; font-weight: 700;
        }
        .dash-setup-bar { height: 6px; border-radius: 3px; background: var(--bg3); margin: 18px 0; overflow: hidden; }
        .dash-setup-bar-fill {
          height: 100%; border-radius: 3px;
          background: linear-gradient(90deg, #1976D2, #42A5F5); transition: width 0.4s ease;
        }
        .dash-setup-steps { display: flex; flex-direction: column; gap: 8px; }
        .dash-setup-step {
          display: flex; align-items: center; gap: 12px;
          padding: 12px 14px; border-radius: 12px;
          background: var(--bg); border: 1px solid var(--border);
          text-decoration: none; transition: all 0.15s;
        }
        .dash-setup-step:hover { border-color: var(--brand); transform: translateX(2px); }
        .dash-setup-check {
          width: 34px; height: 34px; border-radius: 10px; flex-shrink: 0;
          display: flex; align-items: center; justify-content: center;
          background: rgba(25,118,210,0.1); color: #1976D2;
        }
        .dash-setup-step.done .dash-setup-check { background: #1976D2; color: #fff; }
        .dash-setup-text { flex: 1; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
        .dash-setup-step-title { font-size: 13.5px; font-weight: 700; color: var(--text); }
        .dash-setup-step.done .dash-setup-step-title { color: var(--text3); text-decoration: line-through; }
        .dash-setup-step-desc { font-size: 12px; color: var(--text3); }
        .dash-setup-arrow { color: var(--text3); flex-shrink: 0; }
        .dash-setup-step:hover .dash-setup-arrow { color: var(--brand); }
        .dash-setup-foot {
          display: flex; align-items: center; flex-wrap: wrap; gap: 8px;
          margin-top: 18px; padding-top: 16px; border-top: 1px solid var(--border);
          font-size: 12.5px; color: var(--text3);
        }
        .dash-setup-foot span { margin-right: 4px; }
        .dash-setup-foot button, .dash-setup-foot a {
          display: inline-flex; align-items: center; gap: 5px;
          padding: 6px 12px; border-radius: 8px; cursor: pointer;
          background: var(--bg2); border: 1px solid var(--border);
          color: var(--text2); font-size: 12px; font-weight: 700;
          font-family: inherit; text-decoration: none; transition: all 0.15s;
        }
        .dash-setup-foot button:hover, .dash-setup-foot a:hover { border-color: var(--brand); color: var(--brand); }

        @media (max-width: 1024px) {
          .dash-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .dash-grid-main { grid-template-columns: minmax(0, 1fr); }
        }
        @media (max-width: 480px) {
          .dash-kpi { padding: 14px; gap: 10px; }
          .dash-kpi-icon { width: 36px; height: 36px; }
          .dash-kpi-value { font-size: 22px; }
          .dash-row-bar { width: 64px; }
          .dash-seg button { padding: 5px 8px; }
          .dash-pill { display: none; }
        }
      `}</style>
    </div>
  );
}
