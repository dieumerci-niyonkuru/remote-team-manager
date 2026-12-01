import { useState, useMemo } from 'react';
import {
  FileStack, Plus, Trash2, Search, Copy, Edit3, Eye,
  Star, StarOff, Tag, Clock, Download
} from 'lucide-react';

const LS_KEY = 'rtm-doctemplates';
const CATEGORIES = ['Contracts','Proposals','Emails','Reports','Policies','Onboarding','Marketing','Technical','Other'];
const CAT_COLORS = { Contracts:'#3b82f6', Proposals:'#8b5cf6', Emails:'#10b981', Reports:'#f59e0b', Policies:'#ef4444', Onboarding:'#2196F3', Marketing:'#ec4899', Technical:'#6b7280', Other:'#a3a3a3' };

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || 'null') || {
      templates: [
        { id: 1, name: 'Employment Offer Letter', category: 'Contracts', content: 'Dear {{candidate_name}},\n\nWe are pleased to offer you the position of {{role}} at {{company_name}}.\n\nStart Date: {{start_date}}\nSalary: {{salary}}/year\nReporting to: {{manager_name}}\n\nThis offer is contingent upon successful completion of a background check.\n\nPlease sign and return this letter by {{deadline}}.\n\nWelcome to the team!\n\nBest regards,\n{{sender_name}}\n{{sender_title}}', variables: ['candidate_name','role','company_name','start_date','salary','manager_name','deadline','sender_name','sender_title'], starred: true, useCount: 24, lastUsed: '2026-11-28', tags: ['hiring','hr','legal'] },
        { id: 2, name: 'Project Proposal', category: 'Proposals', content: '# Project Proposal: {{project_name}}\n\n## Executive Summary\n{{summary}}\n\n## Objectives\n- {{objective_1}}\n- {{objective_2}}\n- {{objective_3}}\n\n## Timeline\nStart: {{start_date}}\nEnd: {{end_date}}\nDuration: {{duration}}\n\n## Budget\nEstimated Cost: {{budget}}\n\n## Team\nProject Lead: {{lead_name}}\nTeam Size: {{team_size}} members\n\n## Risks & Mitigation\n{{risks}}\n\n## Success Criteria\n{{success_criteria}}', variables: ['project_name','summary','objective_1','objective_2','objective_3','start_date','end_date','duration','budget','lead_name','team_size','risks','success_criteria'], starred: false, useCount: 12, lastUsed: '2026-11-20', tags: ['planning','business'] },
        { id: 3, name: 'Weekly Status Update', category: 'Emails', content: 'Subject: Weekly Update - {{team_name}} ({{week_date}})\n\nHi team,\n\n## Completed This Week\n- {{completed_1}}\n- {{completed_2}}\n\n## In Progress\n- {{in_progress_1}}\n- {{in_progress_2}}\n\n## Blockers\n- {{blocker_1}}\n\n## Next Week Plans\n- {{plan_1}}\n- {{plan_2}}\n\nKey Metrics:\n- Sprint Progress: {{sprint_pct}}%\n- Open Issues: {{open_issues}}\n\nBest,\n{{sender_name}}', variables: ['team_name','week_date','completed_1','completed_2','in_progress_1','in_progress_2','blocker_1','plan_1','plan_2','sprint_pct','open_issues','sender_name'], starred: true, useCount: 48, lastUsed: '2026-11-29', tags: ['weekly','status','communication'] },
        { id: 4, name: 'Incident Report', category: 'Technical', content: '# Incident Report\n\n**Incident ID:** {{incident_id}}\n**Severity:** {{severity}}\n**Date:** {{date}}\n**Duration:** {{duration}}\n\n## Summary\n{{summary}}\n\n## Impact\n- Affected Users: {{affected_users}}\n- Services Impacted: {{services}}\n\n## Root Cause\n{{root_cause}}\n\n## Timeline\n- {{time_detected}}: Issue detected\n- {{time_acknowledged}}: Team acknowledged\n- {{time_mitigated}}: Mitigation applied\n- {{time_resolved}}: Fully resolved\n\n## Action Items\n- [ ] {{action_1}}\n- [ ] {{action_2}}\n- [ ] {{action_3}}\n\n## Lessons Learned\n{{lessons}}', variables: ['incident_id','severity','date','duration','summary','affected_users','services','root_cause','time_detected','time_acknowledged','time_mitigated','time_resolved','action_1','action_2','action_3','lessons'], starred: false, useCount: 8, lastUsed: '2026-11-15', tags: ['incident','postmortem','engineering'] },
        { id: 5, name: 'New Hire Welcome Email', category: 'Onboarding', content: 'Subject: Welcome to {{company_name}}, {{first_name}}! 🎉\n\nHi {{first_name}},\n\nWelcome to the team! We\'re excited to have you join us as {{role}}.\n\nHere\'s what to expect on your first day ({{start_date}}):\n\n1. Laptop and equipment setup (IT will reach out)\n2. Meet your manager, {{manager_name}}\n3. Team lunch at {{lunch_location}}\n4. Workspace and tool access walkthrough\n\nBefore your first day:\n- Complete your profile at {{portal_url}}\n- Review the employee handbook\n- Set up Slack and join #{{team_channel}}\n\nYour buddy for the first month will be {{buddy_name}}.\n\nIf you have any questions, reply to this email or reach out to {{hr_contact}}.\n\nSee you soon!\n{{sender_name}}\nPeople Team', variables: ['company_name','first_name','role','start_date','manager_name','lunch_location','portal_url','team_channel','buddy_name','hr_contact','sender_name'], starred: false, useCount: 15, lastUsed: '2026-11-18', tags: ['onboarding','hr','welcome'] },
      ],
      nextId: 6,
    };
  } catch { return { templates: [], nextId: 1 }; }
};
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

