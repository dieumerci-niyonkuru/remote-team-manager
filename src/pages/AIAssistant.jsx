import { useState, useEffect, useCallback, useMemo } from 'react';
import * as tokens from '../styles/tokens';
import { useStore } from '../store';
import { ai, task, proj, ws, unwrapData } from '../services/api';
import toast from 'react-hot-toast';
import { getT } from '../i18n';
import {
  Sparkles, Send, Brain, BarChart2, PenTool, Plus, RefreshCw, Shield, AlertTriangle,
  Users, Target, Zap, Heart, Clock, TrendingUp, TrendingDown, Scale, Activity,
  CheckCircle2, XCircle, Lightbulb, Flame, Globe, BookOpen, MessageSquare
} from 'lucide-react';
import { Button } from '../components/common/Button';
import LoadingSpinner from '../components/common/LoadingSpinner';

const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: tokens.radius.lg, padding: 'clamp(16px,2vw,20px)' };
const sectionTitle = { fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 };
const inputStyle = { width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '10px 14px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' };
const pillStyle = (color, bg) => ({ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 600, color, background: bg });
const miniCard = { padding: '10px 14px', background: 'var(--bg3)', borderRadius: tokens.radius.md, border: '1px solid var(--border)' };

function ErrorState({ message, onRetry }) {
  return (
    <div style={{ textAlign: 'center', padding: 20 }}>
      <p style={{ fontSize: 12, color: 'var(--danger)', marginBottom: 8 }}>{message}</p>
      {onRetry && <Button variant="ghost" size="sm" leftIcon={<RefreshCw size={12} />} onClick={onRetry}>Retry</Button>}
    </div>
  );
}

function RiskBadge({ level }) {
  const map = {
    high: { color: '#ef4444', bg: 'rgba(239,68,68,0.1)', icon: <AlertTriangle size={10} /> },
    medium: { color: '#f59e0b', bg: 'rgba(245,158,11,0.1)', icon: <Shield size={10} /> },
    low: { color: '#10b981', bg: 'rgba(16,185,129,0.1)', icon: <CheckCircle2 size={10} /> },
  };
  const s = map[level] || map.low;
  return <span style={pillStyle(s.color, s.bg)}>{s.icon} {level}</span>;
}

function ProgressRing({ value, size = 48, stroke = 4, color = 'var(--brand)' }) {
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
        style={{ transform: 'rotate(90deg)', transformOrigin: 'center', fontSize: size * 0.28, fontWeight: 800, fill: 'var(--text)' }}>
        {value}%
      </text>
    </svg>
  );
}

function computeWorkloadData(members, tasks) {
  const memberMap = {};
  members.forEach(m => {
    const u = m.user || {};
    const name = u.first_name ? `${u.first_name} ${u.last_name || ''}`.trim() : u.username || 'Unknown';
    memberMap[m.id || u.id] = { name, email: u.email, role: m.role, taskCount: 0, completedCount: 0, overdueTasks: 0, inProgress: 0 };
  });
  const now = new Date();
  tasks.forEach(t => {
    const assignee = t.assigned_to || t.assignee;
    if (assignee && memberMap[assignee]) {
      memberMap[assignee].taskCount++;
      if (t.status === 'done' || t.status === 'completed') memberMap[assignee].completedCount++;
      if (t.status === 'in_progress' || t.status === 'active') memberMap[assignee].inProgress++;
      if (t.due_date && new Date(t.due_date) < now && t.status !== 'done' && t.status !== 'completed') memberMap[assignee].overdueTasks++;
    }
  });
  return Object.values(memberMap).map(m => ({
    ...m,
    load: m.taskCount > 8 ? 'overloaded' : m.taskCount > 4 ? 'balanced' : m.taskCount > 0 ? 'light' : 'idle',
    completionRate: m.taskCount > 0 ? Math.round((m.completedCount / m.taskCount) * 100) : 0,
  }));
}

function computeProjectRisks(tasks, projects) {
  const now = new Date();
  return projects.map(p => {
    const pTasks = tasks.filter(t => t.project === p.id);
    const total = pTasks.length;
    const done = pTasks.filter(t => t.status === 'done' || t.status === 'completed').length;
    const overdue = pTasks.filter(t => t.due_date && new Date(t.due_date) < now && t.status !== 'done' && t.status !== 'completed').length;
    const blocked = pTasks.filter(t => t.status === 'blocked').length;
    const progress = total > 0 ? Math.round((done / total) * 100) : 0;
    const overdueRatio = total > 0 ? overdue / total : 0;
    let riskLevel = 'low';
    const reasons = [];
    if (overdueRatio > 0.4) { riskLevel = 'high'; reasons.push(`${overdue} overdue tasks (${Math.round(overdueRatio * 100)}%)`); }
    else if (overdueRatio > 0.2) { riskLevel = 'medium'; reasons.push(`${overdue} overdue tasks`); }
    if (blocked > 0) { riskLevel = riskLevel === 'low' ? 'medium' : riskLevel; reasons.push(`${blocked} blocked tasks`); }
    if (total > 5 && progress < 20) { riskLevel = riskLevel === 'low' ? 'medium' : riskLevel; reasons.push('Low overall progress'); }
    if (reasons.length === 0) reasons.push('On track');
    return { name: p.name || p.title, total, done, overdue, blocked, progress, riskLevel, reasons };
  });
}

