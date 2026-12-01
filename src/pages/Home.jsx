import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../store';
import Dashboard from './Dashboard';
import {
  Zap, Shield, Globe, MessageSquare, Video, BarChart2, Target,
  Check, Star, ArrowRight, Users, Layers, Sparkles,
  ChevronDown, Monitor, Lock, Cpu, Calendar, FileText
} from 'lucide-react';

const FEATURES = [
  { icon: <Zap size={22} />, title: 'Real-time Collaboration', desc: 'WebSocket-powered boards and live cursors keep every team member in sync, anywhere.', color: '#0891b2' },
  { icon: <Target size={22} />, title: 'AI Task Intelligence', desc: 'AI prioritises, assigns, and surfaces the work that matters before it becomes a blocker.', color: '#06b6d4' },
  { icon: <MessageSquare size={22} />, title: 'Enterprise Chat', desc: 'Threaded channels, typing indicators, bookmarks, and saved messages — all in one inbox.', color: '#10b981' },
  { icon: <Video size={22} />, title: 'Video Meetings', desc: 'HD video calls with screen sharing, layout toggle, call timer, and invite links.', color: '#f59e0b' },
  { icon: <Shield size={22} />, title: 'OKR & Goal Tracking', desc: 'Cascade objectives to every task and watch progress build in real time.', color: '#3b82f6' },
  { icon: <BarChart2 size={22} />, title: 'Advanced Analytics', desc: 'Sprint velocity, burnout detection, time insights, and forecasting built in.', color: '#ef4444' },
  { icon: <Layers size={22} />, title: 'Interactive Whiteboard', desc: 'Draw, sketch, and diagram together. Shapes, text, colors, and multiple boards.', color: '#8b5cf6' },
  { icon: <Globe size={22} />, title: 'Time Tracker & Polls', desc: 'Built-in time tracking with reports, plus team polls with anonymous voting.', color: '#ec4899' },
];

const CAPABILITIES = [
  { icon: <Monitor size={18} />, label: 'Kanban Boards' },
  { icon: <Calendar size={18} />, label: 'Gantt & Schedule' },
  { icon: <FileText size={18} />, label: 'Wiki & Docs' },
  { icon: <Lock size={18} />, label: 'Role-based Access' },
  { icon: <Cpu size={18} />, label: 'AI Assistant' },
  { icon: <Globe size={18} />, label: '3 Languages' },
  { icon: <Layers size={18} />, label: 'Whiteboard' },
  { icon: <Star size={18} />, label: 'Kudos & Leaderboard' },
  { icon: <Sparkles size={18} />, label: 'Pomodoro Timer' },
  { icon: <Users size={18} />, label: 'Team Pulse & Retro' },
  { icon: <Target size={18} />, label: 'Product Roadmap' },
  { icon: <FileText size={18} />, label: 'Surveys & Feedback' },
  { icon: <Zap size={18} />, label: 'Team Changelog' },
  { icon: <Lock size={18} />, label: 'Expense Tracker' },
  { icon: <FileText size={18} />, label: 'Meeting Notes' },
  { icon: <Calendar size={18} />, label: 'Daily Planner' },
  { icon: <Shield size={18} />, label: 'Incident Tracker' },
  { icon: <Target size={18} />, label: 'Goals & Habits' },
  { icon: <Monitor size={18} />, label: 'Status Page' },
  { icon: <Layers size={18} />, label: 'Learning Paths' },
  { icon: <Cpu size={18} />, label: 'Code Snippets' },
  { icon: <Lock size={18} />, label: 'Decision Log' },
  { icon: <Shield size={18} />, label: 'Risk Register' },
  { icon: <FileText size={18} />, label: 'SOPs' },
  { icon: <Zap size={18} />, label: 'Sprint Planning' },
  { icon: <Users size={18} />, label: 'Team Health' },
  { icon: <Star size={18} />, label: 'Invoices' },
  { icon: <Globe size={18} />, label: 'Mood Board' },
  { icon: <Shield size={18} />, label: 'Contracts' },
  { icon: <Cpu size={18} />, label: 'Runbooks' },
  { icon: <Target size={18} />, label: 'Competitive Analysis' },
  { icon: <Layers size={18} />, label: 'Asset Inventory' },
  { icon: <Calendar size={18} />, label: 'Leave Tracker' },
  { icon: <Users size={18} />, label: '360° Feedback' },
  { icon: <Layers size={18} />, label: 'Org Chart' },
  { icon: <Star size={18} />, label: 'Brand Kit' },
  { icon: <Users size={18} />, label: 'Team Directory' },
  { icon: <Globe size={18} />, label: 'Travel Planner' },
  { icon: <Lock size={18} />, label: 'Payroll' },
  { icon: <Cpu size={18} />, label: 'API Playground' },
  { icon: <Layers size={18} />, label: 'Knowledge Graph' },
  { icon: <FileText size={18} />, label: 'Data Export Center' },
  { icon: <Globe size={18} />, label: 'Client Portal' },
  { icon: <Layers size={18} />, label: 'Capacity Planner' },
  { icon: <Globe size={18} />, label: 'Vendor Management' },
  { icon: <FileText size={18} />, label: 'Document Templates' },
  { icon: <Target size={18} />, label: 'Proposal Builder' },
  { icon: <Shield size={18} />, label: 'SLA Monitor' },
  { icon: <Users size={18} />, label: 'Interview Pipeline' },
  { icon: <FileText size={18} />, label: 'Form Builder' },
  { icon: <Shield size={18} />, label: 'Service Desk' },
  { icon: <Globe size={18} />, label: 'Benefits Dashboard' },
];

