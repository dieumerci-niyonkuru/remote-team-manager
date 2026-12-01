import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Users, Zap, Shield, Globe, Code, Heart, Rocket, Star,
  GitBranch, MessageSquare, CheckSquare, BarChart3, Calendar, Brain,
  Target, Clock, Award, TrendingUp, Sparkles
} from 'lucide-react';

const VALUES = [
  { icon: <Users size={22} />, title: 'Team First', desc: 'Remote teams deserve world-class tools. Everything we build starts with the question: does this make teamwork better?', color: 'var(--brand)' },
  { icon: <Zap size={22} />, title: 'Speed & Reliability', desc: 'Your team cannot afford downtime. We obsess over performance, uptime, and instant responsiveness.', color: '#f59e0b' },
  { icon: <Shield size={22} />, title: 'Privacy & Security', desc: 'Your workspace data is yours. Enterprise-grade security standards, always.', color: '#10b981' },
  { icon: <Globe size={22} />, title: 'Built for Everyone', desc: 'Available in English, French, and Kinyarwanda — great tools should cross language barriers.', color: '#8b5cf6' },
  { icon: <Heart size={22} />, title: 'Open Source', desc: 'Transparency is a feature, not a bug. Our codebase is open for inspection, contribution, and customization.', color: '#ef4444' },
  { icon: <Brain size={22} />, title: 'AI-Powered', desc: 'Intelligent insights, smart suggestions, and automated workflows powered by cutting-edge AI.', color: '#2196F3' },
];

const FEATURES_HIGHLIGHT = [
  { icon: <MessageSquare size={16} />, label: 'Real-time Chat', color: '#8b5cf6' },
  { icon: <CheckSquare size={16} />, label: 'Task Management', color: '#10b981' },
  { icon: <BarChart3 size={16} />, label: 'Analytics', color: '#f59e0b' },
  { icon: <Calendar size={16} />, label: 'Calendar', color: 'var(--brand)' },
  { icon: <Brain size={16} />, label: 'AI Assistant', color: '#ef4444' },
  { icon: <Target size={16} />, label: 'OKR Tracking', color: '#2196F3' },
  { icon: <GitBranch size={16} />, label: 'Integrations', color: '#8b5cf6' },
  { icon: <Shield size={16} />, label: 'Security', color: '#10b981' },
];

const MILESTONES = [
  { year: '2024', title: 'Idea Born', desc: 'The frustration of juggling 12 tools sparked the idea for a unified platform', icon: Sparkles },
  { year: '2024', title: 'First Prototype', desc: 'Built the core: tasks, projects, and real-time chat in one place', icon: Code },
  { year: '2025', title: 'AI Integration', desc: 'Added AI-powered insights, smart suggestions, and automated workflows', icon: Brain },
  { year: '2025', title: 'Full Platform', desc: 'Calendar, OKR, HR, Files, Wiki, Automations — a complete workspace', icon: Rocket },
  { year: '2025', title: 'Open Source', desc: 'Made the entire platform open source for the community', icon: Heart },
  { year: '2026', title: 'Growing Fast', desc: 'Continuous improvements driven by user feedback and community contributions', icon: TrendingUp },
];

const TECH_STACK = [
  { name: 'React 19', desc: 'Modern frontend with hooks and concurrent features', color: '#61dafb' },
  { name: 'Django 4.2', desc: 'Battle-tested Python backend with REST API', color: '#092e20' },
  { name: 'WebSocket', desc: 'Real-time messaging via Django Channels', color: '#10b981' },
  { name: 'TailwindCSS', desc: 'Utility-first CSS for rapid UI development', color: '#38bdf8' },
  { name: 'TypeScript', desc: 'Type-safe components for reliability', color: '#3178c6' },
  { name: 'Vite', desc: 'Lightning-fast build tool and dev server', color: '#646cff' },
];

const STATS = [
  { number: '20+', label: 'Features', icon: Zap },
  { number: '18+', label: 'Integrations', icon: GitBranch },
  { number: '3', label: 'Languages', icon: Globe },
  { number: '100%', label: 'Open Source', icon: Code },
];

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

