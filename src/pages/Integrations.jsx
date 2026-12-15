import { useState, useEffect, useMemo, useCallback } from 'react';
import toast from 'react-hot-toast';
import { formatDistanceToNow } from 'date-fns';
import {
  Plus, Search, Unplug, Hash, GitBranch, HardDrive, Mail, BookOpen, Webhook, Send, PauseCircle, PlayCircle,
  Settings, ExternalLink, CheckCircle2, AlertTriangle, Info, Blocks, Lock,
} from 'lucide-react';
import { useStore } from '../store';
import { integrations, unwrapData } from '../services/api';
import errorText from '../utils/errorText';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';

// Connected Apps: real connections. Connecting checks the connection first
// (a test message for Slack, webhooks and email; a token check for GitHub
// and Notion). Afterwards the team updates you pick are delivered for real.
// Only owners and admins manage apps; secrets never come back to the page.

const APPS = [
  {
    type: 'slack', name: 'Slack', Icon: Hash, sends: true,
    desc: 'Post team updates (new tasks, finished work, time off) to a Slack channel.',
    needs: 'An Incoming Webhook URL for the channel.',
    help: 'In Slack: Apps → Incoming Webhooks → Add to Slack → pick a channel → copy the URL.',
    helpUrl: 'https://api.slack.com/messaging/webhooks',
    fields: [
      { key: 'webhook_url', label: 'Incoming Webhook URL', placeholder: 'https://hooks.slack.com/services/…', secret: true },
      { key: 'channel_label', label: 'Channel name (for your reference)', placeholder: '#team-updates' },
    ],
  },
  {
    type: 'email', name: 'Email', Icon: Mail, sends: true,
    desc: 'Email team updates to the people who need them, like leads or a shared inbox.',
    needs: 'The email addresses to send to.',
    help: 'Separate addresses with commas. Up to 20.',
    fields: [{ key: 'recipients', label: 'Send to', placeholder: 'lead@company.com, ops@company.com', list: true }],
  },
  {
    type: 'webhook', name: 'Webhook', Icon: Webhook, sends: true,
    desc: 'Send every update as JSON to your own system, Zapier or Make.',
    needs: 'An https:// address that accepts POST requests.',
    help: 'With a secret, each request carries X-RemoTeam-Signature: sha256=<HMAC of the body>, so you can check it came from us.',
    fields: [
      { key: 'url', label: 'Address', placeholder: 'https://example.com/hooks/remoteam', secret: true },
      { key: 'secret', label: 'Signing secret (optional)', placeholder: 'any long random text', secret: true, optional: true },
    ],
  },
  {
    type: 'github', name: 'GitHub', Icon: GitBranch,
    desc: 'Link the team’s repository and see its open issues and latest push here.',
    needs: 'A personal access token that can read the repository.',
    help: 'GitHub → Settings → Developer settings → Fine-grained tokens → give it read access to the repo.',
    helpUrl: 'https://github.com/settings/personal-access-tokens',
    fields: [
      { key: 'repo', label: 'Repository', placeholder: 'owner/name or https://github.com/owner/name' },
      { key: 'token', label: 'Access token', placeholder: 'github_pat_…', secret: true },
    ],
  },
  {
    type: 'notion', name: 'Notion', Icon: BookOpen,
    desc: 'Link your Notion workspace so the team knows where docs live.',
    needs: 'An internal integration secret.',
    help: 'Notion → Settings → Connections → Develop or manage integrations → New integration → copy the secret.',
    helpUrl: 'https://www.notion.so/my-integrations',
    fields: [{ key: 'token', label: 'Integration secret', placeholder: 'ntn_…', secret: true }],
  },
  {
    type: 'google_drive', name: 'Google Drive', Icon: HardDrive,
    desc: 'Pin the team’s shared Drive folder so everyone can open it in one click.',
    needs: 'A link to a shared folder.',
    help: 'In Drive: right-click the folder → Share → Copy link. Make sure the team has access to it.',
    fields: [
      { key: 'folder_url', label: 'Folder link', placeholder: 'https://drive.google.com/drive/folders/…' },
      { key: 'folder_name', label: 'Folder name', placeholder: 'Team files' },
    ],
  },
];
const appOf = (type) => APPS.find(a => a.type === type);
// Team updates that can be sent (same list as EVENTS in apps/integrations/providers.py).
const EVENTS = [
  { key: 'task_created', label: 'A task is created' },
  { key: 'task_assigned', label: 'A task is given to someone' },
  { key: 'task_done', label: 'A task is finished' },
  { key: 'time_off_requested', label: 'Someone asks for time off' },
  { key: 'time_off_decided', label: 'Time off is approved or declined' },
  { key: 'member_joined', label: 'Someone joins the workspace' },
];
const ADMIN_ROLES = ['owner', 'manager'];

