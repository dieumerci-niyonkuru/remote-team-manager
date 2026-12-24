import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../store';
import Dashboard from './Dashboard';
import { Shield, Globe, MessageSquare, Video, BarChart2, Target, Check, Star, ArrowRight, Users, Layers, Sparkles, ChevronDown, Monitor, Cpu, Calendar, FileText, Briefcase, Heart, Headphones, Workflow, UserCheck, Clock, BookOpen, Rocket, TrendingUp, Play, Bot, Mic, LayoutDashboard, ClipboardList, Link2, Repeat, Server, Plug, Code, Kanban, Eye, Lightbulb, Handshake, Trophy, ShieldCheck } from 'lucide-react';

/* ═══════════════════════ DATA ═══════════════════════ */

const SHOWCASE_SECTIONS = [
  {
    eyebrow: 'Project Management',
    title: 'SHIP FASTER WITH AI-POWERED BOARDS',
    desc: 'Kanban boards, work plans and goal tracking, with an AI assistant that can help you plan and spot what is overdue. Assign tasks, track progress, and hit every deadline.',
    color: '#1976D2',
    bg: 'linear-gradient(135deg, #0c4a6e 0%, #1976D2 50%, #2196F3 100%)',
    textColor: '#fff',
    features: ['Drag & drop Kanban', 'Sprint velocity tracking', 'AI help with planning', 'Roadmap timeline'],
    shot: 'projects', shotSize: [1200, 852],
  },
  {
    eyebrow: 'Real-time Communication',
    title: 'CHAT, CALL & COLLABORATE LIKE YOU\'RE IN THE SAME ROOM',
    desc: 'Real-time messaging with threads, file sharing and link previews, plus video calls with screen sharing, live captions and recording. No more switching between apps.',
    color: '#1565C0',
    bg: 'linear-gradient(135deg, #0D47A1 0%, #1565C0 50%, #1976D2 100%)',
    textColor: '#fff',
    features: ['Threaded channels', 'Video calls & screen share', 'Typing indicators', 'Saved messages & bookmarks'],
    shot: 'chat', shotSize: [1200, 897],
  },
  {
    eyebrow: 'People Operations',
    title: 'EVERYTHING HR NEEDS, ALL IN ONE PLACE',
    desc: 'From hiring to payroll, benefits to performance reviews — manage your entire employee lifecycle. Interview pipeline, 360° feedback, leave tracking, and org charts built in.',
    color: '#2196F3',
    bg: 'linear-gradient(135deg, #0c4a6e 0%, #1976D2 50%, #42A5F5 100%)',
    textColor: '#fff',
    features: ['Interview pipeline', 'Payroll & benefits', '360° feedback', 'Leave & attendance'],
    shot: 'hr', shotSize: [1200, 846],
  },
  {
    eyebrow: 'Business Intelligence',
    title: 'INSIGHTS THAT DRIVE DECISIONS, NOT JUST DASHBOARDS',
    desc: 'Capacity planning, SLA monitoring, vendor management, and competitive analysis. Real-time analytics with AI-generated insights so you always know what\'s happening.',
    color: '#1976D2',
    bg: 'linear-gradient(135deg, #0f172a 0%, #0D47A1 50%, #1565C0 100%)',
    textColor: '#fff',
    features: ['Capacity planner', 'SLA compliance', 'Vendor risk tracking', 'Client health scores'],
    shot: 'analytics', shotSize: [1200, 738],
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

const MISSION_VISION = [
  { icon: Rocket, title: 'Our Mission', desc: 'To build reliable, intelligent software that helps distributed teams manage work, communicate, and grow — no matter where they are.' },
  { icon: Eye, title: 'Our Vision', desc: 'To become the one workspace every remote-first team reaches for, replacing a dozen disconnected tools with a single, unified platform.' },
];

const VALUES_ROW = [
  { icon: Lightbulb, title: 'Innovation', desc: 'We embrace new ideas and technologies.' },
  { icon: Handshake, title: 'Collaboration', desc: 'We grow stronger together.' },
  { icon: Trophy, title: 'Excellence', desc: 'We strive for the highest quality.' },
  { icon: Globe, title: 'Impact', desc: 'We create solutions that make a difference.' },
  { icon: ShieldCheck, title: 'Integrity', desc: 'We act with honesty and transparency.' },
];

// Plain facts about the product, nothing invented: the sidebar's tools,
// the roles a workspace member can have, the apps you can connect, and
// what it costs to start.
const STATS = [
  { label: 'Tools in one place', end: 47, suffix: '' },
  { label: 'Workspace roles', end: 4, suffix: '' },
  { label: 'Connected apps', end: 6, suffix: '' },
  { label: 'To get started', end: 0, prefix: '$', suffix: '' },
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


// The same names and prices as the Pricing page.
const PLANS = [
  { name: 'Free', price: '$0', period: '', popular: false },
  { name: 'Pro', price: '$12', period: '/user/mo', popular: true },
  { name: 'Enterprise', price: 'Custom', period: '', popular: false },
];

// What teams use RemoTeam for. These describe the product, not customers:
// there are no quotes, names or star ratings from people who never said them.
const USE_CASES = [
  { icon: MessageSquare, title: 'Daily teamwork', desc: 'Channels, direct messages, shared files and video calls keep a remote team talking in one place.', to: '/chat', cta: 'Open Chat' },
  { icon: Kanban, title: 'Projects and deadlines', desc: 'Boards, tasks, work plans and a deadlines view show who is doing what, and by when.', to: '/projects', cta: 'Open Projects' },
  { icon: UserCheck, title: 'People and hiring', desc: 'Employee records, time off, job posts and AI candidate screening. A person always makes the final decision.', to: '/hr', cta: 'Open Employees' },
  { icon: FileText, title: 'Clients and money', desc: 'Invoices, expenses, contracts and a help desk for the work you do for clients.', to: '/invoices', cta: 'Open Invoices' },
];

const FAQ = [
  { q: 'Is RemoTeam free to use?', a: 'Yes. You can create a workspace, invite your team and use every tool for free, with no card needed. Paid plans are not on sale yet.' },
  { q: 'Can I bring work over from other tools?', a: 'There is no automatic import yet. You can start from a ready-made template, invite people by email or with a join link, and connect Slack, GitHub, Notion or Google Drive from Connected Apps.' },
  { q: 'Is my data secure?', a: 'Each workspace is private to its members, and roles (Owner, Admin, Member and Guest) decide who can change what. Passwords are stored scrambled, never as plain text, and the site runs over HTTPS. Two-step sign-in is coming soon.' },
  { q: 'How many tools are included?', a: 'There are 47 tools in the sidebar, grouped into areas such as Communication, People, HR and Hiring, Finance, Knowledge, and Clients and Support. Every workspace can use all of them today.' },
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
        <figure className="showcase-shot">
          <img src={`/shots/${section.shot}-main.jpg`} alt={`${section.eyebrow} in RemoTeam, in a demo workspace`}
            width={section.shotSize[0]} height={section.shotSize[1]} loading="lazy" />
        </figure>
      </div>
    </div>
  );
}

function StatItem({ stat }) {
  const { count, ref } = useCountUp(stat.end);
  return (
    <div ref={ref} className="stat-item">
      <p className="stat-number">{stat.prefix}{count}{stat.suffix}</p>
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

// A step of the tour that shows a real screen, captured from a demo workspace
// with made-up people and projects.
const shotScene = (id, file, title, subtitle, color) => ({
  id, title, subtitle, color, flush: true,
  render: () => <img className="tour-shot" src={`/shots/${file}.jpg`} alt={`${title} in RemoTeam, in a demo workspace`} width={1600} height={1000} loading="lazy" />,
});

const TOUR_SCENES = [
  {
    id: 'intro',
    title: 'Welcome to RemoTeam',
    subtitle: '47 tools. One platform. Less switching.',
    color: '#1976D2',
    render: () => (
      <div className="tour-intro">
        <img src="/remoteteam-logo.png" alt="RemoTeam" className="tour-logo-anim" />
        <div className="tour-intro-text">
          <div className="tour-intro-headline">Your Entire Team,<br/>One <span style={{ color: '#1976D2' }}>Platform</span></div>
          <div className="tour-intro-sub">Projects · Chat · HR · Payroll · Analytics · 42 more</div>
        </div>
      </div>
    ),
  },
  shotScene('dashboard', 'dashboard', 'Dashboard', 'Your day at a glance: open tasks, what is due soon, and progress.', '#1976D2'),
  shotScene('projects', 'projects', 'Projects', 'Every project with its tasks, progress and the people on it.', '#2196F3'),
  shotScene('tasks', 'tasks', 'Tasks', 'All tasks in one list, with project, due date, priority and status.', '#1565C0'),
  shotScene('chat', 'chat', 'Chat', 'Channels, direct messages, threads, pins, files and links.', '#1976D2'),
  shotScene('call', 'call', 'Video calls', 'Share your screen, draw on it together, with live captions and recording.', '#0D47A1'),
  shotScene('calendar', 'calendar', 'Calendar', 'Meetings, events and task deadlines, with who is on each one.', '#2196F3'),
  shotScene('time-tracker', 'time-tracker', 'Time tracker', 'Time your work, set your own goals, and see where the week went.', '#1565C0'),
  shotScene('team', 'team', 'Team', 'Who is around, what they do, and what they are working on.', '#42A5F5'),
  shotScene('analytics', 'analytics', 'Analytics', 'Progress, workload and risks across the whole workspace.', '#1976D2'),
  {
    id: 'tools',
    title: '47 Built-in Tools',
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
          <div className="mockup-dots"><span style={{ background: '#1976D2' }} /><span style={{ background: '#42A5F5' }} /><span style={{ background: '#90CAF9' }} /></div>
          <div className="tour-url">remoteam.app/{scene.id === 'intro' ? '' : scene.id}</div>
        </div>
        <div className={`tour-viewport${scene.flush ? ' flush' : ''}`} key={sceneIdx}>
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
        <div className="hero-photo-bg" aria-hidden="true">
          <img src="/hero-bg.png" alt="" className="hero-photo-bg-img" />
          <div className="hero-photo-bg-fade" />
        </div>
        <div className="hero-content">
          <div className="hero-badge">
            <span className="hero-badge-dot" />
            <span>47 built-in tools — free to start</span>
          </div>
          <h1 className="hero-h1">
            Your Entire Team,<br className="hero-br" /> One{' '}
            <span className="hero-gradient-text">Platform</span>
          </h1>
          <p className="hero-sub">
            Projects, chat, HR, payroll, analytics and 42 more tools, together in one workspace.
            Built for teams that move fast across any distance.
          </p>
          <div className="hero-actions">
            <button onClick={() => navigate('/register')} className="hero-cta-primary">
              Start Free <ArrowRight size={16} />
            </button>
          </div>
          <p className="hero-footnote">Free to start. No card needed.</p>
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

      {/* ═══ MISSION & VISION ═══ */}
      <section className="mv-section">
        <div className="section-container">
          <div className="mv-grid">
            {MISSION_VISION.map(m => (
              <div key={m.title} className="mv-card">
                <div className="mv-icon-wrap"><m.icon size={24} /></div>
                <h3 className="mv-title">{m.title}</h3>
                <p className="mv-desc">{m.desc}</p>
                <div className="mv-underline" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ VALUES ═══ */}
      <section className="values-section">
        <div className="section-container" style={{ textAlign: 'center' }}>
          <h2 className="values-heading"><span className="values-dash" />Our Values<span className="values-dash" /></h2>
          <p className="section-subtitle">The principles that guide everything we do.</p>
          <div className="values-grid">
            {VALUES_ROW.map(v => (
              <div key={v.title} className="values-card">
                <div className="values-icon-wrap"><v.icon size={22} /></div>
                <h3 className="values-title">{v.title}</h3>
                <p className="values-desc">{v.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ PLATFORM CAPABILITIES ═══ */}
      <section className="capabilities-section">
        <div className="section-container">
          <h2 className="values-heading"><span className="values-dash" />Platform Capabilities<span className="values-dash" /></h2>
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


      {/* ═══ SHOWCASE SECTIONS ═══ */}
      {SHOWCASE_SECTIONS.map((section, i) => (
        <section key={section.eyebrow} className="showcase-section" style={{ background: section.bg }}>
          <ShowcaseSection section={section} index={i} />
        </section>
      ))}

      {/* ═══ TESTIMONIALS ═══ */}
      <section className="testimonials-section">
        <div className="section-container">
          <h2 className="values-heading"><span className="values-dash" />What teams use RemoTeam for<span className="values-dash" /></h2>
          <p className="section-subtitle">One workspace for the everyday work of a remote team.</p>
          <div className="testimonials-grid">
            {USE_CASES.map(u => (
              <Link key={u.title} to={u.to} className="usecase-card" data-usecase>
                <div className="usecase-icon"><u.icon size={20} /></div>
                <h3 className="usecase-title">{u.title}</h3>
                <p className="usecase-desc">{u.desc}</p>
                <span className="usecase-link">{u.cta} <ArrowRight size={13} /></span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ INTERACTIVE PRODUCT TOUR ═══ */}
      <section className="video-section">
        <div className="section-container" style={{ textAlign: 'center' }}>
          <h2 className="values-heading"><span className="values-dash" />Watch how teams use RemoTeam<span className="values-dash" /></h2>
          <p className="section-subtitle">Real screens from a demo workspace. Press play, or pick a step.</p>
          <ProductTour />
        </div>
      </section>

      {/* ═══ HOW IT WORKS ═══ */}
      <section className="hiw-section">
        <div className="section-container">
          <h2 className="values-heading"><span className="values-dash" />Get started in 3 steps<span className="values-dash" /></h2>
          <div className="hiw-grid">
            {[
              { step: '01', title: 'Create Your Workspace', desc: 'Sign up free in a minute. Invite your team by email or with a join link. No card needed.', icon: Rocket },
              { step: '02', title: 'Set Up Your Work', desc: 'Start from a template or from scratch: projects, channels and work plans, with 47 built-in tools.', icon: Layers },
              { step: '03', title: 'Work Together', desc: 'Track tasks on boards, chat in real time, meet on video and keep notes, all in one place.', icon: TrendingUp },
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

      {/* ═══ PRICING ═══ */}
      <section className="pricing-section">
        <div className="section-container">
          <h2 className="values-heading"><span className="values-dash" />Start free, scale as you grow<span className="values-dash" /></h2>
          <p className="section-subtitle">Free to use today. Paid plans are not on sale yet; these are the prices we plan to charge.</p>
          <div className="pricing-teaser-row">
            {PLANS.map(p => (
              <div key={p.name} className={`pricing-teaser-chip ${p.popular ? 'popular' : ''}`}>
                {p.popular && <div className="pricing-badge">Best for growing teams</div>}
                <span className="pricing-teaser-name">{p.name}</span>
                <span className="pricing-teaser-price">{p.price}{p.period && <small>{p.period}</small>}</span>
              </div>
            ))}
          </div>
          <Link to="/pricing" className="pricing-teaser-link">
            See full pricing & features <ArrowRight size={14} />
          </Link>
        </div>
      </section>

      {/* ═══ FAQ ═══ */}
      <section className="faq-section">
        <div className="section-container narrow">
          <h2 className="values-heading"><span className="values-dash" />Common questions<span className="values-dash" /></h2>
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
          <p>Create a workspace and invite your team. It's free to start.</p>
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
        .hero { position: relative; padding: clamp(60px,8vh,100px) clamp(16px,4vw,24px) clamp(60px,8vw,100px); display: flex; flex-direction: column; align-items: center; overflow: hidden; min-height: 520px; }
        .hero-photo-bg { position: absolute; inset: 0; z-index: 0; pointer-events: none; }
        .hero-photo-bg-img { width: 100%; height: 100%; object-fit: cover; object-position: center 30%; }
        .hero-photo-bg-fade { position: absolute; inset: 0; background: linear-gradient(180deg, transparent 0%, transparent 40%, rgba(255,255,255,0.6) 70%, var(--bg) 100%); }
        [data-theme="dark"] .hero-photo-bg-fade { background: linear-gradient(180deg, rgba(15,23,42,0.2) 0%, rgba(15,23,42,0.15) 40%, rgba(15,23,42,0.7) 70%, var(--bg) 100%); }
        .hero-content { position: relative; z-index: 1; max-width: 700px; text-align: center; margin-bottom: clamp(40px,6vw,64px); }
        .hero-badge { display: inline-flex; align-items: center; gap: 8px; background: rgba(255,255,255,0.85); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); border: 1px solid rgba(255,255,255,0.5); border-radius: 24px; padding: 6px 18px; margin-bottom: clamp(20px,3vw,32px); animation: fadeUp 0.8s cubic-bezier(0.4,0,0.2,1) both; box-shadow: 0 4px 16px rgba(0,0,0,0.08); }
        .hero-badge span:last-child { font-size: 13px; font-weight: 700; color: #0D47A1; }
        .hero-badge-dot { width: 7px; height: 7px; border-radius: 50%; background: #1976D2; }
        .hero-h1 { font-size: clamp(36px,7vw,72px); font-weight: 800; letter-spacing: -0.04em; line-height: 1.05; margin: 0 0 20px; font-family: var(--font-display); animation: fadeUp 0.8s 0.1s both; color: #0D2137; text-shadow: 0 2px 20px rgba(255,255,255,0.5); }
        .hero-gradient-text { background: linear-gradient(135deg, #1565C0, #1976D2, #2196F3); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; }
        .hero-sub { font-size: clamp(15px,2vw,18px); line-height: 1.65; color: #1a3a5c; max-width: 560px; margin: 0 auto clamp(24px,3vw,32px); animation: fadeUp 0.8s 0.2s both; text-shadow: 0 1px 8px rgba(255,255,255,0.6); }
        .hero-actions { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; animation: fadeUp 0.8s 0.3s both; }
        .hero-cta-primary { padding: 12px 28px; border-radius: 6px; background: #1565C0; color: #fff; font-weight: 700; font-size: 15px; border: 1px solid #1565C0; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; transition: background 0.15s; font-family: inherit; }
        .hero-cta-primary:hover { background: #0d47a1; }
        .hero-footnote { font-size: 12px; color: #3a5a7c; margin-top: 16px; animation: fadeUp 0.8s 0.4s both; text-shadow: 0 1px 4px rgba(255,255,255,0.5); }
        [data-theme="dark"] .hero-h1 { color: #fff; text-shadow: 0 2px 20px rgba(0,0,0,0.5); }
        [data-theme="dark"] .hero-sub { color: rgba(255,255,255,0.85); text-shadow: 0 1px 8px rgba(0,0,0,0.4); }
        [data-theme="dark"] .hero-footnote { color: rgba(255,255,255,0.6); text-shadow: none; }
        [data-theme="dark"] .hero-badge { background: rgba(15,23,42,0.75); border-color: rgba(255,255,255,0.15); }
        [data-theme="dark"] .hero-badge span:last-child { color: #42A5F5; }

        /* ── HERO CANVAS ── */
        .hero-canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 0; }

        /* ── HERO PREVIEW ── */
        .hero-preview { position: relative; z-index: 1; max-width: 1060px; width: 100%; animation: fadeUp 1s 0.5s both; }
        .hero-banner-img { width: 100%; border-radius: 10px; border: 1px solid var(--border); box-shadow: 0 16px 40px -12px rgba(0,0,0,0.15); display: block; }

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
        .capabilities-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: clamp(24px,4vw,48px);
          margin-top: clamp(28px,4vw,40px);
        }
        .capabilities-col { text-align: center; }
        .capabilities-col-title {
          font-size: 13px;
          font-weight: 700;
          color: #1976D2;
          text-transform: uppercase;
          margin: 0 0 24px;
          letter-spacing: 0.08em;
        }
        .capabilities-items {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 20px;
        }
        .capabilities-item {
          display: flex;
          align-items: center;
          justify-content: center;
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


        /* ── SHOWCASE ── */
        .showcase-section { padding: clamp(80px,12vw,140px) clamp(16px,4vw,24px); overflow: hidden; position: relative; }
        .showcase { max-width: 1240px; margin: 0 auto; display: flex; align-items: center; gap: clamp(40px,6vw,100px); }
        .showcase.reversed { flex-direction: row-reverse; }
        .showcase-text { flex: 1; min-width: 280px; }
        .showcase-eyebrow { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.15em; margin: 0 0 14px; }
        .showcase-title { font-size: clamp(28px,5vw,52px); font-weight: 900; letter-spacing: -0.03em; line-height: 1.05; margin: 0 0 20px; font-family: var(--font-display); text-transform: uppercase; }
        .showcase-desc { font-size: clamp(14px,1.5vw,17px); line-height: 1.7; margin: 0 0 24px; }
        .showcase-features { list-style: none; padding: 0; margin: 0 0 24px; display: flex; flex-direction: column; gap: 10px; }
        .showcase-features li { display: flex; align-items: center; gap: 10px; font-size: 14px; font-weight: 600; }
        .showcase-check { width: 24px; height: 24px; border-radius: 7px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; border: 1px solid; }
        .showcase-cta { display: inline-flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 700; text-decoration: none; padding: 10px 20px; border-radius: 10px; border: 1px solid; transition: all 0.2s; }
        .showcase-cta:hover { transform: translateX(4px); background: rgba(255,255,255,0.15) !important; }
        .showcase-visual { flex: 1.5; min-width: 300px; max-width: 720px; position: relative; }

        /* ── REAL SCREENS ── */
        .mockup-dots { display: flex; gap: 5px; }
        .mockup-dots span { width: 8px; height: 8px; border-radius: 50%; }
        .showcase-shot { margin: 0; border-radius: 12px; overflow: hidden; background: #fff; border: 1px solid rgba(255,255,255,0.35); box-shadow: 0 24px 48px -16px rgba(4,20,48,0.55); }
        .showcase-shot img { display: block; width: 100%; height: auto; }
        .tour-viewport.flush { padding: 0; min-height: 0; background: #fff; }
        .tour-shot { display: block; width: 100%; height: auto; }

        /* ── TESTIMONIALS ── */
        .testimonials-section { padding: clamp(60px,10vw,100px) clamp(16px,4vw,24px); background: var(--bg); }
        .section-container { max-width: 1100px; margin: 0 auto; }
        .section-container.narrow { max-width: 700px; }
        .section-subtitle { font-size: clamp(14px,1.5vw,16px); color: var(--text3); text-align: center; margin: 0 auto 36px; max-width: 500px; line-height: 1.6; }

        /* ── MISSION & VISION ── */
        .mv-section { padding: clamp(40px,6vw,64px) clamp(16px,4vw,24px); }
        .mv-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: clamp(16px,2.5vw,24px); }
        .mv-card { background: var(--bg-card); border: 1px solid var(--border); border-radius: 16px; padding: clamp(24px,3vw,32px); text-align: left; }
        .mv-icon-wrap { width: 52px; height: 52px; border-radius: 50%; background: rgba(25,118,210,0.1); color: #1976D2; display: flex; align-items: center; justify-content: center; margin-bottom: 18px; }
        .mv-title { font-size: clamp(18px,2.2vw,22px); font-weight: 800; color: var(--text); margin: 0 0 10px; }
        .mv-desc { font-size: 14px; color: var(--text3); line-height: 1.7; margin: 0 0 18px; }
        .mv-underline { width: 48px; height: 3px; border-radius: 2px; background: linear-gradient(90deg, #1565C0, #1976D2); }
        @media (max-width: 768px) { .mv-grid { grid-template-columns: 1fr; } }

        /* ── VALUES ── */
        .values-section { padding: clamp(40px,6vw,64px) clamp(16px,4vw,24px); background: var(--bg2); border-top: 1px solid var(--border); border-bottom: 1px solid var(--border); }
        .values-heading { font-size: clamp(22px,3.2vw,30px); font-weight: 800; color: var(--text); margin: 0 0 10px; display: flex; align-items: center; justify-content: center; gap: 16px; letter-spacing: -0.02em; }
        .values-dash { width: 36px; height: 2px; background: #1976D2; border-radius: 2px; }
        .values-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: clamp(14px,2vw,20px); margin-top: clamp(24px,3vw,36px); }
        .values-card { background: var(--bg-card); border: 1px solid var(--border); border-radius: 14px; padding: clamp(18px,2.5vw,24px) 14px; text-align: center; }
        .values-icon-wrap { width: 56px; height: 56px; border-radius: 50%; background: rgba(25,118,210,0.1); color: #1976D2; display: flex; align-items: center; justify-content: center; margin: 0 auto 14px; }
        .values-title { font-size: 15px; font-weight: 800; color: var(--text); margin: 0 0 6px; }
        .values-desc { font-size: 12.5px; color: var(--text3); line-height: 1.5; margin: 0; }
        @media (max-width: 900px) { .values-grid { grid-template-columns: repeat(3, 1fr); } }
        @media (max-width: 560px) { .values-grid { grid-template-columns: repeat(2, 1fr); } }
        .testimonials-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(260px, 100%), 1fr)); gap: 16px; }
        .testimonial-card { background: var(--bg2); border: 1px solid var(--border); border-radius: 16px; padding: clamp(20px,3vw,24px); display: flex; flex-direction: column; gap: 14px; }
        .testimonial-stars { display: flex; gap: 2px; }
        .testimonial-quote { font-size: 14px; line-height: 1.7; color: var(--text2); margin: 0; font-style: italic; flex: 1; }
        .testimonial-author { display: flex; align-items: center; gap: 10px; }
        .testimonial-avatar { width: 36px; height: 36px; border-radius: 50%; background: linear-gradient(135deg, #1976D2, #2196F3); display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 12px; color: #fff; flex-shrink: 0; }
        .testimonial-name { font-size: 13px; font-weight: 700; color: var(--text); }
        .testimonial-role { font-size: 11px; color: var(--text3); }
        .usecase-card { background: var(--bg2); border: 1px solid var(--border); border-radius: 16px; padding: clamp(20px,3vw,24px); display: flex; flex-direction: column; gap: 10px; text-align: left; text-decoration: none; color: inherit; transition: border-color .15s, transform .15s; }
        .usecase-card:hover, .usecase-card:focus-visible { border-color: #42A5F5; transform: translateY(-2px); }
        .usecase-icon { width: 44px; height: 44px; border-radius: 12px; background: rgba(25,118,210,0.1); color: #1976D2; display: flex; align-items: center; justify-content: center; }
        .usecase-title { font-size: 16px; font-weight: 800; color: var(--text); margin: 0; }
        .usecase-desc { font-size: 13.5px; line-height: 1.65; color: var(--text2); margin: 0; flex: 1; }
        .usecase-link { display: inline-flex; align-items: center; gap: 4px; font-size: 12.5px; font-weight: 700; color: #1976D2; }

        /* ── PRODUCT TOUR ── */
        .video-section { padding: clamp(60px,10vw,100px) clamp(16px,4vw,24px); background: var(--bg2); }
        .product-tour { max-width: 1100px; margin: 0 auto; position: relative; border-radius: 10px; overflow: hidden; border: 1px solid var(--border); }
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
        .tour-play-btn { width: 36px; height: 36px; border-radius: 50%; border: none; color: #fff; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: transform 0.2s; }
        .tour-play-btn:hover { transform: scale(1.1); }
        .tour-progress { display: flex; gap: 4px; padding: 8px 14px 12px; background: #1e293b; }
        .tour-dot { flex: 1; height: 3px; min-height: 0; border-radius: 2px; background: #334155; border: none; padding: 0; cursor: pointer; overflow: hidden; position: relative; }
        .tour-dot-fill { height: 100%; width: 0; border-radius: 2px; background: var(--dot-color, #1976D2); }
        .tour-dot.done .tour-dot-fill { width: 100%; }
        @keyframes tourFill { from { width: 0; } to { width: 100%; } }

        .tour-overlay { position: absolute; inset: 0; background: linear-gradient(145deg, #0f172a 0%, rgba(25,118,210,0.3) 100%); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; cursor: pointer; z-index: 5; transition: opacity 0.3s; border-radius: 16px; }
        .tour-overlay:hover .tour-overlay-play { transform: scale(1.15); }
        .tour-overlay-play { width: 60px; height: 60px; border-radius: 50%; background: rgba(25,118,210,0.9); display: flex; align-items: center; justify-content: center; transition: transform 0.2s; }
        .tour-overlay-text { font-size: 14px; color: rgba(255,255,255,0.7); font-weight: 600; }

        /* ── Tour Scenes ── */
        .tour-intro { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 288px; gap: 16px; }
        .tour-logo-anim { width: 80px; height: 80px; border-radius: 50%; animation: tourPulse 2s ease-in-out infinite; }
        @keyframes tourPulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.08); } }
        .tour-intro-headline { font-size: clamp(20px,3vw,28px); font-weight: 800; color: #e2e8f0; letter-spacing: -0.03em; line-height: 1.15; text-align: center; }
        .tour-intro-sub { font-size: 12px; color: #64748b; font-weight: 600; margin-top: 4px; letter-spacing: 0.04em; text-align: center; }


        @keyframes tourSlideUp { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }



        .tour-tools-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(80px, 1fr)); gap: 6px; padding: 8px 0; }
        .tour-tool-card { display: flex; flex-direction: column; align-items: center; gap: 5px; padding: 12px 6px; background: #1e293b; border: 1px solid #334155; border-radius: 10px; animation: tourSlideUp 0.3s ease both; transition: border-color 0.2s; }
        .tour-tool-card:hover { border-color: #475569; }
        .tour-tools-cta { font-size: 13px; font-weight: 700; color: #42A5F5; margin-top: 16px; text-align: center; }

        /* ── PRICING ── */
        .pricing-section { padding: clamp(60px,10vw,100px) clamp(16px,4vw,24px); background: var(--bg); }
        .pricing-teaser-row { display: flex; flex-wrap: wrap; justify-content: center; gap: 16px; margin: clamp(24px,3vw,36px) 0 28px; }
        .pricing-teaser-chip { position: relative; display: flex; flex-direction: column; align-items: center; gap: 4px; background: var(--bg2); border: 1px solid var(--border); border-radius: 10px; padding: 20px 28px; min-width: 140px; transition: border-color 0.2s; }
        .pricing-teaser-chip.popular { border-color: #1565C0; border-width: 2px; }
        .pricing-badge { position: absolute; top: -12px; left: 50%; transform: translateX(-50%); background: #1565C0; color: #fff; font-size: 10px; font-weight: 800; padding: 5px 16px; border-radius: 4px; text-transform: uppercase; letter-spacing: 0.08em; white-space: nowrap; }
        .pricing-teaser-name { font-size: 13px; font-weight: 700; color: var(--text3); text-transform: uppercase; letter-spacing: 0.06em; }
        .pricing-teaser-price { font-size: clamp(22px,3vw,28px); font-weight: 800; color: var(--text); letter-spacing: -0.02em; font-family: var(--font-display); }
        .pricing-teaser-price small { font-size: 13px; font-weight: 600; color: var(--text3); margin-left: 2px; }
        .pricing-teaser-link { display: flex; align-items: center; justify-content: center; gap: 6px; width: fit-content; margin: 0 auto; color: #1565C0; font-size: 14px; font-weight: 700; text-decoration: none; }
        .pricing-teaser-link:hover { text-decoration: underline; }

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
        .final-cta-bg { position: absolute; inset: 0; background: #1565C0; }
        .final-cta-content { position: relative; z-index: 1; max-width: 600px; margin: 0 auto; text-align: center; }
        .final-cta h2 { font-size: clamp(24px,4vw,40px); font-weight: 800; color: #fff; letter-spacing: -0.03em; line-height: 1.1; margin: 0 0 14px; font-family: var(--font-display); }
        .final-cta p { font-size: clamp(14px,1.5vw,16px); color: rgba(255,255,255,0.75); margin: 0 0 32px; line-height: 1.6; }
        .final-cta-actions { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }
        .final-cta-btn-primary { padding: 12px 28px; border-radius: 6px; background: #fff; color: #1565C0; font-weight: 700; font-size: 15px; border: 1px solid #fff; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; transition: background 0.15s; font-family: inherit; }
        .final-cta-btn-primary:hover { background: rgba(255,255,255,0.9); }
        .final-cta-btn-outline { padding: 12px 28px; border-radius: 6px; background: transparent; border: 1px solid rgba(255,255,255,0.4); color: #fff; font-weight: 700; font-size: 15px; cursor: pointer; transition: all 0.15s; font-family: inherit; }
        .final-cta-btn-outline:hover { border-color: #fff; background: rgba(255,255,255,0.1); }

        /* ── HOW IT WORKS ── */
        .hiw-section { padding: clamp(60px,10vw,100px) clamp(16px,4vw,24px); background: var(--bg); }
        .hiw-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(260px,100%), 1fr)); gap: 1px; margin-top: 40px; background: var(--border); border: 1px solid var(--border); border-radius: 10px; overflow: hidden; }
        .hiw-card { background: var(--bg2); border: none; border-radius: 0; padding: clamp(24px,3vw,32px); text-align: center; position: relative; transition: background 0.15s; }
        .hiw-card:hover { background: var(--bg3); }
        .hiw-step { font-size: 48px; font-weight: 900; color: rgba(25,118,210,0.1); font-family: var(--font-display); line-height: 1; margin-bottom: 8px; }
        .hiw-icon { width: 48px; height: 48px; border-radius: 14px; background: rgba(25,118,210,0.1); display: flex; align-items: center; justify-content: center; margin: 0 auto 16px; color: #1976D2; }
        .hiw-title { font-size: 18px; font-weight: 800; color: var(--text); margin: 0 0 8px; font-family: var(--font-display); }
        .hiw-desc { font-size: 13px; color: var(--text3); line-height: 1.65; margin: 0; }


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
          .hero-banner-img { border-radius: 12px; }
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
