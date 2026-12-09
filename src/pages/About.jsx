import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Users, Zap, Shield, Globe, Code, Heart, Rocket, Star,
  GitBranch, MessageSquare, CheckSquare, BarChart3, Calendar, Brain,
  Target, Clock, Award, TrendingUp, Sparkles, Mail, Phone, ExternalLink,
  Check, Compass, History, Share2,
} from 'lucide-react';
import { MARKETING_SHARED_STYLES } from '../styles/marketingShared';

const LinkedinIcon = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>
);
const XIcon = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
);
const GithubIcon = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/></svg>
);

const VALUES = [
  { icon: <Users size={22} />, title: 'Team First', desc: 'Remote teams deserve world-class tools. Everything we build starts with the question: does this make teamwork better?', color: '#1976D2' },
  { icon: <Zap size={22} />, title: 'Speed & Reliability', desc: 'Your team cannot afford downtime. We obsess over performance, uptime, and instant responsiveness.', color: '#1565C0' },
  { icon: <Shield size={22} />, title: 'Privacy & Security', desc: 'Your workspace data is yours. Enterprise-grade security standards, always.', color: '#2196F3' },
  { icon: <Globe size={22} />, title: 'Built for Everyone', desc: 'Available in 20+ languages across 26 regions — great tools should cross language barriers.', color: '#1976D2' },
  { icon: <Heart size={22} />, title: 'Open Source', desc: 'Transparency is a feature, not a bug. Our codebase is open for inspection, contribution, and customization.', color: '#1565C0' },
  { icon: <Brain size={22} />, title: 'AI-Powered', desc: 'Intelligent insights, smart suggestions, and automated workflows powered by cutting-edge AI.', color: '#42A5F5' },
];

const FEATURES_HIGHLIGHT = [
  { icon: <MessageSquare size={16} />, label: 'Real-time Chat', color: '#1976D2' },
  { icon: <CheckSquare size={16} />, label: 'Task Management', color: '#2196F3' },
  { icon: <BarChart3 size={16} />, label: 'Analytics', color: '#1565C0' },
  { icon: <Calendar size={16} />, label: 'Calendar', color: '#42A5F5' },
  { icon: <Brain size={16} />, label: 'AI Assistant', color: '#1976D2' },
  { icon: <Target size={16} />, label: 'OKR Tracking', color: '#2196F3' },
  { icon: <GitBranch size={16} />, label: 'Integrations', color: '#1565C0' },
  { icon: <Shield size={16} />, label: 'Security', color: '#42A5F5' },
];

const MILESTONES = [
  { year: '2024', title: 'Idea Born', desc: 'The frustration of juggling 12 tools sparked the idea for a unified platform', icon: Sparkles },
  { year: '2024', title: 'First Prototype', desc: 'Built the core: tasks, projects, and real-time chat in one place', icon: Code },
  { year: '2025', title: 'AI Integration', desc: 'Added AI-powered insights, smart suggestions, and automated workflows', icon: Brain },
  { year: '2025', title: 'Full Platform', desc: 'Calendar, OKR, HR, Files, Wiki, Automations — a complete workspace', icon: Rocket },
  { year: '2025', title: 'Open Source', desc: 'Made the entire platform open source for the community', icon: Heart },
  { year: '2026', title: 'Growing Fast', desc: 'Continuous improvements driven by user feedback and community contributions', icon: TrendingUp },
];

const SOCIAL_LINKS = [
  { name: 'LinkedIn', desc: 'Follow us for updates and opportunities', url: 'https://www.linkedin.com/in/dieu-merci-niyonkuru-7725b1363/', color: '#1976D2', icon: 'linkedin' },
  { name: 'X (Twitter)', desc: 'Latest news, tips, and announcements', url: 'https://x.com/dieumercin21', color: '#1565C0', icon: 'x' },
  { name: 'Email', desc: 'Get in touch with our team directly', url: 'mailto:dieumercin21@gmail.com', color: '#2196F3', icon: 'email' },
  { name: 'Phone', desc: 'Call us for support or inquiries', url: 'tel:+250793516483', color: '#42A5F5', icon: 'phone' },
  { name: 'Website', desc: 'Visit remoteam.app for the full experience', url: '/', color: '#1976D2', icon: 'globe' },
];

