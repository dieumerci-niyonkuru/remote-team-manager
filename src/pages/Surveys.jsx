import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import {
  ArrowDown, ArrowUp, Ban, Check, ClipboardList, Clock, EyeOff, Loader2, Lock, Pencil, Plus, RotateCcw, Send,
  Trash2, Upload, UserRound, Users, X, BarChart3,
} from 'lucide-react';
import { useStore } from '../store';
import { surveys as surveysApi, unwrapData } from '../services/api';
import errorText from '../utils/errorText';
import useLinkParam from '../hooks/useLinkParam';
import Avatar from '../components/common/Avatar';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { Modal } from '../components/common/Modal';
import {
  ActionsMenu, BLUE, DARK, RED, SOFT, SOFT_BORDER, Tabs, Toggle, ago, card, chip, closingText, field, ghostBtn, label,
  localInput, primaryBtn, useNow,
} from '../components/ask/common';

const REFRESH_MS = 30000;
// One survey from the server. Not unwrapData: a survey has its own `results`
// field, which unwrapData would take for a page of results and return instead.
const oneSurvey = res => res?.data ?? null;
const MAX_QUESTIONS = 30;
const KINDS = [
  { key: 'rating', label: 'Rating, 1 to 5' },
  { key: 'scale', label: 'Scale, 0 to 10' },
  { key: 'choice', label: 'One choice from a list' },
  { key: 'text', label: 'Written answer' },
];
const ENDS = { rating: ['Low', 'High'], scale: ['Not likely', 'Very likely'] };

const TEMPLATES = [
  { name: 'Weekly pulse', questions: [
    { text: 'How are you feeling about work this week?', kind: 'rating' },
    { text: 'Do you have everything you need to do your best work?', kind: 'rating' },
    { text: 'What is one thing we could improve?', kind: 'text', required: false },
  ] },
  { name: 'Team satisfaction', questions: [
    { text: 'How satisfied are you with how the team communicates?', kind: 'rating' },
    { text: 'How well is your work recognised?', kind: 'rating' },
    { text: 'How would you rate your work-life balance?', kind: 'rating' },
    { text: 'What would make this team better?', kind: 'text', required: false },
  ] },
  { name: 'Manager feedback', questions: [
    { text: 'How clearly does your manager explain what is expected?', kind: 'rating' },
    { text: 'Do you feel supported in growing your career?', kind: 'rating' },
    { text: 'How often do you get useful feedback?', kind: 'choice', choices: ['Weekly', 'Every two weeks', 'Monthly', 'Rarely'] },
    { text: 'Anything else for your manager?', kind: 'text', required: false },
  ] },
  { name: 'Engagement', questions: [
    { text: 'How likely are you to recommend working here to a friend?', kind: 'scale' },
    { text: 'I feel motivated to go above and beyond.', kind: 'rating' },
    { text: 'I see myself working here in two years.', kind: 'rating' },
    { text: 'My work has meaning and purpose.', kind: 'rating' },
    { text: 'What gives you the most energy at work?', kind: 'text', required: false },
  ] },
  { name: 'New hire check-in', questions: [
    { text: 'How clear were the expectations in your first week?', kind: 'rating' },
    { text: 'Did you feel welcomed by the team?', kind: 'rating' },
    { text: 'How helpful were the onboarding documents?', kind: 'rating' },
    { text: 'What was confusing or missing?', kind: 'text', required: false },
  ] },
];

let keySeq = 0;
const draftQuestion = (q = {}) => ({
  key: `q${++keySeq}`, text: q.text || '', kind: q.kind || 'rating',
  choicesText: (q.choices || []).join('\n'), required: q.required !== false,
});

// ─── surveys left in this browser by the old page ─────────────────────

const OLD_KEY = 'rtm-surveys';

function browserSurveys() {
  try {
    const list = JSON.parse(localStorage.getItem(OLD_KEY) || '[]');
    return Array.isArray(list)
      ? list.filter(s => s && !(typeof s.id === 'number' && s.id < 100) && String(s.title || '').trim())
      : [];
  } catch {
    return [];
  }
}

function keepBrowserSurveys(list) {
  try {
    if (list.length) localStorage.setItem(OLD_KEY, JSON.stringify(list));
    else localStorage.removeItem(OLD_KEY);
  } catch { /* storage unavailable */ }
}

function browserSurveyToSurvey(old) {
  const questions = (Array.isArray(old.questions) ? old.questions : []).slice(0, MAX_QUESTIONS).map(q => {
    const text = String(q?.text || '').trim().slice(0, 300);
    const choices = [...new Set((Array.isArray(q?.choices) ? q.choices : []).map(c => String(c).trim()).filter(Boolean))].slice(0, 10);
    let kind = { rating: 'rating', nps: 'scale', choice: 'choice', text: 'text' }[q?.type] || 'text';
    if (kind === 'choice' && choices.length < 2) kind = 'text';
    return { text, kind, choices: kind === 'choice' ? choices : [], required: kind !== 'text' };
  }).filter(q => q.text);
  return {
    title: String(old.title).trim().slice(0, 150),
    anonymous: old.anonymous !== false,
    questions,
    notify: false,
  };
}

// ─── the form for a new survey, or changes to one ─────────────────────

