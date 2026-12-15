import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Link2, Mail, Copy, Check, Trash2, UserPlus, Users, Clock, Loader2, AlertCircle, Inbox, ArrowRight,
  ExternalLink, Send, ShieldCheck, RotateCcw,
} from 'lucide-react';
import { useStore } from '../store';
import { useWorkspaceStore } from '../store/workspaceStore';
import { invites, ws as wsApi, unwrapData } from '../services/api';
import errorText from '../utils/errorText';
import Avatar from '../components/common/Avatar';
import { timeAgo } from '../utils/notes';

// Invitations: owners and admins make links to share (with a role, an
// expiry date, an optional limit and a welcome note) or invite people by
// email, and see who joined. Everyone sees invitations sent to them.

const ROLES = [
  { value: 'member', label: 'Member', about: 'Creates and edits projects, tasks and documents' },
  { value: 'admin', label: 'Admin', about: 'Also manages people, projects and settings' },
  { value: 'guest', label: 'Guest', about: 'Sees the work and comments, but can’t change it' },
];
const EXPIRY = [{ value: 1, label: '1 day' }, { value: 7, label: '7 days' }, { value: 30, label: '30 days' }];
const LIMITS = [{ value: '', label: 'No limit' }, ...[1, 5, 10, 25, 50, 100].map(n => ({ value: String(n), label: `${n} ${n === 1 ? 'person' : 'people'}` }))];

