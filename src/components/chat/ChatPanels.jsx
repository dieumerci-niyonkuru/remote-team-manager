// The side panels next to a conversation: a thread, the channel's details,
// pinned messages and search; and the Saved items view.
import { useEffect, useMemo, useState } from 'react';
import { Archive, ArchiveRestore, Bookmark, BookmarkX, FileText, LogOut, MessageSquare, Pencil, Pin, PinOff, Search, Trash2, UserPlus, X } from 'lucide-react';
import { Avatar } from '../common/Avatar';
import LoadingSpinner from '../common/LoadingSpinner';
import ResizeHandle, { usePanelWidth } from '../common/ResizeHandle';
import MessageItem from './MessageItem';
import Composer from './Composer';
import { PersonHover } from './PersonCard';
import { BLUE, DARK, KINDS, RED, RichText, SOFT, SOFT_2, channelIcon, continues, dotFor, fileExt, nameOf, shortWhen } from './chatUtils';
import { PRESENCE_LABEL } from '../../utils/status';

export function PanelShell({ title, subtitle, icon: Icon, onClose, children, footer, testId, mobile }) {
  // One width for the thread, details and search panels, like one column.
  const [width, setWidth, limits] = usePanelWidth('chat-panel', { initial: 380, min: 300, max: 680, share: 0.42 });
  return (
    <aside data-panel={testId} aria-label={title} data-resizable="chat-panel"
      style={mobile ? { position: 'absolute', inset: 0, zIndex: 30, background: 'var(--bg2)', display: 'flex', flexDirection: 'column' }
        : { width, flexShrink: 0, borderLeft: '1px solid var(--border)', background: 'var(--bg2)', display: 'flex', flexDirection: 'column', minHeight: 0, position: 'relative' }}>
      {!mobile && <ResizeHandle width={width} onWidth={setWidth} limits={limits} edge="left" label={`Resize the ${title} panel`} testId="chat-panel" />}
      <header style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', borderBottom: '1px solid var(--border)', minHeight: 58, boxSizing: 'border-box' }}>
        {Icon && <Icon size={17} style={{ color: BLUE, flexShrink: 0 }} />}
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text)' }}>{title}</div>
          {subtitle && <div style={{ fontSize: 12, color: 'var(--text3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{subtitle}</div>}
        </div>
        <button type="button" onClick={onClose} aria-label={`Close ${title}`} data-close-panel
          style={{ width: 32, height: 32, borderRadius: 8, border: 'none', background: 'transparent', color: 'var(--text2)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
          onMouseEnter={e => { e.currentTarget.style.background = SOFT; }} onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}>
          <X size={17} />
        </button>
      </header>
      <div style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>{children}</div>
      {footer}
    </aside>
  );
}

function Empty({ icon: Icon, title, text }) {
  return (
    <div style={{ textAlign: 'center', padding: '40px 24px', color: 'var(--text3)' }}>
      <div style={{ width: 48, height: 48, borderRadius: 14, background: SOFT_2, color: DARK, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}><Icon size={22} /></div>
      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 4 }}>{title}</div>
      <div style={{ fontSize: 12.5, lineHeight: 1.5 }}>{text}</div>
    </div>
  );
}

function MiniMessage({ msg, onClick, right, meta }) {
  return (
    <div role="button" tabIndex={0} onClick={onClick} onKeyDown={e => { if (e.key === 'Enter') onClick(); }}
      style={{ display: 'flex', gap: 10, padding: '12px 14px', borderBottom: '1px solid var(--border)', cursor: 'pointer' }}
      onMouseEnter={e => { e.currentTarget.style.background = SOFT; }} onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}>
      <Avatar user={msg.sender} size={30} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{nameOf(msg.sender)}</span>
          <span style={{ fontSize: 11.5, color: 'var(--text3)' }}>{meta || shortWhen(msg.created_at)}</span>
        </div>
        <div style={{ fontSize: 13, color: 'var(--text2)', lineHeight: 1.45, marginTop: 2, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden', wordBreak: 'break-word' }}>
          {msg.content ? <RichText text={msg.content} /> : <span style={{ fontStyle: 'italic' }}>{msg.file_name ? `File: ${msg.file_name}` : ''}</span>}
        </div>
      </div>
      {right}
    </div>
  );
}

// ── Thread ─────────────────────────────────────────────────────────────

export function ThreadPanel({ parent, replies, loading, roomLabel, me, people, mobile, handlers, editingId, highlightId, canDelete, mentionNames, myFirstName, onClose, onSendReply, onUpload, onTyping }) {
  return (
    <PanelShell title="Thread" subtitle={roomLabel} icon={MessageSquare} onClose={onClose} testId="thread" mobile={mobile}
      footer={(
        <div style={{ padding: '10px 12px 12px', borderTop: '1px solid var(--border)' }}>
          <Composer roomKey={`thread-${parent.id}`} placeholder="Reply in thread…" people={people} me={me} compact autoFocus
            onSend={onSendReply} onUpload={onUpload} onTyping={onTyping} testId="thread" />
        </div>
      )}>
      <div style={{ padding: '6px 0' }}>
        <MessageItem msg={parent} me={me} inThread grouped={false} highlighted={false} editing={editingId === parent.id}
          canDelete={canDelete(parent)} mentionNames={mentionNames} myFirstName={myFirstName} {...handlers} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 16px' }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text3)' }}>
            {loading ? 'Loading replies…' : `${replies.length} ${replies.length === 1 ? 'reply' : 'replies'}`}
          </span>
          <span style={{ flex: 1, height: 1, background: 'var(--border)' }} />
        </div>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 20 }}><LoadingSpinner size={18} /></div>
        ) : replies.map((r, i) => (
          <MessageItem key={r.id} msg={r} me={me} inThread grouped={continues(replies[i - 1], r)} highlighted={highlightId === r.id}
            editing={editingId === r.id} canDelete={canDelete(r)} mentionNames={mentionNames} myFirstName={myFirstName} {...handlers} />
        ))}
      </div>
    </PanelShell>
  );
}

