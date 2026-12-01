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
  BarChart3, Lightbulb, Video, Calendar, Target, BookOpen,
  Sparkles, Mail, FolderOpen, Zap, Search, Phone, Activity,
  Heart, Shield, Flame, AlertTriangle, Scale, Globe
} from 'lucide-react';
import LoadingSpinner from '../components/common/LoadingSpinner';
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

const quickActions = [
  { label: 'Projects', to: '/projects', icon: FolderKanban, color: '#1976D2', bg: 'rgba(25,118,210,0.08)' },
  { label: 'Tasks', to: '/tasks', icon: CheckSquare, color: '#2196F3', bg: 'rgba(33,150,243,0.08)' },
  { label: 'Chat', to: '/chat', icon: MessageSquare, color: '#10b981', bg: 'rgba(16,185,129,0.08)' },
  { label: 'Video Call', to: '/call', icon: Video, color: '#3b82f6', bg: 'rgba(59,130,246,0.08)' },
  { label: 'Team', to: '/team', icon: Users, color: '#f59e0b', bg: 'rgba(245,158,11,0.08)' },
  { label: 'Calendar', to: '/calendar', icon: Calendar, color: '#ef4444', bg: 'rgba(239,68,68,0.08)' },
  { label: 'OKRs', to: '/okr', icon: Target, color: '#8b5cf6', bg: 'rgba(139,92,246,0.08)' },
  { label: 'Wiki', to: '/wiki', icon: BookOpen, color: '#1976D2', bg: 'rgba(25,118,210,0.08)' },
  { label: 'AI', to: '/ai', icon: Sparkles, color: '#2196F3', bg: 'rgba(33,150,243,0.08)' },
  { label: 'Analytics', to: '/analytics', icon: BarChart3, color: '#10b981', bg: 'rgba(16,185,129,0.08)' },
  { label: 'Files', to: '/files', icon: FolderOpen, color: '#f59e0b', bg: 'rgba(245,158,11,0.08)' },
  { label: 'Invitations', to: '/invitations', icon: Mail, color: '#3b82f6', bg: 'rgba(59,130,246,0.08)' },
];