const STATS = [
  { number: '20+', label: 'Features', icon: Zap },
  { number: '18+', label: 'Integrations', icon: GitBranch },
  { number: '20+', label: 'Languages', icon: Globe },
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

      {/* Team Header */}
      <div style={{
        position: 'relative',
        background: 'var(--bg2)',
        padding: '0 clamp(16px,4vw,24px) clamp(24px,3vw,36px)',
        textAlign: 'left',
        borderBottom: '1px solid var(--border)',
        overflow: 'hidden',
      }}>
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 60% 50% at 50% 30%, rgba(25,118,210,0.07), transparent)', pointerEvents: 'none' }} />
        <div style={{ maxWidth: 1200, margin: '0 auto', position: 'relative', zIndex: 1 }}>
          <div style={{ textAlign: 'center', maxWidth: 680, margin: '0 auto' }}>
            <div className="fp-eyebrow" style={{ justifyContent: 'center' }}>The People Behind RemoteTeam</div>
            <h1 style={{
              fontSize: 'clamp(28px,5vw,48px)', fontWeight: 800, color: 'var(--text)',
              marginBottom: 10, lineHeight: 1.1, letterSpacing: '-0.03em', marginTop: 0,
            }}>
              Building the <span style={{ color: '#1565C0' }}>Future</span> of Remote Work.
            </h1>
            <p style={{ fontSize: 'clamp(15px,1.8vw,17px)', color: 'var(--text2)', lineHeight: 1.7, margin: '0 0 28px' }}>
              Meet the passionate minds behind RemoteTeam — a team driven by technology, innovation, and a shared
              vision to make remote collaboration simpler, smarter, and more productive.
            </p>
          </div>

          <h2 className="about-leadership-heading">Leadership</h2>
          <div className="about-leadership-underline" />

          {/* Team Cards — Photo-forward */}
          <div className="about-team-grid-v3">
            {/* Dieu Merci */}
            <div className="about-team-card-v3">
              <div className="about-team-photo-v3">
                <span className="about-team-photo-fallback">DN</span>
                <img src="/founder.jpg" alt="Dieu Merci Niyonkuru" onError={e => { e.currentTarget.style.display = 'none'; }} />
              </div>
              <div className="about-team-info-v3">
                <h3>Dieu Merci Niyonkuru</h3>
                <span className="about-team-role-text">Founder & CEO of RemoTeam</span>
                <p className="about-team-bio-v3">
                  Software engineer and entrepreneur passionate about building tools that make remote teams more productive.
                </p>
                <div className="about-team-socials-inline">
                  <a href="https://www.linkedin.com/in/dieu-merci-niyonkuru-7725b1363/" target="_blank" rel="noreferrer" title="LinkedIn"><LinkedinIcon size={15} /></a>
                  <a href="https://x.com/dieumercin21" target="_blank" rel="noreferrer" title="X"><XIcon size={15} /></a>
                  <a href="https://github.com/dieumerci-niyonkuru" target="_blank" rel="noreferrer" title="GitHub"><GithubIcon size={15} /></a>
                  <a href="mailto:dieumercin21@gmail.com" title="Email"><Mail size={15} /></a>
                  <a href="tel:+250793516483" title="Phone"><Phone size={15} /></a>
                </div>
              </div>
            </div>

            {/* Kellia */}
            <div className="about-team-card-v3">
              <div className="about-team-photo-v3">
                <span className="about-team-photo-fallback">BK</span>
                <img src="/kellia.png" alt="BERWA KAYITARE Kellia" onError={e => { e.currentTarget.style.display = 'none'; }} />
              </div>
              <div className="about-team-info-v3">
                <h3>BERWA KAYITARE Kellia</h3>
                <span className="about-team-role-text">Co-Founder & Product Designer</span>
                <p className="about-team-bio-v3">
                  Creative product designer with a keen eye for detail and a passion for user-centered design.
                </p>
                <div className="about-team-socials-inline">
                  <a href="mailto:berwakellia22@gmail.com" title="Email"><Mail size={15} /></a>
                  <a href="tel:+250791888161" title="Phone"><Phone size={15} /></a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 1200, margin: '0 auto', padding: 'clamp(36px,6vw,72px) clamp(16px,4vw,40px)' }}>

        {/* Who We Are */}
        <RevealSection delay={0.1} style={{ marginBottom: 'clamp(40px,6vw,64px)' }}>
          <div style={{ textAlign: 'center' }}>
            <div className="fp-cap-label" style={{ justifyContent: 'center' }}><Compass size={14} /> Who We Are</div>
            <h2 style={{ fontSize: 'clamp(22px,3.5vw,30px)', fontWeight: 800, marginBottom: 24, letterSpacing: '-0.02em' }}>Built for distributed teams, from Rwanda</h2>
          </div>
          <div style={{
            background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 16,
            padding: 'clamp(24px,4vw,40px)', marginBottom: 32,
            fontSize: 'clamp(14px,1.5vw,15px)', color: 'var(--text2)', lineHeight: 1.85,
            display: 'flex', flexDirection: 'column', gap: 16,
          }}>
            <p style={{ margin: 0 }}>
              RemoTeam is a platform built to help distributed teams access all the tools they need for collaboration,
              productivity, and growth — both individually and as an organization.
            </p>
            <p style={{ margin: 0 }}>
              RemoTeam was born in Rwanda from the belief that great teamwork should not depend on physical proximity.
              We set out to build an all-in-one workspace that brings projects, communication, HR, and business operations
              together — so teams can focus on what matters most: doing meaningful work.
            </p>
            <p style={{ margin: 0 }}>
              This platform was created to support remote-first teams and organizations around the world in
              building stronger cultures, shipping faster, and empowering every team member to do their best work
              from anywhere.
            </p>
            <p style={{ margin: 0 }}>
              RemoTeam focuses on tools that are intuitive, powerful, and human — helping teams stay connected,
              aligned, and productive no matter where they are.
            </p>
          </div>

          <div className="about-whoweare-grid">
            <div style={{
              background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 16,
              padding: 'clamp(24px,3vw,36px)',
            }}>
              <h3 style={{ fontSize: 'clamp(20px,3vw,26px)', fontWeight: 800, marginBottom: 16, color: 'var(--text)' }}>
                Our <span style={{ color: '#1976D2' }}>responsibilities</span>
              </h3>
              <div style={{ fontSize: 'clamp(14px,1.5vw,15px)', color: 'var(--text2)', lineHeight: 1.85, display: 'flex', flexDirection: 'column', gap: 14 }}>
                <p style={{ margin: 0 }}>
                  We are building RemoTeam to ensure that the key to empowering distributed teams is the belief
                  that people everywhere have the potential to do great things. Through this platform, our mission
                  is to give teams access to world-class tools and workflows that help them collaborate, communicate,
                  and grow together.
                </p>
                <p style={{ margin: 0 }}>
                  We want teams to believe that distance is never a barrier — that with the right tools,
                  any group of people can build something extraordinary, no matter where they are located.
                </p>
              </div>
            </div>

            <div style={{
              background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 16,
              padding: 'clamp(24px,3vw,36px)',
            }}>
              <h3 style={{ fontSize: 'clamp(20px,3vw,26px)', fontWeight: 800, marginBottom: 16, color: 'var(--text)' }}>
                Our <span style={{ color: '#1976D2' }}>goals</span>
              </h3>
              <div style={{ fontSize: 'clamp(14px,1.5vw,15px)', color: 'var(--text2)', lineHeight: 1.85, display: 'flex', flexDirection: 'column', gap: 14 }}>
                <p style={{ margin: 0 }}>
                  Empowering teams by providing 120+ built-in tools for project management, communication,
                  HR, analytics, and more — all in one unified platform.
                </p>
                <p style={{ margin: 0 }}>
                  Developing a workspace where every team member feels valued, connected, and heard.
                  Building technology that increases productivity and helps organizations scale while
                  keeping their culture strong across any distance.
                </p>
              </div>
            </div>
          </div>
        </RevealSection>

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
          <div className="fp-cap-label"><Rocket size={14} /> Our Story</div>
          <h2 style={{ fontSize: 'clamp(22px,3.5vw,30px)', fontWeight: 800, marginBottom: 16, letterSpacing: '-0.02em' }}>From one frustration to one workspace</h2>
          <div style={{ fontSize: 'clamp(14px,1.5vw,15px)', color: 'var(--text2)', lineHeight: 1.85, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <p style={{ margin: 0 }}>
              RemoTeam Manager started from a simple frustration: managing a distributed team
              meant juggling a dozen different tools — one for tasks, another for chat, a separate
              one for docs, and yet another for video calls. Context was constantly lost between apps,
              and nothing felt connected.
            </p>
            <p style={{ margin: 0 }}>
              We set out to build a single workspace where projects, communication, and goals live
              together — so teams can focus on shipping great work instead of switching between tabs.
            </p>
            <p style={{ margin: 0 }}>
              Today, RemoTeam Manager is an open-source platform that combines project management,
              real-time chat, Kanban boards, knowledge base, OKR tracking, HR management, calendar,
              file sharing, automations, and AI-powered insights into one cohesive experience.
            </p>
          </div>
        </RevealSection>

        {/* Values */}
        <RevealSection delay={0.1} style={{ marginBottom: 'clamp(40px,6vw,64px)' }}>
          <div className="fp-cap-header">
            <div className="fp-cap-label"><Heart size={14} /> Values</div>
            <h2 className="fp-cap-heading">What We Stand For</h2>
          </div>
          <div className="fp-cap-grid fp-cap-grid-3">
            {VALUES.map((v, i) => (
              <AboutValueCard key={i} value={v} index={i} />
            ))}
          </div>
        </RevealSection>

        {/* Milestones Timeline */}
        <RevealSection delay={0.1} style={{ marginBottom: 'clamp(40px,6vw,64px)' }}>
          <div className="fp-cap-label"><History size={14} /> Timeline</div>
          <h2 style={{ fontSize: 'clamp(22px,3.5vw,30px)', fontWeight: 800, marginBottom: 'clamp(20px,3vw,32px)', letterSpacing: '-0.02em' }}>Our Journey</h2>
          <div style={{ position: 'relative', paddingLeft: 32 }}>
            <div style={{ position: 'absolute', left: 11, top: 0, bottom: 0, width: 2, background: 'linear-gradient(to bottom, var(--brand), var(--accent))', borderRadius: 2 }} />
            {MILESTONES.map((m, i) => {
              const Icon = m.icon;
              return <MilestoneItem key={i} milestone={m} Icon={Icon} index={i} />;
            })}
          </div>
        </RevealSection>

        {/* Connect With Us */}
        <RevealSection delay={0.1} style={{ marginBottom: 'clamp(40px,6vw,64px)' }}>
          <div className="fp-cap-header">
            <div className="fp-cap-label"><Share2 size={14} /> Connect</div>
            <h2 className="fp-cap-heading">Connect With Us</h2>
          </div>
          <div className="fp-cap-grid fp-cap-grid-3">
            {SOCIAL_LINKS.map((link, i) => (
              <SocialCard key={i} link={link} index={i} />
            ))}
          </div>
        </RevealSection>
      </div>

      {/* ═══ CTA ═══ */}
      <section className="fp-bottom-cta">
        <div className="fp-bottom-inner">
          <h2 className="fp-bottom-h">Ready to transform your remote team?</h2>
          <p className="fp-bottom-sub">Join thousands of teams already using RemoTeam to collaborate better.</p>
          <div className="fp-cta-row">
            <Link to="/register" className="fp-cta-primary">
              Get Started Free <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      <style>{MARKETING_SHARED_STYLES + `
        .about-stats-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 16px;
        }
        .about-leadership-heading {
          font-size: clamp(22px,3vw,26px);
          font-weight: 800;
          color: var(--text);
          margin: 0 0 12px;
          letter-spacing: -0.02em;
        }
        .about-leadership-underline {
          width: 48px;
          height: 3px;
          border-radius: 2px;
          background: linear-gradient(90deg, #1565C0, #1976D2);
          margin-bottom: 20px;
        }
        .about-team-grid-v3 {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 300px));
          gap: clamp(20px,3vw,32px);
          text-align: left;
        }
        .about-team-photo-v3 {
          position: relative;
          width: 100%;
          aspect-ratio: 1;
          border-radius: 14px;
          overflow: hidden;
          background: linear-gradient(135deg, #1976D2, #1565C0);
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 16px;
        }
        .about-team-photo-fallback {
          font-size: 48px;
          font-weight: 800;
          color: #fff;
        }
        .about-team-photo-v3 img {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .about-team-info-v3 h3 {
          font-size: 18px;
          font-weight: 800;
          color: var(--text);
          margin: 0 0 2px;
        }
        .about-team-role-text {
          display: block;
          color: #1565C0;
          font-size: 13.5px;
          font-weight: 700;
          margin: 0 0 8px;
        }
        .about-team-bio-v3 {
          font-size: 13.5px;
          color: var(--text2);
          line-height: 1.6;
          margin: 0 0 12px;
        }
        .about-team-socials-inline {
          display: flex;
          gap: 12px;
        }
        .about-team-socials-inline a {
          color: var(--text3);
          display: flex;
          transition: color 0.15s;
        }
        .about-team-socials-inline a:hover {
          color: #1565C0;
        }
        .about-whoweare-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 20px;
        }
        @media (max-width: 640px) {
          .about-team-grid-v3 { grid-template-columns: 1fr; max-width: 420px; margin-left: auto; margin-right: auto; }
        }
        @media (max-width: 768px) {
          .about-stats-grid { grid-template-columns: repeat(2, 1fr); }
          .about-whoweare-grid { grid-template-columns: 1fr; }
        }
        @media (max-width: 480px) {
          .about-stats-grid { grid-template-columns: repeat(2, 1fr); }
        }
      `}</style>
    </div>
  );
}