function SurveyForm({ open, onClose, survey, wid, onSaved }) {
  const editing = !!survey;
  const locked = editing && survey.response_count > 0;
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [questions, setQuestions] = useState([draftQuestion()]);
  const [anonymous, setAnonymous] = useState(true);
  const [shareResults, setShareResults] = useState(false);
  const [autoClose, setAutoClose] = useState(false);
  const [closesAt, setClosesAt] = useState('');
  const [notify, setNotify] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setSaving(false);
    const week = localInput(new Date(Date.now() + 7 * 86400000));
    if (survey) {
      setTitle(survey.title);
      setDescription(survey.description || '');
      setQuestions(survey.questions.map(draftQuestion));
      setAnonymous(survey.anonymous);
      setShareResults(survey.share_results);
      setAutoClose(!!survey.closes_at);
      setClosesAt(survey.closes_at ? localInput(new Date(survey.closes_at)) : week);
    } else {
      setTitle(''); setDescription(''); setQuestions([draftQuestion()]);
      setAnonymous(true); setShareResults(false); setAutoClose(false); setClosesAt(week); setNotify(true);
    }
  }, [open, survey]);

  const applyTemplate = (t) => {
    setTitle(t.name);
    setQuestions(t.questions.map(draftQuestion));
  };
  const change = (key, fields) => setQuestions(qs => qs.map(q => (q.key === key ? { ...q, ...fields } : q)));
  const move = (i, by) => setQuestions(qs => {
    const next = [...qs];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    return next;
  });

  const ready = title.trim() && questions.some(q => q.text.trim());

  const submit = async (e) => {
    e?.preventDefault();
    if (!ready || saving) return;
    setSaving(true);
    setError('');
    const closes = autoClose && closesAt ? new Date(closesAt).toISOString() : null;
    const body = { closes_at: closes };
    if (!locked) {
      Object.assign(body, {
        title, description, anonymous, share_results: shareResults,
        questions: questions.filter(q => q.text.trim()).map(q => ({
          text: q.text, kind: q.kind, required: q.required,
          choices: q.kind === 'choice' ? q.choicesText.split('\n').map(c => c.trim()).filter(Boolean) : [],
        })),
      });
    } else if (!shareResults && survey.share_results) {
      body.share_results = false;
    }
    try {
      const res = editing ? await surveysApi.update(survey.id, body) : await surveysApi.create({ ...body, workspace: wid, notify });
      onSaved(oneSurvey(res), res?.message);
      onClose();
    } catch (err) {
      setError(errorText(err, "Couldn't save the survey. Try again."));
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={open} onClose={onClose} title={editing ? 'Change survey' : 'New survey'} size="lg"
      footer={(
        <>
          <button type="button" onClick={onClose} style={ghostBtn}>Cancel</button>
          <button type="submit" form="survey-form" disabled={!ready || saving} data-save-survey
            style={{ ...primaryBtn, opacity: !ready || saving ? 0.55 : 1, cursor: !ready || saving ? 'default' : 'pointer' }}>
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} {editing ? 'Save changes' : 'Send survey'}
          </button>
        </>
      )}>
      <form id="survey-form" onSubmit={submit} style={{ display: 'grid', gap: 16 }}>
        {locked && (
          <div style={{ fontSize: 12.5, color: 'var(--text2)', background: SOFT, border: `1px solid ${SOFT_BORDER}`, borderRadius: 9, padding: '9px 12px', lineHeight: 1.5 }}>
            People have already answered, so the questions stay as they are. You can still change when it closes{survey.share_results ? ', or stop sharing the results' : ''}.
          </div>
        )}
        {!editing && (
          <div>
            <span style={label}>Start from</span>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {TEMPLATES.map(t => (
                <button key={t.name} type="button" onClick={() => applyTemplate(t)} data-template={t.name}
                  style={{ ...ghostBtn, borderRadius: 20, padding: '5px 12px', ...(title === t.name ? { background: SOFT, border: `1px solid ${BLUE}`, color: DARK } : {}) }}>
                  {t.name} <span style={{ color: 'var(--text3)', fontWeight: 500 }}>· {t.questions.length}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        <div>
          <label htmlFor="survey-title" style={label}>Title</label>
          <input id="survey-title" value={title} onChange={e => setTitle(e.target.value)} maxLength={150} disabled={locked}
            placeholder="For example: Weekly pulse" style={field} />
        </div>
        <div>
          <label htmlFor="survey-description" style={label}>What it’s for <span style={{ fontWeight: 500, color: 'var(--text3)' }}>(optional)</span></label>
          <textarea id="survey-description" value={description} onChange={e => setDescription(e.target.value)} maxLength={1000} disabled={locked} rows={2}
            placeholder="Why you’re asking and what you’ll do with the answers" style={{ ...field, resize: 'vertical' }} />
        </div>

        <fieldset style={{ border: 'none', margin: 0, padding: 0 }}>
          <legend style={label}>Questions</legend>
          <div style={{ display: 'grid', gap: 10 }}>
            {questions.map((q, i) => (
              <div key={q.key} data-question-draft style={{ border: '1px solid var(--border)', borderRadius: 11, padding: 12, background: 'var(--bg2)', display: 'grid', gap: 8 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span style={{ fontSize: 12, fontWeight: 800, color: BLUE, width: 18, flexShrink: 0 }}>{i + 1}</span>
                  <input value={q.text} onChange={e => change(q.key, { text: e.target.value })} disabled={locked} maxLength={300}
                    aria-label={`Question ${i + 1}`} placeholder="Write the question" style={field} />
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', paddingLeft: 26 }}>
                  <select value={q.kind} onChange={e => change(q.key, { kind: e.target.value })} disabled={locked} aria-label={`Answer type for question ${i + 1}`}
                    style={{ ...field, width: 'auto', padding: '6px 9px', fontSize: 12.5 }}>
                    {KINDS.map(k => <option key={k.key} value={k.key}>{k.label}</option>)}
                  </select>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--text2)', cursor: locked ? 'default' : 'pointer' }}>
                    <input type="checkbox" checked={q.required} disabled={locked} onChange={e => change(q.key, { required: e.target.checked })} style={{ accentColor: BLUE }} />
                    Needs an answer
                  </label>
                  {!locked && (
                    <span style={{ marginLeft: 'auto', display: 'flex', gap: 2 }}>
                      <button type="button" aria-label={`Move question ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}
                        style={{ ...ghostBtn, padding: 6, border: 'none', background: 'none', opacity: i === 0 ? 0.35 : 1 }}><ArrowUp size={14} /></button>
                      <button type="button" aria-label={`Move question ${i + 1} down`} disabled={i === questions.length - 1} onClick={() => move(i, 1)}
                        style={{ ...ghostBtn, padding: 6, border: 'none', background: 'none', opacity: i === questions.length - 1 ? 0.35 : 1 }}><ArrowDown size={14} /></button>
                      {questions.length > 1 && (
                        <button type="button" aria-label={`Remove question ${i + 1}`} onClick={() => setQuestions(qs => qs.filter(x => x.key !== q.key))}
                          style={{ ...ghostBtn, padding: 6, border: 'none', background: 'none' }}><X size={14} /></button>
                      )}
                    </span>
                  )}
                </div>
                {q.kind === 'choice' && (
                  <div style={{ paddingLeft: 26 }}>
                    <textarea value={q.choicesText} onChange={e => change(q.key, { choicesText: e.target.value })} disabled={locked} rows={3}
                      aria-label={`Choices for question ${i + 1}, one per line`} placeholder={'One choice per line\nFor example: Weekly\nMonthly'}
                      style={{ ...field, resize: 'vertical', fontSize: 12.5 }} />
                  </div>
                )}
              </div>
            ))}
          </div>
          {!locked && questions.length < MAX_QUESTIONS && (
            <button type="button" onClick={() => setQuestions(qs => [...qs, draftQuestion()])} data-add-question
              style={{ ...ghostBtn, marginTop: 10, borderStyle: 'dashed' }}>
              <Plus size={14} /> Add question
            </button>
          )}
        </fieldset>

        <div style={{ display: 'grid', gap: 11, padding: 14, background: 'var(--bg3)', borderRadius: 11, border: '1px solid var(--border)' }}>
          <Toggle checked={anonymous} onChange={setAnonymous} disabled={locked} text="Anonymous"
            hint="Answers are kept apart from names: nobody can see who said what, not even you. Results show once 3 people have answered." />
          <Toggle checked={shareResults} onChange={setShareResults} disabled={locked && !survey.share_results} text="Share the results with everyone"
            hint="Otherwise only you and the workspace owners and managers see them. Others see them after answering, or once it closes." />
          <Toggle checked={autoClose} onChange={setAutoClose} text="Close automatically" />
          {autoClose && (
            <input type="datetime-local" value={closesAt} onChange={e => setClosesAt(e.target.value)} aria-label="Closing time"
              min={localInput(new Date(Date.now() + 120000))} style={{ ...field, maxWidth: 260, marginLeft: 25 }} />
          )}
          {!editing && <Toggle checked={notify} onChange={setNotify} text="Tell everyone in the workspace" hint="They get a notification that opens the survey." />}
        </div>
        {error && <div role="alert" style={{ fontSize: 13, color: RED }}>{error}</div>}
      </form>
    </Modal>
  );
}

// ─── answering ────────────────────────────────────────────────────────

function NumberPicker({ kind, value, onChange, name }) {
  const [low, high] = kind === 'rating' ? [1, 5] : [0, 10];
  const numbers = Array.from({ length: high - low + 1 }, (_, i) => low + i);
  return (
    <div>
      <div role="radiogroup" aria-label={name} style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
        {numbers.map(n => {
          const on = value === n;
          return (
            <button key={n} type="button" role="radio" aria-checked={on} onClick={() => onChange(n)} data-pick={n}
              style={{ width: kind === 'rating' ? 44 : 34, height: 38, borderRadius: 9, fontFamily: 'inherit', fontSize: 14, fontWeight: 700, cursor: 'pointer',
                border: on ? `1.5px solid ${BLUE}` : '1px solid var(--border)', background: on ? BLUE : 'var(--bg2)', color: on ? '#fff' : 'var(--text2)' }}>
              {n}
            </button>
          );
        })}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', maxWidth: kind === 'rating' ? 240 : 420, marginTop: 4, fontSize: 11, color: 'var(--text3)' }}>
        <span>{low} = {ENDS[kind][0]}</span><span>{high} = {ENDS[kind][1]}</span>
      </div>
    </div>
  );
}

function AnswerForm({ survey, onDone }) {
  const [answers, setAnswers] = useState(() => ({ ...(survey.my_answers || {}) }));
  const [missing, setMissing] = useState(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const set = (id, value) => { setAnswers(a => ({ ...a, [id]: value })); if (missing === id) setMissing(null); };

  const send = async () => {
    const gap = survey.questions.find(q => q.required && (answers[q.id] === undefined || answers[q.id] === ''));
    if (gap) {
      setMissing(gap.id);
      document.getElementById(`answer-${gap.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setSending(true);
    setError('');
    try {
      const res = await surveysApi.respond(survey.id, answers);
      onDone(oneSurvey(res), res?.message);
    } catch (err) {
      setError(errorText(err, "Couldn't send your answers. Try again."));
      setSending(false);
    }
  };

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div style={{ display: 'flex', gap: 10, fontSize: 12.5, color: 'var(--text2)', background: SOFT, border: `1px solid ${SOFT_BORDER}`, borderRadius: 10, padding: '10px 12px', lineHeight: 1.55 }}>
        {survey.anonymous ? <Lock size={15} style={{ color: BLUE, flexShrink: 0, marginTop: 2 }} /> : <UserRound size={15} style={{ color: BLUE, flexShrink: 0, marginTop: 2 }} />}
        <span>
          {survey.anonymous
            ? 'Your answers are anonymous: nobody can see who gave them, not even the person who asked. Because they aren’t linked to you, you can’t change them after sending.'
            : `Your name is shown with your answers to ${survey.share_results ? 'everyone who sees the results' : 'the person who asked and the workspace owners and managers'}. You can change them until the survey closes.`}
        </span>
      </div>
      {survey.description && <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text2)', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{survey.description}</p>}
      {survey.questions.map((q, i) => (
        <div key={q.id} id={`answer-${q.id}`} data-answer={i + 1}
          style={{ display: 'grid', gap: 9, padding: missing === q.id ? 10 : 0, margin: missing === q.id ? -10 : 0, borderRadius: 10, border: missing === q.id ? `1.5px solid ${RED}` : '1.5px solid transparent' }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', lineHeight: 1.45 }}>
            <span style={{ color: BLUE, marginRight: 6 }}>{i + 1}.</span>{q.text}
            {!q.required && <span style={{ fontWeight: 500, color: 'var(--text3)', fontSize: 12 }}> (optional)</span>}
          </div>
          {(q.kind === 'rating' || q.kind === 'scale') && (
            <NumberPicker kind={q.kind} value={answers[q.id]} onChange={v => set(q.id, v)} name={q.text} />
          )}
          {q.kind === 'choice' && (
            <div role="radiogroup" aria-label={q.text} style={{ display: 'grid', gap: 6 }}>
              {q.choices.map(c => {
                const on = answers[q.id] === c;
                return (
                  <button key={c} type="button" role="radio" aria-checked={on} onClick={() => set(q.id, c)} data-choice={c}
                    style={{ display: 'flex', alignItems: 'center', gap: 9, textAlign: 'left', padding: '9px 12px', borderRadius: 9, fontFamily: 'inherit', fontSize: 13.5, cursor: 'pointer',
                      border: on ? `1.5px solid ${BLUE}` : '1.5px solid var(--border)', background: on ? SOFT : 'var(--bg2)', color: 'var(--text)', fontWeight: on ? 700 : 500 }}>
                    <span style={{ width: 15, height: 15, borderRadius: '50%', border: `2px solid ${on ? BLUE : 'var(--border)'}`, boxShadow: on ? `inset 0 0 0 3px var(--bg2)` : 'none', background: on ? BLUE : 'transparent', flexShrink: 0 }} />
                    {c}
                  </button>
                );
              })}
            </div>
          )}
          {q.kind === 'text' && (
            <textarea value={answers[q.id] || ''} onChange={e => set(q.id, e.target.value)} rows={3} maxLength={2000} aria-label={q.text}
              placeholder="Your answer" style={{ ...field, resize: 'vertical' }} />
          )}
          {missing === q.id && <span role="alert" style={{ fontSize: 12, color: RED }}>This question needs an answer.</span>}
        </div>
      ))}
      {error && <div role="alert" style={{ fontSize: 13, color: RED }}>{error}</div>}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button type="button" onClick={send} disabled={sending} style={{ ...primaryBtn, padding: '9px 16px' }} data-send-answers>
          {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} {survey.answered ? 'Save my answers' : 'Send answers'}
        </button>
      </div>
    </div>
  );
}

// ─── results ──────────────────────────────────────────────────────────

// Counts for each value of a 1–5 or 0–10 question, as columns on one baseline.
function Spread({ spread, kind }) {
  const max = Math.max(1, ...spread.map(s => s.count));
  return (
    <div>
      <div role="img" aria-label={spread.map(s => `${s.value}: ${s.count}`).join(', ')}
        style={{ display: 'flex', alignItems: 'flex-end', gap: kind === 'rating' ? 10 : 5, height: 96, maxWidth: kind === 'rating' ? 300 : 460 }}>
        {spread.map(s => (
          <div key={s.value} title={`${s.count} ${s.count === 1 ? 'person' : 'people'} chose ${s.value}`}
            style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: '100%', gap: 3 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: s.count ? 'var(--text2)' : 'var(--text3)' }}>{s.count}</span>
            <div style={{ width: '100%', maxWidth: 36, height: s.count ? `${(s.count / max) * 64}px` : 2, minHeight: 2, borderRadius: '4px 4px 0 0', background: s.count ? BLUE : 'var(--border)' }} />
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: kind === 'rating' ? 10 : 5, maxWidth: kind === 'rating' ? 300 : 460, borderTop: '1px solid var(--border)', paddingTop: 4 }}>
        {spread.map(s => <span key={s.value} style={{ flex: 1, textAlign: 'center', fontSize: 11, color: 'var(--text3)' }}>{s.value}</span>)}
      </div>
    </div>
  );
}

function TextAnswers({ answers }) {
  const [all, setAll] = useState(false);
  if (!answers.length) return <p style={{ margin: 0, fontSize: 13, color: 'var(--text3)' }}>No written answers.</p>;
  const shown = all ? answers : answers.slice(0, 6);
  return (
    <div style={{ display: 'grid', gap: 7 }}>
      {shown.map((a, i) => (
        <div key={i} style={{ borderLeft: `3px solid ${SOFT_BORDER}`, padding: '4px 0 4px 11px' }}>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text)', lineHeight: 1.55, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{a.text}</p>
          {a.name && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 4, fontSize: 12, color: 'var(--text3)' }}>
              <Avatar user={{ full_name: a.name, avatar_url: a.avatar }} size={16} /> {a.name}
            </span>
          )}
        </div>
      ))}
      {answers.length > shown.length && (
        <button type="button" onClick={() => setAll(true)} style={{ ...ghostBtn, justifySelf: 'start' }}>Show all {answers.length}</button>
      )}
    </div>
  );
}

function Results({ survey }) {
  if (!survey.results) {
    return (
      <div style={{ display: 'flex', gap: 10, fontSize: 13, color: 'var(--text2)', background: SOFT, border: `1px solid ${SOFT_BORDER}`, borderRadius: 10, padding: '12px 14px', lineHeight: 1.55 }} data-results-note>
        <EyeOff size={16} style={{ color: BLUE, flexShrink: 0, marginTop: 2 }} /> {survey.results_note || 'No results yet.'}
      </div>
    );
  }
  const byId = new Map(survey.results.map(r => [r.id, r]));
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      {survey.respondents?.length > 0 && (
        <div style={{ fontSize: 12.5, color: 'var(--text3)', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          Answered:
          {survey.respondents.map(p => (
            <span key={p.id} style={{ ...chip, gap: 5, padding: '2px 8px 2px 3px' }}>
              <Avatar user={{ full_name: p.name, avatar_url: p.avatar }} size={16} /> {p.name}
            </span>
          ))}
        </div>
      )}
      {survey.questions.map((q, i) => {
        const r = byId.get(q.id);
        if (!r) return null;
        return (
          <section key={q.id} data-result={i + 1} style={{ ...card, padding: 16 }}>
            <h4 style={{ margin: '0 0 10px', fontSize: 14, fontWeight: 700, color: 'var(--text)', lineHeight: 1.45 }}>
              <span style={{ color: BLUE, marginRight: 6 }}>{i + 1}.</span>{q.text}
              <span style={{ fontWeight: 500, color: 'var(--text3)', fontSize: 12 }}> · {r.count} {r.count === 1 ? 'answer' : 'answers'}</span>
            </h4>
            {(q.kind === 'rating' || q.kind === 'scale') && (
              <div style={{ display: 'flex', gap: 24, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                <div style={{ minWidth: 120 }}>
                  {q.kind === 'scale' && r.net !== undefined ? (
                    <>
                      <div style={{ fontSize: 30, fontWeight: 800, color: DARK, lineHeight: 1 }}>{r.net > 0 ? '+' : ''}{r.net}</div>
                      <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 4, lineHeight: 1.45, maxWidth: 190 }}>
                        Net score: the share who gave 9 or 10 ({r.high}) minus the share who gave 0 to 6 ({r.low}). Average {r.average}.
                      </div>
                    </>
                  ) : (
                    <>
                      <div style={{ fontSize: 30, fontWeight: 800, color: DARK, lineHeight: 1 }}>{r.average ?? '–'}<span style={{ fontSize: 14, color: 'var(--text3)', fontWeight: 600 }}> / {q.kind === 'rating' ? 5 : 10}</span></div>
                      <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 4 }}>average</div>
                    </>
                  )}
                </div>
                <div style={{ flex: 1, minWidth: 220 }}><Spread spread={r.spread} kind={q.kind} /></div>
              </div>
            )}
            {q.kind === 'choice' && (
              <div style={{ display: 'grid', gap: 7 }}>
                {r.choices.map(c => {
                  const pct = r.count ? Math.round((c.count / r.count) * 100) : 0;
                  return (
                    <div key={c.text} style={{ display: 'grid', gridTemplateColumns: 'minmax(90px, 30%) 1fr auto', gap: 10, alignItems: 'center' }}>
                      <span style={{ fontSize: 13, color: 'var(--text)', overflowWrap: 'anywhere' }}>{c.text}</span>
                      <div style={{ height: 8, borderRadius: 4, background: 'var(--bg3)', overflow: 'hidden' }}>
                        <div style={{ width: `${pct}%`, height: '100%', borderRadius: 4, background: BLUE }} />
                      </div>
                      <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text2)', minWidth: 64, textAlign: 'right' }}>{pct}% <span style={{ fontWeight: 500, color: 'var(--text3)' }}>({c.count})</span></span>
                    </div>
                  );
                })}
              </div>
            )}
            {q.kind === 'text' && <TextAnswers answers={r.answers || []} />}
            {r.by_person?.length > 0 && (
              <details style={{ marginTop: 10 }}>
                <summary style={{ cursor: 'pointer', fontSize: 12.5, fontWeight: 600, color: BLUE }}>Each person’s answer</summary>
                <div style={{ display: 'grid', gap: 4, marginTop: 8 }}>
                  {r.by_person.map(p => (
                    <div key={p.name} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 13, color: 'var(--text2)' }}>
                      <span>{p.name}</span><strong style={{ color: 'var(--text)' }}>{p.value}</strong>
                    </div>
                  ))}
                </div>
              </details>
            )}
          </section>
        );
      })}
    </div>
  );
}

// Answering or results for one survey, loaded when it opens.
function SurveyDialog({ open, mode, surveyId, onClose, onChanged }) {
  const [survey, setSurvey] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !surveyId) return undefined;
    let live = true;
    setSurvey(null);
    setError('');
    surveysApi.get(surveyId)
      .then(res => { if (live) setSurvey(oneSurvey(res)); })
      .catch(err => { if (live) setError(errorText(err, "Couldn't open the survey.")); });
    return () => { live = false; };
  }, [open, surveyId]);

  const done = (fresh, message) => {
    onChanged(fresh);
    toast.success(message || 'Thank you.');
    onClose();
  };

  return (
    <Modal isOpen={open} onClose={onClose} size="lg" title={survey ? (mode === 'results' ? `Results: ${survey.title}` : survey.title) : (mode === 'results' ? 'Results' : 'Survey')}>
      {error ? <p role="alert" style={{ margin: 0, color: RED, fontSize: 13.5 }}>{error}</p>
        : !survey ? <div style={{ padding: 30, display: 'flex', justifyContent: 'center' }}><LoadingSpinner /></div>
          : mode === 'results' ? <Results survey={survey} />
            : <AnswerForm survey={survey} onDone={done} />}
    </Modal>
  );
}

