import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  HelpCircle, Shield, FileText, Users, Lock, Eye, Bell,
  CreditCard, Globe, Mail, Phone, MessageSquare, ChevronDown,
  ChevronRight, ArrowRight, Play, BookOpen, Zap, Video,
  CheckSquare, FolderKanban, Sparkles, Calendar, Clock,
  Target, Heart, AlertTriangle, Search, ExternalLink
} from 'lucide-react';

const GETTING_STARTED = [
  {
    title: 'Create Your Workspace',
    desc: 'Sign up and set up your team workspace in under 2 minutes. Choose a name, invite members, and start collaborating.',
    icon: FolderKanban,
    link: '/register',
    linkLabel: 'Create Workspace',
  },
  {
    title: 'Invite Your Team',
    desc: 'Send email invitations to your teammates. They\'ll get a link to join your workspace instantly — no separate signup needed.',
    icon: Users,
    link: '/register',
    linkLabel: 'Get Started',
  },
  {
    title: 'Set Up Your First Project',
    desc: 'Create a project board, add tasks, and assign work to your team. Use Kanban, list, or calendar views to track progress.',
    icon: CheckSquare,
    link: '/login?demo=1',
    linkLabel: 'Try Demo',
  },
  {
    title: 'Start Communicating',
    desc: 'Open the chat, create channels, and start messaging your team. Use threads for focused conversations and @mentions for quick pings.',
    icon: MessageSquare,
    link: '/login?demo=1',
    linkLabel: 'Try Demo',
  },
];

const FEATURES_OVERVIEW = [
  { name: 'Dashboard', desc: 'Real-time overview of tasks, projects, and team activity', icon: Search, to: '/dashboard' },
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
    title: 'Acceptable Use Policy',
    icon: CheckSquare,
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
    content: [
      { q: 'What cookies does RemoTeam use?', a: 'We use essential cookies for authentication and session management, and optional analytics cookies to understand usage patterns. We do not use advertising or tracking cookies.' },
      { q: 'Can I control cookies?', a: 'Yes. Essential cookies are required for the platform to function. Analytics cookies can be disabled in your browser settings or via our cookie consent banner. The platform works fully without analytics cookies.' },
      { q: 'Do third-party services set cookies?', a: 'If you use integrations (e.g., Google Calendar sync), those services may set their own cookies according to their privacy policies. RemoTeam does not control third-party cookies.' },
    ],
  },
  {
    id: 'billing',
    title: 'Billing & Refund Policy',
    icon: CreditCard,
    content: [
      { q: 'How does billing work?', a: 'Paid plans are billed monthly or annually. Annual plans receive a 20% discount. Payment is processed securely via Stripe. We accept all major credit cards and bank transfers for enterprise plans.' },
      { q: 'Is there a free trial?', a: 'Yes. All paid plans include a 14-day free trial with full access to all features. No credit card required to start. You can downgrade to the free plan at any time if you decide not to continue.' },
      { q: 'What is your refund policy?', a: 'If you\'re not satisfied within the first 30 days of a paid plan, we offer a full refund — no questions asked. After 30 days, refunds are prorated for the remaining billing period.' },
      { q: 'How do I update my payment method?', a: 'Go to Settings > Billing in your workspace. You can update your credit card, switch between monthly and annual billing, or download invoices for your records.' },
    ],
  },
];

const CONTACT = [
  { label: 'Email Support', desc: 'Get help from our team via email', value: 'dieumercin21@gmail.com', icon: Mail, href: 'mailto:dieumercin21@gmail.com' },
  { label: 'Phone Support', desc: 'Call us for urgent inquiries', value: '+250 793 516 483', icon: Phone, href: 'tel:+250793516483' },
  { label: 'Live Chat', desc: 'Chat with us inside the platform', value: 'Available in workspace', icon: MessageSquare, href: '/login' },
  { label: 'Service Desk', desc: 'Submit a support ticket', value: 'Track your requests', icon: HelpCircle, href: '/service-desk' },
];