const STEPS = [
  { num: '01', icon: <Users size={24} />, title: 'Create your workspace', desc: 'Sign up in seconds and set up your team\'s workspace with a name and description.' },
  { num: '02', icon: <Layers size={24} />, title: 'Invite & organise', desc: 'Add team members by email, create projects, and configure roles and workflows.' },
  { num: '03', icon: <Sparkles size={24} />, title: 'Ship faster with AI', desc: 'Let AI prioritise work, surface blockers, and keep everyone moving toward every deadline.' },
];

const STATS = [
  { label: 'Teams worldwide', end: 500, suffix: '+' },
  { label: 'Tasks completed', end: 50, suffix: 'K+' },
  { label: 'Built-in features', end: 115, suffix: '+' },
  { label: 'Uptime SLA', end: 99.9, suffix: '%' },
];

const PLANS = [
  { name: 'Starter', price: '$0', period: '/mo', desc: 'Perfect for small teams getting started.', features: ['Up to 5 members', '3 Workspaces', 'Basic Chat', 'Task Boards', '5 GB Storage'], cta: 'Get Started Free', popular: false },
  { name: 'Pro', price: '$29', period: '/mo', desc: 'Everything growing teams need to ship fast.', features: ['Unlimited members', 'Unlimited Workspaces', 'AI Task Intelligence', 'Advanced Analytics', 'Video Meetings', '100 GB Storage', 'Priority Support'], cta: 'Start Free Trial', popular: true },
  { name: 'Enterprise', price: 'Custom', period: '', desc: 'Tailored security, compliance, and scale.', features: ['SSO & SAML 2.0', 'Audit Logs', 'Custom Workflows', 'Unlimited Storage', 'SLA Guarantee', 'Dedicated CSM', 'On-premise Option'], cta: 'Contact Sales', popular: false },
];

const TESTIMONIALS = [
  { quote: 'RemoteTeam completely transformed our engineering velocity. We ship 40% faster and our on-call rotations are a breeze.', name: 'Sarah Jenkins', title: 'VP Engineering', company: 'Acme Corp', initials: 'SJ' },
  { quote: 'The real-time sync is flawless. We finally have one source of truth across 12 time zones.', name: 'David Chen', title: 'CTO', company: 'GlobalTech', initials: 'DC' },
  { quote: 'Best-in-class UI and incredible performance. My team refused to go back after the first week.', name: 'Elena Rodriguez', title: 'Product Lead', company: 'Quantum', initials: 'ER' },
];

const FAQ = [
  { q: 'Is RemoteTeam free to use?', a: 'Yes — the Starter plan is free for teams up to 5 members with no credit card required. Upgrade anytime for more features.' },
  { q: 'Can I migrate from other tools?', a: 'Absolutely. We offer one-click imports from Jira, Asana, Trello, Slack, and more. Our team can help with custom migrations.' },
  { q: 'Is my data secure?', a: 'We use AES-256 encryption at rest, TLS 1.3 in transit, and SOC 2 Type II compliance. Your workspace data is always yours.' },
  { q: 'Do you support mobile devices?', a: 'RemoteTeam is fully responsive and works beautifully on any device — phones, tablets, and desktops alike.' },
];

/* ─── Scroll-reveal hook ─── */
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

/* ─── Section header ─── */
function SectionHeader({ eyebrow, title, subtitle }) {
  const { visible, ref } = useReveal();
  return (
    <div ref={ref} style={{
      textAlign: 'center', marginBottom: 'clamp(32px,5vw,52px)', maxWidth: 600, margin: '0 auto clamp(32px,5vw,52px)',
      opacity: visible ? 1 : 0, transform: visible ? 'translateY(0)' : 'translateY(24px)',
      transition: 'all 0.7s cubic-bezier(0.4,0,0.2,1)',
    }}>
      {eyebrow && (
        <p style={{ fontSize: 12, fontWeight: 800, color: '#0891b2', textTransform: 'uppercase', letterSpacing: '0.12em', margin: '0 0 12px' }}>
          {eyebrow}
        </p>
      )}
      <h2 style={{ fontSize: 'clamp(24px,4vw,44px)', fontWeight: 800, letterSpacing: '-0.03em', margin: '0 0 14px', color: 'var(--text)', lineHeight: 1.15, fontFamily: 'var(--font-display)' }}>
        {title}
      </h2>
      {subtitle && (
        <p style={{ fontSize: 'clamp(14px,1.6vw,16px)', lineHeight: 1.7, color: 'var(--text3)', maxWidth: 500, margin: '0 auto' }}>
          {subtitle}
        </p>
      )}
    </div>
  );
}