// ─── one survey in the list ───────────────────────────────────────────

function SurveyCard({ survey, now, highlight, onAnswer, onResults, onEdit, onClose, onReopen, onDelete }) {
  const open = !survey.is_closed;
  const pct = survey.team_size ? Math.min(100, Math.round((survey.response_count / survey.team_size) * 100)) : 0;
  const items = [
    ...(survey.can_edit ? [{ icon: Pencil, label: 'Change survey', onClick: () => onEdit(survey) }] : []),
    ...(open && survey.can_manage ? [{ icon: Ban, label: 'Close survey now', onClick: () => onClose(survey) }] : []),
    ...(!open && survey.can_manage ? [{ icon: RotateCcw, label: 'Reopen survey', onClick: () => onReopen(survey) }] : []),
    ...(survey.can_manage ? [{ icon: Trash2, label: 'Delete survey', danger: true, onClick: () => onDelete(survey) }] : []),
  ];
  return (
    <article id={`survey-${survey.id}`} data-survey={survey.id} aria-label={survey.title}
      style={{ ...card, padding: 'clamp(14px,2vw,20px)', borderColor: highlight ? BLUE : 'var(--border)', boxShadow: highlight ? `0 0 0 3px ${SOFT_BORDER}` : 'none', transition: 'box-shadow .3s, border-color .3s' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        <Avatar user={{ full_name: survey.created_by_name, avatar_url: survey.created_by_avatar }} size={30} />
        <div style={{ flex: 1, minWidth: 0, fontSize: 12.5, color: 'var(--text3)', lineHeight: 1.35 }}>
          <span style={{ fontWeight: 700, color: 'var(--text)' }}>{survey.is_mine ? 'You' : survey.created_by_name}</span> asked · {ago(survey.created_at, now)}
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: open ? 'var(--text3)' : 'var(--text2)' }}>
            {open ? <Clock size={11} /> : <Ban size={11} />} {closingText(survey, now)}
          </div>
        </div>
        <ActionsMenu label="Survey actions" testId="survey" items={items} />
      </header>

      <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 800, color: 'var(--text)', lineHeight: 1.35, overflowWrap: 'anywhere' }}>{survey.title}</h3>
      {survey.description && <p style={{ margin: '5px 0 0', fontSize: 13, color: 'var(--text2)', lineHeight: 1.55, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{survey.description}</p>}

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 9 }}>
        <span style={chip}><ClipboardList size={11} /> {survey.question_count} question{survey.question_count === 1 ? '' : 's'}</span>
        {survey.anonymous ? <span style={chip}><Lock size={11} /> Anonymous</span> : <span style={chip}><UserRound size={11} /> Answers show names</span>}
        {survey.share_results ? <span style={chip}><Users size={11} /> Results shared with everyone</span>
          : <span style={chip}><EyeOff size={11} /> Results for the asker and managers</span>}
      </div>

      <div style={{ marginTop: 13 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text3)', marginBottom: 5 }}>
          <span><strong style={{ color: 'var(--text2)' }}>{survey.response_count}</strong> of {survey.team_size} {survey.team_size === 1 ? 'person' : 'people'} answered</span>
          <span>{pct}%</span>
        </div>
        <div style={{ height: 6, borderRadius: 4, background: 'var(--bg3)', overflow: 'hidden' }}>
          <div style={{ width: `${pct}%`, height: '100%', borderRadius: 4, background: BLUE, transition: 'width .35s' }} />
        </div>
      </div>

      <footer style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 13 }}>
        {open && !survey.answered && (
          <button type="button" onClick={() => onAnswer(survey)} style={primaryBtn} data-answer-survey><Send size={14} /> Answer</button>
        )}
        {survey.can_change_answers && (
          <button type="button" onClick={() => onAnswer(survey)} style={ghostBtn} data-change-answers><Pencil size={14} /> Change my answers</button>
        )}
        {survey.answered && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12.5, color: BLUE, fontWeight: 600 }}><Check size={13} /> You answered</span>}
        {survey.can_see_results && (
          <button type="button" onClick={() => onResults(survey)} style={{ ...ghostBtn, marginLeft: 'auto' }} data-see-results><BarChart3 size={14} /> See results</button>
        )}
      </footer>
    </article>
  );
}

