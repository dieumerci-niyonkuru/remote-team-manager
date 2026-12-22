// Pins, files and links: for one conversation (its Pins and Files & links
// tabs) or across every conversation you're in (Files & links in the
// sidebar). Each item can take you back to the message it came from.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Download, ExternalLink, FileText, FolderOpen, Image as ImageIcon, Link2, Loader2, Mic, Pin, PinOff, Play, Search, Video, X } from 'lucide-react';
import { Avatar } from '../common/Avatar';
import { chat } from '../../services/api';
import { ClipPlayer } from './ClipRecorder';
import { filesOf } from './MessageItem';
import { viewFiles } from './FileViewer';
import { BLUE, DARK, RED, RichText, SOFT, SOFT_2, bytesText, downloadHref, fileExt, isAudio, isImage, isVideo, linksIn, nameOf, shortWhen, siteOf } from './chatUtils';

const listOf = res => (Array.isArray(res?.data) ? res.data : res?.data?.results || []);
const asMsg = f => ({ file_url: f.url, file_name: f.name, file_type: f.type });
const kindOf = f => { const m = asMsg(f); return isImage(m) ? 'image' : isVideo(m) ? 'video' : isAudio(m) ? 'audio' : 'document'; };

const FILE_KINDS = [
  { key: '', label: 'All' },
  { key: 'image', label: 'Pictures' },
  { key: 'video', label: 'Videos' },
  { key: 'audio', label: 'Voice & audio' },
  { key: 'document', label: 'Documents' },
];

const chip = on => ({
  padding: '5px 12px', borderRadius: 16, border: `1px solid ${on ? BLUE : 'var(--border)'}`, background: on ? SOFT_2 : 'var(--bg2)',
  color: on ? DARK : 'var(--text2)', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
});
const smallBtn = {
  display: 'inline-flex', alignItems: 'center', gap: 5, height: 30, padding: '0 10px', borderRadius: 8, border: '1px solid var(--border)',
  background: 'var(--bg2)', color: 'var(--text2)', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', textDecoration: 'none', flexShrink: 0,
};

function Empty({ icon: Icon, title, text }) {
  return (
    <div style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--text3)' }} data-shared-empty>
      <span style={{ width: 52, height: 52, borderRadius: 14, background: SOFT_2, color: DARK, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}><Icon size={24} /></span>
      <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text)', marginBottom: 4 }}>{title}</div>
      <div style={{ fontSize: 13, lineHeight: 1.55, maxWidth: 380, margin: '0 auto' }}>{text}</div>
    </div>
  );
}

