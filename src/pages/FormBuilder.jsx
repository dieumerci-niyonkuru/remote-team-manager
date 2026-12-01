import { useState, useMemo } from 'react';
import {
  FileText, Plus, Search, Trash2, ChevronDown, ChevronRight, Copy,
  Eye, Edit3, GripVertical, CheckSquare, Type, Hash, Calendar,
  List, ToggleLeft, AlignLeft, Mail, Phone, Link as LinkIcon, Star
} from 'lucide-react';

const LS_KEY = 'rtm-formbuilder';
const FIELD_TYPES = [
  { type: 'text', label: 'Short Text', icon: Type },
  { type: 'textarea', label: 'Long Text', icon: AlignLeft },
  { type: 'number', label: 'Number', icon: Hash },
  { type: 'email', label: 'Email', icon: Mail },
  { type: 'phone', label: 'Phone', icon: Phone },
  { type: 'url', label: 'URL', icon: LinkIcon },
  { type: 'date', label: 'Date', icon: Calendar },
  { type: 'select', label: 'Dropdown', icon: List },
  { type: 'radio', label: 'Single Choice', icon: CheckSquare },
  { type: 'checkbox', label: 'Checkboxes', icon: CheckSquare },
  { type: 'toggle', label: 'Yes/No Toggle', icon: ToggleLeft },
  { type: 'rating', label: 'Star Rating', icon: Star },
];
const CATEGORIES = ['Feedback', 'Survey', 'Registration', 'Application', 'Request', 'Report', 'Onboarding', 'Other'];

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || 'null') || {
      forms: [
        {
          id: 1, name: 'Employee Feedback Form', category: 'Feedback', description: 'Collect anonymous feedback from team members.', createdDate: '2026-11-01', published: true, responseCount: 23,
          fields: [
            { id: 1, type: 'rating', label: 'Overall satisfaction with your role', required: true, options: [] },
            { id: 2, type: 'select', label: 'Department', required: true, options: ['Engineering', 'Design', 'Product', 'Marketing', 'Sales', 'Support', 'HR'] },
            { id: 3, type: 'textarea', label: 'What is working well?', required: false, options: [] },
            { id: 4, type: 'textarea', label: 'What could be improved?', required: false, options: [] },
            { id: 5, type: 'radio', label: 'Would you recommend this company?', required: true, options: ['Definitely', 'Probably', 'Not sure', 'Probably not', 'Definitely not'] },
            { id: 6, type: 'toggle', label: 'May we follow up with you?', required: false, options: [] },
          ],
          responses: [
            { id: 1, date: '2026-11-20', data: { 1: 4, 2: 'Engineering', 3: 'Great team collaboration', 4: 'More async communication', 5: 'Definitely', 6: true } },
            { id: 2, date: '2026-11-22', data: { 1: 3, 2: 'Design', 3: 'Creative freedom', 4: 'Better tooling', 5: 'Probably', 6: false } },
          ]
        },
        {
          id: 2, name: 'Event Registration', category: 'Registration', description: 'Register for the annual company offsite.', createdDate: '2026-11-10', published: true, responseCount: 45,
          fields: [
            { id: 1, type: 'text', label: 'Full Name', required: true, options: [] },
            { id: 2, type: 'email', label: 'Email Address', required: true, options: [] },
            { id: 3, type: 'select', label: 'T-Shirt Size', required: true, options: ['XS', 'S', 'M', 'L', 'XL', 'XXL'] },
            { id: 4, type: 'radio', label: 'Dietary Preference', required: true, options: ['No restrictions', 'Vegetarian', 'Vegan', 'Gluten-free', 'Other'] },
            { id: 5, type: 'checkbox', label: 'Activities of Interest', required: false, options: ['Hiking', 'Team Games', 'Workshop', 'Networking Dinner', 'Hackathon'] },
            { id: 6, type: 'date', label: 'Arrival Date', required: true, options: [] },
            { id: 7, type: 'textarea', label: 'Special Requirements', required: false, options: [] },
          ],
          responses: []
        },
        {
          id: 3, name: 'IT Equipment Request', category: 'Request', description: 'Request new equipment or replacements.', createdDate: '2026-11-15', published: false, responseCount: 0,
          fields: [
            { id: 1, type: 'text', label: 'Employee Name', required: true, options: [] },
            { id: 2, type: 'select', label: 'Equipment Type', required: true, options: ['Laptop', 'Monitor', 'Keyboard', 'Mouse', 'Headset', 'Webcam', 'Other'] },
            { id: 3, type: 'radio', label: 'Priority', required: true, options: ['Urgent', 'Normal', 'Low'] },
            { id: 4, type: 'textarea', label: 'Reason for Request', required: true, options: [] },
            { id: 5, type: 'text', label: 'Preferred Brand/Model', required: false, options: [] },
          ],
          responses: []
        },
      ],
      nextId: 4,
      nextFieldId: 20,
    };
  } catch { return { forms: [], nextId: 1, nextFieldId: 1 }; }
};
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

