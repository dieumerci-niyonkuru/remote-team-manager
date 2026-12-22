// Interviews: booked from a candidate's page with interviewers from the
// hiring team, then the interviewers record what they found. Only the hiring
// team sees them, so they stay off the workspace calendar; interviewers get a
// notification instead.
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { CalendarClock, CalendarPlus, MapPin, Phone, Star, Users, Video } from 'lucide-react';
import { recruitment as rApi } from '../../services/api';
import errorText from '../../utils/errorText';
import LoadingSpinner from '../common/LoadingSpinner';
import {
  BLUE, Chip, DARK, Dialog, Field, SOFT, SectionTitle, card, ghostBtn, input, muted, primaryBtn, smallBtn, type, when,
} from './kit';

const KINDS = ['Phone screen', 'Technical interview', 'Panel interview', 'HR interview', 'Final interview'];
const LENGTHS = [15, 30, 45, 60, 90, 120];
const MODES = [['video', 'Video call', Video], ['phone', 'Phone call', Phone], ['in_person', 'In person', MapPin]];
const MODE_ICON = Object.fromEntries(MODES.map(([k, , Icon]) => [k, Icon]));
const PLACE_HINT = { video: 'Meeting link', phone: 'Phone number to call', in_person: 'Address or room' };
const STATUS_TONE = { scheduled: 'soft', done: 'solid', no_show: 'outline', cancelled: 'muted' };

const pad = n => String(n).padStart(2, '0');
// Sent with every change so the activity log and notifications show the booker's local time.
const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { return ''; } };
const picked = { background: SOFT, border: `1px solid ${BLUE}`, color: DARK };
const isLink = s => /^https?:\/\//i.test(s || '');

export function interviewTime(i) {
  const start = new Date(i.starts_at);
  const end = new Date(i.ends_at);
  const day = start.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const t = d => d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  return `${day}, ${t(start)}–${t(end)}`;
}

export function shortTime(iso) {
  const d = new Date(iso);
  return `${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}, ${d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`;
}

