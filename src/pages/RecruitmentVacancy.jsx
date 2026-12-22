// One vacancy: its candidates, criteria, application form, channels,
// verification requests and everything that happened.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertTriangle, ArrowLeft, BadgeCheck, Briefcase, CalendarClock, CalendarDays, Download, ExternalLink, Flag, MapPin, Megaphone,
  Pencil, Search, ShieldCheck, SquareKanban, Table2, Trash2,
} from 'lucide-react';
import { recruitment as rApi } from '../services/api';
import errorText from '../utils/errorText';
import LoadingSpinner from '../components/common/LoadingSpinner';
import {
  BANDS, BLUE, BandChip, Chip, DARK, Dialog, Field, MustHaves, Notice, SOFT, SOURCES, STAGES, STAGE_LABEL, ScoreBar, Tabs,
  card, ghostBtn, input, muted, plural, primaryBtn, saveBlob, smallBtn, type, usePageTitle, when,
} from '../components/recruitment/kit';
import { shortTime } from '../components/recruitment/Interviews';
import CriteriaBuilder from '../components/recruitment/CriteriaBuilder';
import FormDesigner from '../components/recruitment/FormDesigner';
import ChannelsPanel from '../components/recruitment/ChannelsPanel';
import AddCandidates from '../components/recruitment/AddCandidates';
import Responses from '../components/recruitment/Responses';

const BULK = ['review', 'shortlisted', 'interview', 'verification', 'rejected'];
const VERIFY_STATUS = [['verified', 'Confirmed genuine'], ['not_verified', 'Not confirmed: the source says it is wrong'], ['could_not_verify', 'Could not be checked']];
const th = { textAlign: 'left', padding: '11px 12px', fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.06em', borderBottom: '1px solid var(--border)', whiteSpace: 'nowrap' };
const td = { padding: '12px', borderBottom: '1px solid var(--border)', fontSize: 13.5, verticalAlign: 'middle' };

// Every candidate as a card in their stage's column: where everyone stands at a glance.
function Board({ rows }) {
  const columns = STAGES.filter(([k]) => k !== 'processing' || rows.some(r => r.stage === k));
  return (
    <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 8, alignItems: 'flex-start' }}>
      <style>{`.tv-card { transition: border-color .15s, box-shadow .15s; } .tv-card:hover { border-color: ${BLUE} !important; box-shadow: 0 4px 14px rgba(13,71,161,0.10); }
        .tv-card:focus-visible { outline: 2px solid ${BLUE}; outline-offset: 2px; }`}</style>
      {columns.map(([k, label]) => {
        const items = rows.filter(r => r.stage === k);
        return (
          <section key={k} aria-label={`${label}: ${plural(items.length, 'candidate')}`}
            style={{ flex: '0 0 236px', background: 'var(--bg3)', borderRadius: 12, padding: 10, display: 'grid', gap: 8, alignContent: 'start' }}>
            <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '2px 2px 0' }}>
              <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text2)' }}>{label}</span>
              <span style={{ fontSize: 11, fontWeight: 700, padding: '1px 7px', borderRadius: 999, background: SOFT, color: DARK, fontVariantNumeric: 'tabular-nums' }}>{items.length}</span>
            </header>
            {items.map(c => (
              <Link key={c.id} to={`/recruitment/candidates/${c.id}`} className="tv-card"
                style={{ ...card, padding: 11, textDecoration: 'none', color: 'var(--text)', display: 'grid', gap: 7 }}>
                <b style={{ fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</b>
                <ScoreBar score={c.score} />
                <span style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  <BandChip band={c.band} label={c.band_label} />
                  {c.flags ? <Chip tone="outline" icon={Flag} title="Things to check">{c.flags}</Chip> : null}
                </span>
                {c.next_interview && <span style={{ ...muted, fontSize: 12, display: 'flex', gap: 5, alignItems: 'center' }}><CalendarClock size={13} /> Interview {shortTime(c.next_interview)}</span>}
              </Link>
            ))}
            {items.length === 0 && <span style={{ ...muted, fontSize: 12, textAlign: 'center', padding: '12px 0', border: '1px dashed var(--border)', borderRadius: 8 }}>Nobody</span>}
          </section>
        );
      })}
    </div>
  );
}

