import { useState, useMemo } from 'react';
import {
  Workflow, Plus, Search, Trash2, ChevronDown, ChevronRight, Play, Pause,
  Copy, ArrowRight, Zap, Clock, Mail, MessageSquare, CheckSquare, Bell,
  GitBranch, Database, Globe, FileText, Users, Star, AlertTriangle
} from 'lucide-react';

const LS_KEY = 'rtm-workflows';
const TRIGGERS = [
  { type: 'task_created', label: 'Task Created', icon: CheckSquare, color: '#3b82f6' },
  { type: 'task_completed', label: 'Task Completed', icon: CheckSquare, color: '#10b981' },
  { type: 'task_overdue', label: 'Task Overdue', icon: AlertTriangle, color: '#ef4444' },
  { type: 'member_joined', label: 'Member Joined', icon: Users, color: '#8b5cf6' },
  { type: 'pr_opened', label: 'PR Opened', icon: GitBranch, color: '#f59e0b' },
  { type: 'schedule', label: 'On Schedule', icon: Clock, color: '#2196F3' },
  { type: 'webhook', label: 'Webhook Received', icon: Globe, color: '#6b7280' },
  { type: 'form_submitted', label: 'Form Submitted', icon: FileText, color: '#ec4899' },
];
const ACTIONS = [
  { type: 'send_email', label: 'Send Email', icon: Mail, color: '#3b82f6' },
  { type: 'send_notification', label: 'Send Notification', icon: Bell, color: '#f59e0b' },
  { type: 'send_message', label: 'Send Chat Message', icon: MessageSquare, color: '#8b5cf6' },
  { type: 'create_task', label: 'Create Task', icon: CheckSquare, color: '#10b981' },
  { type: 'assign_member', label: 'Assign Member', icon: Users, color: '#2196F3' },
  { type: 'update_status', label: 'Update Status', icon: Database, color: '#6b7280' },
  { type: 'wait', label: 'Wait / Delay', icon: Clock, color: '#f97316' },
  { type: 'condition', label: 'If/Else Condition', icon: GitBranch, color: '#ec4899' },
  { type: 'webhook_call', label: 'Call Webhook', icon: Globe, color: '#14b8a6' },
  { type: 'log_entry', label: 'Log Entry', icon: FileText, color: '#a855f7' },
];
const CATEGORIES = ['Project Management', 'Communication', 'HR & People', 'DevOps', 'Sales', 'Support', 'Custom'];

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || 'null') || {
      workflows: [
        {
          id: 1, name: 'New Task Notification', category: 'Project Management', description: 'Notify the team when a new task is created in any project.', active: true, starred: true,
          trigger: { type: 'task_created', config: { project: 'All Projects' } },
          steps: [
            { id: 1, type: 'send_notification', config: { to: 'Team Channel', message: 'New task "{{task.name}}" created by {{task.creator}}' } },
            { id: 2, type: 'send_email', config: { to: '{{task.assignee.email}}', subject: 'New task assigned: {{task.name}}', body: 'You have been assigned a new task.' } },
          ],
          runCount: 142, lastRun: '2026-11-30', createdDate: '2026-10-15'
        },
        {
          id: 2, name: 'Overdue Task Escalation', category: 'Project Management', description: 'Escalate overdue tasks to the project manager and send reminders.', active: true, starred: true,
          trigger: { type: 'task_overdue', config: { threshold: '24 hours' } },
          steps: [
            { id: 1, type: 'send_notification', config: { to: '{{task.assignee}}', message: '⚠️ Task "{{task.name}}" is overdue!' } },
            { id: 2, type: 'wait', config: { duration: '2 hours' } },
            { id: 3, type: 'condition', config: { if: 'task.status != "completed"', then: 'continue', else: 'stop' } },
            { id: 4, type: 'send_email', config: { to: '{{project.manager.email}}', subject: 'Escalation: {{task.name}} overdue', body: 'Task has been overdue for 24+ hours.' } },
            { id: 5, type: 'update_status', config: { field: 'priority', value: 'High' } },
          ],
          runCount: 23, lastRun: '2026-11-29', createdDate: '2026-10-20'
        },
        {
          id: 3, name: 'New Member Welcome', category: 'HR & People', description: 'Automated onboarding sequence for new team members.', active: true, starred: false,
          trigger: { type: 'member_joined', config: {} },
          steps: [
            { id: 1, type: 'send_email', config: { to: '{{member.email}}', subject: 'Welcome to the team!', body: 'Welcome aboard! Here are your onboarding resources...' } },
            { id: 2, type: 'create_task', config: { title: 'Complete onboarding checklist', assignee: '{{member.name}}', project: 'Onboarding' } },
            { id: 3, type: 'send_message', config: { channel: '#general', message: '👋 Welcome {{member.name}} to the team!' } },
            { id: 4, type: 'assign_member', config: { role: 'Onboarding Buddy', from: 'Team Leads' } },
          ],
          runCount: 8, lastRun: '2026-11-25', createdDate: '2026-09-01'
        },
        {
          id: 4, name: 'Daily Standup Reminder', category: 'Communication', description: 'Send daily standup reminder at 9 AM.', active: false, starred: false,
          trigger: { type: 'schedule', config: { cron: '0 9 * * 1-5', timezone: 'America/New_York' } },
          steps: [
            { id: 1, type: 'send_message', config: { channel: '#standup', message: '🌅 Good morning! Time for daily standup. What did you work on yesterday? What are you working on today? Any blockers?' } },
          ],
          runCount: 85, lastRun: '2026-11-28', createdDate: '2026-08-15'
        },
        {
          id: 5, name: 'PR Review Request', category: 'DevOps', description: 'Auto-assign reviewers and notify when a PR is opened.', active: true, starred: false,
          trigger: { type: 'pr_opened', config: { repo: 'All Repositories' } },
          steps: [
            { id: 1, type: 'assign_member', config: { role: 'Reviewer', from: 'Code Owners' } },
            { id: 2, type: 'send_notification', config: { to: '{{reviewer}}', message: '🔍 PR #{{pr.number}} needs review: {{pr.title}}' } },
            { id: 3, type: 'send_message', config: { channel: '#engineering', message: 'New PR: {{pr.title}} by {{pr.author}}' } },
          ],
          runCount: 56, lastRun: '2026-11-30', createdDate: '2026-09-10'
        },
      ],
      nextId: 6,
      nextStepId: 20,
    };
  } catch { return { workflows: [], nextId: 1, nextStepId: 1 }; }
};
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

