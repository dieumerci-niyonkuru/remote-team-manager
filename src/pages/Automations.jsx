import { useState, useEffect } from 'react';
import * as tokens from '../styles/tokens';
import { useStore } from '../store';
import { automation, unwrapData } from '../services/api';
import toast from 'react-hot-toast';
import { getT } from '../i18n';
import {
  Zap, Plus, Play, Pause, Trash2, ArrowRight, Clock, CheckSquare, Bell,
  Users, Mail, MessageSquare, GitBranch, AlertTriangle, Calendar, Shield,
  RefreshCw, TrendingUp, Settings, Target, Star
} from 'lucide-react';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';

const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: tokens.radius.lg, padding: 'clamp(16px,2vw,20px)' };
const miniCard = { padding: '10px 14px', background: 'var(--bg3)', borderRadius: tokens.radius.md, border: '1px solid var(--border)' };
const pillStyle = (color, bg) => ({ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 8px', borderRadius: 20, fontSize: 10, fontWeight: 600, color, background: bg });
const inputStyle = { width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '9px 12px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' };
const labelStyle = { fontSize: 12, fontWeight: 700, color: 'var(--text2)', marginBottom: 6, display: 'block' };

function HoverCard({ children, style = {} }) {
  return (
    <div style={{ ...cardBase, ...style, transition: 'border-color 0.2s, box-shadow 0.2s, transform 0.2s' }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--brand)'; e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 8px 24px -8px rgba(0,0,0,0.25)'; }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}>
      {children}
    </div>
  );
}

const TRIGGERS = [
  { value: 'task_created', label: 'Task Created', icon: <CheckSquare size={14} />, color: 'var(--brand)' },
  { value: 'task_completed', label: 'Task Completed', icon: <CheckSquare size={14} />, color: '#10b981' },
  { value: 'status_changed', label: 'Status Changed', icon: <RefreshCw size={14} />, color: '#f59e0b' },
  { value: 'deadline_approaching', label: 'Deadline Approaching', icon: <Clock size={14} />, color: '#ef4444' },
  { value: 'member_joined', label: 'Member Joined', icon: <Users size={14} />, color: '#8b5cf6' },
  { value: 'comment_added', label: 'Comment Added', icon: <MessageSquare size={14} />, color: '#2196F3' },
  { value: 'file_uploaded', label: 'File Uploaded', icon: <GitBranch size={14} />, color: '#f59e0b' },
  { value: 'project_created', label: 'Project Created', icon: <Target size={14} />, color: 'var(--brand)' },
];

const ACTIONS = [
  { value: 'send_notification', label: 'Send Notification', icon: <Bell size={14} />, color: '#f59e0b' },
  { value: 'send_email', label: 'Send Email', icon: <Mail size={14} />, color: '#ef4444' },
  { value: 'assign_member', label: 'Assign Member', icon: <Users size={14} />, color: '#8b5cf6' },
  { value: 'change_status', label: 'Change Status', icon: <RefreshCw size={14} />, color: '#10b981' },
  { value: 'send_message', label: 'Send Chat Message', icon: <MessageSquare size={14} />, color: '#2196F3' },
  { value: 'create_task', label: 'Create Follow-up Task', icon: <Plus size={14} />, color: 'var(--brand)' },
];

const TEMPLATES = [
  { name: 'Welcome New Members', desc: 'Send a welcome message when someone joins the workspace', trigger: 'member_joined', action: 'send_message', icon: <Users size={18} />, color: '#8b5cf6' },
  { name: 'Deadline Reminder', desc: 'Notify assignees 24h before a task deadline', trigger: 'deadline_approaching', action: 'send_notification', icon: <Clock size={18} />, color: '#ef4444' },
  { name: 'Task Completion Alert', desc: 'Notify the project manager when a task is completed', trigger: 'task_completed', action: 'send_notification', icon: <CheckSquare size={18} />, color: '#10b981' },
  { name: 'Auto-Assign Reviewer', desc: 'Automatically assign a reviewer when task status changes to review', trigger: 'status_changed', action: 'assign_member', icon: <Shield size={18} />, color: '#f59e0b' },
  { name: 'New Task Follow-up', desc: 'Create a code review task when a development task is created', trigger: 'task_created', action: 'create_task', icon: <Zap size={18} />, color: 'var(--brand)' },
  { name: 'Comment Notification', desc: 'Email team leads when a comment is added to high-priority tasks', trigger: 'comment_added', action: 'send_email', icon: <MessageSquare size={18} />, color: '#2196F3' },
];

