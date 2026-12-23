import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import {
  X, ArrowLeft, ArrowRight, Check, Loader2, Search, Sparkles, Camera, ImagePlus, AlertCircle,
  Building2, Rocket, GraduationCap, HeartHandshake, Briefcase, User, CheckSquare, MessageSquare,
  CalendarDays, FileText, Users, LifeBuoy, TrendingUp, Timer, BookOpen, Target, Square, Globe, Code,
  Map as MapIcon, PenTool, Megaphone, Clapperboard, Server, UserPlus, Wallet, Presentation, School,
  FlaskConical, ShoppingBag, Sun, Hash, FolderKanban, Mail,
} from 'lucide-react';
import { useStore } from '../../store';
import { useWorkspaceStore } from '../../store/workspaceStore';
import { ws as wsApi, invites, unwrapData } from '../../services/api';
import errorText from '../../utils/errorText';

// "Create a workspace": a few questions (who it's for, team size, what it's
// for), a starting template with real starter projects, tasks and channels
// (recommended from the answers, or suggested by AI), then a name, a picture
// and, optionally, the people to invite.

const KINDS = [
  { id: 'company', label: 'A company', desc: 'A team or department at work', Icon: Building2 },
  { id: 'startup', label: 'A startup', desc: 'Building something new, fast', Icon: Rocket },
  { id: 'school', label: 'School or class', desc: 'Students, teachers or a study group', Icon: GraduationCap },
  { id: 'nonprofit', label: 'A nonprofit', desc: 'A charity, club or volunteers', Icon: HeartHandshake },
  { id: 'freelance', label: 'Freelancer or agency', desc: 'Work you do for clients', Icon: Briefcase },
  { id: 'personal', label: 'Just me', desc: 'My own work, study or goals', Icon: User },
  { id: 'other', label: 'Something else', desc: 'A family, community or side project', Icon: Sparkles },
];
const SIZES = [{ v: '1', l: 'Just me' }, { v: '2-10', l: '2–10' }, { v: '11-50', l: '11–50' }, { v: '51-200', l: '51–200' }, { v: '200+', l: '200+' }];
const INDUSTRIES = ['Software and tech', 'Marketing and media', 'Design', 'Finance', 'Healthcare', 'Education',
  'Retail and online shops', 'Construction and property', 'Consulting', 'Other'];
const PURPOSES = [
  { id: 'projects', label: 'Projects and tasks', Icon: CheckSquare },
  { id: 'chat', label: 'Team chat', Icon: MessageSquare },
  { id: 'meetings', label: 'Meetings and calendar', Icon: CalendarDays },
  { id: 'docs', label: 'Notes and documents', Icon: FileText },
  { id: 'hr', label: 'Hiring and people', Icon: Users },
  { id: 'support', label: 'Customer support', Icon: LifeBuoy },
  { id: 'sales', label: 'Sales and clients', Icon: TrendingUp },
  { id: 'time', label: 'Time tracking', Icon: Timer },
  { id: 'school', label: 'Classes and homework', Icon: BookOpen },
  { id: 'personal', label: 'Personal goals', Icon: Target },
];
const DEFAULT_PURPOSES = {
  company: ['projects', 'chat'], startup: ['projects', 'chat'], school: ['school', 'chat'], nonprofit: ['projects', 'chat'],
  freelance: ['projects', 'time'], personal: ['personal'], other: ['projects'],
};
const ICONS = {
  Square, Globe, Code, Rocket, Map: MapIcon, PenTool, Megaphone, Clapperboard, TrendingUp, LifeBuoy, Server, Users,
  UserPlus, Wallet, Briefcase, Sparkles, Presentation, CalendarDays, HeartHandshake, GraduationCap, BookOpen, School,
  FlaskConical, ShoppingBag, Sun,
};
const STEPS = ['Who it’s for', 'A bit more', 'Starting point', 'Name and picture'];
const MAX_LOGO = 5 * 1024 * 1024;