// ─── the page ─────────────────────────────────────────────────────────

const TABS = [
  { key: 'open', label: 'Open' },
  { key: 'todo', label: 'Waiting for my answer' },
  { key: 'closed', label: 'Closed' },
];

export default function Surveys() {
  const { activeWorkspace } = useStore();
  const wid = activeWorkspace?.id;
  const now = useNow(30000);
  const [list, setList] = useState([]);
  const [canAsk, setCanAsk] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [tab, setTab] = useState('open');
  const [form, setForm] = useState(null); // {survey} to change one, {} for a new one
  const [dialog, setDialog] = useState(null); // {id, mode: 'answer' | 'results'}
  const [confirm, setConfirm] = useState(null); // {survey, kind: 'close' | 'delete'}
  const [working, setWorking] = useState(false);
  const [highlight, setHighlight] = useState(null);
  const [oldSurveys, setOldSurveys] = useState(() => browserSurveys());
  const [moving, setMoving] = useState(false);

  // A load that started before a change on this page would bring back an
  // older list; only the newest load counts, and a change made while one is
  // under way starts a fresh one.
  const loadSeq = useRef(0);
  const loadsRunning = useRef(0);
  const load = useCallback(async (quiet = false) => {
    if (!wid) return;
    const ticket = ++loadSeq.current;
    loadsRunning.current += 1;
    if (!quiet) setLoadError('');
    try {
      const res = await surveysApi.list(wid);
      if (ticket !== loadSeq.current) return;
      setList(unwrapData(res) || []);
      setCanAsk(!!res?.meta?.can_ask);
      setLoadError('');
    } catch (err) {
      if (ticket === loadSeq.current && !quiet) setLoadError(errorText(err, "Couldn't load the surveys."));
    } finally {
      loadsRunning.current -= 1;
      setLoading(false);
    }
  }, [wid]);

  const afterChange = useCallback(() => { if (loadsRunning.current) load(true); }, [load]);

  useEffect(() => { setLoading(true); setList([]); load(); }, [load]);

  useEffect(() => {
    if (!wid) return undefined;
    const tick = () => { if (document.visibilityState === 'visible') load(true); };
    const timer = setInterval(tick, REFRESH_MS);
    window.addEventListener('focus', tick);
    return () => { clearInterval(timer); window.removeEventListener('focus', tick); };
  }, [wid, load]);

  const put = (survey) => {
    if (!survey) { load(true); return; }
    setList(ls => (ls.some(s => s.id === survey.id) ? ls.map(s => (s.id === survey.id ? { ...s, ...survey } : s)) : [survey, ...ls]));
    afterChange();
  };

  // /surveys?survey=12 (from a notification): answer it if you haven't, else its results.
  useLinkParam('survey', (value) => {
    const id = Number(value);
    const survey = list.find(s => s.id === id);
    if (!survey) { toast.error('That survey was deleted.'); return; }
    setTab(survey.is_closed ? 'closed' : 'open');
    setHighlight(id);
    setTimeout(() => document.getElementById(`survey-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
    setTimeout(() => setHighlight(h => (h === id ? null : h)), 4000);
    if (!survey.is_closed && !survey.answered) setDialog({ id, mode: 'answer' });
    else if (survey.can_see_results) setDialog({ id, mode: 'results' });
  }, !loading && !!wid);

  const edit = async (survey) => {
    try {
      const res = await surveysApi.get(survey.id);
      setForm({ survey: oneSurvey(res) });
    } catch (err) {
      toast.error(errorText(err, "Couldn't open the survey."));
    }
  };

  const saved = (survey, message) => {
    put(survey);
    setTab(survey.is_closed ? 'closed' : 'open');
    if (message) toast.success(message);
  };

  const reopen = async (survey) => {
    try {
      const res = await surveysApi.reopen(survey.id);
      put(oneSurvey(res));
      setTab('open');
      toast.success(res?.message || 'Survey reopened.');
    } catch (err) {
      toast.error(errorText(err, 'That didn’t work. Try again.'));
    }
  };

  const runConfirm = async () => {
    if (!confirm) return;
    const { survey, kind } = confirm;
    setWorking(true);
    try {
      if (kind === 'delete') {
        const res = await surveysApi.remove(survey.id);
        setList(ls => ls.filter(s => s.id !== survey.id));
        afterChange();
        toast.success(res?.message || 'Survey deleted.');
      } else {
        const res = await surveysApi.close(survey.id);
        put(oneSurvey(res));
        toast.success(res?.message || 'Survey closed.');
      }
      setConfirm(null);
    } catch (err) {
      toast.error(errorText(err, 'That didn’t work. Try again.'));
    } finally {
      setWorking(false);
    }
  };

  const moveOldSurveys = async () => {
    setMoving(true);
    const left = [...oldSurveys];
    const added = [];
    let skipped = 0;
    while (left.length) {
      const body = browserSurveyToSurvey(left[0]);
      if (!body.questions.length) { skipped += 1; left.shift(); continue; }
      try {
        const res = await surveysApi.create({ workspace: wid, ...body });
        const row = oneSurvey(res);
        if (row) added.push(row);
        left.shift();
      } catch (err) {
        toast.error(errorText(err, "Couldn't send every survey. Try again."));
        break;
      }
    }
    keepBrowserSurveys(left);
    setOldSurveys(left);
    setList(ls => [...added, ...ls.filter(s => !added.some(a => a.id === s.id))]);
    afterChange();
    setMoving(false);
    if (!left.length) {
      const n = added.length;
      toast.success(`Sent ${n} survey${n === 1 ? '' : 's'} to the team.${skipped ? ` ${skipped} had no questions and ${skipped === 1 ? 'was' : 'were'} left out.` : ''}`);
      setTab('open');
    }
  };

  const forgetOldSurveys = () => {
    keepBrowserSurveys([]);
    setOldSurveys([]);
    toast.success('Removed from this browser.');
  };

  const counts = useMemo(() => ({
    open: list.filter(s => !s.is_closed).length,
    todo: list.filter(s => !s.is_closed && !s.answered).length,
    closed: list.filter(s => s.is_closed).length,
  }), [list]);

  const shown = useMemo(() => {
    if (tab === 'closed') {
      const end = s => new Date(s.ended_at || s.created_at).getTime();
      return list.filter(s => s.is_closed).sort((a, b) => end(b) - end(a));
    }
    const open = list.filter(s => !s.is_closed && (tab === 'open' || !s.answered));
    const closes = s => (s.closes_at ? new Date(s.closes_at).getTime() : Infinity);
    return open.sort((a, b) => closes(a) - closes(b) || new Date(b.created_at) - new Date(a.created_at));
  }, [list, tab]);

  if (!wid) {
    return (
      <div className="p-4 md:p-6" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
        <div style={{ ...card, padding: 32, textAlign: 'center', color: 'var(--text3)' }}>Choose a workspace to see its surveys.</div>
      </div>
    );
  }

  const empty = {
    open: canAsk ? 'No open surveys. Ask the team how things are going.' : 'No open surveys right now.',
    todo: 'You’ve answered every open survey.',
    closed: 'No closed surveys yet.',
  }[tab];

  return (
    <div className="p-4 md:p-6" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ maxWidth: 860, margin: '0 auto', display: 'grid', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <h1 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 10, fontSize: 22, fontWeight: 800, color: 'var(--text)' }}>
              <ClipboardList size={22} style={{ color: BLUE }} /> Surveys
            </h1>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text3)' }}>
              Ask {activeWorkspace?.name || 'the team'} several questions at once. Answers are anonymous unless you choose otherwise.
            </p>
          </div>
          {canAsk && (
            <button type="button" onClick={() => setForm({})} style={{ ...primaryBtn, padding: '9px 14px' }} data-new-survey>
              <Plus size={15} /> New survey
            </button>
          )}
        </div>

        {oldSurveys.length > 0 && (
          <div data-old-surveys style={{ ...card, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', borderColor: SOFT_BORDER, background: 'rgba(25,118,210,0.05)' }}>
            <ClipboardList size={18} style={{ color: BLUE, flexShrink: 0 }} />
            <span style={{ flex: 1, minWidth: 220, fontSize: 13, color: 'var(--text2)', lineHeight: 1.5 }}>
              <strong style={{ color: 'var(--text)' }}>{oldSurveys.length} survey{oldSurveys.length === 1 ? ' is' : 's are'} only saved in this browser</strong>, so nobody else can answer {oldSurveys.length === 1 ? 'it' : 'them'}.
              {canAsk ? ' Send them to the team to collect answers. Answers given here aren’t carried over.' : ' Only members can send surveys, so ask one to send them.'}
            </span>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {canAsk && (
                <button type="button" onClick={moveOldSurveys} disabled={moving} style={primaryBtn} data-move-old>
                  {moving ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />} Send to the team
                </button>
              )}
              <button type="button" onClick={forgetOldSurveys} disabled={moving} style={ghostBtn} data-forget-old>Remove from this browser</button>
            </div>
          </div>
        )}

        <Tabs name="Surveys" tabs={TABS} value={tab} onChange={setTab} counts={counts} />

        {loading ? (
          <div style={{ padding: 40, display: 'flex', justifyContent: 'center' }}><LoadingSpinner /></div>
        ) : loadError ? (
          <div role="alert" style={{ ...card, padding: 24, textAlign: 'center', color: 'var(--text2)' }}>
            <p style={{ margin: '0 0 12px' }}>{loadError}</p>
            <button type="button" onClick={() => { setLoading(true); load(); }} style={ghostBtn}>Try again</button>
          </div>
        ) : shown.length === 0 ? (
          <div style={{ ...card, padding: '40px 20px', textAlign: 'center' }}>
            <ClipboardList size={30} style={{ color: BLUE, opacity: 0.5, display: 'block', margin: '0 auto 10px' }} />
            <p style={{ margin: 0, fontSize: 14, color: 'var(--text2)' }}>{empty}</p>
            {tab === 'open' && canAsk && (
              <button type="button" onClick={() => setForm({})} style={{ ...primaryBtn, marginTop: 14 }}><Plus size={14} /> New survey</button>
            )}
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            {shown.map(survey => (
              <SurveyCard key={survey.id} survey={survey} now={now} highlight={highlight === survey.id}
                onAnswer={s => setDialog({ id: s.id, mode: 'answer' })} onResults={s => setDialog({ id: s.id, mode: 'results' })}
                onEdit={edit} onReopen={reopen}
                onClose={s => setConfirm({ survey: s, kind: 'close' })} onDelete={s => setConfirm({ survey: s, kind: 'delete' })} />
            ))}
          </div>
        )}
      </div>

      <SurveyForm open={!!form} survey={form?.survey || null} wid={wid} onClose={() => setForm(null)} onSaved={saved} />
      <SurveyDialog open={!!dialog} mode={dialog?.mode} surveyId={dialog?.id} onClose={() => setDialog(null)} onChanged={put} />

      <Modal isOpen={!!confirm} onClose={() => !working && setConfirm(null)} size="sm"
        title={confirm?.kind === 'delete' ? 'Delete this survey?' : 'Close this survey?'}
        footer={(
          <>
            <button type="button" onClick={() => setConfirm(null)} disabled={working} style={ghostBtn}>Cancel</button>
            <button type="button" onClick={runConfirm} disabled={working} data-confirm
              style={{ ...primaryBtn, ...(confirm?.kind === 'delete' ? { background: RED, borderColor: RED } : {}) }}>
              {working && <Loader2 size={14} className="animate-spin" />}
              {confirm?.kind === 'delete' ? 'Delete survey' : 'Close survey'}
            </button>
          </>
        )}>
        <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text2)', lineHeight: 1.6 }}>
          {confirm?.kind === 'delete'
            ? <>“{confirm?.survey.title}” and {confirm?.survey.response_count === 1 ? 'its 1 answer' : `all ${confirm?.survey.response_count} answers`} will be deleted for everyone. This can’t be undone.</>
            : <>Nobody can answer after this. {confirm?.survey.share_results ? 'Everyone who answered is told the results are ready.' : 'You can reopen it later.'}</>}
        </p>
      </Modal>
    </div>
  );
}
