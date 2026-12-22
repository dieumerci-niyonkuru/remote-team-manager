import {
  LayoutDashboard, FolderKanban, CheckSquare,
  MessageSquare, BookOpen, BarChart3, Calendar, Target, Zap,
  Briefcase, Users, Shield, Settings, Blocks, Sparkles,
  FolderOpen, Video, Phone,
} from 'lucide-react'

export const PRODUCT_MEGA = {
  columns: [
    {
      title: 'COLLABORATE',
      items: [
        { label: 'Dashboard', to: '/dashboard', desc: 'Overview of all your work', icon: <LayoutDashboard size={16} /> },
        { label: 'Projects', to: '/projects', desc: 'Manage boards & milestones', icon: <FolderKanban size={16} /> },
        { label: 'Tasks', to: '/tasks', desc: 'Track and assign work items', icon: <CheckSquare size={16} /> },
        { label: 'Chat', to: '/chat', desc: 'Real-time team messaging', icon: <MessageSquare size={16} /> },
        { label: 'Wiki', to: '/wiki', desc: 'Knowledge base and docs', icon: <BookOpen size={16} /> },
      ],
    },
    {
      title: 'COMMUNICATE',
      items: [
        { label: 'Video Meetings', to: '/call', desc: 'HD video with screen share', icon: <Video size={16} /> },
        { label: 'Voice Calls', to: '/call', desc: 'Quick audio huddles', icon: <Phone size={16} /> },
        { label: 'Threads', to: '/chat', desc: 'Focused conversations', icon: <MessageSquare size={16} /> },
        { label: 'File Sharing', to: '/files', desc: 'Store and share assets', icon: <FolderOpen size={16} /> },
      ],
    },
    {
      title: 'PRODUCTIVITY',
      items: [
        { label: 'Wiki & Docs', to: '/wiki', desc: 'Knowledge base with version control', icon: <BookOpen size={16} /> },
        { label: 'Whiteboard', to: '/whiteboard', desc: 'Collaborative drawing & diagrams', icon: <FolderOpen size={16} /> },
        { label: 'Form Builder', to: '/form-builder', desc: 'Custom forms & data collection', icon: <CheckSquare size={16} /> },
        { label: 'Time Tracker', to: '/time-tracker', desc: 'Track hours & billable time', icon: <Calendar size={16} /> },
      ],
    },
    {
      title: 'AUTOMATION',
      items: [
        { label: 'Workflow Builder', to: '/workflow-builder', desc: 'No-code process automation', icon: <Zap size={16} /> },
        { label: 'API Playground', to: '/api-playground', desc: 'Test & debug API endpoints', icon: <Blocks size={16} /> },
        { label: 'Data Export', to: '/data-export', desc: 'Export data in any format', icon: <BarChart3 size={16} /> },
        { label: 'Automations', to: '/automations', desc: 'Rules & triggers', icon: <Sparkles size={16} /> },
      ],
    },
  ],
  featured: { title: "What's New", desc: 'AI Assistant, OKR tracking, and 20+ language support', link: '/ai', linkLabel: 'Explore AI', image: '/dashboard-preview.png' },
  bottomLinks: [
    { label: 'Watch Demo', to: '/login' },
    { label: 'Start Free', to: '/register' },
  ],
}

