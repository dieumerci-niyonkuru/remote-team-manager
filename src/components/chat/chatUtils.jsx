// What the chat pieces share: names, times, grouping and safe text formatting.
import { Fragment } from 'react';
import { Briefcase, Building2, Hash, Lock, Megaphone } from 'lucide-react';

export const BLUE = '#1976D2';
export const DARK = '#0D47A1';
export const SOFT = 'rgba(25,118,210,0.08)';
export const SOFT_2 = 'rgba(25,118,210,0.14)';
export const RED = '#C62828';
export const GREEN = '#2E7D32';
// Away: the light brand blue, so it reads as "here, but not now".
export const AWAY = '#90CAF9';
// The dot on someone's picture: green when active, light blue when away,
// none when offline.
export const dotFor = (id, onlineIds, awayIds) => (awayIds?.has(id) ? 'away' : onlineIds?.has(id) ? 'online' : 'none');

export const QUICK_REACTIONS = ['👍', '✅', '👀'];

// What a channel is for. General and Announcements are for everyone in the
// workspace; the rest are channels people join.
export const KINDS = {
  general: { label: 'General', text: 'Everyone in the workspace talks here.' },
  announcements: { label: 'Announcements', text: 'Official news. Only admins post; everyone can reply in threads.' },
  department: { label: 'Department', text: 'For one team or department to work together.' },
  project: { label: 'Project', text: 'Talk about one project, linked to it.' },
  topic: { label: 'Topic', text: 'Anything else: a subject, an event, a hobby.' },
};

export function channelIcon(room) {
  if (room?.is_private) return Lock;
  if (room?.kind === 'announcements') return Megaphone;
  if (room?.kind === 'department') return Building2;
  if (room?.kind === 'project') return Briefcase;
  return Hash;
}

// Usernames are email addresses: never show them in place of a name.
export function nameOf(user) {
  if (!user) return 'Someone';
  return user.full_name || [user.first_name, user.last_name].filter(Boolean).join(' ')
    || (user.username || user.email || '').split('@')[0] || 'Someone';
}

export function firstNameOf(user) {
  return user?.first_name || nameOf(user).split(' ')[0];
}

// What to type after @ to mention someone: their first name, one word.
export function mentionToken(user) {
  return (firstNameOf(user) || '').split(/[^\w.-]/)[0];
}

const sameDay = (a, b) => a.toDateString() === b.toDateString();

export function timeText(iso) {
  return iso ? new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '';
}

export function fullTime(iso) {
  return iso ? new Date(iso).toLocaleString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
}

export function dayLabel(iso) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(); yesterday.setDate(today.getDate() - 1);
  if (sameDay(d, today)) return 'Today';
  if (sameDay(d, yesterday)) return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: d.getFullYear() !== today.getFullYear() ? 'numeric' : undefined });
}

