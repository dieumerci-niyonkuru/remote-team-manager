// Every applicant's answers in one place, like a form's responses sheet:
// a summary per question, or the full table with one row per applicant.
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { BarChart3, Download, Inbox, Paperclip, Table2 } from 'lucide-react';
import { recruitment as rApi } from '../../services/api';
import errorText from '../../utils/errorText';
import LoadingSpinner from '../common/LoadingSpinner';
import { BLUE, DARK, IconTile, SOFT, card, ghostBtn, muted, plural, saveBlob, type, when } from './kit';

const KIND = {
  short_text: 'Short answer', long_text: 'Paragraph', number: 'Number', date: 'Date', dropdown: 'Dropdown',
  checkboxes: 'Checkboxes', yes_no: 'Yes or no', link: 'Link', file: 'Document',
};
const th = { textAlign: 'left', padding: '10px 12px', fontSize: 12, fontWeight: 700, color: 'var(--text2)', borderBottom: '1px solid var(--border)',
  background: 'var(--bg2)', verticalAlign: 'bottom', minWidth: 160, maxWidth: 280, lineHeight: 1.35 };
const td = { padding: '10px 12px', borderBottom: '1px solid var(--border)', fontSize: 13, verticalAlign: 'top', lineHeight: 1.5,
  maxWidth: 280, overflowWrap: 'anywhere' };

