import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../store';
import Dashboard from './Dashboard';
import {
  Zap, Shield, Globe, MessageSquare, Video, BarChart2, Target,
  Check, Star, ArrowRight, Users, Layers, Sparkles,
  ChevronDown, Monitor, Cpu, Calendar, FileText, Briefcase,
  Heart, Headphones, Workflow, UserCheck,
  Clock, BookOpen, Rocket, TrendingUp,
  Play, ExternalLink,
  Bot, Mic, LayoutDashboard, ClipboardList, Link2, Repeat,
  Server, Plug, Code, PenTool, Kanban, Database
} from 'lucide-react';

/* ═══════════════════════ DATA ═══════════════════════ */

const SHOWCASE_SECTIONS = [
  {
    eyebrow: 'Project Management',
    title: 'SHIP FASTER WITH AI-POWERED BOARDS',
    desc: 'Kanban boards, sprint planning, and OKR tracking — all powered by AI that surfaces blockers before they slow you down. Assign tasks, track progress, and hit every deadline.',
    color: '#1976D2',
    bg: 'linear-gradient(135deg, #0c4a6e 0%, #1976D2 50%, #2196F3 100%)',
    textColor: '#fff',
    features: ['Drag & drop Kanban', 'Sprint velocity tracking', 'AI priority suggestions', 'Gantt charts & timelines'],
    mockup: 'projects',
  },
  {
    eyebrow: 'Real-time Communication',
    title: 'CHAT, CALL & COLLABORATE LIKE YOU\'RE IN THE SAME ROOM',
    desc: 'Enterprise-grade messaging with threaded conversations, file sharing, and instant video calls. Screen share with one click. No more switching between apps.',
    color: '#1565C0',
    bg: 'linear-gradient(135deg, #0D47A1 0%, #1565C0 50%, #1976D2 100%)',
    textColor: '#fff',
    features: ['Threaded channels', 'HD video & screen share', 'Typing indicators', 'Saved messages & bookmarks'],
    mockup: 'chat',
  },
  {
    eyebrow: 'People Operations',
    title: 'EVERYTHING HR NEEDS, ALL IN ONE PLACE',
    desc: 'From hiring to payroll, benefits to performance reviews — manage your entire employee lifecycle. Interview pipeline, 360° feedback, leave tracking, and org charts built in.',
    color: '#2196F3',
    bg: 'linear-gradient(135deg, #0c4a6e 0%, #1976D2 50%, #42A5F5 100%)',
    textColor: '#fff',
    features: ['Interview pipeline', 'Payroll & benefits', '360° feedback', 'Leave & attendance'],
    mockup: 'hr',
  },
  {
    eyebrow: 'Business Intelligence',
    title: 'INSIGHTS THAT DRIVE DECISIONS, NOT JUST DASHBOARDS',
    desc: 'Capacity planning, SLA monitoring, vendor management, and competitive analysis. Real-time analytics with AI-generated insights so you always know what\'s happening.',
    color: '#1976D2',
    bg: 'linear-gradient(135deg, #0f172a 0%, #0D47A1 50%, #1565C0 100%)',
    textColor: '#fff',
    features: ['Capacity planner', 'SLA compliance', 'Vendor risk tracking', 'Client health scores'],
    mockup: 'analytics',
  },
];

const ALL_FEATURES = [
  'Dashboard', 'Projects', 'Tasks', 'Chat', 'Video Calls', 'Calendar', 'Wiki', 'Analytics',
  'AI Assistant', 'Whiteboard', 'Time Tracker', 'OKRs', 'Polls', 'Surveys', 'Roadmap',
  'Sprint Planning', 'HR Management', 'Payroll', 'Benefits', 'Leave Tracker', 'Org Chart',
  'Team Directory', 'Invoices', 'Expenses', 'Contracts', 'Proposals', 'Client Portal',
  'Vendor Management', 'Service Desk', 'Incident Tracker', 'SLA Monitor', 'Status Page',
  'Knowledge Base', 'Code Snippets', 'SOPs', 'Runbooks', 'Decision Log', 'Risk Register',
  'Form Builder', 'Workflow Builder', 'Room Booking', 'API Playground', 'Data Export',
  'Interview Pipeline', '360° Feedback', 'Competitive Analysis', 'Mood Board', 'Brand Kit',
  'Capacity Planner', 'Travel Planner', 'Document Templates', 'Knowledge Graph',
  'Asset Inventory', 'Learning Paths', 'Team Health', 'Daily Planner', 'Meeting Notes',
  'Bookmarks', 'Goals & Habits', 'Changelog', 'Integrations',
];

const STATS = [
  { label: 'Built-in Tools', end: 120, suffix: '+' },
  { label: 'Teams Worldwide', end: 500, suffix: '+' },
  { label: 'Tasks Completed', end: 50, suffix: 'K+' },
  { label: 'Uptime SLA', end: 99.9, suffix: '%' },
];

const PLATFORM_CAPABILITIES = [
  {
    heading: 'AI agents',
    items: [
      { icon: Bot, label: 'AI Assistant', to: '/ai' },
      { icon: Cpu, label: 'Agent Builder', to: '/automations' },
      { icon: Mic, label: 'Notetaker', to: '/meetings' },
      { icon: Workflow, label: 'AI Workflows', to: '/workflow-builder' },
    ],
  },
  {
    heading: 'Flexible workspace',
    items: [
      { icon: Kanban, label: 'Task Boards', to: '/projects' },
      { icon: LayoutDashboard, label: 'Dashboards', to: '/dashboard' },
      { icon: BookOpen, label: 'Docs & Wiki', to: '/wiki' },
      { icon: ClipboardList, label: 'Forms', to: '/form-builder' },
    ],
  },
  {
    heading: 'Connectivity & tools',
    items: [
      { icon: Link2, label: 'Integrations', to: '/integrations' },
      { icon: Repeat, label: 'Automations', to: '/automations' },
      { icon: Server, label: 'Our Infra', to: '/about' },
      { icon: Plug, label: 'API & Webhooks', to: '/api-playground' },
    ],
  },
];

const REPLACES_TOOLS = [
  { name: 'ClickUp', category: 'Project Management' },
  { name: 'Asana', category: 'Project Management' },
  { name: 'Monday', category: 'Project Management' },
  { name: 'Trello', category: 'Task Tracking' },
  { name: 'Jira', category: 'Dev Tools' },
  { name: 'Notion', category: 'Knowledge' },
  { name: 'Slack', category: 'Chat' },
  { name: 'Teams', category: 'Communication' },
  { name: 'Zoom', category: 'Video' },
  { name: 'Google Meet', category: 'Video' },
  { name: 'Basecamp', category: 'Project Comms' },
  { name: 'Wrike', category: 'Planning' },
  { name: 'Smartsheet', category: 'Scheduling' },
  { name: 'Zoho Projects', category: 'Projects' },
  { name: 'Teamwork', category: 'Tracking' },
  { name: 'Hive', category: 'Analytics' },
  { name: 'ProofHub', category: 'Proofing' },
  { name: 'Miro', category: 'Whiteboard' },
  { name: 'Confluence', category: 'Wiki' },
  { name: 'Google Workspace', category: 'Docs' },
  { name: 'FigJam', category: 'Brainstorm' },
  { name: 'Clockify', category: 'Time Tracking' },
  { name: 'Toggl', category: 'Time Tracking' },
  { name: 'Loom', category: 'Async Video' },
  { name: 'Geekbot', category: 'Standups' },
  { name: 'Donut', category: 'Team Building' },
];

const PLANS = [
  { name: 'Starter', price: '$0', period: '/mo', desc: 'For small teams getting started.', features: ['Up to 5 members', '3 Workspaces', 'Basic Chat & Tasks', 'Task Boards', '5 GB Storage'], cta: 'Get Started Free', popular: false },
  { name: 'Pro', price: '$29', period: '/mo', desc: 'Everything growing teams need.', features: ['Unlimited members', 'Unlimited Workspaces', 'AI Task Intelligence', 'Advanced Analytics', 'Video Meetings', '100 GB Storage', 'Priority Support'], cta: 'Start Free Trial', popular: true },
  { name: 'Enterprise', price: 'Custom', period: '', desc: 'Tailored security & scale.', features: ['SSO & SAML 2.0', 'Audit Logs', 'Custom Workflows', 'Unlimited Storage', 'SLA Guarantee', 'Dedicated CSM', 'On-premise Option'], cta: 'Contact Sales', popular: false },
];

const TESTIMONIALS = [
  { quote: 'RemoTeam replaced 6 different tools for us. Our team is finally aligned across 12 time zones.', name: 'Sarah Jenkins', title: 'VP Engineering, Acme Corp', initials: 'SJ' },
  { quote: 'The AI insights alone saved us 20 hours per sprint. Best investment we made this year.', name: 'David Chen', title: 'CTO, GlobalTech', initials: 'DC' },
  { quote: 'My team refused to go back after the first week. The UX is leagues ahead of anything else.', name: 'Elena Rodriguez', title: 'Product Lead, Quantum', initials: 'ER' },
  { quote: 'From hiring to payroll, everything lives in one place now. HR has never been this smooth.', name: 'James Mitchell', title: 'HR Director, NovaTech', initials: 'JM' },
];

const FAQ = [
  { q: 'Is RemoTeam free to use?', a: 'Yes — the Starter plan is free forever for teams up to 5 members. No credit card required. Upgrade anytime.' },
  { q: 'Can I migrate from other tools?', a: 'Absolutely. We support one-click imports from Jira, Asana, Trello, Slack, and more. Our team can help with custom migrations.' },
  { q: 'Is my data secure?', a: 'AES-256 encryption at rest, TLS 1.3 in transit, SOC 2 Type II compliant. Your workspace data is always yours.' },
  { q: 'How many features are included?', a: 'All 120+ features are available across plans. Pro and Enterprise unlock advanced analytics, AI, and priority support.' },
];

/* ═══════════════════════ HOOKS ═══════════════════════ */

function useReveal(threshold = 0.15) {
  const [visible, setVisible] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); obs.disconnect(); }
    }, { threshold });
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);
  return { visible, ref };
}

function useCountUp(end, duration = 1800) {
  const [count, setCount] = useState(0);
  const [started, setStarted] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setStarted(true); obs.disconnect(); } }, { threshold: 0.3 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  useEffect(() => {
    if (!started) return;
    const isDecimal = !Number.isInteger(end);
    const step = duration / 60;
    let current = 0;
    const increment = end / (duration / step);
    const timer = setInterval(() => {
      current += increment;
      if (current >= end) { setCount(isDecimal ? end : Math.round(end)); clearInterval(timer); }
      else { setCount(isDecimal ? parseFloat(current.toFixed(1)) : Math.floor(current)); }
    }, step);
    return () => clearInterval(timer);
  }, [started, end, duration]);
  return { count, ref };
}

