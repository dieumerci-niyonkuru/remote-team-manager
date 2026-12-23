// One message in a conversation or a thread, Slack style: name and picture
// on the first of a run (pointing at either opens the person's card), a
// toolbar on hover, reactions, files and threads. While the pointer is over a
// message, single keys act on it: R react, T thread, F forward, S save,
// U mark unread, P pin, L copy link, E edit, Delete delete.
import { memo, useEffect, useRef, useState } from 'react';
import {
  Bookmark, BookmarkCheck, CheckCheck, ChevronDown, ChevronRight, CircleCheckBig, Copy, Download, Edit3, FileText,
  Forward, Link2, Mail, MessageSquareText, Mic, MoreVertical, Pin, PinOff, RotateCcw, SmilePlus, Trash2, Video,
} from 'lucide-react';
import { Avatar } from '../common/Avatar';
import EmojiPicker from './EmojiPicker';
import { ClipPlayer } from './ClipRecorder';
import { PersonHover } from './PersonCard';
import LinkPreviews from './LinkPreview';
import { viewFiles, viewKind } from './FileViewer';
import { BLUE, DARK, RED, RichText, SOFT, SOFT_2, bytesText, downloadHref, fileExt, fullTime, isAudio, isImage, isVideo, nameOf, timeText } from './chatUtils';

const DONE = '✅';

const toolBtn = {
  width: 32, height: 32, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 7,
  border: 'none', background: 'transparent', color: 'var(--text2)', cursor: 'pointer', fontSize: 15, padding: 0,
};

const isTyping = el => !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);

function MenuButton({ icon: Icon, label, keys, onClick, danger, testId }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} data-menu-action={testId}
      style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '8px 12px', background: 'none', border: 'none', cursor: 'pointer', fontSize: 13.5, color: danger ? RED : 'var(--text)', fontFamily: 'inherit', textAlign: 'left', borderRadius: 7 }}
      onMouseEnter={e => { e.currentTarget.style.background = danger ? 'rgba(198,40,40,0.08)' : SOFT_2; }}
      onMouseLeave={e => { e.currentTarget.style.background = 'none'; }}>
      <Icon size={15} style={{ flexShrink: 0 }} />
      <span style={{ flex: 1 }}>{label}</span>
      {keys && <kbd style={{ fontFamily: 'inherit', fontSize: 11.5, color: 'var(--text3)', fontWeight: 600 }}>{keys}</kbd>}
    </button>
  );
}

const Divider = () => <div role="separator" style={{ height: 1, background: 'var(--border)', margin: '4px 6px' }} />;

// Every file a message carries, as one list.
export function filesOf(msg) {
  if (!msg?.file_url) return [];
  return [
    { url: msg.file_url, name: msg.file_name, type: msg.file_type, size: msg.file_size },
    ...(msg.extra_files || []).filter(f => f && f.url),
  ];
}
const asMsg = f => ({ file_url: f.url, file_name: f.name, file_type: f.type, file_size: f.size });

function FileLine({ file }) {
  return (
    <a href={downloadHref(file)} download={file.name || true}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 5, marginTop: 4, fontSize: 11.5, color: 'var(--text3)', textDecoration: 'none', maxWidth: '100%' }}>
      <Download size={11} />
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{file.name || 'Download'}{file.size ? ` · ${bytesText(file.size)}` : ''}</span>
    </a>
  );
}

const KIND_LABEL = { pdf: 'PDF', table: 'Spreadsheet', text: 'Text' };

