import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search, X, Star, Briefcase, FolderKanban, CheckSquare,
  LayoutTemplate, Tag, UserCheck, ArrowRight,
  Bug, FileText, Kanban, Layers, BarChart3,
  Users, Calendar, MessageSquare, Zap, BookOpen,
  Rocket, Target, Heart, Shield,
} from 'lucide-react';
import { proj, task as taskApi } from '../services/api';
import { useStore } from '../store';
import toast from 'react-hot-toast';

const TEMPLATE_TYPES = [
  { key: 'all', label: 'All Templates' },
  { key: 'space', label: 'Space', checked: true },
  { key: 'folder', label: 'Folder', checked: true },
  { key: 'list', label: 'List', checked: true },
  { key: 'task', label: 'Task' },
  { key: 'doc', label: 'Doc' },
  { key: 'view', label: 'View' },
  { key: 'whiteboard', label: 'Whiteboard' },
];

const TEMPLATE_CATEGORIES = [
  { key: 'featured', label: 'Featured', count: 7, icon: Star },
  { key: 'workspace', label: 'Workspace Templates', count: 0, icon: Briefcase },
  { key: 'remoteteam', label: 'RemoTeam Templates', count: 24, icon: LayoutTemplate },
];

const TEMPLATES = [
  { id: 1, name: 'Agency Management', icon: Briefcase, color: '#1976D2', category: 'featured', types: ['space'], desc: 'Manage client projects, timelines, and deliverables.', featured: true },
  { id: 2, name: 'Bug Tracking', icon: Bug, color: '#ef4444', category: 'featured', types: ['list'], desc: 'Track bugs with priority, status, and assignees.', featured: true },
  { id: 3, name: 'Content Management', icon: FileText, color: '#f59e0b', category: 'featured', types: ['folder'], desc: 'Plan, create, and publish content at scale.', featured: true },
  { id: 4, name: 'Sprint Planning', icon: Rocket, color: '#1565C0', category: 'featured', types: ['space', 'list'], desc: 'Agile sprint board with backlog, velocity, and retros.', featured: true },
  { id: 5, name: 'Product Roadmap', icon: Target, color: '#2196F3', category: 'featured', types: ['space'], desc: 'Strategic product roadmap with milestones and releases.', featured: true },
  { id: 6, name: 'Team Wiki', icon: BookOpen, color: '#10b981', category: 'featured', types: ['doc'], desc: 'Centralized knowledge base for your team.', featured: true },
  { id: 7, name: 'OKR Tracker', icon: Target, color: '#8b5cf6', category: 'featured', types: ['list', 'view'], desc: 'Set and track objectives and key results.', featured: true },
  { id: 8, name: 'Project Kickoff', icon: Rocket, color: '#1976D2', category: 'remoteteam', types: ['space'], desc: 'Everything you need to start a new project.' },
  { id: 9, name: 'Marketing Campaign', icon: Zap, color: '#f59e0b', category: 'remoteteam', types: ['folder'], desc: 'Plan and execute marketing campaigns.' },
  { id: 10, name: 'Employee Onboarding', icon: UserCheck, color: '#10b981', category: 'remoteteam', types: ['space', 'list'], desc: 'Streamline new hire onboarding process.' },
  { id: 11, name: 'Sales Pipeline', icon: BarChart3, color: '#1976D2', category: 'remoteteam', types: ['list', 'view'], desc: 'Track leads, deals, and revenue pipeline.' },
  { id: 12, name: 'Event Planning', icon: Calendar, color: '#8b5cf6', category: 'remoteteam', types: ['space'], desc: 'Coordinate events with tasks and timelines.' },
  { id: 13, name: 'Design System', icon: Layers, color: '#2196F3', category: 'remoteteam', types: ['doc'], desc: 'Document components, colors, and design tokens.' },
  { id: 14, name: 'Customer Support', icon: MessageSquare, color: '#1565C0', category: 'remoteteam', types: ['list'], desc: 'Manage support tickets and SLAs.' },
  { id: 15, name: 'Team Standup', icon: Users, color: '#42A5F5', category: 'remoteteam', types: ['list'], desc: 'Daily async standup with blockers and goals.' },
  { id: 16, name: 'Recruitment Pipeline', icon: UserCheck, color: '#1976D2', category: 'remoteteam', types: ['space', 'list'], desc: 'Manage job postings, candidates, and interviews.' },
  { id: 17, name: 'Competitive Analysis', icon: Shield, color: '#f59e0b', category: 'remoteteam', types: ['doc'], desc: 'Compare competitors and track market position.' },
  { id: 18, name: 'Benefits Dashboard', icon: Heart, color: '#ef4444', category: 'remoteteam', types: ['view'], desc: 'Track employee benefits and enrollment.' },
  { id: 19, name: 'Release Notes', icon: FileText, color: '#10b981', category: 'remoteteam', types: ['doc'], desc: 'Changelog and release documentation.' },
  { id: 20, name: 'Kanban Board', icon: Kanban, color: '#1976D2', category: 'remoteteam', types: ['list', 'view'], desc: 'Simple task board with customizable columns.' },
  { id: 21, name: 'Meeting Notes', icon: FileText, color: '#2196F3', category: 'remoteteam', types: ['doc'], desc: 'Structured meeting notes with action items.' },
  { id: 22, name: 'Goal Setting', icon: Target, color: '#8b5cf6', category: 'remoteteam', types: ['list'], desc: 'Personal and team goals with milestones.' },
  { id: 23, name: 'Invoice Tracker', icon: FileText, color: '#1565C0', category: 'remoteteam', types: ['list'], desc: 'Track invoices, payments, and due dates.' },
  { id: 24, name: 'Product Launch', icon: Rocket, color: '#1976D2', category: 'remoteteam', types: ['space', 'folder'], desc: 'Go-to-market checklist and launch plan.' },
];

