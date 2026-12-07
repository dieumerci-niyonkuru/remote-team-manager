import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Users, Zap, Shield, Globe, Code, Heart, Rocket, Star,
  GitBranch, MessageSquare, CheckSquare, BarChart3, Calendar, Brain,
  Target, Clock, Award, TrendingUp, Sparkles, Mail, Phone, ExternalLink
} from 'lucide-react';

const GithubIcon = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/></svg>
);
const LinkedinIcon = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>
);
const XIcon = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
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
  { name: 'GitHub', desc: 'Explore our open-source projects and contribute', url: 'https://github.com/dieumerci-niyonkuru', color: '#181717', icon: 'github' },
  { name: 'LinkedIn', desc: 'Follow us for updates and opportunities', url: 'https://www.linkedin.com/in/dieu-merci-niyonkuru-7725b1363/', color: '#0A66C2', icon: 'linkedin' },
  { name: 'X (Twitter)', desc: 'Latest news, tips, and announcements', url: 'https://x.com/dieumercin21', color: '#000000', icon: 'x' },
  { name: 'Email', desc: 'Get in touch with our team directly', url: 'mailto:dieumercin21@gmail.com', color: '#EA4335', icon: 'email' },
  { name: 'Phone', desc: 'Call us for support or inquiries', url: 'tel:+250793516483', color: '#25D366', icon: 'phone' },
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
        padding: 'clamp(12px,2vh,24px) clamp(16px,4vw,24px) clamp(24px,3vw,36px)',
        textAlign: 'center',
        borderBottom: '1px solid var(--border)',
        overflow: 'hidden',
      }}>
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 60% 50% at 50% 30%, rgba(25,118,210,0.07), transparent)', pointerEvents: 'none' }} />
        <div style={{ maxWidth: 1200, margin: '0 auto', position: 'relative', zIndex: 1 }}>
          <h1 style={{
            fontSize: 'clamp(28px,5vw,48px)', fontWeight: 800, color: 'var(--text)',
            marginBottom: 6, lineHeight: 1.1, letterSpacing: '-0.03em', marginTop: 0,
          }}>
            Our <span style={{ background: 'linear-gradient(90deg, var(--brand), var(--accent))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Leadership</span> team
          </h1>
          <p style={{ fontSize: 'clamp(15px,1.8vw,17px)', color: 'var(--text2)', lineHeight: 1.7, maxWidth: 560, margin: '0 auto 16px' }}>
            A small, focused team building for the future of remote work from Rwanda.
          </p>

          {/* Team Cards — Big Photos */}
          <div className="about-team-hero-grid">
            {/* Dieu Merci */}
            <div className="about-team-hero-card">
              <div className="about-team-hero-photo">
                <span>DN</span>
                <img src="/founder.jpg" alt="Dieu Merci Niyonkuru" onError={e => { e.currentTarget.style.display = 'none'; }} />
              </div>
              <h3 style={{ fontSize: 'clamp(18px,2.5vw,22px)', fontWeight: 800, color: 'var(--text)', margin: '0 0 4px' }}>Dieu Merci Niyonkuru</h3>
              <p style={{ fontSize: 14, color: '#1976D2', fontWeight: 700, margin: '0 0 10px' }}>Founder & CEO of RemoTeam</p>
              <p style={{ fontSize: 'clamp(13px,1.4vw,14px)', color: 'var(--text2)', lineHeight: 1.7, margin: '0 0 14px', maxWidth: 400 }}>
                Software engineer and entrepreneur passionate about building tools that make remote teams
                more productive. Created RemoTeam to solve the real challenges of distributed work.
              </p>
              <div className="team-social-links" style={{ justifyContent: 'center' }}>
                <a href="https://github.com/dieumerci-niyonkuru" target="_blank" rel="noreferrer" className="team-social-link" style={{ '--sl-color': '#181717' }} title="GitHub"><GithubIcon /></a>
                <a href="https://www.linkedin.com/in/dieu-merci-niyonkuru-7725b1363/" target="_blank" rel="noreferrer" className="team-social-link" style={{ '--sl-color': '#0A66C2' }} title="LinkedIn"><LinkedinIcon /></a>
                <a href="https://x.com/dieumercin21" target="_blank" rel="noreferrer" className="team-social-link" style={{ '--sl-color': '#000000' }} title="X"><XIcon /></a>
                <a href="mailto:dieumercin21@gmail.com" className="team-social-link" style={{ '--sl-color': '#EA4335' }} title="Email"><Mail size={15} /></a>
                <a href="tel:+250793516483" className="team-social-link" style={{ '--sl-color': '#25D366' }} title="Phone"><Phone size={15} /></a>
              </div>
            </div>

            {/* Kellia */}
            <div className="about-team-hero-card">
              <div className="about-team-hero-photo">
                <span>BK</span>
                <img src="/kellia.png" alt="BERWA KAYITARE Kellia" onError={e => { e.currentTarget.style.display = 'none'; }} />
              </div>
              <h3 style={{ fontSize: 'clamp(18px,2.5vw,22px)', fontWeight: 800, color: 'var(--text)', margin: '0 0 4px' }}>BERWA KAYITARE Kellia</h3>
              <p style={{ fontSize: 14, color: '#1976D2', fontWeight: 700, margin: '0 0 10px' }}>Co-Founder & Product Designer</p>
              <p style={{ fontSize: 'clamp(13px,1.4vw,14px)', color: 'var(--text2)', lineHeight: 1.7, margin: '0 0 14px', maxWidth: 400 }}>
                Creative product designer with a keen eye for detail and a passion for user-centered design.
                Drives the design vision that makes RemoTeam beautiful and delightful for teams worldwide.
              </p>
              <div className="team-social-links" style={{ justifyContent: 'center' }}>
                <a href="mailto:berwakellia22@gmail.com" className="team-social-link" style={{ '--sl-color': '#EA4335' }} title="Email"><Mail size={15} /></a>
                <a href="tel:+250791888161" className="team-social-link" style={{ '--sl-color': '#25D366' }} title="Phone"><Phone size={15} /></a>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 1200, margin: '0 auto', padding: 'clamp(36px,6vw,72px) clamp(16px,4vw,40px)' }}>

        {/* Who We Are */}
        <RevealSection delay={0.1} style={{ marginBottom: 'clamp(40px,6vw,64px)' }}>
          <h2 style={{ fontSize: 'clamp(22px,3.5vw,30px)', fontWeight: 800, marginBottom: 24, letterSpacing: '-0.02em', textAlign: 'center' }}>Who we are</h2>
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
          <h2 style={{ fontSize: 'clamp(22px,3.5vw,30px)', fontWeight: 800, marginBottom: 16, letterSpacing: '-0.02em' }}>Our Story</h2>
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

        {/* Connect With Us */}
        <RevealSection delay={0.1} style={{ marginBottom: 'clamp(40px,6vw,64px)' }}>
          <h2 style={{ fontSize: 'clamp(22px,3.5vw,30px)', fontWeight: 800, marginBottom: 8, letterSpacing: '-0.02em' }}>Connect With Us</h2>
          <p style={{ fontSize: 'clamp(14px,1.5vw,15px)', color: 'var(--text2)', marginBottom: 24 }}>
            Follow us and stay connected across all platforms
          </p>
          <div className="about-tech-grid">
            {SOCIAL_LINKS.map((link, i) => (
              <SocialCard key={i} link={link} index={i} />
            ))}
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
            Join thousands of teams already using RemoTeam Manager to collaborate better.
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
        .about-team-hero-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: clamp(20px,3vw,32px);
          margin-top: 8px;
        }
        .about-team-hero-card {
          padding: clamp(20px,3vw,28px) clamp(16px,2.5vw,24px);
          background: var(--bg-card);
          border: 1px solid var(--border);
          border-radius: 20px;
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          transition: border-color 0.3s, box-shadow 0.3s, transform 0.3s;
        }
        .about-team-hero-card:hover {
          border-color: var(--brand);
          box-shadow: 0 16px 48px -8px rgba(25,118,210,0.18);
          transform: translateY(-4px);
        }
        .about-team-hero-photo {
          width: clamp(120px,15vw,160px);
          height: clamp(120px,15vw,160px);
          border-radius: 50%;
          position: relative;
          background: linear-gradient(135deg, #1976D2, #2196F3);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: clamp(36px,5vw,56px);
          font-weight: 800;
          color: #fff;
          box-shadow: 0 12px 36px rgba(25,118,210,0.3);
          border: 4px solid rgba(25,118,210,0.2);
          margin-bottom: 14px;
          overflow: hidden;
        }
        .about-team-hero-photo img {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          border-radius: 50%;
        }
        .team-social-links {
          display: flex;
          gap: 6px;
          margin-top: 12px;
        }
        .team-social-link {
          width: 34px;
          height: 34px;
          border-radius: 10px;
          background: color-mix(in srgb, var(--sl-color, #1976D2) 8%, transparent);
          border: 1px solid color-mix(in srgb, var(--sl-color, #1976D2) 15%, transparent);
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--sl-color, #1976D2);
          text-decoration: none;
          transition: all 0.25s;
        }
        .team-social-link:hover {
          background: var(--sl-color, #1976D2);
          color: #fff;
          border-color: var(--sl-color, #1976D2);
          transform: translateY(-3px);
          box-shadow: 0 6px 16px color-mix(in srgb, var(--sl-color, #1976D2) 35%, transparent);
        }
        .about-whoweare-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 20px;
        }
        @media (max-width: 900px) {
          .about-team-hero-grid { grid-template-columns: 1fr; max-width: 480px; margin-left: auto; margin-right: auto; }
        }
        @media (max-width: 768px) {
          .about-values-grid { grid-template-columns: repeat(2, 1fr); }
          .about-stats-grid { grid-template-columns: repeat(2, 1fr); }
          .about-tech-grid { grid-template-columns: repeat(2, 1fr); }
          .about-whoweare-grid { grid-template-columns: 1fr; }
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

function SocialCard({ link, index }) {
  const [hovered, setHovered] = useState(false);
  const { visible, ref } = useReveal();
  const iconMap = {
    github: <GithubIcon size={18} />,
    linkedin: <LinkedinIcon size={18} />,
    x: <XIcon size={18} />,
    email: <Mail size={18} />,
    phone: <Phone size={18} />,
    globe: <Globe size={18} />,
  };
  return (
    <a ref={ref} href={link.url} target={link.url.startsWith('/') ? undefined : '_blank'} rel="noreferrer"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'block', padding: '18px 20px', textDecoration: 'none',
        background: hovered ? `color-mix(in srgb, ${link.color} 6%, var(--bg-card))` : 'var(--bg-card)',
        border: `1px solid ${hovered ? link.color : 'var(--border)'}`,
        borderRadius: 14,
        opacity: visible ? 1 : 0,
        transform: visible ? (hovered ? 'translateY(-4px)' : 'translateY(0)') : 'translateY(20px)',
        transition: `all 0.5s cubic-bezier(0.4,0,0.2,1) ${index * 0.06}s`,
        boxShadow: hovered ? `0 12px 32px -8px color-mix(in srgb, ${link.color} 25%, transparent)` : 'none',
      }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
        <div style={{
          width: 36, height: 36, borderRadius: 10,
          background: `color-mix(in srgb, ${link.color} 10%, transparent)`,
          border: `1px solid color-mix(in srgb, ${link.color} 18%, transparent)`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: link.color, transition: 'all 0.25s',
          ...(hovered ? { background: link.color, color: '#fff' } : {}),
        }}>
          {iconMap[link.icon]}
        </div>
        <h4 style={{ fontSize: 14, fontWeight: 800, color: 'var(--text)', margin: 0 }}>{link.name}</h4>
      </div>
      <p style={{ fontSize: 12, color: 'var(--text2)', lineHeight: 1.5, margin: 0 }}>{link.desc}</p>
    </a>
  );
}
