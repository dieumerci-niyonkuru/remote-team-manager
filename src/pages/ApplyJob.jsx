// /apply/<token>: the public page where people apply on RemoTeam for one
// vacancy, built from the employer's own form. No account needed.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Briefcase, CalendarDays, CheckCircle2, ExternalLink, FilePlus2, FileText, FolderOpen, Loader2, MapPin, Paperclip,
  PlusCircle, ShieldCheck, X,
} from 'lucide-react';
import { recruitment as rApi } from '../services/api';
import errorText from '../utils/errorText';
import { BLUE, DARK, SOFT, card, input, muted, primaryBtn, sizeText, type } from '../components/recruitment/kit';

const MAX_FILE = 10 * 1024 * 1024;
const MAX_TOTAL = 40 * 1024 * 1024;
const ACCEPT = '.pdf,.doc,.docx,.odt,.rtf,.txt,.png,.jpg,.jpeg,.webp';

function visible(field, answers) {
  const rule = field.show_if;
  if (!rule) return true;
  const given = answers[rule.field];
  return Array.isArray(given) ? given.includes(rule.value) : given === rule.value;
}

const qLabel = { display: 'block', fontSize: 14, fontWeight: 600, color: 'var(--text)', marginBottom: 7, lineHeight: 1.45 };
const star = <span aria-hidden="true" style={{ color: BLUE }}> *</span>;
const choice = { display: 'flex', gap: 10, alignItems: 'center', fontSize: 14, padding: '9px 12px', borderRadius: 10,
  border: '1px solid var(--border)', background: 'var(--bg2)', cursor: 'pointer' };

function FilePick({ id, file, onFile, label }) {
  return (
    <label htmlFor={id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderRadius: 12, cursor: 'pointer',
      border: `1.5px dashed ${file ? BLUE : 'var(--border)'}`, background: file ? SOFT : 'var(--bg3)' }}>
      <span style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--bg2)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        {file ? <FileText size={18} color={DARK} /> : <Paperclip size={18} color={DARK} />}
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 14, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text)' }}>
          {file ? file.name : `Choose ${label}`}
        </span>
        <span style={{ ...muted, display: 'block' }}>{file ? `${sizeText(file.size)} · click to change` : 'PDF, Word or a photo, up to 10 MB'}</span>
      </span>
      <input id={id} type="file" hidden accept={ACCEPT} onChange={e => onFile(e.target.files[0] || null)} />
    </label>
  );
}

function Question({ f, value, file, onValue, onFile }) {
  const id = `q-${f.key}`;
  const help = f.help ? <span style={{ ...muted, display: 'block', marginTop: 6 }}>{f.help}</span> : null;
  if (f.type === 'checkboxes' || f.type === 'yes_no') {
    const many = f.type === 'checkboxes';
    const picked = many ? (Array.isArray(value) ? value : []) : value;
    const options = many ? f.options : ['Yes', 'No'];
    return (
      <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
        <legend style={{ ...qLabel, padding: 0 }}>{f.label}{f.required ? star : null}</legend>
        <div style={{ display: many ? 'grid' : 'flex', gap: 8, flexWrap: 'wrap' }}>
          {options.map(o => {
            const on = many ? picked.includes(o) : picked === o;
            return (
              <label key={o} style={{ ...choice, borderColor: on ? BLUE : 'var(--border)', background: on ? SOFT : 'var(--bg2)', minWidth: many ? 0 : 110 }}>
                <input type={many ? 'checkbox' : 'radio'} name={id} checked={on}
                  onChange={() => onValue(many ? (on ? picked.filter(x => x !== o) : [...picked, o]) : o)} /> {o}
              </label>
            );
          })}
        </div>{help}
      </fieldset>
    );
  }
  let control;
  if (f.type === 'file') control = <FilePick id={id} file={file} onFile={onFile} label={f.label.toLowerCase().startsWith('your') ? 'the file' : 'a file'} />;
  else if (f.type === 'long_text') control = <textarea id={id} style={{ ...input, minHeight: 130, resize: 'vertical', fontSize: 14, lineHeight: 1.6, padding: '11px 13px' }} value={value || ''} onChange={e => onValue(e.target.value)} required={f.required} />;
  else if (f.type === 'dropdown') control = <select id={id} style={{ ...input, fontSize: 14, padding: '11px 13px' }} value={value || ''} onChange={e => onValue(e.target.value)} required={f.required}><option value="">Choose…</option>{f.options.map(o => <option key={o}>{o}</option>)}</select>;
  else {
    const inputType = { number: 'number', date: 'date', link: 'url' }[f.type] || 'text';
    control = <input id={id} type={inputType} style={{ ...input, fontSize: 14, padding: '11px 13px' }} value={value || ''} onChange={e => onValue(e.target.value)} required={f.required} placeholder={f.type === 'link' ? 'https://' : ''} />;
  }
  return <div><label htmlFor={id} style={qLabel}>{f.label}{f.required ? star : null}</label>{control}{help}</div>;
}