export function shortWhen(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (sameDay(d, new Date())) return timeText(iso);
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export function newDay(prev, msg) {
  return !prev || !sameDay(new Date(prev.created_at), new Date(msg.created_at));
}

// A message joins the one above it (no new name and picture) when the same
// person sent it within five minutes and nothing else came in between.
export function continues(prev, msg) {
  if (!prev || prev.is_deleted || msg.is_deleted || newDay(prev, msg)) return false;
  if ((prev.sender?.id ?? null) !== (msg.sender?.id ?? null)) return false;
  return new Date(msg.created_at) - new Date(prev.created_at) < 5 * 60 * 1000;
}

export function isImage(msg) {
  return !!msg.file_url && (/^image\//.test(msg.file_type || '') || /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(msg.file_name || ''));
}

// Sound files (voice clips are .weba from Chrome, .m4a from Safari).
export function isAudio(msg) {
  return !!msg.file_url && (/^audio\//.test(msg.file_type || '') || /\.(mp3|wav|weba|m4a|aac|oga|ogg|opus|flac)$/i.test(msg.file_name || ''));
}

export function isVideo(msg) {
  return !!msg.file_url && !isAudio(msg) && (/^video\//.test(msg.file_type || '') || /\.(mp4|webm|mov|m4v|ogv)$/i.test(msg.file_name || ''));
}

// What kind of file a message carries, for filters and icons.
export function fileKind(msg) {
  if (isImage(msg)) return 'image';
  if (isVideo(msg)) return 'video';
  if (isAudio(msg)) return 'audio';
  return 'document';
}

// The web links in a message, in order, each once.
const LINK_RE = /\[([^\]\n]{1,200})\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<]+[^\s<.,:;"')\]!?])/g;
export function linksIn(text) {
  const found = [];
  const seen = new Set();
  const re = new RegExp(LINK_RE.source, 'g');
  let m;
  while ((m = re.exec(text || ''))) {
    const url = m[2] || m[3];
    if (seen.has(url)) continue;
    seen.add(url);
    found.push({ url, label: m[1] || '' });
  }
  return found;
}

export function siteOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; }
}

export function fileExt(name) {
  const m = /\.([a-z0-9]{1,6})$/i.exec(name || '');
  return m ? m[1].toUpperCase() : 'FILE';
}

// A download link that saves the file under the name it was shared with:
// storage adds a random part to repeated names (plan_x8Fq2.pdf). Only for
// files RemoTeam serves itself (/media/ on this site, or the local API server
// while developing); cloud storage links are left as they are.
export function downloadHref(file) {
  const url = file?.url || '';
  if (!url || !file?.name) return url;
  try {
    const u = new URL(url, window.location.origin);
    const ours = u.origin === window.location.origin || ['localhost', '127.0.0.1'].includes(u.hostname);
    if (!ours || !u.pathname.startsWith('/media/')) return url;
    u.searchParams.set('name', file.name);
    return /^https?:/i.test(url) ? u.toString() : `${u.pathname}${u.search}`;
  } catch { return url; }
}

export function bytesText(n) {
  if (!n && n !== 0) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export function roomTitle(room, me) {
  if (!room) return '';
  if (room.room_type !== 'private') return room.name || 'channel';
  const others = (room.participants || []).filter(p => p.id !== me?.id);
  if (!others.length) return `${nameOf(me)} (you)`;
  return others.map(nameOf).join(', ');
}

export function dmPerson(room, me) {
  const others = (room?.participants || []).filter(p => p.id !== me?.id);
  return others[0] || me || {};
}

export function messageLink(roomId, msgId, wid) {
  const base = `${window.location.origin}/chat?channel=${roomId}`;
  return `${base}${msgId ? `&message=${msgId}` : ''}${wid ? `&ws=${wid}` : ''}`;
}

// ─── formatting ────────────────────────────────────────────────────────
// A small, safe subset of Markdown: code blocks, inline code, bold, italic,
// underline (__text__), strike-through, links ([words](https://...) or a bare
// address), @mentions, quotes, lists and line breaks. Everything is built as
// React elements, never as HTML, so a message can't inject markup, and only
// http and https addresses ever become links.

const INLINE = /(`[^`\n]+`)|(\[[^\]\n]{1,200}\]\(https?:\/\/[^\s)]+\))|(\*\*[^*\n]+\*\*)|(__[^_\n]+__)|(~~[^~\n]+~~)|(\*[^*\n]+\*|_[^_\n]+_)|(https?:\/\/[^\s<]+[^\s<.,:;"')\]!?])|(@[A-Za-z][\w.-]*)/g;
const linkStyle = { color: BLUE, textDecoration: 'underline', wordBreak: 'break-word' };

function inline(text, keyBase, mentionNames, myName) {
  const out = [];
  let last = 0;
  let m;
  let i = 0;
  // Its own copy: bold text is formatted by calling this again, and a shared
  // global pattern would have its position reset by that inner call.
  const re = new RegExp(INLINE.source, 'g');
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const key = `${keyBase}-${i++}`;
    const [whole, code, named, bold, under, strike, italic, url, mention] = m;
    if (code) out.push(<code key={key} style={codeStyle}>{code.slice(1, -1)}</code>);
    else if (named) {
      const split = named.indexOf('](');
      const href = named.slice(split + 2, -1);
      out.push(<a key={key} href={href} target="_blank" rel="noopener noreferrer" title={href} style={linkStyle}>{named.slice(1, split)}</a>);
    } else if (bold) out.push(<strong key={key}>{inline(bold.slice(2, -2), key, mentionNames, myName)}</strong>);
    else if (under) out.push(<u key={key}>{inline(under.slice(2, -2), key, mentionNames, myName)}</u>);
    else if (strike) out.push(<s key={key}>{strike.slice(2, -2)}</s>);
    else if (italic) out.push(<em key={key}>{italic.slice(1, -1)}</em>);
    else if (url) out.push(<a key={key} href={url} target="_blank" rel="noopener noreferrer" style={{ ...linkStyle, wordBreak: 'break-all' }}>{url}</a>);
    else if (mention) {
      const name = mention.slice(1).toLowerCase();
      const known = name === 'here' || name === 'channel' || name === 'everyone' || (mentionNames && mentionNames.has(name));
      if (known) {
        const isMe = myName && name === myName.toLowerCase();
        out.push(<span key={key} style={{ background: isMe ? 'rgba(25,118,210,0.22)' : SOFT_2, color: DARK, borderRadius: 4, padding: '0 3px', fontWeight: 600 }}>{mention}</span>);
      } else out.push(whole);
    } else out.push(whole);
    last = m.index + whole.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const codeStyle = {
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', fontSize: '0.88em',
  background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 4, padding: '1px 4px', color: DARK,
};

export function RichText({ text, mentionNames, myName }) {
  if (!text) return null;
  const parts = text.split(/```/);
  return parts.map((part, pi) => {
    if (pi % 2 === 1) {
      const body = part.replace(/^[a-z0-9+-]*\n/i, '').replace(/\n$/, '');
      return (
        <pre key={pi} style={{ margin: '4px 0', padding: '8px 10px', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, overflowX: 'auto', fontSize: 12.5, lineHeight: 1.5, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', whiteSpace: 'pre' }}>{body}</pre>
      );
    }
    const lines = part.split('\n');
    return (
      <Fragment key={pi}>
        {lines.map((line, li) => {
          const key = `${pi}-${li}`;
          if (/^>\s?/.test(line)) {
            return <div key={key} style={{ borderLeft: '3px solid var(--border)', paddingLeft: 8, color: 'var(--text2)', margin: '2px 0' }}>{inline(line.replace(/^>\s?/, ''), key, mentionNames, myName)}</div>;
          }
          if (/^\s*[-*]\s+/.test(line)) {
            return <div key={key} style={{ display: 'flex', gap: 6, paddingLeft: 4 }}><span style={{ color: 'var(--text3)' }}>•</span><span>{inline(line.replace(/^\s*[-*]\s+/, ''), key, mentionNames, myName)}</span></div>;
          }
          const numbered = /^\s*(\d{1,3})[.)]\s+/.exec(line);
          if (numbered) {
            return <div key={key} style={{ display: 'flex', gap: 6, paddingLeft: 4 }}><span style={{ color: 'var(--text3)', minWidth: 14, fontVariantNumeric: 'tabular-nums' }}>{numbered[1]}.</span><span>{inline(line.slice(numbered[0].length), key, mentionNames, myName)}</span></div>;
          }
          return (
            <Fragment key={key}>
              {inline(line, key, mentionNames, myName)}
              {li < lines.length - 1 && <br />}
            </Fragment>
          );
        })}
      </Fragment>
    );
  });
}

// Put a marker at the start of each selected line ("- ", "1. ", "> "), or
// take it off again when every line already has it.
const LINE_MARK = { bullet: /^\s*[-*]\s+/, number: /^\s*\d{1,3}[.)]\s+/, quote: /^>\s?/ };
export function markLines(el, value, kind) {
  const selStart = el?.selectionStart ?? value.length;
  const selEnd = el?.selectionEnd ?? value.length;
  const start = value.lastIndexOf('\n', selStart - 1) + 1;
  const nextBreak = value.indexOf('\n', selEnd);
  const end = nextBreak === -1 ? value.length : nextBreak;
  const lines = value.slice(start, end).split('\n');
  const pattern = LINE_MARK[kind];
  const allMarked = lines.every(l => pattern.test(l));
  const changed = lines.map((l, i) => {
    if (allMarked) return l.replace(pattern, '');
    const bare = l.replace(LINE_MARK.bullet, '').replace(LINE_MARK.number, '').replace(LINE_MARK.quote, '');
    return (kind === 'bullet' ? '- ' : kind === 'number' ? `${i + 1}. ` : '> ') + bare;
  }).join('\n');
  return { next: value.slice(0, start) + changed + value.slice(end), caret: start + changed.length };
}

// Wrap the selected text of a textarea in a marker, e.g. ** for bold.
export function wrapSelection(el, value, before, after = before) {
  const start = el?.selectionStart ?? value.length;
  const end = el?.selectionEnd ?? value.length;
  const picked = value.slice(start, end) || '';
  const next = value.slice(0, start) + before + picked + after + value.slice(end);
  const caret = picked ? start + before.length + picked.length + after.length : start + before.length;
  return { next, caret };
}