const TEMPLATE_TASKS = {
  1: ['Client onboarding', 'Create project brief', 'Assign team leads', 'Set milestones', 'Weekly status report'],
  2: ['Bug triage', 'Reproduce issue', 'Assign developer', 'Write fix', 'QA verification', 'Deploy hotfix'],
  3: ['Content ideation', 'Draft article', 'Design assets', 'Editorial review', 'Schedule publish', 'Track analytics'],
  4: ['Sprint planning', 'Backlog grooming', 'Daily standup notes', 'Sprint review prep', 'Retrospective action items'],
  5: ['Define product vision', 'Set quarterly goals', 'Create feature epics', 'Prioritize backlog', 'Release planning'],
  6: ['Create wiki structure', 'Write onboarding guide', 'Document API endpoints', 'Add FAQs', 'Review & publish'],
  7: ['Set company OKRs', 'Team OKR alignment', 'Define key results', 'Weekly check-ins', 'Quarterly review'],
  8: ['Define project scope', 'Stakeholder mapping', 'Risk assessment', 'Create timeline', 'Kickoff meeting'],
  9: ['Campaign brief', 'Audience research', 'Create content', 'Design creatives', 'Launch campaign', 'Measure results'],
  10: ['Prepare welcome kit', 'Setup accounts', 'Assign buddy', 'Schedule training', '30-day check-in', '90-day review'],
  11: ['Lead qualification', 'Discovery call', 'Send proposal', 'Negotiate terms', 'Close deal', 'Onboard client'],
  12: ['Set event goals', 'Book venue', 'Create agenda', 'Send invitations', 'Coordinate logistics', 'Post-event survey'],
  13: ['Audit existing styles', 'Define color palette', 'Typography system', 'Component library', 'Documentation'],
  14: ['Ticket intake', 'Categorize issue', 'Assign agent', 'Resolve ticket', 'Follow-up survey'],
  15: ['Yesterday updates', 'Today plans', 'Blockers & risks', 'Action items'],
  16: ['Post job listing', 'Screen resumes', 'Phone screen', 'Technical interview', 'Team interview', 'Offer decision'],
  17: ['Identify competitors', 'Feature comparison', 'Pricing analysis', 'SWOT analysis', 'Strategy recommendations'],
  18: ['Benefits enrollment', 'Health plan review', 'PTO tracking', 'Wellness program'],
  19: ['Collect changes', 'Write release notes', 'Internal review', 'Publish changelog'],
  20: ['Create columns', 'Add task cards', 'Set WIP limits', 'Review workflow'],
  21: ['Meeting agenda', 'Attendees', 'Discussion notes', 'Action items', 'Follow-ups'],
  22: ['Define goals', 'Set milestones', 'Weekly review', 'Adjust targets', 'Celebrate wins'],
  23: ['Create invoice', 'Send to client', 'Track payment', 'Follow up', 'Mark paid'],
  24: ['Pre-launch checklist', 'Beta testing', 'Marketing prep', 'Launch day plan', 'Post-launch monitoring'],
};