// Extra documents: several files at once, or a whole folder of them.
function OtherDocuments({ files, setFiles, max, types, used }) {
  const fileRef = useRef(null);
  const folderRef = useRef(null);
  const [skipped, setSkipped] = useState([]);
  const add = list => {
    const next = [...files];
    const left = [];
    let total = used + files.reduce((n, f) => n + f.size, 0);
    Array.from(list || []).forEach(f => {
      const ext = (f.name.match(/\.[^.]+$/) || [''])[0].toLowerCase();
      if (f.name.startsWith('.')) return; // hidden system files in folders
      if (!types.includes(ext)) left.push(`${f.name}: not a PDF, Word, text or picture file`);
      else if (f.size > MAX_FILE) left.push(`${f.name}: larger than 10 MB`);
      else if (next.some(x => x.name === f.name && x.size === f.size)) left.push(`${f.name}: already added`);
      else if (next.length >= max) left.push(`${f.name}: you can add up to ${max} documents`);
      else if (total + f.size > MAX_TOTAL) left.push(`${f.name}: all documents together must stay under 40 MB`);
      else { next.push(f); total += f.size; }
    });
    setFiles(next);
    setSkipped(left);
  };
  const btn = { ...primaryBtn, background: 'var(--bg2)', color: DARK, border: `1px solid ${BLUE}`, padding: '9px 14px', fontSize: 13.5 };
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <div onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); add(e.dataTransfer.files); }}
        style={{ padding: '18px 16px', borderRadius: 12, border: '1.5px dashed var(--border)', background: 'var(--bg3)', display: 'grid', gap: 10, justifyItems: 'center', textAlign: 'center' }}>
        <span style={{ fontSize: 13.5, color: 'var(--text2)', lineHeight: 1.5 }}>Certificates, transcripts, recommendation letters, an ID… Drop them here, or</span>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" style={btn} onClick={() => fileRef.current?.click()}><FilePlus2 size={16} /> Add files</button>
          <button type="button" style={btn} onClick={() => folderRef.current?.click()}><FolderOpen size={16} /> Add a folder</button>
        </div>
        <span style={muted}>Up to {max} documents, 10 MB each</span>
        <input ref={fileRef} type="file" hidden multiple accept={ACCEPT} onChange={e => { add(e.target.files); e.target.value = ''; }} />
        <input ref={folderRef} type="file" hidden webkitdirectory="" directory="" multiple onChange={e => { add(e.target.files); e.target.value = ''; }} />
      </div>
      {files.length > 0 && (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }} aria-label="Documents added">
          {files.map((f, i) => (
            <li key={`${f.name}-${f.size}`} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg2)' }}>
              <FileText size={16} color={DARK} style={{ flexShrink: 0 }} />
              <span style={{ flex: 1, minWidth: 0, fontSize: 13.5, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span>
              <span style={{ ...muted, flexShrink: 0 }}>{sizeText(f.size)}</span>
              <button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))} aria-label={`Remove ${f.name}`}
                style={{ border: 'none', background: 'transparent', color: 'var(--text3)', cursor: 'pointer', padding: 4, minHeight: 0, display: 'inline-flex' }}><X size={15} /></button>
            </li>
          ))}
        </ul>
      )}
      {skipped.length > 0 && (
        <div role="status" style={{ ...muted, padding: '8px 12px', borderRadius: 10, background: 'var(--bg3)' }}>
          Not added: {skipped.slice(0, 4).join('; ')}{skipped.length > 4 ? `; and ${skipped.length - 4} more` : ''}.
        </div>
      )}
    </div>
  );
}

