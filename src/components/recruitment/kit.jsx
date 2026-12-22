// Shared pieces for AI Candidate Screening: labels, chips, buttons, a dialog.
// Blue only; states are told apart by icon and words, not by colour alone.
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle, Check, CircleDot, Clock, Code2, ExternalLink, FileSpreadsheet, FolderUp, Globe, ListChecks, X,
} from 'lucide-react';

export const BLUE = '#1976D2';
export const DARK = '#1565C0';
export const DEEP = '#0D47A1';
export const SKY = '#2196F3';
export const LIGHT = '#42A5F5';
export const SOFT = 'rgba(25,118,210,0.10)';
export const SOFT_BORDER = 'rgba(25,118,210,0.28)';

export const card = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 14 };

// One type scale for every screening page: Outfit for headings and figures,
// Plus Jakarta Sans (the app's body font) for everything people read.
const DISPLAY = 'var(--font-display)';
export const type = {
  page: { fontFamily: DISPLAY, fontSize: 'clamp(22px, 2.6vw, 27px)', fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.2, color: 'var(--text)', margin: 0 },
  section: { fontFamily: DISPLAY, fontSize: 17, fontWeight: 700, letterSpacing: '-0.01em', lineHeight: 1.3, color: 'var(--text)', margin: 0 },
  title: { fontFamily: DISPLAY, fontSize: 15.5, fontWeight: 700, letterSpacing: '-0.005em', lineHeight: 1.35, color: 'var(--text)', margin: 0 },
  lead: { fontSize: 14.5, lineHeight: 1.65, color: 'var(--text2)', margin: 0 },
  body: { fontSize: 14, lineHeight: 1.6, color: 'var(--text)' },
  small: { fontSize: 12.5, lineHeight: 1.5, color: 'var(--text3)' },
  eyebrow: { fontSize: 11, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text3)' },
  figure: { fontFamily: DISPLAY, fontSize: 28, fontWeight: 700, lineHeight: 1.1, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums', color: 'var(--text)' },
};

// Names the browser tab while a screening page is open.
export function usePageTitle(title) {
  useEffect(() => {
    if (!title) return undefined;
    const before = document.title;
    document.title = `${title} · RemoTeam`;
    return () => { document.title = before; };
  }, [title]);
}

export function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many || `${one}s`}`;
}

export function IconTile({ icon: Icon, size = 40 }) {
  return (
    <span style={{ width: size, height: size, borderRadius: size / 3.6, background: SOFT, color: BLUE, flexShrink: 0,
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
      <Icon size={Math.round(size / 2)} />
    </span>
  );
}

export function PageHeader({ icon, title, children, actions, back }) {
  return (
    <header style={{ display: 'grid', gap: 10, marginBottom: 22 }}>
      {back}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', minWidth: 0, flex: '1 1 420px' }}>
          {icon && <IconTile icon={icon} size={44} />}
          <div style={{ minWidth: 0, display: 'grid', gap: 6 }}>
            <h1 style={type.page}>{title}</h1>
            {children}
          </div>
        </div>
        {actions && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>{actions}</div>}
      </div>
    </header>
  );
}

export function SectionTitle({ icon: Icon, children, action, as: Tag = 'h2', style }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', ...style }}>
      <Tag style={{ ...type.section, display: 'flex', alignItems: 'center', gap: 9 }}>
        {Icon && <Icon size={18} color={BLUE} />}{children}
      </Tag>
      {action}
    </div>
  );
}

export function StatTile({ icon: Icon, label, value, hint }) {
  return (
    <div style={{ ...card, padding: '16px 18px', display: 'flex', gap: 14, alignItems: 'center', minWidth: 0 }}>
      {Icon && <IconTile icon={Icon} size={42} />}
      <div style={{ minWidth: 0 }}>
        <div style={type.figure}>{value}</div>
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text2)', marginTop: 2 }}>{label}</div>
        {hint && <div style={{ ...type.small, fontSize: 11.5 }}>{hint}</div>}
      </div>
    </div>
  );
}
export const ghostBtn = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '8px 13px', borderRadius: 10,
  border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text2)', fontSize: 13, fontWeight: 600,
  cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap', minHeight: 0, lineHeight: 1.2,
};
export const primaryBtn = { ...ghostBtn, border: 'none', background: BLUE, color: '#fff' };
export const smallBtn = { ...ghostBtn, padding: '5px 9px', fontSize: 12, borderRadius: 8 };
export const input = {
  width: '100%', padding: '9px 11px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg3)',
  color: 'var(--text)', fontSize: 13.5, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box', minHeight: 0,
};
export const labelStyle = { display: 'block', fontSize: 12.5, fontWeight: 600, color: 'var(--text2)', marginBottom: 6 };
export const muted = { fontSize: 12.5, color: 'var(--text3)', lineHeight: 1.5 };

export const STAGES = [
  ['received', 'Application received'], ['processing', 'Documents processing'], ['assessed', 'AI assessment done'],
  ['verification', 'Verification pending'], ['review', 'HR review'], ['shortlisted', 'Shortlisted'],
  ['interview', 'Interview scheduled'], ['selected', 'Selected'], ['rejected', 'Rejected'], ['hired', 'Hired'],
];
export const STAGE_LABEL = Object.fromEntries(STAGES);
export const BANDS = [
  ['strong', 'Strong match'], ['possible', 'Possible match'], ['weak', 'Weak match'],
  ['missing_mandatory', 'Missing a must-have'], ['not_assessed', 'Not assessed'],
];
export const SOURCES = [
  ['upload', 'Uploaded files'], ['portal', 'Applied on RemoTeam'], ['google_form', 'Google Forms'],
  ['sheet', 'Spreadsheet'], ['api', 'API import'],
];
export const CATEGORIES = [
  ['education', 'Academic qualification'], ['experience', 'Professional experience'], ['skill', 'Technical skill'],
  ['soft_skill', 'Non-technical skill'], ['certification', 'Professional certification'], ['language', 'Language'],
  ['document', 'Document'], ['assessment', 'Assessment or exam'], ['interview', 'Interview'], ['other', 'Other'],
];
export const CATEGORY_LABEL = Object.fromEntries(CATEGORIES);
export const RECORDED = new Set(['assessment', 'interview']);
export const LEVELS = [
  ['certificate', 'Certificate'], ['diploma', 'Diploma'], ['advanced_diploma', 'Advanced diploma'],
  ['bachelor', "Bachelor's degree"], ['master', "Master's degree"], ['phd', 'Doctorate'],
];
export const LEVEL_LABEL = Object.fromEntries(LEVELS);
export const DOC_TYPES = [
  ['cv', 'CV'], ['degree', 'Degree or diploma'], ['transcript', 'Transcript'], ['certificate', 'Certificate'],
  ['experience_letter', 'Experience letter'], ['id', 'Identity document'], ['other', 'Other document'],
];
export const DOC_LABEL = { ...Object.fromEntries(DOC_TYPES), form: 'Form answers' };
export const RESULT_LABEL = { meets: 'Met', partial: 'Partly met', missing: 'Not met', awaiting: 'Waiting for result' };

export const CHANNELS = [
  { key: 'portal', label: 'Apply on RemoTeam', icon: Globe,
    desc: 'Candidates apply on RemoTeam: your own page for this job, with the form you design. Share its link or show it on Job Postings.' },
  { key: 'google_form', label: 'Google Forms', icon: ListChecks,
    desc: 'Candidates fill in your Google Form; its responses sheet comes in here.' },
  { key: 'sheet', label: 'Google Sheets or a spreadsheet', icon: FileSpreadsheet,
    desc: 'Import applicants from a published Google Sheet, an Excel file or a CSV.' },
  { key: 'upload', label: 'ZIP and folder upload', icon: FolderUp,
    desc: 'Upload a folder or ZIP with one sub-folder per candidate.' },
  { key: 'external', label: 'External application link', icon: ExternalLink,
    desc: 'Applications go through another site (a job board, your careers page).' },
  { key: 'api', label: 'API import', icon: Code2,
    desc: 'Another system sends applicants straight in.' },
];

const TONES = {
  solid: { background: BLUE, color: '#fff', border: `1px solid ${BLUE}` },
  deep: { background: DEEP, color: '#fff', border: `1px solid ${DEEP}` },
  soft: { background: SOFT, color: DARK, border: `1px solid ${SOFT_BORDER}` },
  outline: { background: 'transparent', color: DEEP, border: `1px solid ${SOFT_BORDER}` },
  muted: { background: 'var(--bg3)', color: 'var(--text3)', border: '1px solid var(--border)' },
};

export function Chip({ tone = 'soft', icon: Icon, children, title, style }) {
  return (
    <span title={title} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 8px', borderRadius: 999,
      fontSize: 11.5, fontWeight: 700, whiteSpace: 'nowrap', ...TONES[tone], ...style }}>
      {Icon && <Icon size={12} strokeWidth={2.6} />}{children}
    </span>
  );
}

export function BandChip({ band, label }) {
  const map = { strong: ['solid', Check], possible: ['soft', CircleDot], weak: ['outline', null],
    missing_mandatory: ['outline', AlertTriangle], not_assessed: ['muted', Clock] };
  const [tone, icon] = map[band] || ['muted', null];
  return <Chip tone={tone} icon={icon}>{label || Object.fromEntries(BANDS)[band] || band}</Chip>;
}

export function ResultChip({ status }) {
  const map = { meets: ['solid', Check], partial: ['soft', CircleDot], missing: ['outline', X], awaiting: ['muted', Clock] };
  const [tone, icon] = map[status] || ['muted', null];
  return <Chip tone={tone} icon={icon}>{RESULT_LABEL[status] || status}</Chip>;
}

export function MustHaves({ value, awaiting }) {
  if (value === true) return <Chip tone="solid" icon={Check}>All met</Chip>;
  if (value === false) return <Chip tone="outline" icon={AlertTriangle}>Not all met</Chip>;
  if (awaiting) return <Chip tone="muted" icon={Clock}>Waiting for results</Chip>;
  return <Chip tone="muted">Not assessed</Chip>;
}

export function ScoreBar({ score }) {
  if (score === null || score === undefined) return <span style={{ fontSize: 12, color: 'var(--text3)' }}>No score</span>;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 96 }} title={`Score ${score} of 100`}>
      <span style={{ flex: 1, height: 6, borderRadius: 3, background: 'var(--bg3)', overflow: 'hidden', minWidth: 50 }}>
        <span style={{ display: 'block', height: '100%', width: `${score}%`, background: BLUE, borderRadius: 3 }} />
      </span>
      <b style={{ fontSize: 12.5, color: 'var(--text)', fontVariantNumeric: 'tabular-nums', minWidth: 22, textAlign: 'right' }}>{score}</b>
    </span>
  );
}

export function Field({ label, hint, children, style }) {
  return (
    <label style={{ display: 'block', ...style }}>
      {label && <span style={labelStyle}>{label}</span>}
      {children}
      {hint && <span style={{ ...muted, display: 'block', marginTop: 4, fontSize: 11.5 }}>{hint}</span>}
    </label>
  );
}

export function Toggle({ checked, onChange, label, disabled }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled}
      onClick={() => onChange(!checked)}
      style={{ width: 38, height: 22, minHeight: 0, borderRadius: 999, border: 'none', padding: 2, cursor: disabled ? 'default' : 'pointer',
        background: checked ? BLUE : 'var(--border)', transition: 'background .15s', flexShrink: 0, opacity: disabled ? 0.6 : 1 }}>
      <span style={{ display: 'block', width: 18, height: 18, borderRadius: '50%', background: '#fff',
        transform: checked ? 'translateX(16px)' : 'none', transition: 'transform .15s' }} />
    </button>
  );
}

export function Dialog({ title, onClose, children, footer, width = 520 }) {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={title} className="no-sheet"
      style={{ position: 'fixed', inset: 0, zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14 }}>
      <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(3,10,25,0.55)' }} />
      <div style={{ ...card, position: 'relative', width: '100%', maxWidth: width, maxHeight: '90vh', display: 'flex',
        flexDirection: 'column', boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 18px', borderBottom: '1px solid var(--border)' }}>
          <h2 style={{ ...type.title, fontSize: 17 }}>{title}</h2>
          <button onClick={onClose} aria-label="Close" style={{ ...smallBtn, border: 'none', background: 'transparent' }}><X size={17} /></button>
        </div>
        <div style={{ padding: 18, overflowY: 'auto' }}>{children}</div>
        {footer && <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, padding: '12px 18px', borderTop: '1px solid var(--border)', flexWrap: 'wrap' }}>{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div role="tablist" style={{ display: 'flex', gap: 4, borderBottom: '1px solid var(--border)', overflowX: 'auto', marginBottom: 18 }}>
      {tabs.map(([key, label, badge]) => (
        <button key={key} role="tab" aria-selected={value === key} onClick={() => onChange(key)}
          style={{ padding: '11px 14px', border: 'none', background: 'transparent', cursor: 'pointer', fontFamily: 'inherit',
            fontSize: 14, fontWeight: value === key ? 700 : 600, whiteSpace: 'nowrap', minHeight: 0, marginBottom: -1,
            color: value === key ? BLUE : 'var(--text2)', borderBottom: `2px solid ${value === key ? BLUE : 'transparent'}` }}>
          {label}{badge ? <span style={{ marginLeft: 7, fontSize: 11, fontWeight: 700, padding: '1px 7px', borderRadius: 999, background: SOFT, color: DARK, fontVariantNumeric: 'tabular-nums' }}>{badge}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function Notice({ icon: Icon, children, action, tone = 'soft' }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '11px 14px', borderRadius: 12, flexWrap: 'wrap',
      background: tone === 'soft' ? SOFT : 'var(--bg2)', border: `1px solid ${SOFT_BORDER}`, fontSize: 13, color: 'var(--text)', lineHeight: 1.5 }}>
      {Icon && <Icon size={17} color={DARK} style={{ flexShrink: 0 }} />}
      <div style={{ flex: 1, minWidth: 200 }}>{children}</div>
      {action}
    </div>
  );
}

export function saveBlob(res, fallbackName) {
  const disposition = res.headers?.['content-disposition'] || '';
  const match = /filename="?([^";]+)"?/.exec(disposition);
  const url = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = match ? match[1] : fallbackName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function when(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) + ', '
    + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

export function sizeText(bytes) {
  if (!bytes && bytes !== 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