// ── Channel details ────────────────────────────────────────────────────

const fieldStyle = { width: '100%', boxSizing: 'border-box', padding: '9px 11px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--bg3)', color: 'var(--text)', fontSize: 13.5, fontFamily: 'inherit', outline: 'none' };
const sectionTitle = { fontSize: 11.5, fontWeight: 800, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 };

function EditableBlock({ label, value, placeholder, multiline, maxLength, onSave, testId, emptyText, canEdit = true }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value || '');
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (!editing) setDraft(value || ''); }, [value, editing]);
  const save = async () => {
    setSaving(true);
    const ok = await onSave(draft.trim());
    setSaving(false);
    if (ok) setEditing(false);
  };
  return (
    <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)' }} data-detail={testId}>
      <div style={{ display: 'flex', alignItems: 'center' }}>
        <div style={sectionTitle}>{label}</div>
        <span style={{ flex: 1 }} />
        {canEdit && !editing && (
          <button type="button" onClick={() => setEditing(true)} data-edit={testId}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: 'none', border: 'none', color: BLUE, fontWeight: 700, fontSize: 12.5, cursor: 'pointer', fontFamily: 'inherit' }}>
            <Pencil size={12} /> Edit
          </button>
        )}
      </div>
      {editing ? (
        <div>
          {multiline ? (
            <textarea value={draft} onChange={e => setDraft(e.target.value)} rows={6} maxLength={maxLength} placeholder={placeholder} style={{ ...fieldStyle, resize: 'vertical', lineHeight: 1.5 }} autoFocus />
          ) : (
            <input value={draft} onChange={e => setDraft(e.target.value)} maxLength={maxLength} placeholder={placeholder} style={fieldStyle} autoFocus
              onKeyDown={e => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setEditing(false); }} />
          )}
          <div style={{ display: 'flex', gap: 8, marginTop: 8, alignItems: 'center' }}>
            <button type="button" onClick={save} disabled={saving} data-save={testId}
              style={{ padding: '7px 14px', borderRadius: 8, border: 'none', background: BLUE, color: '#fff', fontWeight: 700, fontSize: 12.5, cursor: 'pointer', fontFamily: 'inherit' }}>{saving ? 'Saving…' : 'Save'}</button>
            <button type="button" onClick={() => setEditing(false)}
              style={{ padding: '7px 12px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text2)', fontWeight: 600, fontSize: 12.5, cursor: 'pointer', fontFamily: 'inherit' }}>Cancel</button>
            {maxLength && <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--text3)' }}>{draft.length}/{maxLength}</span>}
          </div>
        </div>
      ) : value ? (
        <div style={{ fontSize: 13.5, color: 'var(--text)', lineHeight: 1.55, wordBreak: 'break-word' }}><RichText text={value} /></div>
      ) : (
        <div style={{ fontSize: 13, color: 'var(--text3)' }}>{emptyText}</div>
      )}
    </div>
  );
}

