import { useState } from 'react';
import Modal from '../common/Modal';
import { ws } from '../../services/api';
import { useStore } from '../../store';
import toast from 'react-hot-toast';
import { Briefcase, ChevronRight, X, Search } from 'lucide-react';

const TEMPLATES = [
  { id: 'blank', name: 'Blank Workspace', desc: 'Start from scratch', icon: '📋', category: 'General' },
  { id: 'software-dev', name: 'Software Development', desc: 'Agile sprints, code reviews, CI/CD', icon: '💻', category: 'Engineering' },
  { id: 'web-agency', name: 'Web Design Agency', desc: 'Client projects, design reviews, deliverables', icon: '🎨', category: 'Design' },
  { id: 'mobile-app', name: 'Mobile App Development', desc: 'iOS/Android builds, testing, releases', icon: '📱', category: 'Engineering' },
  { id: 'devops', name: 'DevOps & Infrastructure', desc: 'Deployments, monitoring, incident response', icon: '⚙️', category: 'Engineering' },
  { id: 'data-science', name: 'Data Science Team', desc: 'Experiments, models, data pipelines', icon: '📊', category: 'Engineering' },
  { id: 'startup', name: 'Startup', desc: 'MVP tracking, fundraising, rapid iteration', icon: '🚀', category: 'Business' },
  { id: 'marketing', name: 'Marketing Team', desc: 'Campaigns, content calendar, analytics', icon: '📢', category: 'Marketing' },
  { id: 'content', name: 'Content Creation', desc: 'Blog posts, videos, social media pipeline', icon: '✍️', category: 'Marketing' },
  { id: 'social-media', name: 'Social Media Management', desc: 'Scheduling, engagement, reporting', icon: '📲', category: 'Marketing' },
  { id: 'seo', name: 'SEO & Growth', desc: 'Keyword tracking, backlinks, page optimization', icon: '🔍', category: 'Marketing' },
  { id: 'sales', name: 'Sales Team', desc: 'Pipeline, leads, CRM, quota tracking', icon: '💰', category: 'Sales' },
  { id: 'customer-success', name: 'Customer Success', desc: 'Onboarding, churn prevention, NPS', icon: '🤝', category: 'Support' },
  { id: 'support-desk', name: 'Help Desk & Support', desc: 'Ticket management, SLAs, knowledge base', icon: '🎧', category: 'Support' },
  { id: 'product', name: 'Product Management', desc: 'Roadmap, user stories, feature prioritization', icon: '🗺️', category: 'Product' },
  { id: 'ux-research', name: 'UX Research', desc: 'User interviews, surveys, usability tests', icon: '🔬', category: 'Design' },
  { id: 'graphic-design', name: 'Graphic Design Studio', desc: 'Asset management, brand guidelines, reviews', icon: '🖌️', category: 'Design' },
  { id: 'hr', name: 'Human Resources', desc: 'Hiring, onboarding, performance reviews', icon: '👥', category: 'HR' },
  { id: 'recruiting', name: 'Recruiting & Talent', desc: 'Job postings, interview pipeline, offers', icon: '🎯', category: 'HR' },
  { id: 'onboarding', name: 'Employee Onboarding', desc: 'New hire checklists, training, mentorship', icon: '📝', category: 'HR' },
  { id: 'finance', name: 'Finance & Accounting', desc: 'Budgets, invoices, expense tracking', icon: '💵', category: 'Finance' },
  { id: 'legal', name: 'Legal Team', desc: 'Contract review, compliance, case management', icon: '⚖️', category: 'Operations' },
  { id: 'project-mgmt', name: 'Project Management Office', desc: 'Portfolio tracking, resource allocation', icon: '📐', category: 'Operations' },
  { id: 'consulting', name: 'Consulting Firm', desc: 'Client engagements, deliverables, billing', icon: '🏛️', category: 'Business' },
  { id: 'real-estate', name: 'Real Estate', desc: 'Property listings, client management, closings', icon: '🏠', category: 'Business' },
  { id: 'ecommerce', name: 'E-Commerce', desc: 'Products, orders, inventory, shipping', icon: '🛒', category: 'Business' },
  { id: 'healthcare', name: 'Healthcare Team', desc: 'Patient care, compliance, scheduling', icon: '🏥', category: 'Industry' },
  { id: 'education', name: 'Education & Training', desc: 'Courses, assignments, student progress', icon: '🎓', category: 'Industry' },
  { id: 'nonprofit', name: 'Non-Profit Organization', desc: 'Grants, volunteers, impact tracking', icon: '💜', category: 'Industry' },
  { id: 'construction', name: 'Construction & Engineering', desc: 'Blueprints, permits, site management', icon: '🏗️', category: 'Industry' },
  { id: 'event-planning', name: 'Event Planning', desc: 'Venues, vendors, timelines, budgets', icon: '🎪', category: 'Operations' },
  { id: 'remote-team', name: 'Remote Team Hub', desc: 'Async communication, standups, timezone sync', icon: '🌍', category: 'General' },
  { id: 'freelance', name: 'Freelancer', desc: 'Client projects, invoicing, time tracking', icon: '✨', category: 'General' },
  { id: 'research', name: 'Research Lab', desc: 'Papers, experiments, literature review', icon: '🧪', category: 'Industry' },
  { id: 'media', name: 'Media & Publishing', desc: 'Editorial calendar, reviews, distribution', icon: '📰', category: 'Marketing' },
  { id: 'game-dev', name: 'Game Development', desc: 'Assets, builds, playtesting, releases', icon: '🎮', category: 'Engineering' },
  { id: 'it-ops', name: 'IT Operations', desc: 'Asset inventory, helpdesk, security audits', icon: '🖥️', category: 'Engineering' },
  { id: 'crm', name: 'CRM & Client Management', desc: 'Contacts, deals, follow-ups, reports', icon: '📇', category: 'Sales' },
  { id: 'personal', name: 'Personal Productivity', desc: 'Goals, habits, notes, daily planner', icon: '🧑‍💻', category: 'General' },
];