/* ─── Count-up hook ─── */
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

function StatItem({ stat }) {
  const { count, ref } = useCountUp(stat.end);
  return (
    <div ref={ref} style={{ textAlign: 'center', flex: '1 1 100px', minWidth: 80 }}>
      <p style={{ fontSize: 'clamp(28px,4vw,48px)', fontWeight: 800, letterSpacing: '-0.04em', color: 'var(--text)', lineHeight: 1, margin: 0, fontFamily: 'var(--font-display)' }}>
        {count}{stat.suffix}
      </p>
      <p style={{ fontSize: 11, fontWeight: 600, color: 'var(--text3)', marginTop: 6, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
        {stat.label}
      </p>
    </div>
  );
}

/* ─── Feature card ─── */
function FeatureCard({ feature, index }) {
  const [hovered, setHovered] = useState(false);
  const { visible, ref } = useReveal();
  return (
    <div
      ref={ref}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        background: 'var(--bg-card)',
        border: `1px solid ${hovered ? feature.color : 'var(--border)'}`,
        borderRadius: 16, padding: 'clamp(20px,3vw,28px)',
        transform: visible ? (hovered ? 'translateY(-6px)' : 'translateY(0)') : 'translateY(30px)',
        opacity: visible ? 1 : 0,
        boxShadow: hovered ? `0 20px 50px -12px ${feature.color}30` : 'var(--shadow-sm)',
        transition: `all 0.6s cubic-bezier(0.4,0,0.2,1) ${index * 0.08}s`,
        cursor: 'default',
      }}
    >
      <div style={{
        width: 48, height: 48, borderRadius: 12,
        background: `${feature.color}15`, border: `1px solid ${feature.color}25`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: feature.color, marginBottom: 16,
        transition: 'transform 0.3s', transform: hovered ? 'scale(1.1)' : 'scale(1)',
      }}>
        {feature.icon}
      </div>
      <h3 style={{ fontSize: 'clamp(15px,1.6vw,17px)', fontWeight: 800, color: 'var(--text)', margin: '0 0 8px', fontFamily: 'var(--font-display)' }}>{feature.title}</h3>
      <p style={{ fontSize: 'clamp(13px,1.4vw,14px)', lineHeight: 1.7, color: 'var(--text2)', margin: 0 }}>{feature.desc}</p>
    </div>
  );
}

/* ─── Step card ─── */
function StepCard({ step, index }) {
  const { visible, ref } = useReveal();
  return (
    <div ref={ref} style={{
      background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 16,
      padding: 'clamp(24px,3vw,32px)', position: 'relative', textAlign: 'center',
      opacity: visible ? 1 : 0,
      transform: visible ? 'translateY(0)' : 'translateY(24px)',
      transition: `all 0.6s cubic-bezier(0.4,0,0.2,1) ${index * 0.12}s`,
    }}>
      <div style={{
        fontSize: 'clamp(32px,4vw,44px)', fontWeight: 800, fontFamily: 'var(--font-display)',
        background: 'linear-gradient(180deg, #0891b2, transparent)',
        WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
        position: 'absolute', top: 12, right: 16, lineHeight: 1,
      }}>{step.num}</div>
      <div style={{
        width: 52, height: 52, borderRadius: 14,
        background: 'rgba(8,145,178,0.1)', border: '1px solid rgba(8,145,178,0.2)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: '#0891b2', margin: '0 auto 20px',
      }}>{step.icon}</div>
      <h3 style={{ fontSize: 'clamp(15px,1.6vw,17px)', fontWeight: 800, color: 'var(--text)', margin: '0 0 10px', fontFamily: 'var(--font-display)' }}>{step.title}</h3>
      <p style={{ fontSize: 'clamp(13px,1.4vw,14px)', lineHeight: 1.7, color: 'var(--text2)', margin: 0 }}>{step.desc}</p>
    </div>
  );
}

/* ─── Testimonial card ─── */
function TestimonialCard({ t }) {
  return (
    <div style={{
      background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 16,
      padding: 'clamp(20px,3vw,24px)', display: 'flex', flexDirection: 'column', gap: 16,
    }}>
      <div style={{ display: 'flex', gap: 3 }}>
        {[...Array(5)].map((_, i) => <Star key={i} size={14} fill="#f59e0b" color="#f59e0b" />)}
      </div>
      <p style={{ fontSize: 'clamp(13px,1.4vw,14px)', lineHeight: 1.75, color: 'var(--text2)', margin: 0, fontStyle: 'italic' }}>
        "{t.quote}"
      </p>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{
          width: 40, height: 40, borderRadius: '50%',
          background: 'linear-gradient(135deg, #0891b2, #06b6d4)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontWeight: 800, fontSize: 13, color: '#fff', flexShrink: 0,
        }}>{t.initials}</div>
        <div>
          <p style={{ margin: 0, fontWeight: 800, fontSize: 13, color: 'var(--text)' }}>{t.name}</p>
          <p style={{ margin: 0, fontSize: 12, color: 'var(--text3)' }}>{t.title}, {t.company}</p>
        </div>
      </div>
    </div>
  );
}

