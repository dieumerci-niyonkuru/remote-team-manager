import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  HelpCircle, Shield, FileText, Users, Lock, Eye, Bell,
  CreditCard, Globe, Mail, Phone, MessageSquare, ChevronDown,
  ChevronRight, ArrowRight, Play, BookOpen, Zap, Video,
  CheckSquare, FolderKanban, Sparkles, Calendar, Clock,
  Target, Heart, AlertTriangle, Search, Rocket, LifeBuoy,
  Star, Layers, Award, Compass
} from 'lucide-react';

const QUICK_NAV = [
  { label: 'Getting Started', href: '#getting-started', icon: Rocket },
  { label: 'Features', href: '#features', icon: Layers },
  { label: 'Policies', href: '#policies', icon: Shield },
  { label: 'FAQ', href: '#faq', icon: HelpCircle },
  { label: 'Contact', href: '#contact', icon: LifeBuoy },
];

const GETTING_STARTED = [
  {
    title: 'Create Your Workspace',
    desc: 'Sign up and set up your team workspace in under 2 minutes. Choose a name, invite members, and start collaborating.',
    icon: FolderKanban,
    link: '/register',
    linkLabel: 'Create Workspace',
    color: '#1976D2',
  },
  {
    title: 'Invite Your Team',
    desc: 'Send email invitations to your teammates. They\'ll get a link to join your workspace instantly — no separate signup needed.',
    icon: Users,
    link: '/register',
    linkLabel: 'Get Started',
    color: '#1565C0',
  },
  {
    title: 'Set Up Your First Project',
    desc: 'Create a project board, add tasks, and assign work to your team. Use Kanban, list, or calendar views to track progress.',
    icon: CheckSquare,
    link: '/login?demo=1',
    linkLabel: 'Try Demo',
    color: '#2196F3',
  },
  {
    title: 'Start Communicating',
    desc: 'Open the chat, create channels, and start messaging your team. Use threads for focused conversations and @mentions for quick pings.',
    icon: MessageSquare,
    link: '/login?demo=1',
    linkLabel: 'Try Demo',
    color: '#42A5F5',
  },
];

const FEATURES_OVERVIEW = [
  { name: 'Dashboard', desc: 'Real-time overview of tasks, projects, and team activity', icon: Compass, to: '/dashboard' },
  { name: 'Projects', desc: 'Kanban boards, Gantt timelines, and milestone tracking', icon: FolderKanban, to: '/projects' },
  { name: 'Tasks', desc: 'Create, assign, and track tasks with priorities and due dates', icon: CheckSquare, to: '/tasks' },
  { name: 'Team Chat', desc: 'Channels, DMs, threads, and file sharing', icon: MessageSquare, to: '/chat' },
  { name: 'Video Meetings', desc: 'HD video calls with screen sharing and recording', icon: Video, to: '/call' },
  { name: 'Wiki & Docs', desc: 'Collaborative knowledge base with rich editing', icon: BookOpen, to: '/wiki' },
  { name: 'AI Assistant', desc: 'AI-powered insights, summaries, and writing help', icon: Sparkles, to: '/ai' },
  { name: 'Calendar', desc: 'Shared team calendar with timezone support', icon: Calendar, to: '/calendar' },
  { name: 'Time Tracker', desc: 'Log hours, generate timesheets, track billable time', icon: Clock, to: '/time-tracker' },
  { name: 'OKR & Goals', desc: 'Set objectives and key results, track progress', icon: Target, to: '/okr' },
  { name: 'Automations', desc: 'No-code rules and triggers for workflow automation', icon: Zap, to: '/automations' },
  { name: 'HR Module', desc: 'Onboarding, reviews, attendance, and employee records', icon: Users, to: '/hr' },
  { name: 'Analytics', desc: 'Dashboards and reports on team productivity', icon: Search, to: '/analytics' },
  { name: 'Team Health', desc: 'Pulse surveys, mood tracking, and engagement', icon: Heart, to: '/team-health' },
  { name: 'Incidents', desc: 'Incident logging, tracking, and post-mortems', icon: AlertTriangle, to: '/incidents' },
  { name: 'Integrations', desc: 'Connect 50+ tools: Slack, Google, GitHub, and more', icon: Globe, to: '/integrations' },
];

