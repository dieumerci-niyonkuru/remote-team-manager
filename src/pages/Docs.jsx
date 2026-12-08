import { Link } from 'react-router-dom';
import { useState } from 'react';
import {
  BookOpen, ArrowRight, Play, LayoutDashboard, FolderKanban, CheckSquare,
  Users, MessageSquare, Video, Calendar, Briefcase, Sparkles, Zap, Clock,
  BarChart3, Shield, Settings, Blocks, FileText, Search, Bell,
  Target, PenTool, Award, Star, ChevronDown, ChevronRight,
  BookMarked, Layers, Globe, Heart, Code, ExternalLink
} from 'lucide-react';

const DOC_SECTIONS = [
  {
    id: 'getting-started',
    title: 'Getting Started',
    icon: Star,
    items: [
      { title: 'Create Your Workspace', desc: 'Sign up, name your workspace, and invite your first team members in under 2 minutes.' },
      { title: 'Navigate the Dashboard', desc: 'Your dashboard shows an overview of projects, tasks, activity, and quick-access tools. Customize the layout to fit your workflow.' },
      { title: 'Invite Your Team', desc: 'Send invitations via email, share a join link, or bulk-import from CSV. Set roles (Admin, Member, Guest) on invite.' },
      { title: 'Set Up Your Profile', desc: 'Add your photo, role title, timezone, and working hours so your team knows when you\'re available.' },
      { title: 'Install Apps', desc: 'RemoTeam works in your browser. For notifications and quick access, add the desktop or mobile app.' },
    ],
  },
  {
    id: 'projects',
    title: 'Projects & Tasks',
    icon: FolderKanban,
    items: [
      { title: 'Create a Project', desc: 'Projects are containers for tasks, files, and discussions. Choose a template or start blank. Add a description, due date, and team members.' },
      { title: 'Kanban Boards', desc: 'Drag tasks between columns (To Do, In Progress, Review, Done). Customize columns, add WIP limits, and filter by assignee or label.' },
      { title: 'Task Management', desc: 'Create tasks with titles, descriptions, assignees, priorities (P0–P3), labels, due dates, and subtasks. Attach files and link related tasks.' },
      { title: 'Milestones & Sprints', desc: 'Group tasks into milestones or sprints. Track progress with burndown charts and velocity metrics.' },
      { title: 'Dependencies', desc: 'Link tasks with "blocks" or "is blocked by" relationships. Gantt view shows the critical path.' },
      { title: 'Templates', desc: 'Save project setups as templates — boards, tasks, automations, and permissions. Share templates across your workspace.' },
    ],
  },
  {
    id: 'communication',
    title: 'Communication',
    icon: MessageSquare,
    items: [
      { title: 'Channels', desc: 'Public channels for teams/topics, private channels for sensitive discussions. Pin messages, bookmark important conversations, and search message history.' },
      { title: 'Direct Messages', desc: 'One-on-one and group DMs with the same rich features as channels — threads, reactions, file sharing, and optional E2E encryption.' },
      { title: 'Threads', desc: 'Reply in threads to keep conversations organized. Get notified only about threads you\'re following.' },
      { title: 'Video & Audio Calls', desc: 'Start HD video calls with screen sharing, virtual backgrounds, and recording. Supports up to 100 participants (500 on Enterprise).' },
      { title: 'Huddles', desc: 'Instant, lightweight audio calls within any channel or DM — like dropping by someone\'s desk.' },
      { title: 'Meeting Notes', desc: 'AI automatically generates meeting summaries and action items from video call recordings. Transcripts are searchable.' },
    ],
  },
  {
    id: 'ai',
    title: 'AI Assistant',
    icon: Sparkles,
    items: [
      { title: 'Smart Search', desc: 'Ask questions in natural language and the AI finds answers across messages, tasks, files, and wiki pages.' },
      { title: 'Meeting Summaries', desc: 'After every video call, AI generates a summary with key decisions, action items, and participant notes.' },
      { title: 'Writing Assistant', desc: 'Draft, edit, translate, and summarize text in messages, docs, and wiki pages. Adjust tone and length.' },
      { title: 'Task Suggestions', desc: 'AI suggests task assignments based on team workload, expertise, and past assignments.' },
      { title: 'Insights & Trends', desc: 'Get weekly AI-generated reports on team activity, project progress, and areas that need attention.' },
    ],
  },
  {
    id: 'wiki',
    title: 'Wiki & Knowledge Base',
    icon: BookOpen,
    items: [
      { title: 'Create Pages', desc: 'Rich-text editor with headings, lists, tables, code blocks, images, and embeds. Version history with diff comparison.' },
      { title: 'Organize with Spaces', desc: 'Group wiki pages into spaces (Engineering, HR, Onboarding, etc.). Set permissions per space.' },
      { title: 'Templates', desc: 'Create page templates for recurring documentation — meeting notes, RFCs, runbooks, onboarding checklists.' },
      { title: 'Search & Discover', desc: 'Full-text search across all wiki pages. AI-powered suggestions surface relevant pages as you work.' },
      { title: 'Collaboration', desc: 'Real-time co-editing with presence indicators. Leave comments on any paragraph. Mention teammates to notify them.' },
    ],
  },
  {
    id: 'calendar',
    title: 'Calendar & Scheduling',
    icon: Calendar,
    items: [
      { title: 'Team Calendar', desc: 'Shared calendar showing meetings, deadlines, PTO, and events. Day, week, and month views.' },
      { title: 'Scheduling', desc: 'Find available times across team members\' calendars. Send meeting invites with video call links auto-attached.' },
      { title: 'Time Zones', desc: 'See teammates\' local times at a glance. Schedule across time zones with overlap highlighting.' },
      { title: 'PTO & Leave', desc: 'Request and approve time off. PTO balances and team availability shown on the calendar.' },
      { title: 'Integrations', desc: 'Sync with Google Calendar, Outlook, and Apple Calendar. Changes sync bidirectionally.' },
    ],
  },
  {
    id: 'hr',
    title: 'HR & People',
    icon: Briefcase,
    items: [
      { title: 'Employee Directory', desc: 'Searchable directory with profiles, roles, departments, locations, and reporting structure.' },
      { title: 'Onboarding', desc: 'Create onboarding checklists with tasks, docs to read, people to meet, and tools to set up. Track progress per new hire.' },
      { title: 'Performance Reviews', desc: 'Configure review cycles (quarterly, annual). Self-reviews, peer feedback, and manager assessments with templates.' },
      { title: 'PTO Management', desc: 'Set PTO policies, track balances, and automate approval workflows. Calendar integration shows team availability.' },
      { title: 'Org Chart', desc: 'Visual organization chart auto-generated from reporting relationships. Click any person to view their profile.' },
      { title: 'Announcements', desc: 'Publish company-wide or department-wide announcements. Track read receipts.' },
    ],
  },
  {
    id: 'analytics',
    title: 'Analytics & Reports',
    icon: BarChart3,
    items: [
      { title: 'Dashboard Widgets', desc: 'Add analytics widgets to your dashboard — task burndown, team velocity, activity heatmap, and more.' },
      { title: 'Project Reports', desc: 'Automatic progress reports per project — completion rate, overdue tasks, blockers, and team contributions.' },
      { title: 'Time Reports', desc: 'Track logged hours by person, project, or task. Export timesheets for invoicing or payroll.' },
      { title: 'Team Analytics', desc: 'Activity trends, response times, meeting load, and collaboration patterns across your team.' },
      { title: 'Custom Reports', desc: 'Build custom reports with filters, groupings, and charts. Schedule automated delivery via email or Slack.' },
      { title: 'Export', desc: 'Export any report as CSV, PDF, or JSON. API access for custom BI integrations.' },
    ],
  },
  {
    id: 'automations',
    title: 'Automations & Workflows',
    icon: Zap,
    items: [
      { title: 'Workflow Builder', desc: 'Visual drag-and-drop builder for creating automations. Trigger → Condition → Action, no code required.' },
      { title: 'Triggers', desc: 'Task created, status changed, message posted, file uploaded, form submitted, schedule (daily/weekly), and 20+ more triggers.' },
      { title: 'Actions', desc: 'Send notification, assign task, move to column, post message, create task, update field, call webhook, and more.' },
      { title: 'Templates', desc: 'Pre-built automation templates — sprint standup reminders, overdue task alerts, onboarding sequences, approval chains.' },
      { title: 'Integrations', desc: 'Connect automations to external tools via webhooks, Zapier, or native integrations.' },
    ],
  },
  {
    id: 'integrations',
    title: 'Integrations',
    icon: Blocks,
    items: [
      { title: 'Native Integrations', desc: 'Direct connections with GitHub, GitLab, Google Workspace, Microsoft 365, Figma, Jira, and 50+ more tools.' },
      { title: 'Webhooks', desc: 'Send and receive webhooks for custom integrations. Flexible payload configuration and retry logic.' },
      { title: 'API', desc: 'RESTful API with comprehensive documentation. Authentication via API keys or OAuth 2.0. Rate limits scale with plan.' },
      { title: 'Zapier & Make', desc: 'Connect RemoTeam to 5,000+ apps through Zapier and Make (Integromat) without writing code.' },
      { title: 'SSO Providers', desc: 'Enterprise SSO via Okta, Azure AD, Google Workspace, OneLogin, and any SAML 2.0 provider.' },
    ],
  },
  {
    id: 'security',
    title: 'Security & Privacy',
    icon: Shield,
    items: [
      { title: 'Encryption', desc: 'TLS 1.3 for data in transit. AES-256 for data at rest. Optional end-to-end encryption for direct messages.' },
      { title: 'Authentication', desc: 'Email + password, Google/Microsoft SSO, SAML 2.0, and two-factor authentication (TOTP and security keys).' },
      { title: 'Permissions', desc: 'Workspace, project, and channel-level permissions. Owner, Admin, Member, and Guest roles with custom configurations.' },
      { title: 'Audit Logs', desc: 'Complete audit trail of logins, permission changes, file access, and admin actions. Filter, search, and export.' },
      { title: 'Compliance', desc: 'SOC 2 Type II certified. GDPR compliant with data processing agreements. HIPAA-ready on Enterprise plan.' },
      { title: 'Data Residency', desc: 'Choose your data region: US (Virginia), EU (Frankfurt), or Asia-Pacific (Singapore). Enterprise only.' },
    ],
  },
  {
    id: 'admin',
    title: 'Admin & Settings',
    icon: Settings,
    items: [
      { title: 'Workspace Settings', desc: 'Workspace name, logo, default timezone, language, and notification preferences.' },
      { title: 'User Management', desc: 'Invite, deactivate, and manage roles. Bulk operations and CSV import/export.' },
      { title: 'Billing', desc: 'View and manage your subscription, payment method, and invoices. Upgrade, downgrade, or cancel anytime.' },
      { title: 'Custom Branding', desc: 'Upload your logo, set brand colors, and customize the workspace appearance. Pro and Enterprise plans.' },
      { title: 'Data Export', desc: 'Export all workspace data — messages, files, tasks, wiki pages — in standard formats. Available to workspace owners.' },
    ],
  },
];