export default function WorkflowBuilder() {
  const [data, setData] = useState(load);
  const [tab, setTab] = useState('workflows');
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('all');
  const [editing, setEditing] = useState(null);
  const [addingStep, setAddingStep] = useState(null);
  const [form, setForm] = useState({ name:'', category:'Custom', description:'', triggerType:'task_created' });

  const persist = (next) => { setData(next); save(next); };

  const stats = useMemo(() => {
    const total = data.workflows.length;
    const active = data.workflows.filter(w => w.active).length;
    const totalRuns = data.workflows.reduce((s, w) => s + w.runCount, 0);
    const totalSteps = data.workflows.reduce((s, w) => s + w.steps.length, 0);
    return { total, active, totalRuns, totalSteps };
  }, [data.workflows]);

  const filtered = useMemo(() => {
    let r = data.workflows;
    if (filterCat !== 'all') r = r.filter(w => w.category === filterCat);
    if (search) {
      const s = search.toLowerCase();
      r = r.filter(w => w.name.toLowerCase().includes(s) || w.description.toLowerCase().includes(s));
    }
    return r;
  }, [data.workflows, search, filterCat]);

  const addWorkflow = () => {
    if (!form.name.trim()) return;
    const wf = { id: data.nextId, name: form.name, category: form.category, description: form.description, active: false, starred: false, trigger: { type: form.triggerType, config: {} }, steps: [], runCount: 0, lastRun: null, createdDate: new Date().toISOString().slice(0, 10) };
    persist({ ...data, workflows: [...data.workflows, wf], nextId: data.nextId + 1 });
    setForm({ name:'', category:'Custom', description:'', triggerType:'task_created' });
    setShowAdd(false);
    setEditing(data.nextId);
  };

  const deleteWorkflow = (id) => { persist({ ...data, workflows: data.workflows.filter(w => w.id !== id) }); if (editing === id) setEditing(null); };
  const toggleActive = (id) => { persist({ ...data, workflows: data.workflows.map(w => w.id === id ? { ...w, active: !w.active } : w) }); };
  const toggleStar = (id) => { persist({ ...data, workflows: data.workflows.map(w => w.id === id ? { ...w, starred: !w.starred } : w) }); };
  const duplicateWorkflow = (id) => {
    const original = data.workflows.find(w => w.id === id);
    if (!original) return;
    const dup = { ...original, id: data.nextId, name: `${original.name} (Copy)`, active: false, runCount: 0, lastRun: null, createdDate: new Date().toISOString().slice(0, 10) };
    persist({ ...data, workflows: [...data.workflows, dup], nextId: data.nextId + 1 });
  };

  const addStep = (wfId, actionType) => {
    const step = { id: data.nextStepId, type: actionType, config: {} };
    persist({ ...data, workflows: data.workflows.map(w => w.id === wfId ? { ...w, steps: [...w.steps, step] } : w), nextStepId: data.nextStepId + 1 });
    setAddingStep(null);
  };

  const removeStep = (wfId, stepId) => {
    persist({ ...data, workflows: data.workflows.map(w => w.id === wfId ? { ...w, steps: w.steps.filter(s => s.id !== stepId) } : w) });
  };

  const moveStep = (wfId, stepId, dir) => {
    const wf = data.workflows.find(w => w.id === wfId);
    if (!wf) return;
    const idx = wf.steps.findIndex(s => s.id === stepId);
    if ((dir === -1 && idx === 0) || (dir === 1 && idx === wf.steps.length - 1)) return;
    const steps = [...wf.steps];
    [steps[idx], steps[idx + dir]] = [steps[idx + dir], steps[idx]];
    persist({ ...data, workflows: data.workflows.map(w => w.id === wfId ? { ...w, steps } : w) });
  };

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });
  const inputStyle = { background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', width: '100%' };
  const btnPrimary = { background: 'var(--brand)', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' };

  const getTriggerInfo = (type) => TRIGGERS.find(t => t.type === type) || TRIGGERS[0];
  const getActionInfo = (type) => ACTIONS.find(a => a.type === type) || ACTIONS[0];

  const editingWf = data.workflows.find(w => w.id === editing);

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Workflow size={22} color="var(--brand)" /> Workflow Builder
          </h1>
          <p style={{ fontSize: 12, color: 'var(--text2)', marginTop: 2 }}>Automate your team's processes with no-code workflows</p>
        </div>
        <button onClick={() => { setShowAdd(!showAdd); setEditing(null); }} style={btnPrimary}><Plus size={14} style={{ marginRight: 4 }} /> New Workflow</button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
        {[
          { label: 'Total Workflows', value: stats.total, color: '#6b7280' },
          { label: 'Active', value: stats.active, color: '#10b981' },
          { label: 'Total Runs', value: stats.totalRuns.toLocaleString(), color: '#3b82f6' },
          { label: 'Total Steps', value: stats.totalSteps, color: '#8b5cf6' },
        ].map(s => (
          <div key={s.label} style={{ ...cardBase, padding: '12px 14px', textAlign: 'center' }}>
            <div style={{ fontSize: 20, fontWeight: 800, color: s.color }}>{s.value}</div>
            <div style={{ fontSize: 10, color: 'var(--text2)', marginTop: 2 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative' }}>
          <Search size={14} style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search workflows..." style={{ ...inputStyle, paddingLeft: 28, width: 200 }} />
        </div>
        <select value={filterCat} onChange={e => setFilterCat(e.target.value)} style={{ ...inputStyle, width: 'auto' }}>
          <option value="all">All Categories</option>
          {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {/* Add Form */}
      {showAdd && (
        <div style={{ ...cardBase, border: '2px solid var(--brand)' }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 12 }}>Create New Workflow</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 8 }}>
            <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Workflow name *" style={inputStyle} />
            <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} style={inputStyle}>
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Description..." rows={2} style={{ ...inputStyle, marginTop: 8, resize: 'vertical' }} />
          <div style={{ marginTop: 8 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>Trigger</div>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {TRIGGERS.map(t => (
                <button key={t.type} onClick={() => setForm({ ...form, triggerType: t.type })} style={{ padding: '6px 12px', borderRadius: 8, border: form.triggerType === t.type ? `2px solid ${t.color}` : '1px solid var(--border)', fontSize: 11, background: form.triggerType === t.type ? `${t.color}14` : 'var(--bg3)', color: form.triggerType === t.type ? t.color : 'var(--text2)', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                  <t.icon size={12} /> {t.label}
                </button>
              ))}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <button onClick={addWorkflow} style={btnPrimary}>Create & Edit</button>
            <button onClick={() => setShowAdd(false)} style={{ ...btnPrimary, background: 'var(--bg3)', color: 'var(--text2)' }}>Cancel</button>
          </div>
        </div>
      )}

      {/* Editor */}
      {editing && editingWf && (
        <div style={{ ...cardBase, border: '2px solid #8b5cf6' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>{editingWf.name}</div>
              <div style={{ fontSize: 11, color: 'var(--text3)' }}>{editingWf.steps.length} steps · {editingWf.category}</div>
            </div>
            <button onClick={() => setEditing(null)} style={{ ...btnPrimary, background: 'var(--bg3)', color: 'var(--text2)', fontSize: 11, padding: '6px 12px' }}>Done</button>
          </div>

          {/* Trigger */}
          {(() => { const trigInfo = getTriggerInfo(editingWf.trigger.type); return (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', background: `${trigInfo.color}14`, borderRadius: 10, border: `1px solid ${trigInfo.color}30`, marginBottom: 8 }}>
              <div style={{ width: 28, height: 28, borderRadius: 7, background: trigInfo.color, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Zap size={14} color="#fff" />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: trigInfo.color, textTransform: 'uppercase', letterSpacing: 0.5 }}>Trigger</div>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{trigInfo.label}</div>
              </div>
            </div>
          ); })()}

          {/* Steps */}
          {editingWf.steps.map((step, idx) => {
            const info = getActionInfo(step.type);
            return (
              <div key={step.id}>
                <div style={{ display: 'flex', justifyContent: 'center', padding: '4px 0' }}>
                  <ArrowRight size={16} color="var(--text3)" style={{ transform: 'rotate(90deg)' }} />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', background: 'var(--bg3)', borderRadius: 10, border: '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <button onClick={() => moveStep(editing, step.id, -1)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: idx === 0 ? 'var(--border)' : 'var(--text3)', fontSize: 10 }}>▲</button>
                    <button onClick={() => moveStep(editing, step.id, 1)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: idx === editingWf.steps.length - 1 ? 'var(--border)' : 'var(--text3)', fontSize: 10 }}>▼</button>
                  </div>
                  <div style={{ width: 28, height: 28, borderRadius: 7, background: `${info.color}20`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <info.icon size={14} color={info.color} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>Step {idx + 1}: {info.label}</div>
                    {Object.keys(step.config).length > 0 && (
                      <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 2 }}>
                        {Object.entries(step.config).map(([k, v]) => `${k}: ${v}`).join(' · ')}
                      </div>
                    )}
                  </div>
                  <Trash2 size={14} color="#ef4444" style={{ cursor: 'pointer' }} onClick={() => removeStep(editing, step.id)} />
                </div>
              </div>
            );
          })}

          {/* Add Step */}
          <div style={{ display: 'flex', justifyContent: 'center', padding: '8px 0' }}>
            <button onClick={() => setAddingStep(addingStep === editing ? null : editing)} style={{ fontSize: 11, color: 'var(--brand)', background: 'none', border: '1px dashed var(--brand)', borderRadius: 8, padding: '6px 16px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600 }}>
              + Add Step
            </button>
          </div>
          {addingStep === editing && (
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', padding: 10, background: 'var(--bg)', borderRadius: 8, border: '1px dashed var(--border)' }}>
              {ACTIONS.map(a => (
                <button key={a.type} onClick={() => addStep(editing, a.type)} style={{ padding: '6px 12px', borderRadius: 8, border: '1px solid var(--border)', fontSize: 11, background: 'var(--bg2)', color: 'var(--text2)', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                  <a.icon size={12} color={a.color} /> {a.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Workflow List */}
      {!editing && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {filtered.map(wf => {
            const trigInfo = getTriggerInfo(wf.trigger.type);
            return (
              <div key={wf.id} style={{ ...cardBase, opacity: wf.active ? 1 : 0.7 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Star size={14} fill={wf.starred ? '#f59e0b' : 'none'} color={wf.starred ? '#f59e0b' : 'var(--text3)'} style={{ cursor: 'pointer', flexShrink: 0 }} onClick={() => toggleStar(wf.id)} />
                  <div style={{ width: 28, height: 28, borderRadius: 7, background: `${trigInfo.color}20`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <trigInfo.icon size={14} color={trigInfo.color} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{wf.name}</span>
                      <span style={pillStyle(wf.active ? '#10b981' : '#6b7280')}>{wf.active ? 'Active' : 'Paused'}</span>
                      <span style={pillStyle('#8b5cf6')}>{wf.category}</span>
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text2)', marginTop: 2 }}>{wf.description}</div>
                    <div style={{ display: 'flex', gap: 8, marginTop: 4, fontSize: 10, color: 'var(--text3)' }}>
                      <span><Zap size={10} /> {trigInfo.label}</span>
                      <span>→ {wf.steps.length} steps</span>
                      <span>{wf.runCount} runs</span>
                      {wf.lastRun && <span>Last: {wf.lastRun}</span>}
                    </div>

                    {/* Visual step flow */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 6, overflowX: 'auto', paddingBottom: 2 }}>
                      <div style={{ width: 20, height: 20, borderRadius: 5, background: trigInfo.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <Zap size={10} color="#fff" />
                      </div>
                      {wf.steps.map((step, idx) => {
                        const info = getActionInfo(step.type);
                        return (
                          <div key={step.id} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                            <ArrowRight size={12} color="var(--text3)" />
                            <div title={info.label} style={{ width: 20, height: 20, borderRadius: 5, background: `${info.color}20`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                              <info.icon size={10} color={info.color} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                    <button onClick={() => toggleActive(wf.id)} style={{ background: 'none', border: `1px solid ${wf.active ? '#ef4444' : '#10b981'}`, borderRadius: 6, padding: '4px 8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: wf.active ? '#ef4444' : '#10b981', fontWeight: 600, fontFamily: 'inherit' }}>
                      {wf.active ? <><Pause size={11} /> Pause</> : <><Play size={11} /> Activate</>}
                    </button>
                    <button onClick={() => setEditing(wf.id)} style={{ background: 'none', border: '1px solid var(--brand)', borderRadius: 6, padding: '4px 8px', cursor: 'pointer', fontSize: 11, color: 'var(--brand)', fontWeight: 600, fontFamily: 'inherit' }}>Edit</button>
                    <button onClick={() => duplicateWorkflow(wf.id)} style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 6, padding: '4px 8px', cursor: 'pointer', fontSize: 11, color: 'var(--text3)', fontFamily: 'inherit' }}>
                      <Copy size={11} />
                    </button>
                    <Trash2 size={14} color="#ef4444" style={{ cursor: 'pointer' }} onClick={() => deleteWorkflow(wf.id)} />
                  </div>
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div style={{ ...cardBase, textAlign: 'center', padding: 32, color: 'var(--text3)', fontSize: 13 }}>
              No workflows found. Create your first automation!
            </div>
          )}
        </div>
      )}
    </div>
  );
}
