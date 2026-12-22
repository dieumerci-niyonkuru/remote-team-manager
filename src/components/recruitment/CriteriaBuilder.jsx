// The vacancy's criteria: HR edits a draft, an HR manager approves it as a
// numbered version, and only approved versions are used to assess anyone.
import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowDown, ArrowUp, BadgeCheck, History, Plus, RotateCcw, Save, Sparkles, Trash2 } from 'lucide-react';
import { recruitment as rApi } from '../../services/api';
import errorText from '../../utils/errorText';
import {
  BLUE, CATEGORIES, CATEGORY_LABEL, Chip, DARK, DOC_TYPES, Dialog, Field, LEVELS, Notice, RECORDED, SOFT, Toggle,
  card, ghostBtn, input, muted, primaryBtn, smallBtn, when,
} from './kit';

const LEVEL_TEXT = { certificate: 'certificate', diploma: 'diploma', advanced_diploma: 'advanced diploma',
  bachelor: "bachelor's degree", master: "master's degree", phd: 'doctorate' };
const DOC_TEXT = { cv: 'CV', degree: 'degree or diploma', transcript: 'transcript', certificate: 'certificate',
  experience_letter: 'experience letter', id: 'identity document', other: 'document' };
const either = items => (items.length > 1 ? `${items.slice(0, -1).join(', ')} or ${items[items.length - 1]}` : items[0] || '');
const list = text => (Array.isArray(text) ? text : String(text || '').split(',')).map(s => s.trim()).filter(Boolean);

// The same wording the server uses, so the condition can be read while editing.
export function describe(r) {
  const kws = list(r.keywords);
  const eq = list(r.equivalents);
  let t;
  if (r.category === 'education') {
    t = r.min_level ? `A ${LEVEL_TEXT[r.min_level]} or higher` : 'A qualification';
    if (kws.length) t += ` in ${either(kws)}`;
    if (eq.length) t += `. Also accepted: ${eq.join(', ')}`;
  } else if (r.category === 'experience') {
    const y = Number(r.min_years) || 0;
    t = y ? `At least ${y} year${y === 1 ? '' : 's'} of experience` : 'Work experience';
    if (kws.length) t += ` in ${either(kws)}`;
  } else if (r.category === 'document') {
    t = `A ${DOC_TEXT[r.document_type || 'cv']} is provided`;
  } else if (RECORDED.has(r.category)) {
    const mark = r.pass_mark === '' || r.pass_mark === null || r.pass_mark === undefined ? null : Number(r.pass_mark);
    t = `${r.category === 'interview' ? 'Interview' : 'Assessment'} passed${mark !== null ? ` with at least ${mark}` : ''}, recorded by the hiring team`;
  } else {
    t = `The documents show ${either([r.name || '…', ...kws])}`;
    if (eq.length) t += `. Also accepted: ${eq.join(', ')}`;
  }
  if (r.details) t += `. ${r.details}`;
  return t.endsWith('.') ? t : `${t}.`;
}

const blank = category => ({
  key: '', name: '', category, kind: 'preferred', weight: 10, keywords: '', equivalents: '', min_years: category === 'experience' ? 1 : '',
  min_level: category === 'education' ? 'bachelor' : '', document_type: category === 'document' ? 'cv' : '', pass_mark: '', details: '',
});
const toEdit = r => ({ ...r, keywords: (r.keywords || []).join(', '), equivalents: (r.equivalents || []).join(', '),
  min_years: r.min_years ?? '', pass_mark: r.pass_mark ?? '' });
const toSave = r => ({ ...r, keywords: list(r.keywords), equivalents: list(r.equivalents),
  min_years: r.min_years === '' ? null : r.min_years, pass_mark: r.pass_mark === '' ? null : r.pass_mark });