/* ═══════════════════════ COMPONENTS ═══════════════════════ */

function HeroCanvas() {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animId;
    let particles = [];
    const resize = () => { canvas.width = canvas.offsetWidth * 2; canvas.height = canvas.offsetHeight * 2; ctx.scale(2, 2); };
    resize();
    const W = () => canvas.offsetWidth;
    const H = () => canvas.offsetHeight;

    for (let i = 0; i < 60; i++) {
      particles.push({
        x: Math.random() * W(), y: Math.random() * H(),
        vx: (Math.random() - 0.5) * 0.4, vy: (Math.random() - 0.5) * 0.3,
        r: Math.random() * 2 + 1,
        o: Math.random() * 0.4 + 0.1,
      });
    }

    const draw = (t) => {
      ctx.clearRect(0, 0, W(), H());
      const w = W(), h = H();

      particles.forEach(p => {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0) p.x = w; if (p.x > w) p.x = 0;
        if (p.y < 0) p.y = h; if (p.y > h) p.y = 0;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(25,118,210,${p.o})`;
        ctx.fill();
      });

      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 120) {
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.strokeStyle = `rgba(25,118,210,${0.08 * (1 - dist / 120)})`;
            ctx.lineWidth = 0.5;
            ctx.stroke();
          }
        }
      }

      const pulse = Math.sin(t / 2000) * 0.03 + 0.06;
      const grd = ctx.createRadialGradient(w * 0.3, h * 0.3, 0, w * 0.3, h * 0.3, w * 0.6);
      grd.addColorStop(0, `rgba(25,118,210,${pulse})`);
      grd.addColorStop(1, 'transparent');
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, w, h);

      animId = requestAnimationFrame(draw);
    };
    animId = requestAnimationFrame(draw);
    window.addEventListener('resize', resize);
    return () => { cancelAnimationFrame(animId); window.removeEventListener('resize', resize); };
  }, []);
  return <canvas ref={canvasRef} className="hero-canvas" />;
}

function FloatingUICards() {
  return (
    <div className="floating-cards" aria-hidden="true">
      <div className="float-card float-card-1">
        <div className="float-card-icon" style={{ background: '#2196F3' }}>
          <Check size={10} color="#fff" />
        </div>
        <div>
          <div className="float-card-title">Sprint 24 Complete</div>
          <div className="float-card-sub">12 tasks delivered</div>
        </div>
      </div>
      <div className="float-card float-card-2">
        <div className="float-card-icon" style={{ background: '#1565C0' }}>
          <MessageSquare size={10} color="#fff" />
        </div>
        <div>
          <div className="float-card-title">New message in #design</div>
          <div className="float-card-sub">Maya: mockups ready</div>
        </div>
      </div>
      <div className="float-card float-card-3">
        <div className="float-card-icon" style={{ background: '#1976D2' }}>
          <Users size={10} color="#fff" />
        </div>
        <div>
          <div className="float-card-title">Team standup starting</div>
          <div className="float-card-sub">5 members online</div>
        </div>
      </div>
      <div className="float-card float-card-4">
        <div className="float-card-icon" style={{ background: '#42A5F5' }}>
          <TrendingUp size={10} color="#fff" />
        </div>
        <div>
          <div className="float-card-title">Revenue +24%</div>
          <div className="float-card-sub">Q4 analytics report</div>
        </div>
      </div>
      <div className="float-card float-card-5">
        <div className="float-card-icon" style={{ background: '#42A5F5' }}>
          <Star size={10} color="#fff" />
        </div>
        <div>
          <div className="float-card-title">Performance review</div>
          <div className="float-card-sub">3 reviews pending</div>
        </div>
      </div>
    </div>
  );
}

function ShowcaseSection({ section, index }) {
  const { visible, ref } = useReveal(0.1);
  const reversed = index % 2 === 1;

  return (
    <div ref={ref} className={`showcase ${reversed ? 'reversed' : ''}`} style={{
      opacity: visible ? 1 : 0,
      transform: visible ? 'translateY(0)' : 'translateY(40px)',
      transition: 'all 0.8s cubic-bezier(0.4,0,0.2,1)',
    }}>
      <div className="showcase-text">
        <p className="showcase-eyebrow" style={{ color: 'rgba(255,255,255,0.6)' }}>{section.eyebrow}</p>
        <h2 className="showcase-title" style={{ color: '#fff' }}>{section.title}</h2>
        <p className="showcase-desc" style={{ color: 'rgba(255,255,255,0.75)' }}>{section.desc}</p>
        <ul className="showcase-features">
          {section.features.map(f => (
            <li key={f} style={{ color: 'rgba(255,255,255,0.85)' }}>
              <span className="showcase-check" style={{ background: 'rgba(255,255,255,0.15)', borderColor: 'rgba(255,255,255,0.25)' }}>
                <Check size={12} color="#fff" />
              </span>
              {f}
            </li>
          ))}
        </ul>
        <Link to="/register" className="showcase-cta" style={{ color: '#fff', borderColor: 'rgba(255,255,255,0.3)', background: 'rgba(255,255,255,0.1)' }}>
          Learn more <ArrowRight size={14} />
        </Link>
      </div>
      <div className="showcase-visual">
        <MockupCard type={section.mockup} color={section.color} />
      </div>
    </div>
  );
}

function MockupCard({ type, color }) {
  const bars = type === 'projects' ? [
    { w: '75%', label: 'Sprint 24', c: color },
    { w: '45%', label: 'Sprint 25', c: '#2196F3' },
    { w: '90%', label: 'Sprint 23', c: '#1565C0' },
    { w: '60%', label: 'Sprint 22', c: '#42A5F5' },
  ] : type === 'analytics' ? [
    { w: '88%', label: 'Uptime', c: '#2196F3' },
    { w: '62%', label: 'Response', c: color },
    { w: '95%', label: 'Resolution', c: '#1565C0' },
    { w: '40%', label: 'Throughput', c: '#1565C0' },
  ] : null;

  return (
    <div className="mockup-card" style={{ borderColor: `${color}25` }}>
      <div className="mockup-chrome">
        <div className="mockup-dots">
          <span style={{ background: '#ef4444' }} /><span style={{ background: '#f59e0b' }} /><span style={{ background: '#10b981' }} />
        </div>
        <div className="mockup-url" style={{ background: `${color}10`, color }}>remoteam.app</div>
      </div>
      <div className="mockup-body">
        {type === 'projects' && (
          <>
            <div className="mockup-header-row">
              <div className="mockup-title-bar" style={{ background: color }} />
              <div className="mockup-pill" style={{ background: `${color}15`, color }}>12 tasks</div>
            </div>
            <div className="mockup-kanban">
              {['To Do', 'In Progress', 'Done'].map((col, ci) => (
                <div key={col} className="mockup-col">
                  <div className="mockup-col-header">{col}</div>
                  {[...Array(ci === 1 ? 3 : 2)].map((_, j) => (
                    <div key={j} className="mockup-task-card" style={{ borderLeftColor: ci === 2 ? '#2196F3' : ci === 1 ? color : '#6b7280' }}>
                      <div className="mockup-line" style={{ width: `${50 + Math.random() * 40}%` }} />
                      <div className="mockup-line short" />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </>
        )}
        {type === 'chat' && (
          <>
            <div className="mockup-chat-sidebar">
              <div className="mockup-chat-ch active"># general</div>
              <div className="mockup-chat-ch"># engineering</div>
              <div className="mockup-chat-ch"># design</div>
              <div className="mockup-chat-ch"># random</div>
            </div>
            <div className="mockup-chat-main">
              {[
                { name: 'Sarah', msg: 'Just deployed the new feature!', time: '9:32 AM', avatar: '#1976D2' },
                { name: 'David', msg: 'Looks great, running tests now.', time: '9:34 AM', avatar: '#1565C0' },
                { name: 'Maya', msg: 'All green on staging.', time: '9:36 AM', avatar: '#2196F3' },
              ].map(m => (
                <div key={m.name} className="mockup-message">
                  <div className="mockup-avatar" style={{ background: m.avatar }}>{m.name[0]}</div>
                  <div>
                    <div className="mockup-msg-header"><span className="mockup-msg-name">{m.name}</span><span className="mockup-msg-time">{m.time}</span></div>
                    <div className="mockup-msg-text">{m.msg}</div>
                  </div>
                </div>
              ))}
              <div className="mockup-input-bar">Type a message...</div>
            </div>
          </>
        )}
        {type === 'hr' && (
          <>
            <div className="mockup-header-row">
              <div className="mockup-title-bar" style={{ background: color }} />
              <div className="mockup-pill" style={{ background: `${color}15`, color }}>72 employees</div>
            </div>
            <div className="mockup-team-grid">
              {['Sarah Chen', 'David Kim', 'Maya J.', 'Tom Brown', 'Priya P.', 'Alex R.'].map((name, i) => (
                <div key={name} className="mockup-team-card">
                  <div className="mockup-team-avatar" style={{ background: ['#1976D2','#1565C0','#2196F3','#42A5F5','#42A5F5','#2196F3'][i] }}>{name[0]}</div>
                  <div className="mockup-line" style={{ width: '70%', margin: '4px auto 0' }} />
                  <div className="mockup-line short" style={{ width: '50%', margin: '3px auto 0' }} />
                </div>
              ))}
            </div>
          </>
        )}
        {type === 'analytics' && (
          <>
            <div className="mockup-stats-row">
              {[{ n: '99.98%', l: 'Uptime', c: '#2196F3' }, { n: '145ms', l: 'Response', c: color }, { n: '94%', l: 'SLA Met', c: '#1565C0' }].map(s => (
                <div key={s.l} className="mockup-stat">
                  <div style={{ fontSize: 16, fontWeight: 800, color: s.c }}>{s.n}</div>
                  <div className="mockup-stat-label">{s.l}</div>
                </div>
              ))}
            </div>
            <div className="mockup-chart">
              <svg viewBox="0 0 300 60" style={{ width: '100%', height: 60 }}>
                <defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity="0.3" /><stop offset="100%" stopColor={color} stopOpacity="0" /></linearGradient></defs>
                <path d="M0 50 Q30 40 60 35 T120 25 T180 30 T240 15 T300 10 V60 H0Z" fill="url(#ag)" />
                <path d="M0 50 Q30 40 60 35 T120 25 T180 30 T240 15 T300 10" fill="none" stroke={color} strokeWidth="2" />
              </svg>
            </div>
            {bars.map(b => (
              <div key={b.label} className="mockup-bar-row">
                <span className="mockup-bar-label">{b.label}</span>
                <div className="mockup-bar-track"><div className="mockup-bar-fill" style={{ width: b.w, background: b.c }} /></div>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}

function StatItem({ stat }) {
  const { count, ref } = useCountUp(stat.end);
  return (
    <div ref={ref} className="stat-item">
      <p className="stat-number">{count}{stat.suffix}</p>
      <p className="stat-label">{stat.label}</p>
    </div>
  );
}

function FeatureMarquee() {
  const { visible, ref } = useReveal(0.1);
  return (
    <div ref={ref} className="marquee-section" style={{ opacity: visible ? 1 : 0, transition: 'opacity 0.8s' }}>
      <div className="marquee-track">
        {[...ALL_FEATURES, ...ALL_FEATURES].map((f, i) => (
          <span key={i} className="marquee-item">{f}</span>
        ))}
      </div>
    </div>
  );
}

const TOUR_SCENES = [
  {
    id: 'intro',
    title: 'Welcome to RemoTeam',
    subtitle: '120+ tools. One platform. Zero switching.',
    color: '#1976D2',
    render: () => (
      <div className="tour-intro">
        <img src="/remoteteam-logo.png" alt="RemoTeam" className="tour-logo-anim" />
        <div className="tour-intro-text">
          <div className="tour-intro-headline">Your Entire Team,<br/>One <span style={{ color: '#1976D2' }}>Platform</span></div>
          <div className="tour-intro-sub">Projects · Chat · HR · Payroll · Analytics · 115 more</div>
        </div>
      </div>
    ),
  },
  {
    id: 'dashboard',
    title: 'AI-Powered Dashboard',
    subtitle: 'Everything at a glance — tasks, deadlines, team activity.',
    color: '#1976D2',
    render: () => (
      <div className="tour-dashboard">
        <div className="tour-topbar"><div className="tour-topbar-logo" /><div className="tour-topbar-title">Dashboard</div><div className="tour-topbar-avatar">S</div></div>
        <div className="tour-greeting">Good morning, Sarah</div>
        <div className="tour-stat-row">
          {[{ n: '24', l: 'Tasks', c: '#1976D2' }, { n: '5', l: 'Active Projects', c: '#2196F3' }, { n: '12', l: 'Team Members', c: '#42A5F5' }, { n: '98%', l: 'On Track', c: '#1565C0' }].map(s => (
            <div key={s.l} className="tour-stat-card"><div style={{ fontSize: 20, fontWeight: 800, color: s.c }}>{s.n}</div><div style={{ fontSize: 10, color: '#94a3b8', marginTop: 2 }}>{s.l}</div></div>
          ))}
        </div>
        <div className="tour-chart-row">
          <div className="tour-chart-box">
            <div style={{ fontSize: 10, fontWeight: 700, color: '#94a3b8', marginBottom: 6 }}>Weekly Progress</div>
            <svg viewBox="0 0 200 50" style={{ width: '100%', height: 50 }}>
              <defs><linearGradient id="tcg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#1976D2" stopOpacity="0.3" /><stop offset="100%" stopColor="#1976D2" stopOpacity="0" /></linearGradient></defs>
              <path d="M0 40 Q25 30 50 28 T100 20 T150 24 T200 10 V50 H0Z" fill="url(#tcg)" />
              <path d="M0 40 Q25 30 50 28 T100 20 T150 24 T200 10" fill="none" stroke="#1976D2" strokeWidth="2" />
            </svg>
          </div>
          <div className="tour-chart-box">
            <div style={{ fontSize: 10, fontWeight: 700, color: '#94a3b8', marginBottom: 6 }}>AI Insights</div>
            <div className="tour-insight"><Sparkles size={10} color="#42A5F5" /> 3 tasks at risk of missing deadline</div>
            <div className="tour-insight"><TrendingUp size={10} color="#2196F3" /> Team velocity up 12% this sprint</div>
            <div className="tour-insight"><Target size={10} color="#1565C0" /> 2 OKRs need attention</div>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'projects',
    title: 'Project Management',
    subtitle: 'Kanban boards, sprints, drag & drop task tracking.',
    color: '#2196F3',
    render: () => (
      <div className="tour-projects">
        <div className="tour-topbar"><div className="tour-topbar-logo" /><div className="tour-topbar-title">Projects &gt; Sprint 24</div><div className="tour-pill" style={{ background: 'rgba(33,150,243,0.1)', color: '#2196F3' }}>12 tasks</div></div>
        <div className="tour-kanban">
          {[
            { col: 'To Do', color: '#6b7280', cards: [{ t: 'Design new landing page', p: 'High', pc: '#1565C0' }, { t: 'Write API documentation', p: 'Med', pc: '#42A5F5' }] },
            { col: 'In Progress', color: '#1976D2', cards: [{ t: 'Build user auth flow', p: 'High', pc: '#1565C0' }, { t: 'Setup CI/CD pipeline', p: 'Med', pc: '#42A5F5' }, { t: 'Create onboarding wizard', p: 'Low', pc: '#2196F3' }] },
            { col: 'Review', color: '#1565C0', cards: [{ t: 'Payment integration', p: 'High', pc: '#1565C0' }] },
            { col: 'Done', color: '#2196F3', cards: [{ t: 'Database schema design', p: 'High', pc: '#1565C0' }, { t: 'Setup project scaffolding', p: 'Med', pc: '#42A5F5' }] },
          ].map(c => (
            <div key={c.col} className="tour-kanban-col">
              <div className="tour-kanban-header"><span className="tour-kanban-dot" style={{ background: c.color }} />{c.col} <span style={{ color: '#94a3b8', fontWeight: 500 }}>({c.cards.length})</span></div>
              {c.cards.map((card, i) => (
                <div key={i} className="tour-kanban-card" style={{ animationDelay: `${i * 0.15}s` }}>
                  <div style={{ fontSize: 10, fontWeight: 600, color: '#e2e8f0' }}>{card.t}</div>
                  <span className="tour-kanban-tag" style={{ background: `${card.pc}20`, color: card.pc }}>{card.p}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    ),
  },
  {
    id: 'chat',
    title: 'Real-time Chat',
    subtitle: 'Channels, threads, file sharing — instant communication.',
    color: '#1565C0',
    render: () => (
      <div className="tour-chat">
        <div className="tour-chat-side">
          <div style={{ fontSize: 10, fontWeight: 800, color: '#94a3b8', padding: '0 0 6px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Channels</div>
          {['# general', '# engineering', '# design', '# random', '# announcements'].map((ch, i) => (
            <div key={ch} className={`tour-chat-channel ${i === 0 ? 'active' : ''}`}>{ch}</div>
          ))}
          <div style={{ fontSize: 10, fontWeight: 800, color: '#94a3b8', padding: '10px 0 6px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Direct</div>
          {['Sarah Chen', 'David Kim'].map(n => (
            <div key={n} className="tour-chat-channel"><span className="tour-online-dot" />{n}</div>
          ))}
        </div>
        <div className="tour-chat-body">
          <div className="tour-chat-header"># general</div>
          {[
            { name: 'Sarah', msg: 'Just deployed v2.4 to staging! Can everyone test the new dashboard?', time: '9:32 AM', color: '#1976D2' },
            { name: 'David', msg: 'On it! Running the test suite now. Looking good so far.', time: '9:34 AM', color: '#1565C0' },
            { name: 'Maya', msg: 'All 142 tests passing. Performance is 15% faster than v2.3.', time: '9:36 AM', color: '#2196F3' },
            { name: 'Tom', msg: 'Great work team! Pushing to production at 2pm.', time: '9:38 AM', color: '#42A5F5' },
          ].map((m, i) => (
            <div key={i} className="tour-msg" style={{ animationDelay: `${i * 0.3}s` }}>
              <div className="tour-msg-avatar" style={{ background: m.color }}>{m.name[0]}</div>
              <div>
                <div className="tour-msg-top"><span className="tour-msg-name">{m.name}</span><span className="tour-msg-time">{m.time}</span></div>
                <div className="tour-msg-text">{m.msg}</div>
              </div>
            </div>
          ))}
          <div className="tour-chat-input"><MessageSquare size={12} color="#94a3b8" /> Type a message...</div>
        </div>
      </div>
    ),
  },
  {
    id: 'hr',
    title: 'HR & People Operations',
    subtitle: 'Hiring, payroll, benefits, reviews — full employee lifecycle.',
    color: '#42A5F5',
    render: () => (
      <div className="tour-hr">
        <div className="tour-topbar"><div className="tour-topbar-logo" /><div className="tour-topbar-title">People Operations</div><div className="tour-pill" style={{ background: 'rgba(66,165,245,0.1)', color: '#42A5F5' }}>72 employees</div></div>
        <div className="tour-hr-tabs">
          {['Employees', 'Payroll', 'Benefits', 'Leave', 'Reviews'].map((t, i) => (
            <div key={t} className={`tour-hr-tab ${i === 0 ? 'active' : ''}`}>{t}</div>
          ))}
        </div>
        <div className="tour-hr-grid">
          {[
            { name: 'Sarah Chen', role: 'Sr. Engineer', dept: 'Engineering', status: 'Active', c: '#1976D2' },
            { name: 'David Kim', role: 'Product Lead', dept: 'Product', status: 'Active', c: '#1565C0' },
            { name: 'Maya Johnson', role: 'Designer', dept: 'Design', status: 'Active', c: '#2196F3' },
            { name: 'Tom Brown', role: 'DevOps', dept: 'Engineering', status: 'On Leave', c: '#42A5F5' },
            { name: 'Priya Patel', role: 'HR Manager', dept: 'People', status: 'Active', c: '#42A5F5' },
            { name: 'Alex Rivera', role: 'QA Lead', dept: 'Engineering', status: 'Active', c: '#2196F3' },
          ].map((emp, i) => (
            <div key={i} className="tour-hr-card" style={{ animationDelay: `${i * 0.1}s` }}>
              <div className="tour-hr-avatar" style={{ background: emp.c }}>{emp.name[0]}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#e2e8f0' }}>{emp.name}</div>
                <div style={{ fontSize: 9, color: '#94a3b8' }}>{emp.role} · {emp.dept}</div>
              </div>
              <span className="tour-hr-status" style={{ background: emp.status === 'Active' ? 'rgba(33,150,243,0.15)' : 'rgba(66,165,245,0.15)', color: emp.status === 'Active' ? '#2196F3' : '#42A5F5' }}>{emp.status}</span>
            </div>
          ))}
        </div>
      </div>
    ),
  },
  {
    id: 'tools',
    title: '120+ Built-in Tools',
    subtitle: 'Everything your team needs. No more app switching.',
    color: '#42A5F5',
    render: () => (
      <div className="tour-tools">
        <div className="tour-tools-grid">
          {[
            { icon: Monitor, name: 'Dashboard', c: '#1976D2' }, { icon: Briefcase, name: 'Projects', c: '#2196F3' },
            { icon: Target, name: 'Tasks', c: '#1565C0' }, { icon: MessageSquare, name: 'Chat', c: '#42A5F5' },
            { icon: Video, name: 'Video Calls', c: '#42A5F5' }, { icon: Calendar, name: 'Calendar', c: '#2196F3' },
            { icon: Users, name: 'HR', c: '#1565C0' }, { icon: FileText, name: 'Invoices', c: '#2196F3' },
            { icon: BookOpen, name: 'Wiki', c: '#1565C0' }, { icon: Layers, name: 'Whiteboard', c: '#1976D2' },
            { icon: Workflow, name: 'Workflows', c: '#42A5F5' }, { icon: UserCheck, name: 'Interviews', c: '#42A5F5' },
            { icon: Headphones, name: 'Service Desk', c: '#2196F3' }, { icon: Heart, name: 'Benefits', c: '#1565C0' },
            { icon: Clock, name: 'Time Tracker', c: '#2196F3' }, { icon: BarChart2, name: 'Analytics', c: '#1565C0' },
            { icon: Sparkles, name: 'AI Assistant', c: '#42A5F5' }, { icon: Shield, name: 'Security', c: '#1976D2' },
          ].map((tool, i) => (
            <div key={tool.name} className="tour-tool-card" style={{ animationDelay: `${i * 0.06}s` }}>
              <tool.icon size={16} color={tool.c} />
              <span style={{ fontSize: 9, fontWeight: 600, color: '#e2e8f0' }}>{tool.name}</span>
            </div>
          ))}
        </div>
        <div className="tour-tools-cta">And 100+ more tools included free</div>
      </div>
    ),
  },
];

function ProductTour() {
  const [sceneIdx, setSceneIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const timerRef = useRef(null);
  const scene = TOUR_SCENES[sceneIdx];

  const advance = useCallback(() => {
    setSceneIdx(prev => {
      const next = prev + 1;
      if (next >= TOUR_SCENES.length) { setPlaying(false); return 0; }
      return next;
    });
  }, []);

  useEffect(() => {
    if (!playing) { clearInterval(timerRef.current); return; }
    timerRef.current = setInterval(advance, 5000);
    return () => clearInterval(timerRef.current);
  }, [playing, advance]);

  const handlePlay = () => { setStarted(true); setPlaying(true); if (sceneIdx >= TOUR_SCENES.length - 1) setSceneIdx(0); };
  const handlePause = () => setPlaying(false);
  const goTo = (i) => { setSceneIdx(i); setStarted(true); };

  return (
    <div className="product-tour">
      <div className="tour-screen">
        <div className="tour-screen-chrome">
          <div className="mockup-dots"><span style={{ background: '#ef4444' }} /><span style={{ background: '#f59e0b' }} /><span style={{ background: '#10b981' }} /></div>
          <div className="tour-url">remoteam.app/{scene.id === 'intro' ? '' : scene.id}</div>
        </div>
        <div className="tour-viewport" key={sceneIdx}>
          {scene.render()}
        </div>
        <div className="tour-info-bar">
          <div className="tour-info-left">
            <span className="tour-scene-num" style={{ background: scene.color }}>{sceneIdx + 1}/{TOUR_SCENES.length}</span>
            <div>
              <div className="tour-scene-title">{scene.title}</div>
              <div className="tour-scene-sub">{scene.subtitle}</div>
            </div>
          </div>
          <div className="tour-controls">
            <button className="tour-ctrl-btn" onClick={() => goTo(Math.max(0, sceneIdx - 1))} disabled={sceneIdx === 0}><ChevronDown size={14} style={{ transform: 'rotate(90deg)' }} /></button>
            <button className="tour-play-btn" onClick={playing ? handlePause : handlePlay} style={{ background: scene.color }}>
              {playing ? <span style={{ fontSize: 10, fontWeight: 800 }}>II</span> : <Play size={14} fill="#fff" color="#fff" />}
            </button>
            <button className="tour-ctrl-btn" onClick={() => goTo(Math.min(TOUR_SCENES.length - 1, sceneIdx + 1))} disabled={sceneIdx === TOUR_SCENES.length - 1}><ChevronDown size={14} style={{ transform: 'rotate(-90deg)' }} /></button>
          </div>
        </div>
        <div className="tour-progress">
          {TOUR_SCENES.map((s, i) => (
            <button key={s.id} className={`tour-dot ${i === sceneIdx ? 'active' : ''} ${i < sceneIdx ? 'done' : ''}`} onClick={() => goTo(i)} style={{ '--dot-color': s.color }}>
              <div className="tour-dot-fill" style={i === sceneIdx && playing ? { animation: 'tourFill 5s linear forwards' } : i < sceneIdx ? { width: '100%' } : {}} />
            </button>
          ))}
        </div>
      </div>
      {!started && (
        <div className="tour-overlay" onClick={handlePlay}>
          <img src="/remoteteam-logo.png" alt="RemoTeam" style={{ width: 72, height: 72, borderRadius: '50%', marginBottom: 12 }} />
          <div className="tour-overlay-play"><Play size={28} fill="#fff" color="#fff" /></div>
          <p className="tour-overlay-text">Watch Product Tour</p>
        </div>
      )}
    </div>
  );
}

function PricingCard({ plan }) {
  const navigate = useNavigate();
  return (
    <div className={`pricing-card ${plan.popular ? 'popular' : ''}`}>
      {plan.popular && <div className="pricing-badge">Most Popular</div>}
      <h3 className="pricing-name">{plan.name}</h3>
      <div className="pricing-price">
        <span className="pricing-amount">{plan.price}</span>
        {plan.period && <span className="pricing-period">{plan.period}</span>}
      </div>
      <p className="pricing-desc">{plan.desc}</p>
      <ul className="pricing-features">
        {plan.features.map(f => (
          <li key={f}><Check size={14} className="pricing-check" /> {f}</li>
        ))}
      </ul>
      <button onClick={() => navigate(plan.name === 'Enterprise' ? '/about' : '/register')} className={`pricing-cta ${plan.popular ? 'primary' : ''}`}>
        {plan.cta}
      </button>
    </div>
  );
}

function FAQItem({ item, index }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`faq-item ${open ? 'open' : ''}`}>
      <button onClick={() => setOpen(!open)} className="faq-question">
        <span>{item.q}</span>
        <ChevronDown size={16} style={{ transition: '0.2s', transform: open ? 'rotate(180deg)' : 'none', flexShrink: 0 }} />
      </button>
      <div className="faq-answer" style={{ maxHeight: open ? 200 : 0 }}>
        <p>{item.a}</p>
      </div>
    </div>
  );
}


/* ═══════════════════════ MAIN ═══════════════════════ */

export default function Home() {
  const { isAuth } = useStore();
  const navigate = useNavigate();
  if (isAuth) return <Dashboard />;

  return (
    <div className="home-page">

      {/* ═══ HERO ═══ */}
      <section className="hero">
        <HeroCanvas />
        <div className="hero-bg" aria-hidden="true">
          <div className="hero-gradient" />
          <div className="hero-grid" />
          <div className="hero-orb hero-orb-1" />
          <div className="hero-orb hero-orb-2" />
        </div>
        <FloatingUICards />
        <div className="hero-content">
          <div className="hero-badge">
            <span className="hero-badge-dot" />
            <span>120+ built-in tools — free to start</span>
          </div>
          <h1 className="hero-h1">
            Your Entire Team,<br className="hero-br" /> One{' '}
            <span className="hero-gradient-text">Platform</span>
          </h1>
          <p className="hero-sub">
            Projects, chat, HR, payroll, analytics, and 115 more tools — unified in one intelligent workspace.
            Built for teams that move fast across any distance.
          </p>
          <div className="hero-actions">
            <button onClick={() => navigate('/register')} className="hero-cta-primary">
              Start Free <ArrowRight size={16} />
            </button>
            <button onClick={() => navigate('/login?demo=1')} className="hero-cta-secondary">
              <Play size={14} /> Try Demo
            </button>
          </div>
          <p className="hero-footnote">Free forever for teams up to 5. No credit card.</p>
        </div>

        <div className="hero-preview">
          <img src="/remoteteam-banner.png" alt="RemoTeam — Work Together From Anywhere" className="hero-banner-img" />
        </div>
      </section>

      {/* ═══ FEATURE MARQUEE ═══ */}
      <FeatureMarquee />

      {/* ═══ STATS ═══ */}
      <section className="stats-section">
        <div className="stats-inner">
          {STATS.map((stat, i) => (
            <React.Fragment key={stat.label}>
              <StatItem stat={stat} />
              {i < STATS.length - 1 && <div className="stat-divider" />}
            </React.Fragment>
          ))}
        </div>
      </section>

      {/* ═══ PLATFORM CAPABILITIES ═══ */}
      <section className="capabilities-section">
        <div className="section-container">
          <h2 className="capabilities-heading">PLATFORM CAPABILITIES</h2>
          <div className="capabilities-grid">
            {PLATFORM_CAPABILITIES.map(col => (
              <div key={col.heading} className="capabilities-col">
                <h3 className="capabilities-col-title">{col.heading}</h3>
                <div className="capabilities-items">
                  {col.items.map(item => (
                    <div key={item.label} className="capabilities-item" onClick={() => navigate(item.to)}>
                      <div className="capabilities-icon-wrap">
                        <item.icon size={20} />
                      </div>
                      <span className="capabilities-label">{item.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ REPLACE YOUR STACK ═══ */}
      <section className="replace-section">
        <div className="section-container" style={{ textAlign: 'center' }}>
          <p className="section-eyebrow">One platform, zero app switching</p>
          <h2 className="section-title">Replace your entire tool stack</h2>
          <p className="section-subtitle">RemoTeam combines the best of 26+ popular tools into one unified workspace — so your team can stop juggling apps and start shipping.</p>
          <div className="replace-grid">
            {REPLACES_TOOLS.map(tool => (
              <div key={tool.name} className="replace-chip" onClick={() => navigate('/register')}>
                <span className="replace-chip-name">{tool.name}</span>
                <span className="replace-chip-cat">{tool.category}</span>
              </div>
            ))}
          </div>
          <div className="replace-arrow-row">
            <div className="replace-arrow-line" />
            <div className="replace-arrow-badge">
              <ArrowRight size={16} />
              <span>All built into</span>
              <strong>RemoTeam</strong>
            </div>
            <div className="replace-arrow-line" />
          </div>
        </div>
      </section>

      {/* ═══ SHOWCASE SECTIONS ═══ */}
      {SHOWCASE_SECTIONS.map((section, i) => (
        <section key={section.eyebrow} className="showcase-section" style={{ background: section.bg }}>
          <ShowcaseSection section={section} index={i} />
        </section>
      ))}

      {/* ═══ TESTIMONIALS ═══ */}
      <section className="testimonials-section">
        <div className="section-container">
          <p className="section-eyebrow">Testimonials</p>
          <h2 className="section-title">Loved by teams worldwide</h2>
          <div className="testimonials-grid">
            {TESTIMONIALS.map(t => (
              <div key={t.name} className="testimonial-card">
                <div className="testimonial-stars">{[...Array(5)].map((_, i) => <Star key={i} size={14} fill="#f59e0b" color="#f59e0b" />)}</div>
                <p className="testimonial-quote">"{t.quote}"</p>
                <div className="testimonial-author">
                  <div className="testimonial-avatar">{t.initials}</div>
                  <div>
                    <div className="testimonial-name">{t.name.split(',')[0]}</div>
                    <div className="testimonial-role">{t.title}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ INTERACTIVE PRODUCT TOUR ═══ */}
      <section className="video-section">
        <div className="section-container" style={{ textAlign: 'center' }}>
          <p className="section-eyebrow">See it in action</p>
          <h2 className="section-title">Watch how teams use RemoTeam</h2>
          <p className="section-subtitle">An interactive tour of the platform that replaces your entire tool stack.</p>
          <ProductTour />
        </div>
      </section>

      {/* ═══ HOW IT WORKS ═══ */}
      <section className="hiw-section">
        <div className="section-container">
          <p className="section-eyebrow">How it works</p>
          <h2 className="section-title">Get started in 3 steps</h2>
          <div className="hiw-grid">
            {[
              { step: '01', title: 'Create Your Workspace', desc: 'Sign up free in 30 seconds. Invite your team via email or shareable link. No credit card required.', icon: Rocket },
              { step: '02', title: 'Bring Your Tools Together', desc: 'Set up projects, channels, and workflows. Import from Jira, Slack, Trello, or start fresh with 120+ built-in tools.', icon: Layers },
              { step: '03', title: 'Ship Faster Together', desc: 'Track tasks on Kanban boards, chat in real time, run standups, review code — all from one platform.', icon: TrendingUp },
            ].map(item => (
              <div key={item.step} className="hiw-card">
                <div className="hiw-step">{item.step}</div>
                <div className="hiw-icon"><item.icon size={24} /></div>
                <h3 className="hiw-title">{item.title}</h3>
                <p className="hiw-desc">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ LOGOS / TRUST BAR ═══ */}
      <section className="trust-section">
        <div className="section-container" style={{ textAlign: 'center' }}>
          <p className="trust-label">Trusted by teams at</p>
          <div className="trust-logos">
            {['Acme Corp', 'GlobalTech', 'Quantum', 'NovaTech', 'Synapse', 'DataFlow'].map(name => (
              <div key={name} className="trust-logo">{name}</div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ PRICING ═══ */}
      <section className="pricing-section">
        <div className="section-container">
          <p className="section-eyebrow">Simple pricing</p>
          <h2 className="section-title">Start free, scale as you grow</h2>
          <div className="pricing-grid">
            {PLANS.map(p => <PricingCard key={p.name} plan={p} />)}
          </div>
        </div>
      </section>

      {/* ═══ FAQ ═══ */}
      <section className="faq-section">
        <div className="section-container narrow">
          <p className="section-eyebrow">FAQ</p>
          <h2 className="section-title">Common questions</h2>
          <div className="faq-list">
            {FAQ.map((item, i) => <FAQItem key={i} item={item} index={i} />)}
          </div>
        </div>
      </section>

      {/* ═══ FINAL CTA ═══ */}
      <section className="final-cta">
        <div className="final-cta-bg" aria-hidden="true" />
        <div className="final-cta-content">
          <h2>Ready to transform how your team works?</h2>
          <p>Join 500+ teams already using RemoTeam. Free forever for small teams.</p>
          <div className="final-cta-actions">
            <button onClick={() => navigate('/register')} className="final-cta-btn-primary">Get Started Free <ArrowRight size={14} /></button>
            <button onClick={() => navigate('/login')} className="final-cta-btn-outline">Sign In</button>
          </div>
        </div>
      </section>

      {/* ═══ STYLES ═══ */}
      <style>{`
        .home-page { background: var(--bg); color: var(--text); min-height: 100vh; font-family: inherit; overflow-x: hidden; }

        /* ── HERO ── */
        .hero { position: relative; padding: clamp(40px,6vh,80px) clamp(16px,4vw,24px) clamp(60px,8vw,100px); display: flex; flex-direction: column; align-items: center; overflow: hidden; }
        .hero-bg { position: absolute; inset: 0; pointer-events: none; z-index: 0; }
        .hero-gradient { position: absolute; inset: 0; background: linear-gradient(145deg, rgba(25,118,210,0.12) 0%, rgba(33,150,243,0.06) 40%, transparent 70%); }
        .hero-grid { position: absolute; inset: 0; background-image: linear-gradient(rgba(25,118,210,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(25,118,210,0.04) 1px, transparent 1px); background-size: 60px 60px; mask-image: radial-gradient(ellipse 70% 60% at 50% 30%, black, transparent); -webkit-mask-image: radial-gradient(ellipse 70% 60% at 50% 30%, black, transparent); }
        .hero-orb { position: absolute; border-radius: 50%; filter: blur(80px); }
        .hero-orb-1 { width: 500px; height: 500px; top: -150px; left: -100px; background: rgba(25,118,210,0.12); }
        .hero-orb-2 { width: 400px; height: 400px; top: 50%; right: -100px; background: rgba(33,150,243,0.08); }
        .hero-content { position: relative; z-index: 1; max-width: 700px; text-align: center; margin-bottom: clamp(40px,6vw,64px); }
        .hero-badge { display: inline-flex; align-items: center; gap: 8px; background: rgba(25,118,210,0.1); border: 1px solid rgba(25,118,210,0.2); border-radius: 24px; padding: 6px 18px; margin-bottom: clamp(20px,3vw,32px); animation: fadeUp 0.8s cubic-bezier(0.4,0,0.2,1) both; }
        .hero-badge span:last-child { font-size: 13px; font-weight: 700; color: #1976D2; }
        .hero-badge-dot { width: 7px; height: 7px; border-radius: 50%; background: #2196F3; box-shadow: 0 0 8px #2196F3; }
        .hero-h1 { font-size: clamp(36px,7vw,72px); font-weight: 800; letter-spacing: -0.04em; line-height: 1.05; margin: 0 0 20px; font-family: var(--font-display); animation: fadeUp 0.8s 0.1s both; }
        .hero-gradient-text { background: linear-gradient(135deg, #1976D2, #2196F3, #42A5F5); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; }
        .hero-sub { font-size: clamp(15px,2vw,18px); line-height: 1.65; color: var(--text2); max-width: 560px; margin: 0 auto clamp(24px,3vw,32px); animation: fadeUp 0.8s 0.2s both; }
        .hero-actions { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; animation: fadeUp 0.8s 0.3s both; }
        .hero-cta-primary { padding: 14px 32px; border-radius: 12px; background: linear-gradient(135deg, #1976D2, #2196F3); color: #fff; font-weight: 700; font-size: 15px; border: none; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; box-shadow: 0 8px 30px rgba(25,118,210,0.35); transition: transform 0.2s, box-shadow 0.2s; font-family: inherit; }
        .hero-cta-primary:hover { transform: translateY(-3px); box-shadow: 0 12px 40px rgba(25,118,210,0.5); }
        .hero-cta-secondary { padding: 14px 28px; border-radius: 12px; background: var(--bg2); border: 1px solid var(--border); color: var(--text); font-weight: 700; font-size: 15px; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; transition: all 0.2s; font-family: inherit; }
        .hero-cta-secondary:hover { border-color: #1976D2; color: #1976D2; }
        .hero-footnote { font-size: 12px; color: var(--text3); margin-top: 16px; animation: fadeUp 0.8s 0.4s both; }

        /* ── HERO CANVAS ── */
        .hero-canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 0; }

        /* ── FLOATING UI CARDS ── */
        .floating-cards { position: absolute; inset: 0; pointer-events: none; z-index: 0; overflow: hidden; }
        .float-card {
          position: absolute; display: flex; align-items: center; gap: 10px;
          background: rgba(255,255,255,0.92); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);
          border: 1px solid rgba(25,118,210,0.12); border-radius: 14px;
          padding: 10px 16px; box-shadow: 0 8px 32px rgba(0,0,0,0.08);
          animation: floatCard 6s ease-in-out infinite;
          opacity: 0; animation-fill-mode: both;
        }
        .float-card-icon { width: 28px; height: 28px; border-radius: 8px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .float-card-title { font-size: 12px; font-weight: 700; color: #0f172a; white-space: nowrap; }
        .float-card-sub { font-size: 10px; color: #64748b; white-space: nowrap; margin-top: 1px; }

        .float-card-1 { top: 18%; left: 4%; animation-delay: 0s; animation-duration: 7s; }
        .float-card-2 { top: 32%; right: 3%; animation-delay: 1.2s; animation-duration: 8s; }
        .float-card-3 { top: 55%; left: 2%; animation-delay: 2.4s; animation-duration: 6.5s; }
        .float-card-4 { top: 68%; right: 5%; animation-delay: 0.8s; animation-duration: 7.5s; }
        .float-card-5 { top: 10%; right: 8%; animation-delay: 1.8s; animation-duration: 9s; }

        @keyframes floatCard {
          0% { transform: translateY(20px) scale(0.95); opacity: 0; }
          15% { transform: translateY(0) scale(1); opacity: 0.85; }
          50% { transform: translateY(-8px) scale(1); opacity: 0.85; }
          85% { transform: translateY(0) scale(1); opacity: 0.85; }
          100% { transform: translateY(20px) scale(0.95); opacity: 0; }
        }

        @media (max-width: 900px) {
          .floating-cards { display: none; }
        }

        /* ── HERO PREVIEW ── */
        .hero-preview { position: relative; z-index: 1; max-width: 1000px; width: 100%; animation: fadeUp 1s 0.5s both; }
        .hero-preview::before { content: ''; position: absolute; inset: -3px; border-radius: 23px; background: linear-gradient(135deg, rgba(25,118,210,0.4), rgba(33,150,243,0.2), rgba(34,211,238,0.3)); z-index: -1; filter: blur(1px); }
        .hero-preview::after { content: ''; position: absolute; inset: -40px; border-radius: 40px; background: radial-gradient(ellipse at center, rgba(25,118,210,0.12) 0%, transparent 70%); z-index: -2; }
        .hero-banner-img { width: 100%; border-radius: 20px; box-shadow: 0 40px 100px -20px rgba(25,118,210,0.3), 0 0 0 1px rgba(25,118,210,0.15), 0 0 80px -20px rgba(33,150,243,0.15); display: block; }

        /* ── MARQUEE ── */
        .marquee-section { overflow: hidden; padding: 20px 0; border-top: 1px solid var(--border); border-bottom: 1px solid var(--border); background: var(--bg2); }
        .marquee-track { display: flex; gap: 32px; animation: marquee 60s linear infinite; white-space: nowrap; }
        .marquee-item { font-size: 13px; font-weight: 600; color: var(--text3); padding: 4px 0; flex-shrink: 0; }
        @keyframes marquee { 0% { transform: translateX(0); } 100% { transform: translateX(-50%); } }

        /* ── STATS ── */
        .stats-section { padding: clamp(40px,6vw,64px) clamp(16px,4vw,24px); background: var(--bg); }
        .stats-inner { max-width: 900px; margin: 0 auto; display: flex; justify-content: center; flex-wrap: wrap; gap: 0; align-items: center; }
        .stat-item { text-align: center; flex: 1 1 120px; padding: 0 clamp(12px,2vw,24px); }
        .stat-number { font-size: clamp(28px,4vw,48px); font-weight: 800; letter-spacing: -0.04em; color: var(--text); margin: 0; font-family: var(--font-display); }
        .stat-label { font-size: 11px; font-weight: 600; color: var(--text3); margin-top: 4px; text-transform: uppercase; letter-spacing: 0.1em; }
        .stat-divider { width: 1px; height: 40px; background: var(--border); flex-shrink: 0; }

        /* ── PLATFORM CAPABILITIES ── */
        .capabilities-section {
          padding: clamp(60px,10vw,100px) clamp(16px,4vw,24px);
          background: var(--bg);
        }
        .capabilities-heading {
          font-size: clamp(22px,3.5vw,32px);
          font-weight: 300;
          letter-spacing: 0.08em;
          color: var(--text);
          margin: 0 0 clamp(32px,5vw,48px);
          font-family: var(--font-display);
        }
        .capabilities-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: clamp(24px,4vw,48px);
        }
        .capabilities-col-title {
          font-size: 13px;
          font-weight: 600;
          color: var(--text3);
          margin: 0 0 24px;
          letter-spacing: 0.02em;
        }
        .capabilities-items {
          display: flex;
          flex-direction: column;
          gap: 20px;
        }
        .capabilities-item {
          display: flex;
          align-items: center;
          gap: 14px;
          cursor: default;
          transition: transform 0.2s;
        }
        .capabilities-item:hover {
          transform: translateX(4px);
        }
        .capabilities-icon-wrap {
          width: 40px;
          height: 40px;
          border-radius: 10px;
          background: var(--bg2);
          border: 1px solid var(--border);
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--text3);
          flex-shrink: 0;
          transition: all 0.2s;
        }
        .capabilities-item:hover .capabilities-icon-wrap {
          border-color: #1976D2;
          color: #1976D2;
          background: rgba(25,118,210,0.06);
        }
        .capabilities-label {
          font-size: 15px;
          font-weight: 700;
          color: var(--text);
        }

        /* ── REPLACE STACK ── */
        .replace-section {
          padding: clamp(60px,10vw,100px) clamp(16px,4vw,24px);
          background: var(--bg2);
        }
        .replace-grid {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          justify-content: center;
          margin: 0 auto 32px;
          max-width: 900px;
        }
        .replace-chip {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 16px;
          border-radius: 10px;
          background: var(--bg);
          border: 1px solid var(--border);
          transition: all 0.2s;
          cursor: default;
        }
        .replace-chip:hover {
          border-color: #1976D2;
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(25,118,210,0.1);
        }
        .replace-chip-name {
          font-size: 13px;
          font-weight: 700;
          color: var(--text);
        }
        .replace-chip-cat {
          font-size: 10px;
          font-weight: 600;
          color: var(--text3);
          padding: 2px 6px;
          border-radius: 4px;
          background: var(--bg2);
        }
        .replace-arrow-row {
          display: flex;
          align-items: center;
          gap: 16px;
          max-width: 500px;
          margin: 0 auto;
        }
        .replace-arrow-line {
          flex: 1;
          height: 1px;
          background: var(--border);
        }
        .replace-arrow-badge {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 10px 20px;
          border-radius: 12px;
          background: linear-gradient(135deg, #1976D2, #2196F3);
          color: #fff;
          font-size: 13px;
          font-weight: 600;
          white-space: nowrap;
          box-shadow: 0 4px 16px rgba(25,118,210,0.3);
        }
        .replace-arrow-badge strong {
          font-weight: 800;
        }

        /* ── SHOWCASE ── */
        .showcase-section { padding: clamp(80px,12vw,140px) clamp(16px,4vw,24px); overflow: hidden; position: relative; }
        .showcase { max-width: 1100px; margin: 0 auto; display: flex; align-items: center; gap: clamp(40px,6vw,100px); }
        .showcase.reversed { flex-direction: row-reverse; }
        .showcase-text { flex: 1.2; min-width: 280px; }
        .showcase-eyebrow { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.15em; margin: 0 0 14px; }
        .showcase-title { font-size: clamp(28px,5vw,52px); font-weight: 900; letter-spacing: -0.03em; line-height: 1.05; margin: 0 0 20px; font-family: var(--font-display); text-transform: uppercase; }
        .showcase-desc { font-size: clamp(14px,1.5vw,17px); line-height: 1.7; margin: 0 0 24px; }
        .showcase-features { list-style: none; padding: 0; margin: 0 0 24px; display: flex; flex-direction: column; gap: 10px; }
        .showcase-features li { display: flex; align-items: center; gap: 10px; font-size: 14px; font-weight: 600; }
        .showcase-check { width: 24px; height: 24px; border-radius: 7px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; border: 1px solid; }
        .showcase-cta { display: inline-flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 700; text-decoration: none; padding: 10px 20px; border-radius: 10px; border: 1px solid; transition: all 0.2s; }
        .showcase-cta:hover { transform: translateX(4px); background: rgba(255,255,255,0.15) !important; }
        .showcase-visual { flex: 1; min-width: 300px; max-width: 520px; position: relative; }
        .showcase-visual::before { content: ''; position: absolute; inset: -20px; background: radial-gradient(ellipse at center, rgba(255,255,255,0.08) 0%, transparent 70%); border-radius: 30px; pointer-events: none; z-index: -1; }
        .showcase-section { position: relative; }
        .showcase-section::before { content: ''; position: absolute; top: 0; left: 0; right: 0; bottom: 0; background: radial-gradient(circle at 20% 50%, rgba(255,255,255,0.05) 0%, transparent 50%); pointer-events: none; }

        /* ── MOCKUPS ── */
        .mockup-card { border-radius: 16px; overflow: hidden; border: 1px solid rgba(255,255,255,0.18); box-shadow: 0 30px 80px -15px rgba(0,0,0,0.5), 0 0 60px -20px rgba(25,118,210,0.15); background: #0f172a; transform: perspective(1000px) rotateY(-2deg) rotateX(1deg); transition: transform 0.4s; }
        .mockup-card:hover { transform: perspective(1000px) rotateY(0deg) rotateX(0deg) scale(1.02); }
        .mockup-chrome { display: flex; align-items: center; gap: 10px; padding: 8px 12px; background: #1e293b; border-bottom: 1px solid #334155; }
        .mockup-dots { display: flex; gap: 5px; }
        .mockup-dots span { width: 8px; height: 8px; border-radius: 50%; }
        .mockup-url { font-size: 10px; padding: 3px 10px; border-radius: 5px; font-weight: 600; font-family: monospace; }
        .mockup-body { padding: 14px; background: #0f172a; min-height: 200px; color: #e2e8f0; }
        .mockup-header-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
        .mockup-title-bar { height: 8px; width: 100px; border-radius: 4px; }
        .mockup-pill { font-size: 9px; font-weight: 700; padding: 3px 8px; border-radius: 10px; }
        .mockup-line { height: 6px; border-radius: 3px; background: #94a3b8; opacity: 0.2; }
        .mockup-line.short { width: 50%; margin-top: 4px; }

        .mockup-kanban { display: flex; gap: 8px; }
        .mockup-col { flex: 1; }
        .mockup-col-header { font-size: 9px; font-weight: 700; color: #94a3b8; margin-bottom: 6px; text-transform: uppercase; }
        .mockup-task-card { padding: 8px; background: #1e293b; border-radius: 6px; border-left: 3px solid; margin-bottom: 4px; }

        .mockup-chat-sidebar { width: 100px; border-right: 1px solid #334155; padding: 8px 6px; float: left; height: 180px; }
        .mockup-chat-ch { font-size: 10px; padding: 4px 6px; border-radius: 4px; color: #94a3b8; margin-bottom: 2px; font-weight: 500; }
        .mockup-chat-ch.active { background: rgba(25,118,210,0.15); color: #42A5F5; font-weight: 700; }
        .mockup-chat-main { margin-left: 108px; }
        .mockup-message { display: flex; gap: 8px; margin-bottom: 10px; }
        .mockup-avatar { width: 24px; height: 24px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 800; color: #fff; flex-shrink: 0; }
        .mockup-msg-header { display: flex; gap: 6px; align-items: baseline; }
        .mockup-msg-name { font-size: 11px; font-weight: 700; color: #f1f5f9; }
        .mockup-msg-time { font-size: 9px; color: #64748b; }
        .mockup-msg-text { font-size: 11px; color: #cbd5e1; margin-top: 2px; line-height: 1.4; }
        .mockup-input-bar { margin-top: 12px; padding: 8px 10px; border-radius: 6px; background: #1e293b; border: 1px solid #334155; font-size: 10px; color: #64748b; }

        .mockup-team-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
        .mockup-team-card { text-align: center; padding: 10px 6px; background: #1e293b; border-radius: 8px; }
        .mockup-team-avatar { width: 28px; height: 28px; border-radius: 50%; margin: 0 auto; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 800; color: #fff; }

        .mockup-stats-row { display: flex; gap: 6px; margin-bottom: 10px; }
        .mockup-stat { flex: 1; text-align: center; padding: 8px; background: #1e293b; border-radius: 8px; }
        .mockup-stat-label { font-size: 9px; color: #94a3b8; margin-top: 2px; }
        .mockup-chart { margin-bottom: 10px; border-radius: 8px; background: #1e293b; padding: 8px; }
        .mockup-bar-row { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
        .mockup-bar-label { font-size: 9px; color: #94a3b8; width: 60px; flex-shrink: 0; }
        .mockup-bar-track { flex: 1; height: 8px; background: #1e293b; border-radius: 4px; overflow: hidden; }
        .mockup-bar-fill { height: 100%; border-radius: 4px; transition: width 0.6s; }

        /* ── TESTIMONIALS ── */
        .testimonials-section { padding: clamp(60px,10vw,100px) clamp(16px,4vw,24px); background: var(--bg); }
        .section-container { max-width: 1100px; margin: 0 auto; }
        .section-container.narrow { max-width: 700px; }
        .section-eyebrow { font-size: 12px; font-weight: 800; color: #1976D2; text-transform: uppercase; letter-spacing: 0.12em; margin: 0 0 10px; text-align: center; }
        .section-title { font-size: clamp(24px,4vw,40px); font-weight: 800; letter-spacing: -0.03em; margin: 0 0 12px; color: var(--text); font-family: var(--font-display); text-align: center; line-height: 1.15; }
        .section-subtitle { font-size: clamp(14px,1.5vw,16px); color: var(--text3); text-align: center; margin: 0 auto 36px; max-width: 500px; line-height: 1.6; }
        .testimonials-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(260px, 100%), 1fr)); gap: 16px; }
        .testimonial-card { background: var(--bg2); border: 1px solid var(--border); border-radius: 16px; padding: clamp(20px,3vw,24px); display: flex; flex-direction: column; gap: 14px; }
        .testimonial-stars { display: flex; gap: 2px; }
        .testimonial-quote { font-size: 14px; line-height: 1.7; color: var(--text2); margin: 0; font-style: italic; flex: 1; }
        .testimonial-author { display: flex; align-items: center; gap: 10px; }
        .testimonial-avatar { width: 36px; height: 36px; border-radius: 50%; background: linear-gradient(135deg, #1976D2, #2196F3); display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 12px; color: #fff; flex-shrink: 0; }
        .testimonial-name { font-size: 13px; font-weight: 700; color: var(--text); }
        .testimonial-role { font-size: 11px; color: var(--text3); }

        /* ── PRODUCT TOUR ── */
        .video-section { padding: clamp(60px,10vw,100px) clamp(16px,4vw,24px); background: var(--bg2); }
        .product-tour { max-width: 800px; margin: 0 auto; position: relative; border-radius: 16px; overflow: hidden; box-shadow: 0 30px 80px -20px rgba(0,0,0,0.3), 0 0 0 1px rgba(25,118,210,0.15); }
        .tour-screen { background: #0f172a; border-radius: 16px; overflow: hidden; }
        .tour-screen-chrome { display: flex; align-items: center; gap: 10px; padding: 10px 14px; background: #1e293b; border-bottom: 1px solid #334155; }
        .tour-url { font-size: 10px; padding: 4px 12px; border-radius: 6px; background: #0f172a; color: #64748b; font-weight: 600; font-family: monospace; }
        .tour-viewport { min-height: 320px; padding: 16px; animation: tourFadeIn 0.5s ease; }
        @keyframes tourFadeIn { from { opacity: 0; transform: scale(0.98); } to { opacity: 1; transform: scale(1); } }
        .tour-info-bar { display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; background: #1e293b; border-top: 1px solid #334155; }
        .tour-info-left { display: flex; align-items: center; gap: 10px; }
        .tour-scene-num { font-size: 9px; font-weight: 800; color: #fff; padding: 3px 8px; border-radius: 6px; }
        .tour-scene-title { font-size: 12px; font-weight: 700; color: #e2e8f0; }
        .tour-scene-sub { font-size: 10px; color: #64748b; margin-top: 1px; }
        .tour-controls { display: flex; gap: 6px; align-items: center; }
        .tour-ctrl-btn { width: 28px; height: 28px; border-radius: 6px; background: #334155; border: none; color: #94a3b8; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: all 0.15s; }
        .tour-ctrl-btn:hover:not(:disabled) { background: #475569; color: #fff; }
        .tour-ctrl-btn:disabled { opacity: 0.3; cursor: default; }
        .tour-play-btn { width: 36px; height: 36px; border-radius: 50%; border: none; color: #fff; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: transform 0.2s; box-shadow: 0 4px 12px rgba(0,0,0,0.3); }
        .tour-play-btn:hover { transform: scale(1.1); }
        .tour-progress { display: flex; gap: 4px; padding: 8px 14px 12px; background: #1e293b; }
        .tour-dot { flex: 1; height: 3px; border-radius: 2px; background: #334155; border: none; padding: 0; cursor: pointer; overflow: hidden; position: relative; }
        .tour-dot-fill { height: 100%; width: 0; border-radius: 2px; background: var(--dot-color, #1976D2); }
        .tour-dot.done .tour-dot-fill { width: 100%; }
        @keyframes tourFill { from { width: 0; } to { width: 100%; } }

        .tour-overlay { position: absolute; inset: 0; background: linear-gradient(145deg, #0f172a 0%, rgba(25,118,210,0.3) 100%); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; cursor: pointer; z-index: 5; transition: opacity 0.3s; border-radius: 16px; }
        .tour-overlay:hover .tour-overlay-play { transform: scale(1.15); }
        .tour-overlay-play { width: 60px; height: 60px; border-radius: 50%; background: rgba(25,118,210,0.9); display: flex; align-items: center; justify-content: center; box-shadow: 0 8px 30px rgba(25,118,210,0.5); transition: transform 0.2s; }
        .tour-overlay-text { font-size: 14px; color: rgba(255,255,255,0.7); font-weight: 600; }

        /* ── Tour Scenes ── */
        .tour-intro { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 288px; gap: 16px; }
        .tour-logo-anim { width: 80px; height: 80px; border-radius: 50%; animation: tourPulse 2s ease-in-out infinite; }
        @keyframes tourPulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.08); } }
        .tour-intro-headline { font-size: clamp(20px,3vw,28px); font-weight: 800; color: #e2e8f0; letter-spacing: -0.03em; line-height: 1.15; text-align: center; }
        .tour-intro-sub { font-size: 12px; color: #64748b; font-weight: 600; margin-top: 4px; letter-spacing: 0.04em; text-align: center; }

        .tour-topbar { display: flex; align-items: center; gap: 8px; padding-bottom: 12px; border-bottom: 1px solid #1e293b; margin-bottom: 12px; }
        .tour-topbar-logo { width: 20px; height: 20px; border-radius: 6px; background: linear-gradient(135deg, #1976D2, #2196F3); }
        .tour-topbar-title { font-size: 12px; font-weight: 700; color: #e2e8f0; flex: 1; }
        .tour-topbar-avatar { width: 22px; height: 22px; border-radius: 50%; background: #1976D2; display: flex; align-items: center; justify-content: center; font-size: 9px; font-weight: 800; color: #fff; }
        .tour-pill { font-size: 9px; font-weight: 700; padding: 3px 8px; border-radius: 10px; }
        .tour-greeting { font-size: 16px; font-weight: 800; color: #e2e8f0; margin-bottom: 12px; }
        .tour-stat-row { display: flex; gap: 8px; margin-bottom: 12px; }
        .tour-stat-card { flex: 1; padding: 10px; border-radius: 10px; background: #1e293b; border: 1px solid #334155; text-align: center; }
        .tour-chart-row { display: flex; gap: 8px; }
        .tour-chart-box { flex: 1; padding: 10px; border-radius: 10px; background: #1e293b; border: 1px solid #334155; }
        .tour-insight { display: flex; align-items: center; gap: 6px; font-size: 10px; color: #94a3b8; padding: 4px 0; }

        .tour-kanban { display: flex; gap: 8px; overflow-x: auto; }
        .tour-kanban-col { flex: 1; min-width: 130px; }
        .tour-kanban-header { font-size: 10px; font-weight: 700; color: #94a3b8; margin-bottom: 6px; display: flex; align-items: center; gap: 5px; }
        .tour-kanban-dot { width: 6px; height: 6px; border-radius: 50%; }
        .tour-kanban-card { padding: 8px; background: #1e293b; border: 1px solid #334155; border-radius: 6px; margin-bottom: 4px; animation: tourSlideUp 0.4s ease both; }
        .tour-kanban-tag { font-size: 8px; font-weight: 700; padding: 1px 5px; border-radius: 4px; display: inline-block; margin-top: 4px; }
        @keyframes tourSlideUp { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }

        .tour-chat { display: flex; min-height: 288px; }
        .tour-chat-side { width: 120px; border-right: 1px solid #334155; padding: 10px 8px; flex-shrink: 0; }
        .tour-chat-channel { font-size: 10px; padding: 4px 6px; border-radius: 4px; color: #64748b; margin-bottom: 2px; font-weight: 500; cursor: default; display: flex; align-items: center; gap: 5px; }
        .tour-chat-channel.active { background: rgba(25,118,210,0.15); color: #42A5F5; font-weight: 700; }
        .tour-online-dot { width: 5px; height: 5px; border-radius: 50%; background: #2196F3; flex-shrink: 0; }
        .tour-chat-body { flex: 1; padding: 10px; display: flex; flex-direction: column; }
        .tour-chat-header { font-size: 13px; font-weight: 800; color: #e2e8f0; padding-bottom: 8px; border-bottom: 1px solid #334155; margin-bottom: 8px; }
        .tour-msg { display: flex; gap: 8px; margin-bottom: 10px; animation: tourSlideUp 0.4s ease both; }
        .tour-msg-avatar { width: 24px; height: 24px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 800; color: #fff; flex-shrink: 0; }
        .tour-msg-top { display: flex; gap: 6px; align-items: baseline; }
        .tour-msg-name { font-size: 11px; font-weight: 700; color: #e2e8f0; }
        .tour-msg-time { font-size: 9px; color: #475569; }
        .tour-msg-text { font-size: 11px; color: #94a3b8; margin-top: 2px; line-height: 1.4; }
        .tour-chat-input { margin-top: auto; padding: 8px 10px; border-radius: 6px; background: #1e293b; border: 1px solid #334155; font-size: 10px; color: #475569; display: flex; align-items: center; gap: 6px; }

        .tour-hr-tabs { display: flex; gap: 2px; margin-bottom: 12px; }
        .tour-hr-tab { font-size: 10px; font-weight: 600; color: #64748b; padding: 5px 10px; border-radius: 6px; cursor: default; }
        .tour-hr-tab.active { background: rgba(66,165,245,0.1); color: #42A5F5; font-weight: 700; }
        .tour-hr-grid { display: flex; flex-direction: column; gap: 4px; }
        .tour-hr-card { display: flex; align-items: center; gap: 10px; padding: 8px 10px; background: #1e293b; border: 1px solid #334155; border-radius: 8px; animation: tourSlideUp 0.3s ease both; }
        .tour-hr-avatar { width: 26px; height: 26px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 800; color: #fff; flex-shrink: 0; }
        .tour-hr-status { font-size: 8px; font-weight: 700; padding: 2px 6px; border-radius: 4px; }

        .tour-tools-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(80px, 1fr)); gap: 6px; padding: 8px 0; }
        .tour-tool-card { display: flex; flex-direction: column; align-items: center; gap: 5px; padding: 12px 6px; background: #1e293b; border: 1px solid #334155; border-radius: 10px; animation: tourSlideUp 0.3s ease both; transition: border-color 0.2s; }
        .tour-tool-card:hover { border-color: #475569; }
        .tour-tools-cta { font-size: 13px; font-weight: 700; color: #42A5F5; margin-top: 16px; text-align: center; }

        /* ── PRICING ── */
        .pricing-section { padding: clamp(60px,10vw,100px) clamp(16px,4vw,24px); background: var(--bg); }
        .pricing-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(260px, 100%), 1fr)); gap: 16px; align-items: stretch; }
        .pricing-card { background: var(--bg2); border: 1.5px solid var(--border); border-radius: 16px; padding: clamp(24px,3vw,32px); display: flex; flex-direction: column; position: relative; transition: all 0.3s; }
        .pricing-card:hover { transform: translateY(-4px); box-shadow: 0 12px 40px rgba(0,0,0,0.08); }
        .pricing-card.popular { border-color: #1976D2; transform: scale(1.02); box-shadow: 0 8px 40px rgba(25,118,210,0.2); }
        .pricing-badge { position: absolute; top: -12px; left: 50%; transform: translateX(-50%); background: linear-gradient(135deg, #1976D2, #2196F3); color: #fff; font-size: 10px; font-weight: 800; padding: 5px 16px; border-radius: 20px; text-transform: uppercase; letter-spacing: 0.08em; white-space: nowrap; }
        .pricing-name { font-size: 18px; font-weight: 800; color: var(--text); margin: 0 0 8px; font-family: var(--font-display); }
        .pricing-price { margin-bottom: 6px; }
        .pricing-amount { font-size: clamp(32px,4vw,40px); font-weight: 800; color: var(--text); letter-spacing: -0.03em; font-family: var(--font-display); }
        .pricing-period { font-size: 14px; color: var(--text3); font-weight: 600; }
        .pricing-desc { font-size: 13px; color: var(--text3); margin: 0 0 20px; }
        .pricing-features { list-style: none; padding: 0; margin: 0 0 24px; display: flex; flex-direction: column; gap: 8px; flex: 1; }
        .pricing-features li { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--text2); font-weight: 500; }
        .pricing-check { color: #1976D2; flex-shrink: 0; }
        .pricing-cta { width: 100%; padding: 12px; border-radius: 10px; background: var(--bg3); border: 1px solid var(--border); color: #1976D2; font-size: 14px; font-weight: 700; cursor: pointer; transition: all 0.2s; font-family: inherit; }
        .pricing-cta:hover { transform: translateY(-2px); }
        .pricing-cta.primary { background: linear-gradient(135deg, #1976D2, #2196F3); border-color: #1976D2; color: #fff; box-shadow: 0 8px 30px rgba(25,118,210,0.35); }

        /* ── FAQ ── */
        .faq-section { padding: clamp(60px,10vw,100px) clamp(16px,4vw,24px); background: var(--bg2); }
        .faq-list { display: flex; flex-direction: column; gap: 10px; }
        .faq-item { background: var(--bg); border: 1px solid var(--border); border-radius: 12px; overflow: hidden; transition: border-color 0.2s; }
        .faq-item.open { border-color: #1976D2; }
        .faq-question { width: 100%; display: flex; align-items: center; justify-content: space-between; padding: 16px 18px; background: none; border: none; cursor: pointer; text-align: left; gap: 12px; font-size: 15px; font-weight: 700; color: var(--text); font-family: inherit; }
        .faq-answer { overflow: hidden; transition: max-height 0.3s ease; }
        .faq-answer p { padding: 0 18px 16px; font-size: 14px; line-height: 1.65; color: var(--text2); margin: 0; }

        /* ── FINAL CTA ── */
        .final-cta { position: relative; padding: clamp(60px,10vw,120px) clamp(16px,4vw,24px); overflow: hidden; }
        .final-cta-bg { position: absolute; inset: 0; background: linear-gradient(145deg, #1976D2 0%, #1565C0 50%, #065f73 100%); }
        .final-cta-content { position: relative; z-index: 1; max-width: 600px; margin: 0 auto; text-align: center; }
        .final-cta h2 { font-size: clamp(24px,4vw,40px); font-weight: 800; color: #fff; letter-spacing: -0.03em; line-height: 1.1; margin: 0 0 14px; font-family: var(--font-display); }
        .final-cta p { font-size: clamp(14px,1.5vw,16px); color: rgba(255,255,255,0.75); margin: 0 0 32px; line-height: 1.6; }
        .final-cta-actions { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }
        .final-cta-btn-primary { padding: 14px 32px; border-radius: 12px; background: #fff; color: #1976D2; font-weight: 700; font-size: 15px; border: none; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; box-shadow: 0 8px 24px rgba(0,0,0,0.15); transition: transform 0.2s; font-family: inherit; }
        .final-cta-btn-primary:hover { transform: translateY(-3px); }
        .final-cta-btn-outline { padding: 14px 28px; border-radius: 12px; background: transparent; border: 1px solid rgba(255,255,255,0.3); color: #fff; font-weight: 700; font-size: 15px; cursor: pointer; transition: all 0.2s; font-family: inherit; }
        .final-cta-btn-outline:hover { border-color: #fff; background: rgba(255,255,255,0.1); }

        /* ── HOW IT WORKS ── */
        .hiw-section { padding: clamp(60px,10vw,100px) clamp(16px,4vw,24px); background: var(--bg); }
        .hiw-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(260px,100%), 1fr)); gap: 20px; margin-top: 40px; }
        .hiw-card { background: var(--bg2); border: 1px solid var(--border); border-radius: 16px; padding: clamp(24px,3vw,32px); text-align: center; position: relative; transition: all 0.3s; }
        .hiw-card:hover { transform: translateY(-4px); box-shadow: 0 12px 40px rgba(0,0,0,0.08); }
        .hiw-step { font-size: 48px; font-weight: 900; color: rgba(25,118,210,0.1); font-family: var(--font-display); line-height: 1; margin-bottom: 8px; }
        .hiw-icon { width: 48px; height: 48px; border-radius: 14px; background: rgba(25,118,210,0.1); display: flex; align-items: center; justify-content: center; margin: 0 auto 16px; color: #1976D2; }
        .hiw-title { font-size: 18px; font-weight: 800; color: var(--text); margin: 0 0 8px; font-family: var(--font-display); }
        .hiw-desc { font-size: 13px; color: var(--text3); line-height: 1.65; margin: 0; }

        /* ── TRUST BAR ── */
        .trust-section { padding: clamp(32px,5vw,48px) clamp(16px,4vw,24px); background: var(--bg2); border-top: 1px solid var(--border); border-bottom: 1px solid var(--border); }
        .trust-label { font-size: 11px; font-weight: 700; color: var(--text3); text-transform: uppercase; letter-spacing: 0.12em; margin: 0 0 20px; }
        .trust-logos { display: flex; align-items: center; justify-content: center; gap: clamp(24px,4vw,48px); flex-wrap: wrap; }
        .trust-logo { font-size: 15px; font-weight: 800; color: var(--text3); opacity: 0.5; letter-spacing: 0.02em; font-family: var(--font-display); }

        /* ── ANIMATIONS ── */
        @keyframes fadeUp { from { opacity: 0; transform: translateY(24px); } to { opacity: 1; transform: translateY(0); } }

        /* ── RESPONSIVE ── */
        .hero-br { display: block; }
        @media (max-width: 768px) {
          .hero-br { display: none; }
          .stat-divider { display: none; }
          .stats-inner { display: grid !important; grid-template-columns: repeat(2, 1fr); gap: 20px; }
          .showcase { flex-direction: column !important; }
          .showcase-visual { max-width: 100%; }
          .capabilities-grid { grid-template-columns: 1fr; gap: 32px; }
          .replace-grid { gap: 6px; }
          .hero-banner-img { border-radius: 12px; }
          .mockup-kanban { flex-direction: column; }
          .mockup-chat-sidebar { display: none; }
          .mockup-chat-main { margin-left: 0; }
          .tour-chat-side { display: none; }
          .tour-kanban { flex-wrap: wrap; }
          .tour-kanban-col { min-width: calc(50% - 4px); }
          .tour-stat-row { flex-wrap: wrap; }
          .tour-stat-card { min-width: calc(50% - 4px); }
          .tour-chart-row { flex-direction: column; }
          .tour-tools-grid { grid-template-columns: repeat(auto-fill, minmax(65px, 1fr)); }
          .tour-info-left .tour-scene-sub { display: none; }
          .footer-columns { gap: 20px; }
        }
        @media (max-width: 480px) {
          .hero-h1 { font-size: 32px; }
        }
      `}</style>
    </div>
  );
}