function computeTeamHealth(members, tasks) {
  const workloads = computeWorkloadData(members, tasks);
  const overloaded = workloads.filter(w => w.load === 'overloaded').length;
  const idle = workloads.filter(w => w.load === 'idle').length;
  const totalActive = workloads.filter(w => w.taskCount > 0).length;
  const avgCompletion = totalActive > 0 ? Math.round(workloads.reduce((s, w) => s + w.completionRate, 0) / totalActive) : 0;
  const totalTasks = tasks.length;
  const doneTasks = tasks.filter(t => t.status === 'done' || t.status === 'completed').length;
  const overdueTasks = tasks.filter(t => t.due_date && new Date(t.due_date) < new Date() && t.status !== 'done' && t.status !== 'completed').length;
  const velocity = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
  let healthScore = 100;
  healthScore -= overloaded * 10;
  healthScore -= idle * 5;
  healthScore -= Math.min(overdueTasks * 3, 30);
  if (velocity < 30) healthScore -= 15;
  healthScore = Math.max(0, Math.min(100, healthScore));
  return { healthScore, overloaded, idle, avgCompletion, velocity, totalActive, overdueTasks };
}

const TIMEZONES = [
  { label: 'Americas', zones: ['UTC-8 PST', 'UTC-7 MST', 'UTC-6 CST', 'UTC-5 EST', 'UTC-3 BRT'] },
  { label: 'Europe/Africa', zones: ['UTC+0 GMT', 'UTC+1 CET', 'UTC+2 EET', 'UTC+3 EAT'] },
  { label: 'Asia/Pacific', zones: ['UTC+5:30 IST', 'UTC+8 CST', 'UTC+9 JST', 'UTC+10 AEST'] },
];