function Accordion({ items }) {
  const [open, setOpen] = useState(null);
  return (
    <div className="hp-accordion">
      {items.map((item, i) => (
        <div key={i} className={`hp-acc-item${open === i ? ' hp-acc-open' : ''}`}>
          <button className="hp-acc-btn" onClick={() => setOpen(open === i ? null : i)}>
            <span className="hp-acc-q">{item.q}</span>
            <ChevronDown size={16} className="hp-acc-chevron" />
          </button>
          {open === i && (
            <div className="hp-acc-answer">
              <p>{item.a}</p>
            </div>
          )}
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

      {/* Hero */}
      <section className="hp-hero">
        <div className="hp-hero-bg" aria-hidden="true">
          <div className="hp-hero-orb hp-hero-orb-1" />
          <div className="hp-hero-orb hp-hero-orb-2" />
        </div>
        <div className="hp-hero-content">
          <div className="hp-hero-icon"><HelpCircle size={36} /></div>
          <h1 className="hp-hero-title">Help Center</h1>
          <p className="hp-hero-sub">
            Everything you need to know about RemoTeam — getting started, features, policies, and support.
          </p>
        </div>
      </section>

      {/* Getting Started */}
      <section className="hp-section" id="getting-started">
        <div className="hp-section-inner">
          <h2 className="hp-section-title">Getting Started</h2>
          <p className="hp-section-sub">Set up your workspace and start collaborating in just a few steps.</p>
          <div className="hp-steps-grid">
            {GETTING_STARTED.map((step, i) => {
              const Icon = step.icon;
              return (
                <div key={i} className="hp-step-card">
                  <div className="hp-step-num">{i + 1}</div>
                  <div className="hp-step-icon"><Icon size={20} /></div>
                  <h3 className="hp-step-title">{step.title}</h3>
                  <p className="hp-step-desc">{step.desc}</p>
                  <Link to={step.link} className="hp-step-link">
                    {step.linkLabel} <ChevronRight size={14} />
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Platform Features */}
      <section className="hp-section hp-section-alt" id="features">
        <div className="hp-section-inner">
          <h2 className="hp-section-title">Platform Features</h2>
          <p className="hp-section-sub">RemoTeam includes everything your remote team needs — all in one workspace.</p>
          <div className="hp-features-grid">
            {FEATURES_OVERVIEW.map((f, i) => {
              const Icon = f.icon;
              return (
                <Link key={i} to={f.to} className="hp-feature-card">
                  <div className="hp-feature-icon"><Icon size={18} /></div>
                  <div>
                    <div className="hp-feature-name">{f.name}</div>
                    <div className="hp-feature-desc">{f.desc}</div>
                  </div>
                  <ChevronRight size={14} className="hp-feature-arrow" />
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Policies */}
      <section className="hp-section" id="policies">
        <div className="hp-section-inner">
          <h2 className="hp-section-title">Policies & Legal</h2>
          <p className="hp-section-sub">Transparent policies that protect you and your data.</p>

          <div className="hp-policy-layout">
            <div className="hp-policy-tabs">
              {POLICIES.map(p => {
                const Icon = p.icon;
                return (
                  <button
                    key={p.id}
                    className={`hp-policy-tab${activePolicy === p.id ? ' hp-policy-tab-active' : ''}`}
                    onClick={() => setActivePolicy(p.id)}
                  >
                    <Icon size={16} />
                    <span>{p.title}</span>
                  </button>
                );
              })}
            </div>

            <div className="hp-policy-content">
              {currentPolicy && (
                <>
                  <div className="hp-policy-header">
                    {(() => { const Icon = currentPolicy.icon; return <Icon size={24} />; })()}
                    <h3>{currentPolicy.title}</h3>
                  </div>
                  <Accordion items={currentPolicy.content} />
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="hp-section hp-section-alt" id="faq">
        <div className="hp-section-inner">
          <h2 className="hp-section-title">Frequently Asked Questions</h2>
          <div className="hp-faq-wrap">
            <Accordion items={[
              { q: 'Is RemoTeam free to use?', a: 'Yes! RemoTeam offers a generous free plan with unlimited projects, tasks, and team chat for up to 10 members. Paid plans add advanced features like unlimited members, priority support, and enterprise security.' },
              { q: 'How many team members can I add?', a: 'The free plan supports up to 10 members per workspace. Paid plans support unlimited members. You can invite people via email, and they can join with one click — no separate registration required.' },
              { q: 'Can I use RemoTeam on mobile?', a: 'RemoTeam is fully responsive and works on any device — desktop, tablet, or phone. Access your workspace through any modern web browser. Native mobile apps are coming soon.' },
              { q: 'Does RemoTeam support multiple languages?', a: 'Yes. RemoTeam supports 20+ languages including English, French, Spanish, German, Portuguese, Kinyarwanda, Swahili, Chinese, Japanese, Korean, Arabic, and more. Switch languages via the region selector.' },
              { q: 'Can I integrate with tools I already use?', a: 'Absolutely. RemoTeam integrates with 50+ popular tools including Google Workspace, Microsoft 365, Slack, GitHub, Figma, Jira, and more. You can also build custom integrations via our API.' },
              { q: 'How do I get help if I\'m stuck?', a: 'You can reach us via email (dieumercin21@gmail.com), phone (+250 793 516 483), or the in-app Service Desk. Our team typically responds within a few hours during business hours.' },
              { q: 'Is my data backed up?', a: 'Yes. We perform automated daily backups with point-in-time recovery. Backups are encrypted and stored across multiple geographic regions for disaster recovery.' },
              { q: 'Can I try the platform before signing up?', a: 'Yes! Click "Try Demo" anywhere on the site to access a fully functional demo workspace. No signup or credit card required — explore all features instantly.' },
            ]} />
          </div>
        </div>
      </section>

      {/* Contact */}
      <section className="hp-section" id="contact">
        <div className="hp-section-inner">
          <h2 className="hp-section-title">Contact & Support</h2>
          <p className="hp-section-sub">Need help? We're here for you.</p>
          <div className="hp-contact-grid">
            {CONTACT.map((c, i) => {
              const Icon = c.icon;
              const isExternal = c.href.startsWith('mailto:') || c.href.startsWith('tel:');
              const Tag = isExternal ? 'a' : Link;
              const props = isExternal ? { href: c.href } : { to: c.href };
              return (
                <Tag key={i} {...props} className="hp-contact-card">
                  <div className="hp-contact-icon"><Icon size={22} /></div>
                  <h3 className="hp-contact-label">{c.label}</h3>
                  <p className="hp-contact-desc">{c.desc}</p>
                  <span className="hp-contact-value">{c.value}</span>
                </Tag>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="hp-bottom-cta">
        <div className="hp-bottom-inner">
          <h2>Ready to get started?</h2>
          <p>Join thousands of remote teams building something great with RemoTeam.</p>
          <div className="hp-cta-row">
            <Link to="/register" className="hp-cta-primary">
              Open RemoTeam <ArrowRight size={16} />
            </Link>
            <Link to="/login?demo=1" className="hp-cta-secondary">
              <Play size={14} fill="#1976D2" /> Try Demo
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

  /* ── Hero ── */
  .hp-hero {
    position: relative;
    padding: clamp(100px,12vh,160px) clamp(16px,4vw,24px) clamp(50px,6vh,80px);
    text-align: center;
    overflow: hidden;
  }
  .hp-hero-bg {
    position: absolute; inset: 0; pointer-events: none;
  }
  .hp-hero-orb-1 {
    position: absolute; top: -80px; right: 10%;
    width: 400px; height: 400px; border-radius: 50%;
    background: radial-gradient(circle, rgba(25,118,210,0.1) 0%, transparent 70%);
  }
  .hp-hero-orb-2 {
    position: absolute; bottom: -60px; left: 5%;
    width: 300px; height: 300px; border-radius: 50%;
    background: radial-gradient(circle, rgba(33,150,243,0.07) 0%, transparent 70%);
  }
  .hp-hero-content {
    position: relative; z-index: 1;
    max-width: 600px; margin: 0 auto;
  }
  .hp-hero-icon {
    width: 72px; height: 72px; border-radius: 20px;
    background: linear-gradient(135deg, #1976D2, #42A5F5);
    color: #fff;
    display: flex; align-items: center; justify-content: center;
    margin: 0 auto 24px;
    box-shadow: 0 8px 32px rgba(25,118,210,0.25);
  }
  .hp-hero-title {
    font-size: clamp(30px,4vw,44px);
    font-weight: 900; letter-spacing: -0.03em;
    color: var(--text); margin: 0 0 12px;
  }
  .hp-hero-sub {
    font-size: clamp(15px,1.5vw,18px);
    color: var(--text2); line-height: 1.7; margin: 0;
  }

  /* ── Sections ── */
  .hp-section {
    padding: clamp(48px,6vh,80px) clamp(16px,4vw,24px);
  }
  .hp-section-alt {
    background: var(--bg2);
    border-top: 1px solid var(--border);
    border-bottom: 1px solid var(--border);
  }
  .hp-section-inner {
    max-width: 1000px; margin: 0 auto;
  }
  .hp-section-title {
    font-size: clamp(22px,3vw,32px);
    font-weight: 900; letter-spacing: -0.02em;
    color: var(--text); text-align: center; margin: 0 0 8px;
  }
  .hp-section-sub {
    font-size: 15px; color: var(--text2);
    text-align: center; line-height: 1.6; margin: 0 0 36px;
  }

  /* ── Getting Started Steps ── */
  .hp-steps-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: 16px;
  }
  .hp-step-card {
    position: relative;
    padding: 24px 20px;
    border-radius: 16px;
    background: var(--bg2);
    border: 1px solid var(--border);
    transition: border-color 0.2s, box-shadow 0.2s;
  }
  .hp-step-card:hover {
    border-color: rgba(25,118,210,0.3);
    box-shadow: 0 4px 20px rgba(25,118,210,0.06);
  }
  .hp-step-num {
    position: absolute; top: 16px; right: 16px;
    width: 28px; height: 28px; border-radius: 8px;
    background: rgba(25,118,210,0.08); color: #1976D2;
    font-size: 13px; font-weight: 800;
    display: flex; align-items: center; justify-content: center;
  }
  .hp-step-icon {
    width: 40px; height: 40px; border-radius: 12px;
    background: linear-gradient(135deg, #1976D2, #42A5F5);
    color: #fff;
    display: flex; align-items: center; justify-content: center;
    margin-bottom: 14px;
  }
  .hp-step-title {
    font-size: 16px; font-weight: 800;
    color: var(--text); margin: 0 0 6px;
  }
  .hp-step-desc {
    font-size: 13px; color: var(--text2);
    line-height: 1.6; margin: 0 0 14px;
  }
  .hp-step-link {
    display: inline-flex; align-items: center; gap: 4px;
    font-size: 13px; font-weight: 700; color: #1976D2;
    text-decoration: none; transition: gap 0.2s;
  }
  .hp-step-link:hover { gap: 8px; }

  /* ── Features Grid ── */
  .hp-features-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 10px;
  }
  .hp-feature-card {
    display: flex; align-items: center; gap: 12px;
    padding: 14px 16px; border-radius: 12px;
    background: var(--bg); border: 1px solid var(--border);
    text-decoration: none; transition: all 0.2s;
  }
  .hp-feature-card:hover {
    border-color: rgba(25,118,210,0.3);
    background: rgba(25,118,210,0.02);
  }
  .hp-feature-icon {
    width: 36px; height: 36px; border-radius: 10px;
    background: rgba(25,118,210,0.08); color: #1976D2;
    display: flex; align-items: center; justify-content: center;
    flex-shrink: 0;
  }
  .hp-feature-name {
    font-size: 14px; font-weight: 700; color: var(--text);
    margin-bottom: 2px;
  }
  .hp-feature-desc {
    font-size: 12px; color: var(--text3); line-height: 1.4;
  }
  .hp-feature-arrow {
    margin-left: auto; color: var(--text3); flex-shrink: 0;
    opacity: 0; transition: opacity 0.2s;
  }
  .hp-feature-card:hover .hp-feature-arrow { opacity: 1; color: #1976D2; }

  /* ── Policy Layout ── */
  .hp-policy-layout {
    display: flex; gap: 24px; min-height: 400px;
  }
  .hp-policy-tabs {
    flex-shrink: 0; width: 220px;
    display: flex; flex-direction: column; gap: 4px;
  }
  .hp-policy-tab {
    display: flex; align-items: center; gap: 10px;
    padding: 12px 14px; border-radius: 10px;
    background: none; border: 1px solid transparent;
    color: var(--text2); font-size: 14px; font-weight: 600;
    cursor: pointer; font-family: inherit;
    text-align: left; transition: all 0.15s;
  }
  .hp-policy-tab:hover { background: var(--bg2); color: var(--text); }
  .hp-policy-tab-active {
    background: rgba(25,118,210,0.08) !important;
    color: #1976D2 !important;
    border-color: rgba(25,118,210,0.2);
    font-weight: 700;
  }
  .hp-policy-content {
    flex: 1; min-width: 0;
  }
  .hp-policy-header {
    display: flex; align-items: center; gap: 12px;
    margin-bottom: 20px; color: #1976D2;
  }
  .hp-policy-header h3 {
    font-size: 20px; font-weight: 800;
    color: var(--text); margin: 0;
  }

  /* ── Accordion ── */
  .hp-accordion {
    display: flex; flex-direction: column; gap: 6px;
  }
  .hp-acc-item {
    border: 1px solid var(--border);
    border-radius: 12px; overflow: hidden;
    background: var(--bg2);
    transition: border-color 0.2s;
  }
  .hp-acc-open { border-color: rgba(25,118,210,0.25); }
  .hp-acc-btn {
    width: 100%; display: flex;
    align-items: center; justify-content: space-between;
    padding: 16px 18px; background: none; border: none;
    cursor: pointer; font-family: inherit; text-align: left;
  }
  .hp-acc-q {
    font-size: 14px; font-weight: 700; color: var(--text);
    line-height: 1.4;
  }
  .hp-acc-chevron {
    color: var(--text3); flex-shrink: 0;
    transition: transform 0.2s;
  }
  .hp-acc-open .hp-acc-chevron { transform: rotate(180deg); color: #1976D2; }
  .hp-acc-answer {
    padding: 0 18px 16px;
  }
  .hp-acc-answer p {
    font-size: 14px; color: var(--text2);
    line-height: 1.7; margin: 0;
  }

  /* ── FAQ ── */
  .hp-faq-wrap {
    max-width: 700px; margin: 0 auto;
  }

  /* ── Contact Grid ── */
  .hp-contact-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 16px;
  }
  .hp-contact-card {
    display: flex; flex-direction: column; align-items: center;
    text-align: center; padding: 28px 20px;
    border-radius: 16px; background: var(--bg2);
    border: 1px solid var(--border);
    text-decoration: none; transition: all 0.2s;
  }
  .hp-contact-card:hover {
    border-color: rgba(25,118,210,0.3);
    box-shadow: 0 4px 20px rgba(25,118,210,0.06);
    transform: translateY(-2px);
  }
  .hp-contact-icon {
    width: 48px; height: 48px; border-radius: 14px;
    background: linear-gradient(135deg, #1976D2, #42A5F5);
    color: #fff;
    display: flex; align-items: center; justify-content: center;
    margin-bottom: 14px;
  }
  .hp-contact-label {
    font-size: 16px; font-weight: 800;
    color: var(--text); margin: 0 0 4px;
  }
  .hp-contact-desc {
    font-size: 13px; color: var(--text3);
    line-height: 1.5; margin: 0 0 8px;
  }
  .hp-contact-value {
    font-size: 13px; font-weight: 700; color: #1976D2;
  }

  /* ── Bottom CTA ── */
  .hp-bottom-cta {
    padding: clamp(48px,8vh,80px) clamp(16px,4vw,24px);
    text-align: center;
    background: linear-gradient(180deg, transparent 0%, rgba(25,118,210,0.03) 100%);
    border-top: 1px solid var(--border);
  }
  .hp-bottom-inner {
    max-width: 540px; margin: 0 auto;
  }
  .hp-bottom-inner h2 {
    font-size: clamp(22px,3vw,32px); font-weight: 900;
    color: var(--text); margin: 0 0 10px; letter-spacing: -0.02em;
  }
  .hp-bottom-inner p {
    font-size: 15px; color: var(--text2);
    line-height: 1.6; margin: 0 0 28px;
  }
  .hp-cta-row {
    display: flex; align-items: center; gap: 12px;
    justify-content: center; flex-wrap: wrap;
  }
  .hp-cta-primary {
    display: inline-flex; align-items: center; gap: 8px;
    padding: 14px 28px; border-radius: 12px;
    background: linear-gradient(135deg, #1976D2, #2196F3);
    color: #fff; font-size: 15px; font-weight: 800;
    text-decoration: none; font-family: inherit;
    box-shadow: 0 8px 24px rgba(25,118,210,0.3);
    transition: all 0.2s;
  }
  .hp-cta-primary:hover {
    transform: translateY(-2px);
    box-shadow: 0 12px 32px rgba(25,118,210,0.4);
  }
  .hp-cta-secondary {
    display: inline-flex; align-items: center; gap: 8px;
    padding: 13px 24px; border-radius: 12px;
    background: var(--bg2); border: 1.5px solid var(--border);
    color: #1976D2; font-size: 15px; font-weight: 700;
    text-decoration: none; font-family: inherit;
    transition: all 0.2s;
  }
  .hp-cta-secondary:hover {
    border-color: #1976D2; background: rgba(25,118,210,0.06);
  }

  /* ── Responsive ── */
  @media (max-width: 768px) {
    .hp-policy-layout {
      flex-direction: column;
    }
    .hp-policy-tabs {
      width: 100%;
      flex-direction: row;
      overflow-x: auto;
      gap: 6px;
      padding-bottom: 4px;
    }
    .hp-policy-tab {
      white-space: nowrap;
      padding: 10px 14px;
      font-size: 13px;
    }
  }
  @media (max-width: 480px) {
    .hp-cta-row {
      flex-direction: column; width: 100%;
    }
    .hp-cta-primary, .hp-cta-secondary {
      width: 100%; justify-content: center;
    }
  }
`;