const POLICIES = [
  {
    id: 'privacy',
    title: 'Privacy Policy',
    icon: Eye,
    summary: 'How we collect, use, and protect your personal data.',
    content: [
      { q: 'What data does RemoTeam collect?', a: 'We collect only the information necessary to provide our service: your name, email address, workspace data (projects, tasks, messages), and usage analytics. We never sell your data to third parties.' },
      { q: 'How is my data stored?', a: 'All data is encrypted at rest (AES-256) and in transit (TLS 1.3). Data is stored in secure, SOC 2 compliant data centers with redundant backups across multiple regions.' },
      { q: 'Can I export or delete my data?', a: 'Yes. You can export all your workspace data at any time via Settings > Data Export in CSV, JSON, or PDF formats. You can also request complete account deletion, and we will remove all your data within 30 days.' },
      { q: 'Does RemoTeam use my data for AI training?', a: 'No. Your workspace data is never used to train AI models. The AI Assistant processes your queries in real-time and does not retain or learn from your content.' },
      { q: 'How long is data retained?', a: 'Active workspace data is retained as long as your account is active. After account deletion, data is purged from all systems within 30 days. Backups are rotated and purged within 90 days.' },
    ],
  },
  {
    id: 'terms',
    title: 'Terms of Service',
    icon: FileText,
    summary: 'The rules and agreements that govern your use of RemoTeam.',
    content: [
      { q: 'Who can use RemoTeam?', a: 'RemoTeam is available to individuals and organizations worldwide. Users must be at least 16 years old. By creating an account, you agree to use the platform lawfully and respect other users.' },
      { q: 'What is included in the free plan?', a: 'The free plan includes unlimited projects, tasks, and team chat for up to 10 members. It includes 5 GB file storage, basic analytics, and access to core features. No credit card required.' },
      { q: 'What are the usage limits?', a: 'Free workspaces support up to 10 members and 5 GB storage. Paid plans support unlimited members, 100 GB+ storage, advanced analytics, priority support, and enterprise security features.' },
      { q: 'Can I cancel my subscription anytime?', a: 'Yes. You can downgrade or cancel your paid subscription at any time. You will retain access to paid features until the end of your current billing period. No cancellation fees apply.' },
      { q: 'What happens to my data if I cancel?', a: 'Your data remains accessible for 30 days after cancellation. During this period, you can export everything. After 30 days, data is archived for 60 more days, then permanently deleted.' },
    ],
  },
  {
    id: 'security',
    title: 'Security Policy',
    icon: Shield,
    summary: 'Enterprise-grade security measures protecting your workspace.',
    content: [
      { q: 'How does RemoTeam protect my account?', a: 'We support two-factor authentication (2FA), session management, and login alerts. Passwords are hashed with bcrypt and never stored in plain text. Failed login attempts are rate-limited.' },
      { q: 'Is data encrypted?', a: 'Yes. All data is encrypted at rest using AES-256 encryption and in transit using TLS 1.3. File uploads are scanned for malware before storage. API keys and tokens are encrypted and rotated regularly.' },
      { q: 'What about role-based access?', a: 'RemoTeam supports granular role-based access control (RBAC). Workspace owners can define roles (Owner, Admin, Manager, Member, Guest) with specific permissions for each feature and project.' },
      { q: 'Does RemoTeam support SSO?', a: 'Yes. Enterprise plans support Single Sign-On (SSO) via SAML 2.0 and OAuth 2.0 with providers like Google Workspace, Microsoft Entra ID, and Okta. SSO enforces your organization\'s authentication policies.' },
      { q: 'How are incidents handled?', a: 'We maintain a 24/7 security monitoring system. Any security incident is responded to within 1 hour, with affected users notified within 24 hours. Post-incident reports are published on our status page.' },
    ],
  },
  {
    id: 'acceptable',
    title: 'Acceptable Use',
    icon: CheckSquare,
    summary: 'Guidelines for responsible and respectful platform use.',
    content: [
      { q: 'What is not allowed on RemoTeam?', a: 'Users may not use RemoTeam for illegal activities, harassment, spam, distribution of malware, unauthorized data scraping, or any activity that disrupts the service for others. Violations may result in account suspension.' },
      { q: 'Can I use RemoTeam for commercial purposes?', a: 'Yes. RemoTeam is designed for professional and commercial use. You may manage client projects, track billable time, and collaborate with external partners within the platform.' },
      { q: 'What about file sharing?', a: 'You may share work-related files within your workspace. Do not upload illegal content, copyrighted material you don\'t have rights to, or files containing malware. File uploads are scanned automatically.' },
      { q: 'How do I report a violation?', a: 'If you encounter content or behavior that violates our policies, report it via the Service Desk (Help > Report an Issue) or email us directly. We review all reports within 24 hours.' },
    ],
  },
  {
    id: 'cookies',
    title: 'Cookie Policy',
    icon: Globe,
    summary: 'What cookies we use and how to control them.',
    content: [
      { q: 'What cookies does RemoTeam use?', a: 'We use essential cookies for authentication and session management, and optional analytics cookies to understand usage patterns. We do not use advertising or tracking cookies.' },
      { q: 'Can I control cookies?', a: 'Yes. Essential cookies are required for the platform to function. Analytics cookies can be disabled in your browser settings or via our cookie consent banner. The platform works fully without analytics cookies.' },
      { q: 'Do third-party services set cookies?', a: 'If you use integrations (e.g., Google Calendar sync), those services may set their own cookies according to their privacy policies. RemoTeam does not control third-party cookies.' },
    ],
  },
  {
    id: 'billing',
    title: 'Billing & Refunds',
    icon: CreditCard,
    summary: 'Payment processing, free trials, and our refund policy.',
    content: [
      { q: 'How does billing work?', a: 'Paid plans are billed monthly or annually. Annual plans receive a 20% discount. Payment is processed securely via Stripe. We accept all major credit cards and bank transfers for enterprise plans.' },
      { q: 'Is there a free trial?', a: 'Yes. All paid plans include a 14-day free trial with full access to all features. No credit card required to start. You can downgrade to the free plan at any time if you decide not to continue.' },
      { q: 'What is your refund policy?', a: 'If you\'re not satisfied within the first 30 days of a paid plan, we offer a full refund — no questions asked. After 30 days, refunds are prorated for the remaining billing period.' },
      { q: 'How do I update my payment method?', a: 'Go to Settings > Billing in your workspace. You can update your credit card, switch between monthly and annual billing, or download invoices for your records.' },
    ],
  },
];