function RevealSection({ children, delay = 0, style = {} }) {
  const { visible, ref } = useReveal();
  return (
    <div ref={ref} style={{
      opacity: visible ? 1 : 0,
      transform: visible ? 'translateY(0)' : 'translateY(28px)',
      transition: `all 0.7s cubic-bezier(0.4,0,0.2,1) ${delay}s`,
      ...style,
    }}>
      {children}
    </div>
  );
}

export default function About() {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', color: 'var(--text)' }}>

      {/* Hero */}
      <div style={{
        position: 'relative',
        background: 'var(--bg2)',
        padding: 'clamp(80px,12vh,140px) clamp(16px,4vw,24px) clamp(48px,6vw,80px)',
        textAlign: 'center',
        borderBottom: '1px solid var(--border)',
        overflow: 'hidden',
      }}>
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 60% 50% at 50% 30%, rgba(25,118,210,0.07), transparent)', pointerEvents: 'none' }} />
        <div style={{ maxWidth: 720, margin: '0 auto', position: 'relative', zIndex: 1 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 14px', background: 'rgba(25,118,210,0.08)', border: '1px solid rgba(25,118,210,0.15)', borderRadius: 20, marginBottom: 20 }}>
            <Rocket size={12} style={{ color: 'var(--brand)' }} />
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--brand)' }}>Building the future of remote work</span>
          </div>
          <h1 style={{
            fontSize: 'clamp(28px,5vw,52px)', fontWeight: 800, color: 'var(--text)',
            marginBottom: 16, lineHeight: 1.1, letterSpacing: '-0.03em',
          }}>
            Built by remote workers,
            <br />
            <span style={{ background: 'linear-gradient(90deg, var(--brand), var(--accent))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              for remote teams
            </span>
          </h1>
          <p style={{ fontSize: 'clamp(15px,1.8vw,17px)', color: 'var(--text2)', lineHeight: 1.7, maxWidth: 560, margin: '0 auto 28px' }}>
            We experienced the friction of managing distributed teams firsthand.
            So we built the tool we wished existed — and made it open source.
          </p>
          {/* Feature pills */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
            {FEATURES_HIGHLIGHT.map((f, i) => (
              <span key={i} style={{
                display: 'inline-flex', alignItems: 'center', gap: 5,
                padding: '5px 12px', borderRadius: 20,
                background: 'var(--bg)', border: '1px solid var(--border)',
                fontSize: 12, fontWeight: 600, color: 'var(--text2)',
              }}>
                <span style={{ color: f.color }}>{f.icon}</span> {f.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 960, margin: '0 auto', padding: 'clamp(36px,6vw,72px) clamp(16px,4vw,24px)' }}>

        {/* Stats Row */}
        <RevealSection style={{ marginBottom: 'clamp(40px,6vw,64px)' }}>
          <div className="about-stats-grid">
            {STATS.map((s, i) => {
              const Icon = s.icon;
              return (
                <div key={i} style={{
                  textAlign: 'center', padding: 'clamp(20px,3vw,32px)',
                  background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14,
                }}>
                  <Icon size={20} style={{ color: 'var(--brand)', marginBottom: 8 }} />
                  <div style={{ fontSize: 'clamp(28px,4vw,36px)', fontWeight: 800, color: 'var(--brand)', lineHeight: 1 }}>{s.number}</div>
                  <div style={{ fontSize: 13, color: 'var(--text2)', fontWeight: 600, marginTop: 4 }}>{s.label}</div>
                </div>
              );
            })}
          </div>
        </RevealSection>

        {/* Story */}
        <RevealSection style={{ marginBottom: 'clamp(40px,6vw,64px)' }}>
          <h2 style={{ fontSize: 'clamp(22px,3.5vw,30px)', fontWeight: 800, marginBottom: 16, letterSpacing: '-0.02em' }}>Our Story</h2>
          <div style={{ fontSize: 'clamp(14px,1.5vw,15px)', color: 'var(--text2)', lineHeight: 1.85, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <p style={{ margin: 0 }}>
              RemoteTeam Manager started from a simple frustration: managing a distributed team
              meant juggling a dozen different tools — one for tasks, another for chat, a separate
              one for docs, and yet another for video calls. Context was constantly lost between apps,
              and nothing felt connected.
            </p>
            <p style={{ margin: 0 }}>
              We set out to build a single workspace where projects, communication, and goals live
              together — so teams can focus on shipping great work instead of switching between tabs.
            </p>
            <p style={{ margin: 0 }}>
              Today, RemoteTeam Manager is an open-source platform that combines project management,
              real-time chat, Kanban boards, knowledge base, OKR tracking, HR management, calendar,
              file sharing, automations, and AI-powered insights into one cohesive experience.
            </p>
          </div>
        </RevealSection>

        {/* Values */}
        <RevealSection delay={0.1} style={{ marginBottom: 'clamp(40px,6vw,64px)' }}>
          <h2 style={{ fontSize: 'clamp(22px,3.5vw,30px)', fontWeight: 800, marginBottom: 'clamp(20px,3vw,32px)', letterSpacing: '-0.02em' }}>What We Stand For</h2>
          <div className="about-values-grid">
            {VALUES.map((v, i) => (
              <AboutValueCard key={i} value={v} index={i} />
            ))}
          </div>
        </RevealSection>

        {/* Milestones Timeline */}
        <RevealSection delay={0.1} style={{ marginBottom: 'clamp(40px,6vw,64px)' }}>
          <h2 style={{ fontSize: 'clamp(22px,3.5vw,30px)', fontWeight: 800, marginBottom: 'clamp(20px,3vw,32px)', letterSpacing: '-0.02em' }}>Our Journey</h2>
          <div style={{ position: 'relative', paddingLeft: 32 }}>
            <div style={{ position: 'absolute', left: 11, top: 0, bottom: 0, width: 2, background: 'linear-gradient(to bottom, var(--brand), var(--accent))', borderRadius: 2 }} />
            {MILESTONES.map((m, i) => {
              const Icon = m.icon;
              return <MilestoneItem key={i} milestone={m} Icon={Icon} index={i} />;
            })}
          </div>
        </RevealSection>

        {/* Tech Stack */}
        <RevealSection delay={0.1} style={{ marginBottom: 'clamp(40px,6vw,64px)' }}>
          <h2 style={{ fontSize: 'clamp(22px,3.5vw,30px)', fontWeight: 800, marginBottom: 8, letterSpacing: '-0.02em' }}>Tech Stack</h2>
          <p style={{ fontSize: 'clamp(14px,1.5vw,15px)', color: 'var(--text2)', marginBottom: 24 }}>
            Built with modern, battle-tested technologies
          </p>
          <div className="about-tech-grid">
            {TECH_STACK.map((tech, i) => (
              <TechCard key={i} tech={tech} index={i} />
            ))}
          </div>
        </RevealSection>

        {/* Team */}
        <RevealSection delay={0.15} style={{ marginBottom: 'clamp(40px,6vw,64px)' }}>
          <h2 style={{ fontSize: 'clamp(22px,3.5vw,30px)', fontWeight: 800, marginBottom: 8, letterSpacing: '-0.02em' }}>The Team</h2>
          <p style={{ fontSize: 'clamp(14px,1.5vw,15px)', color: 'var(--text2)', marginBottom: 32 }}>
            A small, focused team building for the future of remote work.
          </p>
          <div style={{
            padding: 'clamp(20px,4vw,36px)',
            background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 16,
            display: 'flex', gap: 'clamp(16px,3vw,32px)', alignItems: 'center', flexWrap: 'wrap',
            transition: 'border-color 0.3s',
          }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--brand)'; }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; }}
          >
            <div style={{
              width: 96, height: 96, borderRadius: '50%', position: 'relative',
              background: 'linear-gradient(135deg, var(--brand), var(--accent))',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 28, fontWeight: 800, color: '#fff', flexShrink: 0,
              boxShadow: '0 8px 24px rgba(25,118,210,0.3)',
              border: '2px solid var(--brand)',
            }}>
              DN
              <img
                src="/founder.jpg"
                alt="Dieu Merci Niyonkuru"
                onError={e => { e.currentTarget.style.display = 'none'; }}
                style={{
                  position: 'absolute', inset: 0, width: '100%', height: '100%',
                  objectFit: 'cover', borderRadius: '50%',
                }}
              />
            </div>
            <div style={{ flex: '1 1 200px' }}>
              <h3 style={{ fontSize: 'clamp(18px,2vw,20px)', fontWeight: 800, marginBottom: 4, color: 'var(--text)' }}>Dieu Merci Niyonkuru</h3>
              <p style={{ fontSize: 13, color: 'var(--brand)', fontWeight: 700, marginBottom: 10 }}>Founder & Developer</p>
              <p style={{ fontSize: 'clamp(13px,1.4vw,14px)', color: 'var(--text2)', lineHeight: 1.7, margin: 0 }}>
                Full-stack engineer passionate about building tools that make remote teams more productive.
                Created RemoteTeam Manager to solve the real challenges of distributed work.
              </p>
              <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                {[
                  { label: 'React', color: '#61dafb' },
                  { label: 'Django', color: '#092e20' },
                  { label: 'TypeScript', color: '#3178c6' },
                  { label: 'Python', color: '#3776ab' },
                ].map((skill, i) => (
                  <span key={i} style={{ padding: '3px 8px', borderRadius: 6, fontSize: 10, fontWeight: 700, background: `${skill.color}12`, color: skill.color, border: `1px solid ${skill.color}25` }}>
                    {skill.label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </RevealSection>

        {/* CTA */}
        <RevealSection delay={0.2} style={{
          textAlign: 'center', padding: 'clamp(32px,6vw,56px) 0',
          borderTop: '1px solid var(--border)',
        }}>
          <h2 style={{ fontSize: 'clamp(22px,3.5vw,32px)', fontWeight: 800, marginBottom: 12, letterSpacing: '-0.02em' }}>
            Ready to transform your remote team?
          </h2>
          <p style={{ fontSize: 'clamp(14px,1.5vw,15px)', color: 'var(--text2)', marginBottom: 28, maxWidth: 480, margin: '0 auto 28px' }}>
            Join thousands of teams already using RemoteTeam Manager to collaborate better.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/register" style={{
              background: 'linear-gradient(135deg, var(--brand), var(--accent))',
              color: '#fff', padding: 'clamp(12px,2vw,14px) clamp(24px,3vw,32px)', borderRadius: 12,
              textDecoration: 'none', fontWeight: 700, fontSize: 'clamp(14px,1.5vw,15px)',
              display: 'inline-flex', alignItems: 'center', gap: 8,
              boxShadow: '0 8px 24px rgba(25,118,210,0.3)',
              transition: 'transform 0.2s, box-shadow 0.2s',
            }}
              onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-3px)'; e.currentTarget.style.boxShadow = '0 14px 36px rgba(25,118,210,0.45)'; }}
              onMouseLeave={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = '0 8px 24px rgba(25,118,210,0.3)'; }}
            >
              Get Started Free <ArrowRight size={16} />
            </Link>
            <a href="https://github.com/dieumerci-niyonkuru/remote-team-manager" target="_blank" rel="noreferrer" style={{
              background: 'var(--bg2)', color: 'var(--text)',
              padding: 'clamp(12px,2vw,14px) clamp(24px,3vw,32px)', borderRadius: 12,
              textDecoration: 'none', fontWeight: 700, fontSize: 'clamp(14px,1.5vw,15px)',
              display: 'inline-flex', alignItems: 'center', gap: 8,
              border: '1px solid var(--border)',
              transition: 'transform 0.2s, border-color 0.2s',
            }}
              onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-3px)'; e.currentTarget.style.borderColor = 'var(--brand)'; }}
              onMouseLeave={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.borderColor = 'var(--border)'; }}
            >
              <Code size={16} /> View on GitHub
            </a>
          </div>
        </RevealSection>
      </div>

      <style>{`
        .about-values-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 16px;
        }
        .about-stats-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 16px;
        }
        .about-tech-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 12px;
        }
        @media (max-width: 768px) {
          .about-values-grid { grid-template-columns: repeat(2, 1fr); }
          .about-stats-grid { grid-template-columns: repeat(2, 1fr); }
          .about-tech-grid { grid-template-columns: repeat(2, 1fr); }
        }
        @media (max-width: 480px) {
          .about-values-grid { grid-template-columns: 1fr; }
          .about-stats-grid { grid-template-columns: repeat(2, 1fr); }
          .about-tech-grid { grid-template-columns: 1fr; }
        }
      `}</style>
    </div>
  );
}

function AboutValueCard({ value, index }) {
  const [hovered, setHovered] = useState(false);
  const { visible, ref } = useReveal();
  return (
    <div
      ref={ref}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        padding: 'clamp(20px,3vw,28px)', background: 'var(--bg-card)', border: `1px solid ${hovered ? value.color : 'var(--border)'}`,
        borderRadius: 14,
        transform: visible ? (hovered ? 'translateY(-6px)' : 'translateY(0)') : 'translateY(24px)',
        opacity: visible ? 1 : 0,
        boxShadow: hovered ? '0 20px 48px -12px rgba(0,0,0,0.4)' : 'var(--shadow-sm)',
        transition: `all 0.5s cubic-bezier(0.4,0,0.2,1) ${index * 0.08}s`,
      }}>
      <div style={{
        width: 48, height: 48, borderRadius: 12,
        background: `${value.color}15`, border: `1px solid ${value.color}25`,
        color: value.color,
        display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16,
        transition: 'transform 0.3s', transform: hovered ? 'scale(1.1)' : 'scale(1)',
      }}>
        {value.icon}
      </div>
      <h3 style={{ fontSize: 'clamp(15px,1.5vw,16px)', fontWeight: 800, marginBottom: 8, color: 'var(--text)' }}>{value.title}</h3>
      <p style={{ fontSize: 'clamp(13px,1.4vw,14px)', color: 'var(--text2)', lineHeight: 1.7, margin: 0 }}>{value.desc}</p>
    </div>
  );
}

function MilestoneItem({ milestone: m, Icon, index }) {
  const [hovered, setHovered] = useState(false);
  const { visible, ref } = useReveal();
  return (
    <div ref={ref}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'flex', gap: 16, marginBottom: 24, position: 'relative',
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateX(0)' : 'translateX(-20px)',
        transition: `all 0.5s cubic-bezier(0.4,0,0.2,1) ${index * 0.1}s`,
      }}>
      <div style={{
        position: 'absolute', left: -32, top: 0,
        width: 24, height: 24, borderRadius: '50%',
        background: hovered ? 'var(--brand)' : 'var(--bg2)',
        border: '2px solid var(--brand)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        transition: 'background 0.3s',
        zIndex: 1,
      }}>
        <Icon size={10} style={{ color: hovered ? '#fff' : 'var(--brand)' }} />
      </div>
      <div style={{
        flex: 1, padding: '14px 18px',
        background: 'var(--bg-card)', border: `1px solid ${hovered ? 'var(--brand)' : 'var(--border)'}`,
        borderRadius: 12,
        transition: 'border-color 0.3s, transform 0.3s, box-shadow 0.3s',
        transform: hovered ? 'translateX(4px)' : 'translateX(0)',
        boxShadow: hovered ? '0 8px 24px -8px rgba(0,0,0,0.2)' : 'none',
      }}>
        <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--brand)', marginBottom: 4, display: 'block' }}>{m.year}</span>
        <h3 style={{ fontSize: 15, fontWeight: 800, color: 'var(--text)', margin: '0 0 4px' }}>{m.title}</h3>
        <p style={{ fontSize: 13, color: 'var(--text2)', lineHeight: 1.6, margin: 0 }}>{m.desc}</p>
      </div>
    </div>
  );
}

function TechCard({ tech, index }) {
  const [hovered, setHovered] = useState(false);
  const { visible, ref } = useReveal();
  return (
    <div ref={ref}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        padding: '16px 18px',
        background: 'var(--bg-card)', border: `1px solid ${hovered ? tech.color : 'var(--border)'}`,
        borderRadius: 12,
        opacity: visible ? 1 : 0,
        transform: visible ? (hovered ? 'translateY(-4px)' : 'translateY(0)') : 'translateY(20px)',
        transition: `all 0.5s cubic-bezier(0.4,0,0.2,1) ${index * 0.06}s`,
        boxShadow: hovered ? '0 12px 32px -8px rgba(0,0,0,0.25)' : 'none',
      }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: tech.color }} />
        <h4 style={{ fontSize: 14, fontWeight: 800, color: 'var(--text)', margin: 0 }}>{tech.name}</h4>
      </div>
      <p style={{ fontSize: 12, color: 'var(--text2)', lineHeight: 1.5, margin: 0 }}>{tech.desc}</p>
    </div>
  );
}
