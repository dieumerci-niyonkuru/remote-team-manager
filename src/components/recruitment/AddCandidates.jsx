// Bringing candidates in: a ZIP or folder (one sub-folder per candidate), or
// a spreadsheet / published Google Sheet of form answers.
import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { FileSpreadsheet, FolderUp, Loader2, RefreshCw, Upload } from 'lucide-react';
import { recruitment as rApi } from '../../services/api';
import errorText from '../../utils/errorText';
import { BLUE, Chip, DARK, Field, Notice, SOFT, card, ghostBtn, input, muted, primaryBtn, sizeText, smallBtn, when } from './kit';

function Progress({ value, total, label }) {
  const pct = total ? Math.round((value / total) * 100) : 0;
  return (
    <div style={{ display: 'grid', gap: 6 }} aria-live="polite">
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><span>{label}</span><b>{pct}%</b></div>
      <div style={{ height: 8, borderRadius: 4, background: 'var(--bg3)', overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${pct}%`, background: BLUE, transition: 'width .3s' }} />
      </div>
    </div>
  );
}

function ZipUpload({ vacancy, onDone }) {
  const [phase, setPhase] = useState('pick'); // pick, uploading, preview, reading, done
  const [sent, setSent] = useState(0);
  const [job, setJob] = useState(null);
  const [groups, setGroups] = useState([]);
  const [drag, setDrag] = useState(false);
  const filesRef = useRef(null);
  const folderRef = useRef(null);

  const send = async fileList => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const form = new FormData();
    files.forEach(f => { form.append('files', f); form.append('paths', f.webkitRelativePath || f.name); });
    setPhase('uploading');
    setSent(0);
    try {
      const res = await rApi.upload(vacancy.id, form, e => setSent(e.total ? e.loaded / e.total : 0));
      setJob(res.data);
      setGroups(res.data.groups.map(g => ({ ...g })));
      setPhase('preview');
    } catch (err) {
      toast.error(errorText(err, 'The upload did not go through.'));
      setPhase('pick');
    }
  };
  const start = async () => {
    setPhase('reading');
    try {
      let res = await rApi.confirmImport(job.id, groups);
      setJob(res.data);
      for (let i = 0; i < 2000; i += 1) {
        res = await rApi.processImport(job.id);
        setJob(res.data);
        if (res.data.status === 'done') break;
      }
      setPhase('done');
      onDone();
    } catch (err) {
      toast.error(errorText(err, 'Reading stopped. Open this vacancy again to carry on.'));
      setPhase('preview');
    }
  };

  if (phase === 'uploading') return <Progress value={sent} total={1} label="Uploading…" />;
  if (phase === 'reading') {
    const p = job?.progress || {};
    return <Progress value={p.read || 0} total={p.documents || 1} label={`Reading documents: ${p.read || 0} of ${p.documents || '…'}`} />;
  }
  if (phase === 'done' && job) {
    const s = job.summary || {};
    return (
      <div style={{ display: 'grid', gap: 10 }}>
        <Notice>
          <b>{s.candidates} candidates added.</b> {s.read} of {s.documents} documents read
          {s.scans_read_by_ai ? `, ${s.scans_read_by_ai} scans read by AI` : ''}{s.unreadable ? `, ${s.unreadable} could not be read` : ''}
          {s.unsupported ? `, ${s.unsupported} in a format that cannot be read yet` : ''}. {s.flagged ? `${s.flagged} have something worth a closer look.` : ''}
        </Notice>
        <div style={{ display: 'flex', gap: 8 }}><button style={ghostBtn} onClick={() => { setPhase('pick'); setJob(null); }}><Upload size={15} /> Upload more</button></div>
      </div>
    );
  }
  if (phase === 'preview' && job) {
    const used = groups.filter(g => !g.skip).length;
    return (
      <div style={{ display: 'grid', gap: 12 }}>
        <p style={{ fontSize: 13.5, margin: 0 }}>{job.files.length} files found. Check who each group of files belongs to; you can rename a candidate or leave a group out.</p>
        {job.problems.length > 0 && (
          <details style={{ ...card, padding: '8px 12px' }}>
            <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 700 }}>{job.problems.length} files skipped</summary>
            <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 12.5, color: 'var(--text2)' }}>{job.problems.slice(0, 100).map((p, i) => <li key={i}><b>{p.path}</b>: {p.reason}</li>)}</ul>
          </details>
        )}
        <div style={{ display: 'grid', gap: 8, maxHeight: 420, overflowY: 'auto' }}>
          {groups.map((g, i) => (
            <div key={g.key} style={{ ...card, padding: 10, opacity: g.skip ? 0.55 : 1, display: 'grid', gap: 6 }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <input style={{ ...input, flex: '1 1 200px' }} value={g.name} aria-label="Candidate name" onChange={e => setGroups(gs => gs.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                <span style={muted}>{g.files.length} files · {sizeText(g.size)}</span>
                <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12.5 }}>
                  <input type="checkbox" checked={!g.skip} onChange={() => setGroups(gs => gs.map((x, j) => (j === i ? { ...x, skip: !x.skip } : x)))} /> Import
                </label>
              </div>
              <div style={{ ...muted, fontSize: 11.5 }}>{g.files.map(id => job.files.find(f => f.id === id)?.name).filter(Boolean).join(' · ')}</div>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <button style={ghostBtn} onClick={() => { setPhase('pick'); setJob(null); }}>Start again</button>
          <button style={primaryBtn} disabled={!used} onClick={start}>Create {used} candidates and read their documents</button>
        </div>
      </div>
    );
  }
  return (
    <div onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
      onDrop={e => { e.preventDefault(); setDrag(false); send(e.dataTransfer.files); }}
      style={{ border: `2px dashed ${drag ? BLUE : 'var(--border)'}`, borderRadius: 14, padding: 26, textAlign: 'center', background: drag ? SOFT : 'transparent' }}>
      <FolderUp size={28} color={BLUE} />
      <p style={{ margin: '8px 0 4px', fontSize: 14, fontWeight: 700 }}>Drop a ZIP or documents here</p>
      <p style={{ ...muted, margin: '0 0 12px' }}>Best: one folder per candidate, for example <i>Candidate_001/CV.pdf</i>. PDF, Word, text, Excel and pictures; up to 25 MB a file.</p>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
        <button style={primaryBtn} onClick={() => filesRef.current?.click()}><Upload size={15} /> Choose a ZIP or files</button>
        <button style={ghostBtn} onClick={() => folderRef.current?.click()}><FolderUp size={15} /> Choose a folder</button>
      </div>
      <input ref={filesRef} type="file" multiple hidden accept=".zip,.pdf,.docx,.doc,.odt,.rtf,.txt,.csv,.xlsx,.png,.jpg,.jpeg,.webp" onChange={e => { send(e.target.files); e.target.value = ''; }} />
      <input ref={folderRef} type="file" hidden webkitdirectory="" directory="" multiple onChange={e => { send(e.target.files); e.target.value = ''; }} />
    </div>
  );
}

function SheetImport({ vacancy, onDone }) {
  const [file, setFile] = useState(null);
  const [url, setUrl] = useState(vacancy.sheet_url || '');
  const [preview, setPreview] = useState(null);
  const [mapping, setMapping] = useState(null);
  const [busy, setBusy] = useState('');

  const body = withMapping => {
    if (file) {
      const form = new FormData();
      form.append('file', file);
      if (withMapping) form.append('mapping', JSON.stringify(mapping));
      return form;
    }
    return withMapping ? { url, mapping } : { url };
  };
  const look = async () => {
    setBusy('look');
    try {
      const res = await rApi.sheet(vacancy.id, body(false));
      setPreview(res.data);
      setMapping(res.data.mapping);
    } catch (err) {
      toast.error(errorText(err, 'Could not read that sheet.'));
    } finally {
      setBusy('');
    }
  };
  const run = async () => {
    setBusy('import');
    try {
      const res = await rApi.sheet(vacancy.id, body(true));
      toast.success(res.message || 'Imported.');
      setPreview(null);
      setFile(null);
      onDone();
    } catch (err) {
      toast.error(errorText(err, 'Could not import.'));
    } finally {
      setBusy('');
    }
  };
  const sync = async () => {
    setBusy('sync');
    try {
      const res = await rApi.syncSheet(vacancy.id);
      toast.success(res.message || 'Synced.');
      onDone();
    } catch (err) {
      toast.error(errorText(err, 'Could not sync.'));
    } finally {
      setBusy('');
    }
  };

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {vacancy.sheet_url && (
        <Notice icon={FileSpreadsheet} action={<button style={smallBtn} onClick={sync} disabled={!!busy}>{busy === 'sync' ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />} Sync now</button>}>
          Connected to a Google Sheet{vacancy.sheet_synced_at ? `, last synced ${when(vacancy.sheet_synced_at)}` : ''}. Syncing adds only new responses.
        </Notice>
      )}
      {!preview ? (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
            <Field label="A published Google Sheet" hint="File → Share → Publish to web → Comma-separated values (.csv).">
              <input style={input} value={url} onChange={e => { setUrl(e.target.value); setFile(null); }} placeholder="https://docs.google.com/spreadsheets/d/e/…/pub?output=csv" />
            </Field>
            <Field label="…or a file" hint="Excel (.xlsx) or CSV, up to 5 MB.">
              <input type="file" accept=".csv,.xlsx" style={{ ...input, padding: 7 }} onChange={e => { setFile(e.target.files[0] || null); }} />
            </Field>
          </div>
          <div><button style={primaryBtn} disabled={(!file && !url.trim()) || busy === 'look'} onClick={look}>{busy === 'look' ? 'Reading…' : 'Read the sheet'}</button></div>
        </>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          <p style={{ fontSize: 13.5, margin: 0 }}>{preview.rows} rows found. Choose which column is which.</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
            {[['name', 'Name'], ['email', 'Email'], ['phone', 'Phone']].map(([k, l]) => (
              <Field key={k} label={`${l} column`}>
                <select style={input} value={mapping[k] || ''} onChange={e => setMapping(m => ({ ...m, [k]: e.target.value }))}>
                  <option value="">None</option>
                  {preview.columns.map(c => <option key={c}>{c}</option>)}
                </select>
              </Field>
            ))}
          </div>
          <div>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text2)' }}>Answers to read against the criteria</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
              {preview.columns.filter(c => ![mapping.name, mapping.email, mapping.phone].includes(c)).map(c => (
                <label key={c} style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12.5, padding: '4px 8px', border: '1px solid var(--border)', borderRadius: 8 }}>
                  <input type="checkbox" checked={mapping.answers.includes(c)} onChange={() => setMapping(m => ({ ...m, answers: m.answers.includes(c) ? m.answers.filter(x => x !== c) : [...m.answers, c] }))} /> {c}
                </label>
              ))}
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ borderCollapse: 'collapse', fontSize: 12, minWidth: '100%' }}>
              <thead><tr>{preview.columns.map(c => <th key={c} style={{ textAlign: 'left', padding: '6px 8px', borderBottom: '1px solid var(--border)', color: 'var(--text2)', whiteSpace: 'nowrap' }}>{c}</th>)}</tr></thead>
              <tbody>{preview.sample.map((row, i) => <tr key={i}>{preview.columns.map((c, j) => <td key={c} style={{ padding: '6px 8px', borderBottom: '1px solid var(--border)', maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{row[j]}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button style={ghostBtn} onClick={() => setPreview(null)}>Back</button>
            <button style={primaryBtn} disabled={busy === 'import' || (!mapping.name && !mapping.email)} onClick={run}>{busy === 'import' ? 'Importing…' : `Import ${preview.rows} rows`}</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AddCandidates({ vacancy, onDone, goTo }) {
  const upload = vacancy.channels.includes('upload');
  const sheet = vacancy.channels.includes('sheet') || vacancy.channels.includes('google_form');
  if (!vacancy.can?.import) return <Notice>Only HR managers and recruiters can add candidates.</Notice>;
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {!vacancy.approved_version && <Notice>You can add candidates now. They are assessed once the criteria are approved.</Notice>}
      {!upload && !sheet && (
        <Notice action={<button style={smallBtn} onClick={() => goTo('channels')}>Open Channels</button>}>
          ZIP upload and spreadsheets are turned off for this vacancy. Applications arrive through the channels you chose.
        </Notice>
      )}
      {upload && (
        <section style={{ ...card, padding: 16, display: 'grid', gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: 15, fontWeight: 800, display: 'flex', gap: 8, alignItems: 'center' }}><FolderUp size={17} color={DARK} /> Upload a ZIP or folder <Chip tone="muted">Private storage</Chip></h2>
          <ZipUpload vacancy={vacancy} onDone={onDone} />
        </section>
      )}
      {sheet && (
        <section style={{ ...card, padding: 16, display: 'grid', gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: 15, fontWeight: 800, display: 'flex', gap: 8, alignItems: 'center' }}><FileSpreadsheet size={17} color={DARK} /> Google Forms answers or a spreadsheet</h2>
          <SheetImport vacancy={vacancy} onDone={onDone} />
        </section>
      )}
    </div>
  );
}