export default function DocTemplates() {
  const [data, setData] = useState(load);
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('all');
  const [preview, setPreview] = useState(null);
  const [form, setForm] = useState({ name:'', category:'Other', content:'', tags:'' });

  const persist = (next) => { setData(next); save(next); };

  const filtered = useMemo(() => {
    let r = data.templates;
    if (filterCat !== 'all') r = r.filter(t => t.category === filterCat);
    if (search) {
      const s = search.toLowerCase();
      r = r.filter(t => t.name.toLowerCase().includes(s) || t.tags.some(tag => tag.toLowerCase().includes(s)));
    }
    return r.sort((a, b) => (b.starred ? 1 : 0) - (a.starred ? 1 : 0) || b.useCount - a.useCount);
  }, [data.templates, filterCat, search]);

  const extractVars = (content) => {
    const matches = content.match(/\{\{(\w+)\}\}/g) || [];
    return [...new Set(matches.map(m => m.replace(/\{\{|\}\}/g, '')))];
  };

  const addTemplate = () => {
    if (!form.name.trim()) return;
    const tmpl = { id: data.nextId, name: form.name.trim(), category: form.category, content: form.content, variables: extractVars(form.content), starred: false, useCount: 0, lastUsed: '', tags: form.tags.split(',').map(s => s.trim()).filter(Boolean) };
    persist({ ...data, templates: [...data.templates, tmpl], nextId: data.nextId + 1 });
    setForm({ name:'', category:'Other', content:'', tags:'' });
    setShowAdd(false);
  };

  const deleteTemplate = (id) => { persist({ ...data, templates: data.templates.filter(t => t.id !== id) }); if (preview === id) setPreview(null); };
  const toggleStar = (id) => persist({ ...data, templates: data.templates.map(t => t.id === id ? { ...t, starred: !t.starred } : t) });

  const useTemplate = (id) => {
    const tmpl = data.templates.find(t => t.id === id);
    if (!tmpl) return;
    try { navigator.clipboard.writeText(tmpl.content); } catch {}
    persist({ ...data, templates: data.templates.map(t => t.id === id ? { ...t, useCount: t.useCount + 1, lastUsed: new Date().toISOString().split('T')[0] } : t) });
  };

  const duplicateTemplate = (id) => {
    const tmpl = data.templates.find(t => t.id === id);
    if (!tmpl) return;
    const dup = { ...tmpl, id: data.nextId, name: `${tmpl.name} (Copy)`, starred: false, useCount: 0, lastUsed: '' };
    persist({ ...data, templates: [...data.templates, dup], nextId: data.nextId + 1 });
  };

  const catCounts = useMemo(() => {
    const c = {};
    data.templates.forEach(t => { c[t.category] = (c[t.category] || 0) + 1; });
    return c;
  }, [data.templates]);

  const previewTmpl = data.templates.find(t => t.id === preview);

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });
  const inputStyle = { background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', width: '100%' };

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <FileStack size={22} style={{ color: '#ec4899' }} /> Document Templates
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {data.templates.length} templates &middot; {data.templates.reduce((s, t) => s + t.useCount, 0)} total uses
          </p>
        </div>
        <button onClick={() => setShowAdd(!showAdd)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showAdd ? 'var(--bg3)' : 'var(--brand)', color: showAdd ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showAdd ? 'Cancel' : <><Plus size={14} /> New Template</>}
        </button>
      </div>

      {/* Category pills */}
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        {CATEGORIES.filter(c => catCounts[c]).map(c => (
          <button key={c} onClick={() => setFilterCat(filterCat === c ? 'all' : c)}
            style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '4px 10px', borderRadius: 20, border: filterCat === c ? `2px solid ${CAT_COLORS[c]}` : '2px solid transparent', background: `${CAT_COLORS[c]}14`, cursor: 'pointer', fontSize: 10, fontWeight: 700, color: CAT_COLORS[c] }}>
            {c} <span style={{ fontSize: 9 }}>({catCounts[c]})</span>
          </button>
        ))}
      </div>

      <div style={{ position: 'relative' }}>
        <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search templates or tags..."
          style={{ ...inputStyle, paddingLeft: 30 }} />
      </div>

      {/* Add Form */}
      {showAdd && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>Create Template</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <input value={form.name} onChange={e => setForm({...form,name:e.target.value})} placeholder="Template name..." style={inputStyle} />
            <select value={form.category} onChange={e => setForm({...form,category:e.target.value})} style={{ ...inputStyle, fontSize: 12 }}>
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <textarea value={form.content} onChange={e => setForm({...form,content:e.target.value})} placeholder="Template content... Use {{variable_name}} for dynamic fields." rows={8}
            style={{ ...inputStyle, marginTop: 8, fontFamily: 'JetBrains Mono, monospace', fontSize: 12, resize: 'vertical' }} />
          {form.content && (
            <div style={{ marginTop: 6, fontSize: 10, color: 'var(--text3)' }}>
              Variables detected: {extractVars(form.content).map(v => <code key={v} style={{ background: 'var(--bg3)', padding: '1px 6px', borderRadius: 4, margin: '0 2px', color: '#2196F3' }}>{`{{${v}}}`}</code>)}
            </div>
          )}
          <input value={form.tags} onChange={e => setForm({...form,tags:e.target.value})} placeholder="Tags (comma separated)..." style={{ ...inputStyle, marginTop: 8, fontSize: 12 }} />
          <button onClick={addTemplate} disabled={!form.name.trim()}
            style={{ width: '100%', marginTop: 12, padding: '10px', borderRadius: 10, border: 'none', background: form.name.trim() ? 'var(--brand)' : 'var(--bg3)', color: form.name.trim() ? '#fff' : 'var(--text3)', cursor: form.name.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Create Template
          </button>
        </div>
      )}

      {/* Template Grid + Preview */}
      <div style={{ display: 'grid', gridTemplateColumns: preview ? '1fr 1fr' : '1fr', gap: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {filtered.map(tmpl => {
            const cc = CAT_COLORS[tmpl.category] || '#6b7280';
            return (
              <div key={tmpl.id} style={{ ...cardBase, borderLeft: `4px solid ${cc}` }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{tmpl.name}</span>
                      {tmpl.starred && <Star size={10} fill="#f59e0b" stroke="#f59e0b" />}
                    </div>
                    <div style={{ display: 'flex', gap: 4, marginTop: 4, flexWrap: 'wrap' }}>
                      <span style={pillStyle(cc)}>{tmpl.category}</span>
                      <span style={pillStyle('#6b7280')}>{tmpl.variables.length} vars</span>
                      <span style={pillStyle('#8b5cf6')}>{tmpl.useCount} uses</span>
                    </div>
                    {tmpl.tags.length > 0 && (
                      <div style={{ display: 'flex', gap: 3, marginTop: 4, flexWrap: 'wrap' }}>
                        {tmpl.tags.map((t, i) => <span key={i} style={{ fontSize: 8, fontWeight: 700, padding: '1px 6px', borderRadius: 20, background: 'var(--bg3)', color: 'var(--text3)' }}>#{t}</span>)}
                      </div>
                    )}
                    {tmpl.lastUsed && <div style={{ fontSize: 9, color: 'var(--text3)', marginTop: 4 }}><Clock size={8} style={{ display: 'inline' }} /> Last used {tmpl.lastUsed}</div>}
                  </div>
                  <div style={{ display: 'flex', gap: 3, flexShrink: 0 }}>
                    <button onClick={() => setPreview(preview === tmpl.id ? null : tmpl.id)} title="Preview"
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: preview === tmpl.id ? 'var(--brand)' : 'var(--text3)', padding: 0, display: 'flex' }}>
                      <Eye size={12} />
                    </button>
                    <button onClick={() => useTemplate(tmpl.id)} title="Copy to clipboard"
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}>
                      <Copy size={12} />
                    </button>
                    <button onClick={() => duplicateTemplate(tmpl.id)} title="Duplicate"
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}>
                      <FileStack size={12} />
                    </button>
                    <button onClick={() => toggleStar(tmpl.id)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: tmpl.starred ? '#f59e0b' : 'var(--text3)', padding: 0, display: 'flex' }}>
                      {tmpl.starred ? <Star size={12} fill="#f59e0b" /> : <StarOff size={12} />}
                    </button>
                    <button onClick={() => deleteTemplate(tmpl.id)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                      onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                      onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Preview Panel */}
        {preview && previewTmpl && (
          <div style={{ ...cardBase, position: 'sticky', top: 20, maxHeight: 'calc(100vh - 100px)', overflow: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: 0 }}>{previewTmpl.name}</h3>
              <button onClick={() => useTemplate(previewTmpl.id)}
                style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '4px 10px', borderRadius: 6, border: 'none', background: 'var(--brand)', color: '#fff', fontSize: 10, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                <Copy size={10} /> Use Template
              </button>
            </div>
            <div style={{ background: '#1a1a2e', color: '#e2e8f0', borderRadius: 8, padding: '14px 16px', fontSize: 12, fontFamily: 'JetBrains Mono, monospace', whiteSpace: 'pre-wrap', lineHeight: 1.6, border: '1px solid #2a2a4e' }}>
              {previewTmpl.content.split(/(\{\{\w+\}\})/).map((part, i) => (
                part.match(/^\{\{\w+\}\}$/) ? <span key={i} style={{ color: '#42A5F5', fontWeight: 700 }}>{part}</span> : <span key={i}>{part}</span>
              ))}
            </div>
            {previewTmpl.variables.length > 0 && (
              <div style={{ marginTop: 10 }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', marginBottom: 6 }}>Variables ({previewTmpl.variables.length})</div>
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {previewTmpl.variables.map(v => <code key={v} style={{ fontSize: 10, background: '#2196F314', color: '#2196F3', padding: '2px 8px', borderRadius: 4 }}>{v}</code>)}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {filtered.length === 0 && <div style={{ textAlign: 'center', padding: 40, color: 'var(--text3)', fontSize: 13 }}>No templates found.</div>}
    </div>
  );
}
