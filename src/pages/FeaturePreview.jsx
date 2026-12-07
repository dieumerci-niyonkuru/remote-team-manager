import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, FolderKanban, CheckSquare, Users, UserPlus,
  Activity, MessageSquare, Calendar, Briefcase, FolderOpen,
  Sparkles, Zap, BookOpen, BarChart3, Search, Blocks, Settings,
  Bell, Video, Clock, Target, PenTool, BarChart, FileText,
  Shield, GraduationCap, Code, BookMarked, AlertTriangle,
  ListChecks, Heart, Receipt, Palette, FileCheck, BookCopy,
  TrendingUp, Package, Plane, DollarSign, Terminal, Share2,
  Download, UserCheck, Building, LayoutList, FileSpreadsheet,
  Hammer, Headphones, Gift, DoorOpen, Workflow, Gauge, ArrowRight,
  Play, ChevronRight, Globe, Lock, Cpu, Eye, Star, Award,
  Layers, Check
} from 'lucide-react';

const RELATED_FEATURES = [
  { name: 'Projects', icon: FolderKanban, to: '/projects', desc: 'Kanban boards & milestones' },
  { name: 'Tasks', icon: CheckSquare, to: '/tasks', desc: 'Track & assign work items' },
  { name: 'Team Chat', icon: MessageSquare, to: '/chat', desc: 'Real-time messaging' },
  { name: 'Video', icon: Video, to: '/call', desc: 'HD calls & screen share' },
  { name: 'Wiki', icon: BookOpen, to: '/wiki', desc: 'Knowledge base & docs' },
  { name: 'AI Assistant', icon: Sparkles, to: '/ai', desc: 'AI-powered insights' },
  { name: 'Calendar', icon: Calendar, to: '/calendar', desc: 'Shared team calendar' },
  { name: 'Analytics', icon: BarChart3, to: '/analytics', desc: 'Reports & dashboards' },
  { name: 'Automations', icon: Zap, to: '/automations', desc: 'No-code workflows' },
  { name: 'HR Module', icon: Briefcase, to: '/hr', desc: 'People operations' },
  { name: 'Time Tracker', icon: Clock, to: '/time-tracker', desc: 'Log hours & timesheets' },
  { name: 'Integrations', icon: Blocks, to: '/integrations', desc: 'Connect 50+ tools' },
];