/* ─── Pricing card ─── */
function PricingCard({ plan }) {
  const [hovered, setHovered] = useState(false);
  const navigate = useNavigate();
  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        position: 'relative',
        background: plan.popular ? 'var(--bg2)' : 'var(--bg-card)',
        border: `1.5px solid ${plan.popular ? '#0891b2' : hovered ? '#0891b2' : 'var(--border)'}`,
        borderRadius: 16, padding: 'clamp(24px,3vw,32px)',
        transform: plan.popular ? 'scale(1.02)' : hovered ? 'translateY(-6px)' : 'none',
        boxShadow: plan.popular ? '0 8px 40px rgba(8,145,178,0.25)' : hovered ? 'var(--shadow-lg)' : 'var(--shadow-sm)',
        transition: 'all 0.3s ease', display: 'flex', flexDirection: 'column', height: '100%',
      }}
    >
      {plan.popular && (
        <div style={{
          position: 'absolute', top: -12, left: '50%', transform: 'translateX(-50%)',
          background: 'linear-gradient(135deg, #0891b2, #06b6d4)', color: '#fff', fontSize: 10, fontWeight: 800,
          letterSpacing: '0.1em', padding: '5px 16px', borderRadius: 20, textTransform: 'uppercase', whiteSpace: 'nowrap',
        }}>Most Popular</div>
      )}
      <div style={{ marginBottom: 20 }}>
        <h3 style={{ fontSize: 18, fontWeight: 800, color: 'var(--text)', margin: '0 0 10px', fontFamily: 'var(--font-display)' }}>{plan.name}</h3>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginBottom: 6 }}>
          <span style={{ fontSize: 'clamp(32px,4vw,40px)', fontWeight: 800, color: 'var(--text)', letterSpacing: '-0.03em', lineHeight: 1, fontFamily: 'var(--font-display)' }}>{plan.price}</span>
          {plan.period && <span style={{ fontSize: 14, color: 'var(--text3)', fontWeight: 600 }}>{plan.period}</span>}
        </div>
        <p style={{ fontSize: 13, color: 'var(--text3)', margin: 0 }}>{plan.desc}</p>
      </div>
      <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 24px', display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
        {plan.features.map(f => (
          <li key={f} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: 'var(--text2)', fontWeight: 500 }}>
            <span style={{ width: 18, height: 18, borderRadius: '50%', background: 'rgba(8,145,178,0.1)', border: '1px solid rgba(8,145,178,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Check size={10} color="#0891b2" />
            </span>
            {f}
          </li>
        ))}
      </ul>
      <button
        onClick={() => navigate(plan.name === 'Enterprise' ? '/about' : '/register')}
        style={{
          width: '100%', padding: '12px', borderRadius: 10,
          background: plan.popular ? 'linear-gradient(135deg, #0891b2, #06b6d4)' : 'var(--bg3)',
          border: `1px solid ${plan.popular ? '#0891b2' : 'var(--border)'}`,
          color: plan.popular ? '#fff' : '#0891b2',
          fontSize: 14, fontWeight: 700, cursor: 'pointer',
          transition: 'all 0.2s', fontFamily: 'var(--font-body)',
          boxShadow: plan.popular ? '0 8px 30px rgba(8,145,178,0.35)' : 'none',
        }}
        onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; }}
        onMouseLeave={e => { e.currentTarget.style.transform = ''; }}
      >
        {plan.cta}
      </button>
    </div>
  );
}

/* ─── FAQ item ─── */
function FAQItem({ item, index }) {
  const [open, setOpen] = useState(false);
  const { visible, ref } = useReveal();
  return (
    <div ref={ref} style={{
      background: 'var(--bg-card)', border: `1px solid ${open ? '#0891b2' : 'var(--border)'}`,
      borderRadius: 14, overflow: 'hidden',
      opacity: visible ? 1 : 0, transform: visible ? 'translateY(0)' : 'translateY(20px)',
      transition: `all 0.5s cubic-bezier(0.4,0,0.2,1) ${index * 0.08}s`,
    }}>
      <button onClick={() => setOpen(!open)} style={{
        width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: 'clamp(14px,2vw,18px) clamp(16px,2vw,20px)', background: 'none', border: 'none',
        cursor: 'pointer', textAlign: 'left', gap: 12,
      }}>
        <span style={{ fontSize: 'clamp(14px,1.5vw,15px)', fontWeight: 700, color: 'var(--text)' }}>{item.q}</span>
        <ChevronDown size={16} style={{ color: 'var(--text3)', flexShrink: 0, transition: 'transform 0.2s', transform: open ? 'rotate(180deg)' : 'none' }} />
      </button>
      <div style={{
        maxHeight: open ? 200 : 0, overflow: 'hidden',
        transition: 'max-height 0.3s ease',
      }}>
        <div style={{ padding: '0 clamp(16px,2vw,20px) clamp(14px,2vw,18px)', fontSize: 'clamp(13px,1.4vw,14px)', lineHeight: 1.7, color: 'var(--text2)' }}>
          {item.a}
        </div>
      </div>
    </div>
  );
}