function Section({ title, children, id, sub }) {
  return (
    <section id={id} style={{ ...card, padding: 'clamp(18px, 3.5vw, 28px)', display: 'grid', gap: 16, scrollMarginTop: 16 }}>
      <div style={{ display: 'grid', gap: 4 }}>
        <h2 style={{ ...type.section, fontSize: 19 }}>{title}</h2>
        {sub && <p style={{ ...muted, fontSize: 13.5, margin: 0 }}>{sub}</p>}
      </div>
      {children}
    </section>
  );
}

function Group({ title, children }) {
  return (
    <div style={{ display: 'grid', gap: 16, paddingTop: 18, borderTop: '1px solid var(--border)' }}>
      <h3 style={{ ...type.eyebrow, color: DARK, margin: 0 }}>{title}</h3>
      {children}
    </div>
  );
}

export default function ApplyJob() {
  const { token } = useParams();
  const [job, setJob] = useState(null);
  const [error, setError] = useState('');
  const [who, setWho] = useState({ name: '', email: '', phone: '', website: '' });
  const [answers, setAnswers] = useState({});
  const [files, setFiles] = useState({});
  const [others, setOthers] = useState([]);
  const [consent, setConsent] = useState(false);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState('');
  const [done, setDone] = useState(null);

  useEffect(() => {
    rApi.publicJob(token).then(r => {
      setJob(r.data.data);
      document.title = `${r.data.data.title} · ${r.data.data.company}`;
    }).catch(err => setError(err.response?.status === 404 ? 'This application link does not work. Ask the employer for the current one.' : errorText(err)));
  }, [token]);

  const shown = useMemo(() => (job?.form || []).filter(f => visible(f, answers)), [job, answers]);
  const formFileSize = shown.filter(f => f.type === 'file' && files[f.key]).reduce((n, f) => n + files[f.key].size, 0);

  const submit = async e => {
    e.preventDefault();
    setProblem('');
    if (!who.name.trim() || !who.email.trim()) { setProblem('Write your full name and email address.'); return; }
    const missing = shown.find(f => f.required && (f.type === 'file' ? !files[f.key] : f.type === 'checkboxes' ? !(answers[f.key] || []).length : !String(answers[f.key] || '').trim()));
    if (missing) { setProblem(`${missing.type === 'file' ? 'Attach' : 'Answer'} “${missing.label}”.`); return; }
    const tooBig = shown.find(f => f.type === 'file' && files[f.key] && files[f.key].size > MAX_FILE);
    if (tooBig) { setProblem(`${files[tooBig.key].name} is larger than 10 MB.`); return; }
    const form = new FormData();
    Object.entries(who).forEach(([k, v]) => form.append(k, v));
    const visibleKeys = new Set(shown.map(f => f.key));
    form.append('answers', JSON.stringify(Object.fromEntries(Object.entries(answers).filter(([k]) => visibleKeys.has(k)))));
    shown.filter(f => f.type === 'file' && files[f.key]).forEach(f => form.append(`file_${f.key}`, files[f.key]));
    others.forEach(f => form.append('documents', f));
    setSending(true);
    try {
      const res = await rApi.apply(token, form);
      setDone({ message: res.data.message, reference: res.data.data?.reference });
      window.scrollTo(0, 0);
    } catch (err) {
      setProblem(errorText(err, 'Your application did not go through. Try again.'));
    } finally {
      setSending(false);
    }
  };

  const page = { minHeight: '100vh', background: 'var(--bg)', color: 'var(--text)', padding: 'clamp(16px, 4vw, 40px) 14px 60px' };
  const wrap = { maxWidth: 780, margin: '0 auto', display: 'grid', gap: 18 };
  if (error) return <div style={page}><div style={{ ...wrap, ...card, padding: 32, textAlign: 'center', justifyItems: 'center' }}><Briefcase size={30} color={BLUE} /><p style={{ ...type.lead, margin: 0 }}>{error}</p></div></div>;
  if (!job) return <div style={{ ...page, display: 'flex', justifyContent: 'center', alignItems: 'center' }}><Loader2 className="animate-spin" color={BLUE} /></div>;

  const meta = { display: 'inline-flex', gap: 6, alignItems: 'center' };
  const header = (
    <header style={{ ...card, padding: 'clamp(20px, 4vw, 30px)', display: 'grid', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        {job.logo ? <img src={job.logo} alt="" style={{ width: 46, height: 46, borderRadius: 12, objectFit: 'cover' }} />
          : <span style={{ width: 46, height: 46, borderRadius: 12, background: SOFT, color: DARK, fontFamily: 'var(--font-display)', fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>{job.company.slice(0, 1)}</span>}
        <div style={{ display: 'grid' }}>
          <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>{job.company}</span>
          <span style={{ ...muted }}>is hiring</span>
        </div>
      </div>
      <h1 style={{ ...type.page, fontSize: 'clamp(26px, 4.5vw, 34px)' }}>{job.title}</h1>
      <div style={{ display: 'flex', gap: '8px 18px', flexWrap: 'wrap', fontSize: 14, color: 'var(--text2)' }}>
        {(job.department || job.employment_type) && <span style={meta}><Briefcase size={15} /> {[job.department, job.employment_type].filter(Boolean).join(' · ')}</span>}
        {job.location && <span style={meta}><MapPin size={15} /> {job.location}</span>}
        {job.deadline && <span style={meta}><CalendarDays size={15} /> Apply by {new Date(job.deadline).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</span>}
      </div>
      {job.open && !done && <a href="#apply" style={{ ...primaryBtn, textDecoration: 'none', justifySelf: 'start', padding: '11px 20px', fontSize: 14.5 }}>Apply now</a>}
    </header>
  );

  if (done) {
    return (
      <div style={page}><div style={wrap}>{header}
        <section style={{ ...card, padding: 'clamp(24px, 5vw, 40px)', textAlign: 'center', display: 'grid', gap: 12, justifyItems: 'center' }}>
          <span style={{ width: 64, height: 64, borderRadius: '50%', background: SOFT, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><CheckCircle2 size={34} color={BLUE} /></span>
          <h2 style={{ ...type.section, fontSize: 22 }}>Application sent</h2>
          <p style={{ ...type.lead, margin: 0, maxWidth: 520 }}>{done.message}</p>
          {done.reference && <p style={{ ...muted, fontSize: 13.5, margin: 0 }}>Your reference: <b style={{ color: 'var(--text)', fontSize: 15 }}>{done.reference}</b>. Keep it in case you contact {job.company}.</p>}
        </section>
      </div></div>
    );
  }

  const required = job.requirements.filter(r => r.kind === 'mandatory');
  const plus = job.requirements.filter(r => r.kind !== 'mandatory');
  return (
    <div style={page}>
      <div style={wrap}>
        {header}
        {job.description && (
          <Section title="About the job">
            <p style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 15, lineHeight: 1.75, color: 'var(--text)' }}>{job.description}</p>
          </Section>
        )}
        {job.requirements.length > 0 && (
          <Section title={`What ${job.company} is looking for`}>
            {[[required, 'Required', CheckCircle2], [plus, 'A plus', PlusCircle]].map(([items, title, Icon]) => items.length > 0 && (
              <div key={title} style={{ display: 'grid', gap: 10 }}>
                <h3 style={{ ...type.eyebrow, color: DARK, margin: 0 }}>{title}</h3>
                <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 10 }}>
                  {items.map(r => (
                    <li key={r.name} style={{ display: 'flex', gap: 11, alignItems: 'flex-start' }}>
                      <Icon size={18} color={BLUE} style={{ flexShrink: 0, marginTop: 2 }} />
                      <span style={{ display: 'grid', gap: 2 }}>
                        <b style={{ fontSize: 14.5, fontWeight: 600 }}>{r.name}</b>
                        <span style={{ fontSize: 13.5, color: 'var(--text2)', lineHeight: 1.55 }}>{r.condition}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </Section>
        )}
        {!job.open ? (
          <Section title="Applications">
            <p style={{ ...type.lead, margin: 0 }}>{job.closed_message}</p>
            {job.external_url && <a href={job.external_url} target="_blank" rel="noreferrer" style={{ ...primaryBtn, textDecoration: 'none', justifySelf: 'start' }}><ExternalLink size={15} /> Apply on {new URL(job.external_url).hostname}</a>}
            {job.google_form_url && <a href={job.google_form_url} target="_blank" rel="noreferrer" style={{ ...primaryBtn, textDecoration: 'none', justifySelf: 'start' }}><ExternalLink size={15} /> Apply with the Google Form</a>}
          </Section>
        ) : (
          <form onSubmit={submit} noValidate>
            <Section id="apply" title="Apply for this job" sub="Fields marked * are needed. It takes a few minutes.">
              {(job.external_url || job.google_form_url) && <p style={{ ...muted, fontSize: 13.5, margin: 0 }}>You can also apply {job.google_form_url ? <a href={job.google_form_url} target="_blank" rel="noreferrer" style={{ color: BLUE }}>with the Google Form</a> : null}{job.google_form_url && job.external_url ? ' or ' : ''}{job.external_url ? <a href={job.external_url} target="_blank" rel="noreferrer" style={{ color: BLUE }}>on {new URL(job.external_url).hostname}</a> : null}.</p>}
              <Group title="About you">
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
                  <div><label htmlFor="ap-name" style={qLabel}>Full name{star}</label><input id="ap-name" style={{ ...input, fontSize: 14, padding: '11px 13px' }} value={who.name} onChange={e => setWho(w => ({ ...w, name: e.target.value }))} autoComplete="name" required /></div>
                  <div><label htmlFor="ap-email" style={qLabel}>Email{star}</label><input id="ap-email" type="email" style={{ ...input, fontSize: 14, padding: '11px 13px' }} value={who.email} onChange={e => setWho(w => ({ ...w, email: e.target.value }))} autoComplete="email" required /></div>
                  <div><label htmlFor="ap-phone" style={qLabel}>Phone</label><input id="ap-phone" type="tel" style={{ ...input, fontSize: 14, padding: '11px 13px' }} value={who.phone} onChange={e => setWho(w => ({ ...w, phone: e.target.value }))} autoComplete="tel" /></div>
                </div>
                <div aria-hidden="true" style={{ position: 'absolute', left: -9999, width: 1, height: 1, overflow: 'hidden' }}>
                  <label>Website<input tabIndex={-1} autoComplete="off" value={who.website} onChange={e => setWho(w => ({ ...w, website: e.target.value }))} /></label>
                </div>
              </Group>
              {shown.length > 0 && (
                <Group title="Your application">
                  {shown.map(f => (
                    <Question key={f.key} f={f} value={answers[f.key]} file={files[f.key]}
                      onValue={v => setAnswers(a => ({ ...a, [f.key]: v }))} onFile={file => setFiles(x => ({ ...x, [f.key]: file }))} />
                  ))}
                </Group>
              )}
              <Group title="Other documents (optional)">
                <OtherDocuments files={others} setFiles={setOthers} max={job.max_other_documents || 10} types={job.file_types || ACCEPT.split(',')} used={formFileSize} />
              </Group>
              <div style={{ display: 'grid', gap: 14, paddingTop: 18, borderTop: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '12px 14px', borderRadius: 12, background: SOFT, fontSize: 13, lineHeight: 1.6 }}>
                  <ShieldCheck size={18} color={DARK} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>Only {job.company}'s hiring team sees your application. AI reads your documents and checks them against the requirements above, showing its evidence; people at {job.company} make every decision.</span>
                </div>
                <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 13.5, lineHeight: 1.55, cursor: 'pointer' }}>
                  <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} style={{ marginTop: 3 }} />
                  I confirm the information is true and agree that {job.company} may process it to consider my application.
                </label>
                {problem && <p role="alert" style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#C62828' }}>{problem}</p>}
                <button type="submit" style={{ ...primaryBtn, padding: '13px 20px', fontSize: 15, borderRadius: 12 }} disabled={sending || !consent}>
                  {sending ? <><Loader2 size={16} className="animate-spin" /> Sending…</> : 'Send my application'}
                </button>
              </div>
            </Section>
          </form>
        )}
        <p style={{ ...muted, textAlign: 'center', margin: 0 }}>Powered by AI Candidate Screening on RemoTeam</p>
      </div>
    </div>
  );
}