const CONTACT = [
  { label: 'Email Support', desc: 'Get help from our team directly via email', value: 'dieumercin21@gmail.com', icon: Mail, href: 'mailto:dieumercin21@gmail.com', gradient: 'linear-gradient(135deg, #1976D2, #1565C0)' },
  { label: 'Phone Support', desc: 'Call us for urgent inquiries and support', value: '+250 793 516 483', icon: Phone, href: 'tel:+250793516483', gradient: 'linear-gradient(135deg, #1565C0, #0D47A1)' },
  { label: 'Live Chat', desc: 'Chat with us directly inside the platform', value: 'Available in workspace', icon: MessageSquare, href: '/login', gradient: 'linear-gradient(135deg, #2196F3, #1976D2)' },
  { label: 'Service Desk', desc: 'Submit and track support tickets', value: 'Track your requests', icon: LifeBuoy, href: '/service-desk', gradient: 'linear-gradient(135deg, #42A5F5, #2196F3)' },
];

const FAQ_ITEMS = [
  { q: 'Is RemoTeam free to use?', a: 'Yes! RemoTeam offers a generous free plan with unlimited projects, tasks, and team chat for up to 10 members. Paid plans add advanced features like unlimited members, priority support, and enterprise security.' },
  { q: 'How many team members can I add?', a: 'The free plan supports up to 10 members per workspace. Paid plans support unlimited members. You can invite people via email, and they can join with one click — no separate registration required.' },
  { q: 'Can I use RemoTeam on mobile?', a: 'RemoTeam is fully responsive and works on any device — desktop, tablet, or phone. Access your workspace through any modern web browser. Native mobile apps are coming soon.' },
  { q: 'Does RemoTeam support multiple languages?', a: 'Yes. RemoTeam supports 20+ languages including English, French, Spanish, German, Portuguese, Kinyarwanda, Swahili, Chinese, Japanese, Korean, Arabic, and more. Switch languages via the region selector.' },
  { q: 'Can I integrate with tools I already use?', a: 'Absolutely. RemoTeam integrates with 50+ popular tools including Google Workspace, Microsoft 365, Slack, GitHub, Figma, Jira, and more. You can also build custom integrations via our API.' },
  { q: 'How do I get help if I\'m stuck?', a: 'You can reach us via email, phone, or the in-app Service Desk. Our team typically responds within a few hours during business hours.' },
  { q: 'Is my data backed up?', a: 'Yes. We perform automated daily backups with point-in-time recovery. Backups are encrypted and stored across multiple geographic regions for disaster recovery.' },
  { q: 'Can I try the platform before signing up?', a: 'Yes! Click "Try Demo" anywhere on the site to access a fully functional demo workspace. No signup or credit card required — explore all features instantly.' },
];