const FEATURES = {
  '/dashboard': {
    name: 'Dashboard',
    icon: LayoutDashboard,
    tagline: 'Your command center for remote work',
    desc: 'Get a real-time overview of everything happening across your workspace — tasks, projects, team activity, and key metrics — all in one intelligent dashboard.',
    capabilities: [
      'Live project & task summary with progress tracking',
      'Team activity feed and presence indicators',
      'Quick-access shortcuts to every tool',
      'Customizable widgets and layout',
    ],
  },
  '/projects': {
    name: 'Projects',
    icon: FolderKanban,
    tagline: 'Plan, track, and deliver — together',
    desc: 'Manage projects with Kanban boards, Gantt timelines, and milestones. Keep every deliverable on track with real-time collaboration and smart status updates.',
    capabilities: [
      'Kanban boards with drag-and-drop columns',
      'Gantt timeline view for deadline planning',
      'Milestone tracking and progress reports',
      'Team assignment and workload balancing',
    ],
  },
  '/tasks': {
    name: 'Tasks',
    icon: CheckSquare,
    tagline: 'Never lose track of what matters',
    desc: 'Create, assign, and prioritize tasks with smart filters, due dates, and status tracking. From quick to-dos to complex workflows — manage it all in one place.',
    capabilities: [
      'Priority levels, labels, and custom fields',
      'Subtasks, checklists, and dependencies',
      'Multiple views: list, board, calendar',
      'Automated reminders and notifications',
    ],
  },
  '/team': {
    name: 'Team Members',
    icon: Users,
    tagline: 'Build and manage your dream team',
    desc: 'Manage your team roster, roles, and permissions. See who\'s online, track availability, and keep your distributed team connected and organized.',
    capabilities: [
      'Role-based access and permission controls',
      'Real-time online presence indicators',
      'Team profiles with skills and timezone info',
      'Invite and onboard new members easily',
    ],
  },
  '/invitations': {
    name: 'Invitations',
    icon: UserPlus,
    tagline: 'Grow your team seamlessly',
    desc: 'Send workspace invitations, track pending invites, and manage team onboarding. Make joining your workspace simple and welcoming.',
    capabilities: [
      'Send email invitations with custom messages',
      'Track accepted and pending invites',
      'Set default roles for new members',
      'Bulk invite for large teams',
    ],
  },
  '/activity': {
    name: 'Activity Feed',
    icon: Activity,
    tagline: 'Stay in the loop, always',
    desc: 'A real-time stream of everything happening in your workspace — task updates, file changes, comments, and team actions. Never miss an important event.',
    capabilities: [
      'Chronological activity timeline',
      'Filter by team member, project, or type',
      'Click-through to any referenced item',
      'Audit trail for compliance and reviews',
    ],
  },
  '/chat': {
    name: 'Team Chat',
    icon: MessageSquare,
    tagline: 'Real-time messaging for real teams',
    desc: 'Channels, direct messages, threads, and reactions — everything you need for fast, organized team communication without switching apps.',
    capabilities: [
      'Public and private channels',
      'Threaded conversations to stay organized',
      'File sharing, emoji reactions, and mentions',
      'Searchable message history',
    ],
  },
  '/calendar': {
    name: 'Calendar',
    icon: Calendar,
    tagline: 'Plan your time, sync your team',
    desc: 'A shared team calendar for sprints, meetings, deadlines, and events. See everyone\'s schedule at a glance and avoid conflicts across timezones.',
    capabilities: [
      'Day, week, and month views',
      'Drag-and-drop event scheduling',
      'Timezone-aware team availability',
      'Integration with video meetings',
    ],
  },
  '/schedule': {
    name: 'Schedule',
    icon: Clock,
    tagline: 'Smart scheduling for distributed teams',
    desc: 'Plan team schedules, manage shifts, and coordinate across timezones. Find the perfect meeting time for everyone, every time.',
    capabilities: [
      'Visual shift and availability planner',
      'Timezone overlap finder',
      'Recurring schedule templates',
      'Conflict detection and alerts',
    ],
  },
  '/hr': {
    name: 'HR Module',
    icon: Briefcase,
    tagline: 'People operations, simplified',
    desc: 'Manage onboarding, reviews, attendance, and employee records. A complete HR toolkit designed for remote-first teams.',
    capabilities: [
      'Employee profiles and documentation',
      'Performance review cycles',
      'Onboarding checklists and workflows',
      'Attendance and leave tracking',
    ],
  },
  '/files': {
    name: 'File Sharing',
    icon: FolderOpen,
    tagline: 'Your team\'s files, organized and accessible',
    desc: 'Upload, organize, and share files across your workspace. Version control, previews, and smart search make finding what you need instant.',
    capabilities: [
      'Drag-and-drop file uploads',
      'Folder organization with permissions',
      'File preview for docs, images, and more',
      'Version history and restore',
    ],
  },
  '/ai': {
    name: 'AI Assistant',
    icon: Sparkles,
    tagline: 'Your intelligent workspace companion',
    desc: 'Get AI-powered insights, writing assistance, task summaries, and smart suggestions. RemoTeam\'s AI helps your team work faster and smarter.',
    capabilities: [
      'Smart task and project summaries',
      'AI-powered writing and editing',
      'Intelligent search across your workspace',
      'Automated reports and insights',
    ],
  },
  '/automations': {
    name: 'Automations',
    icon: Zap,
    tagline: 'Automate the repetitive, focus on what matters',
    desc: 'Create rules and triggers to automate task assignments, notifications, status changes, and more. Save hours every week with no-code automation.',
    capabilities: [
      'If-then rules for task automation',
      'Scheduled triggers and recurring actions',
      'Multi-step workflow chains',
      'Integration with external tools',
    ],
  },
  '/wiki': {
    name: 'Wiki & Docs',
    icon: BookOpen,
    tagline: 'Your team\'s knowledge, always up to date',
    desc: 'Build a living knowledge base with rich documents, nested pages, and collaborative editing. Keep your team aligned with a single source of truth.',
    capabilities: [
      'Rich text editor with markdown support',
      'Nested pages and table of contents',
      'Real-time collaborative editing',
      'Search across all documents instantly',
    ],
  },
  '/okr': {
    name: 'OKR Tracking',
    icon: Target,
    tagline: 'Set goals, measure what matters',
    desc: 'Define Objectives and Key Results for your team. Track progress, align efforts, and ensure everyone is pushing toward the same outcomes.',
    capabilities: [
      'Cascading OKRs from company to team to individual',
      'Visual progress tracking with charts',
      'Check-in reminders and updates',
      'Alignment view across departments',
    ],
  },
  '/whiteboard': {
    name: 'Whiteboard',
    icon: PenTool,
    tagline: 'Think visually, collaborate freely',
    desc: 'A collaborative infinite canvas for brainstorming, diagramming, and visual planning. Draw, add sticky notes, and map ideas together in real time.',
    capabilities: [
      'Infinite canvas with drawing tools',
      'Sticky notes, shapes, and connectors',
      'Real-time multi-user collaboration',
      'Export to image or PDF',
    ],
  },
  '/polls': {
    name: 'Polls',
    icon: BarChart,
    tagline: 'Make decisions together, faster',
    desc: 'Create quick polls and surveys to gather team opinions. Anonymous voting, deadlines, and instant results help your team decide and move forward.',
    capabilities: [
      'Single and multiple choice polls',
      'Anonymous voting option',
      'Real-time results with charts',
      'Deadline and reminder settings',
    ],
  },
  '/time-tracker': {
    name: 'Time Tracker',
    icon: Clock,
    tagline: 'Track time, boost productivity',
    desc: 'Log hours against tasks and projects with one-click timers. Generate timesheets, billable reports, and productivity insights for your whole team.',
    capabilities: [
      'One-click start/stop timer',
      'Manual time entry for past work',
      'Billable vs. non-billable tracking',
      'Weekly timesheets and reports',
    ],
  },
  '/knowledge': {
    name: 'Knowledge Base',
    icon: BookOpen,
    tagline: 'Answers at your fingertips',
    desc: 'Build a searchable library of guides, FAQs, and how-tos. Help your team find answers fast and reduce repetitive questions.',
    capabilities: [
      'Categorized articles and guides',
      'Full-text search with instant results',
      'Feedback and rating on articles',
      'Version history and updates',
    ],
  },
  '/roadmap': {
    name: 'Roadmap',
    icon: TrendingUp,
    tagline: 'Plan the path forward',
    desc: 'Visualize your product or project roadmap with timelines, milestones, and swim lanes. Keep stakeholders aligned on what\'s coming next.',
    capabilities: [
      'Timeline and swim lane views',
      'Milestone markers and dependencies',
      'Drag-and-drop reordering',
      'Share public roadmaps with stakeholders',
    ],
  },
  '/surveys': {
    name: 'Surveys',
    icon: FileText,
    tagline: 'Collect feedback that drives improvement',
    desc: 'Design and distribute surveys to gather team feedback, measure satisfaction, and drive continuous improvement across your organization.',
    capabilities: [
      'Custom question types and logic',
      'Anonymous response collection',
      'Real-time analytics and reports',
      'Scheduled distribution and reminders',
    ],
  },
  '/changelog': {
    name: 'Changelog',
    icon: ListChecks,
    tagline: 'Keep everyone informed of what\'s new',
    desc: 'Document and share product updates, new features, and improvements. A beautiful changelog that keeps your team and users in the loop.',
    capabilities: [
      'Version-tagged release notes',
      'Rich content with images and links',
      'Category labels (new, improved, fixed)',
      'RSS feed and email notifications',
    ],
  },
  '/expenses': {
    name: 'Expenses',
    icon: Receipt,
    tagline: 'Expense tracking made effortless',
    desc: 'Submit, approve, and track team expenses with receipt uploads and category tagging. Keep budgets transparent and reimbursements fast.',
    capabilities: [
      'Receipt upload with OCR scanning',
      'Category and project tagging',
      'Approval workflows with notifications',
      'Budget tracking and reports',
    ],
  },
  '/meetings': {
    name: 'Meeting Notes',
    icon: FileText,
    tagline: 'Never forget what was decided',
    desc: 'Capture meeting agendas, notes, decisions, and action items. Link meetings to projects and tasks so follow-through is automatic.',
    capabilities: [
      'Structured agenda templates',
      'Real-time collaborative note-taking',
      'Action items with assignees and due dates',
      'Meeting history and search',
    ],
  },
  '/planner': {
    name: 'Daily Planner',
    icon: Calendar,
    tagline: 'Own your day, every day',
    desc: 'Plan your daily tasks, priorities, and schedule in one focused view. Start each day with clarity on what to accomplish and when.',
    capabilities: [
      'Daily task list with priorities',
      'Time-blocking for focused work',
      'Carry-over for unfinished tasks',
      'Weekly review and planning',
    ],
  },
  '/bookmarks': {
    name: 'Bookmarks',
    icon: BookMarked,
    tagline: 'Save what matters, find it instantly',
    desc: 'Bookmark important tasks, documents, messages, and links. Create collections and quickly access your most-used resources.',
    capabilities: [
      'Bookmark any item in your workspace',
      'Organize with folders and tags',
      'Quick search across bookmarks',
      'Share collections with your team',
    ],
  },
  '/incidents': {
    name: 'Incidents',
    icon: AlertTriangle,
    tagline: 'Respond fast, resolve faster',
    desc: 'Log, track, and resolve incidents with structured workflows. Assign responders, track timelines, and conduct post-mortems to prevent recurrence.',
    capabilities: [
      'Severity-based incident classification',
      'Responder assignment and escalation',
      'Timeline tracking and status updates',
      'Post-mortem templates and learnings',
    ],
  },
  '/goals': {
    name: 'Goals',
    icon: Target,
    tagline: 'Set ambitious goals, achieve them together',
    desc: 'Define team and individual goals with clear metrics. Track progress, celebrate milestones, and keep everyone motivated toward shared outcomes.',
    capabilities: [
      'SMART goal framework templates',
      'Progress tracking with visual indicators',
      'Goal alignment across teams',
      'Milestone celebrations and notifications',
    ],
  },
  '/status': {
    name: 'Status Page',
    icon: Shield,
    tagline: 'Transparency builds trust',
    desc: 'Monitor system uptime, report incidents, and communicate status to your team. A real-time status page that keeps everyone informed.',
    capabilities: [
      'Real-time system health monitoring',
      'Incident reporting and updates',
      'Uptime history and metrics',
      'Subscriber notifications',
    ],
  },
  '/learning': {
    name: 'Learning Paths',
    icon: GraduationCap,
    tagline: 'Invest in your team\'s growth',
    desc: 'Create structured learning paths with courses, resources, and certifications. Help your team develop skills and advance their careers.',
    capabilities: [
      'Structured course modules',
      'Progress tracking and completion certificates',
      'Video, article, and quiz content types',
      'Team learning analytics',
    ],
  },
  '/snippets': {
    name: 'Snippets',
    icon: Code,
    tagline: 'Reuse your best work',
    desc: 'Save and share code snippets, text templates, and reusable content. Find what you need fast with syntax highlighting and smart search.',
    capabilities: [
      'Syntax highlighting for 50+ languages',
      'Tag-based organization and search',
      'Share snippets with your team',
      'One-click copy to clipboard',
    ],
  },
  '/decisions': {
    name: 'Decision Log',
    icon: FileCheck,
    tagline: 'Document decisions, remember the why',
    desc: 'Record important decisions with context, rationale, and stakeholders. Never wonder "why did we decide that?" again.',
    capabilities: [
      'Structured decision records',
      'Context, options, and rationale fields',
      'Stakeholder tracking and approvals',
      'Search and filter decision history',
    ],
  },
  '/risks': {
    name: 'Risk Register',
    icon: AlertTriangle,
    tagline: 'Identify risks before they become problems',
    desc: 'Track project and operational risks with probability, impact, and mitigation plans. Proactive risk management for confident delivery.',
    capabilities: [
      'Risk heat map visualization',
      'Probability and impact scoring',
      'Mitigation plans and owners',
      'Risk review reminders',
    ],
  },
  '/sops': {
    name: 'Standard Operating Procedures',
    icon: BookCopy,
    tagline: 'Consistency across your team',
    desc: 'Document standard operating procedures with step-by-step guides. Ensure every team member follows best practices consistently.',
    capabilities: [
      'Step-by-step procedure templates',
      'Version control and approval workflows',
      'Searchable SOP library',
      'Compliance tracking and auditing',
    ],
  },
  '/sprints': {
    name: 'Sprint Planning',
    icon: Zap,
    tagline: 'Ship faster with structured sprints',
    desc: 'Plan sprints with backlog grooming, story points, and velocity tracking. Run agile ceremonies and keep your team shipping consistently.',
    capabilities: [
      'Backlog management and prioritization',
      'Story point estimation',
      'Sprint velocity and burndown charts',
      'Retrospective and standup tools',
    ],
  },
  '/team-health': {
    name: 'Team Health',
    icon: Heart,
    tagline: 'A healthy team is a productive team',
    desc: 'Monitor team wellbeing with pulse surveys, mood tracking, and engagement metrics. Build a culture where people thrive.',
    capabilities: [
      'Weekly pulse check surveys',
      'Mood and engagement tracking',
      'Anonymous feedback collection',
      'Trend analysis and alerts',
    ],
  },
  '/invoices': {
    name: 'Invoices',
    icon: Receipt,
    tagline: 'Professional invoicing, zero hassle',
    desc: 'Create, send, and track invoices with professional templates. Manage billing, payments, and financial records all in one place.',
    capabilities: [
      'Professional invoice templates',
      'Automated payment reminders',
      'Payment status tracking',
      'Financial reporting and exports',
    ],
  },
  '/mood-board': {
    name: 'Mood Board',
    icon: Palette,
    tagline: 'Capture inspiration, share your vision',
    desc: 'Collect images, colors, and ideas on a visual mood board. Perfect for design projects, branding, and creative collaboration.',
    capabilities: [
      'Drag-and-drop image collection',
      'Color palette extraction',
      'Collaborative pinning and comments',
      'Export and share boards',
    ],
  },
  '/contracts': {
    name: 'Contracts',
    icon: FileCheck,
    tagline: 'Manage agreements with confidence',
    desc: 'Store, track, and manage contracts and agreements. Never miss a renewal date with automated reminders and status tracking.',
    capabilities: [
      'Contract storage and organization',
      'Expiration and renewal alerts',
      'Approval workflow management',
      'Full-text search across documents',
    ],
  },
  '/runbooks': {
    name: 'Runbooks',
    icon: BookCopy,
    tagline: 'Operational playbooks for your team',
    desc: 'Create step-by-step operational runbooks for common procedures. Ensure consistent execution during incidents and routine operations.',
    capabilities: [
      'Step-by-step operational guides',
      'Checklist-driven execution',
      'Integration with incident management',
      'Version control and ownership',
    ],
  },
  '/competitors': {
    name: 'Competitive Analysis',
    icon: TrendingUp,
    tagline: 'Know your market, stay ahead',
    desc: 'Track competitors, compare features, and analyze market positioning. Make strategic decisions backed by competitive intelligence.',
    capabilities: [
      'Competitor profile tracking',
      'Feature comparison matrices',
      'Market positioning analysis',
      'SWOT analysis templates',
    ],
  },
  '/assets': {
    name: 'Asset Inventory',
    icon: Package,
    tagline: 'Track every asset, digital or physical',
    desc: 'Manage your team\'s equipment, software licenses, and digital assets. Know what you have, where it is, and when it needs attention.',
    capabilities: [
      'Hardware and software tracking',
      'Assignment and check-out logs',
      'Maintenance and warranty alerts',
      'Cost and depreciation reports',
    ],
  },
  '/leaves': {
    name: 'Leave Tracker',
    icon: Calendar,
    tagline: 'Time off management, simplified',
    desc: 'Request, approve, and track leave across your team. See who\'s out, plan coverage, and manage PTO balances effortlessly.',
    capabilities: [
      'Leave request and approval workflow',
      'Team availability calendar view',
      'PTO balance tracking per employee',
      'Holiday calendar by region',
    ],
  },
  '/feedback-360': {
    name: '360° Feedback',
    icon: Users,
    tagline: 'Grow through honest feedback',
    desc: 'Run 360-degree feedback cycles with peer, manager, and self reviews. Build a culture of continuous improvement and open communication.',
    capabilities: [
      'Multi-rater feedback collection',
      'Anonymous peer reviews',
      'Competency-based assessments',
      'Development action plans',
    ],
  },
  '/org-chart': {
    name: 'Org Chart',
    icon: Share2,
    tagline: 'Visualize your organization',
    desc: 'See your company structure at a glance with an interactive org chart. Understand reporting lines, departments, and team composition.',
    capabilities: [
      'Interactive organizational tree',
      'Department and team grouping',
      'Click-through to member profiles',
      'Export and print options',
    ],
  },
  '/brand-kit': {
    name: 'Brand Kit',
    icon: Palette,
    tagline: 'Your brand, always on point',
    desc: 'Store brand assets, guidelines, colors, and fonts in one accessible place. Ensure brand consistency across all team outputs.',
    capabilities: [
      'Logo and asset library',
      'Color palette and typography specs',
      'Brand guidelines documentation',
      'Download-ready asset packages',
    ],
  },
  '/directory': {
    name: 'Team Directory',
    icon: Users,
    tagline: 'Find anyone, connect instantly',
    desc: 'A searchable directory of everyone in your organization. Find the right person by name, role, skill, department, or timezone.',
    capabilities: [
      'Searchable team profiles',
      'Filter by role, department, timezone',
      'Contact information and availability',
      'Skills and expertise tagging',
    ],
  },
  '/travel': {
    name: 'Travel Planner',
    icon: Plane,
    tagline: 'Team travel, organized',
    desc: 'Plan and coordinate team travel with itineraries, bookings, and expense tracking. Make business travel smooth for distributed teams.',
    capabilities: [
      'Trip planning and itineraries',
      'Booking management and approvals',
      'Travel expense tracking',
      'Team travel calendar coordination',
    ],
  },
  '/payroll': {
    name: 'Payroll',
    icon: DollarSign,
    tagline: 'Pay your team right, on time',
    desc: 'Manage payroll calculations, payment schedules, and tax deductions. Support for multiple currencies and international contractors.',
    capabilities: [
      'Automated payroll calculations',
      'Multi-currency support',
      'Tax deductions and compliance',
      'Payment history and payslips',
    ],
  },
  '/api-playground': {
    name: 'API Playground',
    icon: Terminal,
    tagline: 'Test, build, and integrate',
    desc: 'Explore and test RemoTeam\'s API endpoints with an interactive playground. Build custom integrations and extend your workspace.',
    capabilities: [
      'Interactive API endpoint testing',
      'Request builder with authentication',
      'Response visualization and debugging',
      'Code generation for popular languages',
    ],
  },
  '/knowledge-graph': {
    name: 'Knowledge Graph',
    icon: Share2,
    tagline: 'See how your knowledge connects',
    desc: 'Visualize relationships between documents, projects, people, and ideas. Discover hidden connections and navigate your workspace intuitively.',
    capabilities: [
      'Interactive relationship visualization',
      'Auto-linked entities and topics',
      'Explore connected documents and people',
      'Cluster and filter by category',
    ],
  },
  '/data-export': {
    name: 'Data Export',
    icon: Download,
    tagline: 'Your data, your way',
    desc: 'Export workspace data in CSV, JSON, PDF, or Excel formats. Full data portability and compliance-ready exports for your records.',
    capabilities: [
      'Export in CSV, JSON, PDF, and Excel',
      'Scheduled automated exports',
      'Filter and customize export scope',
      'GDPR and compliance-ready formats',
    ],
  },
  '/clients': {
    name: 'Client Portal',
    icon: Building,
    tagline: 'Professional client collaboration',
    desc: 'Give clients a branded portal to view project progress, share files, and communicate. Professional client management built right in.',
    capabilities: [
      'Branded client-facing portal',
      'Project progress sharing',
      'Secure file exchange',
      'Client communication threads',
    ],
  },
  '/capacity': {
    name: 'Capacity Planner',
    icon: Gauge,
    tagline: 'Balance workloads, prevent burnout',
    desc: 'Visualize team capacity and workload distribution. Spot over- and under-allocation before it becomes a problem.',
    capabilities: [
      'Visual workload heat maps',
      'Capacity vs. allocation tracking',
      'Resource rebalancing suggestions',
      'Forecasting and planning tools',
    ],
  },
  '/vendors': {
    name: 'Vendor Management',
    icon: Building,
    tagline: 'Manage your vendors and partners',
    desc: 'Track vendor relationships, contracts, performance, and payments. Centralize all vendor information in one organized workspace.',
    capabilities: [
      'Vendor profiles and contact info',
      'Contract and SLA tracking',
      'Performance scorecards',
      'Payment and billing history',
    ],
  },
  '/templates': {
    name: 'Templates',
    icon: LayoutList,
    tagline: 'Start faster with proven templates',
    desc: 'Browse and use ready-made templates for projects, documents, and workflows. Customize to fit your team and save hours on setup.',
    capabilities: [
      'Project and task templates',
      'Document and report templates',
      'Workflow automation templates',
      'Community-contributed templates',
    ],
  },
  '/doc-templates': {
    name: 'Document Templates',
    icon: FileSpreadsheet,
    tagline: 'Professional documents in seconds',
    desc: 'Create polished documents from customizable templates — proposals, reports, meeting agendas, and more. Consistent and professional every time.',
    capabilities: [
      'Pre-built document templates',
      'Custom branding and styling',
      'Variable fields and auto-fill',
      'Export to PDF and Word',
    ],
  },
  '/proposals': {
    name: 'Proposal Builder',
    icon: FileText,
    tagline: 'Win more with better proposals',
    desc: 'Build professional proposals with templates, pricing tables, and e-signatures. Track views and manage the entire proposal lifecycle.',
    capabilities: [
      'Drag-and-drop proposal builder',
      'Pricing tables and line items',
      'View tracking and analytics',
      'E-signature and approval workflow',
    ],
  },
  '/sla': {
    name: 'SLA Monitor',
    icon: Gauge,
    tagline: 'Never miss a service commitment',
    desc: 'Monitor service level agreements with real-time tracking, breach alerts, and performance reports. Keep your commitments transparent.',
    capabilities: [
      'Real-time SLA tracking dashboards',
      'Breach alerts and escalation rules',
      'Historical performance reports',
      'Multi-tier SLA configuration',
    ],
  },
  '/interviews': {
    name: 'Interview Pipeline',
    icon: UserCheck,
    tagline: 'Hire the best, efficiently',
    desc: 'Manage your hiring pipeline from application to offer. Track candidates, schedule interviews, collect feedback, and make great hires.',
    capabilities: [
      'Visual pipeline with stage tracking',
      'Interview scheduling and calendar sync',
      'Structured feedback and scorecards',
      'Offer management and onboarding handoff',
    ],
  },
  '/form-builder': {
    name: 'Form Builder',
    icon: FileSpreadsheet,
    tagline: 'Build forms, collect data',
    desc: 'Create custom forms for data collection, feedback, applications, and more. Drag-and-drop builder with conditional logic and analytics.',
    capabilities: [
      'Drag-and-drop form designer',
      'Conditional logic and branching',
      'File upload and signature fields',
      'Response analytics and exports',
    ],
  },
  '/service-desk': {
    name: 'Service Desk',
    icon: Headphones,
    tagline: 'Support your team and customers',
    desc: 'A help desk for internal and external support requests. Ticket routing, SLA tracking, and knowledge base integration for fast resolution.',
    capabilities: [
      'Ticket creation and assignment',
      'Priority and category routing',
      'SLA tracking and escalation',
      'Knowledge base integration',
    ],
  },
  '/benefits': {
    name: 'Benefits Dashboard',
    icon: Gift,
    tagline: 'Employee benefits, beautifully managed',
    desc: 'View and manage employee benefits, enrollment, and eligibility. Keep your team informed about the perks and programs available to them.',
    capabilities: [
      'Benefits overview and enrollment',
      'Eligibility tracking by employee',
      'Cost breakdowns and comparisons',
      'Open enrollment management',
    ],
  },
  '/room-booking': {
    name: 'Room Booking',
    icon: DoorOpen,
    tagline: 'Book spaces, avoid conflicts',
    desc: 'Reserve meeting rooms, desks, and shared spaces. See real-time availability and avoid double-bookings with smart scheduling.',
    capabilities: [
      'Real-time room availability',
      'Recurring booking support',
      'Equipment and amenity filters',
      'Conflict detection and alternatives',
    ],
  },
  '/workflow-builder': {
    name: 'Workflow Builder',
    icon: Workflow,
    tagline: 'Automate any process, no code needed',
    desc: 'Design custom workflows with a visual builder. Connect triggers, conditions, and actions to automate processes across your workspace.',
    capabilities: [
      'Visual drag-and-drop workflow editor',
      'Triggers, conditions, and actions',
      'Integration with all workspace tools',
      'Execution logs and debugging',
    ],
  },
  '/analytics': {
    name: 'Analytics',
    icon: BarChart3,
    tagline: 'Data-driven decisions for your team',
    desc: 'Powerful dashboards and reports that surface insights about team productivity, project health, and workspace usage.',
    capabilities: [
      'Customizable dashboard widgets',
      'Project and team performance reports',
      'Trend analysis and forecasting',
      'Export reports in multiple formats',
    ],
  },
  '/search': {
    name: 'Enterprise Search',
    icon: Search,
    tagline: 'Find anything in seconds',
    desc: 'Search across tasks, documents, messages, files, and people — all from one universal search bar. AI-powered results that understand context.',
    capabilities: [
      'Universal search across all workspace data',
      'AI-powered relevance ranking',
      'Filters by type, date, person, project',
      'Instant previews without leaving search',
    ],
  },
  '/integrations': {
    name: 'Integrations',
    icon: Blocks,
    tagline: 'Connect your favorite tools',
    desc: 'Integrate RemoTeam with the tools your team already uses — Slack, Google, GitHub, Figma, and 50+ more. Work without switching apps.',
    capabilities: [
      '50+ pre-built integrations',
      'Two-way sync for tasks and calendar',
      'Webhook and API support',
      'Custom integration builder',
    ],
  },
  '/settings': {
    name: 'Settings',
    icon: Settings,
    tagline: 'Your workspace, your rules',
    desc: 'Configure workspace preferences, security policies, notification settings, and team permissions. Full control over how your workspace works.',
    capabilities: [
      'Workspace and profile customization',
      'Security policies and 2FA',
      'Notification preferences',
      'Role and permission management',
    ],
  },
  '/notifications': {
    name: 'Notifications',
    icon: Bell,
    tagline: 'Stay informed, not overwhelmed',
    desc: 'Smart notifications that surface what matters and filter out the noise. Customize alerts per channel, project, or priority level.',
    capabilities: [
      'Per-channel notification controls',
      'Priority-based alert filtering',
      'Desktop, mobile, and email delivery',
      'Do-not-disturb scheduling',
    ],
  },
  '/call': {
    name: 'Video Meetings',
    icon: Video,
    tagline: 'Face-to-face, from anywhere',
    desc: 'HD video meetings with screen sharing, recording, and breakout rooms. No downloads required — start or join a call in one click.',
    capabilities: [
      'HD video and audio calls',
      'Screen sharing and presentation mode',
      'Meeting recording and transcription',
      'Breakout rooms for workshops',
    ],
  },
  '/workspaces': {
    name: 'Workspaces',
    icon: Briefcase,
    tagline: 'Isolated environments for every team',
    desc: 'Create separate workspaces for different teams, clients, or projects. Full isolation with cross-workspace visibility when you need it.',
    capabilities: [
      'Multi-workspace management',
      'Per-workspace roles and permissions',
      'Cross-workspace search and linking',
      'Workspace templates for quick setup',
    ],
  },
  '/super-admin': {
    name: 'Super Admin',
    icon: Shield,
    tagline: 'Complete platform control',
    desc: 'Full administrative control over your RemoTeam instance. Manage users, billing, security policies, and platform-wide settings.',
    capabilities: [
      'User and team management',
      'Billing and subscription control',
      'Security policies and audit logs',
      'Platform-wide configuration',
    ],
  },
  '/profile': {
    name: 'Profile',
    icon: Settings,
    tagline: 'Your workspace, your rules',
    desc: 'Manage your personal profile, preferences, and account settings.',
    capabilities: [
      'Profile customization',
      'Notification preferences',
      'Theme and display settings',
      'Account security',
    ],
  },
};