function RequirementCard({ r, index, count, editable, onChange, onMove, onRemove }) {
  const set = (k, v) => onChange({ ...r, [k]: v });
  const wordsLabel = r.category === 'education' ? 'Field of study (words to look for)'
    : r.category === 'experience' ? 'Experience in (words to look for)' : 'Other words or spellings to look for';
  const showEquivalents = ['education', 'certification', 'skill', 'soft_skill', 'language', 'other'].includes(r.category);
  return (
    <div data-req={index} style={{ ...card, padding: 14, display: 'grid', gap: 10, borderLeft: `3px solid ${r.kind === 'mandatory' ? BLUE : 'var(--border)'}` }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <Field label="Requirement" style={{ flex: '2 1 200px' }}>
          <input style={input} value={r.name} disabled={!editable} onChange={e => set('name', e.target.value)} placeholder="For example: Python" />
        </Field>
        <Field label="Type" style={{ flex: '1 1 170px' }}>
          <select style={input} value={r.category} disabled={!editable} onChange={e => onChange({ ...blank(e.target.value), ...r, category: e.target.value,
            min_level: e.target.value === 'education' ? (r.min_level || 'bachelor') : '', document_type: e.target.value === 'document' ? (r.document_type || 'cv') : '' })}>
            {CATEGORIES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </Field>
        <div style={{ flex: '0 0 auto' }}>
          <span style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--text2)', marginBottom: 5 }}>Needed?</span>
          <div role="radiogroup" aria-label="Must have or nice to have" style={{ display: 'inline-flex', border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden' }}>
            {[['mandatory', 'Must have'], ['preferred', 'Nice to have']].map(([k, l]) => (
              <button key={k} role="radio" aria-checked={r.kind === k} disabled={!editable} onClick={() => set('kind', k)}
                style={{ ...smallBtn, border: 'none', borderRadius: 0, padding: '8px 10px', background: r.kind === k ? BLUE : 'var(--bg2)', color: r.kind === k ? '#fff' : 'var(--text2)' }}>{l}</button>
            ))}
          </div>
        </div>
        <Field label="Weight" style={{ flex: '0 0 76px' }}>
          <input type="number" min={0} max={100} style={input} value={r.weight} disabled={!editable} onChange={e => set('weight', e.target.value === '' ? '' : Number(e.target.value))} />
        </Field>
        {editable && (
          <div style={{ display: 'flex', gap: 4, paddingBottom: 2 }}>
            <button style={smallBtn} disabled={index === 0} onClick={() => onMove(-1)} aria-label="Move up"><ArrowUp size={14} /></button>
            <button style={smallBtn} disabled={index === count - 1} onClick={() => onMove(1)} aria-label="Move down"><ArrowDown size={14} /></button>
            <button style={smallBtn} onClick={onRemove} aria-label={`Remove ${r.name || 'requirement'}`}><Trash2 size={14} /></button>
          </div>
        )}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 8 }}>
        {r.category === 'education' && (
          <Field label="Lowest level accepted">
            <select style={input} value={r.min_level} disabled={!editable} onChange={e => set('min_level', e.target.value)}>
              <option value="">Any level</option>
              {LEVELS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
        )}
        {r.category === 'experience' && (
          <Field label="Minimum years"><input type="number" min={0} max={50} step={0.5} style={input} value={r.min_years} disabled={!editable} onChange={e => set('min_years', e.target.value)} /></Field>
        )}
        {r.category === 'document' && (
          <Field label="Which document">
            <select style={input} value={r.document_type} disabled={!editable} onChange={e => set('document_type', e.target.value)}>
              {DOC_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
        )}
        {RECORDED.has(r.category) && (
          <Field label="Pass mark (optional)" hint="Leave empty to record pass or fail by hand.">
            <input type="number" min={0} style={input} value={r.pass_mark} disabled={!editable} onChange={e => set('pass_mark', e.target.value)} />
          </Field>
        )}
        {!['document', ...RECORDED].includes(r.category) && (
          <Field label={wordsLabel} hint="Separate with commas.">
            <input style={input} value={r.keywords} disabled={!editable} onChange={e => set('keywords', e.target.value)}
              placeholder={r.category === 'education' ? 'Computer Science, Information Technology' : 'PostgreSQL, MySQL'} />
          </Field>
        )}
        {showEquivalents && (
          <Field label="Also accepted (equivalents)" hint="Other qualifications you accept instead. Separate with commas.">
            <input style={input} value={r.equivalents} disabled={!editable} onChange={e => set('equivalents', e.target.value)}
              placeholder={r.category === 'education' ? 'Higher National Diploma in IT, HND' : 'CPA, ACCA'} />
          </Field>
        )}
        <Field label={RECORDED.has(r.category) ? 'What it is' : 'Details (optional)'}>
          <input style={input} value={r.details} disabled={!editable} onChange={e => set('details', e.target.value)}
            placeholder={RECORDED.has(r.category) ? 'For example: written test on accounting, 60 minutes' : ''} />
        </Field>
      </div>
      <div style={{ fontSize: 12.5, color: 'var(--text2)', background: SOFT, borderRadius: 8, padding: '7px 10px' }}>
        <b style={{ color: DARK }}>Condition:</b> {describe(r)}
      </div>
    </div>
  );
}

function Versions({ vid, current }) {
  const [rows, setRows] = useState(null);
  useEffect(() => { rApi.criteriaVersions(vid).then(r => setRows(r.data)).catch(() => setRows([])); }, [vid, current]);
  if (!rows) return null;
  if (!rows.length) return <p style={muted}>No version approved yet.</p>;
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {rows.map(v => (
        <details key={v.number} style={{ ...card, padding: '10px 14px' }} open={v.number === current}>
          <summary style={{ cursor: 'pointer', fontSize: 13.5, fontWeight: 700, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            Version {v.number} {v.number === current && <Chip tone="solid">In use</Chip>}
            <span style={{ ...muted, fontWeight: 500 }}>approved by {v.approved_by || 'someone'} on {when(v.approved_at)} · {v.candidates || 0} candidates assessed with it</span>
          </summary>
          {v.note && <p style={{ fontSize: 13, margin: '8px 0 4px' }}><b>Note:</b> {v.note}</p>}
          <ul style={{ margin: '6px 0', paddingLeft: 18, fontSize: 12.5, color: 'var(--text2)' }}>{v.changes.map((c, i) => <li key={i}>{c}</li>)}</ul>
          <div style={{ display: 'grid', gap: 4, marginTop: 6 }}>
            {v.requirements.map(r => (
              <div key={r.key} style={{ fontSize: 12.5 }}><Chip tone={r.kind === 'mandatory' ? 'solid' : 'muted'}>{r.kind === 'mandatory' ? 'Must' : 'Nice'}</Chip>{' '}
                <b>{r.name}</b> <span style={muted}>({r.weight}) {r.condition}</span></div>
            ))}
          </div>
          <p style={{ ...muted, margin: '6px 0 0' }}>Strong match from {v.settings.shortlist_at}, possible from {v.settings.review_at}.
            AI reads scans: {v.settings.ai?.read_scans ? 'yes' : 'no'}; AI explanations: {v.settings.ai?.summaries ? 'yes' : 'no'}.</p>
        </details>
      ))}
    </div>
  );
}

export default function CriteriaBuilder({ vacancy, reload }) {
  const editable = !!vacancy.can?.vacancy;
  const [reqs, setReqs] = useState(() => vacancy.requirements.map(toEdit));
  const [rules, setRules] = useState({ shortlist_at: vacancy.shortlist_at, review_at: vacancy.review_at, ai: { ...vacancy.ai_settings } });
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState('');
  const [approving, setApproving] = useState(false);
  const [note, setNote] = useState('');
  const [suggestions, setSuggestions] = useState(null);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    setReqs(vacancy.requirements.map(toEdit));
    setRules({ shortlist_at: vacancy.shortlist_at, review_at: vacancy.review_at, ai: { ...vacancy.ai_settings } });
    setDirty(false);
  }, [vacancy]);

  const total = useMemo(() => reqs.reduce((n, r) => n + (Number(r.weight) || 0), 0), [reqs]);
  const change = fn => { setReqs(fn); setDirty(true); };
  const setRule = (k, v) => { setRules(x => ({ ...x, [k]: v })); setDirty(true); };
  const setAi = (k, v) => { setRules(x => ({ ...x, ai: { ...x.ai, [k]: v } })); setDirty(true); };

  const save = async () => {
    setBusy('save');
    try {
      const res = await rApi.saveRequirements(vacancy.id, reqs.map(toSave));
      await rApi.updateVacancy(vacancy.id, { shortlist_at: rules.shortlist_at, review_at: rules.review_at, ai_settings: rules.ai });
      toast.success(res.message || 'Draft saved.');
      await reload();
    } catch (err) {
      toast.error(errorText(err, 'Could not save the criteria.'));
    } finally {
      setBusy('');
    }
  };
  const approve = async () => {
    setBusy('approve');
    try {
      const res = await rApi.approveCriteria(vacancy.id, note);
      toast.success(res.message || 'Approved.');
      setApproving(false);
      setNote('');
      await reload();
    } catch (err) {
      toast.error(errorText(err, 'Could not approve.'));
    } finally {
      setBusy('');
    }
  };
  const discard = async () => {
    if (!window.confirm(`Undo every change since version ${vacancy.approved_version}?`)) return;
    try {
      const res = await rApi.discardDraft(vacancy.id);
      toast.success(res.message);
      await reload();
    } catch (err) {
      toast.error(errorText(err));
    }
  };
  const suggest = async () => {
    setBusy('suggest');
    try {
      const res = await rApi.suggestRequirements(vacancy.id);
      setSuggestions(res.data.map(s => ({ ...s, pick: true })));
    } catch (err) {
      toast.error(errorText(err, 'The AI could not suggest criteria just now.'));
    } finally {
      setBusy('');
    }
  };

  const canApprove = editable && !dirty && vacancy.draft_changed && reqs.length > 0;
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Notice icon={BadgeCheck} action={vacancy.approved_version > 0 && (
        <button style={smallBtn} onClick={() => setShowHistory(s => !s)}><History size={14} /> {showHistory ? 'Hide' : 'Version'} history</button>)}>
        {vacancy.approved_version
          ? <>Candidates are assessed against <b>version {vacancy.approved_version}</b>, approved by {vacancy.approved?.approved_by} on {when(vacancy.approved?.approved_at)}.
            {vacancy.draft_changed ? ' The draft below has changes that are not approved yet.' : ' The draft below matches it.'}</>
          : <>No criteria approved yet. Candidates can be added, but nobody is assessed until an HR manager approves the criteria.</>}
      </Notice>
      {showHistory && <Versions vid={vacancy.id} current={vacancy.approved_version} />}

      {vacancy.draft_changed && vacancy.changes?.length > 0 && !dirty && (
        <div style={{ ...card, padding: 14 }}>
          <b style={{ fontSize: 13.5 }}>Waiting for approval</b>
          <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 13, color: 'var(--text2)' }}>{vacancy.changes.map((c, i) => <li key={i}>{c}</li>)}</ul>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>Requirements</h2>
          <p style={{ ...muted, margin: '2px 0 0' }}>Must-haves are reported on their own and never hidden in the score. Weights decide how much each counts
            {' '}(now {total}{total !== 100 ? '; they do not need to add up to 100' : ''}).</p>
        </div>
        {editable && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button style={ghostBtn} onClick={suggest} disabled={busy === 'suggest'}><Sparkles size={15} color={BLUE} /> {busy === 'suggest' ? 'Reading the description…' : 'Suggest from the job description'}</button>
            <select style={{ ...ghostBtn, paddingRight: 8 }} value="" aria-label="Add a requirement" onChange={e => { if (e.target.value) change(rs => [...rs, blank(e.target.value)]); }}>
              <option value="">+ Add a requirement…</option>
              {CATEGORIES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </div>
        )}
      </div>

      {reqs.length === 0 ? (
        <div style={{ ...card, padding: 24, textAlign: 'center', ...muted }}>No requirements yet. Add what this job needs: qualifications, experience, skills, certifications, languages, documents, tests and interviews.</div>
      ) : reqs.map((r, i) => (
        <RequirementCard key={r.key || `new-${i}`} r={r} index={i} count={reqs.length} editable={editable}
          onChange={nr => change(rs => rs.map((x, j) => (j === i ? nr : x)))}
          onMove={d => change(rs => { const out = [...rs]; [out[i], out[i + d]] = [out[i + d], out[i]]; return out; })}
          onRemove={() => change(rs => rs.filter((_, j) => j !== i))} />
      ))}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
        <section style={{ ...card, padding: 14 }}>
          <h3 style={{ margin: '0 0 8px', fontSize: 14 }}>Score bands</h3>
          <div style={{ display: 'flex', gap: 10 }}>
            <Field label="Strong match from"><input type="number" min={0} max={100} style={input} value={rules.shortlist_at} disabled={!editable} onChange={e => setRule('shortlist_at', Number(e.target.value))} /></Field>
            <Field label="Possible match from"><input type="number" min={0} max={100} style={input} value={rules.review_at} disabled={!editable} onChange={e => setRule('review_at', Number(e.target.value))} /></Field>
          </div>
          <p style={{ ...muted, margin: '8px 0 0' }}>Bands only sort the list. Anyone missing a must-have is shown as such, whatever their score.</p>
        </section>
        <section style={{ ...card, padding: 14, display: 'grid', gap: 10 }}>
          <h3 style={{ margin: 0, fontSize: 14 }}>What the AI may do for this vacancy</h3>
          <label style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 13 }}><Toggle checked={!!rules.ai.read_scans} disabled={!editable} onChange={v => setAi('read_scans', v)} label="AI reads scans" /> Read scanned documents and photos</label>
          <label style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 13 }}><Toggle checked={!!rules.ai.summaries} disabled={!editable} onChange={v => setAi('summaries', v)} label="AI explanations" /> Explain each candidate's results in plain words</label>
          <Field label="Instructions for the AI (optional)" hint="For example: “Treat an HND as a diploma.” The AI never recommends hiring or rejecting.">
            <textarea style={{ ...input, minHeight: 60, resize: 'vertical' }} value={rules.ai.guidance || ''} disabled={!editable} onChange={e => setAi('guidance', e.target.value)} />
          </Field>
        </section>
      </div>

      {editable && (
        <div style={{ position: 'sticky', bottom: 0, background: 'var(--bg)', padding: '10px 0', display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap', borderTop: '1px solid var(--border)' }}>
          {vacancy.approved_version > 0 && vacancy.draft_changed && !dirty && <button style={ghostBtn} onClick={discard}><RotateCcw size={15} /> Undo changes</button>}
          <button style={dirty ? primaryBtn : ghostBtn} onClick={save} disabled={!dirty || busy === 'save'}><Save size={15} /> {busy === 'save' ? 'Saving…' : dirty ? 'Save draft' : 'Draft saved'}</button>
          <button style={canApprove ? primaryBtn : ghostBtn} disabled={!canApprove} onClick={() => setApproving(true)}
            title={dirty ? 'Save the draft first' : !vacancy.draft_changed ? 'Nothing new to approve' : ''}>
            <BadgeCheck size={15} /> Approve as version {vacancy.approved_version + 1}
          </button>
        </div>
      )}

      {approving && (
        <Dialog title={`Approve criteria version ${vacancy.approved_version + 1}`} onClose={() => setApproving(false)}
          footer={<><button style={ghostBtn} onClick={() => setApproving(false)}>Cancel</button>
            <button style={primaryBtn} onClick={approve} disabled={busy === 'approve'}>{busy === 'approve' ? 'Approving…' : 'Approve and re-check candidates'}</button></>}>
          <p style={{ fontSize: 13.5, margin: '0 0 8px' }}>What changes:</p>
          <ul style={{ margin: '0 0 12px', paddingLeft: 18, fontSize: 13, color: 'var(--text2)' }}>{(vacancy.changes || []).map((c, i) => <li key={i}>{c}</li>)}</ul>
          <Field label="Note for the record (optional)"><input style={input} value={note} onChange={e => setNote(e.target.value)} placeholder="For example: agreed with the head of IT" /></Field>
          <p style={{ ...muted, margin: '10px 0 0' }}>Every candidate still in progress is checked again against this version. Candidates already selected, hired or rejected keep the assessment their decision was based on.</p>
        </Dialog>
      )}

      {suggestions && (
        <Dialog title="Suggested from the job description" width={620} onClose={() => setSuggestions(null)}
          footer={<><button style={ghostBtn} onClick={() => setSuggestions(null)}>Cancel</button>
            <button style={primaryBtn} onClick={() => { change(rs => [...rs, ...suggestions.filter(s => s.pick).map(({ pick, key, ...s }) => toEdit({ ...s, key: '' }))]); setSuggestions(null); }}>
              <Plus size={15} /> Add the ones ticked</button></>}>
          {suggestions.length === 0 ? <p style={muted}>The AI found nothing it could turn into criteria.</p> : (
            <div style={{ display: 'grid', gap: 8 }}>
              <p style={{ ...muted, margin: 0 }}>Check each one: the AI only reads the description. Nothing is saved until you save the draft.</p>
              {suggestions.map((s, i) => (
                <label key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 13, cursor: 'pointer' }}>
                  <input type="checkbox" checked={s.pick} onChange={() => setSuggestions(ss => ss.map((x, j) => (j === i ? { ...x, pick: !x.pick } : x)))} style={{ marginTop: 3 }} />
                  <span><b>{s.name}</b> <Chip tone={s.kind === 'mandatory' ? 'solid' : 'muted'}>{s.kind === 'mandatory' ? 'Must' : 'Nice'}</Chip>{' '}
                    <span style={muted}>{CATEGORY_LABEL[s.category]} · weight {s.weight} · {describe(s)}</span></span>
                </label>
              ))}
            </div>
          )}
        </Dialog>
      )}
    </div>
  );
}
