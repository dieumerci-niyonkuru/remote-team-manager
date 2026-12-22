// Dialogs for chat: make a channel, browse channels, pick people, confirm.
import { useEffect, useMemo, useState } from 'react';
import { Archive, Check, Lock, Search, Users } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Avatar } from '../common/Avatar';
import { BLUE, DARK, KINDS, RED, SOFT, SOFT_2, channelIcon, dotFor, nameOf } from './chatUtils';

const field = { width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--bg3)', color: 'var(--text)', fontSize: 14, fontFamily: 'inherit', outline: 'none' };
const label = { display: 'block', fontSize: 12.5, fontWeight: 700, color: 'var(--text2)', marginBottom: 6 };
const primary = { padding: '9px 18px', borderRadius: 9, border: 'none', background: BLUE, color: '#fff', fontWeight: 700, fontSize: 13.5, cursor: 'pointer', fontFamily: 'inherit' };
const ghost = { padding: '9px 16px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text2)', fontWeight: 600, fontSize: 13.5, cursor: 'pointer', fontFamily: 'inherit' };

function SearchBox({ value, onChange, placeholder }) {
  return (
    <div style={{ position: 'relative', marginBottom: 12 }}>
      <Search size={15} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
      <input autoFocus value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} style={{ ...field, paddingLeft: 34 }} />
    </div>
  );
}

function Choice({ on, onClick, title, text, icon: Icon, testId }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} data-choice={testId}
      style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '9px 11px', borderRadius: 10, textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit', border: `1.5px solid ${on ? BLUE : 'var(--border)'}`, background: on ? SOFT : 'var(--bg2)', width: '100%' }}>
      {Icon && <span style={{ width: 28, height: 28, borderRadius: 8, background: SOFT_2, color: DARK, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon size={14} /></span>}
      <span style={{ minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: 'var(--text)' }}>{title}</span>
        {text && <span style={{ display: 'block', fontSize: 12.5, color: 'var(--text3)', lineHeight: 1.45 }}>{text}</span>}
      </span>
    </button>
  );
}

// The kinds a channel can be. General and Announcements are for everyone in
// the workspace, so only owners and managers can make them.
const EVERYONE_KINDS = ['general', 'announcements'];

export function CreateChannelModal({ open, onClose, onCreate, isManager, projects }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [kind, setKind] = useState('topic');
  const [project, setProject] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [posting, setPosting] = useState('everyone');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) { setName(''); setDescription(''); setKind('topic'); setProject(''); setIsPrivate(false); setPosting('everyone'); setError(''); setBusy(false); }
  }, [open]);

  const forEveryone = EVERYONE_KINDS.includes(kind);
  const pickKind = k => {
    setKind(k);
    setError('');
    setPosting(k === 'announcements' ? 'admins' : 'everyone');
    if (EVERYONE_KINDS.includes(k)) setIsPrivate(false);
    if (k === 'project' && !name.trim() && projects.length === 1) setName(projects[0].name.toLowerCase().replace(/\s+/g, '-'));
  };

  const submit = async e => {
    e?.preventDefault();
    if (!name.trim()) { setError('Give the channel a name.'); return; }
    if (kind === 'project' && !project) { setError('Choose the project this channel is for.'); return; }
    setBusy(true);
    const err = await onCreate({
      name: name.trim(), description: description.trim(), kind, posting,
      is_private: forEveryone ? false : isPrivate,
      room_type: forEveryone ? 'workspace' : 'group',
      ...(kind === 'project' ? { project: Number(project) } : {}),
    });
    setBusy(false);
    if (err) setError(err);
  };

  const kinds = Object.entries(KINDS).filter(([k]) => isManager || !EVERYONE_KINDS.includes(k));
  const Icon = channelIcon({ kind, is_private: isPrivate && !forEveryone });

  return (
    <Modal isOpen={open} onClose={onClose} title="Create a channel" size="md"
      footer={(
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" style={ghost} onClick={onClose}>Cancel</button>
          <button type="button" style={{ ...primary, opacity: busy ? 0.7 : 1 }} onClick={submit} disabled={busy} data-confirm-create>{busy ? 'Creating…' : 'Create channel'}</button>
        </div>
      )}>
      <form onSubmit={submit}>
        <div style={label}>What is it for?</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 8, marginBottom: 16 }}>
          {kinds.map(([k, v]) => (
            <Choice key={k} on={kind === k} onClick={() => pickKind(k)} title={v.label} text={v.text} icon={channelIcon({ kind: k })} testId={`kind-${k}`} />
          ))}
        </div>

        <label style={label} htmlFor="channel-name">Name</label>
        <div style={{ position: 'relative' }}>
          <Icon size={15} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input id="channel-name" value={name} maxLength={80} onChange={e => { setName(e.target.value); setError(''); }}
            placeholder={kind === 'department' ? 'e.g. engineering' : kind === 'project' ? 'e.g. mobile-app' : kind === 'announcements' ? 'announcements' : 'e.g. product-launch'} style={{ ...field, paddingLeft: 32 }} />
        </div>

        {kind === 'project' && (
          <div style={{ marginTop: 14 }}>
            <label style={label} htmlFor="channel-project">Project</label>
            {projects.length ? (
              <select id="channel-project" value={project} onChange={e => { setProject(e.target.value); setError(''); }} style={field} data-project-select>
                <option value="">Choose a project</option>
                {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            ) : <p style={{ fontSize: 13, color: 'var(--text3)', margin: 0 }}>This workspace has no projects yet. Make one on the Projects page first.</p>}
          </div>
        )}

        <label style={{ ...label, marginTop: 14 }} htmlFor="channel-description">Description <span style={{ fontWeight: 500, color: 'var(--text3)' }}>(optional)</span></label>
        <input id="channel-description" value={description} maxLength={500} onChange={e => setDescription(e.target.value)} placeholder="What is this channel for?" style={field} />

        {!forEveryone ? (
          <>
            <div style={{ ...label, marginTop: 16 }}>Who can find it</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <Choice on={!isPrivate} onClick={() => setIsPrivate(false)} title="Open" text="Anyone in the workspace can find and join it." testId="open" />
              <Choice on={isPrivate} onClick={() => setIsPrivate(true)} title="Private" text="Only people added to it can see it." icon={Lock} testId="private" />
            </div>
          </>
        ) : (
          <p style={{ fontSize: 12.5, color: 'var(--text3)', margin: '14px 0 0', lineHeight: 1.5 }}>Everyone in the workspace is added to this channel, including people who join later.</p>
        )}

        <div style={{ ...label, marginTop: 16 }}>Who can post</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <Choice on={posting === 'everyone'} onClick={() => setPosting('everyone')} title="Everyone in it" testId="post-everyone" />
          <Choice on={posting === 'admins'} onClick={() => setPosting('admins')} title="Channel admins" text="Others can still reply in threads." testId="post-admins" />
        </div>
        {error && <p role="alert" style={{ color: RED, fontSize: 13, margin: '12px 0 0' }}>{error}</p>}
      </form>
    </Modal>
  );
}