function Accordion({ items }) {
  const [open, setOpen] = useState(null);
  return (
    <div className="hp-accordion">
      {items.map((item, i) => (
        <div key={i} className={`hp-acc-item${open === i ? ' hp-acc-open' : ''}`}>
          <button className="hp-acc-btn" onClick={() => setOpen(open === i ? null : i)}>
            <span className="hp-acc-q">{item.q}</span>
            <span className="hp-acc-icon-wrap">
              <ChevronDown size={16} className="hp-acc-chevron" />
            </span>
          </button>
          <div className={`hp-acc-body${open === i ? ' hp-acc-body-open' : ''}`}>
            <div className="hp-acc-answer">
              <p>{item.a}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Help() {
  const [activePolicy, setActivePolicy] = useState('privacy');
  const currentPolicy = POLICIES.find(p => p.id === activePolicy);

  return (
    <div className="hp-root">
      <style>{hpStyles}</style>

      {/* ═══ HERO ═══ */}
      <section className="hp-hero">
        <div className="hp-hero-bg" aria-hidden="true">
          <div className="hp-hero-orb hp-hero-orb-1" />
          <div className="hp-hero-orb hp-hero-orb-2" />
          <div className="hp-hero-orb hp-hero-orb-3" />
          <div className="hp-hero-grid" />
          <div className="hp-hero-glow" />
        </div>

        <div className="hp-hero-content">
          <div className="hp-hero-badge">
            <Star size={12} /> Help & Documentation
          </div>
          <h1 className="hp-hero-title">
            How can we <span className="hp-gradient-text">help you?</span>
          </h1>
          <p className="hp-hero-sub">
            Everything you need to know about RemoTeam — getting started guides, platform features,
            policies, frequently asked questions, and direct support channels.
          </p>

          <div className="hp-quick-nav">
            {QUICK_NAV.map(n => {
              const Icon = n.icon;
              return (
                <a key={n.label} href={n.href} className="hp-quick-pill">
                  <Icon size={14} />
                  {n.label}
                </a>
              );
            })}
          </div>
        </div>
      </section>

      {/* ═══ GETTING STARTED ═══ */}
      <section className="hp-section" id="getting-started">
        <div className="hp-section-inner">
          <div className="hp-section-header">
            <div className="hp-section-label"><Rocket size={14} /> Getting Started</div>
            <h2 className="hp-section-title">Set up in 4 simple steps</h2>
            <p className="hp-section-sub">From sign-up to your first project — be productive in minutes, not days.</p>
          </div>
          <div className="hp-steps-grid">
            {GETTING_STARTED.map((step, i) => {
              const Icon = step.icon;
              return (
                <div key={i} className="hp-step-card">
                  <div className="hp-step-top">
                    <div className="hp-step-num-ring" style={{ '--step-color': step.color }}>
                      <span>{i + 1}</span>
                    </div>
                    {i < GETTING_STARTED.length - 1 && <div className="hp-step-connector" />}
                  </div>
                  <div className="hp-step-icon" style={{ background: `linear-gradient(135deg, ${step.color}, ${step.color}dd)` }}>
                    <Icon size={20} />
                  </div>
                  <h3 className="hp-step-title">{step.title}</h3>
                  <p className="hp-step-desc">{step.desc}</p>
                  <Link to={step.link} className="hp-step-link">
                    {step.linkLabel} <ArrowRight size={13} />
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ═══ FEATURES ═══ */}
      <section className="hp-section hp-section-alt" id="features">
        <div className="hp-section-inner">
          <div className="hp-section-header">
            <div className="hp-section-label"><Layers size={14} /> Platform Features</div>
            <h2 className="hp-section-title">Everything your team needs</h2>
            <p className="hp-section-sub">16+ powerful tools — all included, all integrated, all in one workspace.</p>
          </div>
          <div className="hp-features-grid">
            {FEATURES_OVERVIEW.map((f, i) => {
              const Icon = f.icon;
              return (
                <Link key={i} to={f.to} className="hp-feature-card">
                  <div className="hp-feature-icon"><Icon size={18} /></div>
                  <div className="hp-feature-body">
                    <div className="hp-feature-name">{f.name}</div>
                    <div className="hp-feature-desc">{f.desc}</div>
                  </div>
                  <ArrowRight size={14} className="hp-feature-arrow" />
                </Link>
              );
            })}
          </div>
          <div className="hp-features-more">
            <Link to="/" className="hp-link-btn">
              Explore all 60+ features <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </section>

      {/* ═══ POLICIES ═══ */}
      <section className="hp-section" id="policies">
        <div className="hp-section-inner">
          <div className="hp-section-header">
            <div className="hp-section-label"><Shield size={14} /> Policies & Legal</div>
            <h2 className="hp-section-title">Transparent by default</h2>
            <p className="hp-section-sub">Clear policies that protect you, your data, and your team.</p>
          </div>

          <div className="hp-policy-layout">
            <div className="hp-policy-sidebar">
              {POLICIES.map(p => {
                const Icon = p.icon;
                return (
                  <button
                    key={p.id}
                    className={`hp-policy-tab${activePolicy === p.id ? ' hp-policy-tab-active' : ''}`}
                    onClick={() => setActivePolicy(p.id)}
                  >
                    <div className="hp-policy-tab-icon"><Icon size={16} /></div>
                    <div className="hp-policy-tab-info">
                      <span className="hp-policy-tab-name">{p.title}</span>
                      <span className="hp-policy-tab-desc">{p.summary}</span>
                    </div>
                    <ChevronRight size={14} className="hp-policy-tab-arrow" />
                  </button>
                );
              })}
            </div>

            <div className="hp-policy-content">
              {currentPolicy && (
                <>
                  <div className="hp-policy-header">
                    <div className="hp-policy-header-icon">
                      {(() => { const Icon = currentPolicy.icon; return <Icon size={22} />; })()}
                    </div>
                    <div>
                      <h3 className="hp-policy-header-title">{currentPolicy.title}</h3>
                      <p className="hp-policy-header-desc">{currentPolicy.summary}</p>
                    </div>
                  </div>
                  <Accordion items={currentPolicy.content} />
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ═══ FAQ ═══ */}
      <section className="hp-section hp-section-alt" id="faq">
        <div className="hp-section-inner">
          <div className="hp-section-header">
            <div className="hp-section-label"><HelpCircle size={14} /> FAQ</div>
            <h2 className="hp-section-title">Frequently asked questions</h2>
            <p className="hp-section-sub">Quick answers to common questions about RemoTeam.</p>
          </div>
          <div className="hp-faq-wrap">
            <Accordion items={FAQ_ITEMS} />
          </div>
        </div>
      </section>

      {/* ═══ CONTACT ═══ */}
      <section className="hp-section" id="contact">
        <div className="hp-section-inner">
          <div className="hp-section-header">
            <div className="hp-section-label"><LifeBuoy size={14} /> Support</div>
            <h2 className="hp-section-title">Get in touch</h2>
            <p className="hp-section-sub">Our team is here to help. Reach out through any channel.</p>
          </div>
          <div className="hp-contact-grid">
            {CONTACT.map((c, i) => {
              const Icon = c.icon;
              const isExternal = c.href.startsWith('mailto:') || c.href.startsWith('tel:');
              const Tag = isExternal ? 'a' : Link;
              const props = isExternal ? { href: c.href } : { to: c.href };
              return (
                <Tag key={i} {...props} className="hp-contact-card">
                  <div className="hp-contact-icon" style={{ background: c.gradient }}>
                    <Icon size={22} />
                  </div>
                  <h3 className="hp-contact-label">{c.label}</h3>
                  <p className="hp-contact-desc">{c.desc}</p>
                  <span className="hp-contact-value">{c.value}</span>
                </Tag>
              );
            })}
          </div>
        </div>
      </section>

      {/* ═══ BOTTOM CTA ═══ */}
      <section className="hp-bottom-cta">
        <div className="hp-bottom-bg" aria-hidden="true">
          <div className="hp-bottom-orb-1" />
          <div className="hp-bottom-orb-2" />
        </div>
        <div className="hp-bottom-inner">
          <Award size={36} className="hp-bottom-icon" />
          <h2>Ready to transform how your team works?</h2>
          <p>Join thousands of remote teams building something great with RemoTeam.</p>
          <div className="hp-cta-row">
            <Link to="/register" className="hp-cta-primary">
              Open RemoTeam <ArrowRight size={16} />
            </Link>
            <Link to="/login?demo=1" className="hp-cta-secondary">
              <Play size={14} fill="#1976D2" /> Try Demo — Free
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

const hpStyles = `
  .hp-root {
    min-height: 100vh;
    background: var(--bg);
  }

  /* ═══════════════ HERO ═══════════════ */
  .hp-hero {
    position: relative;
    padding: clamp(110px,14vh,180px) clamp(16px,4vw,24px) clamp(60px,8vh,100px);
    text-align: center;
    overflow: hidden;
  }
  .hp-hero-bg {
    position: absolute; inset: 0; pointer-events: none; overflow: hidden;
  }
  .hp-hero-orb-1 {
    position: absolute; top: -120px; right: 5%;
    width: 500px; height: 500px; border-radius: 50%;
    background: radial-gradient(circle, rgba(25,118,210,0.12) 0%, transparent 65%);
    animation: hp-float 20s ease-in-out infinite;
  }
  .hp-hero-orb-2 {
    position: absolute; bottom: -80px; left: 2%;
    width: 400px; height: 400px; border-radius: 50%;
    background: radial-gradient(circle, rgba(33,150,243,0.09) 0%, transparent 65%);
    animation: hp-float 25s ease-in-out infinite reverse;
  }
  .hp-hero-orb-3 {
    position: absolute; top: 20%; left: 50%;
    width: 300px; height: 300px; border-radius: 50%;
    background: radial-gradient(circle, rgba(21,101,192,0.06) 0%, transparent 65%);
    animation: hp-float 18s ease-in-out infinite 5s;
  }
  .hp-hero-grid {
    position: absolute; inset: 0;
    background-image:
      linear-gradient(rgba(25,118,210,0.035) 1px, transparent 1px),
      linear-gradient(90deg, rgba(25,118,210,0.035) 1px, transparent 1px);
    background-size: 56px 56px;
    mask-image: radial-gradient(ellipse 50% 50% at 50% 45%, black 10%, transparent 100%);
    -webkit-mask-image: radial-gradient(ellipse 50% 50% at 50% 45%, black 10%, transparent 100%);
  }
  .hp-hero-glow {
    position: absolute; top: 30%; left: 50%; transform: translate(-50%, -50%);
    width: 600px; height: 300px;
    background: radial-gradient(ellipse, rgba(25,118,210,0.08) 0%, transparent 70%);
    filter: blur(40px);
  }
  @keyframes hp-float {
    0%, 100% { transform: translate(0, 0) scale(1); }
    33% { transform: translate(15px, -20px) scale(1.03); }
    66% { transform: translate(-10px, 10px) scale(0.97); }
  }

  .hp-hero-content {
    position: relative; z-index: 1;
    max-width: 800px; width: 100%; margin: 0 auto;
  }
  .hp-hero-badge {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 7px 16px; border-radius: 50px;
    background: rgba(25,118,210,0.08);
    border: 1px solid rgba(25,118,210,0.15);
    color: #1976D2; font-size: 12px; font-weight: 700;
    letter-spacing: 0.03em; margin-bottom: 20px;
  }
  .hp-hero-title {
    font-size: clamp(32px,5vw,52px);
    font-weight: 900; letter-spacing: -0.04em;
    color: var(--text); margin: 0 0 16px; line-height: 1.1;
  }
  .hp-gradient-text {
    background: linear-gradient(135deg, #1976D2, #42A5F5);
    -webkit-background-clip: text; -webkit-text-fill-color: transparent;
    background-clip: text;
  }
  .hp-hero-sub {
    font-size: clamp(15px,1.5vw,17px);
    color: var(--text2); line-height: 1.75; margin: 0 0 32px;
    max-width: 700px; margin-left: auto; margin-right: auto;
  }

  .hp-quick-nav {
    display: flex; flex-wrap: wrap; justify-content: center; gap: 8px;
  }
  .hp-quick-pill {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 9px 18px; border-radius: 50px;
    background: var(--bg2); border: 1px solid var(--border);
    color: var(--text); font-size: 13px; font-weight: 700;
    text-decoration: none; transition: all 0.2s;
    backdrop-filter: blur(8px);
  }
  .hp-quick-pill:hover {
    border-color: #1976D2; color: #1976D2;
    background: rgba(25,118,210,0.06);
    transform: translateY(-1px);
    box-shadow: 0 4px 16px rgba(25,118,210,0.1);
  }

  /* ═══════════════ SECTIONS ═══════════════ */
  .hp-section {
    padding: clamp(56px,8vh,96px) clamp(16px,4vw,24px);
  }
  .hp-section-alt {
    background: var(--bg2);
    border-top: 1px solid var(--border);
    border-bottom: 1px solid var(--border);
  }
  .hp-section-inner {
    max-width: 1200px; margin: 0 auto;
  }
  .hp-section-header {
    text-align: center; margin-bottom: 44px;
  }
  .hp-section-label {
    display: inline-flex; align-items: center; gap: 6px;
    font-size: 12px; font-weight: 800; color: #1976D2;
    text-transform: uppercase; letter-spacing: 0.08em;
    margin-bottom: 10px;
  }
  .hp-section-title {
    font-size: clamp(24px,3.5vw,36px);
    font-weight: 900; letter-spacing: -0.03em;
    color: var(--text); margin: 0 0 10px; line-height: 1.15;
  }
  .hp-section-sub {
    font-size: 15px; color: var(--text2);
    line-height: 1.65; margin: 0;
    max-width: 600px; margin-left: auto; margin-right: auto;
  }

  /* ═══════════════ STEPS ═══════════════ */
  .hp-steps-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 0;
  }
  .hp-step-card {
    position: relative;
    padding: 0 20px 24px;
    text-align: center;
  }
  .hp-step-top {
    position: relative;
    display: flex; align-items: center; justify-content: center;
    padding: 20px 0;
  }
  .hp-step-num-ring {
    width: 40px; height: 40px; border-radius: 50%;
    background: rgba(25,118,210,0.08);
    border: 2.5px solid var(--step-color, #1976D2);
    display: flex; align-items: center; justify-content: center;
    position: relative; z-index: 2;
  }
  .hp-step-num-ring span {
    font-size: 15px; font-weight: 900; color: var(--step-color, #1976D2);
  }
  .hp-step-connector {
    position: absolute; top: 50%; left: calc(50% + 24px); right: -50%;
    height: 2px;
    background: linear-gradient(90deg, rgba(25,118,210,0.3), rgba(25,118,210,0.08));
    z-index: 1;
  }
  .hp-step-icon {
    width: 48px; height: 48px; border-radius: 14px;
    color: #fff;
    display: flex; align-items: center; justify-content: center;
    margin: 0 auto 16px;
    box-shadow: 0 6px 20px rgba(25,118,210,0.2);
  }
  .hp-step-title {
    font-size: 15px; font-weight: 800;
    color: var(--text); margin: 0 0 8px;
  }
  .hp-step-desc {
    font-size: 13px; color: var(--text2);
    line-height: 1.65; margin: 0 0 16px;
  }
  .hp-step-link {
    display: inline-flex; align-items: center; gap: 5px;
    font-size: 13px; font-weight: 700; color: #1976D2;
    text-decoration: none; transition: gap 0.2s;
    padding: 6px 14px; border-radius: 8px;
    background: rgba(25,118,210,0.06);
  }
  .hp-step-link:hover { gap: 8px; background: rgba(25,118,210,0.1); }

  /* ═══════════════ FEATURES ═══════════════ */
  .hp-features-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 10px;
  }
  .hp-feature-card {
    display: flex; align-items: center; gap: 14px;
    padding: 16px 18px; border-radius: 14px;
    background: var(--bg); border: 1px solid var(--border);
    text-decoration: none; transition: all 0.25s;
    position: relative; overflow: hidden;
  }
  .hp-feature-card::before {
    content: ''; position: absolute; inset: 0;
    background: linear-gradient(135deg, rgba(25,118,210,0.04) 0%, transparent 60%);
    opacity: 0; transition: opacity 0.25s;
  }
  .hp-feature-card:hover::before { opacity: 1; }
  .hp-feature-card:hover {
    border-color: rgba(25,118,210,0.25);
    transform: translateY(-1px);
    box-shadow: 0 4px 20px rgba(25,118,210,0.08);
  }
  .hp-feature-icon {
    width: 40px; height: 40px; border-radius: 11px;
    background: rgba(25,118,210,0.08); color: #1976D2;
    display: flex; align-items: center; justify-content: center;
    flex-shrink: 0; position: relative; z-index: 1;
    transition: all 0.25s;
  }
  .hp-feature-card:hover .hp-feature-icon {
    background: linear-gradient(135deg, #1976D2, #42A5F5);
    color: #fff;
    box-shadow: 0 4px 14px rgba(25,118,210,0.25);
  }
  .hp-feature-body { position: relative; z-index: 1; flex: 1; min-width: 0; }
  .hp-feature-name {
    font-size: 14px; font-weight: 800; color: var(--text);
    margin-bottom: 2px;
  }
  .hp-feature-desc {
    font-size: 12.5px; color: var(--text3); line-height: 1.45;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .hp-feature-arrow {
    color: var(--text3); flex-shrink: 0;
    opacity: 0; transition: all 0.25s; transform: translateX(-4px);
    position: relative; z-index: 1;
  }
  .hp-feature-card:hover .hp-feature-arrow { opacity: 1; color: #1976D2; transform: translateX(0); }

  .hp-features-more {
    text-align: center; margin-top: 28px;
  }
  .hp-link-btn {
    display: inline-flex; align-items: center; gap: 6px;
    font-size: 14px; font-weight: 700; color: #1976D2;
    text-decoration: none; padding: 10px 20px; border-radius: 10px;
    background: rgba(25,118,210,0.06); border: 1px solid rgba(25,118,210,0.15);
    transition: all 0.2s;
  }
  .hp-link-btn:hover {
    background: rgba(25,118,210,0.1); border-color: rgba(25,118,210,0.3);
    transform: translateY(-1px);
  }

  /* ═══════════════ POLICIES ═══════════════ */
  .hp-policy-layout {
    display: flex; gap: 28px; min-height: 420px;
  }
  .hp-policy-sidebar {
    flex-shrink: 0; width: 280px;
    display: flex; flex-direction: column; gap: 6px;
  }
  .hp-policy-tab {
    display: flex; align-items: center; gap: 12px;
    padding: 14px 16px; border-radius: 14px;
    background: var(--bg2); border: 1.5px solid transparent;
    color: var(--text2); cursor: pointer; font-family: inherit;
    text-align: left; transition: all 0.2s;
  }
  .hp-policy-tab:hover {
    background: rgba(25,118,210,0.04); border-color: var(--border);
  }
  .hp-policy-tab-active {
    background: rgba(25,118,210,0.06) !important;
    border-color: rgba(25,118,210,0.25) !important;
    box-shadow: 0 2px 12px rgba(25,118,210,0.08);
  }
  .hp-policy-tab-icon {
    width: 36px; height: 36px; border-radius: 10px;
    background: rgba(25,118,210,0.08); color: #1976D2;
    display: flex; align-items: center; justify-content: center;
    flex-shrink: 0; transition: all 0.2s;
  }
  .hp-policy-tab-active .hp-policy-tab-icon {
    background: linear-gradient(135deg, #1976D2, #42A5F5); color: #fff;
    box-shadow: 0 4px 12px rgba(25,118,210,0.2);
  }
  .hp-policy-tab-info { flex: 1; min-width: 0; }
  .hp-policy-tab-name {
    display: block; font-size: 14px; font-weight: 700;
    color: var(--text); line-height: 1.3;
  }
  .hp-policy-tab-active .hp-policy-tab-name { color: #1976D2; }
  .hp-policy-tab-desc {
    display: none; font-size: 12px; color: var(--text3);
    line-height: 1.4; margin-top: 2px;
  }
  .hp-policy-tab-active .hp-policy-tab-desc { display: block; }
  .hp-policy-tab-arrow {
    color: var(--text3); flex-shrink: 0;
    opacity: 0; transition: all 0.2s;
  }
  .hp-policy-tab-active .hp-policy-tab-arrow { opacity: 1; color: #1976D2; }

  .hp-policy-content {
    flex: 1; min-width: 0;
    background: var(--bg2); border: 1px solid var(--border);
    border-radius: 18px; padding: 28px;
  }
  .hp-policy-header {
    display: flex; align-items: center; gap: 14px;
    margin-bottom: 24px; padding-bottom: 20px;
    border-bottom: 1px solid var(--border);
  }
  .hp-policy-header-icon {
    width: 44px; height: 44px; border-radius: 12px;
    background: linear-gradient(135deg, #1976D2, #42A5F5);
    color: #fff;
    display: flex; align-items: center; justify-content: center;
    flex-shrink: 0;
    box-shadow: 0 4px 14px rgba(25,118,210,0.2);
  }
  .hp-policy-header-title {
    font-size: 20px; font-weight: 900;
    color: var(--text); margin: 0 0 2px; letter-spacing: -0.02em;
  }
  .hp-policy-header-desc {
    font-size: 13px; color: var(--text3); margin: 0; line-height: 1.4;
  }

  /* ═══════════════ ACCORDION ═══════════════ */
  .hp-accordion {
    display: flex; flex-direction: column; gap: 8px;
  }
  .hp-acc-item {
    border: 1px solid var(--border);
    border-radius: 14px; overflow: hidden;
    background: var(--bg);
    transition: all 0.25s;
  }
  .hp-acc-open {
    border-color: rgba(25,118,210,0.2);
    box-shadow: 0 2px 12px rgba(25,118,210,0.06);
  }
  .hp-acc-btn {
    width: 100%; display: flex;
    align-items: center; justify-content: space-between; gap: 12px;
    padding: 18px 20px; background: none; border: none;
    cursor: pointer; font-family: inherit; text-align: left;
  }
  .hp-acc-q {
    font-size: 14.5px; font-weight: 700; color: var(--text);
    line-height: 1.4; flex: 1;
  }
  .hp-acc-icon-wrap {
    width: 28px; height: 28px; border-radius: 8px;
    background: rgba(25,118,210,0.06);
    display: flex; align-items: center; justify-content: center;
    flex-shrink: 0; transition: all 0.25s;
  }
  .hp-acc-open .hp-acc-icon-wrap {
    background: rgba(25,118,210,0.12);
  }
  .hp-acc-chevron {
    color: var(--text3); flex-shrink: 0;
    transition: transform 0.3s cubic-bezier(0.4,0,0.2,1), color 0.2s;
  }
  .hp-acc-open .hp-acc-chevron { transform: rotate(180deg); color: #1976D2; }
  .hp-acc-body {
    max-height: 0; overflow: hidden;
    transition: max-height 0.3s cubic-bezier(0.4,0,0.2,1);
  }
  .hp-acc-body-open { max-height: 300px; }
  .hp-acc-answer {
    padding: 0 20px 20px;
  }
  .hp-acc-answer p {
    font-size: 14px; color: var(--text2);
    line-height: 1.75; margin: 0;
    padding-left: 16px;
    border-left: 3px solid rgba(25,118,210,0.15);
  }

  /* ═══════════════ FAQ ═══════════════ */
  .hp-faq-wrap {
    max-width: 900px; margin: 0 auto;
  }

  /* ═══════════════ CONTACT ═══════════════ */
  .hp-contact-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
    gap: 16px;
  }
  .hp-contact-card {
    display: flex; flex-direction: column; align-items: center;
    text-align: center; padding: 32px 22px;
    border-radius: 18px; background: var(--bg2);
    border: 1px solid var(--border);
    text-decoration: none; transition: all 0.3s;
    position: relative; overflow: hidden;
  }
  .hp-contact-card::before {
    content: ''; position: absolute; top: 0; left: 0; right: 0; height: 3px;
    background: linear-gradient(90deg, #1976D2, #42A5F5);
    opacity: 0; transition: opacity 0.3s;
  }
  .hp-contact-card:hover::before { opacity: 1; }
  .hp-contact-card:hover {
    border-color: rgba(25,118,210,0.2);
    box-shadow: 0 8px 32px rgba(25,118,210,0.08);
    transform: translateY(-4px);
  }
  .hp-contact-icon {
    width: 56px; height: 56px; border-radius: 16px;
    color: #fff;
    display: flex; align-items: center; justify-content: center;
    margin-bottom: 16px;
    box-shadow: 0 6px 20px rgba(25,118,210,0.2);
    transition: transform 0.3s;
  }
  .hp-contact-card:hover .hp-contact-icon { transform: scale(1.05); }
  .hp-contact-label {
    font-size: 17px; font-weight: 800;
    color: var(--text); margin: 0 0 6px;
  }
  .hp-contact-desc {
    font-size: 13px; color: var(--text3);
    line-height: 1.55; margin: 0 0 12px;
  }
  .hp-contact-value {
    font-size: 13px; font-weight: 700; color: #1976D2;
    padding: 5px 12px; border-radius: 6px;
    background: rgba(25,118,210,0.06);
  }

  /* ═══════════════ BOTTOM CTA ═══════════════ */
  .hp-bottom-cta {
    position: relative;
    padding: clamp(64px,10vh,100px) clamp(16px,4vw,24px);
    text-align: center; overflow: hidden;
  }
  .hp-bottom-bg {
    position: absolute; inset: 0; pointer-events: none;
    background: linear-gradient(180deg, var(--bg) 0%, rgba(25,118,210,0.04) 50%, var(--bg) 100%);
    border-top: 1px solid var(--border);
  }
  .hp-bottom-orb-1 {
    position: absolute; top: -40px; right: 15%;
    width: 250px; height: 250px; border-radius: 50%;
    background: radial-gradient(circle, rgba(25,118,210,0.08) 0%, transparent 70%);
  }
  .hp-bottom-orb-2 {
    position: absolute; bottom: -40px; left: 10%;
    width: 200px; height: 200px; border-radius: 50%;
    background: radial-gradient(circle, rgba(33,150,243,0.06) 0%, transparent 70%);
  }
  .hp-bottom-inner {
    position: relative; z-index: 1;
    max-width: 700px; margin: 0 auto;
  }
  .hp-bottom-icon {
    color: #1976D2; margin-bottom: 16px;
  }
  .hp-bottom-inner h2 {
    font-size: clamp(24px,3.5vw,34px); font-weight: 900;
    color: var(--text); margin: 0 0 12px; letter-spacing: -0.03em;
    line-height: 1.15;
  }
  .hp-bottom-inner p {
    font-size: 15px; color: var(--text2);
    line-height: 1.65; margin: 0 0 32px;
  }
  .hp-cta-row {
    display: flex; align-items: center; gap: 12px;
    justify-content: center; flex-wrap: wrap;
  }
  .hp-cta-primary {
    display: inline-flex; align-items: center; gap: 8px;
    padding: 15px 30px; border-radius: 14px;
    background: linear-gradient(135deg, #1976D2, #2196F3);
    color: #fff; font-size: 15px; font-weight: 800;
    text-decoration: none; font-family: inherit;
    box-shadow: 0 8px 28px rgba(25,118,210,0.3);
    transition: all 0.25s;
  }
  .hp-cta-primary:hover {
    transform: translateY(-2px);
    box-shadow: 0 14px 36px rgba(25,118,210,0.4);
  }
  .hp-cta-secondary {
    display: inline-flex; align-items: center; gap: 8px;
    padding: 14px 26px; border-radius: 14px;
    background: var(--bg2); border: 1.5px solid var(--border);
    color: #1976D2; font-size: 15px; font-weight: 700;
    text-decoration: none; font-family: inherit;
    transition: all 0.25s;
  }
  .hp-cta-secondary:hover {
    border-color: #1976D2; background: rgba(25,118,210,0.06);
    transform: translateY(-2px); box-shadow: 0 4px 16px rgba(25,118,210,0.1);
  }

  /* ═══════════════ RESPONSIVE ═══════════════ */
  @media (max-width: 900px) {
    .hp-steps-grid {
      grid-template-columns: repeat(2, 1fr);
      gap: 16px;
    }
    .hp-step-connector { display: none; }
    .hp-policy-layout { flex-direction: column; }
    .hp-policy-sidebar {
      width: 100%;
      flex-direction: row;
      overflow-x: auto; gap: 8px;
      padding-bottom: 6px;
      -webkit-overflow-scrolling: touch;
    }
    .hp-policy-tab {
      min-width: fit-content;
      padding: 10px 14px;
    }
    .hp-policy-tab-desc { display: none !important; }
    .hp-policy-tab-arrow { display: none; }
    .hp-policy-content {
      padding: 20px;
    }
  }
  @media (max-width: 600px) {
    .hp-steps-grid {
      grid-template-columns: 1fr;
    }
    .hp-features-grid {
      grid-template-columns: 1fr;
    }
  }
  @media (max-width: 480px) {
    .hp-cta-row {
      flex-direction: column; width: 100%;
    }
    .hp-cta-primary, .hp-cta-secondary {
      width: 100%; justify-content: center;
    }
    .hp-quick-nav {
      gap: 6px;
    }
    .hp-quick-pill {
      padding: 8px 14px; font-size: 12px;
    }
  }
`;