const CSS = `
.iv-wrap{max-width:1040px;margin:0 auto;padding:24px 20px 56px}
.iv-h1{font-size:22px;font-weight:800;color:var(--text);margin:0;display:flex;align-items:center;gap:10px}
.iv-lead{font-size:13.5px;color:var(--text3);margin:4px 0 0}
.iv-tabs{display:flex;gap:4px;margin:20px 0 18px;border-bottom:1px solid var(--border)}
.iv-tab{display:flex;align-items:center;gap:7px;min-height:0!important;padding:10px 14px;border:none;border-bottom:2px solid transparent;background:none;color:var(--text3);font-size:13.5px;font-weight:700;font-family:inherit;cursor:pointer;margin-bottom:-1px}
.iv-tab[aria-selected="true"]{color:#1565C0;border-bottom-color:#1976D2}
.iv-count{font-size:11px;padding:1px 7px;border-radius:999px;background:#1976D2;color:#fff}
.iv-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px}
.iv-card{background:var(--bg2);border:1px solid var(--border);border-radius:16px;padding:20px}
.iv-card h2{font-size:15px;font-weight:800;color:var(--text);margin:0;display:flex;align-items:center;gap:8px}
.iv-card p.iv-sub{font-size:12.5px;color:var(--text3);margin:4px 0 16px}
.iv-ic{width:30px;height:30px;border-radius:9px;background:var(--brand-bg);color:#1976D2;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0}
.iv-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.iv-field{display:flex;flex-direction:column;gap:5px;margin-bottom:12px}
.iv-field label{font-size:12px;font-weight:700;color:var(--text2)}
.iv-input{width:100%;box-sizing:border-box;padding:9px 11px;border-radius:10px;border:1px solid var(--border);background:var(--bg)!important;color:var(--text);font-size:13.5px;font-family:inherit;outline:none;resize:vertical}
.iv-input:focus{border-color:#1976D2;box-shadow:0 0 0 3px rgba(25,118,210,.14)}
.iv-hint{font-size:11.5px;color:var(--text3)}
.iv-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:10px 16px;border:none;border-radius:10px;background:#1976D2;color:#fff;font-size:13.5px;font-weight:700;font-family:inherit;cursor:pointer;white-space:nowrap}
.iv-btn:hover{background:#1565C0}.iv-btn:disabled{opacity:.6;cursor:default}
.iv-btn-2{background:var(--bg2);color:#1565C0;border:1px solid rgba(25,118,210,.35)}.iv-btn-2:hover{background:var(--brand-bg)}
.iv-icon-btn{display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:0!important;padding:6px 9px;border:1px solid var(--border);border-radius:8px;background:var(--bg2);color:var(--text2);font-size:12px;font-weight:600;font-family:inherit;cursor:pointer}
.iv-icon-btn:hover{border-color:rgba(25,118,210,.45);color:#1565C0}
.iv-linkbox{display:flex;gap:8px;align-items:center;margin-top:14px;padding:10px 10px 10px 12px;border-radius:12px;background:var(--brand-bg);border:1px solid rgba(25,118,210,.25)}
.iv-linkbox code{flex:1;min-width:0;font-size:12.5px;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.iv-notice{display:flex;gap:8px;align-items:flex-start;padding:10px 12px;border-radius:10px;background:var(--brand-bg);color:var(--text2);font-size:12.5px;line-height:1.5;margin-top:12px}
.iv-error{display:flex;gap:8px;align-items:flex-start;padding:10px 12px;border-radius:10px;background:rgba(198,40,40,.07);color:#C62828;font-size:12.5px;margin-top:10px}
.iv-section{display:flex;align-items:center;gap:10px;margin:26px 0 10px;font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--text3)}
.iv-section span.iv-line{flex:1;height:1px;background:var(--border)}
.iv-list{display:flex;flex-direction:column;gap:8px}
.iv-item{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:12px;background:var(--bg2);border:1px solid var(--border);flex-wrap:wrap}
.iv-item-main{flex:1;min-width:200px}
.iv-item-title{font-size:14px;font-weight:700;color:var(--text);display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.iv-item-sub{font-size:12px;color:var(--text3);margin-top:2px}
.iv-chip{font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:var(--brand-bg);color:#1565C0;white-space:nowrap}
.iv-chip-off{background:var(--bg3);color:var(--text3)}
.iv-stack{display:flex;align-items:center}.iv-stack>*{margin-left:-6px;box-shadow:0 0 0 2px var(--bg2);border-radius:8px}.iv-stack>*:first-child{margin-left:0}
.iv-empty{text-align:center;padding:34px 16px;color:var(--text3);font-size:13.5px;background:var(--bg2);border:1px dashed var(--border);border-radius:14px}
.iv-tile{width:44px;height:44px;border-radius:12px;background:linear-gradient(135deg,#0D47A1,#42A5F5);color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center;flex-shrink:0;overflow:hidden}
.iv-tile img{width:100%;height:100%;object-fit:cover}
.iv-quote{font-size:13px;color:var(--text2);margin-top:6px;padding-left:10px;border-left:3px solid rgba(25,118,210,.35)}
.iv-spin{animation:ivSpin .8s linear infinite}@keyframes ivSpin{to{transform:rotate(360deg)}}
@media (max-width:640px){.iv-wrap{padding:16px 14px 40px}.iv-row{grid-template-columns:1fr}.iv-grid{grid-template-columns:1fr}}
`;

const initials = (name) => (name || '?').split(/\s+/).filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase();
const untilText = (iso) => {
  const days = Math.ceil((new Date(iso) - Date.now()) / 86400000);
  if (days <= 0) return 'expired';
  if (days === 1) return 'works for 1 more day';
  return `works for ${days} more days`;
};

async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast.success('Link copied'); }
  catch { window.prompt('Copy this link:', text); }
}

function Select({ id, label, value, onChange, options, hint }) {
  return (
    <div className="iv-field">
      <label htmlFor={id}>{label}</label>
      <select id={id} className="iv-input" value={value} onChange={e => onChange(e.target.value)}>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {hint && <span className="iv-hint">{hint}</span>}
    </div>
  );
}