const CATEGORIES = [...new Set(TEMPLATES.map(t => t.category))];

export default function CreateWorkspaceModal({ isOpen, onClose, onCreated }) {
  const { addWorkspace } = useStore();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: '', description: '' });
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [step, setStep] = useState('template');
  const [templateSearch, setTemplateSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');

  const filtered = TEMPLATES.filter(t => {
    const matchCat = activeCategory === 'All' || t.category === activeCategory;
    const matchSearch = !templateSearch.trim() || t.name.toLowerCase().includes(templateSearch.toLowerCase()) || t.desc.toLowerCase().includes(templateSearch.toLowerCase());
    return matchCat && matchSearch;
  });

  const selectTemplate = (tpl) => {
    setSelectedTemplate(tpl);
    if (tpl.id !== 'blank') {
      setForm({ name: tpl.name, description: tpl.desc });
    } else {
      setForm({ name: '', description: '' });
    }
    setStep('details');
  };

  const handleBack = () => {
    setStep('template');
    setSelectedTemplate(null);
  };

  const handleClose = () => {
    setStep('template');
    setSelectedTemplate(null);
    setForm({ name: '', description: '' });
    setTemplateSearch('');
    setActiveCategory('All');
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error('Workspace name is required');

    setLoading(true);
    try {
      const res = await ws.create({
        ...form,
        slug: form.name.toLowerCase().replace(/\s+/g, '-'),
        template: selectedTemplate?.id || 'blank',
      });
      toast.success('Workspace created!');
      addWorkspace(res.data);
      onCreated?.(res.data);
      handleClose();
    } catch (err) {
      const msg = err.response?.data?.detail || err.response?.data?.name?.[0] || 'Failed to create workspace.';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const inputCls = "w-full border rounded-xl px-4 py-3 outline-none focus:border-blue-500 transition-all font-medium text-sm";

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={step === 'template' ? 'Choose a Template' : 'Create Workspace'}>
      {step === 'template' ? (
        <div style={{ maxHeight: '65vh', display: 'flex', flexDirection: 'column' }}>
          <div style={{ marginBottom: 12 }}>
            <div style={{ position: 'relative' }}>
              <Search size={14} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
              <input value={templateSearch} onChange={e => setTemplateSearch(e.target.value)}
                placeholder="Search templates..."
                style={{ width: '100%', padding: '9px 12px 9px 34px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg3)', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            </div>
          </div>
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 12 }}>
            {['All', ...CATEGORIES].map(cat => (
              <button key={cat} onClick={() => setActiveCategory(cat)}
                style={{ padding: '4px 10px', borderRadius: 20, border: 'none', fontSize: 10, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', textTransform: 'uppercase', letterSpacing: '0.04em',
                  background: activeCategory === cat ? 'var(--brand)' : 'var(--bg3)', color: activeCategory === cat ? '#fff' : 'var(--text3)' }}>
                {cat}
              </button>
            ))}
          </div>
          <div style={{ flex: 1, overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
            {filtered.map(tpl => (
              <button key={tpl.id} onClick={() => selectTemplate(tpl)}
                style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '12px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg2)', cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit', transition: '0.15s' }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = '#1976D2'; e.currentTarget.style.background = 'rgba(25,118,210,0.04)'; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.background = 'var(--bg2)'; }}>
                <span style={{ fontSize: 22, lineHeight: 1, flexShrink: 0 }}>{tpl.icon}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', margin: 0, lineHeight: 1.3 }}>{tpl.name}</p>
                  <p style={{ fontSize: 10, color: 'var(--text3)', margin: '2px 0 0', lineHeight: 1.3 }}>{tpl.desc}</p>
                </div>
                <ChevronRight size={12} style={{ color: 'var(--text3)', flexShrink: 0, marginTop: 2 }} />
              </button>
            ))}
            {filtered.length === 0 && (
              <div style={{ gridColumn: 'span 2', textAlign: 'center', padding: 24, color: 'var(--text3)' }}>
                <p style={{ fontSize: 12 }}>No templates found</p>
              </div>
            )}
          </div>
          <p style={{ fontSize: 10, color: 'var(--text3)', textAlign: 'center', marginTop: 8 }}>
            {TEMPLATES.length} templates available
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {selectedTemplate && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', background: 'rgba(25,118,210,0.06)', border: '1px solid rgba(25,118,210,0.15)', borderRadius: 10 }}>
              <span style={{ fontSize: 24 }}>{selectedTemplate.icon}</span>
              <div style={{ flex: 1 }}>
                <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', margin: 0 }}>{selectedTemplate.name}</p>
                <p style={{ fontSize: 10, color: 'var(--text3)', margin: '1px 0 0' }}>{selectedTemplate.desc}</p>
              </div>
              <button type="button" onClick={handleBack} style={{ background: 'none', border: 'none', color: 'var(--brand)', cursor: 'pointer', fontSize: 11, fontWeight: 600, fontFamily: 'inherit' }}>Change</button>
            </div>
          )}

          <div>
            <label style={{ display: 'block', fontSize: 10, fontWeight: 800, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>
              Workspace Name <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <input type="text" required autoFocus value={form.name}
              onChange={e => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Acme Corp"
              style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 14px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 10, fontWeight: 800, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>
              Description
            </label>
            <textarea rows={3} value={form.description}
              onChange={e => setForm({ ...form, description: e.target.value })}
              placeholder="What is this workspace for?"
              style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 14px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', resize: 'none' }} />
          </div>

          <div style={{ padding: '10px 14px', borderRadius: 10, background: 'rgba(245,158,11,0.05)', border: '1px solid rgba(245,158,11,0.15)' }}>
            <p style={{ fontSize: 10, fontWeight: 700, color: '#f59e0b', textTransform: 'uppercase', margin: '0 0 3px' }}>Note</p>
            <p style={{ fontSize: 11, color: 'var(--text3)', margin: 0, lineHeight: 1.4 }}>
              You will be assigned as <strong style={{ color: 'var(--text2)' }}>Owner</strong> and can invite members after creation.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" onClick={handleBack}
              style={{ flex: 1, padding: '10px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg3)', color: 'var(--text2)', fontWeight: 600, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit' }}>
              Back
            </button>
            <button type="submit" disabled={loading}
              style={{ flex: 2, padding: '10px', borderRadius: 10, border: 'none', background: '#1976D2', color: '#fff', fontWeight: 700, fontSize: 13, cursor: loading ? 'wait' : 'pointer', fontFamily: 'inherit', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, opacity: loading ? 0.7 : 1 }}>
              {loading ? (
                <><span style={{ width: 14, height: 14, border: '2px solid rgba(255,255,255,0.3)', borderTop: '2px solid #fff', borderRadius: '50%', animation: 'spin 0.8s linear infinite', display: 'inline-block' }} /> Creating...</>
              ) : (
                'Create Workspace'
              )}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