export function Stars({ value, onChange, size = 15 }) {
  const label = value ? `Rated ${value} out of 5` : 'Not rated';
  if (!onChange) {
    return (
      <span role="img" aria-label={label} title={label} style={{ display: 'inline-flex', gap: 2 }}>
        {[1, 2, 3, 4, 5].map(n => <Star key={n} size={size} color={BLUE} fill={n <= (value || 0) ? BLUE : 'none'} aria-hidden="true" />)}
      </span>
    );
  }
  return (
    <span role="radiogroup" aria-label="Rating" style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
      {[1, 2, 3, 4, 5].map(n => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} out of 5`} onClick={() => onChange(value === n ? null : n)}
          style={{ border: 'none', background: 'transparent', padding: 2, cursor: 'pointer', display: 'inline-flex', minHeight: 0 }}>
          <Star size={22} color={BLUE} fill={n <= (value || 0) ? BLUE : 'none'} />
        </button>
      ))}
      <span style={{ ...muted, marginLeft: 6 }}>{value ? `${value} out of 5` : 'No rating'}</span>
    </span>
  );
}

function blankBooking(choices, me) {
  const t = new Date(Date.now() + 86400000);
  return { id: null, title: 'Technical interview', date: `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`, time: '10:00',
    duration: 45, mode: 'video', place: '', interviewers: choices.some(p => p.id === me) ? [me] : [] };
}

function fromInterview(i) {
  const d = new Date(i.starts_at);
  return { id: i.id, title: i.title, date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
    duration: i.duration, mode: i.mode, place: i.place, interviewers: i.interviewers.map(p => p.id) };
}

function BookDialog({ c, draft, onClose, onSaved }) {
  const [form, setForm] = useState(draft);
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const togglePerson = id => set('interviewers', form.interviewers.includes(id) ? form.interviewers.filter(x => x !== id) : [...form.interviewers, id]);
  const save = async () => {
    const start = new Date(`${form.date}T${form.time}`);
    if (Number.isNaN(start.getTime())) { toast.error('Choose the date and time.'); return; }
    setSaving(true);
    const body = { title: form.title, starts_at: start.toISOString(), duration: Number(form.duration), mode: form.mode,
      place: form.place, interviewers: form.interviewers, tz: tz() };
    try {
      const res = form.id ? await rApi.updateInterview(form.id, body) : await rApi.bookInterview(c.id, body);
      toast.success(res.message || 'Saved.');
      onSaved();
    } catch (err) {
      toast.error(errorText(err, 'Could not save the interview.'));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog title={form.id ? 'Change the interview' : `Book an interview with ${c.name}`} onClose={onClose} width={580}
      footer={<><button style={ghostBtn} onClick={onClose}>Cancel</button>
        <button style={primaryBtn} disabled={saving || !form.interviewers.length || !form.date || !form.time} onClick={save}>{saving ? 'Saving…' : form.id ? 'Save changes' : 'Book the interview'}</button></>}>
      <div style={{ display: 'grid', gap: 12 }}>
        <Field label="What kind of interview">
          <input style={input} list="tv-interview-kinds" value={form.title} onChange={e => set('title', e.target.value)} maxLength={120} />
          <datalist id="tv-interview-kinds">{KINDS.map(k => <option key={k} value={k} />)}</datalist>
        </Field>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>
          <Field label="Date"><input type="date" style={input} value={form.date} onChange={e => set('date', e.target.value)} /></Field>
          <Field label="Start time"><input type="time" style={input} value={form.time} onChange={e => set('time', e.target.value)} /></Field>
          <Field label="Length">
            <select style={input} value={form.duration} onChange={e => set('duration', e.target.value)}>
              {[...new Set([...LENGTHS, Number(form.duration)])].sort((a, b) => a - b).map(m => <option key={m} value={m}>{m < 60 ? `${m} minutes` : `${m / 60} hour${m === 60 ? '' : 's'}`}</option>)}
            </select>
          </Field>
        </div>
        <div>
          <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text2)' }}>How</span>
          <div role="radiogroup" aria-label="How" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
            {MODES.map(([k, l, Icon]) => (
              <button key={k} type="button" role="radio" aria-checked={form.mode === k} onClick={() => set('mode', k)}
                style={{ ...ghostBtn, ...(form.mode === k ? picked : {}) }}><Icon size={15} /> {l}</button>
            ))}
          </div>
        </div>
        <Field label={`${PLACE_HINT[form.mode]} (optional)`}>
          <input style={input} value={form.place} onChange={e => set('place', e.target.value)} maxLength={300}
            placeholder={form.mode === 'video' ? 'https://meet.google.com/…' : form.mode === 'phone' ? '+250 788 000 000' : 'Head office, room 2'} />
        </Field>
        <div>
          <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text2)' }}>Interviewers</span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 6, marginTop: 6 }}>
            {c.interviewer_choices.map(p => (
              <label key={p.id} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13.5, padding: '7px 10px', borderRadius: 10, cursor: 'pointer',
                border: `1px solid ${form.interviewers.includes(p.id) ? BLUE : 'var(--border)'}`, background: form.interviewers.includes(p.id) ? SOFT : 'transparent' }}>
                <input type="checkbox" checked={form.interviewers.includes(p.id)} onChange={() => togglePerson(p.id)} /> {p.name}
              </label>
            ))}
          </div>
          <p style={{ ...muted, margin: '8px 0 0' }}>Interviewers come from the hiring team and get a notification. Interviews are not put on the workspace calendar, because only the hiring team may see candidates.</p>
        </div>
      </div>
    </Dialog>
  );
}

function FeedbackDialog({ c, interview, onClose, onSaved }) {
  const [form, setForm] = useState({ status: interview.status === 'no_show' ? 'no_show' : 'done', rating: interview.rating, feedback: interview.feedback || '' });
  const [saving, setSaving] = useState(false);
  const pending = (c.assessment || []).filter(r => r.category === 'interview' && r.status === 'awaiting');
  const save = async () => {
    setSaving(true);
    try {
      await rApi.updateInterview(interview.id, { action: 'feedback', status: form.status, rating: form.status === 'done' ? form.rating : null, feedback: form.feedback });
      toast.success('Recorded.');
      onSaved();
    } catch (err) {
      toast.error(errorText(err, 'Could not record it.'));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog title={`${interview.title}: what happened`} onClose={onClose} width={560}
      footer={<><button style={ghostBtn} onClick={onClose}>Cancel</button>
        <button style={primaryBtn} disabled={saving || (form.status === 'done' && form.feedback.trim().length < 10)} onClick={save}>{saving ? 'Saving…' : 'Save'}</button></>}>
      <div style={{ display: 'grid', gap: 14 }}>
        <p style={{ ...muted, margin: 0 }}>{interviewTime(interview)} · with {interview.interviewers.map(p => p.name).join(', ')}</p>
        <div role="radiogroup" aria-label="Did it take place?" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {[['done', 'It took place'], ['no_show', `${c.name.split(' ')[0]} did not come`]].map(([k, l]) => (
            <button key={k} type="button" role="radio" aria-checked={form.status === k} onClick={() => setForm(f => ({ ...f, status: k }))}
              style={{ ...ghostBtn, ...(form.status === k ? picked : {}) }}>{l}</button>
          ))}
        </div>
        {form.status === 'done' && (
          <div>
            <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text2)', display: 'block', marginBottom: 4 }}>Overall rating (optional)</span>
            <Stars value={form.rating} onChange={r => setForm(f => ({ ...f, rating: r }))} />
          </div>
        )}
        <Field label={form.status === 'done' ? 'What did you find?' : 'Note (optional)'}
          hint={form.status === 'done' ? 'At least a short sentence. It stays on the candidate’s record, and the rating informs the decision; it never makes it.' : undefined}>
          <textarea style={{ ...input, minHeight: 110, resize: 'vertical' }} value={form.feedback} onChange={e => setForm(f => ({ ...f, feedback: e.target.value }))}
            placeholder={form.status === 'done' ? 'Strengths, concerns, and anything to check before deciding' : 'For example: did not answer the call; we will offer another time'} />
        </Field>
        {form.status === 'done' && pending.length > 0 && (
          <p style={{ ...muted, margin: 0, background: SOFT, borderRadius: 10, padding: '8px 12px', color: 'var(--text2)' }}>
            The criteria include {pending.map(r => `“${r.name}”`).join(' and ')}. To count this interview towards them, also record the result on {pending.length > 1 ? 'those requirements' : 'that requirement'} below.
          </p>
        )}
      </div>
    </Dialog>
  );
}

function CancelDialog({ interview, onClose, onSaved }) {
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    try {
      const res = await rApi.updateInterview(interview.id, { action: 'cancel', reason, tz: tz() });
      toast.success(res.message || 'Cancelled.');
      onSaved();
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog title={`Cancel the ${interview.title.toLowerCase()}?`} onClose={onClose}
      footer={<><button style={ghostBtn} onClick={onClose}>Keep it</button><button style={primaryBtn} disabled={saving} onClick={save}>Cancel the interview</button></>}>
      <p style={{ ...muted, margin: '0 0 10px' }}>{interviewTime(interview)}. The interviewers will be told.</p>
      <Field label="Reason (optional)"><input style={input} value={reason} onChange={e => setReason(e.target.value)} maxLength={300} placeholder="For example: the candidate asked for another day" /></Field>
    </Dialog>
  );
}

function InterviewItem({ i, canSchedule, canRecord, onRecord, onChange, onCancel }) {
  const ModeIcon = MODE_ICON[i.mode] || Video;
  const past = new Date(i.starts_at) <= new Date();
  return (
    <div style={{ padding: '12px 0', borderTop: '1px solid var(--border)', display: 'grid', gap: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
        <b style={{ fontSize: 14, lineHeight: 1.4 }}>{i.title}</b>
        <Chip tone={STATUS_TONE[i.status]}>{i.status === 'scheduled' && past ? 'Waiting for feedback' : i.status_label}</Chip>
      </div>
      <div style={{ fontSize: 13, color: 'var(--text2)', display: 'grid', gap: 3 }}>
        <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}><CalendarClock size={14} style={{ flexShrink: 0 }} /> {interviewTime(i)}</span>
        <span style={{ display: 'flex', gap: 6, alignItems: 'center', minWidth: 0 }}><ModeIcon size={14} style={{ flexShrink: 0 }} /> {i.mode_label}
          {i.place && (isLink(i.place) && i.status === 'scheduled'
            ? <a href={i.place} target="_blank" rel="noreferrer noopener" style={{ color: BLUE, fontWeight: 600 }}>Join</a>
            : <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>· {i.place}</span>)}</span>
        <span style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}><Users size={14} style={{ flexShrink: 0, marginTop: 2 }} /> {i.interviewers.map(p => p.name).join(', ')}{i.mine ? ' (you are on it)' : ''}</span>
      </div>
      {(i.status === 'done' || i.status === 'no_show') && (
        <div style={{ background: 'var(--bg3)', borderRadius: 10, padding: '8px 10px', fontSize: 13, lineHeight: 1.55, display: 'grid', gap: 4 }}>
          {i.status === 'done' && i.rating ? <Stars value={i.rating} size={14} /> : null}
          {i.feedback && <span style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{i.feedback}</span>}
          <span style={{ ...muted, fontSize: 11.5 }}>{i.feedback_by} · {when(i.feedback_at)}</span>
        </div>
      )}
      {(canRecord || canSchedule) && i.status !== 'cancelled' && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {canRecord && <button style={i.status === 'scheduled' && past ? { ...smallBtn, background: BLUE, color: '#fff', border: `1px solid ${BLUE}` } : smallBtn} onClick={onRecord}>
            {i.status === 'scheduled' ? 'Record what happened' : 'Edit feedback'}</button>}
          {canSchedule && i.status === 'scheduled' && <button style={smallBtn} onClick={onChange}>Change</button>}
          {canSchedule && i.status === 'scheduled' && <button style={smallBtn} onClick={onCancel}>Cancel</button>}
        </div>
      )}
    </div>
  );
}

// The candidate page's panel: every interview, newest booking first among
// those still to come, then the past ones.
export function InterviewsPanel({ c, reload, meId }) {
  const [booking, setBooking] = useState(null);
  const [recording, setRecording] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const canSchedule = !!c.can?.schedule;
  const closed = ['rejected', 'hired'].includes(c.stage);
  const now = Date.now();
  const list = [...(c.interviews || [])].sort((a, b) => {
    const ua = a.status === 'scheduled' && new Date(a.starts_at) >= now;
    const ub = b.status === 'scheduled' && new Date(b.starts_at) >= now;
    if (ua !== ub) return ua ? -1 : 1;
    return ua ? new Date(a.starts_at) - new Date(b.starts_at) : new Date(b.starts_at) - new Date(a.starts_at);
  });
  const done = () => { setBooking(null); setRecording(null); setCancelling(null); reload(); };
  return (
    <section style={{ ...card, padding: 18 }} aria-label="Interviews">
      <SectionTitle icon={CalendarClock} action={canSchedule && !closed && (
        <button style={smallBtn} onClick={() => setBooking(blankBooking(c.interviewer_choices || [], meId))}><CalendarPlus size={13} /> Book</button>
      )}>Interviews</SectionTitle>
      {list.length === 0 ? (
        <p style={{ ...muted, margin: '8px 0 0' }}>{closed ? 'No interviews.' : canSchedule ? `No interviews yet. Book one when you are ready to meet ${c.name.split(' ')[0]}; the interviewers are told.` : 'No interviews booked yet.'}</p>
      ) : (
        <div style={{ marginTop: 6 }}>
          {list.map(i => (
            <InterviewItem key={i.id} i={i} canSchedule={canSchedule} canRecord={canSchedule || i.mine}
              onRecord={() => setRecording(i)} onChange={() => setBooking(fromInterview(i))} onCancel={() => setCancelling(i)} />
          ))}
        </div>
      )}
      {booking && <BookDialog c={c} draft={booking} onClose={() => setBooking(null)} onSaved={done} />}
      {recording && <FeedbackDialog c={c} interview={recording} onClose={() => setRecording(null)} onSaved={done} />}
      {cancelling && <CancelDialog interview={cancelling} onClose={() => setCancelling(null)} onSaved={done} />}
    </section>
  );
}

function DateBlock({ iso }) {
  const d = new Date(iso);
  return (
    <span aria-hidden="true" style={{ width: 46, flexShrink: 0, borderRadius: 10, background: SOFT, color: DARK, textAlign: 'center', padding: '5px 0', lineHeight: 1.1 }}>
      <span style={{ display: 'block', fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{d.toLocaleDateString(undefined, { month: 'short' })}</span>
      <span style={{ display: 'block', fontSize: 18, fontWeight: 800 }}>{d.getDate()}</span>
    </span>
  );
}

function UpcomingRow({ i }) {
  return (
    <Link to={`/recruitment/candidates/${i.candidate}`} className="tv-interview"
      style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '9px 6px', margin: '0 -6px', borderRadius: 10, textDecoration: 'none', color: 'var(--text)' }}>
      <DateBlock iso={i.starts_at} />
      <span style={{ minWidth: 0, flex: 1 }}>
        <span style={{ display: 'block', fontWeight: 700, fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{i.candidate_name}</span>
        <span style={{ ...type.small, fontSize: 12, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {new Date(i.starts_at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })} · {i.title} · {i.vacancy_title}</span>
      </span>
      {i.mine && <Chip tone="soft">You</Chip>}
    </Link>
  );
}

// The overview's list: interviews waiting for feedback, then those coming up.
export function UpcomingInterviews({ wid }) {
  const [data, setData] = useState(null);
  const load = useCallback(() => rApi.interviews(wid).then(r => setData(r.data)).catch(() => setData({ upcoming: [], needs_feedback: [] })), [wid]);
  useEffect(() => { load(); }, [load]);
  return (
    <section style={{ ...card, padding: 16 }}>
      <style>{'.tv-interview:hover { background: var(--bg3); } .tv-interview:focus-visible { outline: 2px solid #1976D2; outline-offset: 1px; }'}</style>
      <SectionTitle icon={CalendarClock} as="h2" style={{ marginBottom: 6 }}>Interviews</SectionTitle>
      {!data ? <LoadingSpinner /> : (
        <>
          {data.needs_feedback.length > 0 && (
            <div style={{ marginBottom: 8 }}>
              <div style={{ ...type.eyebrow, color: DARK, margin: '8px 0 2px' }}>Waiting for feedback</div>
              {data.needs_feedback.map(i => <UpcomingRow key={i.id} i={i} />)}
            </div>
          )}
          <div style={{ ...type.eyebrow, color: DARK, margin: '8px 0 2px' }}>Coming up</div>
          {data.upcoming.length === 0
            ? <p style={{ ...muted, margin: '4px 0 0' }}>Nothing booked. Book an interview from a candidate’s page.</p>
            : data.upcoming.map(i => <UpcomingRow key={i.id} i={i} />)}
        </>
      )}
    </section>
  );
}
