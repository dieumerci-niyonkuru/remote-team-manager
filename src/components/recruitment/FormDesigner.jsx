// The questions on this vacancy's application page. Name, email and phone
// are always asked; the rest is up to the employer, with document uploads
// and questions that only show for certain answers.
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowDown, ArrowUp, ExternalLink, Lock, Plus, Save, Trash2 } from 'lucide-react';
import { recruitment as rApi } from '../../services/api';
import errorText from '../../utils/errorText';
import { BLUE, DOC_TYPES, Field, Notice, SOFT, Toggle, card, ghostBtn, input, muted, primaryBtn, smallBtn } from './kit';

const TYPES = [
  ['short_text', 'Short answer'], ['long_text', 'Paragraph'], ['number', 'Number'], ['date', 'Date'],
  ['dropdown', 'Dropdown'], ['checkboxes', 'Checkboxes'], ['yes_no', 'Yes or no'], ['link', 'Link'], ['file', 'Document upload'],
];
const CHOICES = new Set(['dropdown', 'checkboxes', 'yes_no']);
const optionsOf = f => (f.type === 'yes_no' ? ['Yes', 'No'] : String(f.optionsText || '').split('\n').map(s => s.trim()).filter(Boolean));
const newKey = () => `q_${Math.random().toString(36).slice(2, 8)}`;