function Answer({ value, kind }) {
  if (!value) return <span style={{ color: 'var(--text3)' }}>No answer</span>;
  if (kind === 'file') return <span style={{ display: 'inline-flex', gap: 5, alignItems: 'flex-start' }}><Paperclip size={13} style={{ marginTop: 3, flexShrink: 0 }} color={DARK} />{value}</span>;
  if (kind === 'link' && /^https?:\/\//i.test(value)) return <a href={value} target="_blank" rel="noreferrer noopener" style={{ color: BLUE }} onClick={e => e.stopPropagation()}>{value}</a>;
  return <span style={{ whiteSpace: 'pre-wrap' }}>{value}</span>;
}

function Summary({ data }) {
  const [open, setOpen] = useState({});
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 380px), 1fr))', gap: 14 }}>
      {data.columns.map((col, i) => {
        const s = data.summary[i];
        const answered = data.rows.filter(r => r.answers[col.key]);
        const shown = open[col.key] ? answered : answered.slice(0, 4);
        return (
          <section key={col.key} style={{ ...card, padding: 18, display: 'grid', gap: 12, alignContent: 'start' }}>
            <div>
              <div style={{ ...type.eyebrow, marginBottom: 4 }}>{KIND[col.type] || 'From a sheet or the API'}</div>
              <h3 style={type.title}>{col.label}</h3>
              <div style={{ ...type.small, marginTop: 3 }}>{s.answered} of {plural(data.total, 'applicant')} answered</div>
            </div>
            {s.counts ? (
              <div style={{ display: 'grid', gap: 9 }}>
                {s.counts.map(c => {
                  const pct = s.answered ? Math.round((c.count / s.answered) * 100) : 0;
                  return (
                    <div key={c.option} style={{ display: 'grid', gap: 4 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 13.5 }}>
                        <span style={{ fontWeight: 600 }}>{c.option}</span>
                        <span style={{ color: 'var(--text2)', fontVariantNumeric: 'tabular-nums' }}>{c.count} · {pct}%</span>
                      </div>
                      <div style={{ height: 8, borderRadius: 4, background: 'var(--bg3)', overflow: 'hidden' }} aria-hidden="true">
                        <div style={{ width: `${pct}%`, height: '100%', background: BLUE, borderRadius: 4 }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : answered.length === 0 ? <p style={{ ...muted, margin: 0 }}>Nobody has answered yet.</p> : (
              <div style={{ display: 'grid', gap: 0 }}>
                {s.average !== undefined && <div style={{ ...type.figure, fontSize: 22, marginBottom: 6 }}>{s.average} <span style={{ ...type.small, fontFamily: 'inherit' }}>on average</span></div>}
                {shown.map(r => (
                  <div key={r.id} style={{ padding: '9px 0', borderTop: '1px solid var(--border)', fontSize: 13.5, lineHeight: 1.55 }}>
                    <Link to={`/recruitment/candidates/${r.id}`} style={{ fontSize: 12.5, fontWeight: 700, color: BLUE, textDecoration: 'none' }}>{r.name}</Link>
                    <div style={{ marginTop: 2, display: '-webkit-box', WebkitLineClamp: open[col.key] ? 'unset' : 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      <Answer value={r.answers[col.key]} kind={col.type} />
                    </div>
                  </div>
                ))}
                {answered.length > 4 && (
                  <button style={{ ...ghostBtn, justifySelf: 'start', marginTop: 6, padding: '6px 10px', fontSize: 12.5 }} onClick={() => setOpen(o => ({ ...o, [col.key]: !o[col.key] }))}>
                    {open[col.key] ? 'Show fewer' : `Show all ${answered.length}`}
                  </button>
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

function Sheet({ data }) {
  const navigate = useNavigate();
  return (
    <div style={{ ...card, overflow: 'auto', maxHeight: '70vh' }}>
      <table style={{ borderCollapse: 'separate', borderSpacing: 0, width: '100%' }}>
        <thead style={{ position: 'sticky', top: 0, zIndex: 2 }}>
          <tr>
            <th style={{ ...th, position: 'sticky', left: 0, zIndex: 3, minWidth: 200, borderRight: '1px solid var(--border)' }}>Applicant</th>
            <th style={{ ...th, minWidth: 140 }}>Applied</th>
            {data.columns.map(c => <th key={c.key} style={th} title={c.label}>{c.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {data.rows.map(r => (
            <tr key={r.id} className="tv-row" onClick={() => navigate(`/recruitment/candidates/${r.id}`)} style={{ cursor: 'pointer' }}>
              <td style={{ ...td, position: 'sticky', left: 0, background: 'var(--bg2)', zIndex: 1, minWidth: 200, borderRight: '1px solid var(--border)' }}>
                <div style={{ fontWeight: 700 }}>{r.name}</div>
                <div style={{ ...muted, fontSize: 12 }}>{r.email || 'No email'}</div>
              </td>
              <td style={{ ...td, whiteSpace: 'nowrap' }}>
                <div>{when(r.applied_at)}</div>
                <div style={{ ...muted, fontSize: 12 }}>{r.source_label}</div>
              </td>
              {data.columns.map(c => (
                <td key={c.key} style={td}>
                  <div style={{ display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' }} title={r.answers[c.key] || ''}>
                    <Answer value={r.answers[c.key]} kind={c.type} />
                  </div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Responses({ vacancy, version, goTo }) {
  const [data, setData] = useState(null);
  const [view, setView] = useState('summary');
  useEffect(() => {
    rApi.responses(vacancy.id).then(r => setData(r.data)).catch(err => { toast.error(errorText(err, 'Could not load the answers.')); setData(false); });
  }, [vacancy.id, version]);
  const answeredAny = useMemo(() => (data ? data.rows.some(r => Object.values(r.answers).some(Boolean)) : false), [data]);

  if (data === null) return <div style={{ padding: 30, display: 'flex', justifyContent: 'center' }}><LoadingSpinner /></div>;
  if (data === false) return null;
  const download = async () => {
    try { saveBlob(await rApi.exportCsv(vacancy.id), 'answers.csv'); } catch (err) { toast.error(errorText(err, 'Could not download.')); }
  };
  const seg = active => ({ ...ghostBtn, border: 'none', borderRadius: 8, padding: '7px 12px', background: active ? 'var(--bg2)' : 'transparent',
    color: active ? DARK : 'var(--text2)', boxShadow: active ? '0 1px 3px rgba(0,0,0,0.12)' : 'none' });

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <style>{'.tv-row:hover td { background: rgba(25,118,210,0.05) !important; }'}</style>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <div style={{ display: 'grid', gap: 2, maxWidth: 700 }}>
          <p style={{ ...type.lead, fontSize: 14, margin: 0 }}>Everything applicants told you, from the RemoTeam application page, Google Forms, sheets and the API.</p>
          <span style={type.small}>{plural(data.total, 'applicant')} · {plural(data.columns.length, 'question')}</span>
        </div>
        {answeredAny && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <div role="tablist" aria-label="How to show the answers" style={{ display: 'inline-flex', padding: 3, borderRadius: 10, background: 'var(--bg3)' }}>
              <button role="tab" aria-selected={view === 'summary'} style={seg(view === 'summary')} onClick={() => setView('summary')}><BarChart3 size={15} /> Summary</button>
              <button role="tab" aria-selected={view === 'table'} style={seg(view === 'table')} onClick={() => setView('table')}><Table2 size={15} /> Every answer</button>
            </div>
            <button style={ghostBtn} onClick={download}><Download size={15} /> Download</button>
          </div>
        )}
      </div>
      {!answeredAny ? (
        <div style={{ ...card, padding: 32, display: 'grid', justifyItems: 'center', gap: 8, textAlign: 'center' }}>
          <IconTile icon={Inbox} size={48} />
          <h3 style={{ ...type.section, marginTop: 6 }}>No answers yet</h3>
          <p style={{ ...type.lead, fontSize: 14, maxWidth: 520 }}>
            When people apply on RemoTeam, their answers to your application form show here, and so do the answers
            that come in from Google Forms, sheets and the API.
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', marginTop: 4 }}>
            <button style={{ ...ghostBtn, background: SOFT, color: DARK, border: 'none' }} onClick={() => goTo('form')}>Design the application form</button>
            <button style={ghostBtn} onClick={() => goTo('channels')}>Share the application page</button>
          </div>
        </div>
      ) : view === 'summary' ? <Summary data={data} /> : <Sheet data={data} />}
    </div>
  );
}
