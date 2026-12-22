// One candidate, explained requirement by requirement: the employer's
// condition, the evidence and where it is, the result, what is missing, the
// verification status, the AI's explanation and the reviewers' comments.
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertTriangle, ArrowLeft, BadgeCheck, ClipboardList, Copy, Download, FileText, Flag, FolderOpen, Gavel, Mail,
  MessageSquare, MessagesSquare, Phone, RefreshCw, ShieldCheck, Sparkles, StickyNote, History,
} from 'lucide-react';
import { recruitment as rApi } from '../services/api';
import { useStore } from '../store';
import errorText from '../utils/errorText';
import LoadingSpinner from '../components/common/LoadingSpinner';
import {
  BLUE, BandChip, CATEGORY_LABEL, Chip, DARK, DOC_LABEL, Dialog, Field, LEVELS, LEVEL_LABEL, MustHaves, Notice,
  RECORDED, RESULT_LABEL, ResultChip, SOFT, STAGES, STAGE_LABEL, ScoreBar, SectionTitle, card, ghostBtn, input, muted,
  primaryBtn, saveBlob, sizeText, smallBtn, type, usePageTitle, when,
} from '../components/recruitment/kit';
import { InterviewsPanel } from '../components/recruitment/Interviews';

const METHODS = [['institution', 'University or school'], ['employer', 'Previous employer'], ['certification_body', 'Certification body'],
  ['identity_provider', 'Identity verification provider'], ['other', 'Other']];
const NEEDS_REASON = new Set(['rejected', 'selected', 'hired']);
const row = { display: 'grid', gridTemplateColumns: 'minmax(104px, 150px) minmax(0, 1fr)', gap: 14, fontSize: 13.5, lineHeight: 1.6, padding: '10px 0', borderTop: '1px solid var(--border)' };
const rowLabel = { fontSize: 12.5, fontWeight: 600, color: 'var(--text3)', lineHeight: 1.6 };
const panel = { ...card, padding: 18 };