export function DetailsPanel({
  room, me, mobile, onlineIds, awayIds, presenceOf, files, projects, initialTab = 'about',
  onClose, onSave, onLeave, onDelete, onArchive, onAddPeople, onMessagePerson, onLoadFiles, onShowFile,
}) {
  const [tab, setTab] = useState(initialTab);
  const [name, setName] = useState(room.name);
  useEffect(() => { setName(room.name); }, [room.id, room.name]);
  useEffect(() => { setTab(initialTab); }, [initialTab, room.id]);
  useEffect(() => { if (tab === 'files') onLoadFiles(); }, [tab, room.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const people = useMemo(() => [...(room.participants || [])].sort((a, b) => {
    const on = p => (onlineIds.has(p.id) ? 0 : 1);
    return on(a) - on(b) || nameOf(a).localeCompare(nameOf(b));
  }), [room.participants, onlineIds]);
  const Icon = channelIcon(room);
  const admin = room.can_manage;
  const everyone = room.room_type === 'workspace';
  const tabs = [['about', 'About'], ['members', `Members (${room.member_count})`], ['files', 'Files'], ...(admin ? [['settings', 'Settings']] : [])];
  const chips = [
    KINDS[room.kind]?.label || 'Topic',
    everyone ? 'Everyone in the workspace' : room.is_private ? 'Private' : 'Open',
    room.posting === 'admins' ? 'Only admins post' : null,
    room.is_archived ? 'Archived' : null,
  ].filter(Boolean);

  return (
    <PanelShell title={`#${room.name}`} subtitle={`${room.member_count} ${room.member_count === 1 ? 'member' : 'members'}`} icon={Icon} onClose={onClose} testId="details" mobile={mobile}>
      <div role="tablist" style={{ display: 'flex', gap: 2, padding: '6px 10px 0', borderBottom: '1px solid var(--border)', overflowX: 'auto' }}>
        {tabs.map(([key, text]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)} data-details-tab={key}
            style={{ padding: '8px 10px', border: 'none', background: 'none', borderBottom: `2px solid ${tab === key ? BLUE : 'transparent'}`, color: tab === key ? BLUE : 'var(--text2)', fontWeight: 700, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}>{text}</button>
        ))}
      </div>

      {tab === 'about' && (
        <div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, padding: '14px 16px 0' }}>
            {chips.map(c => <span key={c} style={{ fontSize: 11.5, fontWeight: 700, padding: '3px 9px', borderRadius: 20, background: SOFT_2, color: DARK }}>{c}</span>)}
            {room.project_name && <span style={{ fontSize: 11.5, fontWeight: 700, padding: '3px 9px', borderRadius: 20, border: '1px solid var(--border)', color: 'var(--text2)' }}>Project: {room.project_name}</span>}
          </div>
          <EditableBlock label="Description" value={room.description} placeholder="What is this channel for?" maxLength={500} testId="description" canEdit={admin && !room.is_archived}
            emptyText={admin ? 'Add a line about what this channel is for.' : 'No description yet.'} onSave={description => onSave({ description })} />
          <EditableBlock label="Guidelines" value={room.guidelines} multiline maxLength={4000} testId="guidelines" canEdit={admin && !room.is_archived}
            placeholder={'For example:\n- Keep it about the launch\n- Use threads for long discussions\n- Pin decisions so they are easy to find'}
            emptyText={admin ? 'No guidelines yet. Add a few so everyone knows how to use this channel.' : 'No guidelines yet.'} onSave={guidelines => onSave({ guidelines })} />
          <div style={{ padding: '14px 16px', fontSize: 12.5, color: 'var(--text3)', lineHeight: 1.6 }}>
            {room.created_by_name ? `Made by ${room.created_by_name}` : 'Made'} on {new Date(room.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}.
            {' '}{admin ? 'You are an admin of this channel.' : 'Channel admins: the person who made it and workspace owners and managers.'}
          </div>
          {!everyone && (
            <div style={{ padding: '0 16px 18px' }}>
              <button type="button" onClick={onLeave} data-leave-channel
                style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '9px 12px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text)', fontWeight: 600, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit' }}>
                <LogOut size={14} /> Leave channel
              </button>
            </div>
          )}
        </div>
      )}

      {tab === 'members' && (
        <div style={{ padding: '8px 8px 16px' }}>
          {!everyone && !room.is_archived && (
            <button type="button" onClick={onAddPeople} data-add-people
              style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '8px 10px', borderRadius: 9, border: 'none', background: 'none', color: BLUE, fontWeight: 700, fontSize: 13.5, cursor: 'pointer', fontFamily: 'inherit' }}
              onMouseEnter={e => { e.currentTarget.style.background = SOFT; }} onMouseLeave={e => { e.currentTarget.style.background = 'none'; }}>
              <span style={{ width: 32, height: 32, borderRadius: 8, background: SOFT_2, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><UserPlus size={16} /></span>
              Add people
            </button>
          )}
          {people.map(p => {
            const online = onlineIds.has(p.id);
            const state = awayIds?.has(p.id) ? 'away' : online ? 'online' : 'offline';
            const statusText = presenceOf?.(p.id)?.status_text;
            return (
              <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 10px', borderRadius: 9 }} data-member={nameOf(p)}>
                <PersonHover user={p} style={{ display: 'inline-flex', borderRadius: 8 }} testId={`member-${p.id}`}>
                  <Avatar user={p} size={32} status={dotFor(p.id, onlineIds, awayIds)} />
                </PersonHover>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text)' }}>
                    <PersonHover user={p}><span className="rtm-name">{nameOf(p)}</span></PersonHover>{p.id === me?.id ? ' (you)' : ''}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} data-member-presence={state}>
                    {PRESENCE_LABEL[state]}{statusText ? ` · ${statusText}` : p.headline ? ` · ${p.headline}` : ''}{p.id === room.created_by ? ' · Made this channel' : ''}
                  </div>
                </div>
                {p.id !== me?.id && (
                  <button type="button" onClick={() => onMessagePerson(p)} title={`Message ${nameOf(p)}`} aria-label={`Message ${nameOf(p)}`}
                    style={{ width: 30, height: 30, borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg2)', color: BLUE, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                    <MessageSquare size={14} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === 'files' && (
        files.loading ? <div style={{ display: 'flex', justifyContent: 'center', padding: 30 }}><LoadingSpinner size={18} /></div>
          : !files.items.length ? <Empty icon={FileText} title="No files yet" text="Files and pictures shared here will be listed so they're easy to find." />
            : (
              <div style={{ padding: '6px 0' }}>
                {files.items.map(f => (
                  <div key={f.id} data-shared-file={f.file_name} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 14px', borderBottom: '1px solid var(--border)' }}>
                    <span style={{ width: 36, height: 36, borderRadius: 8, background: SOFT_2, color: DARK, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 9.5, fontWeight: 800, flexShrink: 0 }}>{fileExt(f.file_name) === 'FILE' ? <FileText size={16} /> : fileExt(f.file_name)}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <a href={f.file_url} target="_blank" rel="noopener noreferrer" style={{ display: 'block', fontSize: 13.5, fontWeight: 600, color: 'var(--text)', textDecoration: 'none', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.file_name}</a>
                      <div style={{ fontSize: 11.5, color: 'var(--text3)' }}>{nameOf(f.sender)} · {shortWhen(f.created_at)}</div>
                    </div>
                    <button type="button" onClick={() => onShowFile(f)} style={{ background: 'none', border: 'none', color: BLUE, fontWeight: 700, fontSize: 12, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}>Show in chat</button>
                  </div>
                ))}
              </div>
            )
      )}

      {tab === 'settings' && admin && (
        <div style={{ padding: '4px 0 18px' }}>
          <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
            <div style={sectionTitle}>Name</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input value={name} onChange={e => setName(e.target.value)} maxLength={80} style={fieldStyle} aria-label="Channel name" data-rename />
              <button type="button" disabled={!name.trim() || name.trim() === room.name} onClick={() => onSave({ name })}
                style={{ padding: '0 14px', borderRadius: 8, border: 'none', background: BLUE, color: '#fff', fontWeight: 700, fontSize: 12.5, cursor: 'pointer', opacity: !name.trim() || name.trim() === room.name ? 0.5 : 1 }}>Rename</button>
            </div>
          </div>
          {!everyone && (
            <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
              <div style={sectionTitle}>What it is for</div>
              <select value={room.kind} onChange={e => onSave({ kind: e.target.value })} style={fieldStyle} aria-label="Channel kind" data-kind-select>
                {['topic', 'department', 'project'].map(k => <option key={k} value={k}>{KINDS[k].label}</option>)}
              </select>
              {room.kind === 'project' && (
                <select value={room.project || ''} onChange={e => onSave({ project: e.target.value ? Number(e.target.value) : null })} style={{ ...fieldStyle, marginTop: 8 }} aria-label="Project">
                  <option value="">No project</option>
                  {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              )}
            </div>
          )}
          <SettingChoice title="Who can post" value={room.posting} onChange={posting => onSave({ posting })}
            options={[['everyone', 'Everyone in it', 'Anyone in the channel can start a message.'], ['admins', 'Channel admins', 'Others can still reply in threads.']]} />
          {!everyone && (
            <SettingChoice title="Who can find it" value={room.is_private ? 'private' : 'open'} onChange={v => onSave({ is_private: v === 'private' })}
              options={[['open', 'Open', 'Anyone in the workspace can find and join it.'], ['private', 'Private', 'Only people added to it can see it.']]} />
          )}
          <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button type="button" onClick={() => onArchive(!room.is_archived)} data-archive-channel
              style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '9px 12px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text)', fontWeight: 600, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit' }}>
              {room.is_archived ? <ArchiveRestore size={14} /> : <Archive size={14} />} {room.is_archived ? 'Unarchive channel' : 'Archive channel'}
            </button>
            <p style={{ fontSize: 12, color: 'var(--text3)', margin: '0 0 6px', lineHeight: 1.5 }}>
              {room.is_archived ? 'Unarchiving lets people post here again.' : 'Archive a channel when its work is done. Its messages stay here to read, but nobody can post.'}
            </p>
            <button type="button" onClick={onDelete} data-delete-channel
              style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '9px 12px', borderRadius: 9, border: `1px solid ${RED}`, background: 'var(--bg2)', color: RED, fontWeight: 600, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit' }}>
              <Trash2 size={14} /> Delete channel
            </button>
          </div>
        </div>
      )}
    </PanelShell>
  );
}

function SettingChoice({ title, value, options, onChange }) {
  return (
    <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
      <div style={sectionTitle}>{title}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {options.map(([key, label, text]) => (
          <button key={key} type="button" aria-pressed={value === key} onClick={() => value !== key && onChange(key)} data-setting={key}
            style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '8px 10px', borderRadius: 9, textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit', border: `1.5px solid ${value === key ? BLUE : 'var(--border)'}`, background: value === key ? SOFT : 'var(--bg2)' }}>
            <span style={{ width: 16, height: 16, borderRadius: '50%', border: `2px solid ${value === key ? BLUE : 'var(--border)'}`, marginTop: 2, flexShrink: 0, boxShadow: value === key ? `inset 0 0 0 3px var(--bg2)` : 'none', background: value === key ? BLUE : 'transparent' }} />
            <span>
              <span style={{ display: 'block', fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{label}</span>
              <span style={{ display: 'block', fontSize: 12, color: 'var(--text3)' }}>{text}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Pinned ─────────────────────────────────────────────────────────────

export function PinnedPanel({ items, loading, mobile, onClose, onJump, onUnpin }) {
  return (
    <PanelShell title="Pinned messages" subtitle={loading ? '' : `${items.length} pinned`} icon={Pin} onClose={onClose} testId="pinned" mobile={mobile}>
      {loading ? <div style={{ display: 'flex', justifyContent: 'center', padding: 30 }}><LoadingSpinner size={18} /></div>
        : !items.length ? <Empty icon={Pin} title="Nothing pinned yet" text="Pin decisions, links and answers people will look for. Use the ... menu on any message." />
          : items.map(m => (
            <MiniMessage key={m.id} msg={m} onClick={() => onJump(m)}
              right={(
                <button type="button" title="Unpin" aria-label="Unpin" onClick={e => { e.stopPropagation(); onUnpin(m); }}
                  style={{ width: 28, height: 28, borderRadius: 7, border: 'none', background: 'transparent', color: 'var(--text3)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><PinOff size={14} /></button>
              )} />
          ))}
    </PanelShell>
  );
}

// ── Search ─────────────────────────────────────────────────────────────

export function SearchPanel({ roomLabel, query, onQuery, results, searching, mobile, onClose, onJump }) {
  return (
    <PanelShell title="Search" subtitle={`In ${roomLabel}`} icon={Search} onClose={onClose} testId="search" mobile={mobile}>
      <div style={{ padding: 12, borderBottom: '1px solid var(--border)' }}>
        <div style={{ position: 'relative' }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input autoFocus value={query} onChange={e => onQuery(e.target.value)} placeholder="Search messages and files" aria-label="Search messages" data-search-input
            style={{ ...fieldStyle, paddingLeft: 32 }} />
        </div>
      </div>
      {!query.trim() ? <Empty icon={Search} title="Find a message" text="Search words in messages and file names in this conversation." />
        : searching ? <div style={{ display: 'flex', justifyContent: 'center', padding: 30 }}><LoadingSpinner size={18} /></div>
          : !results.length ? <Empty icon={Search} title="No results" text={`Nothing matches "${query.trim()}".`} />
            : results.map(m => <MiniMessage key={m.id} msg={m} onClick={() => onJump(m)} meta={`${shortWhen(m.created_at)}${m.reply_to ? ' · in a thread' : ''}`} />)}
    </PanelShell>
  );
}

// ── Saved items (main area) ────────────────────────────────────────────

export function SavedView({ items, loading, error, onRetry, onJump, onRemove, mobile, onBack }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, flex: 1 }} data-view="saved">
      <header style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 18px', borderBottom: '1px solid var(--border)', minHeight: 58, boxSizing: 'border-box' }}>
        {mobile && <button type="button" onClick={onBack} aria-label="Back to conversations" style={{ background: 'none', border: 'none', color: BLUE, cursor: 'pointer', padding: 4, fontWeight: 700 }}>Back</button>}
        <Bookmark size={18} style={{ color: BLUE }} />
        <div>
          <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>Saved items</div>
          <div style={{ fontSize: 12, color: 'var(--text3)' }}>Only you can see what you save.</div>
        </div>
      </header>
      <div style={{ flex: 1, overflowY: 'auto' }}>
        {error ? (
          <div role="alert" style={{ padding: 24, fontSize: 13.5, color: 'var(--text2)' }}>{error} <button type="button" onClick={onRetry} style={{ background: 'none', border: 'none', color: BLUE, fontWeight: 700, cursor: 'pointer' }}>Try again</button></div>
        ) : loading ? <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><LoadingSpinner size={20} /></div>
          : !items.length ? <Empty icon={Bookmark} title="Nothing saved yet" text="Save a message to come back to it later: hover over it and choose the bookmark." />
            : items.map(m => (
              <MiniMessage key={m.id} msg={m} onClick={() => onJump(m)} meta={`${m.room_label} · ${shortWhen(m.created_at)}`}
                right={(
                  <button type="button" title="Remove from saved items" aria-label="Remove from saved items" onClick={e => { e.stopPropagation(); onRemove(m); }} data-unsave
                    style={{ width: 30, height: 30, borderRadius: 8, border: 'none', background: 'transparent', color: 'var(--text3)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><BookmarkX size={15} /></button>
                )} />
            ))}
      </div>
    </div>
  );
}