const CSS = `
.cw-wrap{position:fixed;inset:0;z-index:500;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(10,25,55,.5);backdrop-filter:blur(3px)}
.cw-panel{width:min(1000px,100%);height:min(720px,100%);display:flex;background:var(--bg2);border-radius:20px;overflow:hidden;box-shadow:0 30px 80px rgba(13,71,161,.35);animation:cwIn .16s ease-out}
@keyframes cwIn{from{opacity:0;transform:translateY(8px) scale(.99)}to{opacity:1;transform:none}}
.cw-rail{width:250px;flex-shrink:0;padding:28px 22px;background:linear-gradient(170deg,#0D47A1,#1565C0 55%,#1976D2);color:#fff;display:flex;flex-direction:column}
.cw-rail h3{font-size:18px;font-weight:800;margin:0 0 4px}
.cw-rail p{font-size:12.5px;opacity:.85;margin:0 0 26px;line-height:1.5}
.cw-steps{display:flex;flex-direction:column;gap:6px}
.cw-step{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:10px;font-size:13.5px;font-weight:600;opacity:.65}
.cw-step i{width:24px;height:24px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-style:normal;font-size:12px;border:1.5px solid rgba(255,255,255,.6)}
.cw-step.on{opacity:1;background:rgba(255,255,255,.14)}.cw-step.on i{background:#fff;color:#1565C0;border-color:#fff}
.cw-step.ok{opacity:.9}.cw-step.ok i{background:rgba(255,255,255,.25);border-color:transparent}
.cw-rail-foot{margin-top:auto;font-size:12px;opacity:.8;line-height:1.5}
.cw-main{flex:1;min-width:0;display:flex;flex-direction:column}
.cw-head{position:relative;padding:24px 28px 14px}
.cw-kicker{font-size:12px;font-weight:700;color:#1976D2;text-transform:uppercase;letter-spacing:.06em;margin:0}
.cw-title{font-size:22px;font-weight:800;color:var(--text);margin:4px 0 0}
.cw-sub{font-size:13.5px;color:var(--text2);margin:4px 0 0}
.cw-x{position:absolute;right:18px;top:18px;width:34px;height:34px;min-height:0!important;border:none;border-radius:10px;background:var(--bg3);color:var(--text2);cursor:pointer;display:flex;align-items:center;justify-content:center}
.cw-body{flex:1;overflow-y:auto;padding:6px 28px 20px}
.cw-foot{display:flex;align-items:center;gap:10px;padding:14px 28px;border-top:1px solid var(--border)}
.cw-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:11px 20px;border:none;border-radius:11px;background:#1976D2;color:#fff;font-size:14px;font-weight:700;font-family:inherit;cursor:pointer;white-space:nowrap}
.cw-btn:hover{background:#1565C0}.cw-btn:disabled{opacity:.55;cursor:default}
.cw-btn-2{background:var(--bg2);color:#1565C0;border:1px solid rgba(25,118,210,.35)}.cw-btn-2:hover{background:var(--brand-bg)}
.cw-link{min-height:0!important;border:none;background:none;color:var(--text2);font-size:13.5px;font-weight:600;cursor:pointer;font-family:inherit;display:inline-flex;align-items:center;gap:6px;padding:8px 4px}
.cw-kinds{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px}
.cw-kind{display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:16px;border-radius:14px;border:1.5px solid var(--border);background:var(--bg2);cursor:pointer;text-align:left;font-family:inherit;color:var(--text);min-height:0!important;transition:border-color .15s,box-shadow .15s}
.cw-kind:hover{border-color:rgba(25,118,210,.5)}
.cw-kind[aria-pressed="true"]{border-color:#1976D2;box-shadow:0 0 0 3px rgba(25,118,210,.15);background:var(--brand-bg)}
.cw-kind b{font-size:15px}.cw-kind span{font-size:12.5px;color:var(--text2)}
.cw-ic{width:38px;height:38px;border-radius:11px;background:var(--brand-bg);color:#1976D2;display:flex;align-items:center;justify-content:center}
.cw-kind[aria-pressed="true"] .cw-ic{background:#1976D2;color:#fff}
.cw-q{margin-bottom:22px}
.cw-q h4{font-size:14.5px;font-weight:800;color:var(--text);margin:0 0 4px}
.cw-q p{font-size:12.5px;color:var(--text3);margin:0 0 10px}
.cw-chips{display:flex;flex-wrap:wrap;gap:8px}
.cw-chip{display:inline-flex;align-items:center;gap:7px;padding:8px 14px;min-height:0!important;border-radius:999px;border:1.5px solid var(--border);background:var(--bg2);color:var(--text);font-size:13px;font-weight:600;font-family:inherit;cursor:pointer}
.cw-chip:hover{border-color:rgba(25,118,210,.5)}
.cw-chip[aria-pressed="true"]{border-color:#1976D2;background:#1976D2;color:#fff}
.cw-input{width:100%;box-sizing:border-box;padding:11px 13px;border-radius:11px;border:1px solid var(--border);background:var(--bg)!important;color:var(--text);font-size:14px;font-family:inherit;outline:none;resize:vertical}
.cw-input:focus{border-color:#1976D2;box-shadow:0 0 0 3px rgba(25,118,210,.14)}
.cw-row{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.cw-label{display:block;font-size:12.5px;font-weight:700;color:var(--text2);margin-bottom:6px}
.cw-tools{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:12px}
.cw-search{position:relative;flex:1;min-width:200px}
.cw-search svg{position:absolute;left:12px;top:50%;transform:translateY(-50%);color:var(--text3)}
.cw-search .cw-input{padding-left:36px}
.cw-cats{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px}
.cw-cat{min-height:0!important;padding:5px 11px;border-radius:999px;border:1px solid var(--border);background:var(--bg2);color:var(--text2);font-size:12px;font-weight:700;font-family:inherit;cursor:pointer}
.cw-cat[aria-pressed="true"]{background:var(--brand-bg);border-color:rgba(25,118,210,.45);color:#1565C0}
.cw-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px}
.cw-tpl{position:relative;display:flex;flex-direction:column;gap:6px;padding:14px;border-radius:14px;border:1.5px solid var(--border);background:var(--bg2);text-align:left;cursor:pointer;font-family:inherit;color:var(--text);min-height:0!important}
.cw-tpl:hover{border-color:rgba(25,118,210,.5)}
.cw-tpl[aria-pressed="true"]{border-color:#1976D2;box-shadow:0 0 0 3px rgba(25,118,210,.15)}
.cw-tpl b{font-size:14px}.cw-tpl .cw-d{font-size:12.5px;color:var(--text2);line-height:1.45}
.cw-tpl .cw-m{font-size:11.5px;color:var(--text3);margin-top:auto}
.cw-badge{position:absolute;right:10px;top:10px;font-size:10.5px;font-weight:800;padding:2px 8px;border-radius:999px;background:#1976D2;color:#fff}
.cw-check{position:absolute;right:10px;top:10px;width:22px;height:22px;border-radius:50%;background:#1976D2;color:#fff;display:flex;align-items:center;justify-content:center}
.cw-sec{font-size:11.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--text3);margin:4px 0 10px}
.cw-ai{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border-radius:12px;background:linear-gradient(135deg,rgba(21,101,192,.08),rgba(66,165,245,.12));border:1px solid rgba(25,118,210,.25);font-size:13px;color:var(--text);margin-bottom:14px;line-height:1.5}
.cw-preview{margin-top:16px;padding:14px;border-radius:12px;background:var(--bg3);font-size:12.5px;color:var(--text2)}
.cw-preview b{color:var(--text)}
.cw-logo{display:flex;align-items:center;gap:16px;margin-bottom:18px}
.cw-logo-btn{position:relative;width:92px;height:92px;flex-shrink:0;min-height:0!important;padding:0;border-radius:22px;border:2px dashed rgba(25,118,210,.45);background:var(--brand-bg);color:#1976D2;cursor:pointer;display:flex;align-items:center;justify-content:center;overflow:hidden;font-size:30px;font-weight:800}
.cw-logo-btn.drag{border-color:#1976D2;background:rgba(25,118,210,.18)}
.cw-logo-btn img{width:100%;height:100%;object-fit:cover}
.cw-logo-btn .cw-cam{position:absolute;right:6px;bottom:6px;width:26px;height:26px;border-radius:50%;background:#1976D2;color:#fff;display:flex;align-items:center;justify-content:center}
.cw-done{max-width:520px;margin:20px auto;text-align:center}
.cw-done-list{display:grid;gap:8px;margin:18px 0;text-align:left}
.cw-done-list div{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:11px;background:var(--bg3);font-size:13.5px;color:var(--text)}
.cw-note{display:flex;gap:8px;align-items:flex-start;padding:10px 12px;border-radius:10px;background:var(--brand-bg);font-size:12.5px;color:var(--text2);text-align:left;line-height:1.5}
.cw-err{display:flex;gap:8px;align-items:flex-start;padding:10px 12px;border-radius:10px;background:rgba(198,40,40,.07);color:#C62828;font-size:13px;margin-top:10px}
.cw-spin{animation:cwSpin .8s linear infinite}@keyframes cwSpin{to{transform:rotate(360deg)}}
@media (max-width:760px){.cw-wrap{padding:0}.cw-panel{height:100%;border-radius:0}.cw-rail{display:none}.cw-head{padding:18px 18px 10px}.cw-body{padding:4px 18px 16px}.cw-foot{padding:12px 18px}.cw-row{grid-template-columns:1fr}.cw-title{font-size:19px;padding-right:40px}}
@media (prefers-reduced-motion:reduce){.cw-panel{animation:none}}
`;