export default function FeaturePreview() {
  const { pathname } = useLocation();
  const feature = FEATURES[pathname];

  if (!feature) return <DefaultPreview />;

  const Icon = feature.icon;
  const related = RELATED_FEATURES.filter(f => f.to !== pathname).slice(0, 6);

  return (
    <div className="fp-root">
      <style>{fpStyles}</style>

      {/* ═══ HERO ═══ */}
      <section className="fp-hero">
        <div className="fp-hero-bg" aria-hidden="true">
          <div className="fp-hero-orb fp-orb-1" />
          <div className="fp-hero-orb fp-orb-2" />
          <div className="fp-hero-orb fp-orb-3" />
          <div className="fp-hero-grid" />
          <div className="fp-hero-glow" />
        </div>

        <div className="fp-hero-content">
          <div className="fp-badge">
            <Star size={12} /> RemoTeam Feature
          </div>

          <div className="fp-icon-wrap">
            <Icon size={34} />
            <div className="fp-icon-ring" />
          </div>

          <h1 className="fp-title">{feature.name}</h1>
          <p className="fp-tagline">{feature.tagline}</p>
          <p className="fp-desc">{feature.desc}</p>

          <div className="fp-cta-row">
            <Link to="/register" className="fp-cta-primary">
              Open RemoTeam <ArrowRight size={16} />
            </Link>
            <Link to="/login?demo=1" className="fp-cta-secondary">
              <Play size={14} fill="#1976D2" /> Try Demo — Free
            </Link>
          </div>

          <div className="fp-trust-row">
            <div className="fp-trust-item"><Shield size={13} /> Enterprise Security</div>
            <div className="fp-trust-item"><Check size={13} /> Free Plan Available</div>
            <div className="fp-trust-item"><Globe size={13} /> 20+ Languages</div>
          </div>
        </div>
      </section>

      {/* ═══ CAPABILITIES ═══ */}
      <section className="fp-capabilities">
        <div className="fp-cap-inner">
          <div className="fp-cap-header">
            <div className="fp-cap-label"><Layers size={14} /> Capabilities</div>
            <h2 className="fp-cap-heading">What you can do with <span className="fp-gradient-text">{feature.name}</span></h2>
          </div>
          <div className="fp-cap-grid">
            {feature.capabilities.map((cap, i) => (
              <div key={i} className="fp-cap-card">
                <div className="fp-cap-check"><Check size={16} /></div>
                <div>
                  <p className="fp-cap-text">{cap}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ MOCKUP VISUAL ═══ */}
      <section className="fp-visual-section">
        <div className="fp-visual-inner">
          <div className="fp-mockup">
            <div className="fp-mockup-bar">
              <div className="fp-mockup-dots">
                <span /><span /><span />
              </div>
              <div className="fp-mockup-url">remoteam.app/{pathname.slice(1)}</div>
            </div>
            <div className="fp-mockup-body">
              <div className="fp-mockup-sidebar">
                {[...Array(6)].map((_, i) => (
                  <div key={i} className="fp-mockup-nav-item" style={{ width: `${60 + Math.random() * 30}%`, opacity: i === 0 ? 1 : 0.4 }} />
                ))}
              </div>
              <div className="fp-mockup-content">
                <div className="fp-mockup-topbar" />
                <div className="fp-mockup-cards-row">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="fp-mockup-card-placeholder">
                      <div className="fp-mockup-card-header" />
                      <div className="fp-mockup-card-line" style={{ width: '80%' }} />
                      <div className="fp-mockup-card-line" style={{ width: '60%' }} />
                    </div>
                  ))}
                </div>
                <div className="fp-mockup-table">
                  {[...Array(4)].map((_, i) => (
                    <div key={i} className="fp-mockup-table-row" style={{ opacity: 1 - i * 0.15 }} />
                  ))}
                </div>
              </div>
            </div>
            <div className="fp-mockup-label">
              <Icon size={14} /> {feature.name} Interface Preview
            </div>
          </div>
        </div>
      </section>

      {/* ═══ RELATED FEATURES ═══ */}
      <section className="fp-related">
        <div className="fp-related-inner">
          <div className="fp-cap-header">
            <div className="fp-cap-label"><Sparkles size={14} /> More Features</div>
            <h2 className="fp-cap-heading">Explore more of RemoTeam</h2>
          </div>
          <div className="fp-related-grid">
            {related.map((f, i) => {
              const FIcon = f.icon;
              return (
                <Link key={i} to={f.to} className="fp-related-card">
                  <div className="fp-related-icon"><FIcon size={18} /></div>
                  <div className="fp-related-info">
                    <span className="fp-related-name">{f.name}</span>
                    <span className="fp-related-desc">{f.desc}</span>
                  </div>
                  <ArrowRight size={14} className="fp-related-arrow" />
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* ═══ BOTTOM CTA ═══ */}
      <section className="fp-bottom-cta">
        <div className="fp-bottom-bg" aria-hidden="true">
          <div className="fp-bottom-orb-1" />
          <div className="fp-bottom-orb-2" />
        </div>
        <div className="fp-bottom-inner">
          <Award size={36} className="fp-bottom-award" />
          <h2 className="fp-bottom-h">Start using {feature.name} today</h2>
          <p className="fp-bottom-sub">Join thousands of remote teams already using RemoTeam to work better together.</p>
          <div className="fp-cta-row">
            <Link to="/register" className="fp-cta-primary">
              Open RemoTeam <ArrowRight size={16} />
            </Link>
            <Link to="/login" className="fp-cta-ghost">
              Sign In <ChevronRight size={14} />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

function DefaultPreview() {
  return (
    <div className="fp-root">
      <style>{fpStyles}</style>
      <section className="fp-hero">
        <div className="fp-hero-bg" aria-hidden="true">
          <div className="fp-hero-orb fp-orb-1" />
          <div className="fp-hero-orb fp-orb-2" />
          <div className="fp-hero-grid" />
          <div className="fp-hero-glow" />
        </div>
        <div className="fp-hero-content">
          <div className="fp-badge"><Star size={12} /> RemoTeam</div>
          <div className="fp-icon-wrap"><Lock size={34} /><div className="fp-icon-ring" /></div>
          <h1 className="fp-title">Sign in to continue</h1>
          <p className="fp-tagline">This feature is part of your RemoTeam workspace</p>
          <p className="fp-desc">
            RemoTeam is the all-in-one platform for remote teams — projects, chat, video, wiki,
            HR, analytics, and AI, all unified in one beautiful workspace.
          </p>
          <div className="fp-cta-row">
            <Link to="/register" className="fp-cta-primary">Open RemoTeam <ArrowRight size={16} /></Link>
            <Link to="/login?demo=1" className="fp-cta-secondary"><Play size={14} fill="#1976D2" /> Try Demo — Free</Link>
          </div>
          <div className="fp-trust-row">
            <div className="fp-trust-item"><Shield size={13} /> Enterprise Security</div>
            <div className="fp-trust-item"><Check size={13} /> Free Plan Available</div>
            <div className="fp-trust-item"><Globe size={13} /> 20+ Languages</div>
          </div>
        </div>
      </section>
    </div>
  );
}

const fpStyles = `
  .fp-root { min-height: 100vh; background: var(--bg); }

  /* ═══ HERO ═══ */
  .fp-hero {
    position: relative;
    padding: clamp(110px,14vh,180px) clamp(16px,4vw,24px) clamp(60px,8vh,100px);
    display: flex; justify-content: center; overflow: hidden;
  }
  .fp-hero-bg { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
  .fp-orb-1 {
    position: absolute; top: -100px; right: 5%;
    width: 500px; height: 500px; border-radius: 50%;
    background: radial-gradient(circle, rgba(25,118,210,0.12) 0%, transparent 65%);
    animation: fp-float 20s ease-in-out infinite;
  }
  .fp-orb-2 {
    position: absolute; bottom: -80px; left: 2%;
    width: 400px; height: 400px; border-radius: 50%;
    background: radial-gradient(circle, rgba(33,150,243,0.09) 0%, transparent 65%);
    animation: fp-float 25s ease-in-out infinite reverse;
  }
  .fp-orb-3 {
    position: absolute; top: 30%; left: 45%;
    width: 300px; height: 300px; border-radius: 50%;
    background: radial-gradient(circle, rgba(21,101,192,0.06) 0%, transparent 65%);
    animation: fp-float 18s ease-in-out infinite 5s;
  }
  .fp-hero-grid {
    position: absolute; inset: 0;
    background-image:
      linear-gradient(rgba(25,118,210,0.035) 1px, transparent 1px),
      linear-gradient(90deg, rgba(25,118,210,0.035) 1px, transparent 1px);
    background-size: 56px 56px;
    mask-image: radial-gradient(ellipse 55% 55% at 50% 40%, black 10%, transparent 100%);
    -webkit-mask-image: radial-gradient(ellipse 55% 55% at 50% 40%, black 10%, transparent 100%);
  }
  .fp-hero-glow {
    position: absolute; top: 35%; left: 50%; transform: translate(-50%, -50%);
    width: 600px; height: 300px;
    background: radial-gradient(ellipse, rgba(25,118,210,0.07) 0%, transparent 70%);
    filter: blur(50px);
  }
  @keyframes fp-float {
    0%, 100% { transform: translate(0, 0) scale(1); }
    33% { transform: translate(15px, -20px) scale(1.03); }
    66% { transform: translate(-10px, 10px) scale(0.97); }
  }

  .fp-hero-content {
    position: relative; z-index: 1;
    max-width: 800px; width: 100%; text-align: center;
    display: flex; flex-direction: column; align-items: center;
  }

  .fp-badge {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 7px 16px; border-radius: 50px;
    background: rgba(25,118,210,0.08);
    border: 1px solid rgba(25,118,210,0.15);
    color: #1976D2; font-size: 12px; font-weight: 700;
    letter-spacing: 0.03em; margin-bottom: 24px;
  }

  .fp-icon-wrap {
    position: relative;
    width: 80px; height: 80px; border-radius: 22px;
    background: linear-gradient(135deg, #1976D2, #42A5F5);
    color: #fff;
    display: flex; align-items: center; justify-content: center;
    margin-bottom: 24px;
    box-shadow: 0 10px 40px rgba(25,118,210,0.3);
  }
  .fp-icon-ring {
    position: absolute; inset: -6px; border-radius: 26px;
    border: 2px solid rgba(25,118,210,0.15);
    animation: fp-pulse 3s ease-in-out infinite;
  }
  @keyframes fp-pulse {
    0%, 100% { opacity: 0.4; transform: scale(1); }
    50% { opacity: 0.8; transform: scale(1.04); }
  }

  .fp-title {
    font-size: clamp(32px,5vw,50px); font-weight: 900;
    letter-spacing: -0.04em; color: var(--text);
    margin: 0 0 10px; line-height: 1.1;
  }
  .fp-tagline {
    font-size: clamp(16px,2vw,20px); font-weight: 600;
    color: #1976D2; margin: 0 0 16px; line-height: 1.4;
  }
  .fp-desc {
    font-size: clamp(14px,1.5vw,16.5px); color: var(--text2);
    line-height: 1.75; margin: 0 0 32px; max-width: 680px;
  }

  .fp-cta-row {
    display: flex; align-items: center; gap: 12px;
    flex-wrap: wrap; justify-content: center;
  }
  .fp-cta-primary {
    display: inline-flex; align-items: center; gap: 8px;
    padding: 15px 30px; border-radius: 14px;
    background: linear-gradient(135deg, #1976D2, #2196F3);
    color: #fff; font-size: 15px; font-weight: 800;
    text-decoration: none; font-family: inherit;
    box-shadow: 0 8px 28px rgba(25,118,210,0.3);
    transition: all 0.25s;
  }
  .fp-cta-primary:hover {
    transform: translateY(-2px);
    box-shadow: 0 14px 36px rgba(25,118,210,0.4);
  }
  .fp-cta-secondary {
    display: inline-flex; align-items: center; gap: 8px;
    padding: 14px 26px; border-radius: 14px;
    background: var(--bg2); border: 1.5px solid var(--border);
    color: #1976D2; font-size: 15px; font-weight: 700;
    text-decoration: none; font-family: inherit;
    transition: all 0.25s;
  }
  .fp-cta-secondary:hover {
    border-color: #1976D2; background: rgba(25,118,210,0.06);
    transform: translateY(-2px); box-shadow: 0 4px 16px rgba(25,118,210,0.1);
  }
  .fp-cta-ghost {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 14px 26px; border-radius: 14px;
    color: var(--text2); font-size: 15px; font-weight: 700;
    text-decoration: none; font-family: inherit; transition: all 0.2s;
  }
  .fp-cta-ghost:hover { color: #1976D2; }

  .fp-trust-row {
    display: flex; flex-wrap: wrap; gap: 16px;
    justify-content: center; margin-top: 28px;
  }
  .fp-trust-item {
    display: flex; align-items: center; gap: 5px;
    font-size: 12px; font-weight: 600; color: var(--text3);
  }

  /* ═══ CAPABILITIES ═══ */
  .fp-capabilities {
    padding: clamp(56px,8vh,96px) clamp(16px,4vw,24px);
    background: var(--bg2);
    border-top: 1px solid var(--border);
    border-bottom: 1px solid var(--border);
  }
  .fp-cap-inner, .fp-related-inner { max-width: 1200px; margin: 0 auto; }
  .fp-cap-header { text-align: center; margin-bottom: 40px; }
  .fp-cap-label {
    display: inline-flex; align-items: center; gap: 6px;
    font-size: 12px; font-weight: 800; color: #1976D2;
    text-transform: uppercase; letter-spacing: 0.08em;
    margin-bottom: 10px;
  }
  .fp-cap-heading {
    font-size: clamp(22px,3vw,32px); font-weight: 900;
    color: var(--text); margin: 0; letter-spacing: -0.03em;
  }
  .fp-gradient-text {
    background: linear-gradient(135deg, #1976D2, #42A5F5);
    -webkit-background-clip: text; -webkit-text-fill-color: transparent;
    background-clip: text;
  }
  .fp-cap-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 14px;
  }
  .fp-cap-card {
    display: flex; align-items: flex-start; gap: 14px;
    padding: 22px; border-radius: 16px;
    background: var(--bg); border: 1px solid var(--border);
    transition: all 0.25s; position: relative; overflow: hidden;
  }
  .fp-cap-card::before {
    content: ''; position: absolute; inset: 0;
    background: linear-gradient(135deg, rgba(25,118,210,0.03) 0%, transparent 60%);
    opacity: 0; transition: opacity 0.25s;
  }
  .fp-cap-card:hover::before { opacity: 1; }
  .fp-cap-card:hover {
    border-color: rgba(25,118,210,0.25);
    transform: translateY(-2px);
    box-shadow: 0 6px 24px rgba(25,118,210,0.08);
  }
  .fp-cap-check {
    flex-shrink: 0; width: 34px; height: 34px; border-radius: 10px;
    background: rgba(25,118,210,0.08); color: #1976D2;
    display: flex; align-items: center; justify-content: center;
    position: relative; z-index: 1; transition: all 0.25s;
  }
  .fp-cap-card:hover .fp-cap-check {
    background: linear-gradient(135deg, #1976D2, #42A5F5);
    color: #fff; box-shadow: 0 4px 14px rgba(25,118,210,0.25);
  }
  .fp-cap-text {
    font-size: 15px; color: var(--text); line-height: 1.6;
    margin: 5px 0 0; font-weight: 600; position: relative; z-index: 1;
  }

  /* ═══ MOCKUP ═══ */
  .fp-visual-section {
    padding: clamp(40px,6vh,72px) clamp(16px,4vw,24px);
  }
  .fp-visual-inner { max-width: 1100px; margin: 0 auto; }
  .fp-mockup {
    border-radius: 18px; overflow: hidden;
    border: 1px solid var(--border);
    box-shadow: 0 20px 60px rgba(0,0,0,0.08), 0 1px 0 var(--border);
    background: var(--bg2);
  }
  .fp-mockup-bar {
    display: flex; align-items: center; gap: 12px;
    padding: 12px 16px;
    background: var(--bg); border-bottom: 1px solid var(--border);
  }
  .fp-mockup-dots {
    display: flex; gap: 6px;
  }
  .fp-mockup-dots span {
    width: 10px; height: 10px; border-radius: 50%;
    background: var(--border);
  }
  .fp-mockup-dots span:first-child { background: #ff5f57; }
  .fp-mockup-dots span:nth-child(2) { background: #febc2e; }
  .fp-mockup-dots span:nth-child(3) { background: #28c840; }
  .fp-mockup-url {
    flex: 1; text-align: center;
    font-size: 12px; font-weight: 600; color: var(--text3);
    background: var(--bg2); border-radius: 6px;
    padding: 5px 12px;
  }
  .fp-mockup-body {
    display: flex; min-height: 240px;
  }
  .fp-mockup-sidebar {
    width: 160px; flex-shrink: 0;
    padding: 16px 12px;
    border-right: 1px solid var(--border);
    display: flex; flex-direction: column; gap: 8px;
  }
  .fp-mockup-nav-item {
    height: 8px; border-radius: 4px;
    background: rgba(25,118,210,0.15);
  }
  .fp-mockup-nav-item:first-child {
    background: linear-gradient(90deg, #1976D2, #42A5F5);
  }
  .fp-mockup-content {
    flex: 1; padding: 16px;
    display: flex; flex-direction: column; gap: 12px;
  }
  .fp-mockup-topbar {
    height: 10px; width: 40%; border-radius: 5px;
    background: var(--border);
  }
  .fp-mockup-cards-row {
    display: flex; gap: 10px;
  }
  .fp-mockup-card-placeholder {
    flex: 1; padding: 12px;
    border-radius: 10px; border: 1px solid var(--border);
    display: flex; flex-direction: column; gap: 6px;
  }
  .fp-mockup-card-header {
    height: 6px; width: 50%; border-radius: 3px;
    background: rgba(25,118,210,0.2);
  }
  .fp-mockup-card-line {
    height: 5px; border-radius: 3px;
    background: var(--border);
  }
  .fp-mockup-table {
    display: flex; flex-direction: column; gap: 6px;
  }
  .fp-mockup-table-row {
    height: 8px; border-radius: 4px;
    background: var(--border);
  }
  .fp-mockup-label {
    display: flex; align-items: center; justify-content: center; gap: 6px;
    padding: 10px; font-size: 11px; font-weight: 700; color: var(--text3);
    border-top: 1px solid var(--border);
    letter-spacing: 0.02em;
  }

  /* ═══ RELATED ═══ */
  .fp-related {
    padding: clamp(56px,8vh,96px) clamp(16px,4vw,24px);
    background: var(--bg2);
    border-top: 1px solid var(--border);
    border-bottom: 1px solid var(--border);
  }
  .fp-related-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 10px;
  }
  .fp-related-card {
    display: flex; align-items: center; gap: 14px;
    padding: 16px 18px; border-radius: 14px;
    background: var(--bg); border: 1px solid var(--border);
    text-decoration: none; transition: all 0.25s;
    position: relative; overflow: hidden;
  }
  .fp-related-card::before {
    content: ''; position: absolute; inset: 0;
    background: linear-gradient(135deg, rgba(25,118,210,0.04) 0%, transparent 60%);
    opacity: 0; transition: opacity 0.25s;
  }
  .fp-related-card:hover::before { opacity: 1; }
  .fp-related-card:hover {
    border-color: rgba(25,118,210,0.25);
    transform: translateY(-1px);
    box-shadow: 0 4px 20px rgba(25,118,210,0.08);
  }
  .fp-related-icon {
    width: 40px; height: 40px; border-radius: 11px;
    background: rgba(25,118,210,0.08); color: #1976D2;
    display: flex; align-items: center; justify-content: center;
    flex-shrink: 0; position: relative; z-index: 1;
    transition: all 0.25s;
  }
  .fp-related-card:hover .fp-related-icon {
    background: linear-gradient(135deg, #1976D2, #42A5F5);
    color: #fff; box-shadow: 0 4px 14px rgba(25,118,210,0.25);
  }
  .fp-related-info { flex: 1; min-width: 0; position: relative; z-index: 1; }
  .fp-related-name {
    display: block; font-size: 14px; font-weight: 800;
    color: var(--text); margin-bottom: 2px;
  }
  .fp-related-desc {
    display: block; font-size: 12.5px; color: var(--text3); line-height: 1.4;
  }
  .fp-related-arrow {
    color: var(--text3); flex-shrink: 0;
    opacity: 0; transition: all 0.25s; transform: translateX(-4px);
    position: relative; z-index: 1;
  }
  .fp-related-card:hover .fp-related-arrow {
    opacity: 1; color: #1976D2; transform: translateX(0);
  }

  /* ═══ BOTTOM CTA ═══ */
  .fp-bottom-cta {
    position: relative;
    padding: clamp(64px,10vh,100px) clamp(16px,4vw,24px);
    text-align: center; overflow: hidden;
  }
  .fp-bottom-bg {
    position: absolute; inset: 0; pointer-events: none;
    background: linear-gradient(180deg, var(--bg) 0%, rgba(25,118,210,0.04) 50%, var(--bg) 100%);
    border-top: 1px solid var(--border);
  }
  .fp-bottom-orb-1 {
    position: absolute; top: -40px; right: 15%;
    width: 250px; height: 250px; border-radius: 50%;
    background: radial-gradient(circle, rgba(25,118,210,0.08) 0%, transparent 70%);
  }
  .fp-bottom-orb-2 {
    position: absolute; bottom: -40px; left: 10%;
    width: 200px; height: 200px; border-radius: 50%;
    background: radial-gradient(circle, rgba(33,150,243,0.06) 0%, transparent 70%);
  }
  .fp-bottom-inner { position: relative; z-index: 1; max-width: 700px; margin: 0 auto; }
  .fp-bottom-award { color: #1976D2; margin-bottom: 16px; }
  .fp-bottom-h {
    font-size: clamp(24px,3.5vw,34px); font-weight: 900;
    color: var(--text); margin: 0 0 12px;
    letter-spacing: -0.03em; line-height: 1.15;
  }
  .fp-bottom-sub {
    font-size: 15px; color: var(--text2);
    line-height: 1.65; margin: 0 0 32px;
  }

  /* ═══ RESPONSIVE ═══ */
  @media (max-width: 768px) {
    .fp-cap-grid { grid-template-columns: 1fr; }
    .fp-mockup-sidebar { display: none; }
    .fp-mockup-cards-row { flex-direction: column; }
  }
  @media (max-width: 480px) {
    .fp-cta-row { flex-direction: column; width: 100%; }
    .fp-cta-primary, .fp-cta-secondary, .fp-cta-ghost {
      width: 100%; justify-content: center;
    }
    .fp-trust-row { flex-direction: column; gap: 8px; }
  }
`;