function Where({ msg, showRoom }) {
  return (
    <span style={{ fontSize: 12, color: 'var(--text3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>
      {nameOf(msg.sender)}{showRoom && msg.room_label ? ` in ${msg.room_label}` : ''} · {shortWhen(msg.created_at)}
    </span>
  );
}

// Opens the message's files in the viewer, at this one.
function openFile(msg, file) {
  const all = filesOf(msg);
  const list = all.some(f => f.url === file.url) ? all : [file];
  viewFiles(list, Math.max(0, list.findIndex(f => f.url === file.url)), { sender: nameOf(msg.sender), when: shortWhen(msg.created_at) });
}

function FileRow({ file, msg, showRoom, onJump }) {
  const [playing, setPlaying] = useState(false);
  const kind = kindOf(file);
  const playable = kind === 'video' || kind === 'audio';
  return (
    <div style={{ padding: '10px 12px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--bg2)' }} data-shared-file={file.name}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        {kind === 'image' ? (
          <button type="button" onClick={() => openFile(msg, file)} aria-label={`Open ${file.name || 'picture'}`} style={{ flexShrink: 0, padding: 0, border: 'none', background: 'none', cursor: 'zoom-in', borderRadius: 9 }}>
            <img src={file.url} alt="" loading="lazy" style={{ width: 52, height: 52, borderRadius: 9, objectFit: 'cover', border: '1px solid var(--border)', display: 'block', background: 'var(--bg3)' }} />
          </button>
        ) : (
          <button type="button" onClick={() => (playable ? setPlaying(p => !p) : openFile(msg, file))} aria-label={playable ? `Play ${file.name}` : `Open ${file.name}`}
            style={{ width: 52, height: 52, borderRadius: 9, border: 'none', background: SOFT_2, color: DARK, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, cursor: 'pointer', fontSize: 11, fontWeight: 800, fontFamily: 'inherit' }}>
            {kind === 'video' ? (playing ? <Video size={20} /> : <Play size={20} />) : kind === 'audio' ? <Mic size={20} /> : fileExt(file.name) === 'FILE' ? <FileText size={20} /> : fileExt(file.name)}
          </button>
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <button type="button" onClick={() => openFile(msg, file)} data-shared-open
            style={{ display: 'block', maxWidth: '100%', padding: 0, border: 'none', background: 'none', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left', fontSize: 13.5, fontWeight: 700, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{file.name || 'File'}</button>
          <Where msg={msg} showRoom={showRoom} />
          {file.size ? <span style={{ fontSize: 11.5, color: 'var(--text3)' }}>{bytesText(file.size)}</span> : null}
        </div>
        <a href={downloadHref(file)} download={file.name || true} style={smallBtn} aria-label={`Download ${file.name}`}><Download size={13} /><span className="rtm-hide-phone">Download</span></a>
        <button type="button" style={smallBtn} onClick={() => onJump(msg)} data-show-in-chat>Show in chat</button>
      </div>
      {playing && playable && (
        <div style={{ marginTop: 10 }}>
          <ClipPlayer src={file.url} audio={kind === 'audio'} label={file.name} style={kind === 'video' ? { width: '100%', maxHeight: 320 } : {}} />
        </div>
      )}
    </div>
  );
}

function LinkRow({ link, msg, showRoom, onJump }) {
  const site = siteOf(link.url);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--bg2)' }} data-shared-link={link.url}>
      <span style={{ width: 40, height: 40, borderRadius: 10, background: SOFT_2, color: DARK, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontSize: 16, fontWeight: 800, textTransform: 'uppercase' }}>{site.replace(/[^a-z0-9]/gi, '').charAt(0) || <Link2 size={18} />}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <a href={link.url} target="_blank" rel="noopener noreferrer" style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: BLUE, textDecoration: 'none', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{link.label || link.url}</a>
        <span style={{ fontSize: 12, color: 'var(--text2)', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{site}</span>
        <Where msg={msg} showRoom={showRoom} />
      </div>
      <a href={link.url} target="_blank" rel="noopener noreferrer" style={smallBtn} aria-label={`Open ${site}`}><ExternalLink size={13} /><span className="rtm-hide-phone">Open</span></a>
      <button type="button" style={smallBtn} onClick={() => onJump(msg)} data-show-in-chat>Show in chat</button>
    </div>
  );
}

function PinRow({ msg, showRoom, onJump, onUnpin, mentionNames, myName }) {
  const files = filesOf(msg);
  return (
    <div style={{ padding: '12px 14px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--bg2)' }} data-shared-pin={msg.id}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
        <Avatar user={msg.sender} size={28} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontSize: 13.5, fontWeight: 700, color: 'var(--text)' }}>{nameOf(msg.sender)}</span>
          <span style={{ fontSize: 12, color: 'var(--text3)' }}>{showRoom && msg.room_label ? `${msg.room_label} · ` : ''}{shortWhen(msg.created_at)}</span>
        </div>
        {onUnpin && <button type="button" style={smallBtn} onClick={() => onUnpin(msg)} data-unpin><PinOff size={13} /><span className="rtm-hide-phone">Unpin</span></button>}
        <button type="button" style={smallBtn} onClick={() => onJump(msg)} data-show-in-chat>Show in chat</button>
      </div>
      {msg.content && (
        <div style={{ fontSize: 13.5, lineHeight: 1.55, color: 'var(--text)', wordBreak: 'break-word', maxHeight: 132, overflow: 'hidden' }}>
          <RichText text={msg.content} mentionNames={mentionNames} myName={myName} />
        </div>
      )}
      {files.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
          {files.map(f => (
            <button key={f.url} type="button" onClick={() => openFile(msg, f)} style={{ ...smallBtn, height: 26, fontSize: 12 }}>
              {kindOf(f) === 'image' ? <ImageIcon size={12} /> : kindOf(f) === 'video' ? <Video size={12} /> : kindOf(f) === 'audio' ? <Mic size={12} /> : <FileText size={12} />}
              <span style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function SharedView({
  scope = 'room', tab, onTab, roomId, wid, title, mobile = false, onBack, onJump, onUnpin, canUnpin, refreshKey = 0,
  mentionNames, myName,
}) {
  const across = scope === 'all';
  const [part, setPart] = useState('files'); // files | links, inside "Files & links"
  const [kind, setKind] = useState('');
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [state, setState] = useState({ items: [], loading: true, error: '' });
  const showRoom = across;
  const what = tab === 'pins' ? 'pins' : part;

  useEffect(() => { const t = setTimeout(() => setDebounced(query.trim()), across ? 300 : 0); return () => clearTimeout(t); }, [query, across]);
  useEffect(() => { setQuery(''); setDebounced(''); setKind(''); }, [roomId, scope]);

  const load = useCallback(async () => {
    setState(s => ({ ...s, loading: true, error: '' }));
    try {
      let res;
      if (across) {
        const params = {};
        if (debounced) params.q = debounced;
        if (what === 'files' && kind) params.type = kind;
        res = await chat.shared(wid, what, params);
      } else if (what === 'pins') res = await chat.pinnedMessages(roomId);
      else if (what === 'links') res = await chat.links(roomId);
      else res = await chat.files(roomId);
      setState({ items: listOf(res), loading: false, error: '' });
    } catch (err) {
      setState({ items: [], loading: false, error: err?.response?.data?.detail || "Couldn't load this list. Try again." });
    }
  }, [across, wid, roomId, what, kind, debounced]);

  useEffect(() => { if (across ? wid : roomId) load(); }, [load, refreshKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Within one conversation the list is short, so searching happens here.
  const words = (across ? '' : debounced).toLowerCase();
  const fileRows = useMemo(() => state.items.flatMap(msg => filesOf(msg).map(file => ({ file, msg })))
    .filter(r => !kind || kindOf(r.file) === kind)
    .filter(r => !words || (r.file.name || '').toLowerCase().includes(words) || (r.msg.content || '').toLowerCase().includes(words) || nameOf(r.msg.sender).toLowerCase().includes(words)),
  [state.items, kind, words]);
  const linkRows = useMemo(() => state.items.flatMap(msg => linksIn(msg.content).map(link => ({ link, msg })))
    .filter(r => !words || r.link.url.toLowerCase().includes(words) || r.link.label.toLowerCase().includes(words) || (r.msg.content || '').toLowerCase().includes(words)),
  [state.items, words]);
  const pinRows = useMemo(() => state.items.filter(m => !words || (m.content || '').toLowerCase().includes(words) || nameOf(m.sender).toLowerCase().includes(words)), [state.items, words]);

  const count = what === 'pins' ? pinRows.length : what === 'links' ? linkRows.length : fileRows.length;
  const placeholder = what === 'pins' ? 'Search pinned messages' : what === 'links' ? 'Search links' : 'Search files';

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0 }} data-shared-view={`${scope}-${what}`}>
      {across && (
        <header style={{ display: 'flex', alignItems: 'center', gap: 10, padding: mobile ? '10px 12px' : '12px 20px', borderBottom: '1px solid var(--border)', background: 'var(--bg2)' }}>
          {mobile && <button type="button" onClick={onBack} aria-label="Back to conversations" style={{ ...smallBtn, width: 34, padding: 0, justifyContent: 'center' }}><ArrowLeft size={16} /></button>}
          <FolderOpen size={18} style={{ color: DARK }} />
          <div style={{ minWidth: 0 }}>
            <h1 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>{title || 'Files, links and pins'}</h1>
            <div style={{ fontSize: 12, color: 'var(--text3)' }}>From every conversation you're in</div>
          </div>
        </header>
      )}

      <div style={{ padding: mobile ? '12px 12px 6px' : '14px 20px 8px', display: 'flex', flexDirection: 'column', gap: 10, borderBottom: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {(across || tab !== 'pins') && (
            <div role="tablist" aria-label="Show" style={{ display: 'inline-flex', gap: 2, padding: 3, borderRadius: 10, background: 'var(--bg3)' }}>
              {[['files', 'Files', FileText], ['links', 'Links', Link2], ...(across ? [['pins', 'Pins', Pin]] : [])].map(([key, text, Icon]) => {
                const on = across ? (key === 'pins' ? tab === 'pins' : tab !== 'pins' && part === key) : part === key;
                return (
                  <button key={key} type="button" role="tab" aria-selected={on} data-shared-tab={key}
                    onClick={() => { if (key === 'pins') onTab?.('pins'); else { setPart(key); if (across && tab === 'pins') onTab?.('files'); } }}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 8, border: 'none', fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer', background: on ? 'var(--bg2)' : 'transparent', color: on ? DARK : 'var(--text2)', boxShadow: on ? '0 1px 3px rgba(13,71,161,0.14)' : 'none' }}>
                    <Icon size={14} /> {text}
                  </button>
                );
              })}
            </div>
          )}
          <div style={{ position: 'relative', flex: 1, minWidth: 180 }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
            <input value={query} onChange={e => setQuery(e.target.value)} placeholder={placeholder} aria-label={placeholder} data-shared-search
              style={{ width: '100%', boxSizing: 'border-box', height: 34, padding: '0 30px 0 32px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text)', fontSize: 13, fontFamily: 'inherit', outline: 'none' }} />
            {query && <button type="button" onClick={() => setQuery('')} aria-label="Clear search" style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', display: 'flex', padding: 2 }}><X size={14} /></button>}
          </div>
        </div>
        {what === 'files' && (
          <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }} role="group" aria-label="Kind of file">
            {FILE_KINDS.map(k => <button key={k.key || 'all'} type="button" style={chip(kind === k.key)} aria-pressed={kind === k.key} onClick={() => setKind(k.key)} data-file-kind={k.key || 'all'}>{k.label}</button>)}
          </div>
        )}
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: mobile ? '12px' : '14px 20px 24px' }}>
        {state.loading ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 40, color: 'var(--text3)', fontSize: 13 }}><Loader2 size={16} className="rtm-spin" /> Loading…</div>
        ) : state.error ? (
          <div role="alert" style={{ textAlign: 'center', padding: 32, color: RED, fontSize: 13.5 }}>
            {state.error} <button type="button" onClick={load} style={{ background: 'none', border: 'none', color: BLUE, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>Try again</button>
          </div>
        ) : !count ? (
          (query || kind) ? <Empty icon={Search} title="Nothing matches" text="Try other words, or another kind of file." />
            : what === 'pins' ? <Empty icon={Pin} title="Nothing is pinned yet" text="Pin an important message from its menu (or press P while pointing at it) and it shows here for everyone." />
              : what === 'links' ? <Empty icon={Link2} title="No links yet" text="Web addresses shared in messages are collected here, so nobody has to scroll back for them." />
                : <Empty icon={FolderOpen} title="No files yet" text="Pictures, documents, and video and voice clips shared in messages are listed here in one place." />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 900 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.05em' }} data-shared-count={count}>
              {count} {what === 'pins' ? (count === 1 ? 'pinned message' : 'pinned messages') : what === 'links' ? (count === 1 ? 'link' : 'links') : (count === 1 ? 'file' : 'files')}
            </div>
            {what === 'files' && fileRows.map(r => <FileRow key={`${r.msg.id}-${r.file.url}`} file={r.file} msg={r.msg} showRoom={showRoom} onJump={onJump} />)}
            {what === 'links' && linkRows.map(r => <LinkRow key={`${r.msg.id}-${r.link.url}`} link={r.link} msg={r.msg} showRoom={showRoom} onJump={onJump} />)}
            {what === 'pins' && pinRows.map(m => (
              <PinRow key={m.id} msg={m} showRoom={showRoom} onJump={onJump} mentionNames={mentionNames} myName={myName}
                onUnpin={!across && onUnpin && (!canUnpin || canUnpin(m)) ? async x => { await onUnpin(x); load(); } : null} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