export function BrowseChannelsModal({ open, onClose, channels, joinedIds, onJoin, onOpen, loading }) {
  const [q, setQ] = useState('');
  const [tab, setTab] = useState('open');
  const [busyId, setBusyId] = useState(null);
  useEffect(() => { if (open) { setQ(''); setTab('open'); } }, [open]);
  const archivedCount = channels.filter(c => c.is_archived).length;
  const shown = useMemo(() => channels
    .filter(c => (tab === 'archived' ? c.is_archived : !c.is_archived))
    .filter(c => !q.trim() || `${c.name} ${c.description || ''} ${KINDS[c.kind]?.label || ''}`.toLowerCase().includes(q.trim().toLowerCase())), [channels, q, tab]);
  return (
    <Modal isOpen={open} onClose={onClose} title="Browse channels" size="md">
      <SearchBox value={q} onChange={setQ} placeholder="Search channels" />
      <div role="tablist" style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
        {[['open', 'Channels'], ['archived', `Archived${archivedCount ? ` (${archivedCount})` : ''}`]].map(([k, text]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} data-browse-tab={k}
            style={{ padding: '6px 12px', borderRadius: 20, border: `1px solid ${tab === k ? BLUE : 'var(--border)'}`, background: tab === k ? SOFT_2 : 'var(--bg2)', color: tab === k ? DARK : 'var(--text2)', fontWeight: 700, fontSize: 12.5, cursor: 'pointer', fontFamily: 'inherit' }}>{text}</button>
        ))}
      </div>
      {loading ? <p style={{ fontSize: 13, color: 'var(--text3)' }}>Loading channels…</p>
        : !shown.length ? <p style={{ fontSize: 13.5, color: 'var(--text3)', padding: '20px 0', textAlign: 'center' }}>{q ? 'No channels match.' : tab === 'archived' ? 'No archived channels.' : 'This workspace has no channels yet.'}</p>
          : (
            <div style={{ border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden' }}>
              {shown.map((c, i) => {
                const joined = joinedIds.has(c.id);
                const Icon = c.is_archived ? Archive : channelIcon(c);
                return (
                  <div key={c.id} data-browse={c.name} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderTop: i ? '1px solid var(--border)' : 'none' }}>
                    <span style={{ width: 34, height: 34, borderRadius: 9, background: SOFT_2, color: DARK, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon size={16} /></span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{c.name}</div>
                      <div style={{ fontSize: 12.5, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span>{KINDS[c.kind]?.label || 'Topic'}{c.project_name ? `: ${c.project_name}` : ''}</span>
                        {joined && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: BLUE, fontWeight: 700 }}><Check size={12} /> Joined</span>}
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}><Users size={12} /> {c.member_count}</span>
                        {c.description && <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 300 }}>· {c.description}</span>}
                      </div>
                    </div>
                    {joined ? (
                      <button type="button" style={ghost} onClick={() => onOpen(c)}>Open</button>
                    ) : c.is_archived ? (
                      <span style={{ fontSize: 12.5, color: 'var(--text3)' }}>Archived</span>
                    ) : (
                      <button type="button" style={{ ...primary, opacity: busyId === c.id ? 0.7 : 1 }} disabled={busyId === c.id} data-join={c.name}
                        onClick={async () => { setBusyId(c.id); await onJoin(c); setBusyId(null); }}>{busyId === c.id ? 'Joining…' : 'Join'}</button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
    </Modal>
  );
}

export function PeopleModal({ open, onClose, title, people, onlineIds, awayIds, multi = false, actionText, onPick, note }) {
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setQ(''); setPicked([]); setBusy(false); } }, [open]);
  const shown = useMemo(() => people.filter(p => !q.trim() || nameOf(p).toLowerCase().includes(q.trim().toLowerCase())), [people, q]);
  const choose = async list => { setBusy(true); await onPick(list); setBusy(false); };
  return (
    <Modal isOpen={open} onClose={onClose} title={title} size="sm"
      footer={multi ? (
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" style={ghost} onClick={onClose}>Cancel</button>
          <button type="button" style={{ ...primary, opacity: picked.length && !busy ? 1 : 0.6 }} disabled={!picked.length || busy} onClick={() => choose(picked)} data-confirm-people>
            {busy ? 'Adding…' : `${actionText}${picked.length ? ` (${picked.length})` : ''}`}
          </button>
        </div>
      ) : null}>
      {note && <p style={{ fontSize: 12.5, color: 'var(--text3)', margin: '0 0 10px' }}>{note}</p>}
      <SearchBox value={q} onChange={setQ} placeholder="Search by name" />
      {!shown.length ? <p style={{ fontSize: 13.5, color: 'var(--text3)', textAlign: 'center', padding: '16px 0' }}>{people.length ? 'Nobody matches.' : 'Everyone is already here.'}</p> : (
        <div style={{ maxHeight: 360, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>
          {shown.map(p => {
            const on = picked.some(x => x.id === p.id);
            return (
              <button key={p.id} type="button" data-person={nameOf(p)} disabled={busy}
                onClick={() => (multi ? setPicked(list => (on ? list.filter(x => x.id !== p.id) : [...list, p])) : choose([p]))}
                style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 9, border: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit', background: on ? SOFT_2 : 'transparent' }}
                onMouseEnter={e => { if (!on) e.currentTarget.style.background = SOFT; }} onMouseLeave={e => { if (!on) e.currentTarget.style.background = 'transparent'; }}>
                <Avatar user={p} size={30} status={dotFor(p.id, onlineIds, awayIds)} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 13.5, fontWeight: 600, color: 'var(--text)' }}>{nameOf(p)}</span>
                  {p.role && <span style={{ display: 'block', fontSize: 11.5, color: 'var(--text3)', textTransform: 'capitalize' }}>{p.role === 'viewer' ? 'Guest' : p.role}</span>}
                </span>
                {multi && (
                  <span style={{ width: 18, height: 18, borderRadius: 5, border: `1.5px solid ${on ? BLUE : 'var(--border)'}`, background: on ? BLUE : 'transparent', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>{on && <Check size={12} />}</span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </Modal>
  );
}

export function ConfirmModal({ open, onClose, title, text, confirmText, danger = true, onConfirm }) {
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setBusy(false); }, [open]);
  return (
    <Modal isOpen={open} onClose={onClose} title={title} size="sm"
      footer={(
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" style={ghost} onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" data-confirm disabled={busy} style={{ ...primary, background: danger ? RED : BLUE, opacity: busy ? 0.7 : 1 }}
            onClick={async () => { setBusy(true); await onConfirm(); setBusy(false); }}>{busy ? 'One moment…' : confirmText}</button>
        </div>
      )}>
      <p style={{ fontSize: 14, color: 'var(--text2)', lineHeight: 1.6, margin: 0 }}>{text}</p>
    </Modal>
  );
}

// Forward a message to another conversation, with an optional note.
// Conversations you can't post in (archived, or admins-only) aren't offered.
export function ForwardModal({ open, onClose, msg, conversations, me, onForward }) {
  const [q, setQ] = useState('');
  const [target, setTarget] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { if (open) { setQ(''); setTarget(null); setNote(''); setBusy(false); setError(''); } }, [open]);

  const choices = useMemo(() => {
    const words = q.trim().toLowerCase();
    return conversations
      .filter(c => !c.is_archived && c.can_post !== false)
      .filter(c => !words || c.label.toLowerCase().includes(words))
      .slice(0, 60);
  }, [conversations, q]);

  const send = async () => {
    if (!target || busy) return;
    setBusy(true);
    setError('');
    const problem = await onForward(target, note.trim());
    setBusy(false);
    if (problem) setError(problem);
  };

  const preview = (msg?.content || '').split('\n').slice(0, 4).join('\n');
  const files = msg?.file_url ? 1 + (msg.extra_files?.length || 0) : 0;

  return (
    <Modal isOpen={open} onClose={onClose} title="Forward message" size="sm"
      footer={(
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" style={ghost} onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" data-confirm-forward disabled={!target || busy} onClick={send}
            style={{ ...primary, opacity: target && !busy ? 1 : 0.6 }}>{busy ? 'Forwarding…' : 'Forward'}</button>
        </div>
      )}>
      <label style={label} htmlFor="forward-search">Send to</label>
      {target ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 10, border: `1.5px solid ${BLUE}`, background: SOFT, marginBottom: 12 }} data-forward-target>
          {target.person ? <Avatar user={target.person} size={26} /> : <span style={{ width: 26, height: 26, borderRadius: 7, background: SOFT_2, color: DARK, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>{(() => { const I = channelIcon(target.room); return <I size={14} />; })()}</span>}
          <span style={{ flex: 1, fontSize: 13.5, fontWeight: 700, color: 'var(--text)', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{target.label}</span>
          <button type="button" onClick={() => setTarget(null)} style={{ background: 'none', border: 'none', color: BLUE, fontWeight: 700, fontSize: 12.5, cursor: 'pointer', fontFamily: 'inherit' }}>Change</button>
        </div>
      ) : (
        <>
          <div style={{ position: 'relative', marginBottom: 8 }}>
            <Search size={15} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
            <input id="forward-search" autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Search channels and people" style={{ ...field, paddingLeft: 34 }} />
          </div>
          <div style={{ maxHeight: 220, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 2, marginBottom: 12 }} role="listbox" aria-label="Conversations">
            {!choices.length && <p style={{ fontSize: 13, color: 'var(--text3)', textAlign: 'center', padding: '14px 0', margin: 0 }}>No conversation matches.</p>}
            {choices.map(c => {
              const Icon = c.person ? null : channelIcon(c.room);
              return (
                <button key={c.room.id} type="button" role="option" aria-selected={false} data-forward-choice={c.label} onClick={() => setTarget(c)}
                  style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 10px', borderRadius: 9, border: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit', background: 'transparent' }}
                  onMouseEnter={e => { e.currentTarget.style.background = SOFT; }} onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}>
                  {c.person ? <Avatar user={c.person} size={26} /> : <span style={{ width: 26, height: 26, borderRadius: 7, background: SOFT_2, color: DARK, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Icon size={14} /></span>}
                  <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text)' }}>{c.label}</span>
                  {c.person?.id === me?.id && <span style={{ fontSize: 11.5, color: 'var(--text3)' }}>(you)</span>}
                </button>
              );
            })}
          </div>
        </>
      )}
      <label style={label} htmlFor="forward-note">Add a note <span style={{ fontWeight: 500, color: 'var(--text3)' }}>(optional)</span></label>
      <textarea id="forward-note" value={note} onChange={e => setNote(e.target.value)} rows={2} maxLength={2000} placeholder="Why are you sharing this?"
        style={{ ...field, resize: 'vertical', minHeight: 60, marginBottom: 12 }} />
      <div style={{ borderLeft: `3px solid ${BLUE}`, padding: '6px 10px', background: 'var(--bg3)', borderRadius: '0 8px 8px 0' }} data-forward-preview>
        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text2)', marginBottom: 2 }}>{nameOf(msg?.sender)}</div>
        {preview && <div style={{ fontSize: 13, color: 'var(--text)', whiteSpace: 'pre-wrap', wordBreak: 'break-word', maxHeight: 90, overflow: 'hidden' }}>{preview}</div>}
        {files > 0 && <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 2 }}>{files === 1 ? `1 file: ${msg.file_name}` : `${files} files`}</div>}
      </div>
      {error && <p role="alert" style={{ color: RED, fontSize: 12.5, margin: '10px 0 0' }}>{error}</p>}
    </Modal>
  );
}