// A document: click to read it here (PDF, text, CSV), or download it.
function FileCard({ file, onOpen }) {
  const m = asMsg(file);
  const icon = isVideo(m) ? <Video size={17} /> : isAudio(m) ? <Mic size={17} /> : fileExt(file.name) === 'FILE' ? <FileText size={18} /> : fileExt(file.name);
  const kind = viewKind(file);
  const label = KIND_LABEL[kind] || `${fileExt(file.name) === 'FILE' ? 'File' : fileExt(file.name)} file`;
  return (
    <span data-file={file.name}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: 4, border: '1px solid var(--border)', borderRadius: 10, background: 'var(--bg2)', maxWidth: '100%' }}>
      <button type="button" onClick={e => { e.stopPropagation(); onOpen?.(); }} title={kind === 'other' ? `Details of ${file.name || 'this file'}` : `Open ${file.name || 'this file'}`} data-file-open
        style={{ display: 'inline-flex', alignItems: 'center', gap: 10, padding: '4px 8px 4px 4px', border: 'none', borderRadius: 8, background: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit', minWidth: 0 }}>
        <span style={{ width: 38, height: 38, borderRadius: 8, background: SOFT_2, color: DARK, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontSize: 10, fontWeight: 800 }}>{icon}</span>
        <span style={{ minWidth: 0 }}>
          <span style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 220 }}>{file.name || 'File'}</span>
          <span style={{ display: 'block', fontSize: 11.5, color: 'var(--text3)' }}>{label}{file.size ? ` · ${bytesText(file.size)}` : ''}</span>
        </span>
      </button>
      <a href={downloadHref(file)} download={file.name || true} onClick={e => e.stopPropagation()} title={`Download ${file.name || 'file'}`} aria-label={`Download ${file.name || 'file'}`} data-file-download
        style={{ width: 32, height: 32, borderRadius: 8, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text2)', flexShrink: 0 }}
        onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg3)'; }} onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}>
        <Download size={16} />
      </a>
    </span>
  );
}

// One file: pictures show (click for full size), clips and sounds play,
// documents open in the viewer or download.
function OneFile({ file, compact = false, onOpen }) {
  const m = asMsg(file);
  // A picture that can't load (moved, deleted, offline) shows as a file card
  // instead of an empty frame.
  const [broken, setBroken] = useState(false);
  const [loaded, setLoaded] = useState(false);
  if (isVideo(m)) {
    return (
      <div style={{ width: compact ? 300 : 'min(420px, 100%)', maxWidth: '100%' }} data-video={file.name}>
        <ClipPlayer src={file.url} label={file.name || 'Video'} style={{ width: '100%', maxHeight: compact ? 220 : 300, border: '1px solid var(--border)' }} />
        <FileLine file={file} />
      </div>
    );
  }
  if (isAudio(m)) {
    return (
      <div style={{ maxWidth: '100%', padding: '8px 10px', border: '1px solid var(--border)', borderRadius: 12, background: 'var(--bg2)', display: 'inline-block' }} data-audio={file.name}>
        <ClipPlayer src={file.url} audio label={file.name || 'Voice clip'} />
        <FileLine file={file} />
      </div>
    );
  }
  if (isImage(m) && !broken) {
    return (
      <button type="button" onClick={e => { e.stopPropagation(); onOpen?.(); }} title={`Open ${file.name || 'picture'}`} data-image={file.name}
        style={{ display: 'inline-block', maxWidth: '100%', padding: 0, border: 'none', background: 'none', cursor: 'zoom-in', borderRadius: 10 }}>
        {/* Until it loads, a grey tile holds the place; without it, an
            unloaded picture is 0px wide and shows as a thin line. */}
        <img src={file.url} alt={file.name || 'Image'} loading="lazy" onLoad={() => setLoaded(true)} onError={() => setBroken(true)}
          style={{
            ...(compact
              ? { display: 'block', height: 210, width: 'auto', maxWidth: 'min(300px, 100%)', borderRadius: 10, border: '1px solid var(--border)', objectFit: 'cover', background: 'var(--bg3)' }
              : { display: 'block', maxWidth: 'min(360px, 100%)', maxHeight: 280, borderRadius: 10, border: '1px solid var(--border)', objectFit: 'cover', background: 'var(--bg3)' }),
            ...(loaded ? null : { minWidth: compact ? 200 : 240, minHeight: compact ? undefined : 160 }),
          }} />
      </button>
    );
  }
  return <FileCard file={file} onOpen={onOpen} />;
}

