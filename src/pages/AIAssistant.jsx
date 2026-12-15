import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import * as tokens from '../styles/tokens';
import { useStore } from '../store';
import { ai, task, proj, ws, unwrapData } from '../services/api';
import errorText from '../utils/errorText';
import { NAV_SECTIONS } from '../components/layout/navConfig';
import toast from 'react-hot-toast';
import { getT } from '../i18n';
import {
  Sparkles, Send, Brain, BarChart2, PenTool, Plus, RefreshCw, Shield, AlertTriangle,
  Users, Target, Zap, Heart, Clock, TrendingUp, TrendingDown, Scale, Activity,
  CheckCircle2, XCircle, Lightbulb, Flame, Globe, BookOpen, MessageSquare, Bot, User, Trash2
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

const WRITE_ACTIONS = [
  { id: 'improve', label: 'Improve', result: 'Improved version' },
  { id: 'shorten', label: 'Make shorter', result: 'Shorter version' },
  { id: 'expand', label: 'Add detail', result: 'More detailed version' },
  { id: 'bullets', label: 'Bullet points', result: 'As bullet points' },
];

const CHECKIN_QUESTIONS = [
  "What did you accomplish yesterday?",
  "What are you working on today?",
  "Any blockers or challenges?",
  "How are you feeling about your workload? (1-5)",
];

export default function AIAssistant() {
  const { activeWorkspace, user, lang = 'en' } = useStore();
  const t = getT(lang || 'en');
  const aiLocation = typeof window !== 'undefined' ? window.history.state?.usr : null;
  const location = useLocation();
  const navigate = useNavigate();
  // The dashboard's "Ask AI" chips link here as /ai?ask=<question>.
  const askParam = new URLSearchParams(location.search).get('ask');
  // Chat history is kept per person and per workspace, so someone else
  // signing in on the same browser never sees it.
  const chatKey = `rtm-ai-chat:${user?.id || 'anon'}:${activeWorkspace?.id || 'none'}`;

  const [activeTab, setActiveTab] = useState('chatbot');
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

  const [suggestProject, setSuggestProject] = useState('');
  const [writeContent, setWriteContent] = useState('');
  const [writeAction, setWriteAction] = useState('improve');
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
      const res = await ai.insights(activeWorkspace?.id);
      const data = unwrapData(res);
      setInsights(data && typeof data === 'object' ? data : null);
    } catch { setInsightsError('Failed to load insights'); }
    finally { setInsightsLoading(false); }
  }, [activeWorkspace?.id]);

  const loadSummary = useCallback(async () => {
    setSummaryLoading(true); setSummaryError('');
    try {
      const res = await ai.summary(activeWorkspace?.id);
      const data = unwrapData(res);
      setSummary(data && typeof data === 'object' ? data : null);
    } catch { setSummaryError('Failed to load summary'); }
    finally { setSummaryLoading(false); }
  }, [activeWorkspace?.id]);

  const loadWorkspaceData = useCallback(async () => {
    if (!activeWorkspace) { setDataLoading(false); return; }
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

  // Tasks must belong to a project, so suggestions are made for (and added
  // to) the project picked here. Default to the first one.
  const targetProjectId = suggestProject || allProjects[0]?.id || '';

  const handleSuggest = async () => {
    if (!prompt.trim() || suggestingLoading) return;
    setSuggestingLoading(true); setSuggestedTasks([]); setAddedIds(new Set()); setSuggestError('');
    try {
      const res = await ai.suggestTasks(prompt, targetProjectId);
      const data = unwrapData(res);
      let items = [];
      if (data?.tasks && Array.isArray(data.tasks)) items = data.tasks;
      else if (data?.suggestions && Array.isArray(data.suggestions)) items = data.suggestions;
      else if (Array.isArray(data)) items = data;
      else if (data && typeof data === 'object') items = [data];
      setSuggestedTasks(items.map((s, i) => ({
        id: i,
        title: s.title || s.name || s.text || String(s),
        description: s.description || s.details || '',
        priority: s.priority || 'medium',
        hours: s.estimated_hours,
      })));
      if (items.length === 0) setSuggestError('No suggestions returned. Try a different prompt.');
    } catch { setSuggestError('Failed to get suggestions.'); }
    finally { setSuggestingLoading(false); }
  };

  const handleAddTask = async (suggestedTask) => {
    if (!activeWorkspace || !targetProjectId) return;
    try {
      await task.create(activeWorkspace.id, targetProjectId, {
        title: suggestedTask.title,
        description: suggestedTask.description,
        priority: suggestedTask.priority,
        ...(suggestedTask.hours ? { estimated_minutes: Math.round(suggestedTask.hours * 60) } : {}),
      });
      setAddedIds(prev => new Set([...prev, suggestedTask.id]));
      const projectName = allProjects.find(p => String(p.id) === String(targetProjectId))?.name;
      toast.success(projectName ? `Added to ${projectName}` : 'Task added');
    } catch { toast.error('Failed to add task'); }
  };

  const handleWrite = async (action = writeAction) => {
    if (!writeContent.trim() || writeLoading) return;
    setWriteAction(action);
    setWriteLoading(true); setWriteResult(''); setWriteError('');
    try {
      const res = await ai.write({ text: writeContent, action });
      const data = unwrapData(res);
      let result = typeof data === 'string' ? data : data?.result || data?.content || data?.text || data?.improved || '';
      if (result) setWriteResult(result);
      else setWriteError('No new version returned.');
    } catch (err) { setWriteError(errorText(err, 'Could not reach the writing assistant. Try again.')); }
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

  function generateLocalResponse(query, ctx) {
    const q = query.toLowerCase();
    if (q.includes('hello') || q.includes('hi') || q.includes('hey')) return `Hello! I'm your RemoTeam AI assistant. I can help you with project management, task tracking, team insights, and more. What would you like help with?`;
    if (q.includes('task') && (q.includes('how many') || q.includes('count') || q.includes('total'))) return `Your workspace "${ctx.workspace}" currently has ${ctx.tasks} tasks across ${ctx.projects} projects. ${ctx.overdueTasks > 0 ? `${ctx.overdueTasks} tasks are overdue and need attention.` : 'All tasks are on track!'}`;
    if (q.includes('team') && (q.includes('health') || q.includes('status') || q.includes('how'))) return `Your team health score is ${ctx.teamHealth}%. ${ctx.teamHealth >= 70 ? 'The team is performing well.' : ctx.teamHealth >= 40 ? 'There are some areas for improvement.' : 'The team needs attention - check the workload balancer.'} You have ${ctx.members} team members.`;
    if (q.includes('overdue')) return ctx.overdueTasks > 0 ? `You have ${ctx.overdueTasks} overdue tasks. I recommend reviewing them in the Tasks page and either extending deadlines or redistributing them. Check the Workload Balancer tab for redistribution suggestions.` : 'Great news! You have no overdue tasks. Keep up the excellent work!';
    if (q.includes('project')) return `You have ${ctx.projects} active projects in "${ctx.workspace}". Visit the Projects page to see detailed progress, or check the Risk Prediction tab for AI-powered risk analysis.`;
    if (q.includes('member') || q.includes('people')) return `Your workspace has ${ctx.members} team members. Use the Team page to manage roles and permissions, or check the Workload Balancer to see how work is distributed.`;
    if (q.includes('help') || q.includes('what can you do')) return `I can help you with:\n• Team health analysis and insights\n• Task and project summaries\n• Workload balancing suggestions\n• Risk predictions for projects\n• Writing improvement\n• Daily check-in management\n• Time zone coordination\n\nJust ask me anything about your workspace!`;
    if (q.includes('sprint') || q.includes('agile')) return `Open Work Plans in the sidebar to plan what the team will finish in the next 1 to 4 weeks, assign each item to someone, and move it along to Done. The AI Tools tab can break a goal into tasks for you.`;
    if (q.includes('chat') || q.includes('message')) return `The Chat feature supports channels, direct messages, threads, reactions with 5000+ emojis, file sharing, message search, pins, and bookmarks. You can also set channel rules and guidelines.`;
    if (q.includes('video') || q.includes('call')) return `Video calls support WebRTC-based audio/video, screen sharing, in-call chat, hand raising, and participant management. Start a call from the Chat page or the Video Call page.`;
    if (q.includes('workspace') || q.includes('create')) return `You can create workspaces from 39 different templates including Software Development, Marketing, HR, Finance, and more. Click the + button in the sidebar to create a new workspace.`;
    return `Thanks for your question about "${query}". Based on your workspace "${ctx.workspace}" with ${ctx.tasks} tasks and ${ctx.members} members (health: ${ctx.teamHealth}%), I'd suggest checking the relevant section in the platform. You can explore Team Intelligence, Workload Balancer, or Risk Prediction tabs for detailed insights. How else can I help?`;
  }

  const loadChat = (key) => {
    try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; }
  };
  const [chatMessages, setChatMessages] = useState(() => loadChat(chatKey));
  // Switching workspace (or account) swaps in that workspace's own history.
  useEffect(() => { setChatMessages(loadChat(chatKey)); }, [chatKey]);
  // The old single shared history could hold another account's questions.
  useEffect(() => { try { localStorage.removeItem('rtm-ai-chat'); } catch {} }, []);
  const saveChat = (msgs) => { try { localStorage.setItem(chatKey, JSON.stringify(msgs.slice(-50))); } catch {} };
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef(null);
  const [aiQuestionHandled, setAiQuestionHandled] = useState(false);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  useEffect(() => {
    if (aiLocation?.question && !aiQuestionHandled) {
      setAiQuestionHandled(true);
      setActiveTab('chatbot');
      setChatInput(aiLocation.question);
    }
  }, [aiLocation]);

  // The assistant's briefing: the workspace's real tasks, projects and people,
  // so it can answer "what should I work on next?" with actual task names
  // instead of generic advice. Plus the last few turns, so follow-up
  // questions ("and after that?") make sense.
  const buildSystemPrompt = (history) => {
    // Friendly dates ("Wed, Dec 16") so replies read naturally.
    const day = (d) => (d ? new Date(d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : null);
    const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    const due = (tk) => (tk.due_date ? new Date(tk.due_date).getTime() : Number.MAX_SAFE_INTEGER);
    const projectName = Object.fromEntries(allProjects.map(p => [String(p.id), p.name]));
    const personName = {};
    allMembers.forEach(m => {
      const u = m.user || {};
      personName[String(u.id)] = [u.first_name, u.last_name].filter(Boolean).join(' ') || (u.email || '').split('@')[0] || 'Someone';
    });
    const me = user ? ([user.first_name, user.last_name].filter(Boolean).join(' ') || 'the user') : 'the user';
    const who = (tk) => !tk.assignee ? 'unassigned'
      : String(tk.assignee) === String(user?.id) ? `${me} (the person asking)`
      : personName[String(tk.assignee)] || 'a teammate';
    const line = (tk) => {
      const late = tk.status !== 'done' && tk.due_date && new Date(tk.due_date) < new Date();
      return `- "${tk.title}" | ${(tk.status || 'todo').replace('_', ' ')} | ${tk.priority || 'medium'} priority | `
        + `${tk.due_date ? `due ${day(tk.due_date)}${late ? ' (OVERDUE)' : ''}` : 'no due date'} | `
        + `${who(tk)} | project: ${projectName[String(tk.project)] || 'unknown'}`;
    };
    const open = allTasks.filter(tk => tk.status !== 'done').sort((a, b) => due(a) - due(b)).slice(0, 40);
    const done = allTasks.filter(tk => tk.status === 'done')
      .sort((a, b) => new Date(b.updated_at || 0) - new Date(a.updated_at || 0)).slice(0, 10);
    const people = allMembers.map(m => {
      const u = m.user || {};
      return `- ${personName[String(u.id)]} (${m.role || 'member'}${m.is_online ? ', online now' : ''})`;
    });
    const projects = allProjects.map(p => {
      const tks = allTasks.filter(tk => String(tk.project) === String(p.id));
      return `- ${p.name}: ${tks.filter(tk => tk.status === 'done').length} of ${tks.length} tasks done`;
    });
    const features = NAV_SECTIONS.map(s => `${s.title}: ${s.links.map(l => `${l.label} (${l.desc})`).join('; ')}`);
    const convo = history.map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${String(m.content).slice(0, 600)}`);

    return [
      `You are the AI assistant inside RemoTeam, an app where remote teams plan work, chat and meet.`,
      `Today is ${today}. You are talking to ${me} in the workspace "${activeWorkspace?.name || 'none'}".`,
      `Answer from the workspace data below. If the data does not answer the question, say so plainly.`,
      `Never invent tasks, people, dates or numbers. Keep answers short and practical: a few sentences or a short list.`,
      `Use plain text only, no markdown: no ** or #. For lists, start each line with "• ".`,
      `Write dates the way they appear below (e.g. "Wed, Dec 16"), never as 2026-12-16.`,
      `When pointing people somewhere in the app, name the sidebar link, e.g. "open Tasks in the sidebar".`,
      `The sidebar links, grouped by section:`,
      features.join('\n'),
      ``,
      `PROJECTS (${allProjects.length}):`, projects.join('\n') || '- none yet',
      ``,
      `PEOPLE (${allMembers.length}):`, people.join('\n') || '- none',
      ``,
      `OPEN TASKS (${allTasks.filter(tk => tk.status !== 'done').length}, soonest due first${open.length < allTasks.filter(tk => tk.status !== 'done').length ? ', first 40 shown' : ''}):`,
      open.map(line).join('\n') || '- none',
      ``,
      `RECENTLY FINISHED:`, done.map(line).join('\n') || '- none',
      ...(convo.length ? [``, `CONVERSATION SO FAR:`, convo.join('\n')] : []),
    ].join('\n');
  };

  // Gemini sometimes slips into markdown anyway; the chat shows plain text.
  const tidyReply = (s) => s
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[*-]\s+/gm, '• ');

  const sendChatMessage = async (preset) => {
    const text = (typeof preset === 'string' ? preset : chatInput).trim();
    if (!text || chatLoading) return;
    const history = chatMessages.filter(m => !m.offline).slice(-6);
    const userMsg = { id: Date.now(), role: 'user', content: text, time: new Date().toISOString() };
    const updated = [...chatMessages, userMsg];
    setChatMessages(updated);
    if (typeof preset !== 'string') setChatInput('');
    setChatLoading(true);

    try {
      const context = {
        workspace: activeWorkspace?.name,
        tasks: allTasks.length,
        projects: allProjects.length,
        members: allMembers.length,
        teamHealth: teamHealth.healthScore,
        overdueTasks: teamHealth.overdueTasks,
      };

      const res = await ai.chat({ message: text, context: buildSystemPrompt(history) });
      const data = unwrapData(res);
      let reply = '';
      if (typeof data === 'string') reply = data;
      else if (data?.message) reply = data.message;
      else if (data?.response) reply = data.response;
      else if (data?.content) reply = data.content;
      else if (data?.text) reply = data.text;
      else if (data?.tasks?.length) reply = `Here are some suggestions:\n${data.tasks.map((t, i) => `${i + 1}. ${t.title || t.name || t}`).join('\n')}`;
      else if (Array.isArray(data) && data.length) reply = data.map((t, i) => `${i + 1}. ${t.title || t.name || JSON.stringify(t)}`).join('\n');

      const aiMsg = reply
        ? { id: Date.now() + 1, role: 'assistant', content: tidyReply(reply), time: new Date().toISOString() }
        : {
            id: Date.now() + 1, role: 'assistant', offline: true, time: new Date().toISOString(),
            content: `The AI service sent back something I couldn't read, so here's a quick answer based on your workspace data instead:\n\n${generateLocalResponse(text, context)}`,
          };
      const withReply = [...updated, aiMsg];
      setChatMessages(withReply);
      saveChat(withReply);
    } catch {
      const context = {
        workspace: activeWorkspace?.name,
        tasks: allTasks.length,
        projects: allProjects.length,
        members: allMembers.length,
        teamHealth: teamHealth.healthScore,
        overdueTasks: teamHealth.overdueTasks,
      };
      const fallbackMsg = {
        id: Date.now() + 1, role: 'assistant', offline: true, time: new Date().toISOString(),
        content: `I couldn't reach the AI service just now (it may be temporarily busy) — here's a quick answer based on your workspace data instead:\n\n${generateLocalResponse(text, context)}`,
      };
      const withFallback = [...updated, fallbackMsg];
      setChatMessages(withFallback);
      saveChat(withFallback);
    } finally {
      setChatLoading(false);
    }
  };

  // Questions from the dashboard's "Ask AI" chips: once the workspace data
  // has loaded (so the answer can use it), ask straight away and tidy the URL.
  const askedRef = useRef(null);
  useEffect(() => {
    if (!askParam || dataLoading || askedRef.current === askParam) return;
    askedRef.current = askParam;
    setActiveTab('chatbot');
    navigate('/ai', { replace: true });
    sendChatMessage(askParam);
  }, [askParam, dataLoading]); // eslint-disable-line react-hooks/exhaustive-deps

  const clearChat = () => {
    setChatMessages([]);
    try { localStorage.removeItem(chatKey); } catch {}
  };

  const TABS = [
    { id: 'chatbot', label: 'AI Chatbot', icon: Bot },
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

      {/* ===== AI CHATBOT TAB ===== */}
      {activeTab === 'chatbot' && (
        <div style={{ ...cardBase, display: 'flex', flexDirection: 'column', height: 'calc(100vh - 220px)', minHeight: 400 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 32, height: 32, borderRadius: 10, background: 'linear-gradient(135deg, #1976D2, #42A5F5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Bot size={16} color="#fff" />
              </div>
              <div>
                <h3 style={{ fontSize: 14, fontWeight: 800, color: 'var(--text)', margin: 0 }}>AI Assistant</h3>
                <p style={{ fontSize: 10, color: '#10b981', margin: 0, display: 'flex', alignItems: 'center', gap: 4 }}>
                  <span style={{ width: 5, height: 5, borderRadius: '50%', background: '#10b981', display: 'inline-block' }} /> Online
                </p>
              </div>
            </div>
            {chatMessages.length > 0 && (
              <button onClick={clearChat} title="Clear conversation" style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: 4, display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, fontWeight: 600 }}>
                <Trash2 size={12} /> Clear
              </button>
            )}
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: '8px 0', display: 'flex', flexDirection: 'column', gap: 12 }}>
            {chatMessages.length === 0 && (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
                <Bot size={40} style={{ color: 'var(--brand)', opacity: 0.3, marginBottom: 12 }} />
                <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 4px' }}>Hi! I'm your AI Assistant</p>
                <p style={{ fontSize: 12, color: 'var(--text3)', margin: '0 0 16px', textAlign: 'center', maxWidth: 320 }}>Ask me about your projects, tasks, team health, or anything about your workspace.</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
                  {['How is my team doing?', 'Show overdue tasks', 'Help me plan a sprint', 'What can you do?'].map(suggestion => (
                    <button key={suggestion} onClick={() => { setChatInput(suggestion); }}
                      style={{ padding: '6px 12px', borderRadius: 20, border: '1px solid var(--border)', background: 'var(--bg3)', color: 'var(--text2)', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', transition: '0.15s' }}
                      onMouseEnter={e => { e.currentTarget.style.borderColor = '#1976D2'; e.currentTarget.style.color = '#1976D2'; }}
                      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text2)'; }}>
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {chatMessages.map(msg => (
              <div key={msg.id} style={{ display: 'flex', gap: 10, flexDirection: msg.role === 'user' ? 'row-reverse' : 'row', alignItems: 'flex-start' }}>
                <div style={{ width: 28, height: 28, borderRadius: 8, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: msg.role === 'user' ? 'var(--brand)' : msg.offline ? 'var(--bg3)' : 'linear-gradient(135deg, #1976D2, #42A5F5)', border: msg.offline ? '1px solid var(--border)' : 'none' }}>
                  {msg.role === 'user' ? <User size={13} color="#fff" /> : msg.offline ? <AlertTriangle size={13} color="var(--text3)" /> : <Bot size={13} color="#fff" />}
                </div>
                <div style={{ maxWidth: '75%', padding: '10px 14px', borderRadius: 14, background: msg.role === 'user' ? 'var(--brand)' : 'var(--bg3)', color: msg.role === 'user' ? '#fff' : 'var(--text)', borderTopRightRadius: msg.role === 'user' ? 4 : 14, borderTopLeftRadius: msg.role === 'user' ? 14 : 4, border: msg.offline ? '1px dashed var(--border)' : 'none', fontSize: 13, lineHeight: 1.6, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                  {msg.offline && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10, fontWeight: 600, color: 'var(--text3)', marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.3 }}>
                      <AlertTriangle size={11} /> AI unavailable &mdash; quick answer
                    </div>
                  )}
                  {msg.content}
                  <div style={{ fontSize: 9, color: msg.role === 'user' ? 'rgba(255,255,255,0.6)' : 'var(--text3)', marginTop: 4, textAlign: msg.role === 'user' ? 'right' : 'left' }}>
                    {new Date(msg.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
              </div>
            ))}

            {chatLoading && (
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <div style={{ width: 28, height: 28, borderRadius: 8, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg, #1976D2, #42A5F5)' }}>
                  <Bot size={13} color="#fff" />
                </div>
                <div style={{ padding: '12px 16px', borderRadius: 14, background: 'var(--bg3)', borderTopLeftRadius: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--brand)', animation: 'typingDot 1.2s infinite', animationDelay: '0s' }} />
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--brand)', animation: 'typingDot 1.2s infinite', animationDelay: '0.2s' }} />
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--brand)', animation: 'typingDot 1.2s infinite', animationDelay: '0.4s' }} />
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <form onSubmit={e => { e.preventDefault(); sendChatMessage(); }} style={{ display: 'flex', gap: 8, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
            <input value={chatInput} onChange={e => setChatInput(e.target.value)}
              placeholder="Ask RemoTeam AI..."
              disabled={chatLoading}
              style={{ ...inputStyle, flex: 1, borderRadius: 12 }}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChatMessage(); } }} />
            <button type="submit" disabled={!chatInput.trim() || chatLoading}
              style={{ padding: '10px 16px', borderRadius: 12, border: 'none', background: chatInput.trim() ? '#1976D2' : 'var(--bg3)', color: chatInput.trim() ? '#fff' : 'var(--text3)', fontWeight: 700, fontSize: 13, cursor: chatInput.trim() ? 'pointer' : 'default', display: 'flex', alignItems: 'center', gap: 6, fontFamily: 'inherit', transition: '0.15s' }}>
              <Send size={14} />
            </button>
          </form>
          <style>{`@keyframes typingDot { 0%, 60%, 100% { opacity: 0.3; transform: translateY(0); } 30% { opacity: 1; transform: translateY(-3px); } }`}</style>
        </div>
      )}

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
            <div style={sectionTitle}><Brain size={16} style={{ color: 'var(--brand)' }} /> Break work into tasks</div>
            <p style={{ fontSize: 12, color: 'var(--text3)', margin: '0 0 10px' }}>
              Describe a goal and the AI drafts the tasks for it. Add the ones you like straight to a project.
            </p>
            {!dataLoading && allProjects.length === 0 ? (
              <div style={{ ...miniCard, fontSize: 12, color: 'var(--text2)' }}>
                Tasks live inside a project. <Link to="/projects" style={{ color: 'var(--brand)', fontWeight: 600 }}>Create a project</Link> first, then come back here.
              </div>
            ) : (
            <form onSubmit={e => { e.preventDefault(); handleSuggest(); }} className="flex gap-2 flex-wrap" style={{ marginBottom: 12 }}>
              <input value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="e.g. Launch the new pricing page"
                style={{ ...inputStyle, flex: '1 1 240px' }} disabled={suggestingLoading} />
              <select value={targetProjectId} onChange={e => setSuggestProject(e.target.value)} aria-label="Project"
                style={{ ...inputStyle, flex: '0 1 200px', width: 'auto' }} disabled={suggestingLoading}>
                {allProjects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <Button type="submit" variant="primary" size="md" leftIcon={<Send size={14} />} loading={suggestingLoading} disabled={!prompt.trim() || suggestingLoading}>
                Suggest
              </Button>
            </form>
            )}
            {suggestError && <ErrorState message={suggestError} onRetry={() => handleSuggest()} />}
            {suggestedTasks.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {suggestedTasks.map(st => (
                  <div key={st.id} className="flex items-center gap-3" style={miniCard}>
                    <div className="flex-1" style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{st.title}</div>
                      {st.description && <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>{st.description}</div>}
                      <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 4 }}>
                        {st.priority.charAt(0).toUpperCase() + st.priority.slice(1)} priority
                        {st.hours ? ` · about ${st.hours} ${st.hours === 1 ? 'hour' : 'hours'}` : ''}
                      </div>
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
            <div style={sectionTitle}><PenTool size={16} style={{ color: 'var(--brand)' }} /> Writing help</div>
            <p style={{ fontSize: 12, color: 'var(--text3)', margin: '0 0 10px' }}>
              Paste an update, message or description, then pick what the AI should do with it.
            </p>
            <textarea value={writeContent} onChange={e => setWriteContent(e.target.value)}
              placeholder="Paste or type your text..." rows={4} disabled={writeLoading}
              style={{ ...inputStyle, resize: 'vertical', marginBottom: 10 }} />
            <div className="flex gap-2 flex-wrap">
              {WRITE_ACTIONS.map(a => (
                <Button key={a.id} variant={a.id === 'improve' ? 'primary' : 'secondary'} size="md"
                  leftIcon={a.id === 'improve' ? <Sparkles size={14} /> : null}
                  loading={writeLoading && writeAction === a.id} disabled={!writeContent.trim() || writeLoading}
                  onClick={() => handleWrite(a.id)}>
                  {a.label}
                </Button>
              ))}
            </div>
            {writeError && <div style={{ marginTop: 10 }}><ErrorState message={writeError} onRetry={() => handleWrite()} /></div>}
            {writeResult && (
              <div style={{ marginTop: 12, ...miniCard }}>
                <div className="flex items-center justify-between" style={{ marginBottom: 6 }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text3)' }}>
                    {WRITE_ACTIONS.find(a => a.id === writeAction)?.result || 'New version'}
                  </div>
                  <button type="button" onClick={() => { navigator.clipboard?.writeText(writeResult).then(() => toast.success('Copied')).catch(() => {}); }}
                    style={{ background: 'none', border: 'none', color: 'var(--brand)', fontSize: 11, fontWeight: 600, cursor: 'pointer' }}>
                    Copy
                  </button>
                </div>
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