function DocSection({ section, isOpen, onToggle }) {
  const Icon = section.icon;
  return (
    <div className={`dc-section${isOpen ? ' dc-section-open' : ''}`}>
      <button className="dc-section-header" onClick={onToggle}>
        <div className="dc-section-left">
          <div className="dc-section-icon"><Icon size={18} /></div>
          <span className="dc-section-title">{section.title}</span>
          <span className="dc-section-count">{section.items.length} articles</span>
        </div>
        <ChevronDown size={18} className={`dc-section-chevron${isOpen ? ' dc-open' : ''}`} />
      </button>
      <div className="dc-section-body" style={{ maxHeight: isOpen ? section.items.length * 100 + 'px' : '0' }}>
        {section.items.map((item, i) => (
          <div key={i} className="dc-item">
            <h4 className="dc-item-title">{item.title}</h4>
            <p className="dc-item-desc">{item.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Docs() {
  const [openSections, setOpenSections] = useState(new Set(['getting-started']));

  const toggle = (id) => {
    setOpenSections(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const expandAll = () => setOpenSections(new Set(DOC_SECTIONS.map(s => s.id)));
  const collapseAll = () => setOpenSections(new Set());

  return (
    <div className="dc-root">
      <style>{dcStyles}</style>

      <section className="dc-hero">
        <div className="dc-hero-bg"><div className="dc-orb dc-orb-1" /><div className="dc-orb dc-orb-2" /><div className="dc-hero-grid" /></div>
        <div className="dc-hero-content">
          <div className="dc-badge"><BookOpen size={12} /> Documentation</div>
          <h1 className="dc-hero-title">Platform <span className="dc-gradient-text">Documentation</span></h1>
          <p className="dc-hero-sub">Everything you need to know about RemoTeam — features, workflows, settings, and best practices.</p>
        </div>
      </section>

      <section className="dc-nav-strip">
        <div className="dc-nav-inner">
          {DOC_SECTIONS.map((s) => {
            const Icon = s.icon;
            return (
              <button key={s.id} className="dc-nav-pill" onClick={() => { setOpenSections(prev => new Set(prev).add(s.id)); document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>
                <Icon size={13} /> {s.title}
              </button>
            );
          })}
        </div>
      </section>

      <section className="dc-content">
        <div className="dc-content-inner">
          <div className="dc-toolbar">
            <span className="dc-toolbar-label">{DOC_SECTIONS.length} sections · {DOC_SECTIONS.reduce((a, s) => a + s.items.length, 0)} articles</span>
            <div className="dc-toolbar-actions">
              <button className="dc-toolbar-btn" onClick={expandAll}>Expand All</button>
              <button className="dc-toolbar-btn" onClick={collapseAll}>Collapse All</button>
            </div>
          </div>
          {DOC_SECTIONS.map((section) => (
            <div key={section.id} id={section.id}>
              <DocSection section={section} isOpen={openSections.has(section.id)} onToggle={() => toggle(section.id)} />
            </div>
          ))}
        </div>
      </section>

      <section className="dc-bottom-cta">
        <div className="dc-bottom-bg" aria-hidden="true" />
        <div className="dc-bottom-inner">
          <Award size={32} className="dc-bottom-icon" />
          <h2>Need more help?</h2>
          <p>Visit our Help Center or try the platform with a free demo.</p>
          <div className="dc-cta-row">
            <Link to="/help" className="dc-cta-primary">Help Center <ArrowRight size={15} /></Link>
            <Link to="/login?demo=1" className="dc-cta-secondary"><Play size={14} fill="#1976D2" /> Try Demo</Link>
          </div>
        </div>
      </section>
    </div>
  );
}

const dcStyles = `
  .dc-root { min-height: 100vh; background: var(--bg); }

  .dc-hero {
    position: relative; overflow: hidden;
    padding: 0 clamp(16px,4vw,24px) 20px;
    text-align: left;
  }
  .dc-hero-bg { display: none; }

  .dc-hero-content { position: relative; z-index: 1; width: 100%; margin: 0; text-align: left; }
  .dc-badge { display: inline-flex; align-items: center; gap: 6px; padding: 7px 16px; border-radius: 50px; background: rgba(25,118,210,0.08); border: 1px solid rgba(25,118,210,0.15); color: #1976D2; font-size: 12px; font-weight: 700; margin-bottom: 16px; }
  .dc-hero-title { font-size: clamp(30px,4.5vw,46px); font-weight: 900; letter-spacing: -0.04em; color: var(--text); margin: 0 0 10px; line-height: 1.1; }
  .dc-gradient-text { background: linear-gradient(135deg,#1976D2,#42A5F5); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; }
  .dc-hero-sub { font-size: clamp(14px,1.4vw,16px); color: var(--text2); line-height: 1.7; margin: 0; max-width: 700px; }

  .dc-nav-strip { padding: 0 clamp(16px,4vw,24px); border-bottom: 1px solid var(--border); background: var(--bg2); position: sticky; top: 0; z-index: 10; }
  .dc-nav-inner { max-width: 100%; margin: 0 auto; display: flex; gap: 4px; overflow-x: auto; padding: 10px 0; scrollbar-width: none; }
  .dc-nav-inner::-webkit-scrollbar { display: none; }
  .dc-nav-pill { display: inline-flex; align-items: center; gap: 5px; padding: 7px 14px; border-radius: 8px; background: transparent; border: 1px solid transparent; color: var(--text2); font-size: 12px; font-weight: 700; cursor: pointer; white-space: nowrap; transition: all 0.2s; font-family: inherit; }
  .dc-nav-pill:hover { background: rgba(25,118,210,0.06); color: #1976D2; border-color: rgba(25,118,210,0.15); }
  .dc-nav-pill svg { flex-shrink: 0; }

  .dc-content { padding: clamp(24px,4vh,40px) clamp(16px,4vw,24px); }
  .dc-content-inner { max-width: 100%; margin: 0 auto; }
  .dc-toolbar { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; }
  .dc-toolbar-label { font-size: 13px; color: var(--text3); font-weight: 600; }
  .dc-toolbar-actions { display: flex; gap: 6px; }
  .dc-toolbar-btn { padding: 6px 14px; border-radius: 8px; background: var(--bg2); border: 1px solid var(--border); color: var(--text2); font-size: 12px; font-weight: 700; cursor: pointer; transition: all 0.2s; font-family: inherit; }
  .dc-toolbar-btn:hover { border-color: rgba(25,118,210,0.2); color: #1976D2; }

  .dc-section { border-radius: 14px; border: 1px solid var(--border); overflow: hidden; margin-bottom: 8px; transition: border-color 0.2s; background: var(--bg); }
  .dc-section-open { border-color: rgba(25,118,210,0.2); }
  .dc-section-header { display: flex; align-items: center; justify-content: space-between; width: 100%; padding: 16px 20px; background: transparent; border: none; cursor: pointer; font-family: inherit; transition: background 0.2s; }
  .dc-section-header:hover { background: rgba(25,118,210,0.03); }
  .dc-section-left { display: flex; align-items: center; gap: 12px; }
  .dc-section-icon { width: 36px; height: 36px; border-radius: 10px; background: rgba(25,118,210,0.08); color: #1976D2; display: flex; align-items: center; justify-content: center; }
  .dc-section-title { font-size: 15px; font-weight: 800; color: var(--text); }
  .dc-section-count { font-size: 11px; font-weight: 700; color: var(--text3); background: var(--bg2); padding: 3px 8px; border-radius: 6px; }
  .dc-section-chevron { color: var(--text3); transition: transform 0.3s; }
  .dc-section-chevron.dc-open { transform: rotate(180deg); }
  .dc-section-body { overflow: hidden; transition: max-height 0.35s ease; }
  .dc-item { padding: 14px 20px 14px 68px; border-top: 1px solid var(--border); }
  .dc-item-title { font-size: 14px; font-weight: 800; color: var(--text); margin: 0 0 4px; }
  .dc-item-desc { font-size: 13px; color: var(--text2); line-height: 1.65; margin: 0; }

  .dc-bottom-cta { position: relative; padding: clamp(40px,6vh,64px) clamp(16px,4vw,24px); text-align: center; overflow: hidden; }
  .dc-bottom-bg { position: absolute; inset: 0; pointer-events: none; border-top: 1px solid var(--border); }
  .dc-bottom-inner { position: relative; z-index: 1; max-width: 800px; margin: 0 auto; }
  .dc-bottom-icon { color: #1976D2; margin-bottom: 14px; }
  .dc-bottom-inner h2 { font-size: clamp(22px,3vw,30px); font-weight: 900; color: var(--text); margin: 0 0 8px; letter-spacing: -0.03em; }
  .dc-bottom-inner p { font-size: 14px; color: var(--text2); line-height: 1.6; margin: 0 0 24px; }
  .dc-cta-row { display: flex; align-items: center; gap: 12px; justify-content: center; flex-wrap: wrap; }
  .dc-cta-primary { display: inline-flex; align-items: center; gap: 8px; padding: 14px 28px; border-radius: 14px; background: linear-gradient(135deg,#1976D2,#2196F3); color: #fff; font-size: 14px; font-weight: 800; text-decoration: none; box-shadow: 0 8px 28px rgba(25,118,210,0.3); transition: all 0.25s; }
  .dc-cta-primary:hover { transform: translateY(-2px); box-shadow: 0 14px 36px rgba(25,118,210,0.4); }
  .dc-cta-secondary { display: inline-flex; align-items: center; gap: 8px; padding: 13px 24px; border-radius: 14px; background: var(--bg2); border: 1.5px solid var(--border); color: #1976D2; font-size: 14px; font-weight: 700; text-decoration: none; transition: all 0.25s; }
  .dc-cta-secondary:hover { border-color: #1976D2; background: rgba(25,118,210,0.06); }

  @media (max-width: 600px) {
    .dc-item { padding-left: 20px; }
    .dc-cta-row { flex-direction: column; width: 100%; }
    .dc-cta-primary, .dc-cta-secondary { width: 100%; justify-content: center; }
  }
`;