function downloadAll(files) {
  files.forEach((f, i) => setTimeout(() => {
    const a = document.createElement('a');
    a.href = downloadHref(f);
    a.download = f.name || '';
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }, i * 350));
}

function Attachments({ msg }) {
  const files = filesOf(msg);
  const [open, setOpen] = useState(true);
  if (!files.length) return null;
  const openAt = f => () => viewFiles(files, files.indexOf(f), { sender: nameOf(msg.sender), when: fullTime(msg.created_at) });
  if (files.length === 1) return <div style={{ marginTop: 6 }}><OneFile file={files[0]} onOpen={openAt(files[0])} /></div>;
  const pictures = files.filter(f => isImage(asMsg(f)));
  const others = files.filter(f => !isImage(asMsg(f)));
  return (
    <div style={{ marginTop: 6 }} data-attachments={files.length}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12.5, color: 'var(--text3)', marginBottom: 6 }}>
        <button type="button" onClick={e => { e.stopPropagation(); setOpen(o => !o); }} aria-expanded={open}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: 'none', border: 'none', padding: 0, color: 'var(--text3)', cursor: 'pointer', fontFamily: 'inherit', fontSize: 12.5 }}>
          {files.length} files {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        </button>
        <span style={{ width: 1, height: 12, background: 'var(--border)' }} />
        <button type="button" onClick={e => { e.stopPropagation(); downloadAll(files); }} data-download-all
          style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: 'none', border: 'none', padding: 0, color: 'var(--text3)', cursor: 'pointer', fontFamily: 'inherit', fontSize: 12.5 }}>
          <Download size={12} /> Download all
        </button>
      </div>
      {open && (
        <>
          {pictures.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {pictures.map(f => <OneFile key={f.url} file={f} compact onOpen={openAt(f)} />)}
            </div>
          )}
          {others.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: pictures.length ? 8 : 0 }}>
              {others.map(f => <OneFile key={f.url} file={f} compact onOpen={openAt(f)} />)}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function EditBox({ initial, onSave, onCancel }) {
  const [text, setText] = useState(initial);
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, [text]);
  return (
    <div style={{ marginTop: 4 }}>
      <textarea ref={ref} value={text} onChange={e => setText(e.target.value)} rows={1} aria-label="Edit message"
        onKeyDown={e => {
          if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); onSave(text); }
          if (e.key === 'Escape') { e.preventDefault(); onCancel(); }
        }}
        style={{ width: '100%', boxSizing: 'border-box', resize: 'none', padding: '9px 11px', borderRadius: 9, border: `1.5px solid ${BLUE}`, background: 'var(--bg2)', color: 'var(--text)', fontSize: 14, lineHeight: 1.5, fontFamily: 'inherit', outline: 'none' }} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
        <button type="button" onClick={() => onSave(text)} data-save-edit
          style={{ padding: '6px 14px', borderRadius: 7, background: BLUE, color: '#fff', border: 'none', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>Save</button>
        <button type="button" onClick={onCancel}
          style={{ padding: '6px 12px', borderRadius: 7, background: 'var(--bg2)', color: 'var(--text2)', border: '1px solid var(--border)', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>Cancel</button>
        <span style={{ fontSize: 11.5, color: 'var(--text3)' }}>Enter to save, Esc to cancel</span>
      </div>
    </div>
  );
}

function Tool({ tip, onClick, children, testId, on = false, toolRef }) {
  return (
    <button ref={toolRef} type="button" className="rtm-tip" data-tip={tip} aria-label={tip} onClick={onClick} data-tool={testId}
      style={{ ...toolBtn, color: on ? BLUE : toolBtn.color }}
      onMouseEnter={e => { e.currentTarget.style.background = SOFT; }} onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}>
      {children}
    </button>
  );
}

function MessageItem({
  msg, grouped, me, inThread = false, highlighted = false, editing = false,
  canDelete, mentionNames, myFirstName,
  onReact, onOpenThread, onTogglePin, onToggleSave, onDelete, onStartEdit, onSaveEdit, onCancelEdit,
  onCopyLink, onCopyText, onRetry, onDiscard, onForward, onMarkUnread,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [picker, setPicker] = useState(null); // anchor rect while the emoji picker is open
  const [active, setActive] = useState(false); // tapped on a touch screen
  const [hovered, setHovered] = useState(false);
  const menuRef = useRef(null);
  const reactRef = useRef(null);
  const sender = msg.sender || {};
  const mine = sender.id === me?.id;
  const pending = msg._status === 'sending';
  const failed = msg._status === 'failed';
  const deleted = msg.is_deleted;

  useEffect(() => {
    if (!menuOpen) return undefined;
    const close = e => { if (!menuRef.current?.contains(e.target)) setMenuOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menuOpen]);

  const summary = msg.reaction_summary || [];
  const mineReacted = emoji => (msg.reactions || []).some(r => r.emoji === emoji && (r.user?.id ?? r.user) === me?.id);
  const done = mineReacted(DONE);
  const showTools = !deleted && !pending && !failed && !editing;

  const openPickerAt = el => {
    const r = el?.getBoundingClientRect();
    if (r) setPicker(p => (p ? null : { top: r.top, bottom: r.bottom, left: r.left, right: r.right }));
  };
  const openPicker = e => { e.stopPropagation(); openPickerAt(e.currentTarget); };

  // What each action does, shared by the toolbar, the menu and the keys.
  const act = {
    react: () => openPickerAt(reactRef.current),
    thread: () => !inThread && onOpenThread(msg),
    forward: () => onForward?.(msg),
    save: () => onToggleSave(msg),
    unread: () => !inThread && onMarkUnread?.(msg),
    pin: () => !inThread && onTogglePin(msg),
    link: () => onCopyLink(msg),
    copy: () => msg.content && onCopyText(msg),
    edit: () => mine && onStartEdit(msg),
    remove: () => canDelete && onDelete(msg),
  };
  const run = name => { setMenuOpen(false); act[name](); };

  // Keys while the pointer is over the message (or its menu is open).
  useEffect(() => {
    if (!showTools || (!hovered && !menuOpen)) return undefined;
    const onKey = e => {
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(document.activeElement)) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"], [data-emoji-picker]')) return;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const map = { r: 'react', t: 'thread', f: 'forward', s: 'save', u: 'unread', p: 'pin', l: 'link', e: 'edit', Delete: 'remove', Backspace: 'remove' };
      const name = map[key];
      if (!name) return;
      e.preventDefault();
      run(name);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [hovered, menuOpen, showTools, msg, inThread, mine, canDelete]); // eslint-disable-line react-hooks/exhaustive-deps

  const name = nameOf(sender);

  return (
    <div id={inThread ? `thread-msg-${msg.id}` : `msg-${msg.id}`} data-message={msg.id}
      className={`rtm-msg${active ? ' is-active' : ''}${menuOpen || picker ? ' is-open' : ''}`}
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onClick={() => { if (window.matchMedia?.('(hover: none)').matches) setActive(a => !a); }}
      style={{
        position: 'relative', display: 'flex', gap: 10, padding: grouped ? '2px 16px 2px 16px' : '8px 16px 2px 16px',
        background: highlighted ? 'rgba(25,118,210,0.12)' : msg.is_pinned && !inThread ? 'rgba(25,118,210,0.04)' : undefined,
        transition: 'background 0.6s', opacity: pending ? 0.65 : 1,
      }}>
      <div style={{ width: 36, flexShrink: 0 }}>
        {grouped ? (
          <span className="rtm-gutter-time" title={fullTime(msg.created_at)} style={{ display: 'block', fontSize: 10.5, color: 'var(--text3)', textAlign: 'right', paddingTop: 4, whiteSpace: 'nowrap' }}>
            {timeText(msg.created_at).replace(/\s?[AP]M$/i, '')}
          </span>
        ) : (
          <PersonHover user={sender} style={{ display: 'block', borderRadius: 8 }} testId={`avatar-${sender.id}`}>
            <Avatar user={sender} size={36} />
          </PersonHover>
        )}
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        {msg.is_pinned && !inThread && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11.5, color: BLUE, fontWeight: 600, marginBottom: 2 }}>
            <Pin size={11} /> Pinned
          </div>
        )}
        {!grouped && (
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
            <PersonHover user={sender} testId={`name-${sender.id}`}>
              <span className="rtm-name" style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{name}</span>
            </PersonHover>
            {sender.headline && !inThread && <span className="rtm-headline" style={{ fontSize: 11.5, color: 'var(--text3)', maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sender.headline}</span>}
            <span title={fullTime(msg.created_at)} style={{ fontSize: 11.5, color: 'var(--text3)' }}>{timeText(msg.created_at)}</span>
          </div>
        )}

        {deleted ? (
          <div style={{ fontSize: 13.5, color: 'var(--text3)', fontStyle: 'italic', padding: '1px 0' }}>This message was deleted.</div>
        ) : editing ? (
          <EditBox initial={msg.content} onSave={text => onSaveEdit(msg, text)} onCancel={onCancelEdit} />
        ) : (
          <>
            {msg.content && (
              <div className="rtm-msg-text" style={{ fontSize: 14, lineHeight: 1.55, color: 'var(--text)', wordBreak: 'break-word', overflowWrap: 'anywhere' }}>
                <RichText text={msg.content} mentionNames={mentionNames} myName={myFirstName} />
                {msg.is_edited && <span style={{ fontSize: 11, color: 'var(--text3)', marginLeft: 6 }}>(edited)</span>}
              </div>
            )}
            {msg.content && typeof msg.id === 'number' && <LinkPreviews messageId={msg.id} text={msg.content} />}
            <Attachments msg={msg} />
          </>
        )}

        {pending && <div style={{ fontSize: 11.5, color: 'var(--text3)', marginTop: 2 }}>Sending…</div>}
        {failed && (
          <div role="alert" style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12, color: RED, marginTop: 3 }}>
            Not sent.
            <button type="button" onClick={e => { e.stopPropagation(); onRetry(msg); }} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: 'none', border: 'none', color: BLUE, fontWeight: 600, cursor: 'pointer', fontSize: 12, padding: 0 }}><RotateCcw size={12} /> Try again</button>
            <button type="button" onClick={e => { e.stopPropagation(); onDiscard(msg); }} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', fontSize: 12, padding: 0 }}>Discard</button>
          </div>
        )}

        {!deleted && summary.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 5 }}>
            {summary.map(r => {
              const on = mineReacted(r.emoji);
              const names = (r.users || []).join(', ');
              return (
                <button type="button" key={r.emoji} data-reaction={r.emoji} aria-pressed={on}
                  title={`${names} reacted with ${r.emoji}`}
                  onClick={e => { e.stopPropagation(); onReact(msg, r.emoji); }}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '2px 9px', height: 26, borderRadius: 13, cursor: 'pointer', fontSize: 14, border: `1px solid ${on ? BLUE : 'var(--border)'}`, background: on ? SOFT_2 : 'var(--bg2)', color: 'var(--text)' }}>
                  <span>{r.emoji}</span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: on ? DARK : 'var(--text2)' }}>{r.count}</span>
                </button>
              );
            })}
            <button type="button" title="Add reaction" aria-label="Add reaction" onClick={openPicker}
              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 32, height: 26, borderRadius: 13, border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text3)', cursor: 'pointer' }}>
              <SmilePlus size={14} />
            </button>
          </div>
        )}

        {!inThread && msg.reply_count > 0 && (
          <button type="button" data-open-thread={msg.id} onClick={e => { e.stopPropagation(); onOpenThread(msg); }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 5, padding: '3px 8px 3px 4px', borderRadius: 7, border: '1px solid transparent', background: 'none', color: BLUE, fontSize: 12.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}
            onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg2)'; e.currentTarget.style.borderColor = 'var(--border)'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.borderColor = 'transparent'; }}>
            <MessageSquareText size={14} />
            {msg.reply_count} {msg.reply_count === 1 ? 'reply' : 'replies'}
            <span style={{ fontWeight: 500, color: 'var(--text3)' }}>View thread</span>
          </button>
        )}
      </div>

      {showTools && (
        <div className="rtm-tools" role="toolbar" aria-label="Message actions" onClick={e => e.stopPropagation()}
          style={{ position: 'absolute', top: -16, right: 16, display: 'flex', alignItems: 'center', gap: 2, padding: 3, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, boxShadow: '0 4px 14px rgba(13,71,161,0.12)', zIndex: 5 }}>
          <Tool tip="Add reaction (R)" onClick={openPicker} testId="react" toolRef={reactRef}><SmilePlus size={17} /></Tool>
          {!inThread && <Tool tip="Reply in thread (T)" onClick={() => onOpenThread(msg)} testId="thread"><MessageSquareText size={17} /></Tool>}
          {onForward && <Tool tip="Forward message (F)" onClick={() => onForward(msg)} testId="forward"><Forward size={17} /></Tool>}
          <Tool tip={done ? 'Marked as done' : 'Mark as done'} on={done} onClick={() => onReact(msg, DONE)} testId="done">{done ? <CheckCheck size={17} /> : <CircleCheckBig size={17} />}</Tool>
          <Tool tip={msg.is_saved ? 'Remove from saved (S)' : 'Save for later (S)'} on={msg.is_saved} onClick={() => onToggleSave(msg)} testId="save">
            {msg.is_saved ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
          </Tool>
          <div ref={menuRef} style={{ position: 'relative' }}>
            <button type="button" className="rtm-tip" data-tip="More actions" aria-label="More actions" aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(o => !o)} data-tool="more"
              style={{ ...toolBtn, background: menuOpen ? SOFT : 'transparent' }}
              onMouseEnter={e => { e.currentTarget.style.background = SOFT; }} onMouseLeave={e => { if (!menuOpen) e.currentTarget.style.background = 'transparent'; }}><MoreVertical size={17} /></button>
            {menuOpen && (
              <div role="menu" aria-label="Message actions" data-message-menu
                style={{ position: 'absolute', right: 0, top: 38, minWidth: 250, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, boxShadow: '0 12px 34px rgba(13,71,161,0.18)', padding: 5, zIndex: 40 }}>
                {!inThread && onMarkUnread && <MenuButton icon={Mail} label="Mark unread" keys="U" onClick={() => run('unread')} testId="unread" />}
                <MenuButton icon={msg.is_saved ? BookmarkCheck : Bookmark} label={msg.is_saved ? 'Remove from saved' : 'Save for later'} keys="S" onClick={() => run('save')} testId="save" />
                {onForward && <MenuButton icon={Forward} label="Forward message" keys="F" onClick={() => run('forward')} testId="forward" />}
                <Divider />
                <MenuButton icon={Link2} label="Copy link" keys="L" onClick={() => run('link')} testId="link" />
                {msg.content && <MenuButton icon={Copy} label="Copy message" onClick={() => run('copy')} testId="copy" />}
                {!inThread && (
                  <>
                    <Divider />
                    <MenuButton icon={msg.is_pinned ? PinOff : Pin} label={msg.is_pinned ? 'Unpin from conversation' : 'Pin to conversation'} keys="P" onClick={() => run('pin')} testId="pin" />
                  </>
                )}
                {(mine || canDelete) && <Divider />}
                {mine && <MenuButton icon={Edit3} label="Edit message" keys="E" onClick={() => run('edit')} testId="edit" />}
                {canDelete && <MenuButton icon={Trash2} label="Delete message" keys="Del" danger onClick={() => run('remove')} testId="delete" />}
              </div>
            )}
          </div>
        </div>
      )}

      {picker && (
        <EmojiPicker position={mine ? 'top-right' : 'top-left'} anchorRect={picker}
          onSelect={emoji => { setPicker(null); onReact(msg, emoji); }} onClose={() => setPicker(null)} />
      )}
    </div>
  );
}

export default memo(MessageItem);