export default function Templates() {
  const navigate = useNavigate();
  const { activeWorkspace } = useStore();
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('featured');
  const [activeTypes, setActiveTypes] = useState(['space', 'folder', 'list']);
  const [applying, setApplying] = useState(null);

  const toggleType = key => {
    setActiveTypes(prev => prev.includes(key) ? prev.filter(t => t !== key) : [...prev, key]);
  };

  const filtered = TEMPLATES.filter(t => {
    if (search) {
      const q = search.toLowerCase();
      if (!t.name.toLowerCase().includes(q) && !t.desc.toLowerCase().includes(q)) return false;
    }
    if (activeCategory !== 'all' && activeCategory !== 'featured' && activeCategory !== 'remoteteam') return true;
    if (activeCategory === 'featured' && !t.featured) return false;
    if (activeCategory === 'remoteteam' && t.category !== 'remoteteam') return false;
    return true;
  });

  const handleUse = async tmpl => {
    if (!activeWorkspace) {
      toast.error('Select a workspace first');
      navigate('/workspaces');
      return;
    }
    if (applying) return;
    setApplying(tmpl.id);
    try {
      const res = await proj.create(activeWorkspace.id, {
        name: tmpl.name,
        description: tmpl.desc,
      });
      const project = res.data;
      const templateTasks = TEMPLATE_TASKS[tmpl.id] || ['Getting started'];
      await Promise.allSettled(
        templateTasks.map((title, i) =>
          taskApi.create(activeWorkspace.id, project.id, {
            title,
            status: i === 0 ? 'in_progress' : 'todo',
            priority: i < 2 ? 'high' : i < 4 ? 'medium' : 'low',
          })
        )
      );
      toast.success(`"${tmpl.name}" project created with ${templateTasks.length} tasks!`);
      navigate('/projects');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to create from template');
    } finally {
      setApplying(null);
    }
  };

  return (
    <div className="tmpl-root">
      <div className="tmpl-layout">
        {/* Sidebar */}
        <div className="tmpl-sidebar">
          <h2 className="tmpl-sidebar-title">
            <LayoutTemplate size={18} style={{ color: '#1976D2' }} />
            Template Center
          </h2>

          <div className="tmpl-cat-list">
            {TEMPLATE_CATEGORIES.map(cat => (
              <button key={cat.key}
                className={`tmpl-cat-item${activeCategory === cat.key ? ' active' : ''}`}
                onClick={() => setActiveCategory(cat.key)}
              >
                <cat.icon size={14} style={{ color: activeCategory === cat.key ? '#1976D2' : 'var(--text3)' }} />
                <span className="tmpl-cat-label">{cat.label}</span>
                <span className="tmpl-cat-count">{cat.count}</span>
              </button>
            ))}
          </div>

          <div className="tmpl-type-section">
            <div className="tmpl-type-heading">Template Types</div>
            {TEMPLATE_TYPES.slice(1).map(type => (
              <label key={type.key} className="tmpl-type-check">
                <input type="checkbox" checked={activeTypes.includes(type.key)}
                  onChange={() => toggleType(type.key)}
                  style={{ accentColor: '#1976D2' }}
                />
                <span>{type.label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Main */}
        <div className="tmpl-main">
          <div className="tmpl-search-row">
            <div className="tmpl-search-box">
              <Search size={16} style={{ color: 'var(--text3)', flexShrink: 0 }} />
              <input type="text" placeholder="Search templates..." value={search}
                onChange={e => setSearch(e.target.value)} className="tmpl-search-input" />
              {search && (
                <button onClick={() => setSearch('')} className="tmpl-search-clear"><X size={14} /></button>
              )}
            </div>
            <div className="tmpl-filter-chips">
              <button className="tmpl-filter-chip"><Briefcase size={13} /> Use Cases</button>
              <button className="tmpl-filter-chip"><Tag size={13} /> Tags</button>
              <button className="tmpl-filter-chip"><UserCheck size={13} /> Created by</button>
            </div>
          </div>

          <div className="tmpl-banner">
            <Zap size={16} style={{ color: '#1976D2', flexShrink: 0 }} />
            <span>Create your first template and eliminate repetitive work!</span>
            <button className="tmpl-banner-btn">Learn more</button>
          </div>

          <div className="tmpl-section-header">
            <h3 className="tmpl-section-title">
              {activeCategory === 'featured' ? 'Featured Templates' : activeCategory === 'remoteteam' ? 'RemoTeam Templates' : 'All Templates'}
            </h3>
            <span className="tmpl-section-count">{filtered.length} templates</span>
          </div>

          <div className="tmpl-grid">
            {filtered.map(tmpl => (
              <div key={tmpl.id} className="tmpl-card" onClick={() => handleUse(tmpl)}>
                {tmpl.featured && (
                  <div className="tmpl-card-star"><Star size={12} fill="#f59e0b" color="#f59e0b" /></div>
                )}
                <div className="tmpl-card-preview" style={{ background: `${tmpl.color}08`, borderColor: `${tmpl.color}20` }}>
                  <tmpl.icon size={32} style={{ color: tmpl.color, opacity: 0.5 }} />
                </div>
                <div className="tmpl-card-info">
                  <div className="tmpl-card-icon" style={{ background: `${tmpl.color}14`, color: tmpl.color }}>
                    <tmpl.icon size={14} />
                  </div>
                  <div>
                    <div className="tmpl-card-name">{tmpl.name}</div>
                    <div className="tmpl-card-desc">{tmpl.desc}</div>
                  </div>
                </div>
                <div className="tmpl-card-tags">
                  {tmpl.types.map(tp => (
                    <span key={tp} className="tmpl-card-tag">{tp}</span>
                  ))}
                </div>
                <button className="tmpl-card-use" disabled={applying === tmpl.id}
                  onClick={e => { e.stopPropagation(); handleUse(tmpl); }}>
                  {applying === tmpl.id ? (
                    <><span className="tmpl-spinner" /> Creating...</>
                  ) : (
                    <>Use Template <ArrowRight size={12} /></>
                  )}
                </button>
              </div>
            ))}
          </div>

          {filtered.length === 0 && (
            <div className="tmpl-empty">
              <LayoutTemplate size={32} style={{ color: 'var(--text3)', opacity: 0.4 }} />
              <p>No templates match your search.</p>
            </div>
          )}
        </div>
      </div>

      <style>{`
        .tmpl-root { background: var(--bg); min-height: 100vh; }
        .tmpl-layout { display: flex; min-height: 100vh; }

        .tmpl-sidebar {
          width: 240px; flex-shrink: 0; border-right: 1px solid var(--border);
          background: var(--bg2); padding: 20px 0; overflow-y: auto;
        }
        .tmpl-sidebar-title {
          display: flex; align-items: center; gap: 8px;
          font-size: 16px; font-weight: 800; color: var(--text);
          padding: 0 16px 16px; margin: 0; border-bottom: 1px solid var(--border);
        }
        .tmpl-cat-list { padding: 12px 8px; }
        .tmpl-cat-item {
          display: flex; align-items: center; gap: 8px; width: 100%;
          padding: 8px 12px; border-radius: 8px; border: none;
          background: transparent; cursor: pointer; font-family: inherit;
          font-size: 13px; font-weight: 500; color: var(--text2);
          transition: all 0.15s;
        }
        .tmpl-cat-item:hover { background: var(--bg3); }
        .tmpl-cat-item.active { background: rgba(25,118,210,0.08); color: #1976D2; font-weight: 700; }
        .tmpl-cat-label { flex: 1; text-align: left; }
        .tmpl-cat-count { font-size: 11px; color: var(--text3); font-weight: 600; }

        .tmpl-type-section { padding: 16px; border-top: 1px solid var(--border); margin-top: 8px; }
        .tmpl-type-heading {
          font-size: 10px; font-weight: 700; color: var(--text3);
          text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 10px;
        }
        .tmpl-type-check {
          display: flex; align-items: center; gap: 8px; padding: 4px 0;
          font-size: 13px; color: var(--text2); cursor: pointer;
        }
        .tmpl-type-check input { width: 15px; height: 15px; border-radius: 3px; cursor: pointer; }

        .tmpl-main { flex: 1; padding: clamp(16px,3vw,28px); overflow-y: auto; }

        .tmpl-search-row { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; flex-wrap: wrap; }
        .tmpl-search-box {
          display: flex; align-items: center; gap: 8px; flex: 1; min-width: 200px;
          padding: 10px 14px; border-radius: 10px; border: 1.5px solid var(--border);
          background: var(--bg2); transition: border-color 0.2s;
        }
        .tmpl-search-box:focus-within { border-color: #1976D2; }
        .tmpl-search-input {
          flex: 1; border: none; background: transparent; outline: none;
          font-size: 14px; color: var(--text); font-family: inherit;
        }
        .tmpl-search-clear {
          background: none; border: none; cursor: pointer; color: var(--text3);
          padding: 2px; display: flex;
        }
        .tmpl-filter-chips { display: flex; gap: 6px; }
        .tmpl-filter-chip {
          display: flex; align-items: center; gap: 5px; padding: 8px 14px;
          border-radius: 10px; border: 1.5px solid var(--border); background: var(--bg2);
          font-size: 12px; font-weight: 600; color: var(--text2); cursor: pointer;
          font-family: inherit; transition: all 0.2s;
        }
        .tmpl-filter-chip:hover { border-color: #1976D2; color: #1976D2; }

        .tmpl-banner {
          display: flex; align-items: center; gap: 10px;
          padding: 12px 16px; border-radius: 10px;
          border: 1px dashed rgba(25,118,210,0.3); background: rgba(25,118,210,0.04);
          margin-bottom: 20px; font-size: 13px; color: var(--text2);
        }
        .tmpl-banner-btn {
          margin-left: auto; padding: 5px 12px; border-radius: 6px;
          border: 1px solid var(--border); background: var(--bg);
          font-size: 12px; font-weight: 600; color: var(--text2);
          cursor: pointer; font-family: inherit; white-space: nowrap;
        }

        .tmpl-section-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; }
        .tmpl-section-title { font-size: 18px; font-weight: 800; color: var(--text); margin: 0; }
        .tmpl-section-count { font-size: 12px; color: var(--text3); font-weight: 600; }

        .tmpl-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
          gap: 14px;
        }
        .tmpl-card {
          background: var(--bg2); border: 1px solid var(--border); border-radius: 14px;
          overflow: hidden; cursor: pointer; transition: all 0.2s; position: relative;
        }
        .tmpl-card:hover { border-color: #1976D2; transform: translateY(-2px); box-shadow: 0 8px 24px rgba(0,0,0,0.06); }
        .tmpl-card-star { position: absolute; top: 10px; left: 10px; z-index: 1; }
        .tmpl-card-preview {
          height: 110px; display: flex; align-items: center; justify-content: center;
          border-bottom: 1px solid; border-color: inherit;
        }
        .tmpl-card-info { display: flex; gap: 10px; padding: 12px 14px 8px; }
        .tmpl-card-icon {
          width: 28px; height: 28px; border-radius: 7px; display: flex;
          align-items: center; justify-content: center; flex-shrink: 0;
        }
        .tmpl-card-name { font-size: 13px; font-weight: 700; color: var(--text); }
        .tmpl-card-desc { font-size: 11px; color: var(--text3); line-height: 1.4; margin-top: 2px; }
        .tmpl-card-tags { display: flex; gap: 4px; padding: 0 14px 8px; flex-wrap: wrap; }
        .tmpl-card-tag {
          font-size: 10px; font-weight: 600; padding: 2px 7px; border-radius: 4px;
          background: var(--bg3); color: var(--text3); text-transform: capitalize;
        }
        .tmpl-card-use {
          display: none; align-items: center; gap: 4px; width: calc(100% - 28px);
          margin: 0 14px 12px; padding: 7px; border-radius: 8px; border: none;
          background: linear-gradient(135deg, #1976D2, #2196F3); color: #fff;
          font-size: 12px; font-weight: 700; cursor: pointer; font-family: inherit;
          justify-content: center; transition: all 0.2s;
        }
        .tmpl-card:hover .tmpl-card-use { display: flex; }
        .tmpl-card-use:disabled { opacity: 0.7; cursor: wait; }
        .tmpl-spinner {
          width: 12px; height: 12px; border: 2px solid rgba(255,255,255,0.3);
          border-top: 2px solid #fff; border-radius: 50%;
          animation: tmpl-spin 0.7s linear infinite; display: inline-block;
        }
        @keyframes tmpl-spin { to { transform: rotate(360deg); } }

        .tmpl-empty {
          display: flex; flex-direction: column; align-items: center; gap: 8px;
          padding: 60px 20px; color: var(--text3); font-size: 14px;
        }

        @media (max-width: 768px) {
          .tmpl-layout { flex-direction: column; }
          .tmpl-sidebar { width: 100%; border-right: none; border-bottom: 1px solid var(--border); padding: 12px 0; }
          .tmpl-cat-list { display: flex; gap: 4px; overflow-x: auto; padding: 8px; }
          .tmpl-type-section { display: none; }
          .tmpl-filter-chips { display: none; }
          .tmpl-grid { grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); }
        }
      `}</style>
    </div>
  );
}
