// AI Candidate Screening: the vacancies of this workspace and its hiring team.
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  BadgeCheck, Briefcase, CalendarDays, ClipboardCheck, Download, FileSearch, History, Lock, Megaphone, Plus, ShieldCheck,
  Trash2, UserPlus, Users, UsersRound,
} from 'lucide-react';
import { useStore } from '../store';
import { recruitment as rApi } from '../services/api';
import errorText from '../utils/errorText';
import LoadingSpinner from '../components/common/LoadingSpinner';
import {
  BLUE, CHANNELS, Chip, DARK, Dialog, Field, IconTile, Notice, PageHeader, SectionTitle, StatTile, card, ghostBtn, input,
  muted, plural, primaryBtn, smallBtn, type, usePageTitle,
} from '../components/recruitment/kit';
import { UpcomingInterviews } from '../components/recruitment/Interviews';

const ROLES = [
  ['hr_manager', 'HR manager', 'Everything: vacancies, criteria, decisions'],
  ['recruiter', 'Recruiter', 'Adds and moves candidates, corrects details'],
  ['verifier', 'Verification officer', 'Requests and records verification results'],
  ['panel', 'Interview panel', 'Sees candidates, records interview results and notes'],
];

const STEPS = [
  [ClipboardCheck, 'Set your criteria', 'Qualifications, experience, skills, documents and tests: what this job needs, approved by HR.'],
  [Users, 'Collect applications', 'Candidates apply on RemoTeam, or come in from Google Forms, a sheet, a ZIP or the API.'],
  [FileSearch, 'Check every applicant', 'AI reads each document and shows the evidence for every requirement.'],
  [BadgeCheck, 'You decide', 'Nobody is rejected by a score. Your team reviews, verifies and decides.'],
];

// The old Candidates page kept applicants in this browser only. It started
// with five made-up people; anyone else was typed in by someone here.
const OLD_KEY = 'rtm-interviews';
const OLD_SAMPLES = new Set(['alex.r@email.com', 'priya.p@email.com', 'marcus.t@email.com', 'emma.w@email.com', 'yuki.t@email.com']);

function oldCandidates() {
  try {
    const data = JSON.parse(localStorage.getItem(OLD_KEY) || 'null');
    return (data?.candidates || []).filter(c => c && c.name && !OLD_SAMPLES.has(String(c.email || '').toLowerCase()));
  } catch {
    return [];
  }
}

