// How candidates apply for this vacancy: each organisation chooses.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Copy, ExternalLink, Megaphone, RefreshCw, Save } from 'lucide-react';
import { recruitment as rApi } from '../../services/api';
import errorText from '../../utils/errorText';
import { BLUE, CHANNELS, DARK, Field, SOFT, Toggle, card, ghostBtn, input, muted, primaryBtn, smallBtn, type } from './kit';

const code = { display: 'block', whiteSpace: 'pre-wrap', wordBreak: 'break-all', fontSize: 12, background: 'var(--bg3)',
  border: '1px solid var(--border)', borderRadius: 10, padding: 12, fontFamily: 'ui-monospace, Consolas, monospace', color: 'var(--text)' };

export default function ChannelsPanel({ vacancy, reload, goTo }) {
  const editable = !!vacancy.can?.vacancy;
  const [state, setState] = useState({ channels: vacancy.channels, external_url: vacancy.external_url, google_form_url: vacancy.google_form_url });
  const [saving, setSaving] = useState(false);
  useEffect(() => setState({ channels: vacancy.channels, external_url: vacancy.external_url, google_form_url: vacancy.google_form_url }), [vacancy]);
  const dirty = JSON.stringify(state.channels) !== JSON.stringify(vacancy.channels)
    || state.external_url !== vacancy.external_url || state.google_form_url !== vacancy.google_form_url;
  const on = key => state.channels.includes(key);
  const toggle = key => setState(s => ({ ...s, channels: on(key) ? s.channels.filter(c => c !== key) : [...s.channels, key] }));

  const save = async (extra = {}) => {
    setSaving(true);
    try {
      const order = CHANNELS.map(c => c.key);
      const res = await rApi.updateVacancy(vacancy.id, { ...state, channels: [...state.channels].sort((a, b) => order.indexOf(a) - order.indexOf(b)), ...extra });
      toast.success(extra.new_link ? 'New link made. The old one no longer works.' : res.message || 'Saved.');
      await reload();
    } catch (err) {
      toast.error(errorText(err, 'Could not save the channels.'));
    } finally {
      setSaving(false);
    }
  };
  const link = `${window.location.origin}/apply/${vacancy.apply_token}`;
  const [posting, setPosting] = useState(false);
  const jobPostings = async show => {
    setPosting(true);
    try {
      const res = show ? await rApi.showOnJobPostings(vacancy.id, link) : await rApi.removeFromJobPostings(vacancy.id);
      toast.success(res.message);
      await reload();
    } catch (err) {
      toast.error(errorText(err, 'Could not change Job Postings.'));
    } finally {
      setPosting(false);
    }
  };
  const posted = vacancy.job_posting;
  const copy = text => navigator.clipboard?.writeText(text).then(() => toast.success('Copied.'), () => toast.error('Could not copy.'));
  const endpoint = `${window.location.origin}/api/recruitment/vacancies/${vacancy.id}/applications/`;

  const settings = {
    portal: (
      <div style={{ display: 'grid', gap: 8 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <code style={{ ...code, padding: '8px 10px', flex: '1 1 260px' }}>{link}</code>
          <button style={smallBtn} onClick={() => copy(link)}><Copy size={13} /> Copy</button>
          <a style={{ ...smallBtn, textDecoration: 'none' }} href={link} target="_blank" rel="noreferrer"><ExternalLink size={13} /> Open</a>
          {editable && <button style={smallBtn} disabled={saving} onClick={() => window.confirm('Make a new link? The current link will stop working.') && save({ new_link: true })}><RefreshCw size={13} /> New link</button>}
        </div>
        <p style={{ ...muted, margin: 0 }}>
          {vacancy.status !== 'open' ? 'The vacancy is not open, so the page says it is not taking applications. ' : ''}
          Design its questions on the <button style={{ ...smallBtn, padding: '0 4px', border: 'none', color: BLUE }} onClick={() => goTo('form')}>Application form</button> tab.
          New applications are read automatically when the hiring team opens this vacancy.
        </p>
        {vacancy.channels.includes('portal') && (
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '12px 14px', borderRadius: 12, background: posted ? SOFT : 'var(--bg3)', flexWrap: 'wrap', marginTop: 2 }}>
            <Megaphone size={18} color={DARK} style={{ flexShrink: 0 }} />
            <div style={{ flex: '1 1 260px', minWidth: 0 }}>
              <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text)' }}>{posted ? 'Shown on Job Postings' : 'Show it on Job Postings'}</div>
              <div style={{ ...muted }}>
                {posted
                  ? `Your workspace's Job Postings page lists this job; its Apply button opens this page, so people apply on RemoTeam. It stays up to date when you change the vacancy.${posted.live ? '' : ' It shows as closed there until the vacancy is open.'}`
                  : "List this job on your workspace's Job Postings page, with an Apply button that opens this application page."}
              </div>
            </div>
            {posted && <Link to="/jobs" style={{ ...smallBtn, textDecoration: 'none' }}>See it</Link>}
            {editable && (posted
              ? <button style={smallBtn} disabled={posting} onClick={() => jobPostings(false)}>Take it off</button>
              : <button style={{ ...smallBtn, background: BLUE, color: '#fff', border: 'none' }} disabled={posting} onClick={() => jobPostings(true)}><Megaphone size={13} /> Show on Job Postings</button>)}
          </div>
        )}
      </div>
    ),
    google_form: (
      <div style={{ display: 'grid', gap: 8 }}>
        <Field label="Your Google Form's link" hint="In Google Forms: Send → the link icon. Candidates use this form.">
          <input style={input} value={state.google_form_url} disabled={!editable} onChange={e => setState(s => ({ ...s, google_form_url: e.target.value }))} placeholder="https://forms.gle/…" />
        </Field>
        <p style={{ ...muted, margin: 0 }}>To bring the answers in: in the form, Responses → Link to Sheets. In that sheet, File → Share → Publish to web → choose
          “Comma-separated values (.csv)”, then paste that link on the <button style={{ ...smallBtn, padding: '0 4px', border: 'none', color: BLUE }} onClick={() => goTo('add')}>Add candidates</button> tab and press Sync whenever you like.</p>
      </div>
    ),
    sheet: <p style={{ ...muted, margin: 0 }}>Import from a published Google Sheet, an Excel file or a CSV on the <button style={{ ...smallBtn, padding: '0 4px', border: 'none', color: BLUE }} onClick={() => goTo('add')}>Add candidates</button> tab.</p>,
    upload: <p style={{ ...muted, margin: 0 }}>Upload a ZIP or a folder with one sub-folder per candidate on the <button style={{ ...smallBtn, padding: '0 4px', border: 'none', color: BLUE }} onClick={() => goTo('add')}>Add candidates</button> tab.</p>,
    external: (
      <Field label="Where people apply" hint="Shown on your application page. Bring those applications in with a ZIP, a spreadsheet or the API.">
        <input style={input} value={state.external_url} disabled={!editable} onChange={e => setState(s => ({ ...s, external_url: e.target.value }))} placeholder="https://careers.example.com/jobs/…" />
      </Field>
    ),
    api: (
      <div style={{ display: 'grid', gap: 8 }}>
        <p style={{ ...muted, margin: 0 }}>Send applicants as JSON with the sign-in token of a hiring team member (HR manager or recruiter), in an
          {' '}<code>Authorization: Bearer …</code> header. Up to 100 applicants and 10 documents each per request; files as base64.</p>
        <code style={code}>{`POST ${endpoint}
{
  "applicants": [{
    "name": "Ana Uwera", "email": "ana@example.com", "phone": "+250…",
    "reference": "your-own-id",
    "answers": { "Notice period": "1 month" },
    "documents": [
      { "name": "CV.pdf", "content_base64": "JVBERi0xLjQK…" },
      { "name": "Cover letter.txt", "text": "…" }
    ]
  }]
}`}</code>
        <button style={{ ...smallBtn, justifySelf: 'start' }} onClick={() => copy(endpoint)}><Copy size={13} /> Copy the address</button>
      </div>
    ),
  };

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <p style={{ ...type.lead, fontSize: 14 }}>Choose every way this vacancy takes applications. Wherever they come from, candidates are checked against the same approved criteria.</p>
      {CHANNELS.map(c => (
        <section key={c.key} style={{ ...card, padding: 16, display: 'grid', gap: 12, borderColor: on(c.key) ? 'rgba(25,118,210,0.35)' : 'var(--border)' }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <span style={{ width: 34, height: 34, borderRadius: 10, background: on(c.key) ? SOFT : 'var(--bg3)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <c.icon size={17} color={on(c.key) ? DARK : 'var(--text3)'} />
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <h3 style={type.title}>{c.label}</h3>
              <div style={{ ...muted, fontSize: 12.5, marginTop: 1 }}>{c.desc}</div>
            </div>
            <Toggle checked={on(c.key)} disabled={!editable} onChange={() => toggle(c.key)} label={c.label} />
          </div>
          {on(c.key) && settings[c.key]}
        </section>
      ))}
      {editable && (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button style={dirty ? primaryBtn : ghostBtn} disabled={!dirty || saving} onClick={() => save()}><Save size={15} /> {saving ? 'Saving…' : dirty ? 'Save channels' : 'Saved'}</button>
        </div>
      )}
    </div>
  );
}
