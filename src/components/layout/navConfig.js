import {
  LayoutDashboard, FolderKanban, CheckSquare, ListChecks, CalendarClock,
  MessageSquare, Video, Calendar,
  Users, Mail, Network,
  IdCard, Megaphone, CalendarOff, Heart,
  CreditCard, Banknote, Receipt, FileSignature, FileText,
  BookOpen, FolderOpen, Brain, NotebookPen, StickyNote,
  Building2, Store, LifeBuoy, Timer, Siren, Laptop,
  Target, Map, Clock, Zap, Workflow, Sparkles, PieChart, Blocks,
  Briefcase, LayoutTemplate, BarChart3, ClipboardList, Flag, Search, Gamepad2, ShieldCheck,
} from 'lucide-react';

// Every sidebar link lives here once: the name people see, a one-line plain
// description (sidebar hover text and the product tour), and the icon.
// Names avoid jargon on purpose: "Work Plans" not "Sprints", "Response Times"
// not "SLA Monitor". `i18n` is the translation key when one exists.
//
// `fixed` sections are always expanded; the rest collapse to keep the
// sidebar short. `tour` is the longer text the product tour shows.
export const NAV_SECTIONS = [
  {
    id: 'main', title: 'Main', fixed: true,
    links: [
      { to: '/dashboard', i18n: 'nav.dashboard', label: 'Dashboard', icon: LayoutDashboard,
        desc: 'Your home base: what needs attention today',
        tour: 'Your home base: what needs your attention, team activity and progress at a glance.' },
      { to: '/projects', i18n: 'nav.projects', label: 'Projects', icon: FolderKanban,
        desc: 'Group related work and follow its progress',
        tour: 'Plan work on boards or lists and follow every project from kickoff to done.' },
      { to: '/tasks', i18n: 'nav.tasks', label: 'Tasks', icon: CheckSquare,
        desc: 'Everything you and your team need to do',
        tour: 'Everything assigned to you and your team. Drag cards across the board to update their status.' },
      { to: '/sprints', label: 'Work Plans', icon: ListChecks,
        desc: 'Plan 1 to 4 weeks of work around one goal',
        tour: 'Pick a goal, choose the tasks that get you there, and plan them for the next 1 to 4 weeks. Then track the plan until it is done.' },
      { to: '/schedule', i18n: 'nav.schedule', label: 'Deadlines', icon: CalendarClock,
        desc: 'Every due date on one timeline',
        tour: 'Every task due date on one timeline, so nothing sneaks up on you.' },
    ],
  },
  {
    id: 'communication', title: 'Communication', fixed: true,
    links: [
      { to: '/chat', i18n: 'nav.chat', label: 'Chat', icon: MessageSquare,
        desc: 'Channels and direct messages',
        tour: 'Channels and direct messages with threads, reactions, pins and file sharing.' },
      { to: '/call', label: 'Video Calls', icon: Video,
        desc: 'Meet face to face and share your screen',
        tour: 'Start a meeting and send its link, or call from any chat. Join with video, audio only or just to listen. In the call you can share your screen and draw on it together, turn on live captions, and record to your computer; everyone sees when someone is recording.' },
      { to: '/calendar', i18n: 'nav.calendar', label: 'Calendar', icon: Calendar,
        desc: 'Meetings, events and deadlines',
        tour: 'Meetings, deadlines and team events, all in one calendar.' },
    ],
  },
  {
    id: 'people', title: 'People', fixed: true,
    tour: 'Everyone you work with.',
    links: [
      { to: '/team', i18n: 'nav.team', label: 'Team Members', icon: Users,
        desc: "Who's on the team, their role and workload" },
      { to: '/invitations', i18n: 'invitations.title', label: 'Invitations', icon: Mail, badge: true,
        desc: 'Invite people and see who has joined' },
      { to: '/org-chart', label: 'Team Structure', icon: Network,
        desc: 'Who reports to whom' },
      { to: '/games', label: 'Game Room', icon: Gamepad2,
        desc: 'Quick games and a team leaderboard for short breaks' },
    ],
  },
  {
    id: 'hr', title: 'HR & Hiring',
    tour: 'Everything to look after your staff.',
    links: [
      { to: '/hr', i18n: 'nav.hr', label: 'Employees', icon: IdCard,
        desc: 'Staff records, departments and payroll' },
      { to: '/recruitment', label: 'AI Candidate Screening', icon: ShieldCheck,
        desc: 'Applicants apply on RemoTeam or anywhere; AI checks each one against your criteria, then you interview and decide' },
      { to: '/jobs', label: 'Job Postings', icon: Megaphone,
        desc: 'Post open roles and share how to apply' },
      { to: '/leaves', label: 'Time Off', icon: CalendarOff,
        desc: 'Request and approve vacation and sick days' },
      { to: '/benefits', label: 'Benefits', icon: Heart,
        desc: 'Health cover, pension and other perks' },
    ],
  },
  {
    id: 'finance', title: 'Finance',
    tour: 'Money in and money out.',
    links: [
      { to: '/invoices', label: 'Invoices', icon: CreditCard, desc: 'Bill clients and see what has been paid' },
      { to: '/payroll', label: 'Payroll', icon: Banknote, desc: 'Pay your team on time' },
      { to: '/expenses', label: 'Expenses', icon: Receipt, desc: 'Log spending and approve claims' },
      { to: '/contracts', label: 'Contracts', icon: FileSignature, desc: 'Agreements with clients and staff' },
      { to: '/proposals', label: 'Proposals', icon: FileText, desc: 'Quotes and offers you send to clients' },
    ],
  },
  {
    id: 'knowledge', title: 'Knowledge',
    tour: 'Where your team writes things down.',
    links: [
      { to: '/wiki', i18n: 'nav.wiki', label: 'Wiki', icon: BookOpen, desc: 'Shared pages and how-to guides' },
      { to: '/notepad', label: 'Notepad', icon: StickyNote, desc: 'Your own notes, checklists and ideas' },
      { to: '/files', i18n: 'nav.files', label: 'Files', icon: FolderOpen, desc: 'Upload and share documents' },
      { to: '/knowledge', label: 'Knowledge Base', icon: Brain, desc: 'Decisions and lessons the team has learned' },
      { to: '/meetings', label: 'Meeting Notes', icon: NotebookPen, desc: 'Notes and action points from meetings' },
    ],
  },
  {
    id: 'clients', title: 'Clients & Support',
    tour: 'Customers, suppliers and keeping things running.',
    links: [
      { to: '/clients', label: 'Clients', icon: Building2, desc: 'Your customers and their work' },
      { to: '/vendors', label: 'Vendors', icon: Store, desc: 'Companies you buy from' },
      { to: '/service-desk', label: 'Help Desk', icon: LifeBuoy, desc: 'Ask for help and track support tickets' },
      { to: '/sla', label: 'Response Times', icon: Timer, desc: 'Check support replies stay on schedule' },
      { to: '/incidents', label: 'Incidents', icon: Siren, desc: 'Report outages and urgent problems' },
      { to: '/assets', label: 'Equipment', icon: Laptop, desc: 'Laptops, software licenses and subscriptions' },
    ],
  },
  {
    id: 'tools', title: 'Tools & Analytics',
    tour: 'Plan ahead, save time and see how work is going.',
    links: [
      { to: '/okr', i18n: 'okr.title', label: 'Goals & Key Results', icon: Target, desc: 'Set team goals and measure the results' },
      { to: '/roadmap', label: 'Roadmap', icon: Map, desc: "The big picture of what's coming next" },
      { to: '/time-tracker', label: 'Time Tracker', icon: Clock, desc: 'Log the hours spent on work' },
      { to: '/automations', label: 'Automations', icon: Zap, desc: 'Rules that do repetitive work for you' },
      { to: '/workflow-builder', label: 'Workflows', icon: Workflow, desc: 'Build step-by-step processes' },
      { to: '/ai', i18n: 'nav.ai_assistant', label: 'AI Assistant', icon: Sparkles, desc: 'Ask AI to plan, write and summarize' },
      { to: '/analytics', i18n: 'nav.analytics', label: 'Analytics', icon: PieChart, desc: 'Charts on progress and workload' },
      { to: '/integrations', i18n: 'nav.integrations', label: 'Connected Apps', icon: Blocks, desc: 'Link Slack, Google, GitHub and more' },
    ],
  },
  {
    id: 'more', title: 'More',
    tour: 'Extra tools for the whole team.',
    links: [
      { to: '/workspaces', i18n: 'nav.workspaces', label: 'Workspaces', icon: Briefcase, desc: 'Open, create or manage workspaces' },
      { to: '/templates', label: 'Templates', icon: LayoutTemplate, desc: 'Start faster from ready-made setups' },
      { to: '/polls', label: 'Polls', icon: BarChart3, desc: 'Quick team votes' },
      { to: '/surveys', label: 'Surveys', icon: ClipboardList, desc: 'Collect feedback from the team' },
      { to: '/goals', label: 'Personal Goals', icon: Flag, desc: 'Your own goals and daily habits' },
      { to: '/search', i18n: 'nav.search', label: 'Search', icon: Search, desc: 'Find anything in your workspace' },
    ],
  },
];

// Label in the user's language when a translation exists.
export const navLabel = (link, t) => (link.i18n && t ? t(link.i18n, link.label) : link.label);