function csvCell(value) {
  let s = String(value ?? '');
  // A spreadsheet runs a cell that starts with = + - @ as a formula; phone numbers stay as they are.
  if (/^[=+\-@\t\r]/.test(s) && !/^[+-]?[\d\s().-]+$/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

function OldCandidates() {
  const [list, setList] = useState(oldCandidates);
  if (!list.length) return null;
  const download = () => {
    const header = ['Name', 'Email', 'Phone', 'Role applied for', 'Department', 'Location', 'Source', 'Applied on', 'Stage', 'Rating',
      'Salary expectation', 'Notes', 'Interviews'];
    const rows = list.map(c => [c.name, c.email, c.phone, c.role, c.department, c.location, c.source, c.appliedDate, c.stage,
      c.rating || '', c.salary, c.notes, (c.interviews || []).map(i => `${i.type} on ${i.date} with ${i.interviewer} (${i.status}${i.rating ? `, ${i.rating}/5` : ''})${i.feedback ? `: ${i.feedback}` : ''}`).join('; ')]);
    const csv = [header, ...rows].map(r => r.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'candidates-from-this-browser.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const remove = () => {
    if (!window.confirm('Remove these candidates from this browser? Download them first if you still need them.')) return;
    localStorage.removeItem(OLD_KEY);
    setList([]);
  };
  return (
    <div style={{ marginBottom: 18 }}>
      <Notice icon={History} action={<span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <button style={smallBtn} onClick={download}><Download size={13} /> Download spreadsheet</button>
        <button style={smallBtn} onClick={remove}>Remove from this browser</button>
      </span>}>
        <b>{plural(list.length, 'candidate')} from the old Candidates page {list.length === 1 ? 'is' : 'are'} saved only in this browser.</b> Your
        hiring team cannot see them. Download the spreadsheet, then add it to a vacancy under Add candidates
        (Google Forms answers or a spreadsheet).
      </Notice>
    </div>
  );
}

function VacancyCard({ v }) {
  const channels = CHANNELS.filter(c => v.channels.includes(c.key));
  const figures = [[v.stats?.candidates || 0, 'candidates'], [v.stats?.by_band?.strong || 0, 'strong match'],
    [v.stats?.meets_mandatory || 0, 'meet must-haves']];
  return (
    <Link to={`/recruitment/vacancies/${v.id}`} className="tv-vacancy"
      style={{ ...card, padding: 18, textDecoration: 'none', color: 'var(--text)', display: 'grid', gap: 14, alignContent: 'start' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
        <div style={{ minWidth: 0 }}>
          <h3 style={{ ...type.title, fontSize: 16.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v.title}</h3>
          <div style={{ ...type.small, marginTop: 3 }}>{[v.department, v.location, v.employment_type].filter(Boolean).join(' · ') || 'No details yet'}</div>
        </div>
        <Chip tone={v.status === 'open' ? 'solid' : 'muted'}>{v.status === 'open' ? 'Open' : v.status === 'draft' ? 'Draft' : 'Closed'}</Chip>
      </div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {v.approved_version ? <Chip tone="soft" icon={ShieldCheck}>Criteria v{v.approved_version}</Chip> : <Chip tone="outline">Criteria not approved yet</Chip>}
        {v.draft_changed && v.approved_version > 0 && <Chip tone="outline">Changes to approve</Chip>}
        {v.job_posting && <Chip tone="soft" icon={Megaphone}>On Job Postings</Chip>}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)', padding: '12px 0' }}>
        {figures.map(([n, label], i) => (
          <div key={label} style={{ paddingLeft: i ? 12 : 0, borderLeft: i ? '1px solid var(--border)' : 'none' }}>
            <div style={{ ...type.figure, fontSize: 22 }}>{n}</div>
            <div style={{ ...type.small, fontSize: 12 }}>{label}</div>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <span style={{ display: 'inline-flex', gap: 7, color: DARK, alignItems: 'center' }} aria-label={`Applications through: ${channels.map(c => c.label).join(', ') || 'nothing yet'}`}>
          {channels.map(c => <c.icon key={c.key} size={15} aria-hidden="true"><title>{c.label}</title></c.icon>)}
          {v.channels.includes('portal') && <span style={{ fontSize: 12, fontWeight: 600 }}>Apply on RemoTeam</span>}
        </span>
        {v.deadline && <span style={{ ...type.small, fontSize: 12, display: 'inline-flex', gap: 5, alignItems: 'center' }}><CalendarDays size={13} /> Closes {new Date(v.deadline).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>}
      </div>
    </Link>
  );
}

function NewVacancy({ wid, onClose, onCreated }) {
  const [form, setForm] = useState({ title: '', department: '', location: '', employment_type: 'Full-time', deadline: '',
    description: '', channels: ['upload', 'portal'] });
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const toggle = key => set('channels', form.channels.includes(key) ? form.channels.filter(c => c !== key) : [...form.channels, key]);
  const save = async () => {
    setSaving(true);
    try {
      const channels = form.channels.filter(c => !['external', 'google_form'].includes(c));
      const res = await rApi.createVacancy({ ...form, channels, workspace: wid, deadline: form.deadline || null });
      toast.success('Vacancy created. Now set its criteria.');
      onCreated(res.data);
    } catch (err) {
      toast.error(errorText(err, 'Could not create the vacancy.'));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog title="New vacancy" onClose={onClose} width={600}
      footer={<>
        <button style={ghostBtn} onClick={onClose}>Cancel</button>
        <button style={primaryBtn} disabled={saving || !form.title.trim()} onClick={save}>{saving ? 'Creating…' : 'Create vacancy'}</button>
      </>}>
      <div style={{ display: 'grid', gap: 12 }}>
        <Field label="Job title"><input style={input} value={form.title} onChange={e => set('title', e.target.value)} placeholder="For example: Software Engineer" autoFocus /></Field>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
          <Field label="Department"><input style={input} value={form.department} onChange={e => set('department', e.target.value)} /></Field>
          <Field label="Location"><input style={input} value={form.location} onChange={e => set('location', e.target.value)} placeholder="Kigali, or Remote" /></Field>
          <Field label="Type"><select style={input} value={form.employment_type} onChange={e => set('employment_type', e.target.value)}>
            {['Full-time', 'Part-time', 'Contract', 'Internship', 'Temporary'].map(t => <option key={t}>{t}</option>)}
          </select></Field>
          <Field label="Deadline"><input type="date" style={input} value={form.deadline} onChange={e => set('deadline', e.target.value)} /></Field>
        </div>
        <Field label="Job description" hint="Used on the application page, and by AI to suggest criteria if you ask it to.">
          <textarea style={{ ...input, minHeight: 110, resize: 'vertical' }} value={form.description} onChange={e => set('description', e.target.value)} />
        </Field>
        <div>
          <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text2)' }}>How will candidates apply?</span>
          <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
            {CHANNELS.filter(c => !['external', 'google_form'].includes(c.key)).map(c => (
              <label key={c.key} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', cursor: 'pointer', fontSize: 13.5, lineHeight: 1.5 }}>
                <input type="checkbox" checked={form.channels.includes(c.key)} onChange={() => toggle(c.key)} style={{ marginTop: 4 }} />
                <span><b style={{ fontWeight: 600 }}>{c.label}</b><span style={{ ...muted, display: 'block' }}>{c.desc}</span></span>
              </label>
            ))}
          </div>
          <p style={{ ...muted, margin: '6px 0 0' }}>Google Forms and external links need a link, so you add them on the vacancy's Channels tab.</p>
        </div>
      </div>
    </Dialog>
  );
}

function HiringTeam({ wid, team, reload }) {
  const [adding, setAdding] = useState({ user: '', role: 'recruiter' });
  const add = async () => {
    try {
      const res = await rApi.addMember(wid, Number(adding.user), adding.role);
      toast.success(res.message || 'Added.');
      setAdding({ user: '', role: 'recruiter' });
      reload();
    } catch (err) {
      toast.error(errorText(err, 'Could not add them.'));
    }
  };
  const remove = async m => {
    if (!window.confirm(`Remove ${m.name} from the hiring team? They will no longer see candidates.`)) return;
    try {
      await rApi.removeMember(m.id);
      reload();
    } catch (err) {
      toast.error(errorText(err));
    }
  };
  return (
    <section style={{ ...card, padding: 16 }}>
      <SectionTitle icon={UsersRound} as="h2" style={{ marginBottom: 6 }}>Hiring team</SectionTitle>
      <p style={{ ...muted, margin: '0 0 14px' }}>Applications hold personal data, so only these people see candidates. Workspace owners and admins are HR managers.</p>
      <div style={{ display: 'grid', gap: 10 }}>
        {(team.admins || []).map(a => (
          <div key={`a${a.user_id}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
            <span style={{ fontWeight: 600 }}>{a.name}</span><Chip tone="soft">HR manager ({a.role_label})</Chip>
          </div>
        ))}
        {(team.members || []).map(m => (
          <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
            <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.name}</span>
            <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <Chip tone="outline">{m.role_label}</Chip>
              {team.is_admin && <button style={{ ...smallBtn, padding: 4 }} onClick={() => remove(m)} aria-label={`Remove ${m.name}`}><Trash2 size={13} /></button>}
            </span>
          </div>
        ))}
      </div>
      {team.is_admin && (
        <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border)', display: 'grid', gap: 8 }}>
          <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text2)' }}>Add someone from this workspace</span>
          {(team.can_add || []).length === 0 ? <span style={muted}>Everyone in the workspace is already on the team.</span> : (
            <>
              <select style={input} value={adding.user} onChange={e => setAdding(a => ({ ...a, user: e.target.value }))} aria-label="Person">
                <option value="">Choose a person…</option>
                {team.can_add.map(p => <option key={p.user_id} value={p.user_id}>{p.name} ({p.email})</option>)}
              </select>
              <select style={input} value={adding.role} onChange={e => setAdding(a => ({ ...a, role: e.target.value }))} aria-label="Role">
                {ROLES.map(([k, l, d]) => <option key={k} value={k}>{l}: {d}</option>)}
              </select>
              <button style={primaryBtn} disabled={!adding.user} onClick={add}><UserPlus size={15} /> Add to the hiring team</button>
            </>
          )}
        </div>
      )}
    </section>
  );
}

export default function Recruitment() {
  const { activeWorkspace } = useStore();
  const wid = activeWorkspace?.id;
  const navigate = useNavigate();
  const [team, setTeam] = useState(null);
  const [vacancies, setVacancies] = useState(null);
  const [creating, setCreating] = useState(false);

  usePageTitle('AI Candidate Screening');

  const load = useCallback(async () => {
    if (!wid) return;
    try {
      const t = await rApi.team(wid);
      setTeam(t.data);
      if (t.data.my_role) setVacancies((await rApi.vacancies(wid)).data);
    } catch (err) {
      toast.error(errorText(err, 'Could not load AI Candidate Screening.'));
      setTeam({});
    }
  }, [wid]);
  useEffect(() => { setTeam(null); setVacancies(null); load(); }, [load]);

  if (!wid) return <div style={{ padding: 32, ...muted }}>Choose a workspace first.</div>;
  if (!team) return <div style={{ padding: 60, display: 'flex', justifyContent: 'center' }}><LoadingSpinner /></div>;

  const header = (
    <PageHeader icon={ShieldCheck} title="AI Candidate Screening"
      actions={team.can?.vacancy && <button style={{ ...primaryBtn, padding: '10px 16px', fontSize: 14 }} onClick={() => setCreating(true)}><Plus size={16} /> New vacancy</button>}>
      <p style={{ ...type.lead, maxWidth: 760 }}>
        Candidates apply on RemoTeam or wherever you already collect applications. AI checks each one against the
        criteria you approved and shows the evidence. Your team makes every decision.
      </p>
    </PageHeader>
  );

  if (!team.my_role) {
    return (
      <div style={{ padding: '24px clamp(14px, 3vw, 32px)', maxWidth: 1200, margin: '0 auto' }}>
        {header}
        <div style={{ ...card, padding: 36, textAlign: 'center', display: 'grid', justifyItems: 'center', gap: 8 }}>
          <IconTile icon={Lock} size={48} />
          <h2 style={{ ...type.section, marginTop: 6 }}>Only the hiring team can see candidates</h2>
          <p style={{ ...muted, margin: 0 }}>Applications hold personal data. Ask a workspace owner or admin to add you to the hiring team.</p>
        </div>
      </div>
    );
  }

  const all = vacancies || [];
  const total = key => all.reduce((n, v) => n + (v.stats?.[key] || 0), 0);
  return (
    <div style={{ padding: '24px clamp(14px, 3vw, 32px)', maxWidth: 1280, margin: '0 auto' }}>
      {header}
      <OldCandidates />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, marginBottom: 26 }}>
        <StatTile icon={Briefcase} label="Open vacancies" value={all.filter(v => v.status === 'open').length} />
        <StatTile icon={Users} label="Candidates" value={total('candidates')} />
        <StatTile icon={BadgeCheck} label="Meet every must-have" value={total('meets_mandatory')} hint="Against approved criteria" />
        <StatTile icon={ShieldCheck} label="Waiting for verification" value={total('pending_verification')} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 22, alignItems: 'start' }} className="tv-overview">
        <style>{`@media (min-width: 1100px) { .tv-overview { grid-template-columns: minmax(0, 1fr) 330px !important; } }
          .tv-vacancy { transition: border-color .15s, box-shadow .15s, transform .15s; }
          .tv-vacancy:hover { border-color: ${BLUE} !important; box-shadow: 0 8px 24px rgba(13,71,161,0.10); transform: translateY(-1px); }
          .tv-vacancy:focus-visible { outline: 2px solid ${BLUE}; outline-offset: 2px; }`}</style>
        <section style={{ display: 'grid', gap: 12 }}>
          <SectionTitle icon={Briefcase} action={all.length > 0 && <span style={type.small}>{plural(all.length, 'vacancy', 'vacancies')}</span>}>Vacancies</SectionTitle>
          {vacancies === null ? <LoadingSpinner /> : all.length === 0 ? (
            <div style={{ ...card, padding: 'clamp(20px, 4vw, 32px)', display: 'grid', gap: 18 }}>
              <div style={{ textAlign: 'center', display: 'grid', justifyItems: 'center', gap: 6 }}>
                <IconTile icon={Briefcase} size={48} />
                <h3 style={{ ...type.section, marginTop: 6 }}>No vacancies yet</h3>
                <p style={{ ...type.lead, fontSize: 14, maxWidth: 520 }}>Create one, set what you are looking for, and choose how people apply.</p>
              </div>
              <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
                {STEPS.map(([Icon, title, text], i) => (
                  <li key={title} style={{ padding: 14, borderRadius: 12, background: 'var(--bg3)', display: 'grid', gap: 6, alignContent: 'start' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8, color: DARK }}><Icon size={17} /><span style={{ ...type.eyebrow, color: DARK }}>Step {i + 1}</span></span>
                    <b style={{ ...type.title, fontSize: 14.5 }}>{title}</b>
                    <span style={{ ...type.small, fontSize: 12.5 }}>{text}</span>
                  </li>
                ))}
              </ol>
              {team.can?.vacancy && <button style={{ ...primaryBtn, justifySelf: 'center', padding: '10px 16px', fontSize: 14 }} onClick={() => setCreating(true)}><Plus size={15} /> Create the first vacancy</button>}
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 14 }}>
              {all.map(v => <VacancyCard key={v.id} v={v} />)}
            </div>
          )}
        </section>
        <aside style={{ display: 'grid', gap: 14, alignContent: 'start' }}>
          <UpcomingInterviews wid={wid} />
          <HiringTeam wid={wid} team={team} reload={load} />
        </aside>
      </div>
      {creating && <NewVacancy wid={wid} onClose={() => setCreating(false)} onCreated={v => navigate(`/recruitment/vacancies/${v.id}?tab=criteria`)} />}
    </div>
  );
}