/* ─── Dashboard preview (CSS-only mockup) ─── */
function DashboardPreview() {
  const { visible, ref } = useReveal(0.1);
  return (
    <div ref={ref} className="dash-preview" style={{
      opacity: visible ? 1 : 0,
      transform: visible ? 'translateY(0) perspective(1200px) rotateX(2deg)' : 'translateY(40px) perspective(1200px) rotateX(8deg)',
      transition: 'all 0.9s cubic-bezier(0.4,0,0.2,1) 0.3s',
    }}>
      {/* Browser chrome */}
      <div className="dash-chrome">
        <div className="dash-dots">
          <span style={{ background: '#ef4444' }} />
          <span style={{ background: '#f59e0b' }} />
          <span style={{ background: '#10b981' }} />
        </div>
        <div className="dash-url">remoteteam.app/dashboard</div>
      </div>
      {/* Mockup content */}
      <div className="dash-body">
        <div className="dash-sidebar-mock">
          <div className="dash-sidebar-logo" />
          {[...Array(6)].map((_, i) => (
            <div key={i} className="dash-sidebar-item" style={{ width: `${60 + Math.random() * 30}%`, opacity: i === 0 ? 1 : 0.4 }} />
          ))}
        </div>
        <div className="dash-main-mock">
          <div className="dash-topbar" />
          <div className="dash-cards-row">
            {[{ c: '#0891b2', w: '24%' }, { c: '#10b981', w: '32%' }, { c: '#f59e0b', w: '18%' }, { c: '#06b6d4', w: '45%' }].map((s, i) => (
              <div key={i} className="dash-stat-card">
                <div className="dash-stat-bar" style={{ background: s.c, width: s.w }} />
                <div className="dash-stat-line" />
                <div className="dash-stat-line short" />
              </div>
            ))}
          </div>
          <div className="dash-chart-area">
            <svg viewBox="0 0 400 100" className="dash-chart-svg">
              <defs>
                <linearGradient id="cg" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0891b2" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="#0891b2" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d="M0 80 Q50 60 100 50 T200 35 T300 45 T400 20 V100 H0Z" fill="url(#cg)" />
              <path d="M0 80 Q50 60 100 50 T200 35 T300 45 T400 20" fill="none" stroke="#0891b2" strokeWidth="2" />
            </svg>
          </div>
          <div className="dash-tasks-row">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="dash-task-item">
                <div className="dash-task-check" style={{ background: i === 0 ? '#0891b2' : 'transparent' }} />
                <div className="dash-task-line" style={{ width: `${50 + Math.random() * 40}%` }} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Main ─── */
export default function Home() {
  const { isAuth } = useStore();
  const navigate = useNavigate();
  if (isAuth) return <Dashboard />;

  return (
    <div style={{ background: 'var(--bg)', color: 'var(--text)', overflowX: 'hidden', minHeight: '100vh', fontFamily: 'inherit' }}>

      {/* ═══ HERO ═══ */}
      <section className="home-hero">
        {/* Decorative background */}
        <div className="home-hero-bg" aria-hidden="true">
          <div className="home-hero-gradient" />
          <div className="home-hero-grid" />
          <div className="home-hero-orb home-hero-orb-1" />
          <div className="home-hero-orb home-hero-orb-2" />
          <div className="home-hero-orb home-hero-orb-3" />
        </div>

        <div className="home-hero-content">
          {/* Badge */}
          <div className="home-hero-badge">
            <span className="home-hero-badge-dot" />
            <span>Open Source & Free to Use</span>
          </div>

          <h1 className="home-hero-h1">
            The All-in-One<br className="hero-br" /> Platform for{' '}
            <span className="home-hero-gradient-text">Remote Teams</span>
          </h1>

          <p className="home-hero-sub">
            Unify projects, tasks, chat, OKRs and analytics in one intelligent workspace.
            Built for teams that move fast and stay connected across any distance.
          </p>

          {/* Capability pills */}
          <div className="home-hero-pills">
            {CAPABILITIES.map(c => (
              <div key={c.label} className="home-hero-pill">
                {c.icon}
                <span>{c.label}</span>
              </div>
            ))}
          </div>

          {/* CTA buttons */}
          <div className="home-hero-actions">
            <button onClick={() => navigate('/register')} className="home-hero-cta-primary">
              Get Started Free <ArrowRight size={15} />
            </button>
            <button onClick={() => navigate('/login')} className="home-hero-cta-secondary">
              Sign In
            </button>
          </div>
        </div>

        {/* Dashboard preview */}
        <DashboardPreview />
      </section>

      {/* ═══ STATS ═══ */}
      <section style={{ padding: 'clamp(32px,5vw,48px) clamp(16px,4vw,24px)', background: 'var(--bg2)', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)' }}>
        <div className="hero-stats" style={{ maxWidth: 900, margin: '0 auto', display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 'clamp(16px,3vw,0)' }}>
          {STATS.map((stat, i) => (
            <React.Fragment key={stat.label}>
              <StatItem stat={stat} />
              {i < STATS.length - 1 && (
                <div className="stat-divider" style={{ width: 1, background: 'var(--border)', margin: '0 4px', alignSelf: 'stretch' }} />
              )}
            </React.Fragment>
          ))}
        </div>
      </section>

      {/* ═══ FEATURES ═══ */}
      <section style={{ padding: 'clamp(48px,8vw,100px) clamp(16px,4vw,24px)', background: 'var(--bg)' }}>
        <div style={{ maxWidth: 1000, margin: '0 auto' }}>
          <SectionHeader eyebrow="Everything you need" title="One platform, every workflow." subtitle="Replace a dozen scattered tools with a single source of truth." />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))', gap: 'clamp(12px,2vw,16px)' }}>
            {FEATURES.map((f, i) => <FeatureCard key={f.title} feature={f} index={i} />)}
          </div>
        </div>
      </section>

      {/* ═══ HOW IT WORKS ═══ */}
      <section style={{ padding: 'clamp(48px,8vw,100px) clamp(16px,4vw,24px)', background: 'var(--bg2)', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)' }}>
        <div style={{ maxWidth: 900, margin: '0 auto' }}>
          <SectionHeader eyebrow="How it works" title="Up and running in minutes" subtitle="Three simple steps from signup to your team's first shipped sprint." />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(240px, 100%), 1fr))', gap: 'clamp(12px,2vw,20px)' }}>
            {STEPS.map((step, i) => <StepCard key={step.num} step={step} index={i} />)}
          </div>
        </div>
      </section>

      {/* ═══ TESTIMONIALS ═══ */}
      <section style={{ padding: 'clamp(48px,8vw,100px) clamp(16px,4vw,24px)', background: 'var(--bg)' }}>
        <div style={{ maxWidth: 1000, margin: '0 auto' }}>
          <SectionHeader eyebrow="Testimonials" title="Teams love RemoteTeam" subtitle="Don't just take our word for it." />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))', gap: 'clamp(12px,2vw,16px)' }}>
            {TESTIMONIALS.map(t => <TestimonialCard key={t.name} t={t} />)}
          </div>
        </div>
      </section>

      {/* ═══ PRICING ═══ */}
      <section style={{ padding: 'clamp(48px,8vw,100px) clamp(16px,4vw,24px)', background: 'var(--bg2)', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)' }}>
        <div style={{ maxWidth: 1000, margin: '0 auto' }}>
          <SectionHeader eyebrow="Simple pricing" title="Choose your plan" subtitle="Start free. Upgrade when you're ready." />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))', gap: 'clamp(12px,2vw,16px)', alignItems: 'stretch' }}>
            {PLANS.map(p => <PricingCard key={p.name} plan={p} />)}
          </div>
        </div>
      </section>

      {/* ═══ FAQ ═══ */}
      <section style={{ padding: 'clamp(48px,8vw,100px) clamp(16px,4vw,24px)', background: 'var(--bg)' }}>
        <div style={{ maxWidth: 700, margin: '0 auto' }}>
          <SectionHeader eyebrow="FAQ" title="Frequently asked questions" subtitle="Everything you need to know about RemoteTeam." />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {FAQ.map((item, i) => <FAQItem key={i} item={item} index={i} />)}
          </div>
        </div>
      </section>

      {/* ═══ FINAL CTA ═══ */}
      <section className="home-cta-final">
        <div className="home-cta-final-bg" aria-hidden="true" />
        <div style={{ position: 'relative', zIndex: 1, maxWidth: 600, margin: '0 auto', textAlign: 'center' }}>
          <h2 style={{ fontSize: 'clamp(24px,4vw,44px)', fontWeight: 800, color: '#fff', letterSpacing: '-0.03em', lineHeight: 1.1, margin: '0 0 14px', fontFamily: 'var(--font-display)' }}>
            Start building with your team today
          </h2>
          <p style={{ fontSize: 'clamp(14px,1.6vw,16px)', color: 'rgba(255,255,255,0.75)', margin: '0 0 36px', lineHeight: 1.6 }}>
            Free for teams up to 5. No credit card required.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button onClick={() => navigate('/register')} className="home-cta-btn-light">
              Get Started Free <ArrowRight size={14} />
            </button>
            <button onClick={() => navigate('/login')} className="home-cta-btn-outline">
              Sign In
            </button>
          </div>
        </div>
      </section>

      {/* ═══ STYLES ═══ */}
      <style>{`
        /* ── Hero ── */
        .home-hero {
          position: relative;
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: clamp(60px,10vh,120px) clamp(16px,4vw,24px) clamp(48px,6vw,80px);
          overflow: hidden;
        }
        .home-hero-bg {
          position: absolute;
          inset: 0;
          pointer-events: none;
          z-index: 0;
        }
        .home-hero-gradient {
          position: absolute;
          inset: 0;
          background: linear-gradient(145deg, rgba(8,145,178,0.12) 0%, rgba(6,182,212,0.06) 40%, transparent 70%);
        }
        .home-hero-grid {
          position: absolute;
          inset: 0;
          background-image:
            linear-gradient(rgba(8,145,178,0.04) 1px, transparent 1px),
            linear-gradient(90deg, rgba(8,145,178,0.04) 1px, transparent 1px);
          background-size: 60px 60px;
          mask-image: radial-gradient(ellipse 70% 60% at 50% 30%, black, transparent);
          -webkit-mask-image: radial-gradient(ellipse 70% 60% at 50% 30%, black, transparent);
        }
        .home-hero-orb {
          position: absolute;
          border-radius: 50%;
          filter: blur(80px);
        }
        .home-hero-orb-1 {
          width: 500px; height: 500px;
          top: -150px; left: -100px;
          background: rgba(8,145,178,0.12);
        }
        .home-hero-orb-2 {
          width: 400px; height: 400px;
          top: 50%; right: -100px;
          background: rgba(6,182,212,0.08);
        }
        .home-hero-orb-3 {
          width: 300px; height: 300px;
          bottom: -80px; left: 30%;
          background: rgba(8,145,178,0.06);
        }

        .home-hero-content {
          position: relative;
          z-index: 1;
          max-width: 800px;
          text-align: center;
          margin-bottom: clamp(32px,5vw,56px);
        }
        .home-hero-badge {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          background: rgba(8,145,178,0.1);
          border: 1px solid rgba(8,145,178,0.2);
          border-radius: 24px;
          padding: 6px 16px;
          margin-bottom: clamp(20px,3vw,32px);
          animation: heroBadgeIn 0.8s cubic-bezier(0.4,0,0.2,1) both;
        }
        .home-hero-badge span:last-child {
          font-size: 12px;
          font-weight: 700;
          color: #0891b2;
          text-transform: uppercase;
          letter-spacing: 0.08em;
        }
        .home-hero-badge-dot {
          width: 7px; height: 7px;
          border-radius: 50%;
          background: #10b981;
          box-shadow: 0 0 8px #10b981;
          display: inline-block;
        }
        .home-hero-h1 {
          font-size: clamp(32px,7vw,72px);
          font-weight: 800;
          letter-spacing: -0.04em;
          line-height: 1.05;
          margin: 0 0 24px;
          font-family: var(--font-display);
          color: var(--text);
          animation: heroTextIn 0.9s cubic-bezier(0.4,0,0.2,1) 0.1s both;
        }
        .home-hero-gradient-text {
          background: linear-gradient(135deg, #0891b2, #06b6d4, #22d3ee);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }
        .home-hero-sub {
          font-size: clamp(14px,2vw,18px);
          line-height: 1.7;
          color: var(--text2);
          max-width: 580px;
          margin: 0 auto clamp(24px,3vw,32px);
          animation: heroTextIn 0.9s cubic-bezier(0.4,0,0.2,1) 0.25s both;
        }

        .home-hero-pills {
          display: flex;
          flex-wrap: wrap;
          justify-content: center;
          gap: 8px;
          margin-bottom: clamp(24px,3vw,36px);
          animation: heroTextIn 0.9s cubic-bezier(0.4,0,0.2,1) 0.35s both;
        }
        .home-hero-pill {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 14px;
          border-radius: 20px;
          background: rgba(8,145,178,0.08);
          border: 1px solid rgba(8,145,178,0.15);
          font-size: 12px;
          font-weight: 600;
          color: var(--text2);
          transition: all 0.2s;
        }
        .home-hero-pill:hover {
          background: rgba(8,145,178,0.15);
          border-color: rgba(8,145,178,0.3);
          color: #0891b2;
        }
        .home-hero-pill svg {
          color: #0891b2;
          flex-shrink: 0;
        }

        .home-hero-actions {
          display: flex;
          gap: 12px;
          justify-content: center;
          flex-wrap: wrap;
          animation: heroTextIn 0.9s cubic-bezier(0.4,0,0.2,1) 0.45s both;
        }
        .home-hero-cta-primary {
          padding: clamp(13px,2vw,15px) clamp(24px,3vw,32px);
          border-radius: 12px;
          background: linear-gradient(135deg, #0891b2, #06b6d4);
          color: #fff;
          font-weight: 700;
          font-size: clamp(14px,1.5vw,15px);
          border: none;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          box-shadow: 0 8px 30px rgba(8,145,178,0.35);
          transition: transform 0.2s, box-shadow 0.2s;
          font-family: var(--font-body);
        }
        .home-hero-cta-primary:hover {
          transform: translateY(-3px);
          box-shadow: 0 12px 40px rgba(8,145,178,0.5);
        }
        .home-hero-cta-secondary {
          padding: clamp(13px,2vw,15px) clamp(20px,3vw,28px);
          border-radius: 12px;
          background: var(--bg2);
          border: 1px solid var(--border);
          color: var(--text);
          font-weight: 700;
          font-size: clamp(14px,1.5vw,15px);
          cursor: pointer;
          transition: all 0.2s;
          font-family: var(--font-body);
        }
        .home-hero-cta-secondary:hover {
          border-color: #0891b2;
          color: #0891b2;
        }

        /* ── Dashboard preview ── */
        .dash-preview {
          position: relative;
          z-index: 1;
          max-width: 900px;
          width: 100%;
          border-radius: 16px;
          overflow: hidden;
          border: 1px solid var(--border);
          box-shadow: 0 40px 100px -20px rgba(8,145,178,0.2), 0 0 0 1px rgba(8,145,178,0.1);
        }
        .dash-chrome {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 10px 16px;
          background: var(--bg2);
          border-bottom: 1px solid var(--border);
        }
        .dash-dots {
          display: flex;
          gap: 6px;
        }
        .dash-dots span {
          width: 10px;
          height: 10px;
          border-radius: 50%;
        }
        .dash-url {
          font-size: 11px;
          color: var(--text3);
          background: var(--bg3);
          padding: 4px 12px;
          border-radius: 6px;
          flex: 1;
          max-width: 220px;
          font-weight: 500;
          font-family: monospace;
        }
        .dash-body {
          display: flex;
          background: var(--bg);
          min-height: 240px;
        }
        .dash-sidebar-mock {
          width: 180px;
          padding: 16px 12px;
          background: var(--bg2);
          border-right: 1px solid var(--border);
          display: flex;
          flex-direction: column;
          gap: 8px;
          flex-shrink: 0;
        }
        .dash-sidebar-logo {
          width: 28px;
          height: 28px;
          border-radius: 8px;
          background: linear-gradient(135deg, #0891b2, #06b6d4);
          margin-bottom: 12px;
        }
        .dash-sidebar-item {
          height: 8px;
          border-radius: 4px;
          background: var(--text3);
        }
        .dash-main-mock {
          flex: 1;
          padding: 16px;
          display: flex;
          flex-direction: column;
          gap: 12px;
          overflow: hidden;
        }
        .dash-topbar {
          height: 10px;
          width: 40%;
          border-radius: 5px;
          background: var(--text3);
          opacity: 0.4;
        }
        .dash-cards-row {
          display: flex;
          gap: 10px;
        }
        .dash-stat-card {
          flex: 1;
          padding: 12px;
          border-radius: 10px;
          background: var(--bg2);
          border: 1px solid var(--border);
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .dash-stat-bar {
          height: 6px;
          border-radius: 3px;
        }
        .dash-stat-line {
          height: 6px;
          width: 70%;
          border-radius: 3px;
          background: var(--text3);
          opacity: 0.2;
        }
        .dash-stat-line.short {
          width: 45%;
        }
        .dash-chart-area {
          border-radius: 10px;
          background: var(--bg2);
          border: 1px solid var(--border);
          padding: 12px;
          flex: 1;
        }
        .dash-chart-svg {
          width: 100%;
          height: 80px;
        }
        .dash-tasks-row {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .dash-task-item {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 6px 0;
        }
        .dash-task-check {
          width: 14px;
          height: 14px;
          border-radius: 4px;
          border: 2px solid rgba(8,145,178,0.4);
          flex-shrink: 0;
        }
        .dash-task-line {
          height: 6px;
          border-radius: 3px;
          background: var(--text3);
          opacity: 0.2;
        }

        /* ── Final CTA ── */
        .home-cta-final {
          position: relative;
          padding: clamp(60px,10vw,120px) clamp(16px,4vw,24px);
          overflow: hidden;
        }
        .home-cta-final-bg {
          position: absolute;
          inset: 0;
          background: linear-gradient(145deg, #0891b2 0%, #0e7490 50%, #065f73 100%);
        }
        .home-cta-btn-light {
          padding: clamp(13px,2vw,15px) clamp(24px,3vw,32px);
          border-radius: 12px;
          background: #fff;
          color: #0891b2;
          font-weight: 700;
          font-size: clamp(14px,1.5vw,15px);
          border: none;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          box-shadow: 0 8px 24px rgba(0,0,0,0.15);
          transition: transform 0.2s, box-shadow 0.2s;
          font-family: var(--font-body);
        }
        .home-cta-btn-light:hover {
          transform: translateY(-3px);
          box-shadow: 0 12px 36px rgba(0,0,0,0.25);
        }
        .home-cta-btn-outline {
          padding: clamp(13px,2vw,15px) clamp(20px,3vw,28px);
          border-radius: 12px;
          background: transparent;
          border: 1px solid rgba(255,255,255,0.3);
          color: #fff;
          font-weight: 700;
          font-size: clamp(14px,1.5vw,15px);
          cursor: pointer;
          transition: all 0.2s;
          font-family: var(--font-body);
        }
        .home-cta-btn-outline:hover {
          border-color: #fff;
          background: rgba(255,255,255,0.1);
        }

        /* ── Animations ── */
        @keyframes heroBadgeIn {
          from { opacity: 0; transform: translateY(-16px) scale(0.95); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes heroTextIn {
          from { opacity: 0; transform: translateY(24px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        .hero-br { display: block; }
        @media (max-width: 768px) {
          .hero-br { display: none; }
          .stat-divider { display: none; }
          .hero-stats {
            display: grid !important;
            grid-template-columns: repeat(2, 1fr);
            gap: 20px 12px;
          }
          .dash-sidebar-mock { display: none; }
          .dash-cards-row { flex-wrap: wrap; }
          .dash-stat-card { min-width: 80px; }
        }
        @media (max-width: 480px) {
          .home-hero-pills { gap: 6px; }
          .home-hero-pill { font-size: 11px; padding: 5px 10px; }
        }
      `}</style>
    </div>
  );
}