export const SOLUTIONS_MEGA = {
  columns: [
    {
      title: 'BY TEAM',
      items: [
        { label: 'Engineering', to: '/projects', desc: 'Sprint boards & CI tracking', icon: <FolderKanban size={16} /> },
        { label: 'Product', to: '/okr', desc: 'OKRs and roadmap planning', icon: <Target size={16} /> },
        { label: 'Marketing', to: '/tasks', desc: 'Campaign task management', icon: <Sparkles size={16} /> },
        { label: 'HR & People', to: '/hr', desc: 'Onboarding & team health', icon: <Users size={16} /> },
        { label: 'Customer Service', to: '/chat', desc: 'Ticket routing & SLA', icon: <MessageSquare size={16} /> },
      ],
    },
    {
      title: 'BY USE CASE',
      items: [
        { label: 'Project Management', to: '/projects', desc: 'End-to-end delivery', icon: <FolderKanban size={16} /> },
        { label: 'Team Collaboration', to: '/chat', desc: 'Real-time co-working', icon: <Users size={16} /> },
        { label: 'Goal Tracking', to: '/okr', desc: 'OKRs and key results', icon: <Target size={16} /> },
        { label: 'Workflow Automation', to: '/automations', desc: 'Rules and triggers', icon: <Zap size={16} /> },
        { label: 'Resource Planning', to: '/schedule', desc: 'Schedules & capacity', icon: <Calendar size={16} /> },
      ],
    },
  ],
  featured: { title: 'Template Gallery', desc: 'Start faster with ready-made project templates', link: '/projects', linkLabel: 'Browse templates', image: '/dashboard-full.png' },
}

export const ENTERPRISE_MEGA = {
  columns: [
    {
      title: 'MANAGE',
      items: [
        { label: 'Workspaces', to: '/workspaces', desc: 'Isolated environments', icon: <Briefcase size={16} /> },
        { label: 'Team Members', to: '/team', desc: 'Roles & permissions', icon: <Users size={16} /> },
        { label: 'HR Module', to: '/hr', desc: 'Onboarding & reviews', icon: <Users size={16} /> },
        { label: 'Settings', to: '/settings', desc: 'Security & preferences', icon: <Settings size={16} /> },
      ],
    },
    {
      title: 'SECURITY & SCALE',
      items: [
        { label: 'Role-based Access', to: '/settings', desc: 'Fine-grained controls', icon: <Shield size={16} /> },
        { label: 'Audit Logs', to: '/activity', desc: 'Track all workspace events', icon: <BarChart3 size={16} /> },
        { label: 'Integrations', to: '/integrations', desc: 'Connect 50+ tools', icon: <Blocks size={16} /> },
        { label: 'AI Assistant', to: '/ai', desc: 'AI-powered insights', icon: <Sparkles size={16} /> },
      ],
    },
  ],
  featured: { title: 'Private by default', desc: 'Each workspace is private to its members, and four roles decide who can change what', link: '/security-info', linkLabel: 'Learn more', image: '/dashboard-preview.png' },
}

export const RESOURCES_MEGA = {
  columns: [
    {
      title: 'LEARN',
      items: [
        { label: 'About Us', to: '/about', desc: 'Our story and values', icon: <Users size={16} /> },
        { label: 'Analytics', to: '/analytics', desc: 'Reports & dashboards', icon: <BarChart3 size={16} /> },
        { label: 'Calendar', to: '/calendar', desc: 'Sprint & event planning', icon: <Calendar size={16} /> },
        { label: 'Activity Feed', to: '/activity', desc: 'Live workspace events', icon: <Zap size={16} /> },
      ],
    },
    {
      title: 'SUPPORT',
      items: [
        { label: 'Changelog', to: '/changelog', desc: 'Latest updates & releases', icon: <BookOpen size={16} /> },
        { label: 'Help Center', to: '/help', desc: 'Guides, policies & support', icon: <Shield size={16} /> },
        { label: 'Status Page', to: '/status', desc: 'System uptime & incidents', icon: <Shield size={16} /> },
        { label: 'Learning Paths', to: '/learning', desc: 'Courses & certifications', icon: <Target size={16} /> },
      ],
    },
  ],
  featured: { title: 'Community', desc: 'Join teams worldwide sharing best practices and workflows', link: '/community', linkLabel: 'Join community', image: '/dashboard-full.png' },
  bottomLinks: [
    { label: 'Documentation', to: '/docs' },
    { label: 'Pricing', to: '/pricing' },
    { label: 'Blog', to: '/blog' },
  ],
}