export default function FormBuilder() {
  const [data, setData] = useState(load);
  const [tab, setTab] = useState('forms');
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('all');
  const [editing, setEditing] = useState(null);
  const [preview, setPreview] = useState(null);
  const [previewData, setPreviewData] = useState({});
  const [form, setForm] = useState({ name: '', category: 'Feedback', description: '' });
  const [fieldForm, setFieldForm] = useState({ type: 'text', label: '', required: false, options: '' });

  const persist = (next) => { setData(next); save(next); };

  const stats = useMemo(() => {
    const total = data.forms.length;
    const published = data.forms.filter(f => f.published).length;
    const totalResponses = data.forms.reduce((s, f) => s + (f.responses?.length || f.responseCount || 0), 0);
    const totalFields = data.forms.reduce((s, f) => s + f.fields.length, 0);
    return { total, published, totalResponses, totalFields };
  }, [data.forms]);

  const filtered = useMemo(() => {
    let r = data.forms;
    if (filterCat !== 'all') r = r.filter(f => f.category === filterCat);
    if (search) {
      const s = search.toLowerCase();
      r = r.filter(f => f.name.toLowerCase().includes(s) || f.description.toLowerCase().includes(s));
    }
    return r;
  }, [data.forms, search, filterCat]);

  const addForm = () => {
    if (!form.name.trim()) return;
    const newForm = { ...form, id: data.nextId, createdDate: new Date().toISOString().slice(0, 10), published: false, responseCount: 0, fields: [], responses: [] };
    persist({ ...data, forms: [...data.forms, newForm], nextId: data.nextId + 1 });
    setForm({ name: '', category: 'Feedback', description: '' });
    setShowAdd(false);
    setEditing(data.nextId);
  };

  const deleteForm = (id) => { persist({ ...data, forms: data.forms.filter(f => f.id !== id) }); if (editing === id) setEditing(null); if (preview === id) setPreview(null); };
  const togglePublish = (id) => { persist({ ...data, forms: data.forms.map(f => f.id === id ? { ...f, published: !f.published } : f) }); };
  const duplicateForm = (id) => {
    const original = data.forms.find(f => f.id === id);
    if (!original) return;
    const dup = { ...original, id: data.nextId, name: `${original.name} (Copy)`, published: false, responseCount: 0, responses: [], createdDate: new Date().toISOString().slice(0, 10) };
    persist({ ...data, forms: [...data.forms, dup], nextId: data.nextId + 1 });
  };

  const addField = (formId) => {
    if (!fieldForm.label.trim()) return;
    const options = ['select', 'radio', 'checkbox'].includes(fieldForm.type) ? fieldForm.options.split(',').map(o => o.trim()).filter(Boolean) : [];
    const field = { id: data.nextFieldId, type: fieldForm.type, label: fieldForm.label, required: fieldForm.required, options };
    persist({ ...data, forms: data.forms.map(f => f.id === formId ? { ...f, fields: [...f.fields, field] } : f), nextFieldId: data.nextFieldId + 1 });
    setFieldForm({ type: 'text', label: '', required: false, options: '' });
  };

  const removeField = (formId, fieldId) => {
    persist({ ...data, forms: data.forms.map(f => f.id === formId ? { ...f, fields: f.fields.filter(fld => fld.id !== fieldId) } : f) });
  };

  const moveField = (formId, fieldId, dir) => {
    const frm = data.forms.find(f => f.id === formId);
    if (!frm) return;
    const idx = frm.fields.findIndex(fld => fld.id === fieldId);
    if ((dir === -1 && idx === 0) || (dir === 1 && idx === frm.fields.length - 1)) return;
    const fields = [...frm.fields];
    [fields[idx], fields[idx + dir]] = [fields[idx + dir], fields[idx]];
    persist({ ...data, forms: data.forms.map(f => f.id === formId ? { ...f, fields } : f) });
  };

  const submitPreview = (formId) => {
    const frm = data.forms.find(f => f.id === formId);
    if (!frm) return;
    const response = { id: Date.now(), date: new Date().toISOString().slice(0, 10), data: { ...previewData } };
    persist({ ...data, forms: data.forms.map(f => f.id === formId ? { ...f, responses: [...(f.responses || []), response], responseCount: (f.responseCount || 0) + 1 } : f) });
    setPreviewData({});
    setPreview(null);
  };

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });
  const inputStyle = { background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', width: '100%' };
  const btnPrimary = { background: 'var(--brand)', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' };

  const getFieldIcon = (type) => {
    const ft = FIELD_TYPES.find(f => f.type === type);
    return ft ? ft.icon : Type;
  };

  const renderFieldPreview = (field) => {
    const val = previewData[field.id];
    const onChange = (v) => setPreviewData({ ...previewData, [field.id]: v });

    switch (field.type) {
      case 'text': case 'email': case 'phone': case 'url':
        return <input type={field.type === 'phone' ? 'tel' : field.type} value={val || ''} onChange={e => onChange(e.target.value)} placeholder={`Enter ${field.label.toLowerCase()}`} style={inputStyle} />;
      case 'textarea':
        return <textarea value={val || ''} onChange={e => onChange(e.target.value)} placeholder={`Enter ${field.label.toLowerCase()}`} rows={3} style={{ ...inputStyle, resize: 'vertical' }} />;
      case 'number':
        return <input type="number" value={val || ''} onChange={e => onChange(e.target.value)} placeholder="0" style={inputStyle} />;
      case 'date':
        return <input type="date" value={val || ''} onChange={e => onChange(e.target.value)} style={inputStyle} />;
      case 'select':
        return (
          <select value={val || ''} onChange={e => onChange(e.target.value)} style={inputStyle}>
            <option value="">Select...</option>
            {field.options.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        );
      case 'radio':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {field.options.map(o => (
              <label key={o} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--text)', cursor: 'pointer' }}>
                <input type="radio" name={`field-${field.id}`} checked={val === o} onChange={() => onChange(o)} />
                {o}
              </label>
            ))}
          </div>
        );
      case 'checkbox':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {field.options.map(o => {
              const checked = Array.isArray(val) ? val.includes(o) : false;
              return (
                <label key={o} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--text)', cursor: 'pointer' }}>
                  <input type="checkbox" checked={checked} onChange={() => {
                    const arr = Array.isArray(val) ? [...val] : [];
                    onChange(checked ? arr.filter(x => x !== o) : [...arr, o]);
                  }} />
                  {o}
                </label>
              );
            })}
          </div>
        );
      case 'toggle':
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div onClick={() => onChange(!val)} style={{ width: 40, height: 22, borderRadius: 11, background: val ? 'var(--brand)' : 'var(--bg3)', border: '1px solid var(--border)', cursor: 'pointer', position: 'relative', transition: 'background 0.2s' }}>
              <div style={{ width: 16, height: 16, borderRadius: '50%', background: '#fff', position: 'absolute', top: 2, left: val ? 21 : 2, transition: 'left 0.2s', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' }} />
            </div>
            <span style={{ fontSize: 12, color: 'var(--text2)' }}>{val ? 'Yes' : 'No'}</span>
          </div>
        );
      case 'rating':
        return (
          <div style={{ display: 'flex', gap: 4 }}>
            {[1, 2, 3, 4, 5].map(r => (
              <Star key={r} size={20} fill={(val || 0) >= r ? '#f59e0b' : 'none'} color={(val || 0) >= r ? '#f59e0b' : 'var(--text3)'} style={{ cursor: 'pointer' }} onClick={() => onChange(r)} />
            ))}
          </div>
        );
      default:
        return <input value={val || ''} onChange={e => onChange(e.target.value)} style={inputStyle} />;
    }
  };

  const editingForm = data.forms.find(f => f.id === editing);
  const previewForm = data.forms.find(f => f.id === preview);

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <FileText size={22} color="var(--brand)" /> Form Builder
          </h1>
          <p style={{ fontSize: 12, color: 'var(--text2)', marginTop: 2 }}>Create custom forms for data collection</p>
        </div>
        <button onClick={() => { setShowAdd(!showAdd); setEditing(null); setPreview(null); }} style={btnPrimary}><Plus size={14} style={{ marginRight: 4 }} /> New Form</button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
        {[
          { label: 'Total Forms', value: stats.total, color: '#6b7280' },
          { label: 'Published', value: stats.published, color: '#10b981' },
          { label: 'Total Responses', value: stats.totalResponses, color: '#3b82f6' },
          { label: 'Total Fields', value: stats.totalFields, color: '#8b5cf6' },
        ].map(s => (
          <div key={s.label} style={{ ...cardBase, padding: '12px 14px', textAlign: 'center' }}>
            <div style={{ fontSize: 20, fontWeight: 800, color: s.color }}>{s.value}</div>
            <div style={{ fontSize: 10, color: 'var(--text2)', marginTop: 2 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Tabs + Filters */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        {['forms', 'responses'].map(t => (
          <button key={t} onClick={() => { setTab(t); setEditing(null); setPreview(null); }} style={{ padding: '6px 14px', borderRadius: 8, border: 'none', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', background: tab === t ? 'var(--brand)' : 'var(--bg2)', color: tab === t ? '#fff' : 'var(--text2)' }}>
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
        <div style={{ flex: 1 }} />
        <div style={{ position: 'relative' }}>
          <Search size={14} style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search forms..." style={{ ...inputStyle, paddingLeft: 28, width: 200 }} />
        </div>
        <select value={filterCat} onChange={e => setFilterCat(e.target.value)} style={{ ...inputStyle, width: 'auto' }}>
          <option value="all">All Categories</option>
          {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {/* Add Form */}
      {showAdd && (
        <div style={{ ...cardBase, border: '2px solid var(--brand)' }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 12 }}>Create New Form</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 8 }}>
            <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Form name *" style={inputStyle} />
            <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} style={inputStyle}>
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Description..." rows={2} style={{ ...inputStyle, marginTop: 8, resize: 'vertical' }} />
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <button onClick={addForm} style={btnPrimary}>Create & Edit</button>
            <button onClick={() => setShowAdd(false)} style={{ ...btnPrimary, background: 'var(--bg3)', color: 'var(--text2)' }}>Cancel</button>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {preview && previewForm && (
        <div style={{ ...cardBase, border: '2px solid var(--brand)', position: 'relative' }}>
          <button onClick={() => { setPreview(null); setPreviewData({}); }} style={{ position: 'absolute', top: 12, right: 12, background: 'none', border: 'none', fontSize: 18, color: 'var(--text3)', cursor: 'pointer' }}>×</button>
          <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)', marginBottom: 4 }}>{previewForm.name}</div>
          {previewForm.description && <p style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 16 }}>{previewForm.description}</p>}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {previewForm.fields.map(field => (
              <div key={field.id}>
                <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', display: 'block', marginBottom: 6 }}>
                  {field.label} {field.required && <span style={{ color: '#ef4444' }}>*</span>}
                </label>
                {renderFieldPreview(field)}
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 20 }}>
            <button onClick={() => submitPreview(preview)} style={btnPrimary}>Submit Response</button>
            <button onClick={() => { setPreview(null); setPreviewData({}); }} style={{ ...btnPrimary, background: 'var(--bg3)', color: 'var(--text2)' }}>Close Preview</button>
          </div>
        </div>
      )}

      {/* Editor */}
      {editing && editingForm && !preview && (
        <div style={{ ...cardBase, border: '2px solid #8b5cf6' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>Editing: {editingForm.name}</div>
              <div style={{ fontSize: 11, color: 'var(--text3)' }}>{editingForm.fields.length} fields · {editingForm.category}</div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button onClick={() => setPreview(editing)} style={{ ...btnPrimary, background: '#8b5cf6', fontSize: 11, padding: '6px 12px' }}><Eye size={12} style={{ marginRight: 4 }} /> Preview</button>
              <button onClick={() => setEditing(null)} style={{ ...btnPrimary, background: 'var(--bg3)', color: 'var(--text2)', fontSize: 11, padding: '6px 12px' }}>Done</button>
            </div>
          </div>

          {/* Existing Fields */}
          {editingForm.fields.map((field, idx) => {
            const FieldIcon = getFieldIcon(field.type);
            return (
              <div key={field.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', marginBottom: 4, background: 'var(--bg3)', borderRadius: 8, border: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <button onClick={() => moveField(editing, field.id, -1)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: idx === 0 ? 'var(--border)' : 'var(--text3)', fontSize: 10 }}>▲</button>
                  <button onClick={() => moveField(editing, field.id, 1)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: idx === editingForm.fields.length - 1 ? 'var(--border)' : 'var(--text3)', fontSize: 10 }}>▼</button>
                </div>
                <FieldIcon size={14} color="var(--brand)" />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{field.label}</div>
                  <div style={{ fontSize: 10, color: 'var(--text3)' }}>{FIELD_TYPES.find(ft => ft.type === field.type)?.label || field.type}{field.required ? ' · Required' : ''}{field.options.length > 0 ? ` · ${field.options.length} options` : ''}</div>
                </div>
                <Trash2 size={14} color="#ef4444" style={{ cursor: 'pointer' }} onClick={() => removeField(editing, field.id)} />
              </div>
            );
          })}

          {/* Add Field */}
          <div style={{ marginTop: 10, padding: 12, background: 'var(--bg)', borderRadius: 8, border: '1px dashed var(--border)' }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', marginBottom: 8 }}>Add Field</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 8 }}>
              {FIELD_TYPES.map(ft => (
                <button key={ft.type} onClick={() => setFieldForm({ ...fieldForm, type: ft.type })} style={{ padding: '4px 10px', borderRadius: 6, border: fieldForm.type === ft.type ? '2px solid var(--brand)' : '1px solid var(--border)', fontSize: 11, background: fieldForm.type === ft.type ? 'var(--brand-light, rgba(25,118,210,0.1))' : 'var(--bg2)', color: fieldForm.type === ft.type ? 'var(--brand)' : 'var(--text2)', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                  <ft.icon size={11} /> {ft.label}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <input value={fieldForm.label} onChange={e => setFieldForm({ ...fieldForm, label: e.target.value })} placeholder="Field label *" style={{ ...inputStyle, flex: '1 1 200px' }} />
              {['select', 'radio', 'checkbox'].includes(fieldForm.type) && (
                <input value={fieldForm.options} onChange={e => setFieldForm({ ...fieldForm, options: e.target.value })} placeholder="Options (comma separated)" style={{ ...inputStyle, flex: '1 1 250px' }} />
              )}
              <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, color: 'var(--text2)', cursor: 'pointer', flexShrink: 0 }}>
                <input type="checkbox" checked={fieldForm.required} onChange={e => setFieldForm({ ...fieldForm, required: e.target.checked })} /> Required
              </label>
              <button onClick={() => addField(editing)} style={{ ...btnPrimary, fontSize: 11, padding: '6px 12px', flexShrink: 0 }}>Add Field</button>
            </div>
          </div>
        </div>
      )}

      {/* Forms Tab */}
      {tab === 'forms' && !editing && !preview && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 8 }}>
          {filtered.map(f => (
            <div key={f.id} style={cardBase}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                <FileText size={18} color="var(--brand)" style={{ flexShrink: 0, marginTop: 2 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{f.name}</div>
                  {f.description && <p style={{ fontSize: 11, color: 'var(--text2)', margin: '4px 0', lineHeight: 1.4 }}>{f.description}</p>}
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 6 }}>
                    <span style={pillStyle('#8b5cf6')}>{f.category}</span>
                    <span style={pillStyle(f.published ? '#10b981' : '#f59e0b')}>{f.published ? 'Published' : 'Draft'}</span>
                    <span style={pillStyle('#6b7280')}>{f.fields.length} fields</span>
                    <span style={pillStyle('#3b82f6')}>{f.responses?.length || f.responseCount || 0} responses</span>
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 6 }}>Created: {f.createdDate}</div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 4, marginTop: 10, flexWrap: 'wrap' }}>
                <button onClick={() => { setEditing(f.id); setPreview(null); }} style={{ fontSize: 11, color: 'var(--brand)', background: 'none', border: '1px solid var(--brand)', borderRadius: 6, padding: '4px 10px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Edit3 size={11} /> Edit
                </button>
                <button onClick={() => { setPreview(f.id); setEditing(null); setPreviewData({}); }} style={{ fontSize: 11, color: '#8b5cf6', background: 'none', border: '1px solid #8b5cf6', borderRadius: 6, padding: '4px 10px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Eye size={11} /> Preview
                </button>
                <button onClick={() => togglePublish(f.id)} style={{ fontSize: 11, color: f.published ? '#f59e0b' : '#10b981', background: 'none', border: `1px solid ${f.published ? '#f59e0b' : '#10b981'}`, borderRadius: 6, padding: '4px 10px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600 }}>
                  {f.published ? 'Unpublish' : 'Publish'}
                </button>
                <button onClick={() => duplicateForm(f.id)} style={{ fontSize: 11, color: 'var(--text3)', background: 'none', border: '1px solid var(--border)', borderRadius: 6, padding: '4px 10px', cursor: 'pointer', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Copy size={11} /> Duplicate
                </button>
                <button onClick={() => deleteForm(f.id)} style={{ fontSize: 11, color: '#ef4444', background: 'none', border: '1px solid #ef4444', borderRadius: 6, padding: '4px 10px', cursor: 'pointer', fontFamily: 'inherit', marginLeft: 'auto' }}>
                  <Trash2 size={11} />
                </button>
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div style={{ ...cardBase, textAlign: 'center', padding: 32, color: 'var(--text3)', fontSize: 13, gridColumn: '1 / -1' }}>
              No forms found. Create your first form!
            </div>
          )}
        </div>
      )}

      {/* Responses Tab */}
      {tab === 'responses' && !editing && !preview && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {filtered.filter(f => (f.responses?.length || 0) > 0).map(f => (
            <div key={f.id} style={cardBase}>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 8 }}>{f.name}</div>
              <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 10 }}>{f.responses?.length || 0} responses collected</div>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                  <thead>
                    <tr>
                      <th style={{ textAlign: 'left', padding: '6px 8px', borderBottom: '2px solid var(--border)', color: 'var(--text2)', fontWeight: 700, fontSize: 11 }}>Date</th>
                      {f.fields.map(field => (
                        <th key={field.id} style={{ textAlign: 'left', padding: '6px 8px', borderBottom: '2px solid var(--border)', color: 'var(--text2)', fontWeight: 700, fontSize: 11, maxWidth: 150 }}>{field.label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(f.responses || []).map(resp => (
                      <tr key={resp.id}>
                        <td style={{ padding: '6px 8px', borderBottom: '1px solid var(--border)', color: 'var(--text3)', whiteSpace: 'nowrap' }}>{resp.date}</td>
                        {f.fields.map(field => {
                          const val = resp.data?.[field.id];
                          const display = Array.isArray(val) ? val.join(', ') : typeof val === 'boolean' ? (val ? 'Yes' : 'No') : val ?? '—';
                          return (
                            <td key={field.id} style={{ padding: '6px 8px', borderBottom: '1px solid var(--border)', color: 'var(--text)', maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {field.type === 'rating' ? '★'.repeat(val || 0) + '☆'.repeat(5 - (val || 0)) : display}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
          {filtered.filter(f => (f.responses?.length || 0) > 0).length === 0 && (
            <div style={{ ...cardBase, textAlign: 'center', padding: 32, color: 'var(--text3)', fontSize: 13 }}>
              No responses yet. Preview and submit a form to see responses here.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