function AboutValueCard({ value, index }) {
  const { visible, ref } = useReveal();
  return (
    <div
      ref={ref}
      className="fp-cap-card"
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(16px)',
        transition: `opacity 0.5s ease ${index * 0.06}s, transform 0.5s ease ${index * 0.06}s`,
      }}>
      <div className="fp-cap-check">{React.cloneElement(value.icon, { size: 16 })}</div>
      <div>
        <p className="fp-cap-text">{value.title}</p>
        <p className="fp-cap-sub">{value.desc}</p>
      </div>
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
        borderRadius: 8,
        transition: 'border-color 0.15s',
      }}>
        <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--brand)', marginBottom: 4, display: 'block' }}>{m.year}</span>
        <h3 style={{ fontSize: 15, fontWeight: 800, color: 'var(--text)', margin: '0 0 4px' }}>{m.title}</h3>
        <p style={{ fontSize: 13, color: 'var(--text2)', lineHeight: 1.6, margin: 0 }}>{m.desc}</p>
      </div>
    </div>
  );
}

function SocialCard({ link, index }) {
  const { visible, ref } = useReveal();
  const iconMap = {
    linkedin: <LinkedinIcon size={16} />,
    x: <XIcon size={16} />,
    email: <Mail size={16} />,
    phone: <Phone size={16} />,
    globe: <Globe size={16} />,
  };
  return (
    <a ref={ref} href={link.url} target={link.url.startsWith('/') ? undefined : '_blank'} rel="noreferrer"
      className="fp-cap-card"
      style={{
        textDecoration: 'none',
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(16px)',
        transition: `opacity 0.5s ease ${index * 0.05}s, transform 0.5s ease ${index * 0.05}s`,
      }}>
      <div className="fp-cap-check">{iconMap[link.icon]}</div>
      <div>
        <p className="fp-cap-text">{link.name}</p>
        <p className="fp-cap-sub">{link.desc}</p>
      </div>
    </a>
  );
}
