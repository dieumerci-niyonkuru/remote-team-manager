// The message box: a formatting bar (Aa shows or hides it), a text area that
// grows as you type and keeps a draft per conversation, @mentions, emoji,
// files (picked, pasted or dropped), recorded video, screen and voice clips,
// and "/" shortcuts. Enter sends, Shift+Enter starts a new line and carries a
// list on.
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import {
  AtSign, Bold, Code, FileText, Italic, Link2, List, ListOrdered, Loader2, Mic, Monitor, Paperclip, Plus, Quote,
  Send, Slash, Smile, SquareCode, Strikethrough, Type, Underline, Video, X,
} from 'lucide-react';
import { Avatar } from '../common/Avatar';
import EmojiPicker from './EmojiPicker';
import ClipRecorder, { canRecord, canRecordScreen } from './ClipRecorder';
import { BLUE, DARK, RED, SOFT, SOFT_2, bytesText, fileExt, markLines, mentionToken, nameOf, wrapSelection } from './chatUtils';

const MAX_FILE = 10 * 1024 * 1024;
const MAX_FILES = 10; // per message, the same limit as the server
const draftKey = key => `rtm-chat-draft-${key}`;
const readDraft = key => { try { return localStorage.getItem(draftKey(key)) || ''; } catch { return ''; } };
const writeDraft = (key, text) => { try { if (text) localStorage.setItem(draftKey(key), text); else localStorage.removeItem(draftKey(key)); } catch { /* private window */ } };
const BAR_KEY = 'rtm-chat-format-bar';
const readBar = fallback => { try { const v = localStorage.getItem(BAR_KEY); return v === null ? fallback : v === '1'; } catch { return fallback; } };

const iconBtn = (on = false) => ({
  width: 30, height: 30, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 7,
  border: 'none', background: on ? SOFT_2 : 'transparent', color: on ? DARK : 'var(--text3)', cursor: 'pointer', flexShrink: 0, padding: 0,
});
const divider = { width: 1, height: 18, background: 'var(--border)', margin: '0 4px', flexShrink: 0 };
const popover = {
  position: 'absolute', bottom: '100%', marginBottom: 6, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10,
  boxShadow: '0 10px 30px rgba(13,71,161,0.16)', padding: 4, zIndex: 30,
};
const fieldStyle = { width: '100%', boxSizing: 'border-box', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text)', fontSize: 13.5, fontFamily: 'inherit', outline: 'none' };

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '');
const mod = isMac ? 'Cmd' : 'Ctrl';

function MenuItem({ icon: Icon, label, hint, active, onPick, testId }) {
  return (
    <button type="button" role="menuitem" onMouseDown={e => { e.preventDefault(); onPick(); }} data-menu-item={testId}
      style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '8px 10px', border: 'none', borderRadius: 7, cursor: 'pointer', background: active ? SOFT_2 : 'transparent', color: 'var(--text)', fontFamily: 'inherit', textAlign: 'left' }}
      onMouseEnter={e => { if (!active) e.currentTarget.style.background = SOFT; }}
      onMouseLeave={e => { if (!active) e.currentTarget.style.background = 'transparent'; }}>
      <span style={{ width: 26, height: 26, borderRadius: 7, background: SOFT_2, color: DARK, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon size={14} /></span>
      <span style={{ minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 13, fontWeight: 600 }}>{label}</span>
        {hint && <span style={{ display: 'block', fontSize: 11.5, color: 'var(--text3)' }}>{hint}</span>}
      </span>
    </button>
  );
}