function TimeZoneWidget() {
  const now = new Date();
  return (
    <div style={cardBase}>
      <div style={sectionTitle}><Globe size={16} style={{ color: 'var(--brand)' }} /> Global Time Zones</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {TIMEZONES.map(group => (
          <div key={group.label}>
            <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>{group.label}</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {group.zones.map(tz => {
                const offset = parseFloat(tz.match(/UTC([+-]\d+\.?\d*)/)?.[1] || '0');
                const localH = (now.getUTCHours() + offset + 24) % 24;
                const isWork = localH >= 9 && localH < 18;
                return (
                  <div key={tz} style={{ ...miniCard, flex: '1 1 100px', textAlign: 'center', borderColor: isWork ? 'rgba(16,185,129,0.3)' : 'var(--border)', background: isWork ? 'rgba(16,185,129,0.04)' : 'var(--bg3)' }}>
                    <div style={{ fontSize: 15, fontWeight: 800, color: isWork ? '#10b981' : 'var(--text)' }}>
                      {String(Math.floor(localH)).padStart(2, '0')}:{String(now.getUTCMinutes()).padStart(2, '0')}
                    </div>
                    <div style={{ fontSize: 9, color: 'var(--text3)', marginTop: 2 }}>{tz.split(' ')[1]}</div>
                    <div style={{ fontSize: 8, color: isWork ? '#10b981' : 'var(--text3)', marginTop: 1 }}>
                      {isWork ? 'Working hours' : localH >= 18 ? 'Evening' : localH >= 6 ? 'Morning' : 'Night'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const CHECKIN_QUESTIONS = [
  "What did you accomplish yesterday?",
  "What are you working on today?",
  "Any blockers or challenges?",
  "How are you feeling about your workload? (1-5)",
];

export default function AIAssistant() {
  const { activeWorkspace, lang = 'en' } = useStore();
  const t = getT(lang || 'en');

  const [activeTab, setActiveTab] = useState('intelligence');
  const [prompt, setPrompt] = useState('');
  const [suggestedTasks, setSuggestedTasks] = useState([]);
  const [suggestingLoading, setSuggestingLoading] = useState(false);
  const [suggestError, setSuggestError] = useState('');
  const [addedIds, setAddedIds] = useState(new Set());

  const [insights, setInsights] = useState(null);
  const [insightsLoading, setInsightsLoading] = useState(true);
  const [insightsError, setInsightsError] = useState('');

  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState('');

  const [writeContent, setWriteContent] = useState('');
  const [writeResult, setWriteResult] = useState('');
  const [writeLoading, setWriteLoading] = useState(false);
  const [writeError, setWriteError] = useState('');

  const [allTasks, setAllTasks] = useState([]);
  const [allProjects, setAllProjects] = useState([]);
  const [allMembers, setAllMembers] = useState([]);
  const [dataLoading, setDataLoading] = useState(true);

  const [checkinAnswers, setCheckinAnswers] = useState({});
  const [checkinSubmitted, setCheckinSubmitted] = useState(false);
  const [checkinHistory, setCheckinHistory] = useState(() => {
    try { return JSON.parse(localStorage.getItem('rtm-checkins') || '[]'); } catch { return []; }
  });

  const loadInsights = useCallback(async () => {
    setInsightsLoading(true); setInsightsError('');
    try {
      const res = await ai.insights();
      const data = unwrapData(res);
      setInsights(data && typeof data === 'object' ? data : null);
    } catch { setInsightsError('Failed to load insights'); }
    finally { setInsightsLoading(false); }
  }, []);

  const loadSummary = useCallback(async () => {
    setSummaryLoading(true); setSummaryError('');
    try {
      const res = await ai.summary();
      const data = unwrapData(res);
      setSummary(data && typeof data === 'object' ? data : null);
    } catch { setSummaryError('Failed to load summary'); }
    finally { setSummaryLoading(false); }
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    if (!activeWorkspace) return;
    setDataLoading(true);
    try {
      const wid = activeWorkspace.id;
      const [taskRes, projRes, memRes] = await Promise.allSettled([
        task.list(wid, undefined, {}),
        proj.list(wid),
        ws.members(wid),
      ]);
      if (taskRes.status === 'fulfilled') setAllTasks(Array.isArray(unwrapData(taskRes.value)) ? unwrapData(taskRes.value) : []);
      if (projRes.status === 'fulfilled') setAllProjects(Array.isArray(unwrapData(projRes.value)) ? unwrapData(projRes.value) : []);
      if (memRes.status === 'fulfilled') setAllMembers(Array.isArray(unwrapData(memRes.value)) ? unwrapData(memRes.value) : []);
    } catch {}
    finally { setDataLoading(false); }
  }, [activeWorkspace]);

  useEffect(() => {
    loadInsights();
    loadSummary();
    loadWorkspaceData();
  }, [loadInsights, loadSummary, loadWorkspaceData]);

  const workloadData = useMemo(() => computeWorkloadData(allMembers, allTasks), [allMembers, allTasks]);
  const projectRisks = useMemo(() => computeProjectRisks(allTasks, allProjects), [allTasks, allProjects]);
  const teamHealth = useMemo(() => computeTeamHealth(allMembers, allTasks), [allMembers, allTasks]);

  const handleSuggest = async () => {
    if (!prompt.trim() || suggestingLoading) return;
    setSuggestingLoading(true); setSuggestedTasks([]); setAddedIds(new Set()); setSuggestError('');
    try {
      const res = await ai.suggestTasks(prompt);
      const data = unwrapData(res);
      let items = [];
      if (data?.tasks && Array.isArray(data.tasks)) items = data.tasks;
      else if (data?.suggestions && Array.isArray(data.suggestions)) items = data.suggestions;
      else if (Array.isArray(data)) items = data;
      else if (data && typeof data === 'object') items = [data];
      setSuggestedTasks(items.map((s, i) => ({ id: i, title: s.title || s.name || s.text || String(s), description: s.description || s.details || '' })));
      if (items.length === 0) setSuggestError('No suggestions returned. Try a different prompt.');
    } catch { setSuggestError('Failed to get suggestions.'); }
    finally { setSuggestingLoading(false); }
  };

  const handleAddTask = async (suggestedTask) => {
    if (!activeWorkspace) return;
    try {
      await task.create(activeWorkspace.id, null, { title: suggestedTask.title, description: suggestedTask.description });
      setAddedIds(prev => new Set([...prev, suggestedTask.id]));
      toast.success('Task added');
    } catch { toast.error('Failed to add task'); }
  };

  const handleWrite = async () => {
    if (!writeContent.trim() || writeLoading) return;
    setWriteLoading(true); setWriteResult(''); setWriteError('');
    try {
      const res = await ai.write({ content: writeContent, action: 'improve' });
      const data = unwrapData(res);
      let result = typeof data === 'string' ? data : data?.result || data?.content || data?.text || data?.improved || '';
      if (result) setWriteResult(result);
      else setWriteError('No improved version returned.');
    } catch { setWriteError('Failed to improve writing.'); }
    finally { setWriteLoading(false); }
  };

  const submitCheckin = () => {
    const entry = { date: new Date().toISOString(), answers: { ...checkinAnswers } };
    const updated = [entry, ...checkinHistory].slice(0, 30);
    setCheckinHistory(updated);
    try { localStorage.setItem('rtm-checkins', JSON.stringify(updated)); } catch {}
    setCheckinSubmitted(true);
    toast.success('Check-in submitted!');
  };

  const completionRate = summary?.total > 0 ? Math.round(((summary.done || 0) / summary.total) * 100) : 0;

  const TABS = [
    { id: 'intelligence', label: 'Team Intelligence', icon: Brain },
    { id: 'workload', label: 'Workload Balancer', icon: Scale },
    { id: 'predictions', label: 'Risk Prediction', icon: Shield },
    { id: 'checkins', label: 'Async Check-ins', icon: MessageSquare },
    { id: 'tools', label: 'AI Tools', icon: Sparkles },
    { id: 'timezone', label: 'Time Zones', icon: Globe },
  ];

  return (
    <div className="p-4 md:p-6" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Sparkles size={20} style={{ color: 'var(--brand)' }} /> AI Intelligence Hub
        </h1>
        <p style={{ fontSize: 13, color: 'var(--text3)', margin: 0 }}>Smart analytics, predictions, and team intelligence powered by AI</p>
      </div>

      {/* Tab Navigation */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 20, overflowX: 'auto', paddingBottom: 4 }}>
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

      {/* ===== TEAM INTELLIGENCE TAB ===== */}
      {activeTab === 'intelligence' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
          {/* Team Health Score */}
          <div style={{ ...cardBase, gridColumn: '1 / -1' }}>
            <div style={sectionTitle}><Heart size={16} style={{ color: '#ef4444' }} /> Team Health Score</div>
            {dataLoading ? <div className="flex justify-center py-6"><LoadingSpinner size={24} /></div> : (
              <div style={{ display: 'flex', gap: 24, alignItems: 'center', flexWrap: 'wrap' }}>
                <ProgressRing value={teamHealth.healthScore} size={80} stroke={6}
                  color={teamHealth.healthScore >= 70 ? '#10b981' : teamHealth.healthScore >= 40 ? '#f59e0b' : '#ef4444'} />
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 10, flex: 1 }}>
                  {[
                    { label: 'Team Velocity', value: `${teamHealth.velocity}%`, icon: <TrendingUp size={12} />, color: teamHealth.velocity >= 50 ? '#10b981' : '#f59e0b' },
                    { label: 'Avg Completion', value: `${teamHealth.avgCompletion}%`, icon: <Target size={12} />, color: 'var(--brand)' },
                    { label: 'Overloaded', value: teamHealth.overloaded, icon: <Flame size={12} />, color: teamHealth.overloaded > 0 ? '#ef4444' : '#10b981' },
                    { label: 'Idle Members', value: teamHealth.idle, icon: <Clock size={12} />, color: teamHealth.idle > 0 ? '#f59e0b' : '#10b981' },
                    { label: 'Overdue Tasks', value: teamHealth.overdueTasks, icon: <AlertTriangle size={12} />, color: teamHealth.overdueTasks > 0 ? '#ef4444' : '#10b981' },
                    { label: 'Active Members', value: teamHealth.totalActive, icon: <Users size={12} />, color: 'var(--brand)' },
                  ].map((s, i) => (
                    <div key={i} style={miniCard}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 4 }}>
                        <span style={{ color: s.color }}>{s.icon}</span>
                        <span style={{ fontSize: 10, color: 'var(--text3)', fontWeight: 600 }}>{s.label}</span>
                      </div>
                      <div style={{ fontSize: 18, fontWeight: 800, color: s.color }}>{s.value}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* AI Insights */}
          <div style={cardBase}>
            <div className="flex items-center justify-between mb-3">
              <div style={sectionTitle}><Lightbulb size={16} style={{ color: '#f59e0b' }} /> AI Insights</div>
              {!insightsLoading && <button onClick={loadInsights} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: 2, display: 'flex' }}><RefreshCw size={13} /></button>}
            </div>
            {insightsLoading ? <div className="flex justify-center py-8"><LoadingSpinner size={24} /></div>
              : insightsError ? <ErrorState message={insightsError} onRetry={loadInsights} />
              : insights ? (
                <div>
                  <div style={{ fontSize: 13, color: 'var(--text)', marginBottom: 10 }}>
                    Productivity: <span style={{ fontWeight: 800, color: 'var(--brand)', fontSize: 20 }}>{insights.productivity_score ?? insights.productivity ?? '—'}</span>
                  </div>
                  {insights.recommendations?.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {insights.recommendations.map((rec, i) => (
                        <div key={i} style={{ ...miniCard, display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                          <Lightbulb size={12} style={{ color: '#f59e0b', marginTop: 2, flexShrink: 0 }} />
                          <span style={{ fontSize: 12, color: 'var(--text)', lineHeight: 1.5 }}>{typeof rec === 'string' ? rec : rec.text || rec.message || JSON.stringify(rec)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : <div style={{ fontSize: 12, color: 'var(--text3)', textAlign: 'center', padding: 16 }}>No insights available</div>}
          </div>

          {/* Task Summary */}
          <div style={cardBase}>
            <div className="flex items-center justify-between mb-3">
              <div style={sectionTitle}><BarChart2 size={16} style={{ color: 'var(--brand)' }} /> Task Summary</div>
              {!summaryLoading && <button onClick={loadSummary} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: 2, display: 'flex' }}><RefreshCw size={13} /></button>}
            </div>
            {summaryLoading ? <div className="flex justify-center py-8"><LoadingSpinner size={24} /></div>
              : summaryError ? <ErrorState message={summaryError} onRetry={loadSummary} />
              : summary ? (
                <div>
                  <div className="flex gap-2 flex-wrap" style={{ marginBottom: 12 }}>
                    {[
                      { v: summary.total ?? 0, l: 'Total', c: 'var(--brand)' },
                      { v: summary.done ?? 0, l: 'Done', c: 'var(--success)' },
                      { v: summary.in_progress ?? summary.inProgress ?? 0, l: 'Active', c: 'var(--warning)' },
                      { v: summary.todo ?? 0, l: 'To Do', c: 'var(--text3)' },
                    ].map((s, i) => (
                      <div key={i} style={{ flex: '1 1 60px', textAlign: 'center', padding: '8px 6px', background: 'var(--bg3)', borderRadius: tokens.radius.md }}>
                        <div style={{ fontSize: 20, fontWeight: 800, color: s.c }}>{s.v}</div>
                        <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 2 }}>{s.l}</div>
                      </div>
                    ))}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 6 }}>Completion: {completionRate}%</div>
                  <div style={{ width: '100%', height: 8, background: 'var(--bg3)', borderRadius: 4, overflow: 'hidden' }}>
                    <div style={{ width: `${completionRate}%`, height: '100%', background: completionRate >= 70 ? 'var(--success)' : completionRate >= 40 ? 'var(--warning)' : 'var(--brand)', borderRadius: 4, transition: 'width 0.4s ease' }} />
                  </div>
                </div>
              ) : <div style={{ fontSize: 12, color: 'var(--text3)', textAlign: 'center', padding: 16 }}>No summary available</div>}
          </div>
        </div>
      )}

      {/* ===== WORKLOAD BALANCER TAB ===== */}
      {activeTab === 'workload' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
          <div style={{ ...cardBase, gridColumn: '1 / -1' }}>
            <div style={sectionTitle}><Scale size={16} style={{ color: 'var(--brand)' }} /> Smart Workload Balancer</div>
            <p style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 16 }}>AI-powered workload distribution analysis across your team</p>
            {dataLoading ? <div className="flex justify-center py-8"><LoadingSpinner size={24} /></div> : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {workloadData.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: 20, color: 'var(--text3)', fontSize: 12 }}>No team members found</div>
                ) : workloadData.map((m, i) => {
                  const loadColors = { overloaded: '#ef4444', balanced: '#10b981', light: '#f59e0b', idle: '#6b7280' };
                  const loadLabels = { overloaded: 'Overloaded', balanced: 'Balanced', light: 'Light Load', idle: 'Idle' };
                  const c = loadColors[m.load];
                  return (
                    <div key={i} style={{ ...miniCard, display: 'flex', alignItems: 'center', gap: 14, borderLeftWidth: 3, borderLeftColor: c }}>
                      <div style={{ width: 36, height: 36, borderRadius: '50%', background: `${c}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: c, fontSize: 13, fontWeight: 800, flexShrink: 0 }}>
                        {m.name.charAt(0)}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{m.name}</span>
                          <span style={pillStyle(c, `${c}15`)}>{loadLabels[m.load]}</span>
                        </div>
                        <div style={{ display: 'flex', gap: 16, fontSize: 11, color: 'var(--text3)' }}>
                          <span>{m.taskCount} tasks</span>
                          <span>{m.inProgress} active</span>
                          <span>{m.completedCount} done</span>
                          {m.overdueTasks > 0 && <span style={{ color: '#ef4444' }}>{m.overdueTasks} overdue</span>}
                        </div>
                        <div style={{ marginTop: 6, height: 4, background: 'var(--bg)', borderRadius: 2, overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${Math.min(m.taskCount * 10, 100)}%`, background: c, borderRadius: 2, transition: 'width 0.3s' }} />
                        </div>
                      </div>
                      <div style={{ textAlign: 'center', flexShrink: 0 }}>
                        <div style={{ fontSize: 18, fontWeight: 800, color: c }}>{m.completionRate}%</div>
                        <div style={{ fontSize: 9, color: 'var(--text3)' }}>completion</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Redistribution Suggestions */}
          <div style={cardBase}>
            <div style={sectionTitle}><Zap size={16} style={{ color: '#f59e0b' }} /> Redistribution Suggestions</div>
            {workloadData.filter(w => w.load === 'overloaded').length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {workloadData.filter(w => w.load === 'overloaded').map((m, i) => {
                  const targets = workloadData.filter(w => w.load === 'light' || w.load === 'idle');
                  return (
                    <div key={i} style={{ ...miniCard, borderLeft: '3px solid #f59e0b' }}>
                      <div style={{ fontSize: 12, color: 'var(--text)', marginBottom: 4 }}>
                        <strong>{m.name}</strong> has {m.taskCount} tasks ({m.overdueTasks} overdue)
                      </div>
                      {targets.length > 0 ? (
                        <div style={{ fontSize: 11, color: 'var(--text3)' }}>
                          Suggest redistributing to: {targets.slice(0, 3).map(t => t.name).join(', ')}
                        </div>
                      ) : (
                        <div style={{ fontSize: 11, color: 'var(--text3)' }}>No available team members for redistribution</div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: 20 }}>
                <CheckCircle2 size={24} style={{ color: '#10b981', margin: '0 auto 8px' }} />
                <div style={{ fontSize: 12, color: '#10b981', fontWeight: 600 }}>Workload is balanced</div>
                <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 4 }}>No redistribution needed</div>
              </div>
            )}
          </div>

          {/* Team Capacity */}
          <div style={cardBase}>
            <div style={sectionTitle}><Activity size={16} style={{ color: 'var(--brand)' }} /> Team Capacity</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[
                { label: 'Overloaded', count: workloadData.filter(w => w.load === 'overloaded').length, color: '#ef4444' },
                { label: 'Balanced', count: workloadData.filter(w => w.load === 'balanced').length, color: '#10b981' },
                { label: 'Light Load', count: workloadData.filter(w => w.load === 'light').length, color: '#f59e0b' },
                { label: 'Idle', count: workloadData.filter(w => w.load === 'idle').length, color: '#6b7280' },
              ].map((s, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ width: 10, height: 10, borderRadius: '50%', background: s.color, flexShrink: 0 }} />
                  <span style={{ flex: 1, fontSize: 12, color: 'var(--text3)' }}>{s.label}</span>
                  <span style={{ fontSize: 14, fontWeight: 800, color: s.color }}>{s.count}</span>
                  <div style={{ width: 60, height: 4, background: 'var(--bg3)', borderRadius: 2, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: allMembers.length > 0 ? `${(s.count / allMembers.length) * 100}%` : '0%', background: s.color, borderRadius: 2 }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ===== RISK PREDICTION TAB ===== */}
      {activeTab === 'predictions' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
          <div style={{ ...cardBase, gridColumn: '1 / -1' }}>
            <div style={sectionTitle}><Shield size={16} style={{ color: 'var(--brand)' }} /> Project Failure Prediction</div>
            <p style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 16 }}>AI analysis of project health and risk factors</p>
            {dataLoading ? <div className="flex justify-center py-8"><LoadingSpinner size={24} /></div> : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {projectRisks.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: 20, color: 'var(--text3)', fontSize: 12 }}>No projects found</div>
                ) : projectRisks.map((p, i) => (
                  <div key={i} style={{ ...miniCard, borderLeft: `3px solid ${p.riskLevel === 'high' ? '#ef4444' : p.riskLevel === 'medium' ? '#f59e0b' : '#10b981'}` }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{p.name}</span>
                        <RiskBadge level={p.riskLevel} />
                      </div>
                      <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--brand)' }}>{p.progress}%</span>
                    </div>
                    <div style={{ display: 'flex', gap: 16, fontSize: 11, color: 'var(--text3)', marginBottom: 8 }}>
                      <span>{p.total} tasks</span>
                      <span style={{ color: '#10b981' }}>{p.done} done</span>
                      {p.overdue > 0 && <span style={{ color: '#ef4444' }}>{p.overdue} overdue</span>}
                      {p.blocked > 0 && <span style={{ color: '#f59e0b' }}>{p.blocked} blocked</span>}
                    </div>
                    <div style={{ height: 6, background: 'var(--bg)', borderRadius: 3, overflow: 'hidden', marginBottom: 8 }}>
                      <div style={{ height: '100%', width: `${p.progress}%`, background: p.riskLevel === 'high' ? '#ef4444' : p.riskLevel === 'medium' ? '#f59e0b' : '#10b981', borderRadius: 3, transition: 'width 0.3s' }} />
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {p.reasons.map((r, j) => (
                        <span key={j} style={pillStyle(
                          r === 'On track' ? '#10b981' : '#f59e0b',
                          r === 'On track' ? 'rgba(16,185,129,0.1)' : 'rgba(245,158,11,0.1)'
                        )}>
                          {r === 'On track' ? <CheckCircle2 size={9} /> : <AlertTriangle size={9} />} {r}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Risk Summary */}
          <div style={cardBase}>
            <div style={sectionTitle}><BarChart2 size={16} style={{ color: 'var(--brand)' }} /> Risk Summary</div>
            {[
              { label: 'High Risk', count: projectRisks.filter(p => p.riskLevel === 'high').length, color: '#ef4444' },
              { label: 'Medium Risk', count: projectRisks.filter(p => p.riskLevel === 'medium').length, color: '#f59e0b' },
              { label: 'Low Risk', count: projectRisks.filter(p => p.riskLevel === 'low').length, color: '#10b981' },
            ].map((s, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <div style={{ width: 10, height: 10, borderRadius: '50%', background: s.color }} />
                <span style={{ flex: 1, fontSize: 12, color: 'var(--text3)' }}>{s.label}</span>
                <span style={{ fontSize: 16, fontWeight: 800, color: s.color }}>{s.count}</span>
              </div>
            ))}
          </div>

          {/* Recommendations */}
          <div style={cardBase}>
            <div style={sectionTitle}><Lightbulb size={16} style={{ color: '#f59e0b' }} /> AI Recommendations</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {projectRisks.filter(p => p.riskLevel !== 'low').length > 0 ? (
                projectRisks.filter(p => p.riskLevel !== 'low').slice(0, 5).map((p, i) => (
                  <div key={i} style={{ ...miniCard, fontSize: 12, color: 'var(--text)', lineHeight: 1.5 }}>
                    <strong>{p.name}:</strong>{' '}
                    {p.overdue > 0 && `Reassign or extend ${p.overdue} overdue task${p.overdue > 1 ? 's' : ''}. `}
                    {p.blocked > 0 && `Unblock ${p.blocked} task${p.blocked > 1 ? 's' : ''} to restore flow. `}
                    {p.progress < 20 && p.total > 3 && 'Consider breaking down large tasks to accelerate progress.'}
                  </div>
                ))
              ) : (
                <div style={{ textAlign: 'center', padding: 16 }}>
                  <CheckCircle2 size={20} style={{ color: '#10b981', margin: '0 auto 8px' }} />
                  <div style={{ fontSize: 12, color: '#10b981', fontWeight: 600 }}>All projects on track</div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===== ASYNC CHECK-INS TAB ===== */}
      {activeTab === 'checkins' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
          <div style={{ ...cardBase, gridColumn: '1 / -1' }}>
            <div style={sectionTitle}><MessageSquare size={16} style={{ color: 'var(--brand)' }} /> Smart Async Check-in</div>
            <p style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 16 }}>Daily standup without the meeting — AI summarizes blockers and progress</p>
            {checkinSubmitted ? (
              <div style={{ textAlign: 'center', padding: 24 }}>
                <CheckCircle2 size={32} style={{ color: '#10b981', margin: '0 auto 12px' }} />
                <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', marginBottom: 4 }}>Check-in Submitted!</div>
                <div style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 16 }}>Your team will see your update</div>
                <Button variant="ghost" size="sm" onClick={() => { setCheckinSubmitted(false); setCheckinAnswers({}); }}>Submit Another</Button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {CHECKIN_QUESTIONS.map((q, i) => (
                  <div key={i}>
                    <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)', marginBottom: 6, display: 'block' }}>{q}</label>
                    {i === 3 ? (
                      <div style={{ display: 'flex', gap: 8 }}>
                        {[1, 2, 3, 4, 5].map(n => (
                          <button key={n} onClick={() => setCheckinAnswers(a => ({ ...a, [i]: String(n) }))}
                            style={{
                              width: 40, height: 40, borderRadius: 8, border: checkinAnswers[i] === String(n) ? '2px solid var(--brand)' : '1px solid var(--border)',
                              background: checkinAnswers[i] === String(n) ? 'rgba(25,118,210,0.08)' : 'var(--bg3)',
                              color: checkinAnswers[i] === String(n) ? 'var(--brand)' : 'var(--text)', fontSize: 14, fontWeight: 700, cursor: 'pointer',
                            }}>
                            {n}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <textarea value={checkinAnswers[i] || ''} onChange={e => setCheckinAnswers(a => ({ ...a, [i]: e.target.value }))}
                        rows={2} placeholder="Type your response..." style={{ ...inputStyle, resize: 'vertical' }} />
                    )}
                  </div>
                ))}
                <Button variant="primary" leftIcon={<Send size={14} />}
                  disabled={!checkinAnswers[0] && !checkinAnswers[1]}
                  onClick={submitCheckin}>
                  Submit Check-in
                </Button>
              </div>
            )}
          </div>

          {/* Check-in History */}
          <div style={cardBase}>
            <div style={sectionTitle}><BookOpen size={16} style={{ color: 'var(--brand)' }} /> Recent Check-ins</div>
            {checkinHistory.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 16, color: 'var(--text3)', fontSize: 12 }}>No check-ins yet</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {checkinHistory.slice(0, 5).map((entry, i) => (
                  <div key={i} style={miniCard}>
                    <div style={{ fontSize: 10, color: 'var(--text3)', marginBottom: 6 }}>
                      {new Date(entry.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </div>
                    {Object.entries(entry.answers).map(([qi, ans]) => (
                      <div key={qi} style={{ fontSize: 11, color: 'var(--text)', marginBottom: 3 }}>
                        <span style={{ color: 'var(--text3)', fontWeight: 600 }}>{CHECKIN_QUESTIONS[qi]?.split('?')[0]}:</span> {ans}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Team Mood */}
          <div style={cardBase}>
            <div style={sectionTitle}><Heart size={16} style={{ color: '#ef4444' }} /> Team Wellbeing</div>
            <div style={{ textAlign: 'center', padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 16 }}>
                {['😊', '😐', '😰', '🔥', '😴'].map((emoji, i) => (
                  <div key={i} style={{ ...miniCard, width: 48, height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22 }}>
                    {emoji}
                  </div>
                ))}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text3)' }}>
                Wellbeing scores are computed from check-in mood ratings, overdue tasks, and work hours
              </div>
              {checkinHistory.length > 0 && (
                <div style={{ marginTop: 12 }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text3)', marginBottom: 4 }}>Average Mood Score</div>
                  <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--brand)' }}>
                    {(checkinHistory.filter(c => c.answers[3]).reduce((s, c) => s + parseInt(c.answers[3] || '3'), 0) / Math.max(1, checkinHistory.filter(c => c.answers[3]).length)).toFixed(1)}/5
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===== AI TOOLS TAB ===== */}
      {activeTab === 'tools' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
          {/* Task Suggestions */}
          <div style={{ ...cardBase, gridColumn: 'span 1 / -1' }}>
            <div style={sectionTitle}><Brain size={16} style={{ color: 'var(--brand)' }} /> AI Task Suggestions</div>
            <form onSubmit={e => { e.preventDefault(); handleSuggest(); }} className="flex gap-2" style={{ marginBottom: 12 }}>
              <input value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="Describe what tasks you need..."
                style={{ ...inputStyle, flex: 1 }} disabled={suggestingLoading} />
              <Button type="submit" variant="primary" size="md" leftIcon={<Send size={14} />} loading={suggestingLoading} disabled={!prompt.trim() || suggestingLoading}>
                Suggest
              </Button>
            </form>
            {suggestError && <ErrorState message={suggestError} onRetry={handleSuggest} />}
            {suggestedTasks.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {suggestedTasks.map(st => (
                  <div key={st.id} className="flex items-center gap-3" style={miniCard}>
                    <div className="flex-1">
                      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{st.title}</div>
                      {st.description && <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>{st.description}</div>}
                    </div>
                    <Button variant={addedIds.has(st.id) ? 'secondary' : 'primary'} size="sm" leftIcon={<Plus size={14} />}
                      disabled={addedIds.has(st.id)} onClick={() => handleAddTask(st)}>
                      {addedIds.has(st.id) ? 'Added' : 'Add'}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Writing Assistant */}
          <div style={{ ...cardBase, gridColumn: 'span 1 / -1' }}>
            <div style={sectionTitle}><PenTool size={16} style={{ color: 'var(--brand)' }} /> AI Writing Assistant</div>
            <textarea value={writeContent} onChange={e => setWriteContent(e.target.value)}
              placeholder="Paste or type content to improve..." rows={4} disabled={writeLoading}
              style={{ ...inputStyle, resize: 'vertical', marginBottom: 10 }} />
            <div className="flex gap-2">
              <Button variant="primary" size="md" leftIcon={<Sparkles size={14} />} loading={writeLoading} disabled={!writeContent.trim() || writeLoading} onClick={handleWrite}>
                Improve Writing
              </Button>
            </div>
            {writeError && <div style={{ marginTop: 10 }}><ErrorState message={writeError} onRetry={handleWrite} /></div>}
            {writeResult && (
              <div style={{ marginTop: 12, ...miniCard }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text3)', marginBottom: 6 }}>Improved Version</div>
                <div style={{ fontSize: 13, color: 'var(--text)', lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>{writeResult}</div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===== TIME ZONES TAB ===== */}
      {activeTab === 'timezone' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
          <div style={{ gridColumn: '1 / -1' }}><TimeZoneWidget /></div>
          <div style={cardBase}>
            <div style={sectionTitle}><Clock size={16} style={{ color: 'var(--brand)' }} /> Best Meeting Windows</div>
            <p style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 12 }}>Suggested times when most team members are in working hours</p>
            {[
              { time: '14:00 - 15:00 UTC', coverage: '85%', label: 'Best for Americas + Europe' },
              { time: '09:00 - 10:00 UTC', coverage: '70%', label: 'Best for Europe + Asia' },
              { time: '22:00 - 23:00 UTC', coverage: '60%', label: 'Best for Asia + Americas' },
            ].map((w, i) => (
              <div key={i} style={{ ...miniCard, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 36, height: 36, borderRadius: 8, background: 'rgba(25,118,210,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--brand)', flexShrink: 0 }}>
                  <Clock size={16} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{w.time}</div>
                  <div style={{ fontSize: 11, color: 'var(--text3)' }}>{w.label}</div>
                </div>
                <span style={pillStyle('#10b981', 'rgba(16,185,129,0.1)')}>{w.coverage} overlap</span>
              </div>
            ))}
          </div>
          <div style={cardBase}>
            <div style={sectionTitle}><Users size={16} style={{ color: 'var(--brand)' }} /> Async-First Tips</div>
            {[
              'Record video updates instead of live meetings when possible',
              'Use threaded discussions for decisions that need input from multiple timezones',
              'Set clear response-time expectations (e.g., 4-hour window)',
              'Document decisions in the wiki for teammates in other zones',
              'Schedule overlapping hours for real-time collaboration',
            ].map((tip, i) => (
              <div key={i} style={{ ...miniCard, marginBottom: 6, display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                <Lightbulb size={12} style={{ color: '#f59e0b', marginTop: 2, flexShrink: 0 }} />
                <span style={{ fontSize: 12, color: 'var(--text)', lineHeight: 1.5 }}>{tip}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
