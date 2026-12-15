import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { task, proj, ws, ai, timer, unwrapData } from '../services/api';
import toast from 'react-hot-toast';
import { useStore } from '../store';
import { getT } from '../i18n';
import { format } from 'date-fns';
import {
  CheckSquare, FolderKanban, Users, TrendingUp, Clock,
  ArrowRight, MessageSquare, LayoutDashboard, RefreshCw,
  BarChart3, Lightbulb, Calendar,
  Sparkles, FolderOpen, Zap, Search, Phone, Activity,
  Heart, Shield, Flame, AlertTriangle, Scale, Globe,
  Inbox, Bell, Filter, Settings, X, UserPlus, Link2, ExternalLink, ChevronDown,
  Rocket, PlayCircle, Plus, Check, Briefcase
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

// The full nav already lives in the sidebar — this stays to the handful of
// "create something now" shortcuts a simple home view actually needs.
const heroQuickActions = [
  { label: 'New Project', to: '/projects', icon: FolderKanban, color: '#1976D2', bg: 'rgba(25,118,210,0.1)' },
  { label: 'New Task', to: '/tasks', icon: CheckSquare, color: '#2196F3', bg: 'rgba(33,150,243,0.1)' },
  { label: 'Schedule Meeting', to: '/calendar', icon: Calendar, color: '#1565C0', bg: 'rgba(21,101,192,0.1)' },
  { label: 'Invite Members', to: '/invitations', icon: UserPlus, color: '#0D47A1', bg: 'rgba(13,71,161,0.1)' },
];

export default function Dashboard() {
  const { user, activeWorkspace, workspaces = [], setActiveWorkspace, lang = 'en', setTourOpen } = useStore();
  const [showCreateWs, setShowCreateWs] = useState(false);
  const t = getT(lang);
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [members, setMembers] = useState([]);
  const [activity, setActivity] = useState([]);
  const [summary, setSummary] = useState(null);
  const [insights, setInsights] = useState(null);
  const [focusActive, setFocusActive] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const intervalRef = useRef(null);
  const [inboxTab, setInboxTab] = useState('primary');
  const [showConnectApps, setShowConnectApps] = useState(() => {
    try { return localStorage.getItem('rtm-hide-connect') !== '1'; } catch { return true; }
  });
  const [showMoreWidgets, setShowMoreWidgets] = useState(() => {
    try { return localStorage.getItem('rtm-dash-more') === '1'; } catch { return false; }
  });
  const toggleMoreWidgets = () => {
    setShowMoreWidgets(v => {
      try { localStorage.setItem('rtm-dash-more', v ? '0' : '1'); } catch {}
      return !v;
    });
  };

  const formatTime = useCallback((totalSeconds) => {
    const hrs = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
    const mins = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
    const secs = String(totalSeconds % 60).padStart(2, '0');
    return `${hrs}:${mins}:${secs}`;
  }, []);

  const startInterval = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = setInterval(() => {
      setTimerSeconds(s => s + 1);
    }, 1000);
  }, []);

  const clearTimerInterval = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const handleToggleFocus = useCallback(async () => {
    if (!activeWorkspace) return;
    // timer.start/pause track time against a specific task, not a workspace —
    // use the user's current in-progress task, if any; otherwise fall through
    // to the local-only timer below (nothing to attribute the time to yet).
    const currentTask = tasks.find(t => t.status === 'in_progress') || tasks[0];
    try {
      if (focusActive) {
        if (currentTask) await timer.pause(currentTask.id);
        setFocusActive(false);
        clearTimerInterval();
        setTasks(unwrapData(await task.list(activeWorkspace.id)));
      } else {
        if (currentTask) await timer.start(currentTask.id);
        setFocusActive(true);
        setTimerSeconds(0);
        startInterval();
      }
    } catch {
      if (focusActive) {
        setFocusActive(false);
        clearTimerInterval();
      } else {
        setFocusActive(true);
        setTimerSeconds(0);
        startInterval();
      }
    }
  }, [activeWorkspace, focusActive, clearTimerInterval, startInterval, t]);

  useEffect(() => {
    if (!activeWorkspace) { setLoading(false); return; }
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const wid = activeWorkspace.id;
        const [tasksRes, projRes, memRes, actRes, sumRes, insRes] = await Promise.allSettled([
          task.list(wid), proj.list(wid), ws.members(wid),
          ws.activity(wid), ai.summary(), ai.insights(),
        ]);
        if (cancelled) return;
        if (tasksRes.status === 'fulfilled') setTasks(unwrapData(tasksRes.value));
        if (projRes.status === 'fulfilled') setProjects(unwrapData(projRes.value));
        if (memRes.status === 'fulfilled') setMembers(unwrapData(memRes.value));
        if (actRes.status === 'fulfilled') setActivity(unwrapData(actRes.value));
        if (sumRes.status === 'fulfilled') setSummary(unwrapData(sumRes.value));
        if (insRes.status === 'fulfilled') setInsights(unwrapData(insRes.value));
      } catch {
        if (!cancelled) {
          setTasks([
            { id: 1, title: 'Setup CI/CD pipeline', status: 'done', priority: 'high', due_date: new Date(Date.now() - 86400000).toISOString() },
            { id: 2, title: 'Dashboard redesign', status: 'in_progress', priority: 'medium', due_date: new Date(Date.now() + 2*86400000).toISOString() },
            { id: 3, title: 'API documentation', status: 'todo', priority: 'medium', due_date: new Date(Date.now() + 7*86400000).toISOString() },
            { id: 4, title: 'Auth bug fix', status: 'done', priority: 'urgent', due_date: new Date(Date.now() - 2*86400000).toISOString() },
            { id: 5, title: 'Notifications system', status: 'in_progress', priority: 'high', due_date: new Date(Date.now() + 3*86400000).toISOString() },
            { id: 6, title: 'Onboarding flow', status: 'done', priority: 'high', due_date: new Date(Date.now() - 5*86400000).toISOString() },
            { id: 7, title: 'Performance audit', status: 'review', priority: 'low', due_date: new Date(Date.now() + 1*86400000).toISOString() },
          ]);
          setProjects([
            { id: 'p1', name: 'Platform', status: 'active' },
            { id: 'p2', name: 'Backend API', status: 'active' },
            { id: 'p3', name: 'Mobile App', status: 'active' },
          ]);
          setMembers([
            { id: 'u1', user: { first_name: 'Sarah', last_name: 'Chen' }, is_online: true },
            { id: 'u2', user: { first_name: 'James', last_name: 'Wilson' }, is_online: true },
            { id: 'u3', user: { first_name: 'Maria', last_name: 'Garcia' }, is_online: false },
          ]);
          setActivity([
            { id: 1, description: 'Sarah completed "Setup CI/CD pipeline"', created_at: new Date(Date.now() - 3600000).toISOString() },
            { id: 2, description: 'James started "Dashboard redesign"', created_at: new Date(Date.now() - 7200000).toISOString() },
            { id: 3, description: 'Maria added a comment on "API docs"', created_at: new Date(Date.now() - 14400000).toISOString() },
          ]);
          setSummary({ total: 7, done: 3, in_progress: 2, completion_rate: 43 });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [activeWorkspace, lang]);

  useEffect(() => {
    if (!activeWorkspace) return;
    let cancelled = false;
    async function syncTimer() {
      try {
        const res = await timer.logs();
        const logs = unwrapData(res);
        const active = Array.isArray(logs) && logs.find(l => l.end == null);
        if (!cancelled && active) {
          setFocusActive(true);
          const started = new Date(active.start);
          const elapsed = Math.floor((Date.now() - started.getTime()) / 1000);
          setTimerSeconds(Math.max(0, elapsed));
          startInterval();
        }
      } catch {}
    }
    syncTimer();
    return () => { cancelled = true; };
  }, [activeWorkspace, startInterval]);

  useEffect(() => {
    return () => clearTimerInterval();
  }, [clearTimerInterval]);

  const firstName = user?.first_name || user?.name?.split(' ')[0] || 'there';
  const completionRate = summary?.completion_rate ?? 0;
  const totalTasks = summary?.total ?? tasks.length;
  const doneTasks = summary?.done ?? tasks.filter(t => t.status === 'done').length;
  const inProgressTasks = summary?.in_progress ?? tasks.filter(t => t.status === 'in_progress').length;
  const reviewTasks = tasks.filter(t => t.status === 'review').length;
  const todoTasks = tasks.filter(t => t.status === 'todo').length;
  const projectCount = projects.length;
  const onlineMembers = members.filter(m => m.is_online);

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
              👋 {workspaces.length > 0 ? `Welcome back, ${firstName}` : `Welcome to RemoTeam, ${firstName}`}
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

            {workspaces.length > 0 && (
              <div className="dash-welcome-open">
                <span className="dash-welcome-open-label">Open one of your workspaces</span>
                {workspaces.map(w => (
                  <button key={w.id} className="dash-welcome-open-item" onClick={() => setActiveWorkspace(w)}>
                    <span className="dash-welcome-ws-avatar">{(w.name || 'W').charAt(0).toUpperCase()}</span>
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
              <h1 className="dash-hero-title">{getGreeting()}, {firstName}! 👋</h1>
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
            <div className="dash-hero-art" aria-hidden="true">
              <div className="dash-hero-art-core"><LayoutDashboard size={24} /></div>
              <div className="dash-hero-art-chip dash-hero-chip-1"><MessageSquare size={13} /></div>
              <div className="dash-hero-art-chip dash-hero-chip-2"><Users size={13} /></div>
              <div className="dash-hero-art-chip dash-hero-chip-3"><Calendar size={13} /></div>
              <div className="dash-hero-art-chip dash-hero-chip-4"><FolderOpen size={13} /></div>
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
        {/* ── Inbox Tabs ── */}
        <div className="dash-inbox">
          <div className="dash-inbox-tabs">
            {[
              { key: 'primary', label: 'Primary', count: tasks.filter(t => t.status === 'in_progress' || t.status === 'review').length },
              { key: 'other', label: 'Other', count: activity.length },
              { key: 'later', label: 'Later', count: tasks.filter(t => t.status === 'todo').length },
              { key: 'cleared', label: 'Cleared', count: doneTasks },
            ].map(tab => (
              <button key={tab.key}
                className={`dash-inbox-tab${inboxTab === tab.key ? ' active' : ''}`}
                onClick={() => setInboxTab(tab.key)}
              >
                {tab.label}
                {tab.count > 0 && <span className="dash-inbox-count">{tab.count}</span>}
              </button>
            ))}
          </div>
          <div className="dash-inbox-actions">
            <button className="dash-inbox-action-btn" title="Filter" onClick={() => toast('Inbox filters coming soon!')}>
              <Filter size={14} />
            </button>
            <button className="dash-inbox-action-btn" title="Notification Settings" onClick={() => navigate('/notifications')}>
              <Settings size={14} />
            </button>
          </div>
        </div>

        {/* ── Connect Your Apps ── */}
        {showConnectApps && (
          <div className="dash-connect-apps">
            <div className="dash-connect-left">
              <Link2 size={16} style={{ color: '#1976D2', flexShrink: 0 }} />
              <div>
                <span className="dash-connect-title">Connect your apps</span>
                <span className="dash-connect-desc">Get notifications from your favorite tools right in RemoTeam</span>
              </div>
            </div>
            <div className="dash-connect-icons">
              {[
                { name: 'Google Calendar', color: '#4285F4', letter: 'G' },
                { name: 'Gmail', color: '#EA4335', letter: 'M' },
                { name: 'Google Drive', color: '#0F9D58', letter: 'D' },
                { name: 'Slack', color: '#4A154B', letter: 'S' },
                { name: 'HubSpot', color: '#FF7A59', letter: 'H' },
                { name: 'Outlook', color: '#0078D4', letter: 'O' },
                { name: 'Stripe', color: '#635BFF', letter: '$' },
              ].map(app => (
                <button key={app.name} className="dash-connect-app" title={app.name}
                  style={{ background: `${app.color}14`, color: app.color, borderColor: `${app.color}30` }}
                  onClick={() => { toast.success(`${app.name} integration coming soon!`); navigate('/integrations'); }}
                >
                  <span style={{ fontWeight: 800, fontSize: 13 }}>{app.letter}</span>
                </button>
              ))}
            </div>
            <button className="dash-connect-dismiss" title="Dismiss" onClick={() => {
              setShowConnectApps(false);
              try { localStorage.setItem('rtm-hide-connect', '1'); } catch {}
            }}>
              <X size={14} />
            </button>
          </div>
        )}

        {/* ── Inbox Content ── */}
        <div className="dash-inbox-content">
          {inboxTab === 'primary' && (() => {
            const items = tasks.filter(t => t.status === 'in_progress' || t.status === 'review');
            if (items.length === 0) return <div className="dash-inbox-empty"><CheckSquare size={20} style={{ color: 'var(--text3)', opacity: 0.4 }} /><span>All caught up! No urgent tasks.</span></div>;
            return items.slice(0, 6).map((t, i) => (
              <div key={t.id || i} className="dash-inbox-item" onClick={() => navigate('/tasks')}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--bg3)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              >
                <div className="dash-inbox-dot" style={{ background: t.status === 'review' ? '#f59e0b' : '#1976D2' }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="dash-inbox-item-title">{t.title || t.name || `Task #${t.id}`}</div>
                  <div className="dash-inbox-item-meta">
                    {t.project_name && <span>{t.project_name}</span>}
                    <span style={{ color: t.status === 'review' ? '#f59e0b' : '#1976D2' }}>{t.status === 'review' ? 'In Review' : 'In Progress'}</span>
                    {t.due_date && <span>Due {format(new Date(t.due_date), 'MMM d')}</span>}
                  </div>
                </div>
                <span className="dash-inbox-item-arrow"><ArrowRight size={12} /></span>
              </div>
            ));
          })()}
          {inboxTab === 'other' && (() => {
            if (activity.length === 0) return <div className="dash-inbox-empty"><Inbox size={20} style={{ color: 'var(--text3)', opacity: 0.4 }} /><span>No other notifications.</span></div>;
            return activity.slice(0, 6).map((a, i) => (
              <div key={a.id || i} className="dash-inbox-item"
                onMouseEnter={e => e.currentTarget.style.background = 'var(--bg3)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              >
                <div className="dash-inbox-dot" style={{ background: '#64748b' }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="dash-inbox-item-title">{a.description || a.action || 'Activity update'}</div>
                  <div className="dash-inbox-item-meta">
                    {a.timestamp && <span>{format(new Date(a.timestamp), 'MMM d, h:mm a')}</span>}
                  </div>
                </div>
              </div>
            ));
          })()}
          {inboxTab === 'later' && (() => {
            const items = tasks.filter(t => t.status === 'todo');
            if (items.length === 0) return <div className="dash-inbox-empty"><CheckSquare size={20} style={{ color: 'var(--text3)', opacity: 0.4 }} /><span>Nothing scheduled for later.</span></div>;
            return items.slice(0, 6).map((t, i) => (
              <div key={t.id || i} className="dash-inbox-item" onClick={() => navigate('/tasks')}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--bg3)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              >
                <div className="dash-inbox-dot" style={{ background: '#64748b' }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="dash-inbox-item-title">{t.title || t.name || `Task #${t.id}`}</div>
                  <div className="dash-inbox-item-meta">
                    {t.project_name && <span>{t.project_name}</span>}
                    <span style={{ color: '#64748b' }}>To Do</span>
                    {t.due_date && <span>Due {format(new Date(t.due_date), 'MMM d')}</span>}
                  </div>
                </div>
                <span className="dash-inbox-item-arrow"><ArrowRight size={12} /></span>
              </div>
            ));
          })()}
          {inboxTab === 'cleared' && (() => {
            const items = tasks.filter(t => t.status === 'done' || t.status === 'completed');
            if (items.length === 0) return <div className="dash-inbox-empty"><CheckSquare size={20} style={{ color: '#10b981', opacity: 0.5 }} /><span>No cleared items yet.</span></div>;
            return items.slice(0, 6).map((t, i) => (
              <div key={t.id || i} className="dash-inbox-item"
                onMouseEnter={e => e.currentTarget.style.background = 'var(--bg3)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              >
                <div className="dash-inbox-dot" style={{ background: '#10b981' }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="dash-inbox-item-title" style={{ textDecoration: 'line-through', opacity: 0.6 }}>{t.title || t.name || `Task #${t.id}`}</div>
                  <div className="dash-inbox-item-meta">
                    <span style={{ color: '#10b981' }}>Completed</span>
                  </div>
                </div>
              </div>
            ));
          })()}
        </div>

        {/* ── Looking to Collaborate? ── */}
        {members.length <= 1 && (
          <div className="dash-collab-prompt">
            <div className="dash-collab-icon">
              <UserPlus size={28} style={{ color: '#1976D2' }} />
            </div>
            <h3 className="dash-collab-title">Looking to collaborate?</h3>
            <p className="dash-collab-desc">Invite your teammates to start working together in real time.</p>
            <button className="dash-collab-btn" onClick={() => navigate('/invitations')}>
              <UserPlus size={14} /> Invite people
            </button>
          </div>
        )}

        {/* ── Stat Cards ── */}
        <div className="dash-stats-grid" data-tour="stats">
          {[
            { label: 'Total Tasks', value: totalTasks, icon: CheckSquare, color: '#1976D2' },
            { label: 'Completed', value: doneTasks, icon: TrendingUp, color: '#10b981' },
            { label: 'In Progress', value: inProgressTasks, icon: Clock, color: '#2196F3' },
            { label: 'In Review', value: reviewTasks, icon: Activity, color: '#f59e0b' },
            { label: 'To Do', value: todoTasks, icon: CheckSquare, color: '#64748b' },
            { label: 'Projects', value: projectCount, icon: FolderKanban, color: '#3b82f6' },
          ].map(s => (
            <div key={s.label} className="dash-stat-card"
              onMouseEnter={e => { e.currentTarget.style.borderColor = s.color; e.currentTarget.style.transform = 'translateY(-3px)'; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = ''; }}
            >
              <div className="dash-stat-top">
                <span className="dash-stat-label">{s.label}</span>
                <span className="dash-stat-icon" style={{ background: `${s.color}12`, borderColor: `${s.color}25`, color: s.color }}>
                  <s.icon size={15} />
                </span>
              </div>
              <div className="dash-stat-value">{s.value}</div>
              <div className="dash-stat-bar-wrap">
                <div className="dash-stat-bar" style={{ width: `${totalTasks ? Math.min((s.value / totalTasks) * 100, 100) : 0}%`, background: s.color }} />
              </div>
            </div>
          ))}
        </div>

        {/* ── Focus Timer + Completion ── */}
        <div className="dash-two-col">
          <div className="dash-card dash-timer-card">
            <div className="dash-timer-row">
              <div className="dash-timer-icon" style={{ background: focusActive ? 'rgba(16,185,129,0.1)' : 'rgba(25,118,210,0.1)', borderColor: focusActive ? 'rgba(16,185,129,0.25)' : 'rgba(25,118,210,0.25)' }}>
                <Clock size={22} style={{ color: focusActive ? '#10b981' : '#1976D2' }} />
              </div>
              <div>
                <span className="dash-timer-label">Focus Timer</span>
                <div className="dash-timer-time" style={{ color: focusActive ? '#10b981' : 'var(--text)' }}>{formatTime(timerSeconds)}</div>
              </div>
              <button onClick={handleToggleFocus} className="dash-timer-btn" style={{
                background: focusActive ? '#ef4444' : 'linear-gradient(135deg, #1976D2, #2196F3)',
                boxShadow: focusActive ? '0 4px 12px rgba(239,68,68,0.3)' : '0 4px 12px rgba(25,118,210,0.3)',
              }}>
                {focusActive ? 'Stop' : 'Start'}
              </button>
            </div>
          </div>

          <div className="dash-card">
            <div className="dash-completion-header">
              <span className="dash-card-label">Completion Rate</span>
              <span className="dash-completion-pct">{Math.round(completionRate)}%</span>
            </div>
            <div className="dash-progress-track">
              <div className="dash-progress-fill" style={{ width: `${Math.min(completionRate, 100)}%` }} />
            </div>
            <div className="dash-completion-breakdown">
              {[
                { label: 'Done', count: doneTasks, color: '#10b981' },
                { label: 'In Progress', count: inProgressTasks, color: '#1976D2' },
                { label: 'Review', count: reviewTasks, color: '#f59e0b' },
                { label: 'To Do', count: todoTasks, color: '#64748b' },
              ].map(s => (
                <div key={s.label} className="dash-breakdown-item">
                  <span className="dash-breakdown-dot" style={{ background: s.color }} />
                  <span className="dash-breakdown-label">{s.label}</span>
                  <span className="dash-breakdown-count" style={{ color: s.color }}>{s.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Activity + Insights ── */}
        <div className="dash-two-col">
          <div className="dash-card dash-card-scroll">
            <div className="dash-card-header">
              <h3 className="dash-card-title">Recent Activity</h3>
              <Link to="/activity" className="dash-card-link">View all <ArrowRight size={12} /></Link>
            </div>
            <div className="dash-activity-list">
              {activity.length === 0 && <p className="dash-empty-text">No recent activity</p>}
              {activity.slice(0, 8).map((a, i) => (
                <div key={a.id || i} className="dash-activity-item">
                  <div className="dash-activity-dot" />
                  <div className="dash-activity-body">
                    <p className="dash-activity-desc">
                      {a.description || a.action || JSON.stringify(a)}
                    </p>
                    {a.timestamp && (
                      <span className="dash-activity-time">
                        {format(new Date(a.timestamp), 'MMM d, h:mm a')}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="dash-card dash-card-scroll">
            <div className="dash-card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Lightbulb size={16} style={{ color: '#f59e0b' }} />
                <h3 className="dash-card-title">AI Insights</h3>
              </div>
              {insights?.productivity_score != null && (
                <span className="dash-insight-score">Score: {insights.productivity_score}</span>
              )}
            </div>
            {insights?.recommendations?.length > 0 ? (
              <div className="dash-insight-list">
                {insights.recommendations.map((r, i) => (
                  <div key={i} className="dash-insight-item">
                    <Sparkles size={12} style={{ color: '#1976D2', flexShrink: 0, marginTop: 2 }} />
                    <span>{typeof r === 'string' ? r : r.text || r.message || JSON.stringify(r)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="dash-empty-text">No recommendations available right now.</p>
            )}
          </div>
        </div>

        {/* ── Team Health & Risk Alerts ── */}
        <div className="dash-two-col">
          <div className="dash-card">
            <div className="dash-card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Heart size={16} style={{ color: '#ef4444' }} />
                <h3 className="dash-card-title">Team Health</h3>
              </div>
              <Link to="/analytics" className="dash-card-link">Details <ArrowRight size={12} /></Link>
            </div>
            {(() => {
              const overdueTasks = tasks.filter(t => t.due_date && new Date(t.due_date) < new Date() && t.status !== 'done' && t.status !== 'completed').length;
              const memberWorkloads = members.map(m => {
                const uid = m.id || m.user?.id;
                const mt = tasks.filter(t => (t.assigned_to || t.assignee) === uid);
                return mt.length;
              });
              const overloaded = memberWorkloads.filter(c => c > 8).length;
              let healthScore = 100;
              healthScore -= overloaded * 12;
              healthScore -= Math.min(overdueTasks * 3, 25);
              if (totalTasks > 0 && doneTasks / totalTasks < 0.3) healthScore -= 15;
              healthScore = Math.max(0, Math.min(100, healthScore));
              const hColor = healthScore >= 70 ? '#10b981' : healthScore >= 40 ? '#f59e0b' : '#ef4444';
              return (
                <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                  <div style={{ position: 'relative', width: 72, height: 72, flexShrink: 0 }}>
                    <svg width={72} height={72} style={{ transform: 'rotate(-90deg)' }}>
                      <circle cx={36} cy={36} r={30} fill="none" stroke="var(--bg3)" strokeWidth={5} />
                      <circle cx={36} cy={36} r={30} fill="none" stroke={hColor} strokeWidth={5}
                        strokeDasharray={188.5} strokeDashoffset={188.5 - (healthScore / 100) * 188.5} strokeLinecap="round"
                        style={{ transition: 'stroke-dashoffset 0.6s ease' }} />
                    </svg>
                    <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, fontWeight: 800, color: hColor }}>{healthScore}</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, flex: 1 }}>
                    {[
                      { label: 'Overdue', value: overdueTasks, color: overdueTasks > 0 ? '#ef4444' : '#10b981', icon: <Clock size={11} /> },
                      { label: 'Overloaded', value: overloaded, color: overloaded > 0 ? '#ef4444' : '#10b981', icon: <Flame size={11} /> },
                      { label: 'Velocity', value: `${totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0}%`, color: 'var(--brand)', icon: <TrendingUp size={11} /> },
                      { label: 'Members', value: members.length, color: '#8b5cf6', icon: <Users size={11} /> },
                    ].map((s, i) => (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 8px', background: 'var(--bg)', borderRadius: 8, border: '1px solid var(--border)' }}>
                        <span style={{ color: s.color }}>{s.icon}</span>
                        <div>
                          <div style={{ fontSize: 9, color: 'var(--text3)', fontWeight: 600 }}>{s.label}</div>
                          <div style={{ fontSize: 14, fontWeight: 800, color: s.color }}>{s.value}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>

          <div className="dash-card">
            <div className="dash-card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Shield size={16} style={{ color: 'var(--brand)' }} />
                <h3 className="dash-card-title">Intelligence Hub</h3>
              </div>
              <Link to="/ai" className="dash-card-link">Open AI Hub <ArrowRight size={12} /></Link>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8 }}>
              {[
                { label: 'Workload Balancer', icon: <Scale size={16} />, desc: 'Balance team tasks', to: '/ai', color: '#1976D2' },
                { label: 'Risk Prediction', icon: <Shield size={16} />, desc: 'Project risk alerts', to: '/ai', color: '#f59e0b' },
                { label: 'Burnout Detection', icon: <Flame size={16} />, desc: 'Team wellbeing', to: '/analytics', color: '#ef4444' },
                { label: 'Time Zones', icon: <Globe size={16} />, desc: 'Global collaboration', to: '/ai', color: '#10b981' },
              ].map((f, i) => (
                <Link key={i} to={f.to} style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: '14px 8px',
                  background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 10,
                  textDecoration: 'none', transition: 'all 0.2s', cursor: 'pointer',
                }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = f.color; e.currentTarget.style.transform = 'translateY(-2px)'; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = ''; }}>
                  <div style={{ width: 36, height: 36, borderRadius: 10, background: `${f.color}12`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: f.color }}>
                    {f.icon}
                  </div>
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text2)', textAlign: 'center' }}>{f.label}</span>
                  <span style={{ fontSize: 9, color: 'var(--text3)', textAlign: 'center' }}>{f.desc}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>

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

        {/* ── Team Online ── */}
        {onlineMembers.length > 0 && (
          <div className="dash-card">
            <div className="dash-card-header">
              <h3 className="dash-card-title">Team Online ({onlineMembers.length})</h3>
              <Link to="/team" className="dash-card-link">Manage <ArrowRight size={12} /></Link>
            </div>
            <div className="dash-team-list">
              {onlineMembers.map(m => (
                <div key={m.id || m.user} className="dash-team-member">
                  <div className="dash-team-avatar">
                    {(m.user_name || m.first_name || m.name || 'U').charAt(0).toUpperCase()}
                    <span className="dash-team-online-dot" />
                  </div>
                  <span className="dash-team-name">
                    {m.user_name || m.first_name || m.name || `User ${m.id}`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
        </>
        )}

        <div style={{ height: 40 }} />
      </div>
      )}

      <CreateWorkspaceModal
        isOpen={showCreateWs}
        onClose={() => setShowCreateWs(false)}
        onCreated={(newWs) => setActiveWorkspace(newWs)}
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
          width: 110px; height: 110px;
          display: none;
        }
        .dash-hero-art-core {
          position: absolute; inset: 0; margin: auto;
          width: 56px; height: 56px; border-radius: 16px;
          background: linear-gradient(135deg, #1976D2, #1565C0);
          display: flex; align-items: center; justify-content: center;
          color: #fff; box-shadow: 0 8px 20px rgba(25,118,210,0.35);
        }
        .dash-hero-art-chip {
          position: absolute;
          width: 30px; height: 30px; border-radius: 9px;
          background: var(--bg2); border: 1px solid rgba(25,118,210,0.2);
          display: flex; align-items: center; justify-content: center;
          color: var(--brand); box-shadow: 0 4px 10px rgba(25,118,210,0.12);
        }
        .dash-hero-chip-1 { top: 0; left: 6px; }
        .dash-hero-chip-2 { top: 10px; right: 0; }
        .dash-hero-chip-3 { bottom: 10px; left: 0; }
        .dash-hero-chip-4 { bottom: 0; right: 6px; }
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

        /* ── Stat cards ── */
        .dash-stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
          gap: clamp(10px, 1.5vw, 14px);
        }
        .dash-stat-card {
          background: var(--bg2);
          border: 1px solid var(--border);
          border-radius: 14px;
          padding: clamp(14px, 2vw, 18px);
          transition: all 0.2s;
          cursor: default;
        }
        .dash-stat-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 10px;
        }
        .dash-stat-label {
          font-size: 11px;
          font-weight: 700;
          color: var(--text3);
          text-transform: uppercase;
          letter-spacing: 0.06em;
        }
        .dash-stat-icon {
          width: 30px;
          height: 30px;
          border-radius: 8px;
          border: 1px solid;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .dash-stat-value {
          font-size: clamp(22px, 3.5vw, 28px);
          font-weight: 800;
          color: var(--text);
          line-height: 1;
          margin-bottom: 10px;
          font-variant-numeric: tabular-nums;
        }
        .dash-stat-bar-wrap {
          height: 4px;
          border-radius: 2px;
          background: var(--bg3);
          overflow: hidden;
        }
        .dash-stat-bar {
          height: 100%;
          border-radius: 2px;
          transition: width 0.6s ease;
        }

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

        /* ── Focus Timer ── */
        .dash-timer-card { display: flex; align-items: center; }
        .dash-timer-row {
          display: flex;
          align-items: center;
          gap: 16px;
          width: 100%;
        }
        .dash-timer-icon {
          width: 48px;
          height: 48px;
          border-radius: 14px;
          border: 1px solid;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .dash-timer-label {
          font-size: 11px;
          font-weight: 700;
          color: var(--text3);
          text-transform: uppercase;
          letter-spacing: 0.06em;
          display: block;
        }
        .dash-timer-time {
          font-size: clamp(28px, 4vw, 36px);
          font-weight: 800;
          line-height: 1.1;
          font-variant-numeric: tabular-nums;
        }
        .dash-timer-btn {
          margin-left: auto;
          padding: 10px 24px;
          border-radius: 10px;
          border: none;
          font-size: 13px;
          font-weight: 700;
          color: #fff;
          cursor: pointer;
          transition: all 0.2s;
          font-family: inherit;
          flex-shrink: 0;
        }
        .dash-timer-btn:hover { transform: translateY(-1px); }

        /* ── Completion ── */
        .dash-completion-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 10px;
        }
        .dash-completion-pct {
          font-size: 20px;
          font-weight: 800;
          color: #1976D2;
        }
        .dash-progress-track {
          height: 8px;
          border-radius: 4px;
          background: var(--bg3);
          overflow: hidden;
          margin-bottom: 16px;
        }
        .dash-progress-fill {
          height: 100%;
          border-radius: 4px;
          background: linear-gradient(90deg, #1976D2, #2196F3);
          transition: width 0.6s ease;
        }
        .dash-completion-breakdown {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(100px, 1fr));
          gap: 8px;
        }
        .dash-breakdown-item {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 8px 10px;
          border-radius: 8px;
          background: var(--bg);
          border: 1px solid var(--border);
        }
        .dash-breakdown-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          flex-shrink: 0;
        }
        .dash-breakdown-label {
          font-size: 11px;
          font-weight: 600;
          color: var(--text3);
          flex: 1;
        }
        .dash-breakdown-count {
          font-size: 14px;
          font-weight: 800;
        }

        /* ── Activity ── */
        .dash-activity-list {
          display: flex;
          flex-direction: column;
          gap: 0;
        }
        .dash-activity-item {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          padding: 10px 0;
          border-bottom: 1px solid var(--border);
        }
        .dash-activity-item:last-child { border-bottom: none; }
        .dash-activity-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #1976D2;
          margin-top: 5px;
          flex-shrink: 0;
        }
        .dash-activity-body { flex: 1; min-width: 0; }
        .dash-activity-desc {
          font-size: 13px;
          color: var(--text2);
          margin: 0;
          line-height: 1.5;
        }
        .dash-activity-time {
          font-size: 11px;
          color: var(--text3);
          font-weight: 500;
        }

        /* ── Insights ── */
        .dash-insight-score {
          font-size: 13px;
          font-weight: 800;
          color: #1976D2;
        }
        .dash-insight-list {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .dash-insight-item {
          display: flex;
          align-items: flex-start;
          gap: 8px;
          font-size: 13px;
          color: var(--text2);
          line-height: 1.6;
          padding: 8px 0;
          border-bottom: 1px solid var(--border);
        }
        .dash-insight-item:last-child { border-bottom: none; }

        /* ── Team ── */
        .dash-team-list {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
        }
        .dash-team-member {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 6px 12px 6px 6px;
          border-radius: 10px;
          background: var(--bg);
          border: 1px solid var(--border);
          transition: border-color 0.2s;
        }
        .dash-team-member:hover { border-color: #10b981; }
        .dash-team-avatar {
          width: 30px;
          height: 30px;
          border-radius: 8px;
          background: linear-gradient(135deg, #1976D2, #2196F3);
          display: flex;
          align-items: center;
          justify-content: center;
          color: #fff;
          font-size: 12px;
          font-weight: 800;
          position: relative;
          flex-shrink: 0;
        }
        .dash-team-online-dot {
          position: absolute;
          bottom: -2px;
          right: -2px;
          width: 10px;
          height: 10px;
          border-radius: 50%;
          background: #10b981;
          border: 2px solid var(--bg2);
        }
        .dash-team-name {
          font-size: 13px;
          font-weight: 700;
          color: var(--text2);
        }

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

        /* ── Inbox Tabs ── */
        .dash-inbox {
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: var(--bg2);
          border: 1px solid var(--border);
          border-radius: 14px;
          padding: 6px 12px;
          gap: 8px;
        }
        .dash-inbox-tabs {
          display: flex;
          gap: 2px;
          flex: 1;
          overflow-x: auto;
        }
        .dash-inbox-tab {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 8px 16px;
          border-radius: 10px;
          border: none;
          background: transparent;
          color: var(--text3);
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.2s;
          font-family: inherit;
          white-space: nowrap;
        }
        .dash-inbox-tab:hover {
          background: var(--bg3);
          color: var(--text2);
        }
        .dash-inbox-tab.active {
          background: var(--brand);
          color: #fff;
        }
        .dash-inbox-count {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 18px;
          height: 18px;
          padding: 0 5px;
          border-radius: 9px;
          font-size: 10px;
          font-weight: 800;
          background: rgba(255,255,255,0.2);
        }
        .dash-inbox-tab:not(.active) .dash-inbox-count {
          background: var(--bg3);
          color: var(--text3);
        }
        .dash-inbox-actions {
          display: flex;
          gap: 4px;
          flex-shrink: 0;
        }
        .dash-inbox-action-btn {
          width: 32px;
          height: 32px;
          border-radius: 8px;
          border: 1px solid var(--border);
          background: var(--bg);
          color: var(--text3);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.2s;
        }
        .dash-inbox-action-btn:hover {
          border-color: var(--brand);
          color: var(--brand);
        }

        /* ── Inbox Content ── */
        .dash-inbox-content {
          background: var(--bg2);
          border: 1px solid var(--border);
          border-radius: 14px;
          overflow: hidden;
          max-height: 320px;
          overflow-y: auto;
        }
        .dash-inbox-item {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px 18px;
          border-bottom: 1px solid var(--border);
          cursor: pointer;
          transition: background 0.15s;
        }
        .dash-inbox-item:last-child { border-bottom: none; }
        .dash-inbox-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          flex-shrink: 0;
        }
        .dash-inbox-item-title {
          font-size: 13px;
          font-weight: 600;
          color: var(--text);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .dash-inbox-item-meta {
          display: flex;
          gap: 8px;
          font-size: 11px;
          color: var(--text3);
          margin-top: 2px;
        }
        .dash-inbox-item-meta span { white-space: nowrap; }
        .dash-inbox-item-arrow {
          color: var(--text3);
          flex-shrink: 0;
          opacity: 0;
          transition: opacity 0.15s;
        }
        .dash-inbox-item:hover .dash-inbox-item-arrow { opacity: 1; }
        .dash-inbox-empty {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 32px 20px;
          font-size: 13px;
          color: var(--text3);
        }

        /* ── Connect Apps ── */
        .dash-connect-apps {
          display: flex;
          align-items: center;
          gap: 16px;
          background: var(--bg2);
          border: 1px solid var(--border);
          border-radius: 14px;
          padding: 14px 18px;
        }
        .dash-connect-left {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-shrink: 0;
        }
        .dash-connect-title {
          display: block;
          font-size: 13px;
          font-weight: 800;
          color: var(--text);
        }
        .dash-connect-desc {
          display: block;
          font-size: 11px;
          color: var(--text3);
          margin-top: 1px;
        }
        .dash-connect-icons {
          display: flex;
          gap: 6px;
          flex: 1;
          justify-content: center;
          flex-wrap: wrap;
        }
        .dash-connect-app {
          width: 34px;
          height: 34px;
          border-radius: 8px;
          border: 1px solid;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.2s;
        }
        .dash-connect-app:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(0,0,0,0.08);
        }
        .dash-connect-dismiss {
          width: 28px;
          height: 28px;
          border-radius: 7px;
          border: none;
          background: transparent;
          color: var(--text3);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          flex-shrink: 0;
          transition: all 0.2s;
        }
        .dash-connect-dismiss:hover {
          background: var(--bg3);
          color: var(--text);
        }

        /* ── Collaborate Prompt ── */
        .dash-collab-prompt {
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          padding: 32px 20px;
          background: var(--bg2);
          border: 1px dashed var(--border);
          border-radius: 14px;
        }
        .dash-collab-icon {
          width: 56px;
          height: 56px;
          border-radius: 16px;
          background: rgba(25,118,210,0.08);
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 12px;
        }
        .dash-collab-title {
          font-size: 16px;
          font-weight: 800;
          color: var(--text);
          margin: 0 0 4px;
        }
        .dash-collab-desc {
          font-size: 13px;
          color: var(--text3);
          margin: 0 0 16px;
          max-width: 320px;
        }
        .dash-collab-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 10px 22px;
          border-radius: 10px;
          border: none;
          background: linear-gradient(135deg, #1976D2, #2196F3);
          color: #fff;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.2s;
          font-family: inherit;
          box-shadow: 0 4px 14px rgba(25,118,210,0.3);
        }
        .dash-collab-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 24px rgba(25,118,210,0.4);
        }

        @media (max-width: 768px) {
          .dash-stats-grid {
            grid-template-columns: repeat(2, 1fr);
          }
          .dash-connect-apps {
            flex-direction: column;
            align-items: flex-start;
          }
          .dash-connect-icons {
            justify-content: flex-start;
          }
          .dash-connect-dismiss {
            position: absolute;
            top: 8px;
            right: 8px;
          }
          .dash-connect-apps {
            position: relative;
          }
        }
        @media (max-width: 480px) {
          .dash-stats-grid {
            grid-template-columns: repeat(2, 1fr);
          }
          .dash-timer-row {
            flex-wrap: wrap;
          }
          .dash-inbox-tab {
            padding: 6px 12px;
            font-size: 12px;
          }
        }
      `}</style>
    </div>
  );
}