const emptyAnswers = { kind: '', team_size: '', industry: '', purposes: [], school_role: '', school: '', course: '', about: '' };

// initialKind: the "How will you use RemoTeam?" answer from sign up, so the
// first question is already answered when the modal opens.
export default function CreateWorkspaceModal({ isOpen, onClose, onCreated, initialKind = '' }) {
  const { setActiveWorkspace } = useStore();
  const [step, setStep] = useState(0);
  const [a, setA] = useState(emptyAnswers);
  const [catalog, setCatalog] = useState(null);
  const [recommended, setRecommended] = useState([]);
  const [catalogError, setCatalogError] = useState('');
  const [template, setTemplate] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [ai, setAi] = useState(null);
  const [form, setForm] = useState({ name: '', description: '', emails: '', role: 'member' });
  const [logo, setLogo] = useState(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);
  const fileRef = useRef(null);
  const bodyRef = useRef(null);

  const reset = useCallback(() => {
    setStep(0); setA(emptyAnswers); setTemplate(''); setQuery(''); setCategory('All'); setAi(null);
    setForm({ name: '', description: '', emails: '', role: 'member' }); setLogo(null); setError(''); setDone(null); setBusy(false);
  }, []);

  const close = useCallback(() => {
    if (busy) return;
    if (done) onCreated?.(done.workspace);
    onClose?.();
    setTimeout(reset, 200);
  }, [busy, done, onClose, onCreated, reset]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, close]);

  useEffect(() => { bodyRef.current?.scrollTo?.(0, 0); setError(''); }, [step]);

  useEffect(() => {
    if (!isOpen || !initialKind || !DEFAULT_PURPOSES[initialKind]) return;
    setA(prev => (prev.kind ? prev : {
      ...prev, kind: initialKind, purposes: DEFAULT_PURPOSES[initialKind], team_size: initialKind === 'personal' ? '1' : prev.team_size,
    }));
    setStep(s => (s === 0 ? 1 : s));
  }, [isOpen, initialKind]);

  // Templates, with the ones that fit the answers so far.
  useEffect(() => {
    if (!isOpen || step !== 2) return undefined;
    let live = true;
    setCatalogError('');
    wsApi.templates({ kind: a.kind, purposes: a.purposes.join(',') })
      .then(res => {
        if (!live) return;
        const d = unwrapData(res);
        setCatalog(d);
        setRecommended(d.recommended || []);
        if (!template) setTemplate(d.recommended?.[0] || 'blank');
      })
      .catch(err => { if (live) setCatalogError(errorText(err, 'Templates didn’t load. Try again.')); });
    return () => { live = false; };
  }, [isOpen, step]); // eslint-disable-line react-hooks/exhaustive-deps

  const logoPreview = useMemo(() => (logo ? URL.createObjectURL(logo) : null), [logo]);
  useEffect(() => () => { if (logoPreview) URL.revokeObjectURL(logoPreview); }, [logoPreview]);

  const templates = catalog?.templates || [];
  const byId = useMemo(() => Object.fromEntries(templates.map(t => [t.id, t])), [templates]);
  const chosen = byId[template];
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return templates.filter(t => (category === 'All' || t.category === category)
      && (!q || `${t.name} ${t.description} ${t.category}`.toLowerCase().includes(q)));
  }, [templates, category, query]);

  if (!isOpen) return null;

  const set = (k, v) => setA(prev => ({ ...prev, [k]: v }));
  const pickKind = (kind) => {
    setA(prev => ({ ...prev, kind, purposes: prev.purposes.length ? prev.purposes : DEFAULT_PURPOSES[kind] || [], team_size: kind === 'personal' ? '1' : prev.team_size }));
    setTimeout(() => setStep(1), 120);
  };
  const togglePurpose = (id) => set('purposes', a.purposes.includes(id) ? a.purposes.filter(p => p !== id) : [...a.purposes, id]);

  const askAI = async () => {
    setAi({ loading: true });
    try {
      const d = unwrapData(await wsApi.suggest({ ...a, about: [a.about, a.course && `Class or subject: ${a.course}`].filter(Boolean).join('. ') }));
      setAi(d);
      setTemplate(d.template);
      setCategory('All');
      setQuery('');
      setForm(f => ({ ...f, name: d.name || f.name, description: d.description || f.description }));
    } catch (err) {
      setAi({ error: errorText(err, 'The AI couldn’t suggest anything just now.') });
    }
  };

  const goToName = () => {
    if (!form.name.trim()) {
      const fallback = a.kind === 'school' && a.school ? (a.course ? `${a.course} · ${a.school}` : a.school)
        : template && template !== 'blank' ? (byId[template]?.name || '') : '';
      setForm(f => ({ ...f, name: fallback.slice(0, 100), description: f.description || (template !== 'blank' ? byId[template]?.description || '' : '') }));
    }
    setStep(3);
  };

  const chooseLogo = (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error('Choose a picture (JPG, PNG, GIF or WebP).'); return; }
    if (file.size > MAX_LOGO) { toast.error('That picture is over 5 MB. Choose a smaller one.'); return; }
    setLogo(file);
  };

  const create = async () => {
    const name = form.name.trim();
    if (!name) { setError('Give the workspace a name.'); return; }
    const emails = form.emails.split(/[\s,;]+/).map(s => s.trim()).filter(Boolean);
    setBusy(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('name', name);
      fd.append('description', form.description.trim());
      fd.append('kind', a.kind);
      fd.append('team_size', a.team_size);
      fd.append('industry', a.kind === 'school' ? (a.school || '').slice(0, 80) : a.industry);
      fd.append('template', template || 'blank');
      a.purposes.forEach(p => fd.append('purposes', p));
      if (logo) fd.append('logo', logo);
      const res = await wsApi.create(fd);
      const created = unwrapData(res);
      let invited = null;
      if (emails.length) {
        try {
          const r = await invites.send({ workspace: created.id, emails, role: form.role });
          invited = { ...unwrapData(r), emailReady: r.meta?.email_ready ?? true };
        } catch (err) {
          invited = { sent: [], skipped: err.response?.data?.data?.skipped || [{ email: emails.join(', '), reason: errorText(err, 'Invitations weren’t sent.') }], emailReady: true };
        }
      }
      let workspace = created;
      try {
        const list = unwrapData(await wsApi.list()) || [];
        useWorkspaceStore.getState().setWorkspaces(list);
        workspace = list.find(w => w.id === created.id) || created;
      } catch { /* the switcher catches up on the next load */ }
      setDone({ workspace, setup: created.setup, invited });
    } catch (err) {
      setError(errorText(err, 'The workspace couldn’t be created. Try again.'));
    } finally { setBusy(false); }
  };

  const open = () => {
    setActiveWorkspace(done.workspace);
    close();
  };

  // ── Steps ──
  let title; let sub; let body; let next = null;
  if (done) {
    const s = done.setup || { projects: 0, tasks: 0, channels: [] };
    body = (
      <div className="cw-done" data-cw-done>
        <span style={{ display: 'inline-flex', width: 96, height: 96, borderRadius: 24, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg,#0D47A1,#42A5F5)', color: '#fff', fontSize: 34, fontWeight: 800 }}>
          {done.workspace.logo_url ? <img src={done.workspace.logo_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : done.workspace.name.charAt(0).toUpperCase()}
        </span>
        <h2 className="cw-title" style={{ marginTop: 14 }}>{done.workspace.name} is ready</h2>
        <p className="cw-sub">Here’s what we set up for you.</p>
        <div className="cw-done-list">
          {s.projects > 0 && <div><FolderKanban size={17} style={{ color: '#1976D2' }} /> {s.projects} {s.projects === 1 ? 'project' : 'projects'} with {s.tasks} starter tasks</div>}
          {s.channels?.length > 0 && <div><Hash size={17} style={{ color: '#1976D2' }} /> Chat channels: {s.channels.map(c => `#${c}`).join(', ')}</div>}
          {s.projects === 0 && <div><Square size={17} style={{ color: '#1976D2' }} /> An empty workspace, ready for your own projects</div>}
          {done.invited?.sent?.length > 0 && <div><Mail size={17} style={{ color: '#1976D2' }} /> Invited {done.invited.sent.length} {done.invited.sent.length === 1 ? 'person' : 'people'}</div>}
        </div>
        {done.invited?.sent?.length > 0 && !done.invited.emailReady && (
          <div className="cw-note"><AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1, color: '#1976D2' }} /> Email isn’t set up on this server yet, so invitations weren’t emailed. Copy their links from the Invitations page and send them yourself.</div>
        )}
        {done.invited?.skipped?.map(x => <div key={x.email} className="cw-err"><AlertCircle size={14} style={{ flexShrink: 0, marginTop: 1 }} /> {x.reason}</div>)}
      </div>
    );
    next = <button type="button" className="cw-btn" onClick={open} data-cw-open>Open {done.workspace.name} <ArrowRight size={16} /></button>;
  } else if (step === 0) {
    title = 'Who is this workspace for?';
    sub = 'We’ll suggest a setup that fits. You can change everything later.';
    body = (
      <div className="cw-kinds">
        {KINDS.map(k => (
          <button key={k.id} type="button" className="cw-kind" aria-pressed={a.kind === k.id} onClick={() => pickKind(k.id)} data-kind={k.id}>
            <span className="cw-ic"><k.Icon size={19} /></span><b>{k.label}</b><span>{k.desc}</span>
          </button>
        ))}
      </div>
    );
    next = <button type="button" className="cw-btn" disabled={!a.kind} onClick={() => setStep(1)}>Continue <ArrowRight size={16} /></button>;
  } else if (step === 1) {
    const isSchool = a.kind === 'school';
    title = isSchool ? 'Tell us about your class' : a.kind === 'personal' ? 'What do you want to keep track of?' : 'Tell us a bit more';
    sub = 'Pick what fits. Skip anything you’re not sure about.';
    body = (
      <>
        {isSchool && (
          <>
            <div className="cw-q"><h4>Are you a student or a teacher?</h4>
              <div className="cw-chips">{['Student', 'Teacher', 'Staff'].map(r => (
                <button key={r} type="button" className="cw-chip" aria-pressed={a.school_role === r.toLowerCase()} onClick={() => set('school_role', r.toLowerCase())} data-school-role={r.toLowerCase()}>{r}</button>
              ))}</div>
            </div>
            <div className="cw-q cw-row">
              <div><label className="cw-label" htmlFor="cw-school">School or university</label><input id="cw-school" className="cw-input" value={a.school} onChange={e => set('school', e.target.value)} maxLength={80} placeholder="Hillside High School" /></div>
              <div><label className="cw-label" htmlFor="cw-course">Class or subject</label><input id="cw-course" className="cw-input" value={a.course} onChange={e => set('course', e.target.value)} maxLength={60} placeholder="Biology 101" /></div>
            </div>
          </>
        )}
        {!isSchool && a.kind !== 'personal' && (
          <>
            <div className="cw-q"><h4>How many people will use it?</h4>
              <div className="cw-chips">{SIZES.map(s => (
                <button key={s.v} type="button" className="cw-chip" aria-pressed={a.team_size === s.v} onClick={() => set('team_size', s.v)} data-size={s.v}>{s.l}</button>
              ))}</div>
            </div>
            <div className="cw-q"><h4>What kind of work do you do?</h4>
              <div className="cw-chips">{INDUSTRIES.map(i => (
                <button key={i} type="button" className="cw-chip" aria-pressed={a.industry === i} onClick={() => set('industry', a.industry === i ? '' : i)}>{i}</button>
              ))}</div>
            </div>
          </>
        )}
        <div className="cw-q"><h4>What will you use it for?</h4><p>Pick as many as you like.</p>
          <div className="cw-chips">{PURPOSES.map(p => (
            <button key={p.id} type="button" className="cw-chip" aria-pressed={a.purposes.includes(p.id)} onClick={() => togglePurpose(p.id)} data-purpose={p.id}>
              <p.Icon size={14} /> {p.label}
            </button>
          ))}</div>
        </div>
        <div className="cw-q"><h4>Anything else? <span style={{ fontWeight: 500, color: 'var(--text3)' }}>(optional)</span></h4><p>A sentence about what you’re doing helps the AI suggest a setup.</p>
          <textarea className="cw-input" rows={2} maxLength={300} value={a.about} onChange={e => set('about', e.target.value)} placeholder={isSchool ? 'A group project on climate change, due in May' : 'We’re launching a new mobile app this spring'} data-about />
        </div>
      </>
    );
    next = <button type="button" className="cw-btn" onClick={() => setStep(2)} data-cw-next>Continue <ArrowRight size={16} /></button>;
  } else if (step === 2) {
    title = 'Pick a starting point';
    sub = 'Each one comes with starter projects, tasks and chat channels you can change.';
    const recs = recommended.map(id => byId[id]).filter(Boolean);
    const card = (t, rec) => {
      const Icon = ICONS[t.icon] || Square;
      return (
        <button key={`${rec ? 'r' : 'a'}-${t.id}`} type="button" className="cw-tpl" aria-pressed={template === t.id} onClick={() => setTemplate(t.id)} data-template={t.id}>
          {template === t.id ? <span className="cw-check"><Check size={13} /></span> : rec ? <span className="cw-badge">For you</span> : null}
          <span className="cw-ic"><Icon size={18} /></span>
          <b>{t.name}</b>
          <span className="cw-d">{t.description}</span>
          <span className="cw-m">{t.id === 'blank' ? 'Nothing added' : `${t.projects.length} ${t.projects.length === 1 ? 'project' : 'projects'} · ${t.task_count} tasks · ${t.channels.length} ${t.channels.length === 1 ? 'channel' : 'channels'}`}</span>
        </button>
      );
    };
    body = !catalog ? (
      catalogError ? <div className="cw-err"><AlertCircle size={15} /> {catalogError}</div>
        : <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><Loader2 size={24} className="cw-spin" style={{ color: '#1976D2' }} /></div>
    ) : (
      <>
        {ai && !ai.loading && (
          <div className="cw-ai" data-cw-ai>
            <Sparkles size={17} style={{ color: '#1976D2', flexShrink: 0, marginTop: 1 }} />
            <span>
              {ai.error ? ai.error : <>
                <b>{ai.ai ? 'AI suggestion' : 'Best match'}: {byId[ai.template]?.name}.</b> {ai.reason}
                {ai.name && <> Suggested name: <b>{ai.name}</b>.</>}
                {ai.notice && <span style={{ display: 'block', color: 'var(--text2)', marginTop: 4 }}>{ai.notice}</span>}
              </>}
            </span>
          </div>
        )}
        <div className="cw-tools">
          <div className="cw-search"><Search size={15} /><input className="cw-input" value={query} onChange={e => setQuery(e.target.value)} placeholder={`Search ${templates.length} templates`} aria-label="Search templates" /></div>
          <button type="button" className="cw-btn cw-btn-2" onClick={askAI} disabled={ai?.loading} data-cw-suggest>
            {ai?.loading ? <Loader2 size={15} className="cw-spin" /> : <Sparkles size={15} />} Suggest with AI
          </button>
        </div>
        {!query && category === 'All' && recs.length > 0 && (
          <>
            <div className="cw-sec">Recommended for you</div>
            <div className="cw-grid" style={{ marginBottom: 20 }}>{recs.map(t => card(t, true))}</div>
            <div className="cw-sec">All templates</div>
          </>
        )}
        <div className="cw-cats">
          {['All', ...(catalog.categories || [])].map(c => <button key={c} type="button" className="cw-cat" aria-pressed={category === c} onClick={() => setCategory(c)}>{c}</button>)}
        </div>
        {shown.length ? <div className="cw-grid">{shown.map(t => card(t, false))}</div>
          : <p style={{ fontSize: 13.5, color: 'var(--text2)' }}>No templates match “{query}”. Try another word, or start blank.</p>}
        {chosen && chosen.projects.length > 0 && (
          <div className="cw-preview" data-cw-preview>
            <b>{chosen.name}</b> adds {chosen.projects.map(p => `${p.name} (${p.tasks} tasks)`).join(', ')} and {chosen.channels.map(c => `#${c}`).join(', ')}.
          </div>
        )}
      </>
    );
    next = <button type="button" className="cw-btn" disabled={!template} onClick={goToName} data-cw-next>Continue <ArrowRight size={16} /></button>;
  } else {
    title = 'Name your workspace';
    sub = 'Add a picture so everyone recognises it: a logo, a team photo or a class picture.';
    const initials = (form.name || 'W').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
    body = (
      <>
        <div className="cw-logo">
          <button type="button" className={`cw-logo-btn${drag ? ' drag' : ''}`} onClick={() => fileRef.current?.click()} aria-label={logo ? 'Change the picture' : 'Add a picture'}
            onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
            onDrop={e => { e.preventDefault(); setDrag(false); chooseLogo(e.dataTransfer.files?.[0]); }} data-cw-logo>
            {logoPreview ? <img src={logoPreview} alt="" /> : form.name.trim() ? initials : <ImagePlus size={28} />}
            <span className="cw-cam"><Camera size={13} /></span>
          </button>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden onChange={e => { chooseLogo(e.target.files?.[0]); e.target.value = ''; }} data-cw-logo-input />
          <div style={{ fontSize: 13, color: 'var(--text2)', lineHeight: 1.5 }}>
            <b style={{ display: 'block', color: 'var(--text)', fontSize: 14 }}>Workspace picture</b>
            Click or drop a picture. Square pictures look best. Up to 5 MB.
            <div style={{ display: 'flex', gap: 12, marginTop: 4 }}>
              <button type="button" className="cw-link" style={{ color: '#1976D2', padding: 0 }} onClick={() => fileRef.current?.click()}>{logo ? 'Change picture' : 'Choose a picture'}</button>
              {logo && <button type="button" className="cw-link" style={{ padding: 0 }} onClick={() => setLogo(null)}>Remove</button>}
            </div>
          </div>
        </div>
        <div className="cw-q">
          <label className="cw-label" htmlFor="cw-name">Workspace name</label>
          <input id="cw-name" className="cw-input" value={form.name} onChange={e => { setForm(f => ({ ...f, name: e.target.value })); setError(''); }} maxLength={100} placeholder={a.kind === 'school' ? 'Biology 101 group' : 'Acme Marketing'} autoFocus data-cw-name />
        </div>
        <div className="cw-q">
          <label className="cw-label" htmlFor="cw-desc">What is it for? <span style={{ fontWeight: 500, color: 'var(--text3)' }}>(optional)</span></label>
          <textarea id="cw-desc" className="cw-input" rows={2} maxLength={300} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
        </div>
        {a.kind !== 'personal' && (
          <div className="cw-q">
            <label className="cw-label" htmlFor="cw-emails">Invite people now <span style={{ fontWeight: 500, color: 'var(--text3)' }}>(optional)</span></label>
            <div className="cw-row" style={{ gridTemplateColumns: '1fr 160px' }}>
              <textarea id="cw-emails" className="cw-input" rows={2} value={form.emails} onChange={e => setForm(f => ({ ...f, emails: e.target.value }))} placeholder="ana@example.com, sam@example.com" data-cw-emails />
              <select className="cw-input" value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))} aria-label="They join as">
                <option value="member">as Members</option><option value="admin">as Admins</option><option value="guest">as Guests</option>
              </select>
            </div>
            <p style={{ fontSize: 12, color: 'var(--text3)', margin: '6px 0 0' }}>They set up their profile and join from their invitation. You can also share an invite link later.</p>
          </div>
        )}
        {error && <div className="cw-err" role="alert"><AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} /> {error}</div>}
      </>
    );
    next = (
      <button type="button" className="cw-btn" disabled={busy} onClick={create} data-cw-create>
        {busy ? <Loader2 size={16} className="cw-spin" /> : <Check size={16} />} {busy ? 'Setting it up…' : 'Create workspace'}
      </button>
    );
  }

  // A portal to <body>: it's opened from places like the sidebar, whose
  // transform would otherwise squeeze a fixed overlay into the sidebar.
  return createPortal(
    <div className="cw-wrap" onMouseDown={e => { if (e.target === e.currentTarget) close(); }} data-create-workspace>
      <style>{CSS}</style>
      <div className="cw-panel no-sheet" role="dialog" aria-modal="true" aria-labelledby="cw-title">
        <aside className="cw-rail">
          <h3>New workspace</h3>
          <p>A home for your team, class or project: tasks, chat, notes and meetings in one place.</p>
          <div className="cw-steps">
            {STEPS.map((label, i) => {
              const state = done || i < step ? 'ok' : i === step ? 'on' : '';
              return <div key={label} className={`cw-step ${state}`}><i>{state === 'ok' ? <Check size={13} /> : i + 1}</i>{label}</div>;
            })}
          </div>
          <div className="cw-rail-foot">Everything here can be changed later in Settings.</div>
        </aside>
        <section className="cw-main">
          <header className="cw-head">
            {!done && <p className="cw-kicker">Step {step + 1} of {STEPS.length}</p>}
            {!done && <h2 className="cw-title" id="cw-title">{title}</h2>}
            {done && <h2 className="cw-title" id="cw-title" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Workspace created</h2>}
            {!done && <p className="cw-sub">{sub}</p>}
            <button type="button" className="cw-x" onClick={close} aria-label="Close" disabled={busy}><X size={17} /></button>
          </header>
          <div className="cw-body" ref={bodyRef}>{body}</div>
          <footer className="cw-foot">
            {!done && step > 0 && <button type="button" className="cw-link" onClick={() => setStep(s => s - 1)} disabled={busy}><ArrowLeft size={15} /> Back</button>}
            {!done && step === 1 && <button type="button" className="cw-link" onClick={() => setStep(2)} style={{ color: 'var(--text3)' }}>Skip</button>}
            <span style={{ marginLeft: 'auto' }} />
            {next}
          </footer>
        </section>
      </div>
    </div>,
    document.body,
  );
}