export default function Dashboard() {
  const { user, activeWorkspace, lang = 'en' } = useStore();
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
    try {
      if (focusActive) {
        await timer.pause(activeWorkspace.id);
        setFocusActive(false);
        clearTimerInterval();
        setTasks(unwrapData(await task.list(activeWorkspace.id)));
      } else {
        await timer.start(activeWorkspace.id);
        setFocusActive(true);
        setTimerSeconds(0);
        startInterval();
      }
    } catch {
      toast.error(t('dashboard.timer_failed', 'Timer action failed'));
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
        if (!cancelled) toast.error(t('dashboard.load_failed', 'Failed to load dashboard'));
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

  if (!activeWorkspace) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center', maxWidth: 400 }}>
          <div className="dash-empty-icon">
            <LayoutDashboard size={28} style={{ color: 'var(--brand)' }} />
          </div>
          <h2 className="dash-empty-title">No Workspace Selected</h2>
          <p className="dash-empty-desc">Create or select a workspace to get started.</p>
          <Link to="/workspaces" className="dash-empty-btn">
            Go to Workspaces <ArrowRight size={14} />
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <LoadingSpinner size={32} />
      </div>
    );
  }

  return (
    <div className="dash-root">
      <div className="dash-container">

        {/* ── Header ── */}
        <div className="dash-header">
          <div>
            <h1 className="dash-greeting">{getGreeting()}, {firstName}</h1>
            <p className="dash-date">
              {format(new Date(), 'EEEE, MMMM d, yyyy')} &middot; {activeWorkspace?.name}
            </p>
          </div>
          <div className="dash-header-actions">
            <button onClick={() => window.location.reload()} className="dash-refresh-btn">
              <RefreshCw size={14} /> Refresh
            </button>
          </div>
        </div>

        {/* ── Stat Cards ── */}
        <div className="dash-stats-grid">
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

        {/* ── Quick Actions Grid ── */}
        <div className="dash-card">
          <h3 className="dash-card-title">Quick Actions</h3>
          <div className="dash-quick-grid">
            {quickActions.map(a => (
              <Link key={a.label} to={a.to} className="dash-quick-item"
                onMouseEnter={e => { e.currentTarget.style.borderColor = a.color; e.currentTarget.style.transform = 'translateY(-2px)'; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = ''; }}
              >
                <div className="dash-quick-icon" style={{ background: a.bg, color: a.color }}>
                  <a.icon size={18} />
                </div>
                <span className="dash-quick-label">{a.label}</span>
              </Link>
            ))}
          </div>
        </div>

        {/* ── Pomodoro Timer + Daily Pulse ── */}
        <div className="dash-two-col">
          <FocusTimerWidget />
          <TeamPulse userName={firstName} />
        </div>

        {/* ── Productivity Score ── */}
        <ProductivityScore tasks={tasks} projects={projects} />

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
              {insights?.score != null && (
                <span className="dash-insight-score">Score: {insights.score}</span>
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

        {/* ── Standup + Kudos ── */}
        <div className="dash-two-col">
          <StandupBot userName={firstName} teamMembers={members} />
          <KudosWall userName={firstName} teamMembers={members} />
        </div>

        {/* ── Decision Log + Work-Life Balance ── */}
        <div className="dash-two-col">
          <DecisionLog />
          <WorkLifeBalance />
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

        {/* ── Quick Notes + Habit Tracker ── */}
        <div className="dash-two-col">
          <QuickNotes />
          <HabitTracker />
        </div>

        {/* ── Team Leaderboard + Meeting Cost ── */}
        <div className="dash-two-col">
          <TeamLeaderboard tasks={tasks} members={members} />
          <MeetingCost />
        </div>

        {/* ── Announcements + Resources ── */}
        <div className="dash-two-col">
          <Announcements />
          <ResourceLibrary />
        </div>

        {/* ── Retro Board + Team Agreements ── */}
        <div className="dash-two-col">
          <RetroBoard />
          <TeamAgreements />
        </div>

        {/* ── Team Timezones ── */}
        <TeamTimezones teamMembers={members} />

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

        <div style={{ height: 40 }} />
      </div>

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

        /* ── Header ── */
        .dash-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
        }
        .dash-greeting {
          font-size: clamp(20px, 3vw, 26px);
          font-weight: 800;
          color: var(--text);
          margin: 0;
          letter-spacing: -0.02em;
        }
        .dash-date {
          font-size: 13px;
          color: var(--text3);
          margin: 4px 0 0;
        }
        .dash-header-actions {
          display: flex;
          gap: 8px;
        }
        .dash-refresh-btn {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 8px 14px;
          border-radius: 10px;
          background: var(--bg2);
          border: 1px solid var(--border);
          color: var(--text2);
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.2s;
          font-family: inherit;
        }
        .dash-refresh-btn:hover {
          border-color: var(--brand);
          color: var(--brand);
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

        /* ── Quick actions ── */
        .dash-quick-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(85px, 1fr));
          gap: clamp(8px, 1.2vw, 10px);
        }
        .dash-quick-item {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
          padding: clamp(12px, 2vw, 16px) 8px;
          border-radius: 12px;
          background: var(--bg);
          border: 1px solid var(--border);
          text-decoration: none;
          transition: all 0.2s;
          cursor: pointer;
        }
        .dash-quick-icon {
          width: 40px;
          height: 40px;
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: transform 0.2s;
        }
        .dash-quick-item:hover .dash-quick-icon { transform: scale(1.1); }
        .dash-quick-label {
          font-size: 11px;
          font-weight: 700;
          color: var(--text2);
          text-align: center;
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
        .dash-empty-icon {
          width: 60px;
          height: 60px;
          border-radius: 16px;
          background: rgba(25,118,210,0.08);
          display: flex;
          align-items: center;
          justify-content: center;
          margin: 0 auto 16px;
        }
        .dash-empty-title {
          font-size: 18px;
          font-weight: 800;
          color: var(--text);
          margin-bottom: 6px;
        }
        .dash-empty-desc {
          font-size: 14px;
          color: var(--text3);
          margin-bottom: 20px;
        }
        .dash-empty-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background: linear-gradient(135deg, #1976D2, #2196F3);
          color: #fff;
          padding: 10px 24px;
          border-radius: 10px;
          font-size: 14px;
          font-weight: 700;
          text-decoration: none;
          box-shadow: 0 8px 24px rgba(25,118,210,0.3);
          transition: all 0.2s;
        }
        .dash-empty-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 12px 32px rgba(25,118,210,0.45);
        }

        @media (max-width: 768px) {
          .dash-stats-grid {
            grid-template-columns: repeat(2, 1fr);
          }
          .dash-quick-grid {
            grid-template-columns: repeat(4, 1fr);
          }
        }
        @media (max-width: 480px) {
          .dash-stats-grid {
            grid-template-columns: repeat(2, 1fr);
          }
          .dash-quick-grid {
            grid-template-columns: repeat(3, 1fr);
          }
          .dash-timer-row {
            flex-wrap: wrap;
          }
        }
      `}</style>
    </div>
  );
}