function Candidates({ vacancy, version }) {
  const navigate = useNavigate();
  const [layout, setLayout] = useState(() => (localStorage.getItem('tv-candidates-layout') === 'board' ? 'board' : 'table'));
  const [filters, setFilters] = useState({ q: '', band: '', stage: '', source: '', mandatory: '', flagged: '' });
  const [rows, setRows] = useState(null);
  const [picked, setPicked] = useState([]);
  const [moving, setMoving] = useState(null);
  const [reason, setReason] = useState('');

  const load = useCallback(async () => {
    try {
      const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
      setRows((await rApi.candidates(vacancy.id, params)).data);
    } catch (err) {
      toast.error(errorText(err, 'Could not load candidates.'));
      setRows([]);
    }
  }, [vacancy.id, filters]);
  useEffect(() => { const t = setTimeout(load, filters.q ? 250 : 0); return () => clearTimeout(t); }, [load, version, filters.q]);

  const move = async () => {
    try {
      const res = await rApi.bulkMove(vacancy.id, { stage: moving, reason, candidates: picked });
      toast.success(res.message);
      setMoving(null);
      setReason('');
      setPicked([]);
      load();
    } catch (err) {
      toast.error(errorText(err, 'Could not move them.'));
    }
  };
  const set = (k, v) => setFilters(f => ({ ...f, [k]: v }));
  const pickLayout = l => { setLayout(l); localStorage.setItem('tv-candidates-layout', l); };
  const all = rows || [];
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 200px' }}>
          <Search size={15} style={{ position: 'absolute', left: 10, top: 11, color: 'var(--text3)' }} />
          <input type="search" style={{ ...input, paddingLeft: 32 }} placeholder="Search name or email" value={filters.q} onChange={e => set('q', e.target.value)} aria-label="Search candidates" />
        </div>
        <select style={{ ...input, width: 'auto' }} value={filters.band} onChange={e => set('band', e.target.value)} aria-label="Match"><option value="">Any match</option>{BANDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <select style={{ ...input, width: 'auto' }} value={filters.stage} onChange={e => set('stage', e.target.value)} aria-label="Stage"><option value="">Any stage</option>{STAGES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <select style={{ ...input, width: 'auto' }} value={filters.source} onChange={e => set('source', e.target.value)} aria-label="Source"><option value="">Any source</option>{SOURCES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12.5 }}><input type="checkbox" checked={filters.mandatory === 'yes'} onChange={e => set('mandatory', e.target.checked ? 'yes' : '')} /> Meets every must-have</label>
        <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12.5 }}><input type="checkbox" checked={filters.flagged === 'yes'} onChange={e => set('flagged', e.target.checked ? 'yes' : '')} /> Has something to check</label>
        <span role="radiogroup" aria-label="Show as" style={{ display: 'inline-flex', marginLeft: 'auto', border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden' }}>
          {[['table', 'Table', Table2], ['board', 'Board', SquareKanban]].map(([k, l, Icon]) => (
            <button key={k} type="button" role="radio" aria-checked={layout === k} onClick={() => pickLayout(k)}
              style={{ border: 'none', padding: '7px 12px', fontSize: 12.5, fontWeight: 600, fontFamily: 'inherit', cursor: 'pointer', display: 'inline-flex', gap: 6, alignItems: 'center', minHeight: 0,
                background: layout === k ? SOFT : 'transparent', color: layout === k ? DARK : 'var(--text2)' }}><Icon size={14} /> {l}</button>
          ))}
        </span>
      </div>
      <p style={{ ...muted, margin: 0 }}>Scores show how well the documents match the approved criteria; they don't predict how well someone will do the job. The AI never moves or rejects anyone on its own.</p>
      {picked.length > 0 && vacancy.can?.move && (
        <div style={{ ...card, padding: '8px 12px', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', background: 'rgba(25,118,210,0.06)' }}>
          <b style={{ fontSize: 13 }}>{picked.length} selected</b>
          <span style={muted}>Move to:</span>
          {BULK.map(s => <button key={s} style={smallBtn} onClick={() => setMoving(s)}>{STAGE_LABEL[s]}</button>)}
          <button style={{ ...smallBtn, marginLeft: 'auto' }} onClick={() => setPicked([])}>Clear</button>
        </div>
      )}
      {layout === 'board' && rows !== null && all.length > 0 ? <Board rows={all} /> : (
      <div style={{ ...card, overflowX: 'auto' }}>
        <style>{'.tv-row:hover td { background: rgba(25,118,210,0.05); }'}</style>
        {rows === null ? <div style={{ padding: 30, display: 'flex', justifyContent: 'center' }}><LoadingSpinner /></div> : all.length === 0 ? (
          <p style={{ ...muted, fontSize: 13.5, padding: 28, margin: 0, textAlign: 'center' }}>No candidates{Object.values(filters).some(Boolean) ? ' match these filters' : ' yet. Share the application page from the Channels tab so people can apply on RemoTeam, or add candidates yourself'}.</p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 820 }}>
            <thead><tr>
              {vacancy.can?.move && <th style={{ ...th, width: 30 }}><input type="checkbox" aria-label="Select all" checked={picked.length === all.length} onChange={e => setPicked(e.target.checked ? all.map(r => r.id) : [])} /></th>}
              <th style={th}>Candidate</th><th style={th}>Score</th><th style={th}>Match</th><th style={th}>Must-haves</th><th style={th}>To check</th><th style={th}>Stage</th><th style={th}>From</th>
            </tr></thead>
            <tbody>
              {all.map(c => (
                <tr key={c.id} className="tv-row" style={{ cursor: 'pointer' }} onClick={() => navigate(`/recruitment/candidates/${c.id}`)}>
                  {vacancy.can?.move && <td style={td} onClick={e => e.stopPropagation()}><input type="checkbox" aria-label={`Select ${c.name}`} checked={picked.includes(c.id)} onChange={() => setPicked(p => (p.includes(c.id) ? p.filter(x => x !== c.id) : [...p, c.id]))} /></td>}
                  <td style={td}><div style={{ fontWeight: 700, fontSize: 14 }}>{c.name}</div><div style={{ ...muted, fontSize: 12.5 }}>{c.email || 'No email'}{c.documents != null ? ` · ${plural(c.documents, 'document')}` : ''}</div></td>
                  <td style={td}><ScoreBar score={c.score} /></td>
                  <td style={td}><BandChip band={c.band} label={c.band_label} /></td>
                  <td style={td}><MustHaves value={c.meets_mandatory} awaiting={c.awaiting} /></td>
                  <td style={td}>{c.flags ? <Chip tone="outline" icon={Flag}>{c.flags}</Chip> : <span style={muted}>Nothing</span>}</td>
                  <td style={td}><Chip tone={['selected', 'hired', 'shortlisted'].includes(c.stage) ? 'solid' : c.stage === 'rejected' ? 'muted' : 'soft'}>{c.stage_label}</Chip>
                    {c.next_interview && <div style={{ ...muted, fontSize: 12, marginTop: 4, display: 'flex', gap: 4, alignItems: 'center', whiteSpace: 'nowrap' }}><CalendarClock size={12} /> {shortTime(c.next_interview)}</div>}</td>
                  <td style={{ ...td, ...muted, fontSize: 12 }}>{c.source_label}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      )}
      {moving && (
        <Dialog title={`Move ${plural(picked.length, 'candidate')} to ${STAGE_LABEL[moving]}`} onClose={() => setMoving(null)}
          footer={<><button style={ghostBtn} onClick={() => setMoving(null)}>Cancel</button><button style={primaryBtn} onClick={move}>Move</button></>}>
          <Field label={moving === 'rejected' ? 'Reason (kept with each candidate’s record)' : 'Note (optional)'}>
            <textarea style={{ ...input, minHeight: 80 }} value={reason} onChange={e => setReason(e.target.value)} />
          </Field>
          {moving === 'rejected' && <p style={{ ...muted, margin: '8px 0 0' }}>You are making this decision; the score alone is never a reason. Check each candidate’s evidence first.</p>}
        </Dialog>
      )}
    </div>
  );
}

function Verifications({ vacancy, version }) {
  const [rows, setRows] = useState(null);
  const [open, setOpen] = useState(null);
  const [result, setResult] = useState({ status: 'verified', result_note: '' });
  const load = useCallback(() => rApi.vacancyVerifications(vacancy.id).then(r => setRows(r.data)).catch(() => setRows([])), [vacancy.id]);
  useEffect(() => { load(); }, [load, version]);
  const record = async () => {
    try {
      const res = await rApi.recordVerification(open.id, result);
      toast.success(res.message);
      setOpen(null);
      load();
    } catch (err) {
      toast.error(errorText(err));
    }
  };
  if (!rows) return <LoadingSpinner />;
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <p style={{ ...muted, margin: 0 }}>Only a recorded answer from the source (a university, an employer, a certification body) says a document is genuine. Request checks from a candidate’s page.</p>
      {rows.length === 0 ? <p style={{ ...card, ...muted, padding: 20, margin: 0, textAlign: 'center' }}>No verification requests yet.</p> : rows.map(r => (
        <div key={r.id} style={{ ...card, padding: 12, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 260px' }}>
            <div style={{ fontWeight: 700, fontSize: 13.5 }}><Link to={`/recruitment/candidates/${r.candidate}`} style={{ color: BLUE }}>{r.candidate_name}</Link>: {r.claim}</div>
            <div style={{ ...muted, fontSize: 12 }}>{r.method_label}{r.contact ? ` · ${r.contact}` : ''}{r.document_name ? ` · ${r.document_name}` : ''} · asked by {r.requested_by} {when(r.created_at)}</div>
            {r.result_note && <div style={{ fontSize: 12.5, marginTop: 4 }}>{r.result_note} <span style={muted}>({r.resolved_by}, {when(r.resolved_at)})</span></div>}
          </div>
          <Chip tone={r.status === 'verified' ? 'solid' : r.status === 'pending' ? 'muted' : 'outline'}>{r.status_label}</Chip>
          {vacancy.can?.verify && r.status === 'pending' && <button style={smallBtn} onClick={() => { setOpen(r); setResult({ status: 'verified', result_note: '' }); }}>Record the answer</button>}
        </div>
      ))}
      {open && (
        <Dialog title="Record the answer" onClose={() => setOpen(null)}
          footer={<><button style={ghostBtn} onClick={() => setOpen(null)}>Cancel</button><button style={primaryBtn} onClick={record}>Save</button></>}>
          <p style={{ fontSize: 13, margin: '0 0 10px' }}><b>{open.candidate_name}</b>: {open.claim}</p>
          <div style={{ display: 'grid', gap: 10 }}>
            <Field label="What did the source say?"><select style={input} value={result.status} onChange={e => setResult(x => ({ ...x, status: e.target.value }))}>{VERIFY_STATUS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
            <Field label="How it was checked and who answered"><textarea style={{ ...input, minHeight: 70 }} value={result.result_note} onChange={e => setResult(x => ({ ...x, result_note: e.target.value }))} placeholder="For example: the registrar's office confirmed by email on 3 March" /></Field>
          </div>
        </Dialog>
      )}
    </div>
  );
}

function Activity({ vacancy, version }) {
  const [rows, setRows] = useState(null);
  useEffect(() => { rApi.events(vacancy.id).then(r => setRows(r.data)).catch(() => setRows([])); }, [vacancy.id, version]);
  if (!rows) return <LoadingSpinner />;
  return (
    <div style={{ ...card, padding: '4px 18px' }}>
      {rows.length === 0 ? <p style={muted}>Nothing yet.</p> : rows.map(e => (
        <div key={e.id} style={{ padding: '12px 0', borderBottom: '1px solid var(--border)', fontSize: 13.5, lineHeight: 1.55 }}>
          <div>{e.candidate_name && <Link to={`/recruitment/candidates/${e.candidate}`} style={{ color: BLUE, fontWeight: 700 }}>{e.candidate_name}: </Link>}{e.detail}</div>
          <div style={{ ...muted, fontSize: 12 }}>{e.actor || 'Applicant or system'} · {when(e.created_at)}</div>
        </div>
      ))}
    </div>
  );
}

function EditDetails({ vacancy, onClose, onSaved }) {
  const [form, setForm] = useState({ title: vacancy.title, department: vacancy.department, location: vacancy.location,
    employment_type: vacancy.employment_type, deadline: vacancy.deadline || '', description: vacancy.description });
  const save = async () => {
    try {
      await rApi.updateVacancy(vacancy.id, { ...form, deadline: form.deadline || null });
      toast.success('Saved.');
      onSaved();
    } catch (err) {
      toast.error(errorText(err));
    }
  };
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  return (
    <Dialog title="Vacancy details" width={600} onClose={onClose} footer={<><button style={ghostBtn} onClick={onClose}>Cancel</button><button style={primaryBtn} onClick={save}>Save</button></>}>
      <div style={{ display: 'grid', gap: 10 }}>
        <Field label="Job title"><input style={input} value={form.title} onChange={e => set('title', e.target.value)} /></Field>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
          <Field label="Department"><input style={input} value={form.department} onChange={e => set('department', e.target.value)} /></Field>
          <Field label="Location"><input style={input} value={form.location} onChange={e => set('location', e.target.value)} /></Field>
          <Field label="Type"><input style={input} value={form.employment_type} onChange={e => set('employment_type', e.target.value)} /></Field>
          <Field label="Deadline"><input type="date" style={input} value={form.deadline} onChange={e => set('deadline', e.target.value)} /></Field>
        </div>
        <Field label="Job description"><textarea style={{ ...input, minHeight: 140, resize: 'vertical' }} value={form.description} onChange={e => set('description', e.target.value)} /></Field>
      </div>
    </Dialog>
  );
}

export default function RecruitmentVacancy() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'candidates';
  const [v, setV] = useState(null);
  const [version, setVersion] = useState(0);
  const [editing, setEditing] = useState(false);
  const [reading, setReading] = useState(null);
  const readingRef = useRef(false);
  usePageTitle(v ? v.title : null);

  const load = useCallback(async () => {
    try {
      setV((await rApi.vacancy(id)).data);
      setVersion(n => n + 1);
    } catch (err) {
      toast.error(errorText(err, 'Could not open this vacancy.'));
      setV(false);
    }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  // New applications from the application page or the API: read them now.
  useEffect(() => {
    if (!v || !v.can?.import || !v.stats?.waiting_to_read || readingRef.current) return;
    readingRef.current = true;
    (async () => {
      const total = v.stats.waiting_to_read;
      setReading({ total, left: total });
      try {
        for (let i = 0; i < 500; i += 1) {
          const res = await rApi.readPending(v.id);
          setReading({ total, left: res.data.pending });
          if (!res.data.pending) break;
        }
      } catch { /* the next visit carries on */ }
      setReading(null);
      readingRef.current = false;
      load();
    })();
  }, [v, load]);

  if (v === null) return <div style={{ padding: 60, display: 'flex', justifyContent: 'center' }}><LoadingSpinner /></div>;
  if (v === false) return <div style={{ padding: 32 }}><Link to="/recruitment" style={{ color: BLUE }}>Back to AI Candidate Screening</Link></div>;

  const goTo = t => setParams(t === 'candidates' ? {} : { tab: t });
  const exportCsv = async () => {
    try { saveBlob(await rApi.exportCsv(v.id), 'candidates.csv'); } catch (err) { toast.error(errorText(err, 'Could not export.')); }
  };
  const remove = async () => {
    if (window.prompt(`This deletes the vacancy, its ${v.stats.candidates} candidates and their documents. Type DELETE to confirm.`) !== 'DELETE') return;
    try { await rApi.deleteVacancy(v.id); toast.success('Deleted.'); navigate('/recruitment'); } catch (err) { toast.error(errorText(err)); }
  };
  const setStatus = async status => {
    try { await rApi.updateVacancy(v.id, { status }); load(); } catch (err) { toast.error(errorText(err)); }
  };

  return (
    <div style={{ padding: '20px clamp(14px, 3vw, 32px)', maxWidth: 1280, margin: '0 auto' }}>
      <Link to="/recruitment" style={{ ...muted, fontSize: 13, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 5, textDecoration: 'none' }}><ArrowLeft size={14} /> AI Candidate Screening</Link>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap', margin: '10px 0 18px' }}>
        <div style={{ minWidth: 0, display: 'grid', gap: 8 }}>
          <h1 style={type.page}>{v.title}</h1>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 13.5, color: 'var(--text2)' }}>
            {(v.department || v.employment_type) && <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><Briefcase size={15} /> {[v.department, v.employment_type].filter(Boolean).join(' · ')}</span>}
            {v.location && <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><MapPin size={15} /> {v.location}</span>}
            {v.deadline && <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><CalendarDays size={15} /> Closes {new Date(v.deadline).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</span>}
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <Chip tone="soft">{plural(v.stats.candidates, 'candidate')}</Chip>
            {v.approved_version ? <Chip tone="solid" icon={BadgeCheck}>Criteria v{v.approved_version}</Chip> : <Chip tone="outline" icon={AlertTriangle}>Criteria not approved</Chip>}
            {v.job_posting && <Chip tone="soft" icon={Megaphone}>On Job Postings</Chip>}
            {v.stats.pending_verification > 0 && <Chip tone="outline" icon={ShieldCheck}>{v.stats.pending_verification} waiting for verification</Chip>}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {v.channels.includes('portal') && <a style={{ ...ghostBtn, textDecoration: 'none' }} href={`/apply/${v.apply_token}`} target="_blank" rel="noreferrer"><ExternalLink size={15} /> Application page</a>}
          {v.can?.vacancy ? (
            <select style={{ ...input, width: 'auto' }} value={v.status} onChange={e => setStatus(e.target.value)} aria-label="Vacancy status">
              <option value="draft">Draft</option><option value="open">Open: taking applications</option><option value="closed">Closed</option>
            </select>
          ) : <Chip tone={v.status === 'open' ? 'solid' : 'muted'}>{v.status}</Chip>}
          {v.can?.vacancy && <button style={ghostBtn} onClick={() => setEditing(true)}><Pencil size={15} /> Details</button>}
          <button style={ghostBtn} onClick={exportCsv}><Download size={15} /> Export</button>
          {v.can?.vacancy && <button style={ghostBtn} onClick={remove} aria-label="Delete vacancy"><Trash2 size={15} /></button>}
        </div>
      </header>

      <div style={{ display: 'grid', gap: 10, marginBottom: 14 }}>
        {!v.approved_version && (
          <Notice icon={AlertTriangle} action={tab !== 'criteria' && <button style={smallBtn} onClick={() => goTo('criteria')}>Set the criteria</button>}>
            Nobody is assessed until an HR manager approves this vacancy’s criteria.
          </Notice>
        )}
        {v.approved_version > 0 && v.draft_changed && tab !== 'criteria' && (
          <Notice icon={BadgeCheck} action={<button style={smallBtn} onClick={() => goTo('criteria')}>Review the changes</button>}>
            The criteria have changes that are not approved yet. Candidates are still checked against version {v.approved_version}.
          </Notice>
        )}
        {reading && (
          <Notice icon={ShieldCheck}>Reading new applications: {reading.total - reading.left} of {reading.total} documents done…</Notice>
        )}
      </div>

      <Tabs value={tab} onChange={goTo} tabs={[
        ['candidates', 'Candidates', v.stats.candidates || null], ['responses', 'Responses'], ['criteria', 'Criteria'], ['form', 'Application form'],
        ['channels', 'Channels'], ['add', 'Add candidates'], ['verification', 'Verification', v.stats.pending_verification || null], ['activity', 'Activity'],
      ]} />
      {tab === 'candidates' && <Candidates vacancy={v} version={version} />}
      {tab === 'responses' && <Responses vacancy={v} version={version} goTo={goTo} />}
      {tab === 'criteria' && <CriteriaBuilder vacancy={v} reload={load} />}
      {tab === 'form' && <FormDesigner vacancy={v} reload={load} />}
      {tab === 'channels' && <ChannelsPanel vacancy={v} reload={load} goTo={goTo} />}
      {tab === 'add' && <AddCandidates vacancy={v} onDone={load} goTo={goTo} />}
      {tab === 'verification' && <Verifications vacancy={v} version={version} />}
      {tab === 'activity' && <Activity vacancy={v} version={version} />}
      {editing && <EditDetails vacancy={v} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); load(); }} />}
    </div>
  );
}
