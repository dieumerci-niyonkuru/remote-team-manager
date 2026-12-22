// The list of conversations: saved items, channels and direct messages, with
// unread counts and a filter to jump straight to one.
import { useMemo, useState } from 'react';
import { Bookmark, ChevronDown, ChevronRight, Compass, FolderOpen, PenSquare, Plus, Search, X } from 'lucide-react';
import { Avatar } from '../common/Avatar';
import { BLUE, DARK, SOFT, SOFT_2, channelIcon, dmPerson, dotFor, roomTitle } from './chatUtils';

// Channels are listed by what they are for; archived ones are only in Browse.
const GROUPS = [
  { key: 'channels', title: 'Channels', kinds: ['general', 'announcements', 'topic'] },
  { key: 'departments', title: 'Departments', kinds: ['department'] },
  { key: 'projects', title: 'Projects', kinds: ['project'] },
];

function Row({ active, unread, onClick, children, title, testId }) {
  return (
    <button type="button" onClick={onClick} title={title} data-room={testId} aria-current={active ? 'page' : undefined}
      style={{
        display: 'flex', alignItems: 'center', gap: 9, width: '100%', padding: '6px 10px', margin: '1px 0', borderRadius: 8,
        border: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit',
        background: active ? BLUE : 'transparent', color: active ? '#fff' : unread ? 'var(--text)' : 'var(--text2)',
        fontWeight: unread || active ? 700 : 500, fontSize: 14,
      }}
      onMouseEnter={e => { if (!active) e.currentTarget.style.background = SOFT; }}
      onMouseLeave={e => { if (!active) e.currentTarget.style.background = 'transparent'; }}>
      {children}
      {unread > 0 && (
        <span data-unread={unread} style={{ marginLeft: 'auto', minWidth: 20, height: 20, padding: '0 6px', borderRadius: 10, background: active ? '#fff' : BLUE, color: active ? DARK : '#fff', fontSize: 11, fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          {unread > 99 ? '99+' : unread}
        </span>
      )}
    </button>
  );
}

function Section({ title, open, onToggle, action, children }) {
  return (
    <div style={{ marginTop: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', padding: '0 4px 0 6px' }}>
        <button type="button" onClick={onToggle} aria-expanded={open}
          style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', fontSize: 11.5, fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase', padding: '4px 2px', fontFamily: 'inherit' }}>
          {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />} {title}
        </button>
        <span style={{ flex: 1 }} />
        {action}
      </div>
      {open && <div style={{ marginTop: 2 }}>{children}</div>}
    </div>
  );
}

const smallBtn = { width: 26, height: 26, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 7, border: 'none', background: 'transparent', color: 'var(--text3)', cursor: 'pointer' };

export default function ChatSidebar({
  workspaceName, channels, dms, activeId, view, me, onlineIds, awayIds, savedCount, loading, error, onRetry, canCreate,
  onOpenRoom, onOpenSaved, onOpenShared, onCreateChannel, onBrowse, onNewMessage,
}) {
  const [filter, setFilter] = useState('');
  const [open, setOpen] = useState({ channels: true, departments: true, projects: true, dms: true });
  const q = filter.trim().toLowerCase();

  const shownChannels = useMemo(() => channels.filter(c => !c.is_archived && (!q || (c.name || '').toLowerCase().includes(q))), [channels, q]);
  const shownDms = useMemo(() => dms.filter(d => !q || roomTitle(d, me).toLowerCase().includes(q)), [dms, q, me]);

  return (
    <nav aria-label="Conversations" style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <div style={{ padding: '14px 14px 10px', borderBottom: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Chat</div>
            <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{workspaceName}</div>
          </div>
          <button type="button" onClick={onNewMessage} title="New message" aria-label="New message" data-new-message
            style={{ width: 34, height: 34, borderRadius: 9, border: '1px solid var(--border)', background: 'var(--bg2)', color: BLUE, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}>
            <PenSquare size={16} />
          </button>
        </div>
        <div style={{ position: 'relative' }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input value={filter} onChange={e => setFilter(e.target.value)} placeholder="Jump to a conversation" aria-label="Jump to a conversation"
            style={{ width: '100%', boxSizing: 'border-box', padding: '8px 30px 8px 32px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--bg3)', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit' }} />
          {filter && (
            <button type="button" onClick={() => setFilter('')} aria-label="Clear" style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)', ...smallBtn, width: 22, height: 22 }}><X size={13} /></button>
          )}
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '8px 8px 16px' }}>
        <Row active={view === 'saved'} onClick={onOpenSaved} testId="saved">
          <Bookmark size={15} style={{ flexShrink: 0 }} />
          <span style={{ flex: 1 }}>Saved items</span>
          {savedCount > 0 && <span style={{ fontSize: 12, fontWeight: 600, color: view === 'saved' ? '#fff' : 'var(--text3)' }}>{savedCount}</span>}
        </Row>
        {onOpenShared && (
          <Row active={view === 'shared'} onClick={onOpenShared} testId="shared">
            <FolderOpen size={15} style={{ flexShrink: 0 }} /> <span>Files &amp; links</span>
          </Row>
        )}
        <Row onClick={onBrowse} testId="browse">
          <Compass size={15} style={{ flexShrink: 0 }} /> <span>Browse channels</span>
        </Row>

        {error ? (
          <div role="alert" style={{ margin: 12, padding: 12, borderRadius: 10, border: '1px solid var(--border)', fontSize: 13, color: 'var(--text2)' }}>
            {error}
            <button type="button" onClick={onRetry} style={{ display: 'block', marginTop: 8, background: 'none', border: 'none', color: BLUE, fontWeight: 700, cursor: 'pointer', padding: 0, fontSize: 13 }}>Try again</button>
          </div>
        ) : loading ? (
          <div style={{ padding: '14px 10px' }}>
            {[70, 55, 80, 60].map((w, i) => <div key={i} className="rtm-skeleton" style={{ height: 14, width: `${w}%`, borderRadius: 6, margin: '10px 0' }} />)}
          </div>
        ) : (
          <>
            {GROUPS.map(group => {
              const rows = shownChannels.filter(c => group.kinds.includes(c.kind || 'topic'))
                .sort((a, b) => group.kinds.indexOf(a.kind) - group.kinds.indexOf(b.kind) || a.name.localeCompare(b.name));
              if (group.key !== 'channels' && !rows.length) return null;
              return (
                <Section key={group.key} title={group.title} open={open[group.key]} onToggle={() => setOpen(o => ({ ...o, [group.key]: !o[group.key] }))}
                  action={group.key === 'channels' && canCreate && <button type="button" style={smallBtn} title="Create a channel" aria-label="Create a channel" onClick={onCreateChannel} data-create-channel><Plus size={15} /></button>}>
                  {rows.map(c => {
                    const Icon = channelIcon(c);
                    return (
                      <Row key={c.id} active={view === 'room' && activeId === c.id} unread={c.unread_count} onClick={() => onOpenRoom(c)} title={c.description || c.name} testId={`#${c.name}`}>
                        <Icon size={15} style={{ flexShrink: 0, opacity: 0.85 }} />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</span>
                      </Row>
                    );
                  })}
                  {group.key === 'channels' && !rows.length && (
                    <p style={{ fontSize: 12.5, color: 'var(--text3)', padding: '4px 12px', margin: 0 }}>
                      {q ? 'No channels match.' : 'You are not in any channels yet.'}
                    </p>
                  )}
                  {group.key === 'channels' && !q && canCreate && (
                    <Row onClick={onCreateChannel} testId="add-channel">
                      <span style={{ width: 18, height: 18, borderRadius: 5, background: SOFT_2, color: DARK, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Plus size={12} /></span>
                      <span style={{ color: 'var(--text3)', fontWeight: 500 }}>Add a channel</span>
                    </Row>
                  )}
                </Section>
              );
            })}

            <Section title="Direct messages" open={open.dms} onToggle={() => setOpen(o => ({ ...o, dms: !o.dms }))}
              action={<button type="button" style={smallBtn} title="New message" aria-label="New direct message" onClick={onNewMessage}><Plus size={15} /></button>}>
              {shownDms.map(d => {
                const person = dmPerson(d, me);
                return (
                  <Row key={d.id} active={view === 'room' && activeId === d.id} unread={d.unread_count} onClick={() => onOpenRoom(d)} title={roomTitle(d, me)} testId={`dm:${roomTitle(d, me)}`}>
                    <Avatar user={person} size={20} status={dotFor(person.id, onlineIds, awayIds)} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{roomTitle(d, me)}</span>
                  </Row>
                );
              })}
              {!shownDms.length && (
                <p style={{ fontSize: 12.5, color: 'var(--text3)', padding: '4px 12px', margin: 0 }}>{q ? 'Nobody matches.' : 'No direct messages yet.'}</p>
              )}
              {!q && (
                <Row onClick={onNewMessage} testId="add-dm">
                  <span style={{ width: 18, height: 18, borderRadius: 5, background: SOFT_2, color: DARK, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Plus size={12} /></span>
                  <span style={{ color: 'var(--text3)', fontWeight: 500 }}>Message someone</span>
                </Row>
              )}
            </Section>
          </>
        )}
      </div>
    </nav>
  );
}