const card = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12 };
const field = { width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '9px 11px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' };
const label = { display: 'block', fontSize: 11, fontWeight: 700, color: 'var(--text3)', marginBottom: 5 };
const iconBox = (size = 42) => ({ width: size, height: size, borderRadius: 11, background: 'rgba(25,118,210,0.1)', color: 'var(--brand)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 });

function summaryOf(c) {
  const s = c.settings || {};
  const d = s.details || {};
  if (c.type === 'slack') return s.channel_label ? `Posting to ${s.channel_label}` : 'Posting to your Slack channel';
  if (c.type === 'email') return s.recipients ? `Emailing ${s.recipients.length} ${s.recipients.length === 1 ? 'address' : 'addresses'}` : 'Emailing your list';
  if (c.type === 'webhook') return s.url ? `Sending to ${s.url}` : 'Sending to your webhook';
  if (c.type === 'github') return d.repo_name ? `${d.repo_name} · ${d.open_issues ?? 0} open issues` : (s.repo || 'Repository linked');
  if (c.type === 'notion') return d.notion_workspace ? `Notion workspace: ${d.notion_workspace}` : 'Notion linked';
  if (c.type === 'google_drive') return s.folder_name || 'Shared folder';
  return '';
}

export default function Integrations() {
  const { activeWorkspace } = useStore();
  const wid = activeWorkspace?.id;
  const isAdmin = ADMIN_ROLES.includes(activeWorkspace?.role);
  const [connected, setConnected] = useState([]);
  const events = EVENTS;
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(null);
  const [editing, setEditing] = useState(null); // { app, existing }
  const [form, setForm] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!wid) return;
    setLoading(true);
    try {
      const res = await integrations.list(wid);
      const d = unwrapData(res);
      setConnected(Array.isArray(d) ? d : []);
      setLoadError(false);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [wid]);
  useEffect(() => { load(); }, [load]);

  const byType = useMemo(() => Object.fromEntries(connected.map(c => [c.type, c])), [connected]);
  const available = APPS.filter(a => !byType[a.type])
    .filter(a => !search.trim() || `${a.name} ${a.desc}`.toLowerCase().includes(search.trim().toLowerCase()));

  const openEditor = (app, existing = null) => {
    const s = existing?.settings || {};
    const init = { events: s.events || events.map(e => e.key) };
    app.fields.forEach(f => {
      init[f.key] = f.secret ? '' : (f.list ? (s[f.key] || []).join(', ') : (s[f.key] || ''));
    });
    setForm(init);
    setFormError('');
    setEditing({ app, existing });
  };

  const save = async () => {
    const { app, existing } = editing;
    setSaving(true);
    setFormError('');
    const config = {};
    app.fields.forEach(f => { config[f.key] = (form[f.key] || '').trim(); });
    if (app.sends) config.events = form.events;
    try {
      const res = existing
        ? await integrations.update(existing.id, { config })
        : await integrations.connect({ workspace: wid, type: app.type, config });
      const row = unwrapData(res);
      setConnected(prev => [...prev.filter(c => c.type !== app.type), row]);
      setEditing(null);
      toast.success(res?.message || `${app.name} connected`, { duration: 5000 });
      load();
    } catch (err) {
      setFormError(errorText(err, `Couldn't connect ${app.name}.`));
    } finally {
      setSaving(false);
    }
  };

  const run = async (c, fn, fallback) => {
    setBusy(c.id);
    try {
      const res = await fn();
      toast.success(res?.message || 'Done', { duration: 5000 });
    } catch (err) {
      toast.error(errorText(err, fallback), { duration: 6000 });
    } finally {
      setBusy(null);
      load();
    }
  };
  const test = (c) => run(c, () => integrations.test(c.id), "The test didn't go through.");
  const togglePause = (c) => run(c, () => integrations.update(c.id, { is_active: !c.is_active }), "Couldn't change it.");
  const disconnect = (c) => {
    if (!window.confirm(`Disconnect ${c.name}? Nothing more will be sent to it.`)) return;
    run(c, () => integrations.delete(c.id), "Couldn't disconnect it.");
  };

  if (!wid) return <div className="p-6" style={{ color: 'var(--text3)' }}>Pick a workspace first.</div>;

  return (
    <div className="p-4 md:p-6 space-y-6" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
            <Blocks size={21} style={{ color: 'var(--brand)' }} /> Connected Apps
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            Send team updates to Slack, email or your own systems, and link GitHub, Notion and Google Drive.
          </p>
        </div>
      </div>

      {!isAdmin && (
        <div style={{ ...card, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--text2)' }}>
          <Lock size={14} style={{ color: 'var(--brand)' }} /> Only workspace owners and admins can connect or change apps. You can see what's connected.
        </div>
      )}

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><LoadingSpinner size={28} /></div>
      ) : loadError ? (
        <div style={{ ...card, padding: 32, textAlign: 'center' }}>
          <p style={{ color: 'var(--text2)', fontSize: 13, margin: '0 0 12px' }}>Couldn't load connected apps.</p>
          <Button variant="primary" size="sm" onClick={load}>Try again</Button>
        </div>
      ) : (
        <>
          <section>
            <h2 style={{ fontSize: 13, fontWeight: 800, color: 'var(--text)', margin: '0 0 10px' }}>
              Connected {connected.length > 0 && <span style={{ color: 'var(--text3)', fontWeight: 600 }}>· {connected.length}</span>}
            </h2>
            {connected.length === 0 ? (
              <div style={{ ...card, padding: '22px 18px', display: 'flex', alignItems: 'center', gap: 12, color: 'var(--text3)', fontSize: 13 }}>
                <Info size={16} style={{ color: 'var(--brand)' }} /> Nothing connected yet. {isAdmin ? 'Pick an app below to start.' : 'Ask a workspace admin to connect one.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {connected.map(c => {
                  const app = appOf(c.type) || { name: c.name, Icon: Blocks, fields: [] };
                  const d = c.settings?.details || {};
                  const state = !c.is_active ? { text: 'Paused', color: '#78909C', Icon: PauseCircle }
                    : c.last_error ? { text: 'Needs attention', color: '#D32F2F', Icon: AlertTriangle }
                      : { text: 'Working', color: '#1565C0', Icon: CheckCircle2 };
                  return (
                    <div key={c.id} data-app={c.type} style={{ ...card, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                        <div style={iconBox()}><app.Icon size={19} /></div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <span style={{ fontSize: 15, fontWeight: 800, color: 'var(--text)' }}>{app.name}</span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 700, color: state.color, background: `${state.color}14`, padding: '2px 8px', borderRadius: 20 }}>
                              <state.Icon size={11} /> {state.text}
                            </span>
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{summaryOf(c)}</div>
                          <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 3 }}>
                            {c.last_used_at ? `Last ${app.sends ? 'sent' : 'checked'} ${formatDistanceToNow(new Date(c.last_used_at), { addSuffix: true })}` : 'Not used yet'}
                            {c.connected_by_name ? ` · connected by ${c.connected_by_name}` : ''}
                          </div>
                        </div>
                      </div>
                      {c.last_error && c.is_active && (
                        <div style={{ fontSize: 12, color: '#B71C1C', background: 'rgba(211,47,47,0.06)', borderRadius: 8, padding: '8px 10px' }}>{c.last_error}</div>
                      )}
                      {app.sends && c.settings?.events && (
                        <div style={{ fontSize: 11, color: 'var(--text3)' }}>
                          Sends: {c.settings.events.length === events.length ? 'every team update' : (events.filter(e => c.settings.events.includes(e.key)).map(e => e.label.toLowerCase()).join(', ') || 'nothing yet')}
                        </div>
                      )}
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                        {d.repo_url && <a href={d.repo_url} target="_blank" rel="noreferrer" style={{ fontSize: 12, fontWeight: 700, color: 'var(--brand)', display: 'inline-flex', alignItems: 'center', gap: 4, marginRight: 6 }}>Open repo <ExternalLink size={11} /></a>}
                        {c.settings?.folder_url && <a href={c.settings.folder_url} target="_blank" rel="noreferrer" style={{ fontSize: 12, fontWeight: 700, color: 'var(--brand)', display: 'inline-flex', alignItems: 'center', gap: 4, marginRight: 6 }}>Open folder <ExternalLink size={11} /></a>}
                        {isAdmin && (
                          <>
                            {c.type !== 'google_drive' && <Button variant="ghost" size="sm" leftIcon={<Send size={12} />} disabled={busy === c.id} onClick={() => test(c)}>{app.sends ? 'Send test' : 'Check now'}</Button>}
                            <Button variant="ghost" size="sm" leftIcon={<Settings size={12} />} disabled={busy === c.id} onClick={() => openEditor(app, c)}>Settings</Button>
                            {app.sends && <Button variant="ghost" size="sm" leftIcon={c.is_active ? <PauseCircle size={12} /> : <PlayCircle size={12} />} disabled={busy === c.id} onClick={() => togglePause(c)}>{c.is_active ? 'Pause' : 'Turn on'}</Button>}
                            <Button variant="ghost" size="sm" leftIcon={<Unplug size={12} />} disabled={busy === c.id} onClick={() => disconnect(c)}>Disconnect</Button>
                          </>
                        )}
                        {busy === c.id && <LoadingSpinner size={14} />}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
              <h2 style={{ fontSize: 13, fontWeight: 800, color: 'var(--text)', margin: 0 }}>Add an app</h2>
              <div style={{ position: 'relative', flex: '0 1 260px' }}>
                <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
                <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search apps…" aria-label="Search apps"
                  style={{ ...field, paddingLeft: 30, background: 'var(--bg2)' }} />
              </div>
            </div>
            {available.length === 0 ? (
              <div style={{ ...card, padding: 22, color: 'var(--text3)', fontSize: 13, textAlign: 'center' }}>{search ? 'No app matches that.' : 'Every app is connected.'}</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {available.map(app => (
                  <div key={app.type} data-available={app.type} style={{ ...card, padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div style={iconBox(40)}><app.Icon size={18} /></div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text)' }}>{app.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--brand)', fontWeight: 700 }}>{app.sends ? 'Receives team updates' : 'Linked to the workspace'}</div>
                      </div>
                    </div>
                    <p style={{ fontSize: 12, color: 'var(--text2)', margin: 0, lineHeight: 1.55, flex: 1 }}>{app.desc}</p>
                    <p style={{ fontSize: 11, color: 'var(--text3)', margin: 0 }}><strong style={{ color: 'var(--text2)' }}>You need:</strong> {app.needs}</p>
                    {isAdmin
                      ? <Button variant="primary" size="sm" leftIcon={<Plus size={12} />} onClick={() => openEditor(app)}>Connect</Button>
                      : <span style={{ fontSize: 11, color: 'var(--text3)' }}>An admin can connect this.</span>}
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      <Modal isOpen={!!editing} onClose={() => setEditing(null)} title={editing ? `${editing.existing ? 'Settings' : 'Connect'}: ${editing.app.name}` : ''}
        footer={editing && (
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
            <Button variant="primary" onClick={save} disabled={saving}>
              {saving ? 'Checking…' : editing.existing ? 'Save and check' : editing.app.sends ? 'Connect and send a test' : 'Connect'}
            </Button>
          </div>
        )}>
        {editing && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', gap: 10, padding: '10px 12px', borderRadius: 8, background: 'rgba(25,118,210,0.06)', fontSize: 12, color: 'var(--text2)', lineHeight: 1.55 }}>
              <Info size={15} style={{ color: 'var(--brand)', flexShrink: 0, marginTop: 1 }} />
              <span>
                {editing.app.help}{' '}
                {editing.app.helpUrl && <a href={editing.app.helpUrl} target="_blank" rel="noreferrer" style={{ color: 'var(--brand)', fontWeight: 700 }}>Open the setup page</a>}
              </span>
            </div>
            {editing.app.fields.map(f => (
              <div key={f.key}>
                <label style={label} htmlFor={`app-${f.key}`}>{f.label}</label>
                <input id={`app-${f.key}`} type={f.secret ? 'password' : 'text'} autoComplete="off" value={form[f.key] || ''}
                  placeholder={f.secret && editing.existing ? 'Leave empty to keep the saved one' : f.placeholder}
                  onChange={e => setForm({ ...form, [f.key]: e.target.value })} style={field} />
              </div>
            ))}
            {editing.app.sends && events.length > 0 && (
              <div>
                <span style={label}>Send these updates</span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 6 }}>
                  {events.map(e => {
                    const on = (form.events || []).includes(e.key);
                    return (
                      <label key={e.key} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--text2)', cursor: 'pointer', padding: '7px 9px', borderRadius: 8, border: `1px solid ${on ? 'var(--brand)' : 'var(--border)'}`, background: on ? 'rgba(25,118,210,0.06)' : 'var(--bg3)' }}>
                        <input type="checkbox" checked={on} onChange={() => setForm(prev => ({ ...prev, events: on ? prev.events.filter(k => k !== e.key) : [...(prev.events || []), e.key] }))} />
                        {e.label}
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
            <p style={{ fontSize: 11, color: 'var(--text3)', margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Lock size={11} /> Tokens and addresses are stored on the server and never shown again.
            </p>
            {formError && <p role="alert" style={{ margin: 0, fontSize: 12, color: '#c62828', fontWeight: 600 }}>{formError}</p>}
          </div>
        )}
      </Modal>
    </div>
  );
}