export default function FormDesigner({ vacancy, reload }) {
  const editable = !!vacancy.can?.vacancy;
  const toEdit = form => form.map(f => ({ ...f, optionsText: (f.options || []).join('\n') }));
  const [fields, setFields] = useState(() => toEdit(vacancy.form));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => { setFields(toEdit(vacancy.form)); setDirty(false); }, [vacancy]);

  const change = fn => { setFields(fn); setDirty(true); };
  const setField = (i, patch) => change(fs => fs.map((f, j) => (j === i ? { ...f, ...patch } : f)));
  const save = async () => {
    setSaving(true);
    try {
      const res = await rApi.saveForm(vacancy.id, fields.map(({ optionsText, ...f }) => ({ ...f, options: optionsOf({ ...f, optionsText }) })));
      toast.success(res.message || 'Saved.');
      await reload();
    } catch (err) {
      toast.error(errorText(err, 'Could not save the form.'));
    } finally {
      setSaving(false);
    }
  };
  const portalOn = vacancy.channels.includes('portal');
  const link = `${window.location.origin}/apply/${vacancy.apply_token}`;

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <Notice icon={ExternalLink} action={portalOn && <a href={link} target="_blank" rel="noreferrer" style={{ ...smallBtn, textDecoration: 'none' }}><ExternalLink size={13} /> Open the page</a>}>
        {portalOn ? 'Candidates fill in this form on the application page. Their answers are read along with their documents.'
          : 'The application page is turned off. Turn it on under Channels to take applications with this form.'}
      </Notice>
      <section style={{ ...card, padding: 14, display: 'grid', gap: 6 }}>
        <b style={{ fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 6 }}><Lock size={14} color={BLUE} /> Always asked</b>
        <p style={{ ...muted, margin: 0 }}>Full name · Email address · Phone number</p>
      </section>
      {fields.map((f, i) => {
        const earlier = fields.slice(0, i).filter(p => CHOICES.has(p.type));
        const parent = earlier.find(p => p.key === f.show_if?.field);
        return (
          <section key={f.key} data-question={i} style={{ ...card, padding: 14, display: 'grid', gap: 10 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
              <Field label={`Question ${i + 1}`} style={{ flex: '2 1 240px' }}>
                <input style={input} value={f.label} disabled={!editable} onChange={e => setField(i, { label: e.target.value })} placeholder="What do you want to ask?" />
              </Field>
              <Field label="Answer" style={{ flex: '1 1 160px' }}>
                <select style={input} value={f.type} disabled={!editable} onChange={e => setField(i, { type: e.target.value, doc_type: e.target.value === 'file' ? (f.doc_type || 'other') : '' })}>
                  {TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </Field>
              <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, paddingBottom: 8 }}>
                <Toggle checked={!!f.required} disabled={!editable} onChange={v => setField(i, { required: v })} label="Required" /> Required
              </label>
              {editable && (
                <div style={{ display: 'flex', gap: 4, paddingBottom: 4 }}>
                  <button style={smallBtn} disabled={i === 0} aria-label="Move up" onClick={() => change(fs => { const o = [...fs]; [o[i - 1], o[i]] = [o[i], o[i - 1]]; return o; })}><ArrowUp size={14} /></button>
                  <button style={smallBtn} disabled={i === fields.length - 1} aria-label="Move down" onClick={() => change(fs => { const o = [...fs]; [o[i + 1], o[i]] = [o[i], o[i + 1]]; return o; })}><ArrowDown size={14} /></button>
                  <button style={smallBtn} aria-label="Remove question" onClick={() => change(fs => fs.filter((_, j) => j !== i).map(x => (x.show_if?.field === f.key ? { ...x, show_if: null } : x)))}><Trash2 size={14} /></button>
                </div>
              )}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8 }}>
              <Field label="Help text (optional)"><input style={input} value={f.help || ''} disabled={!editable} onChange={e => setField(i, { help: e.target.value })} /></Field>
              {(f.type === 'dropdown' || f.type === 'checkboxes') && (
                <Field label="Choices" hint="One per line.">
                  <textarea style={{ ...input, minHeight: 74, resize: 'vertical' }} value={f.optionsText || ''} disabled={!editable} onChange={e => setField(i, { optionsText: e.target.value })} />
                </Field>
              )}
              {f.type === 'file' && (
                <Field label="Document type" hint="Lets criteria such as “degree provided” find it.">
                  <select style={input} value={f.doc_type || 'other'} disabled={!editable} onChange={e => setField(i, { doc_type: e.target.value })}>
                    {DOC_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                </Field>
              )}
              <Field label="Show this question" hint={earlier.length ? '' : 'Add a dropdown, checkbox or yes/no question above it to make this depend on the answer.'}>
                <div style={{ display: 'flex', gap: 6 }}>
                  <select style={input} value={f.show_if?.field || ''} disabled={!editable || !earlier.length}
                    onChange={e => { const p = earlier.find(x => x.key === e.target.value); setField(i, { show_if: p ? { field: p.key, value: optionsOf(p)[0] || '' } : null }); }}>
                    <option value="">Always</option>
                    {earlier.map(p => <option key={p.key} value={p.key}>Only when “{p.label || 'question'}” is…</option>)}
                  </select>
                  {parent && (
                    <select style={input} value={f.show_if.value} disabled={!editable} onChange={e => setField(i, { show_if: { ...f.show_if, value: e.target.value } })} aria-label="Answer that shows it">
                      {optionsOf(parent).map(o => <option key={o}>{o}</option>)}
                    </select>
                  )}
                </div>
              </Field>
            </div>
            {f.show_if && parent && <div style={{ fontSize: 12, color: 'var(--text2)', background: SOFT, borderRadius: 8, padding: '6px 10px' }}>Shown only when the answer to “{parent.label}” is <b>{f.show_if.value}</b>.</div>}
          </section>
        );
      })}
      {editable && (
        <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <button style={ghostBtn} onClick={() => change(fs => [...fs, { key: newKey(), label: '', type: 'short_text', required: false, help: '', options: [], optionsText: '', doc_type: '', show_if: null }])}>
            <Plus size={15} /> Add a question</button>
          <button style={dirty ? primaryBtn : ghostBtn} disabled={!dirty || saving} onClick={save}><Save size={15} /> {saving ? 'Saving…' : dirty ? 'Save form' : 'Form saved'}</button>
        </div>
      )}
    </div>
  );
}
