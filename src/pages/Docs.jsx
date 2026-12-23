import { Link } from 'react-router-dom';
import { useState } from 'react';
import {
  BookOpen, ArrowRight, LayoutDashboard, FolderKanban, CheckSquare,
  Users, MessageSquare, Video, Calendar, Briefcase, Sparkles, Zap, Clock,
  BarChart3, Shield, Settings, Blocks, FileText, Search, Bell,
  Target, PenTool, Award, Star, ChevronDown, ChevronRight,
  BookMarked, Layers, Globe, Heart, Code, ExternalLink
} from 'lucide-react';
import { MARKETING_SHARED_STYLES } from '../styles/marketingShared';

// What RemoTeam really does today. Keep this list honest: when a feature is
// added or changed, update it here; never describe something that isn't built.
const DOC_SECTIONS = [
  {
    id: 'getting-started',
    title: 'Getting Started',
    icon: Star,
    items: [
      { title: 'Create Your Workspace', desc: 'Sign up, name your workspace and pick what kind of team it is. You can start from a ready-made template or from a blank workspace.' },
      { title: 'Find Your Way Around', desc: 'The sidebar groups 47 tools into areas such as Communication, People, Finance and Knowledge. The arrows at the top go back and forward, and you can drag the sidebar edge to make it wider.' },
      { title: 'Invite Your Team', desc: 'Invite people by email or send them a join link. Each person gets a role: Owner, Admin, Member or Guest.' },
      { title: 'Set Up Your Profile', desc: 'Add a photo, a one-line headline, a short bio and your time zone. Teammates see them when they hover over your name in chat.' },
      { title: 'Use It Anywhere', desc: 'RemoTeam runs in your web browser on computers and phones. There is nothing to install.' },
      { title: 'Keyboard Shortcuts', desc: 'Press ? to see every shortcut. Ctrl+K (Cmd+K on a Mac) opens search and Ctrl+J opens RemoTeam AI.' },
    ],
  },
  {
    id: 'projects',
    title: 'Projects & Tasks',
    icon: FolderKanban,
    items: [
      { title: 'Create a Project', desc: 'A project holds tasks, files and discussion. Give it a name, a description and the people working on it.' },
      { title: 'Boards', desc: 'Drag tasks between To Do, In Progress, Review and Done. Filter tasks by status or priority, or search them.' },
      { title: 'Tasks', desc: 'Each task has a title, description, assignee, priority (Low, Medium, High or Urgent), due date, subtasks, comments and attached files.' },
      { title: 'Work Plans', desc: 'Plan a stretch of work, choose the tasks that belong in it and follow progress as they are finished.' },
      { title: 'Deadlines', desc: 'The Deadlines page lists what is due soon and what is overdue across your projects.' },
      { title: 'Templates', desc: 'Start a workspace from a template that sets up projects and first tasks for your kind of team.' },
    ],
  },
  {
    id: 'communication',
    title: 'Communication',
    icon: MessageSquare,
    items: [
      { title: 'Channels', desc: 'Channels for teams and topics, private channels for smaller groups, and announcement channels where only some people can post. Each channel has Messages, Pins and Files & links tabs.' },
      { title: 'Direct Messages', desc: 'One-to-one conversations with the same tools as channels: threads, reactions, files and pins.' },
      { title: 'Files & Links', desc: 'Send up to 10 files per message, 10 MB each. Pictures, PDFs, spreadsheets and text files open inside RemoTeam, and links show a preview card.' },
      { title: 'Threads & Reactions', desc: 'Reply in a thread to keep the channel tidy, react with any emoji, forward a message, save it for later or mark it unread.' },
      { title: 'Video Calls', desc: 'Start a call from any chat or with a meeting link. Join with video, audio only or just to listen; share your screen and draw on it together; turn on captions or record. Calls work best for small groups.' },
      { title: 'Meeting Notes', desc: 'Write meeting notes and action points so the whole team knows what was decided.' },
    ],
  },
  {
    id: 'ai',
    title: 'AI Assistant',
    icon: Sparkles,
    items: [
      { title: 'RemoTeam AI', desc: 'Click the RemoTeam AI button at the top of any page to ask a question. It knows your workspace: its people, projects and open tasks.' },
      { title: 'Planning & Writing', desc: 'Ask it to plan a week, break work into tasks, draft a message or summarize a long text.' },
      { title: 'The Rules It Follows', desc: 'It only uses data from workspaces you belong to, never shares email addresses or phone numbers, and says so when it does not know.' },
      { title: 'AI Candidate Screening', desc: 'Scores job applicants against the criteria you set. It never rejects anyone on its own; a person always decides.' },
      { title: 'Good to Know', desc: 'AI answers can be wrong, so check anything important. The AI needs a Gemini key set up on the server by whoever runs RemoTeam.' },
    ],
  },
  {
    id: 'wiki',
    title: 'Wiki & Knowledge Base',
    icon: BookOpen,
    items: [
      { title: 'Wiki Pages', desc: 'Shared pages and how-to guides for the whole workspace. Earlier versions of a page are kept.' },
      { title: 'Knowledge Base', desc: 'Record the decisions your team made and the lessons it learned, so new people can catch up.' },
      { title: 'Notepad', desc: 'Your own notes, checklists and ideas.' },
      { title: 'Files', desc: 'Upload documents and share them with your workspace.' },
      { title: 'Search', desc: 'Search across tasks, people, messages and pages from one box.' },
    ],
  },
  {
    id: 'calendar',
    title: 'Calendar & Scheduling',
    icon: Calendar,
    items: [
      { title: 'Team Calendar', desc: 'Plan meetings and events in a calendar the whole workspace shares.' },
      { title: 'Deadlines', desc: 'See which tasks are due today, this week and later, and which are overdue.' },
      { title: 'Time Zones', desc: 'Everyone can set a time zone on their profile, so teammates know when they are working.' },
      { title: 'Time Off', desc: 'Ask for time off and let a manager approve or decline it.' },
    ],
  },
  {
    id: 'hr',
    title: 'HR & People',
    icon: Briefcase,
    items: [
      { title: 'Employees', desc: 'Employee records for your workspace, kept private to the people allowed to see them.' },
      { title: 'Team Structure', desc: 'See who works with whom, by role.' },
      { title: 'Job Postings', desc: 'Publish open roles and collect applications on RemoTeam.' },
      { title: 'AI Candidate Screening', desc: 'Compare applicants against versioned criteria, with the reasons shown for every score.' },
      { title: 'Time Off & Benefits', desc: 'Handle leave requests and keep track of the benefits you offer.' },
    ],
  },
  {
    id: 'analytics',
    title: 'Analytics & Reports',
    icon: BarChart3,
    items: [
      { title: 'Dashboard', desc: 'An overview of your projects, tasks and recent activity when you sign in.' },
      { title: 'Analytics', desc: 'Charts on progress and workload across projects and people.' },
      { title: 'Time Tracker', desc: 'Log the hours you spend on work and see where the time went.' },
      { title: 'Goals & Key Results', desc: 'Set team goals and measure the results against them.' },
    ],
  },
  {
    id: 'automations',
    title: 'Automations & Workflows',
    icon: Zap,
    items: [
      { title: 'Automations', desc: 'Rules that do repetitive work for you when something happens in your workspace.' },
      { title: 'Workflows', desc: 'Build a step-by-step process that your team follows.' },
      { title: 'Sending Updates Out', desc: 'Send updates to a Slack channel, an email address or your own system through a webhook.' },
    ],
  },
  {
    id: 'integrations',
    title: 'Integrations',
    icon: Blocks,
    items: [
      { title: 'Slack', desc: 'Post workspace updates to a Slack channel through a Slack incoming webhook.' },
      { title: 'Email', desc: 'Send updates to an email address.' },
      { title: 'Webhooks', desc: 'Send every update as JSON to your own system, or to Zapier or Make, through a webhook URL.' },
      { title: 'GitHub, Notion & Google Drive', desc: 'Link your repository, Notion workspace or Google Drive folder so the team can open them from RemoTeam.' },
      { title: 'REST API', desc: 'The web app is built on a REST API that uses sign-in tokens, so your own scripts can use the same data.' },
    ],
  },
  {
    id: 'security',
    title: 'Security & Privacy',
    icon: Shield,
    items: [
      { title: 'Private Workspaces', desc: 'A workspace is visible only to its members, and the server checks membership on every request.' },
      { title: 'Roles', desc: 'Owner, Admin, Member and Guest decide who can invite people, change settings and edit work. Guests can look and comment but not change things.' },
      { title: 'Passwords & Sign-in', desc: 'Passwords are stored scrambled (hashed), never as plain text. Sign-in tokens expire, and repeated attempts are slowed down. Two-step sign-in is coming soon.' },
      { title: 'Connection', desc: 'The live site is served over HTTPS, and browsers are told to always use HTTPS.' },
      { title: 'Shared Files', desc: 'Uploaded files download instead of opening as web pages, so a harmful file cannot run inside RemoTeam.' },
      { title: 'Your Data', desc: 'Read the Privacy Policy to see what is collected and why. You can remove your profile picture and edit your details at any time.' },
    ],
  },
  {
    id: 'admin',
    title: 'Admin & Settings',
    icon: Settings,
    items: [
      { title: 'Workspace Settings', desc: 'Change the workspace name, description and picture (a logo, a team photo or a class picture).' },
      { title: 'Members & Roles', desc: 'Owners can invite people, change their roles and remove members who have left.' },
      { title: 'Preferences', desc: 'Choose light or dark mode, your language (English, French or Kinyarwanda) and which notifications you get.' },
      { title: 'Billing', desc: 'Paid plans are not on sale yet, so there is nothing to pay today.' },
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
      <style>{MARKETING_SHARED_STYLES + dcStyles}</style>

      <section className="dc-hero">
        <div className="dc-hero-bg"><div className="dc-orb dc-orb-1" /><div className="dc-orb dc-orb-2" /><div className="dc-hero-grid" /></div>
        <div className="dc-hero-content">
          <div className="fp-eyebrow">Documentation</div>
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
          <p>Visit our Help Center for guides, FAQs, and support.</p>
          <div className="dc-cta-row">
            <Link to="/help" className="dc-cta-primary">Help Center <ArrowRight size={15} /></Link>
            <Link to="/register" className="dc-cta-secondary">Get Started Free</Link>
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
    text-align: center;
  }
  .dc-hero-bg { display: none; }

  .dc-hero-content { position: relative; z-index: 1; width: 100%; max-width: 760px; margin: 0 auto; text-align: center; }
  .dc-hero-title { font-size: clamp(28px,4.2vw,42px); font-weight: 800; letter-spacing: -0.02em; color: var(--text); margin: 0 0 10px; line-height: 1.15; }
  .dc-gradient-text { color: #1565C0; }
  .dc-hero-sub { font-size: clamp(14px,1.4vw,16px); color: var(--text2); line-height: 1.7; margin: 0 auto; max-width: 700px; }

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

  .dc-bottom-cta { position: relative; padding: clamp(40px,6vh,64px) clamp(20px,4vw,40px); text-align: center; overflow: hidden; background: #1565C0; }
  .dc-bottom-bg { position: absolute; inset: 0; pointer-events: none; border-top: 1px solid var(--border); }
  .dc-bottom-inner { position: relative; z-index: 1; max-width: 640px; margin: 0 auto; }
  .dc-bottom-icon { color: #1976D2; margin-bottom: 14px; }
  .dc-bottom-inner h2 { font-size: clamp(24px,3.5vw,36px); font-weight: 900; color: #fff; margin: 0 0 8px; letter-spacing: -0.03em; }
  .dc-bottom-inner p { font-size: 15px; color: rgba(255,255,255,0.8); line-height: 1.6; margin: 0 0 24px; }
  .dc-cta-row { display: flex; align-items: center; gap: 12px; justify-content: center; flex-wrap: wrap; }
  .dc-cta-primary { display: inline-flex; align-items: center; gap: 8px; padding: 12px 24px; border-radius: 4px; background: #fff; color: #1565C0; font-size: 14px; font-weight: 800; text-decoration: none; transition: all 0.15s; }
  .dc-cta-primary:hover { background: rgba(255,255,255,0.9); }
  .dc-cta-secondary { display: inline-flex; align-items: center; gap: 8px; padding: 11px 24px; border-radius: 4px; background: transparent; border: 1px solid rgba(255,255,255,0.5); color: #fff; font-size: 14px; font-weight: 700; text-decoration: none; transition: all 0.15s; }
  .dc-cta-secondary:hover { border-color: #fff; background: rgba(255,255,255,0.08); }

  @media (max-width: 600px) {
    .dc-item { padding-left: 20px; }
    .dc-cta-row { flex-direction: column; width: 100%; }
    .dc-cta-primary, .dc-cta-secondary { width: 100%; justify-content: center; }
  }
`;