export default function Automations() {
  const { activeWorkspace, lang = 'en' } = useStore();
  const t = getT(lang || 'en');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('active');
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', trigger_type: 'task_created', action_type: 'send_notification', is_active: true, description: '' });
  const [submitting, setSubmitting] = useState(false);
  const [demoMode, setDemoMode] = useState(false);

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    try {
      const r = await automation.list();
      const list = Array.isArray(unwrapData(r)) ? unwrapData(r) : [];
      // Backend stores only trigger/action/is_active; name & description live in action_data.
      setItems(list.map(a => ({
        ...a,
        trigger_type: a.trigger,
        action_type: a.action,
        name: a.action_data?.name,
        description: a.action_data?.description,
      })));
    }
    catch {
      setDemoMode(true);
      setItems([
        { id: 'demo-1', name: 'Welcome New Members', trigger_type: 'member_joined', action_type: 'send_message', enabled: true, is_active: true, description: 'Send a welcome message when someone joins', run_count: 12 },
        { id: 'demo-2', name: 'Deadline Reminder', trigger_type: 'deadline_approaching', action_type: 'send_notification', enabled: true, is_active: true, description: 'Notify 24h before deadline', run_count: 45 },
        { id: 'demo-3', name: 'Task Completion Alert', trigger_type: 'task_completed', action_type: 'send_notification', enabled: false, is_active: false, description: 'Notify PM when task is done', run_count: 8 },
      ]);
    }
    finally { setLoading(false); }
  };

  const toggle = async (id, enabled) => {
    if (demoMode) { setItems(prev => prev.map(a => a.id === id ? { ...a, enabled: !enabled, is_active: !enabled } : a)); toast.success(enabled ? 'Automation paused' : 'Automation enabled'); return; }
    try { await automation.update(id, { is_active: !enabled }); load(); toast.success(enabled ? 'Automation paused' : 'Automation enabled'); }
    catch { toast.error('Failed to update'); }
  };

  const remove = async (id) => {
    if (demoMode) { setItems(prev => prev.filter(a => a.id !== id)); toast.success('Automation deleted'); return; }
    try { await automation.delete(id); load(); toast.success('Automation deleted'); }
    catch { toast.error('Failed to delete'); }
  };

  const openCreate = () => {
    setForm({ name: '', trigger_type: 'task_created', action_type: 'send_notification', is_active: true, description: '' });
    setShowCreate(true);
  };

  const useTemplate = (tmpl) => {
    setForm({ name: tmpl.name, trigger_type: tmpl.trigger, action_type: tmpl.action, is_active: true, description: tmpl.desc });
    setShowCreate(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSubmitting(true);
    if (demoMode) {
      setItems(prev => [...prev, { id: 'demo-' + Date.now(), name: form.name, trigger_type: form.trigger_type, action_type: form.action_type, enabled: form.is_active, is_active: form.is_active, description: form.description, run_count: 0 }]);
      toast.success('Automation created!');
      setShowCreate(false);
      setSubmitting(false);
      return;
    }
    try {
      await automation.create({
        workspace: activeWorkspace.id,
        trigger: form.trigger_type,
        action: form.action_type,
        is_active: form.is_active,
        action_data: { name: form.name, description: form.description },
      });
      toast.success('Automation created!');
      setShowCreate(false);
      load();
    } catch (err) { toast.error(err.response?.data?.detail || 'Failed to create automation'); }
    finally { setSubmitting(false); }
  };

  const getTriggerConfig = (type) => TRIGGERS.find(t => t.value === type) || TRIGGERS[0];
  const getActionConfig = (type) => ACTIONS.find(a => a.value === type) || ACTIONS[0];
  const activeAutomations = items.filter(a => a.enabled || a.is_active);
  const pausedAutomations = items.filter(a => !a.enabled && !a.is_active);

  const TABS = [
    { id: 'active', label: `Active (${activeAutomations.length})`, icon: Play },
    { id: 'paused', label: `Paused (${pausedAutomations.length})`, icon: Pause },
    { id: 'templates', label: 'Templates', icon: Star },
  ];

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)' }}>{t('automations.title', 'Automations')}</h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {items.length} automation{items.length !== 1 ? 's' : ''} &middot; Automate workflows and save time
          </p>
        </div>
        <Button variant="primary" leftIcon={<Plus size={14} />} onClick={openCreate}>New Automation</Button>
      </div>

      {/* Stats */}
      <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 4 }}>
        {[
          { label: 'Total', value: items.length, icon: <Zap size={12} />, color: 'var(--brand)' },
          { label: 'Active', value: activeAutomations.length, icon: <Play size={12} />, color: '#10b981' },
          { label: 'Paused', value: pausedAutomations.length, icon: <Pause size={12} />, color: '#f59e0b' },
          { label: 'Templates', value: TEMPLATES.length, icon: <Star size={12} />, color: '#8b5cf6' },
        ].map((s, i) => (
          <div key={i} style={{ ...miniCard, display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap', flex: '0 0 auto' }}>
            <span style={{ color: s.color }}>{s.icon}</span>
            <span style={{ fontSize: 11, color: 'var(--text3)' }}>{s.label}</span>
            <span style={{ fontSize: 14, fontWeight: 800, color: s.color }}>{s.value}</span>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4 }}>
        {TABS.map(tab => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              style={{
                display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 8,
                border: active ? '1px solid var(--brand)' : '1px solid var(--border)',
                background: active ? 'rgba(25,118,210,0.08)' : 'var(--bg2)',
                color: active ? 'var(--brand)' : 'var(--text3)',
                fontSize: 12, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap', transition: '0.2s',
              }}>
              <Icon size={14} /> {tab.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20"><LoadingSpinner size={28} /></div>
      ) : (
        <>
          {/* Active/Paused Automations */}
          {(activeTab === 'active' || activeTab === 'paused') && (() => {
            const list = activeTab === 'active' ? activeAutomations : pausedAutomations;
            return list.length === 0 ? (
              <EmptyState icon={<Zap size={24} />}
                title={activeTab === 'active' ? 'No active automations' : 'No paused automations'}
                description={activeTab === 'active' ? 'Create automations to save time.' : 'All automations are active.'}
                actionLabel="New Automation" onAction={openCreate} />
            ) : (
              <div className="space-y-3">
                {list.map((auto, i) => {
                  const trig = getTriggerConfig(auto.trigger_type);
                  const act = getActionConfig(auto.action_type);
                  const isActive = auto.enabled || auto.is_active;
                  return (
                    <HoverCard key={auto.id || i}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                        <div style={{ width: 42, height: 42, borderRadius: 10, background: isActive ? 'rgba(25,118,210,0.08)' : 'var(--bg3)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <Zap size={18} style={{ color: isActive ? 'var(--brand)' : 'var(--text3)' }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
                            <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: 0 }}>{auto.name || auto.title}</h3>
                            <Badge variant={isActive ? 'success' : 'ghost'}>{isActive ? 'Active' : 'Paused'}</Badge>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text3)', flexWrap: 'wrap' }}>
                            <span style={pillStyle(trig.color, `${trig.color}12`)}>{trig.icon} {trig.label}</span>
                            <ArrowRight size={12} style={{ color: 'var(--text3)' }} />
                            <span style={pillStyle(act.color, `${act.color}12`)}>{act.icon} {act.label}</span>
                          </div>
                          {(auto.description || auto.trigger) && (
                            <p style={{ fontSize: 11, color: 'var(--text3)', margin: '6px 0 0' }}>{auto.description || auto.trigger}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <button onClick={() => toggle(auto.id, isActive)}
                            style={{ width: 40, height: 22, borderRadius: 11, background: isActive ? 'var(--brand)' : 'var(--bg3)', border: 'none', cursor: 'pointer', position: 'relative', transition: '0.2s', padding: 0 }}>
                            <div style={{ width: 18, height: 18, borderRadius: '50%', background: '#fff', position: 'absolute', top: 2, left: isActive ? 20 : 2, transition: '0.2s', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' }} />
                          </button>
                          <button onClick={() => remove(auto.id)} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: 4 }} title="Delete">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    </HoverCard>
                  );
                })}
              </div>
            );
          })()}

          {/* Templates */}
          {activeTab === 'templates' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
              {TEMPLATES.map((tmpl, i) => {
                const trig = getTriggerConfig(tmpl.trigger);
                const act = getActionConfig(tmpl.action);
                return (
                  <HoverCard key={i} style={{ cursor: 'pointer' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                      <div style={{ width: 42, height: 42, borderRadius: 10, background: `${tmpl.color}12`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: tmpl.color, flexShrink: 0 }}>
                        {tmpl.icon}
                      </div>
                      <div style={{ flex: 1 }}>
                        <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 4px' }}>{tmpl.name}</h3>
                        <p style={{ fontSize: 12, color: 'var(--text3)', margin: '0 0 10px', lineHeight: 1.5 }}>{tmpl.desc}</p>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
                          <span style={pillStyle(trig.color, `${trig.color}12`)}>{trig.icon} {trig.label}</span>
                          <ArrowRight size={10} style={{ color: 'var(--text3)' }} />
                          <span style={pillStyle(act.color, `${act.color}12`)}>{act.icon} {act.label}</span>
                        </div>
                        <Button variant="primary" size="sm" leftIcon={<Plus size={12} />} onClick={() => useTemplate(tmpl)}>Use Template</Button>
                      </div>
                    </div>
                  </HoverCard>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Create Modal */}
      <Modal isOpen={showCreate} onClose={() => setShowCreate(false)} title="Create Automation"
        footer={<div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><Button variant="ghost" onClick={() => setShowCreate(false)}>Cancel</Button><Button variant="primary" onClick={handleSubmit} loading={submitting}>Create Automation</Button></div>}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label style={labelStyle}>Name *</label>
            <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Notify on new task" required autoFocus style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>Description</label>
            <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="What does this automation do?" rows={2} style={{ ...inputStyle, resize: 'vertical' }} />
          </div>
          <div>
            <label style={labelStyle}>When this happens (Trigger)</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 6 }}>
              {TRIGGERS.map(trig => (
                <button key={trig.value} type="button" onClick={() => setForm({ ...form, trigger_type: trig.value })}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderRadius: 8,
                    border: form.trigger_type === trig.value ? `1.5px solid ${trig.color}` : '1px solid var(--border)',
                    background: form.trigger_type === trig.value ? `${trig.color}08` : 'var(--bg3)',
                    color: form.trigger_type === trig.value ? trig.color : 'var(--text3)',
                    fontSize: 12, fontWeight: 600, cursor: 'pointer', textAlign: 'left', transition: '0.15s',
                  }}>
                  <span style={{ color: trig.color }}>{trig.icon}</span> {trig.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label style={labelStyle}>Do this (Action)</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 6 }}>
              {ACTIONS.map(act => (
                <button key={act.value} type="button" onClick={() => setForm({ ...form, action_type: act.value })}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderRadius: 8,
                    border: form.action_type === act.value ? `1.5px solid ${act.color}` : '1px solid var(--border)',
                    background: form.action_type === act.value ? `${act.color}08` : 'var(--bg3)',
                    color: form.action_type === act.value ? act.color : 'var(--text3)',
                    fontSize: 12, fontWeight: 600, cursor: 'pointer', textAlign: 'left', transition: '0.15s',
                  }}>
                  <span style={{ color: act.color }}>{act.icon}</span> {act.label}
                </button>
              ))}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text2)' }}>Enable immediately</label>
            <button type="button" onClick={() => setForm({ ...form, is_active: !form.is_active })}
              style={{ width: 40, height: 22, borderRadius: 11, background: form.is_active ? 'var(--brand)' : 'var(--bg3)', border: 'none', cursor: 'pointer', position: 'relative', transition: '0.2s', padding: 0 }}>
              <div style={{ width: 18, height: 18, borderRadius: '50%', background: '#fff', position: 'absolute', top: 2, left: form.is_active ? 20 : 2, transition: '0.2s', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' }} />
            </button>
          </div>
          {/* Preview */}
          <div style={{ ...miniCard, display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(25,118,210,0.04)' }}>
            <Zap size={14} style={{ color: 'var(--brand)', flexShrink: 0 }} />
            <span style={{ fontSize: 12, color: 'var(--text)' }}>
              When <strong>{getTriggerConfig(form.trigger_type).label}</strong> → <strong>{getActionConfig(form.action_type).label}</strong>
            </span>
          </div>
        </form>
      </Modal>
    </div>
  );
}