function Requirement({ r, c, onReview, onVerify }) {
  const canResult = RECORDED.has(r.category) ? c.can?.record_result : c.can?.edit_candidate;
  return (
    <article style={{ ...card, padding: '16px 18px 8px', borderLeft: `3px solid ${r.kind === 'mandatory' ? BLUE : 'var(--border)'}` }}>
      <header style={{ display: 'flex', gap: 10, alignItems: 'flex-start', flexWrap: 'wrap', marginBottom: 10 }}>
        <div style={{ flex: '1 1 220px', minWidth: 0 }}>
          <h3 style={{ ...type.title, fontSize: 16 }}>{r.name}</h3>
          <div style={{ ...muted, marginTop: 2 }}>{CATEGORY_LABEL[r.category]} · weight {r.weight}</div>
        </div>
        <span style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <Chip tone={r.kind === 'mandatory' ? 'solid' : 'muted'}>{r.kind === 'mandatory' ? 'Must have' : 'Nice to have'}</Chip>
          <ResultChip status={r.status} />
        </span>
      </header>
      <div style={row}><span style={rowLabel}>Employer's condition</span><span>{r.condition}</span></div>
      <div style={row}><span style={rowLabel}>Evidence</span>
        <div style={{ display: 'grid', gap: 8, minWidth: 0 }}>{r.evidence?.length ? r.evidence.map((e, i) => (
          <div key={i} style={{ display: 'grid', gap: 4 }}>
            {e.snippet ? <blockquote style={{ margin: 0, padding: '6px 10px', borderLeft: `3px solid ${BLUE}`, background: SOFT, borderRadius: '0 8px 8px 0', fontSize: 13.5, lineHeight: 1.55 }}>“{e.snippet}”</blockquote> : null}
            <span style={{ ...muted, display: 'inline-flex', alignItems: 'center', gap: 5 }}><FileText size={13} style={{ flexShrink: 0 }} /> {e.snippet ? 'From ' : ''}<b style={{ fontWeight: 600, color: 'var(--text2)' }}>{e.document}</b></span>
          </div>)) : <span style={muted}>{r.note}</span>}
          {r.evidence?.length > 0 && <span style={{ fontSize: 13, color: 'var(--text2)' }}>{r.note}</span>}
        </div>
      </div>
      <div style={row}><span style={rowLabel}>Result</span>
        <span>{RESULT_LABEL[r.status]}{r.reviewed && RECORDED.has(r.category) ? <span style={muted}> (recorded by the hiring team)</span>
          : r.reviewed && r.rule_status !== r.status ? <span style={muted}> (set by the hiring team; the automatic check said “{RESULT_LABEL[r.rule_status]}”)</span> : null}</span>
      </div>
      {r.missing && <div style={row}><span style={rowLabel}>Missing</span><span>{r.missing}</span></div>}
      <div style={row}><span style={rowLabel}>Verification</span>
        <span style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {r.verification ? <Chip tone={r.verification.status === 'verified' ? 'solid' : r.verification.status === 'pending' ? 'muted' : 'outline'} icon={ShieldCheck}>{r.verification.status_label}</Chip>
            : <span style={muted}>Not verified{['education', 'certification', 'experience'].includes(r.category) ? '. What the documents say is a claim until the source confirms it.' : '.'}</span>}
          {c.can?.verify && !RECORDED.has(r.category) && <button style={smallBtn} onClick={() => onVerify(r)}>Request a check</button>}
        </span>
      </div>
      {r.ai_explanation && <div style={row}><span style={rowLabel}>AI explanation</span><span style={{ display: 'flex', gap: 6 }}><Sparkles size={13} color={BLUE} style={{ flexShrink: 0, marginTop: 3 }} />{r.ai_explanation}</span></div>}
      <div style={row}><span style={rowLabel}>Reviewer</span>
        <span style={{ display: 'flex', gap: 8, alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          {r.review?.comment || r.review?.score != null
            ? <span>{r.review.score != null && <b>Score {r.review.score}. </b>}{r.review.comment} <span style={{ ...muted, fontSize: 12 }}>({r.review.by}{r.review.role ? `, ${r.review.role}` : ''}, {when(r.review.at)})</span></span>
            : <span style={muted}>{RECORDED.has(r.category) ? 'Result not recorded yet.' : 'No comment yet.'}</span>}
          {c.can?.note && <button style={smallBtn} onClick={() => onReview(r, canResult)}><MessageSquare size={13} /> {RECORDED.has(r.category) && canResult ? 'Record result' : 'Review'}</button>}
        </span>
      </div>
    </article>
  );
}

export default function RecruitmentCandidate() {
  const { id } = useParams();
  const { user } = useStore();
  const [c, setC] = useState(null);
  const [stage, setStage] = useState({ stage: '', reason: '' });
  const [review, setReview] = useState(null);
  const [verify, setVerify] = useState(null);
  const [corr, setCorr] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const [questions, setQuestions] = useState(null);
  usePageTitle(c ? c.name : null);

  const load = useCallback(async () => {
    try {
      const data = (await rApi.candidate(id)).data;
      setC(data);
      setStage({ stage: data.stage, reason: '' });
      setCorr({ highest_level: data.corrections?.highest_level || '', years_experience: data.corrections?.years_experience ?? '' });
    } catch (err) {
      toast.error(errorText(err, 'Could not open this candidate.'));
      setC(false);
    }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  if (c === null) return <div style={{ padding: 60, display: 'flex', justifyContent: 'center' }}><LoadingSpinner /></div>;
  if (c === false) return <div style={{ padding: 32 }}><Link to="/recruitment" style={{ color: BLUE }}>Back to AI Candidate Screening</Link></div>;

  const act = async (key, fn, ok) => {
    setBusy(key);
    try {
      const res = await fn();
      if (res?.data && res.data.assessment) setC(res.data);
      if (res?.message || ok) toast.success(res?.message || ok);
      return res;
    } catch (err) {
      toast.error(errorText(err));
      return null;
    } finally {
      setBusy('');
    }
  };
  const saveStage = async () => {
    const res = await act('stage', () => rApi.setStage(c.id, stage.stage, stage.reason), 'Saved.');
    if (res) load();
  };
  const explain = () => act('ai', () => rApi.explain(c.id), 'Explanation written.').then(r => r && load());
  const sendReview = async () => {
    const body = { requirement: review.r.key, comment: review.comment };
    if (review.canResult) {
      if (RECORDED.has(review.r.category) && review.score !== '') body.score = review.score;
      else body.status = review.status;
    }
    const res = await act('review', () => rApi.review(c.id, body), 'Saved.');
    if (res) setReview(null);
  };
  const sendVerify = async () => {
    const res = await act('verify', () => rApi.requestVerification(c.id, verify), 'Recorded.');
    if (res) { setVerify(null); load(); }
  };
  const saveCorrections = async () => {
    const res = await act('corr', () => rApi.updateCandidate(c.id, { corrections: corr }), 'Re-checked.');
    if (res) load();
  };
  const addNote = async () => {
    const res = await act('note', () => rApi.addNote(c.id, note), 'Note added.');
    if (res) { setNote(''); load(); }
  };
  const download = async d => {
    try { saveBlob(await rApi.downloadDocument(d.id), d.name); } catch (err) { toast.error(errorText(err, 'Could not open the file.')); }
  };
  const level = c.corrections?.highest_level || c.claims?.highest_level;
  const years = c.corrections?.years_experience ?? c.claims?.years_experience;

  return (
    <div style={{ padding: '20px clamp(14px, 3vw, 32px)', maxWidth: 1180, margin: '0 auto', display: 'grid', gap: 16 }}>
      <Link to={`/recruitment/vacancies/${c.vacancy}`} style={{ ...muted, fontSize: 13, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 5, textDecoration: 'none' }}><ArrowLeft size={14} /> {c.vacancy_title}</Link>
      <header style={{ display: 'flex', gap: 16, justifyContent: 'space-between', flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div style={{ display: 'grid', gap: 8, minWidth: 0 }}>
          <h1 style={type.page}>{c.name}</h1>
          <div style={{ display: 'flex', gap: '6px 16px', flexWrap: 'wrap', fontSize: 13.5, color: 'var(--text2)' }}>
            {c.email && <a href={`mailto:${c.email}`} style={{ display: 'inline-flex', gap: 6, alignItems: 'center', color: 'inherit', textDecoration: 'none' }}><Mail size={15} /> {c.email}</a>}
            {c.phone && <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><Phone size={15} /> {c.phone}</span>}
            {c.source_label && <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><FolderOpen size={15} /> {c.source_label}</span>}
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <Chip tone="soft">{c.stage_label}</Chip>
            {c.risk_flags?.length > 0 && <Chip tone="outline" icon={Flag}>{c.risk_flags.length} to check</Chip>}
          </div>
        </div>
        <div style={{ ...card, padding: '16px 18px', display: 'grid', gap: 10, minWidth: 280, flex: '0 1 380px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center' }}><span style={{ ...muted, fontSize: 13 }}>Score</span><ScoreBar score={c.score} /></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center' }}><span style={{ ...muted, fontSize: 13 }}>Match</span><BandChip band={c.band} label={c.band_label} /></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center' }}><span style={{ ...muted, fontSize: 13 }}>Must-haves</span><MustHaves value={c.meets_mandatory} awaiting={c.awaiting} /></div>
          <div style={{ ...muted, fontSize: 12, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
            {c.criteria.version ? <>Assessed against criteria <b>version {c.criteria.version}</b>, approved by {c.criteria.approved_by} on {when(c.criteria.approved_at)}
              {c.criteria.version !== c.criteria.current ? ` (version ${c.criteria.current} is now in use; decided candidates keep their assessment)` : ''}.</> : 'Not assessed: the criteria are not approved yet.'}
          </div>
        </div>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 16 }} className="tv-cand">
        <style>{'@media (min-width: 1040px) { .tv-cand { grid-template-columns: minmax(0, 1fr) 340px !important; } }'}</style>
        <main style={{ display: 'grid', gap: 14, alignContent: 'start' }}>
          <section style={panel}>
            <SectionTitle icon={Sparkles} action={c.ai_summaries_on && c.assessment.length > 0 && (
              <button style={smallBtn} onClick={explain} disabled={busy === 'ai'}>{busy === 'ai' ? 'Writing…' : c.ai_summary ? 'Write again' : 'Explain with AI'}</button>
            )}>AI explanation</SectionTitle>
            <p style={{ ...type.body, margin: '10px 0 0' }}>
              {c.ai_summary || (c.ai_summaries_on ? 'Ask the AI to explain the results below in plain words. It only uses the evidence shown here and never recommends hiring or rejecting.'
                : 'AI explanations are turned off in this vacancy’s approved criteria.')}
            </p>
          </section>

          <SectionTitle icon={ClipboardList} style={{ marginTop: 8 }}>Requirement by requirement</SectionTitle>
          {c.assessment.length > 0 && (
            <section style={{ ...panel, order: 99 }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <h2 style={{ ...type.section, display: 'flex', gap: 9, alignItems: 'center' }}><MessagesSquare size={18} color={BLUE} /> Interview questions</h2>
                <span style={{ display: 'flex', gap: 6 }}>
                  {questions?.questions?.length > 0 && <button style={smallBtn} onClick={() => navigator.clipboard?.writeText(questions.questions.map((q, i) => `${i + 1}. ${q.question}`).join('\n')).then(() => toast.success('Copied.'))}><Copy size={13} /> Copy</button>}
                  <button style={smallBtn} disabled={busy === 'iq'} onClick={() => act('iq', () => rApi.interviewQuestions(c.id), '').then(r => r && setQuestions(r.data))}>
                    {busy === 'iq' ? 'Preparing…' : questions ? 'Suggest again' : 'Suggest questions'}</button>
                </span>
              </div>
              {!questions ? <p style={{ ...muted, margin: '8px 0 0' }}>Questions aimed at what is missing, what is only claimed so far, and the strongest evidence. The panel chooses what to ask.</p> : (
                <ol style={{ margin: '12px 0 0', paddingLeft: 22, display: 'grid', gap: 12, fontSize: 14, lineHeight: 1.55 }}>
                  {questions.questions.map((q, i) => <li key={i}>{q.question}<div style={{ ...muted, marginTop: 2 }}>Why: {q.why}</div></li>)}
                  <li style={{ listStyle: 'none', marginLeft: -22, ...muted, fontSize: 12 }}>{questions.source === 'ai' ? 'Written by AI from the assessment above.' : 'Built from the assessment above.'}</li>
                </ol>
              )}
            </section>
          )}
          {c.assessment.length === 0 ? <Notice>No assessment yet{c.criteria.version ? '' : ': an HR manager has to approve this vacancy’s criteria first'}.</Notice>
            : c.assessment.map(r => (
              <Requirement key={r.key} r={r} c={c}
                onReview={(req, canResult) => setReview({ r: req, canResult, comment: '', status: req.reviewed ? req.status : '', score: '' })}
                onVerify={req => setVerify({ requirement: req.key, claim: req.evidence?.[0]?.snippet?.slice(0, 200) || req.name, method: req.category === 'experience' ? 'employer' : 'institution', contact: '', document: req.evidence?.[0]?.document_id || '' })} />
            ))}

          {c.risk_flags?.length > 0 && (
            <section style={panel}>
              <SectionTitle icon={Flag} style={{ marginBottom: 4 }}>Worth a closer look</SectionTitle>
              <p style={{ ...muted, margin: '0 0 10px' }}>None of these proves anything on its own. Only a recorded verification says whether a document is genuine.</p>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, lineHeight: 1.55, display: 'grid', gap: 6 }}>{c.risk_flags.map((f, i) => <li key={i}>{f.message}</li>)}</ul>
            </section>
          )}

          {c.answer_sheet?.length > 0 && (
            <section style={panel}>
              <SectionTitle icon={ClipboardList} style={{ marginBottom: 4 }}>Application answers</SectionTitle>
              <p style={{ ...muted, margin: '0 0 6px' }}>Everything {c.name.split(' ')[0]} answered{c.source === 'portal' ? ' on the application page' : ''}, in the form’s order.</p>
              {c.answer_sheet.map(a => (
                <div key={a.key} style={{ padding: '11px 0', borderTop: '1px solid var(--border)', display: 'grid', gap: 4 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text2)' }}>{a.label}</span>
                  {a.state === 'answered' ? (a.documents?.length ? (
                    <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {a.documents.map(d => <button key={d.id} style={{ ...smallBtn, fontSize: 12.5 }} onClick={() => download(d)}><FileText size={13} /> {d.name}</button>)}
                    </span>
                  ) : <span style={{ fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{a.type === 'link' && /^https?:\/\//i.test(a.value) ? <a href={a.value} target="_blank" rel="noreferrer noopener" style={{ color: BLUE }}>{a.value}</a> : a.value}</span>)
                    : <span style={{ ...muted, fontSize: 13 }}>{a.state === 'not_asked' ? 'Not asked: an earlier answer skipped this question.' : 'No answer.'}</span>}
                </div>
              ))}
            </section>
          )}

          <section style={panel}>
            <SectionTitle icon={FileText} style={{ marginBottom: 6 }}>Documents</SectionTitle>
            {c.documents.map(d => (
              <div key={d.id} style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '10px 0', borderTop: '1px solid var(--border)', flexWrap: 'wrap' }}>
                <FileText size={17} color={DARK} />
                <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis' }}>{d.name}</div>
                  <div style={{ ...muted, fontSize: 12 }}>{DOC_LABEL[d.doc_type] || 'Document'} · {d.status === 'read' ? (d.text_source === 'ai_scan' ? 'Read by AI from a scan' : 'Read') : d.note || d.status}{d.size ? ` · ${sizeText(d.size)}` : ''}</div>
                </div>
                {d.downloadable && <button style={smallBtn} onClick={() => download(d)}><Download size={13} /> Open</button>}
                {d.downloadable && c.can?.edit_candidate && <button style={smallBtn} disabled={busy === `re${d.id}`} onClick={() => act(`re${d.id}`, () => rApi.rereadDocument(d.id), 'Read again.').then(r => r && load())}><RefreshCw size={13} /> Read again</button>}
                {c.can?.edit_candidate && c.others.length > 0 && d.doc_type !== 'form' && (
                  <select style={{ ...input, width: 'auto', padding: '5px 8px', fontSize: 12 }} value="" aria-label={`Move ${d.name} to another candidate`}
                    onChange={e => e.target.value && act('move', () => rApi.moveDocument(d.id, Number(e.target.value)), 'Moved.').then(r => r && load())}>
                    <option value="">Belongs to someone else…</option>
                    {c.others.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
                  </select>
                )}
              </div>
            ))}
          </section>
        </main>

        <aside style={{ display: 'grid', gap: 14, alignContent: 'start' }}>
          <section style={{ ...panel, display: 'grid', gap: 12 }}>
            <SectionTitle icon={Gavel}>Decision</SectionTitle>
            <p style={{ ...muted, margin: 0 }}>You decide. The AI never shortlists, rejects or hires anyone on its own, and a score is never a reason by itself.</p>
            {c.can?.move ? (
              <>
                <select style={input} value={stage.stage} onChange={e => setStage(s => ({ ...s, stage: e.target.value }))} aria-label="Stage">
                  {STAGES.filter(([k]) => k !== 'processing').map(([k, l]) => <option key={k} value={k} disabled={['selected', 'hired'].includes(k) && !c.can?.decide}>{l}</option>)}
                </select>
                {(NEEDS_REASON.has(stage.stage) || stage.stage !== c.stage) && (
                  <textarea style={{ ...input, minHeight: 70 }} value={stage.reason} onChange={e => setStage(s => ({ ...s, reason: e.target.value }))}
                    placeholder={NEEDS_REASON.has(stage.stage) ? 'The reason for this decision (kept with the record)' : 'Note (optional)'} aria-label="Reason" />
                )}
                <button style={primaryBtn} disabled={stage.stage === c.stage || busy === 'stage'} onClick={saveStage}>Save</button>
              </>
            ) : <span style={{ fontSize: 13.5 }}>{STAGE_LABEL[c.stage]}</span>}
            {c.decision_reason && <div style={{ fontSize: 13, lineHeight: 1.55 }}><b>Last decision reason:</b> {c.decision_reason}</div>}
          </section>

          <InterviewsPanel c={c} reload={load} meId={user?.id} />

          <section style={{ ...panel, display: 'grid', gap: 10 }}>
            <SectionTitle icon={FileText}>What the documents say</SectionTitle>
            <Chip tone="muted" style={{ justifySelf: 'start' }} icon={AlertTriangle}>Claims, not verified</Chip>
            <div style={{ fontSize: 13.5 }}>Highest qualification: <b>{LEVEL_LABEL[level] || 'not found'}</b>{c.corrections?.highest_level ? ' (corrected by HR)' : ''}</div>
            <div style={{ fontSize: 13.5 }}>Experience: <b>{years != null ? `about ${years} years` : 'not found'}</b>{c.corrections?.years_experience != null ? ' (corrected by HR)' : ''}</div>
            {c.claims?.level_evidence?.snippet && <blockquote style={{ margin: 0, padding: '6px 10px', borderLeft: `3px solid ${BLUE}`, background: SOFT, borderRadius: '0 8px 8px 0', fontSize: 12.5, lineHeight: 1.55, color: 'var(--text2)' }}>“{c.claims.level_evidence.snippet}”</blockquote>}
            {c.claims?.level_evidence?.recognised && !c.corrections?.highest_level && <div style={{ fontSize: 12.5, lineHeight: 1.5, background: SOFT, borderRadius: 8, padding: '8px 10px' }}><b>Recognised as:</b> {c.claims.level_evidence.recognised}</div>}
            {c.can?.edit_candidate && corr && (
              <details>
                <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 600, color: BLUE }}>Correct what was read</summary>
                <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
                  <Field label="Highest qualification"><select style={input} value={corr.highest_level} onChange={e => setCorr(x => ({ ...x, highest_level: e.target.value }))}><option value="">As read from the documents</option>{LEVELS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
                  <Field label="Years of experience"><input type="number" min={0} max={60} step={0.5} style={input} value={corr.years_experience} onChange={e => setCorr(x => ({ ...x, years_experience: e.target.value }))} placeholder="As read from the documents" /></Field>
                  <button style={ghostBtn} disabled={busy === 'corr'} onClick={saveCorrections}>Save and re-check</button>
                </div>
              </details>
            )}
          </section>

          {c.verifications.length > 0 && (
            <section style={{ ...panel, display: 'grid', gap: 10 }}>
              <SectionTitle icon={ShieldCheck}>Verification</SectionTitle>
              {c.verifications.map(v => (
                <div key={v.id} style={{ fontSize: 13, lineHeight: 1.5, borderTop: '1px solid var(--border)', paddingTop: 8 }}>
                  <div><b>{v.claim}</b></div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginTop: 3 }}><Chip tone={v.status === 'verified' ? 'solid' : v.status === 'pending' ? 'muted' : 'outline'}>{v.status_label}</Chip><span style={muted}>{v.method_label}</span></div>
                  {v.result_note && <div style={{ marginTop: 3 }}>{v.result_note}</div>}
                </div>
              ))}
            </section>
          )}

          <section style={{ ...panel, display: 'grid', gap: 10 }}>
            <SectionTitle icon={StickyNote}>Notes</SectionTitle>
            {c.can?.note && (
              <>
                <textarea style={{ ...input, minHeight: 60 }} value={note} onChange={e => setNote(e.target.value)} placeholder="Only the hiring team sees notes" aria-label="New note" />
                <button style={ghostBtn} disabled={!note.trim() || busy === 'note'} onClick={addNote}>Add note</button>
              </>
            )}
            {c.notes.map(n => <div key={n.id} style={{ fontSize: 13, lineHeight: 1.55, borderTop: '1px solid var(--border)', paddingTop: 8 }}>{n.text}<div style={{ ...muted, fontSize: 11.5 }}>{n.author} · {when(n.created_at)}</div></div>)}
          </section>

          <section style={panel}>
            <SectionTitle icon={History} style={{ marginBottom: 8 }}>History</SectionTitle>
            {c.assessment_history?.length > 1 && (
              <div style={{ marginBottom: 8 }}>
                {c.assessment_history.map((h, i) => <div key={i} style={{ fontSize: 12 }}><BadgeCheck size={12} color={BLUE} /> Version {h.version}: score {h.score ?? '–'} · {h.band.replace('_', ' ')} <span style={muted}>({when(h.at)})</span></div>)}
              </div>
            )}
            {c.events.map(e => <div key={e.id} style={{ fontSize: 13, lineHeight: 1.5, borderTop: '1px solid var(--border)', padding: '8px 0' }}>{e.detail}<div style={{ ...muted, fontSize: 11.5 }}>{e.actor || 'Applicant or system'} · {when(e.created_at)}</div></div>)}
          </section>
        </aside>
      </div>

      {review && (
        <Dialog title={`${review.r.name}: ${review.canResult ? (RECORDED.has(review.r.category) ? 'record the result' : 'your review') : 'add a comment'}`} onClose={() => setReview(null)}
          footer={<><button style={ghostBtn} onClick={() => setReview(null)}>Cancel</button><button style={primaryBtn} disabled={busy === 'review'} onClick={sendReview}>Save</button></>}>
          <div style={{ display: 'grid', gap: 10 }}>
            <p style={{ ...muted, margin: 0 }}><b>Condition:</b> {review.r.condition}</p>
            {review.canResult && RECORDED.has(review.r.category) && (
              <Field label="Score (optional)" hint="With a pass mark set, the result follows from the score."><input type="number" style={input} value={review.score} onChange={e => setReview(x => ({ ...x, score: e.target.value }))} /></Field>
            )}
            {review.canResult && (review.score === '' || !RECORDED.has(review.r.category)) && (
              <Field label="Result">
                <select style={input} value={review.status} onChange={e => setReview(x => ({ ...x, status: e.target.value }))}>
                  <option value="">{RECORDED.has(review.r.category) ? 'Not recorded yet' : `Keep the automatic result (${RESULT_LABEL[review.r.rule_status]})`}</option>
                  <option value="meets">Met</option><option value="partial">Partly met</option><option value="missing">Not met</option>
                </select>
              </Field>
            )}
            <Field label="Comment" hint={review.canResult ? 'Needed when you set a result: it stays on the record.' : 'Only the hiring team sees it.'}>
              <textarea style={{ ...input, minHeight: 80 }} value={review.comment} onChange={e => setReview(x => ({ ...x, comment: e.target.value }))} />
            </Field>
          </div>
        </Dialog>
      )}
      {verify && (
        <Dialog title="Request a verification" onClose={() => setVerify(null)}
          footer={<><button style={ghostBtn} onClick={() => setVerify(null)}>Cancel</button><button style={primaryBtn} disabled={busy === 'verify'} onClick={sendVerify}>Record the request</button></>}>
          <div style={{ display: 'grid', gap: 10 }}>
            <Field label="What needs confirming"><input style={input} value={verify.claim} onChange={e => setVerify(x => ({ ...x, claim: e.target.value }))} placeholder="BSc Computer Science, University of Rwanda, 2024" /></Field>
            <Field label="Who will confirm it"><select style={input} value={verify.method} onChange={e => setVerify(x => ({ ...x, method: e.target.value }))}>{METHODS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
            <Field label="Contact (optional)"><input style={input} value={verify.contact} onChange={e => setVerify(x => ({ ...x, contact: e.target.value }))} placeholder="registrar@university.example" /></Field>
            <Field label="Document"><select style={input} value={verify.document} onChange={e => setVerify(x => ({ ...x, document: e.target.value }))}><option value="">None</option>{c.documents.filter(d => d.doc_type !== 'form').map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
            <p style={{ ...muted, margin: 0 }}>Contact the source yourself; record its answer on the Verification tab when it comes back.</p>
          </div>
        </Dialog>
      )}
    </div>
  );
}