function InviteRow({ inv, onCancel }) {
  const active = inv.state === 'active';
  return (
    <div className="iv-item" data-invite={inv.kind} data-state={inv.state}>
      <span className="iv-ic">{inv.kind === 'link' ? <Link2 size={15} /> : <Mail size={15} />}</span>
      <div className="iv-item-main">
        <div className="iv-item-title">
          {inv.kind === 'link' ? 'Shared link' : inv.email}
          <span className="iv-chip">{inv.role_label}</span>
          <span className={`iv-chip${active ? '' : ' iv-chip-off'}`}>{inv.state_label}</span>
        </div>
        <div className="iv-item-sub">
          {inv.kind === 'link'
            ? `${inv.uses} joined${inv.max_uses ? ` of ${inv.max_uses}` : ''}`
            : inv.state === 'used' ? 'Joined' : 'Not joined yet'}
          {' · '}{active ? untilText(inv.expires_at) : `made ${timeAgo(inv.created_at)}`}
          {' · '}by {inv.invited_by_name}
        </div>
        {inv.note && <div className="iv-quote">{inv.note}</div>}
      </div>
      {inv.joined.length > 0 && (
        <span className="iv-stack" title={inv.joined.map(j => j.name).join(', ')}>
          {inv.joined.slice(0, 5).map(j => <Avatar key={j.id} user={{ full_name: j.name, username: j.name, avatar_url: j.avatar_url || undefined }} size={26} />)}
        </span>
      )}
      <div style={{ display: 'flex', gap: 6 }}>
        {active && inv.join_url && <button type="button" className="iv-icon-btn" onClick={() => copy(inv.join_url)} data-copy><Copy size={13} /> Copy link</button>}
        {active && <button type="button" className="iv-icon-btn" onClick={() => onCancel(inv)} aria-label="Cancel invitation" data-cancel><Trash2 size={13} /></button>}
      </div>
    </div>
  );
}