const Composer = forwardRef(function Composer({
  roomKey, placeholder, disabled = false, people = [], me, compact = false, specials = [], shortcuts = [],
  onSend, onUpload, onTyping, onEditLast, autoFocus = false, testId = 'composer',
}, ref) {
  const [text, setText] = useState(() => readDraft(roomKey));
  const [files, setFiles] = useState([]); // {key, name, size, type, status, id, preview, error}
  const [limitNote, setLimitNote] = useState('');
  const countRef = useRef(0); // files in the tray, counted at once (state updates later)
  countRef.current = files.length;
  useEffect(() => { if (!files.length) setLimitNote(''); }, [files.length]);
  const [mention, setMention] = useState(null); // {query, start, index}
  const [emojiAt, setEmojiAt] = useState(null);
  const [focused, setFocused] = useState(false);
  const [showBar, setShowBar] = useState(() => readBar(!compact));
  const [menu, setMenu] = useState(null); // 'plus' | 'slash'
  const [slash, setSlash] = useState(null); // {query, index} while typing "/..."
  const [link, setLink] = useState(null); // {text, url, start, end, error}
  const [clip, setClip] = useState(null); // camera | screen | audio
  const [queued, setQueued] = useState(false); // Send pressed while a file was still uploading
  const areaRef = useRef(null);
  const fileRef = useRef(null);
  const boxRef = useRef(null);
  const lastTyping = useRef(0);
  const recordable = canRecord();

  // A new conversation: bring back its draft.
  useEffect(() => {
    setText(readDraft(roomKey));
    setFiles([]);
    setQueued(false);
    setMention(null);
    setSlash(null);
    setMenu(null);
    setLink(null);
    if (autoFocus) setTimeout(() => areaRef.current?.focus(), 30);
  }, [roomKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { writeDraft(roomKey, text); }, [roomKey, text]);

  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, compact ? 160 : 220)}px`;
  }, [text, compact]);

  // Clicking anywhere else closes an open menu.
  useEffect(() => {
    if (!menu && !link) return undefined;
    const onDown = e => { if (!boxRef.current?.contains(e.target)) { setMenu(null); setLink(null); } };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [menu, link]);

  const toggleBar = () => setShowBar(on => {
    try { localStorage.setItem(BAR_KEY, on ? '0' : '1'); } catch { /* private window */ }
    return !on;
  });

  const addFiles = useCallback(list => {
    const all = Array.from(list || []);
    const picked = all.slice(0, Math.max(0, MAX_FILES - countRef.current));
    countRef.current += picked.length;
    if (picked.length < all.length) {
      const left = all.length - picked.length;
      setLimitNote(`A message can carry up to ${MAX_FILES} files, so ${left === 1 ? '1 file wasn\u2019t' : `${left} files weren\u2019t`} added. Send these, then add the rest.`);
    }
    picked.forEach(file => {
      const key = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const preview = /^image\//.test(file.type) ? URL.createObjectURL(file) : null;
      if (file.size > MAX_FILE) {
        setFiles(fs => [...fs, { key, name: file.name, size: file.size, type: file.type, status: 'failed', preview, error: 'Bigger than 10 MB' }]);
        return;
      }
      setFiles(fs => [...fs, { key, name: file.name, size: file.size, type: file.type, status: 'uploading', preview }]);
      onUpload(file)
        .then(att => setFiles(fs => fs.map(f => (f.key === key ? { ...f, status: 'done', id: att.id } : f))))
        .catch(err => setFiles(fs => fs.map(f => (f.key === key ? { ...f, status: 'failed', error: err?.message || "Couldn't upload" } : f))));
    });
  }, [onUpload]);

  useImperativeHandle(ref, () => ({
    addFiles,
    focus: () => areaRef.current?.focus(),
    insert: snippet => setText(t => (t ? `${t} ${snippet}` : snippet)),
    record: kind => setClip(kind),
  }), [addFiles]);

  const removeFile = key => {
    setLimitNote('');
    setFiles(fs => {
      const gone = fs.find(f => f.key === key);
      if (gone?.preview) URL.revokeObjectURL(gone.preview);
      return fs.filter(f => f.key !== key);
    });
  };

  const uploading = files.some(f => f.status === 'uploading');
  const ready = files.filter(f => f.status === 'done');
  const canSend = !disabled && !uploading && (text.trim() || ready.length);

  const send = () => {
    // Pressing Send while a file is still uploading sends it as soon as the
    // upload is done, instead of doing nothing.
    if (!disabled && uploading && (text.trim() || files.length)) { setQueued(true); return; }
    if (!canSend) return;
    setQueued(false);
    onSend({ text: text.trim(), attachments: ready.map(f => ({ id: f.id, name: f.name, size: f.size })) });
    files.forEach(f => f.preview && URL.revokeObjectURL(f.preview));
    setText('');
    setFiles([]);
    setMention(null);
    setSlash(null);
    writeDraft(roomKey, '');
    areaRef.current?.focus();
  };

  useEffect(() => {
    if (!queued || uploading) return;
    setQueued(false);
    if (files.some(f => f.status === 'failed')) return; // the red chip says why; they choose what to do
    send();
  }, [queued, uploading]); // eslint-disable-line react-hooks/exhaustive-deps

  const setAndPlace = (next, caret) => {
    setText(next);
    const el = areaRef.current;
    setTimeout(() => { el?.focus(); el?.setSelectionRange(caret, caret); }, 0);
  };

  // ── formatting ──
  const format = (before, after) => {
    const { next, caret } = wrapSelection(areaRef.current, text, before, after);
    setAndPlace(next, caret);
  };
  const lines = kind => {
    const { next, caret } = markLines(areaRef.current, text, kind);
    setAndPlace(next, caret);
  };
  const codeBlock = () => {
    const el = areaRef.current;
    const start = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? text.length;
    const lead = start > 0 && text[start - 1] !== '\n' ? '\n' : '';
    const picked = text.slice(start, end);
    const next = `${text.slice(0, start)}${lead}\`\`\`\n${picked}\n\`\`\`${text.slice(end)}`;
    setAndPlace(next, start + lead.length + 4 + picked.length);
  };
  const openLink = () => {
    const el = areaRef.current;
    const start = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? text.length;
    const picked = text.slice(start, end);
    const looksLikeUrl = /^https?:\/\//i.test(picked.trim());
    setMenu(null);
    setLink({ text: looksLikeUrl ? '' : picked, url: looksLikeUrl ? picked.trim() : '', start, end, error: '' });
  };
  const saveLink = () => {
    let url = link.url.trim();
    if (url && !/^[a-z][a-z0-9+.-]*:/i.test(url)) url = `https://${url}`;
    if (!/^https?:\/\/[^\s()]+\.[^\s()]+$/i.test(url) && !/^https?:\/\/localhost/i.test(url)) {
      setLink(l => ({ ...l, error: 'Enter a web address, like https://example.com' }));
      return;
    }
    const label = link.text.replace(/[[\]\n]/g, ' ').trim().slice(0, 200);
    const snippet = label ? `[${label}](${url})` : url;
    const next = text.slice(0, link.start) + snippet + text.slice(link.end);
    setLink(null);
    setAndPlace(next, link.start + snippet.length);
  };

  const FORMATS = [
    { id: 'bold', icon: Bold, label: 'Bold', keys: `${mod}+B`, run: () => format('**') },
    { id: 'italic', icon: Italic, label: 'Italic', keys: `${mod}+I`, run: () => format('_') },
    { id: 'underline', icon: Underline, label: 'Underline', keys: `${mod}+U`, run: () => format('__') },
    { id: 'strike', icon: Strikethrough, label: 'Strikethrough', keys: `${mod}+Shift+X`, run: () => format('~~') },
    'sep',
    { id: 'link', icon: Link2, label: 'Link', keys: `${mod}+Shift+U`, run: openLink },
    { id: 'number', icon: ListOrdered, label: 'Numbered list', keys: `${mod}+Shift+7`, run: () => lines('number') },
    { id: 'bullet', icon: List, label: 'Bulleted list', keys: `${mod}+Shift+8`, run: () => lines('bullet') },
    'sep',
    { id: 'quote', icon: Quote, label: 'Quote', keys: `${mod}+Shift+9`, run: () => lines('quote') },
    { id: 'code', icon: Code, label: 'Code', run: () => format('`') },
    { id: 'codeblock', icon: SquareCode, label: 'Code block', run: codeBlock },
  ];

  // ── shortcuts: the + menu and the / menu ──
  const ACTIONS = [
    { id: 'upload', icon: Paperclip, label: 'Upload from your computer', hint: 'Up to 10 files, 10 MB each', run: () => fileRef.current?.click() },
    ...(recordable ? [
      { id: 'video', icon: Video, label: 'Record a video clip', hint: 'Up to 2 minutes from your camera', run: () => setClip('camera') },
      ...(canRecordScreen() ? [{ id: 'screen', icon: Monitor, label: 'Record your screen', hint: 'Show a screen, window or tab', run: () => setClip('screen') }] : []),
      { id: 'voice', icon: Mic, label: 'Record a voice clip', hint: 'Up to 5 minutes', run: () => setClip('audio') },
    ] : []),
  ];
  const SLASH = [
    ...shortcuts,
    ...ACTIONS,
    { id: 'codeblock', icon: SquareCode, label: 'Insert a code block', hint: 'For code or logs', run: codeBlock },
  ];
  const slashItems = useMemo(() => {
    const q = (slash?.query || '').toLowerCase();
    return SLASH.filter(s => !q || s.label.toLowerCase().includes(q) || s.id.includes(q));
  }, [slash, shortcuts, recordable]); // eslint-disable-line react-hooks/exhaustive-deps

  const runShortcut = item => {
    setMenu(null);
    if (slash) { setText(''); setSlash(null); }
    item.run();
  };

  // ── @mentions ──
  const suggestions = useMemo(() => {
    if (!mention) return [];
    const q = mention.query.toLowerCase();
    // @everyone and the like come first, for the people allowed to use them.
    const special = specials.filter(s => s.startsWith(q)).map(s => ({ id: `special-${s}`, special: s }));
    const found = people
      .filter(p => p.id !== me?.id)
      .filter(p => !q || nameOf(p).toLowerCase().split(/\s+/).some(part => part.startsWith(q)) || nameOf(p).toLowerCase().startsWith(q));
    return [...special, ...found].slice(0, 7);
  }, [mention, people, me, specials]);

  const findMention = (value, caret) => {
    const before = value.slice(0, caret);
    const m = /(^|\s)@([\w.-]{0,30})$/.exec(before);
    return m ? { query: m[2], start: caret - m[2].length - 1, index: 0 } : null;
  };

  const pickMention = person => {
    const el = areaRef.current;
    const caret = el?.selectionStart ?? text.length;
    const token = `@${person.special || mentionToken(person)} `;
    const next = text.slice(0, mention.start) + token + text.slice(caret);
    setMention(null);
    setAndPlace(next, mention.start + token.length);
  };

  const onChange = e => {
    const value = e.target.value;
    setText(value);
    setMention(findMention(value, e.target.selectionStart));
    // "/" at the very start opens the shortcuts, Slack style.
    const s = /^\/([\w ]{0,30})$/.exec(value);
    setSlash(s ? { query: s[1].trim(), index: 0 } : null);
    const now = Date.now();
    if (value && now - lastTyping.current > 2500) { lastTyping.current = now; onTyping?.(); }
  };

  // Shift+Enter inside a list starts the next item; on an empty item it ends the list.
  const continueList = () => {
    const el = areaRef.current;
    const caret = el?.selectionStart ?? text.length;
    if (caret !== (el?.selectionEnd ?? caret)) return false;
    const lineStart = text.lastIndexOf('\n', caret - 1) + 1;
    const line = text.slice(lineStart, caret);
    const m = /^(\s*)(?:([-*])|(\d{1,3})([.)])|(>))\s?(.*)$/.exec(line);
    if (!m) return false;
    const [, indent, bullet, num, numMark, quote, rest] = m;
    if (!rest.trim()) {
      setAndPlace(text.slice(0, lineStart) + text.slice(caret), lineStart);
      return true;
    }
    const marker = bullet ? `${indent}${bullet} ` : num ? `${indent}${Number(num) + 1}${numMark} ` : quote ? '> ' : '';
    const insert = `\n${marker}`;
    setAndPlace(text.slice(0, caret) + insert + text.slice(caret), caret + insert.length);
    return true;
  };

  const onKeyDown = e => {
    if (slash && slashItems.length) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setSlash(s => ({ ...s, index: (s.index + 1) % slashItems.length })); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); setSlash(s => ({ ...s, index: (s.index - 1 + slashItems.length) % slashItems.length })); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); runShortcut(slashItems[slash.index] || slashItems[0]); return; }
      if (e.key === 'Escape') { e.preventDefault(); setSlash(null); return; }
    }
    if (mention && suggestions.length) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setMention(m => ({ ...m, index: (m.index + 1) % suggestions.length })); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); setMention(m => ({ ...m, index: (m.index - 1 + suggestions.length) % suggestions.length })); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); pickMention(suggestions[mention.index] || suggestions[0]); return; }
      if (e.key === 'Escape') { e.preventDefault(); setMention(null); return; }
    }
    const primary = e.ctrlKey || e.metaKey;
    if (primary && !e.altKey) {
      const k = e.key.toLowerCase();
      if (!e.shiftKey && k === 'b') { e.preventDefault(); format('**'); return; }
      if (!e.shiftKey && k === 'i') { e.preventDefault(); format('_'); return; }
      if (!e.shiftKey && k === 'u') { e.preventDefault(); format('__'); return; }
      if (e.shiftKey && k === 'x') { e.preventDefault(); format('~~'); return; }
      if (e.shiftKey && k === 'u') { e.preventDefault(); openLink(); return; }
      if (e.shiftKey && e.code === 'Digit7') { e.preventDefault(); lines('number'); return; }
      if (e.shiftKey && e.code === 'Digit8') { e.preventDefault(); lines('bullet'); return; }
      if (e.shiftKey && e.code === 'Digit9') { e.preventDefault(); lines('quote'); return; }
    }
    if (e.key === 'Enter' && e.shiftKey && !e.nativeEvent.isComposing) {
      if (continueList()) e.preventDefault();
      return;
    }
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); send(); return; }
    if (e.key === 'ArrowUp' && !text && !files.length && onEditLast) { e.preventDefault(); onEditLast(); }
  };

  const onPaste = e => {
    const pasted = Array.from(e.clipboardData?.files || []);
    if (pasted.length) { e.preventDefault(); addFiles(pasted); }
  };

  const pendingIcon = f => {
    if (/^video\//.test(f.type || '')) return <Video size={15} />;
    if (/^audio\//.test(f.type || '') || /\.weba$/i.test(f.name)) return <Mic size={15} />;
    return fileExt(f.name) === 'FILE' ? <FileText size={15} /> : fileExt(f.name);
  };

  const slashOpen = (slash && slashItems.length > 0) || menu === 'slash';
  const listForSlash = slash ? slashItems : SLASH;
  const activeSlash = slash ? slash.index : -1;

  return (
    <div ref={boxRef} style={{ position: 'relative' }} data-composer={testId}>
      {mention && suggestions.length > 0 && (
        <div role="listbox" aria-label="People to mention" style={{ ...popover, left: 0, width: 280, maxWidth: '100%' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', padding: '4px 8px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>People</div>
          {suggestions.map((p, i) => (
            <button key={p.id} type="button" role="option" aria-selected={i === mention.index} onMouseDown={e => { e.preventDefault(); pickMention(p); }}
              style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '6px 8px', border: 'none', borderRadius: 7, cursor: 'pointer', background: i === mention.index ? SOFT_2 : 'transparent', color: 'var(--text)', fontFamily: 'inherit', textAlign: 'left' }}>
              {p.special ? (
                <>
                  <span style={{ width: 22, height: 22, borderRadius: 6, background: SOFT_2, color: DARK, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><AtSign size={12} /></span>
                  <span style={{ fontSize: 13, fontWeight: 700 }}>@{p.special}</span>
                  <span style={{ fontSize: 12, color: 'var(--text3)', marginLeft: 'auto' }}>Tell everyone here</span>
                </>
              ) : (
                <>
                  <Avatar user={p} size={22} />
                  <span style={{ fontSize: 13, fontWeight: 600 }}>{nameOf(p)}</span>
                  <span style={{ fontSize: 12, color: 'var(--text3)', marginLeft: 'auto' }}>@{mentionToken(p)}</span>
                </>
              )}
            </button>
          ))}
        </div>
      )}

      {menu === 'plus' && (
        <div role="menu" aria-label="Add to your message" style={{ ...popover, left: 0, width: 280, maxWidth: '100%' }} data-menu="plus">
          {ACTIONS.map(a => <MenuItem key={a.id} icon={a.icon} label={a.label} hint={a.hint} testId={a.id} onPick={() => runShortcut(a)} />)}
        </div>
      )}

      {slashOpen && (
        <div role="menu" aria-label="Shortcuts" style={{ ...popover, left: 0, width: 300, maxWidth: '100%', maxHeight: 320, overflowY: 'auto' }} data-menu="slash">
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', padding: '4px 8px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Shortcuts</div>
          {listForSlash.map((a, i) => <MenuItem key={a.id} icon={a.icon} label={a.label} hint={a.hint} active={i === activeSlash} testId={a.id} onPick={() => runShortcut(a)} />)}
        </div>
      )}

      {link && (
        <form role="dialog" aria-label="Add a link" data-link-form onSubmit={e => { e.preventDefault(); saveLink(); }}
          style={{ ...popover, left: 0, width: 320, maxWidth: '100%', padding: 12 }}>
          <div style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--text)', marginBottom: 10 }}>Add a link</div>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--text2)', marginBottom: 4 }} htmlFor={`${testId}-link-text`}>Text</label>
          <input id={`${testId}-link-text`} value={link.text} onChange={e => setLink(l => ({ ...l, text: e.target.value }))} placeholder="What people will see (optional)" style={{ ...fieldStyle, marginBottom: 10 }} maxLength={200} />
          <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--text2)', marginBottom: 4 }} htmlFor={`${testId}-link-url`}>Link</label>
          <input id={`${testId}-link-url`} value={link.url} autoFocus onChange={e => setLink(l => ({ ...l, url: e.target.value, error: '' }))} placeholder="https://example.com" style={fieldStyle} inputMode="url"
            onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); setLink(null); areaRef.current?.focus(); } }} />
          {link.error && <div style={{ color: RED, fontSize: 12, marginTop: 6 }} role="alert">{link.error}</div>}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
            <button type="button" onClick={() => { setLink(null); areaRef.current?.focus(); }} style={{ padding: '7px 12px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text2)', fontSize: 12.5, fontWeight: 600, fontFamily: 'inherit', cursor: 'pointer' }}>Cancel</button>
            <button type="submit" disabled={!link.url.trim()} style={{ padding: '7px 14px', borderRadius: 8, border: 'none', background: link.url.trim() ? BLUE : 'var(--bg3)', color: link.url.trim() ? '#fff' : 'var(--text3)', fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit', cursor: link.url.trim() ? 'pointer' : 'default' }}>Save</button>
          </div>
        </form>
      )}

      <div style={{ border: `1px solid ${focused ? BLUE : 'var(--border)'}`, boxShadow: focused ? '0 0 0 3px rgba(25,118,210,0.12)' : 'none', borderRadius: 12, background: 'var(--bg2)', transition: 'border-color 0.15s, box-shadow 0.15s' }}>
        {showBar && (
          <div role="toolbar" aria-label="Formatting" data-format-bar={testId} className="rtm-format-bar"
            style={{ display: 'flex', alignItems: 'center', gap: 1, padding: '4px 6px', background: 'var(--bg3)', borderRadius: '11px 11px 0 0', borderBottom: '1px solid var(--border)', overflowX: 'auto' }}>
            {FORMATS.map((f, i) => (f === 'sep' ? <span key={`sep-${i}`} style={divider} /> : (
              <button key={f.id} type="button" style={iconBtn()} title={f.keys ? `${f.label} (${f.keys})` : f.label} aria-label={f.label} data-format={f.id}
                onMouseDown={e => e.preventDefault()} onClick={f.run} disabled={disabled}><f.icon size={15} /></button>
            )))}
          </div>
        )}

        {files.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, padding: '10px 10px 0' }} data-file-tray>
            {files.map(f => (
              <div key={f.key} data-pending-file={f.name}
                style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 8, padding: f.preview ? 0 : '6px 28px 6px 6px', border: `1px solid ${f.status === 'failed' ? RED : 'var(--border)'}`, borderRadius: 9, background: 'var(--bg)', maxWidth: 240 }}>
                {f.preview ? (
                  <img src={f.preview} alt={f.name} style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 8, display: 'block', opacity: f.status === 'uploading' ? 0.5 : 1 }} />
                ) : (
                  <>
                    <span style={{ width: 32, height: 32, borderRadius: 7, background: SOFT_2, color: DARK, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9.5, fontWeight: 800, flexShrink: 0 }}>
                      {pendingIcon(f)}
                    </span>
                    <span style={{ minWidth: 0 }}>
                      <span style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 150 }}>{f.name}</span>
                      <span style={{ fontSize: 11, color: f.status === 'failed' ? RED : 'var(--text3)' }}>
                        {f.status === 'uploading' ? 'Uploading…' : f.status === 'failed' ? f.error : bytesText(f.size)}
                      </span>
                    </span>
                  </>
                )}
                {f.status === 'uploading' && f.preview && <Loader2 size={18} className="rtm-spin" style={{ position: 'absolute', left: 23, top: 23, color: BLUE }} />}
                <button type="button" onClick={() => removeFile(f.key)} aria-label={`Remove ${f.name}`}
                  style={{ position: 'absolute', top: -7, right: -7, width: 20, height: 20, borderRadius: '50%', border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text2)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}>
                  <X size={11} />
                </button>
              </div>
            ))}
            <div style={{ flexBasis: '100%', fontSize: 11.5, color: 'var(--text3)' }} data-file-limit>
              {files.length} of {MAX_FILES} files · up to 10 MB each
            </div>
            {limitNote && <div role="status" style={{ flexBasis: '100%', fontSize: 12, color: DARK, fontWeight: 600 }} data-file-limit-note>{limitNote}</div>}
          </div>
        )}

        <textarea ref={areaRef} value={text} onChange={onChange} onKeyDown={onKeyDown} onPaste={onPaste} rows={1}
          onFocus={() => setFocused(true)} onBlur={() => { setFocused(false); setTimeout(() => { setMention(null); setSlash(null); }, 150); }}
          onClick={e => setMention(findMention(text, e.target.selectionStart))}
          placeholder={placeholder} disabled={disabled} aria-label={placeholder} data-composer-input={testId}
          style={{ display: 'block', width: '100%', boxSizing: 'border-box', resize: 'none', border: 'none', outline: 'none', background: 'transparent', color: 'var(--text)', fontSize: 14, lineHeight: 1.5, fontFamily: 'inherit', padding: compact ? '10px 12px 4px' : '12px 14px 4px', minHeight: compact ? 40 : 44 }} />

        <div style={{ display: 'flex', alignItems: 'center', gap: 2, padding: '4px 6px 6px' }}>
          <input ref={fileRef} type="file" multiple hidden onChange={e => { addFiles(e.target.files); e.target.value = ''; }} />
          <button type="button" style={{ ...iconBtn(menu === 'plus'), borderRadius: '50%', background: menu === 'plus' ? SOFT_2 : 'var(--bg3)' }} title="Attach a file or record a clip" aria-label="Attach a file or record a clip" aria-haspopup="menu" aria-expanded={menu === 'plus'}
            onClick={() => { setLink(null); setMenu(m => (m === 'plus' ? null : 'plus')); }} disabled={disabled} data-attach={testId}><Plus size={17} /></button>
          <button type="button" style={iconBtn(showBar)} title={showBar ? 'Hide formatting' : 'Show formatting'} aria-label={showBar ? 'Hide formatting' : 'Show formatting'} aria-pressed={showBar}
            onClick={toggleBar} disabled={disabled} data-toggle-format={testId}><Type size={16} /></button>
          <div style={{ position: 'relative' }}>
            <button type="button" style={iconBtn(!!emojiAt)} title="Emoji" aria-label="Emoji" disabled={disabled}
              onClick={e => { const r = e.currentTarget.getBoundingClientRect(); setEmojiAt(a => (a ? null : { top: r.top, bottom: r.bottom, left: r.left, right: r.right })); }}><Smile size={16} /></button>
            {emojiAt && (
              <EmojiPicker position="top-left" anchorRect={emojiAt}
                onSelect={emoji => { setText(t => t + emoji); setEmojiAt(null); areaRef.current?.focus(); }} onClose={() => setEmojiAt(null)} />
            )}
          </div>
          <button type="button" style={iconBtn()} title="Mention someone" aria-label="Mention someone" disabled={disabled}
            onClick={() => { const next = `${text}${text && !/\s$/.test(text) ? ' ' : ''}@`; setText(next); setMention({ query: '', start: next.length - 1, index: 0 }); areaRef.current?.focus(); }}><AtSign size={16} /></button>
          {recordable && (
            <>
              <span style={divider} />
              <button type="button" style={iconBtn(clip === 'camera' || clip === 'screen')} title="Record a video clip" aria-label="Record a video clip" onClick={() => setClip('camera')} disabled={disabled} data-record-video={testId}><Video size={16} /></button>
              <button type="button" style={iconBtn(clip === 'audio')} title="Record a voice clip" aria-label="Record a voice clip" onClick={() => setClip('audio')} disabled={disabled} data-record-voice={testId}><Mic size={16} /></button>
            </>
          )}
          {!compact && (
            <>
              <span style={divider} />
              <button type="button" style={iconBtn(menu === 'slash')} title="Shortcuts (type / at the start)" aria-label="Shortcuts" aria-haspopup="menu" aria-expanded={menu === 'slash'}
                onClick={() => { setLink(null); setSlash(null); setMenu(m => (m === 'slash' ? null : 'slash')); }} disabled={disabled} data-shortcuts={testId}><Slash size={15} /></button>
            </>
          )}
          <span style={{ flex: 1 }} />
          {!compact && text.length > 0 && (
            <span className="rtm-hint" style={{ fontSize: 11, color: 'var(--text3)', marginRight: 8, whiteSpace: 'nowrap' }}>Shift + Enter for a new line</span>
          )}
          <button type="button" onClick={send} disabled={!canSend && !(uploading && !disabled && (text.trim() || files.length))} data-send={testId}
            aria-label={queued ? 'Sends when the upload finishes' : 'Send'} title={uploading ? (queued ? 'Sends when the upload finishes' : 'Send when the upload finishes') : undefined}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 32, padding: compact ? '0 10px' : '0 14px', borderRadius: 8, border: 'none', fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: canSend || uploading ? 'pointer' : 'default', background: canSend || queued ? BLUE : 'var(--bg3)', color: canSend || queued ? '#fff' : 'var(--text3)', transition: 'background 0.15s', flexShrink: 0 }}>
            {uploading ? <Loader2 size={14} className="rtm-spin" /> : <Send size={14} />}
            {!compact && <span className="rtm-send-label">{queued ? 'Sending…' : uploading ? 'Uploading' : 'Send'}</span>}
          </button>
        </div>
      </div>

      {clip && (
        <ClipRecorder mode={clip} onClose={() => { setClip(null); areaRef.current?.focus(); }}
          onDone={file => { setClip(null); addFiles([file]); setTimeout(() => areaRef.current?.focus(), 30); }} />
      )}
    </div>
  );
});

export default Composer;