export default function Invitations() {
  const navigate = useNavigate();
  const { activeWorkspace, setActiveWorkspace } = useStore();
  const wid = activeWorkspace?.id;
  const canInvite = activeWorkspace?.role === 'owner' || activeWorkspace?.role === 'manager';
  const [tab, setTab] = useState(canInvite ? 'invite' : 'received');
  const [sent, setSent] = useState([]);
  const [emailReady, setEmailReady] = useState(true);
  const [received, setReceived] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [link, setLink] = useState({ role: 'member', expires_days: '7', max_uses: '', note: '' });
  const [newLink, setNewLink] = useState(null);
  const [making, setMaking] = useState(false);
  const [mail, setMail] = useState({ emails: '', role: 'member', note: '' });
  const [sending, setSending] = useState(false);
  const [mailResult, setMailResult] = useState(null);
  const [paste, setPaste] = useState('');
  const [busyId, setBusyId] = useState(null);

  useEffect(() => { setTab(canInvite ? 'invite' : 'received'); }, [canInvite, wid]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [recv, out] = await Promise.all([
        invites.received(),
        canInvite && wid ? invites.sent(wid) : Promise.resolve(null),
      ]);
      setReceived(unwrapData(recv) || []);
      if (out) { setSent(unwrapData(out) || []); setEmailReady(out.meta?.email_ready ?? true); }
      else setSent([]);
    } catch (err) {
      setLoadError(errorText(err, 'Invitations didn’t load. Try again.'));
    } finally { setLoading(false); }
  }, [wid, canInvite]);

  useEffect(() => { load(); }, [load]);

  const makeLink = async (e) => {
    e.preventDefault();
    setMaking(true);
    try {
      const res = await invites.generateLink({ workspace: wid, role: link.role, expires_days: Number(link.expires_days), max_uses: link.max_uses || null, note: link.note.trim() });
      const d = unwrapData(res);
      setNewLink(d);
      setSent(list => [d, ...list]);
      toast.success('Invite link ready to share');
    } catch (err) {
      toast.error(errorText(err, 'Couldn’t make the link. Try again.'));
    } finally { setMaking(false); }
  };

  const sendEmails = async (e) => {
    e.preventDefault();
    const emails = mail.emails.split(/[\s,;]+/).map(s => s.trim()).filter(Boolean);
    if (!emails.length) { toast.error('Add at least one email address.'); return; }
    setSending(true);
    setMailResult(null);
    try {
      const res = await invites.send({ workspace: wid, emails, role: mail.role, note: mail.note.trim() });
      const d = unwrapData(res);
      setMailResult({ ...d, emailReady: res.meta?.email_ready ?? true });
      setSent(list => [...d.sent, ...list.filter(x => !d.sent.some(s => s.email === x.email))]);
      setMail(m => ({ ...m, emails: d.skipped.map(s => s.email).join(', ') }));
      toast.success(res.message || 'Invitations sent');
    } catch (err) {
      const d = err.response?.data?.data;
      if (d?.skipped) setMailResult({ sent: [], skipped: d.skipped, emailReady: true });
      else toast.error(errorText(err, 'Couldn’t send the invitations. Try again.'));
    } finally { setSending(false); }
  };

  const cancel = async (inv) => {
    const what = inv.kind === 'link' ? 'this link' : `the invitation for ${inv.email}`;
    if (!window.confirm(`Cancel ${what}? It stops working straight away.`)) return;
    try {
      const res = await invites.delete(inv.id);
      setSent(list => list.filter(x => x.id !== inv.id));
      if (newLink?.id === inv.id) setNewLink(null);
      toast.success(res.message || 'Invitation cancelled');
    } catch (err) { toast.error(errorText(err, 'Couldn’t cancel it. Try again.')); }
  };

  const accept = async (inv) => {
    setBusyId(inv.id);
    try {
      const d = unwrapData(await invites.accept(inv.id));
      let joined = d.workspace || { id: d.workspace_id, name: d.workspace_name };
      try {
        const list = unwrapData(await wsApi.list()) || [];
        useWorkspaceStore.getState().setWorkspaces(list);
        joined = list.find(w => w.id === d.workspace_id) || joined;
      } catch { /* the switcher catches up later */ }
      setActiveWorkspace(joined);
      toast.success(`Welcome to ${d.workspace_name}!`);
      navigate('/dashboard');
    } catch (err) {
      toast.error(errorText(err, 'Couldn’t accept the invitation. Try again.'));
      load();
    } finally { setBusyId(null); }
  };

  const decline = async (inv) => {
    if (!window.confirm(`Decline the invitation to ${inv.workspace_name}?`)) return;
    setBusyId(inv.id);
    try {
      await invites.reject(inv.id);
      setReceived(list => list.filter(x => x.id !== inv.id));
      toast.success('Invitation declined');
    } catch (err) { toast.error(errorText(err, 'Couldn’t decline it. Try again.')); }
    finally { setBusyId(null); }
  };

  const openPasted = (e) => {
    e.preventDefault();
    const text = paste.trim();
    const token = text.includes('/join/') ? text.split('/join/').pop().split(/[?#/]/)[0] : text;
    if (!token) { toast.error('Paste the invitation link first.'); return; }
    navigate(`/join/${encodeURIComponent(token)}`);
  };

  const open = useMemo(() => sent.filter(i => i.state === 'active'), [sent]);
  const closed = useMemo(() => sent.filter(i => i.state !== 'active'), [sent]);
  const roleAbout = (value) => ROLES.find(r => r.value === value)?.about;

  return (
    <div className="iv-wrap">
      <style>{CSS}</style>
      <h1 className="iv-h1"><UserPlus size={22} style={{ color: '#1976D2' }} /> Invitations</h1>
      <p className="iv-lead">
        {canInvite ? `Invite people to ${activeWorkspace?.name} with a link or by email, and answer invitations sent to you.`
          : 'Answer invitations sent to you, or open an invitation link someone gave you.'}
      </p>

      <div className="iv-tabs" role="tablist">
        {canInvite && <button type="button" role="tab" className="iv-tab" aria-selected={tab === 'invite'} onClick={() => setTab('invite')} data-tab="invite"><UserPlus size={15} /> Invite people</button>}
        <button type="button" role="tab" className="iv-tab" aria-selected={tab === 'received'} onClick={() => setTab('received')} data-tab="received">
          <Inbox size={15} /> Sent to you {received.length > 0 && <span className="iv-count">{received.length}</span>}
        </button>
      </div>

      {loadError && (
        <div className="iv-error" role="alert" style={{ marginBottom: 14 }}><AlertCircle size={15} /> {loadError}
          <button type="button" className="iv-icon-btn" style={{ marginLeft: 'auto' }} onClick={load}><RotateCcw size={13} /> Try again</button></div>
      )}

      {tab === 'invite' && canInvite && (
        <>
          <div className="iv-grid">
            <form className="iv-card" onSubmit={makeLink} data-card="link">
              <h2><span className="iv-ic"><Link2 size={16} /></span> Share an invite link</h2>
              <p className="iv-sub">Anyone with the link sets up their profile and joins. Good for a team chat or an email to many people.</p>
              <div className="iv-row">
                <Select id="iv-link-role" label="They join as" value={link.role} onChange={v => setLink(l => ({ ...l, role: v }))} options={ROLES} />
                <Select id="iv-link-exp" label="Link works for" value={link.expires_days} onChange={v => setLink(l => ({ ...l, expires_days: v }))} options={EXPIRY.map(o => ({ value: String(o.value), label: o.label }))} />
              </div>
              <span className="iv-hint" style={{ display: 'block', margin: '-6px 0 12px' }}>{roleAbout(link.role)}</span>
              <Select id="iv-link-max" label="How many people can use it" value={link.max_uses} onChange={v => setLink(l => ({ ...l, max_uses: v }))} options={LIMITS} />
              <div className="iv-field">
                <label htmlFor="iv-link-note">Welcome note <span style={{ fontWeight: 500, color: 'var(--text3)' }}>(optional)</span></label>
                <textarea id="iv-link-note" className="iv-input" rows={2} maxLength={300} value={link.note} onChange={e => setLink(l => ({ ...l, note: e.target.value }))} placeholder="Welcome! Start with the #general channel." />
              </div>
              <button type="submit" className="iv-btn" disabled={making} data-make-link>{making ? <Loader2 size={15} className="iv-spin" /> : <Link2 size={15} />} Create link</button>
              {newLink && (
                <div className="iv-linkbox" data-new-link>
                  <code title={newLink.join_url}>{newLink.join_url}</code>
                  <button type="button" className="iv-icon-btn" onClick={() => copy(newLink.join_url)}><Copy size={13} /> Copy</button>
                  <a className="iv-icon-btn" href={newLink.join_url} target="_blank" rel="noreferrer" aria-label="See what people will see"><ExternalLink size={13} /></a>
                </div>
              )}
            </form>

            <form className="iv-card" onSubmit={sendEmails} data-card="email">
              <h2><span className="iv-ic"><Mail size={16} /></span> Invite by email</h2>
              <p className="iv-sub">Each person gets their own invitation that only works with their email.</p>
              <div className="iv-field">
                <label htmlFor="iv-emails">Email addresses</label>
                <textarea id="iv-emails" className="iv-input" rows={3} value={mail.emails} onChange={e => setMail(m => ({ ...m, emails: e.target.value }))} placeholder="ana@company.com, sam@company.com" data-emails />
                <span className="iv-hint">Separate them with commas or new lines. Up to 50 at a time.</span>
              </div>
              <Select id="iv-mail-role" label="They join as" value={mail.role} onChange={v => setMail(m => ({ ...m, role: v }))} options={ROLES} hint={roleAbout(mail.role)} />
              <div className="iv-field">
                <label htmlFor="iv-mail-note">Welcome note <span style={{ fontWeight: 500, color: 'var(--text3)' }}>(optional)</span></label>
                <textarea id="iv-mail-note" className="iv-input" rows={2} maxLength={300} value={mail.note} onChange={e => setMail(m => ({ ...m, note: e.target.value }))} placeholder="Looking forward to working with you!" />
              </div>
              <button type="submit" className="iv-btn" disabled={sending} data-send-emails>{sending ? <Loader2 size={15} className="iv-spin" /> : <Send size={15} />} Send invitations</button>
              {mailResult && (
                <div data-mail-result>
                  {mailResult.sent.length > 0 && !mailResult.emailReady && (
                    <div className="iv-notice"><AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1, color: '#1976D2' }} />
                      <span>Email isn’t set up on this server yet, so these weren’t emailed. Copy each person’s link and send it to them yourself:
                        {mailResult.sent.map(s => (
                          <span key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
                            <b style={{ color: 'var(--text)' }}>{s.email}</b>
                            <button type="button" className="iv-icon-btn" onClick={() => copy(s.join_url)}><Copy size={12} /> Copy link</button>
                          </span>
                        ))}
                      </span>
                    </div>
                  )}
                  {mailResult.skipped.map(s => <div key={s.email} className="iv-error"><AlertCircle size={14} style={{ flexShrink: 0, marginTop: 1 }} /> {s.reason}</div>)}
                </div>
              )}
            </form>
          </div>

          <div className="iv-section"><Users size={14} /> Open invitations ({open.length}) <span className="iv-line" /></div>
          {loading ? <div className="iv-empty"><Loader2 size={18} className="iv-spin" /></div>
            : open.length ? <div className="iv-list" data-open-list>{open.map(inv => <InviteRow key={inv.id} inv={inv} onCancel={cancel} />)}</div>
              : <div className="iv-empty">No open invitations. Make a link or invite someone by email above.</div>}

          {closed.length > 0 && (
            <>
              <div className="iv-section"><Clock size={14} /> Used or expired, last 30 days <span className="iv-line" /></div>
              <div className="iv-list">{closed.map(inv => <InviteRow key={inv.id} inv={inv} onCancel={cancel} />)}</div>
            </>
          )}
          {!emailReady && open.some(i => i.kind === 'email') && (
            <div className="iv-notice"><AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1, color: '#1976D2' }} /> Email isn’t set up on this server, so email invitations aren’t delivered. Use “Copy link” to send them yourself.</div>
          )}
        </>
      )}

      {tab === 'received' && (
        <>
          {loading ? <div className="iv-empty"><Loader2 size={18} className="iv-spin" /></div>
            : received.length ? (
              <div className="iv-list" data-received-list>
                {received.map(inv => (
                  <div key={inv.id} className="iv-item" data-received={inv.id}>
                    <span className="iv-tile">{inv.workspace_logo_url ? <img src={inv.workspace_logo_url} alt="" /> : initials(inv.workspace_name)}</span>
                    <div className="iv-item-main">
                      <div className="iv-item-title">{inv.workspace_name} <span className="iv-chip">{inv.role_label}</span></div>
                      <div className="iv-item-sub">{inv.invited_by_name} invited you {timeAgo(inv.created_at)} · {untilText(inv.expires_at)}</div>
                      {inv.note && <div className="iv-quote">{inv.note}</div>}
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button type="button" className="iv-btn" disabled={busyId === inv.id} onClick={() => accept(inv)} data-accept>
                        {busyId === inv.id ? <Loader2 size={14} className="iv-spin" /> : <Check size={14} />} Join
                      </button>
                      <button type="button" className="iv-btn iv-btn-2" disabled={busyId === inv.id} onClick={() => decline(inv)} data-decline>Decline</button>
                    </div>
                  </div>
                ))}
              </div>
            ) : <div className="iv-empty"><Inbox size={22} style={{ color: '#1976D2' }} /><div style={{ marginTop: 8 }}>No invitations waiting for you.</div></div>}

          <form className="iv-card" style={{ marginTop: 16 }} onSubmit={openPasted}>
            <h2><span className="iv-ic"><Link2 size={16} /></span> Have an invitation link?</h2>
            <p className="iv-sub">Paste it here to see the workspace and join.</p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input className="iv-input" style={{ flex: 1, minWidth: 220 }} value={paste} onChange={e => setPaste(e.target.value)} placeholder="https://…/join/…" aria-label="Invitation link" />
              <button type="submit" className="iv-btn iv-btn-2">Open <ArrowRight size={14} /></button>
            </div>
          </form>

          {!canInvite && activeWorkspace && (
            <div className="iv-notice" style={{ marginTop: 16 }}><ShieldCheck size={15} style={{ flexShrink: 0, marginTop: 1, color: '#1976D2' }} />
              Only owners and admins can invite people to {activeWorkspace.name}. Ask one of them if someone should join.</div>
          )}
        </>
      )}
    </div>
  );
}
