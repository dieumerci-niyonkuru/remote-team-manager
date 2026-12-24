// Chat: the channels and direct messages of the active workspace, Slack style.
// Messages load a page at a time (oldest at the top), arrive live over a
// socket per conversation, and every change (edit, delete, reaction, pin,
// thread reply, channel settings) reaches the other open windows.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArchiveRestore, ArrowDown, BarChart3, ChevronLeft, FolderOpen, Hash, Info, Megaphone, MessageSquarePlus, MessagesSquare, Pin, Plus, Search, Upload, Users, Video, WifiOff } from 'lucide-react';
import { useStore, usePresenceStore } from '../store';
import useWebSocket from '../hooks/useWebSocket';
import { calls, chat, proj, ws as wsApi } from '../services/api';
import { Avatar } from '../components/common/Avatar';
import ChatSidebar from '../components/chat/ChatSidebar';
import MessageItem from '../components/chat/MessageItem';
import Composer from '../components/chat/Composer';
import { DetailsPanel, SavedView, SearchPanel, ThreadPanel } from '../components/chat/ChatPanels';
import { BrowseChannelsModal, ConfirmModal, CreateChannelModal, ForwardModal, PeopleModal } from '../components/chat/ChatModals';
import SharedView from '../components/chat/SharedView';
import { PersonCardContext } from '../components/chat/PersonCard';
import { FileViewerHost } from '../components/chat/FileViewer';
import ResizeHandle, { usePanelWidth } from '../components/common/ResizeHandle';
import {
  AWAY, BLUE, DARK, GREEN, KINDS, SOFT, SOFT_2, channelIcon, continues, dayLabel, dmPerson, firstNameOf, mentionToken,
  messageLink, nameOf, newDay, roomTitle,
} from '../components/chat/chatUtils';
import { availabilityText, mergePresence, statusIcon } from '../utils/status';

const PAGE = 50;

function useIsMobile(breakpoint = 900) {
  const query = `(max-width: ${breakpoint}px)`;
  const [mobile, setMobile] = useState(() => window.matchMedia?.(query).matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = e => setMobile(e.matches);
    mq.addEventListener('change', onChange);
    setMobile(mq.matches);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);
  return mobile;
}

const listOf = res => (Array.isArray(res?.data) ? res.data : res?.data?.results || []);
const errText = (err, fallback) => err?.response?.data?.detail || err?.response?.data?.message || err?.friendlyMessage || fallback;
const isTemp = m => typeof m.id === 'string';
const parentIdOf = m => m?.reply_to?.id ?? (typeof m?.reply_to === 'number' ? m.reply_to : null);
// A reply's link opens its thread; a message's link scrolls to it.
const targetOf = (m, roomId) => (parentIdOf(m)
  ? { roomId, messageId: parentIdOf(m), replyId: m.id }
  : { roomId, messageId: m.id, replyId: null });

// Slack hides a deleted message unless people replied to it.
const shown = m => !m.is_deleted || m.reply_count > 0;

// Put newer server copies over what we have, add what's new, keep unsent ones last.
function mergeLatest(prev, latest) {
  const byId = new Map(latest.map(m => [m.id, m]));
  const real = prev.filter(m => !isTemp(m)).map(m => (byId.has(m.id) ? { ...byId.get(m.id), is_saved: byId.get(m.id).is_saved ?? m.is_saved } : m));
  const have = new Set(real.map(m => m.id));
  const added = latest.filter(m => !have.has(m.id));
  const temps = prev.filter(isTemp);
  return [...real, ...added].sort((a, b) => a.id - b.id).concat(temps);
}

function toggleReaction(m, emoji, me) {
  const myName = nameOf(me);
  const mine = (m.reactions || []).some(r => r.emoji === emoji && (r.user?.id ?? r.user) === me.id);
  const reactions = mine
    ? m.reactions.filter(r => !(r.emoji === emoji && (r.user?.id ?? r.user) === me.id))
    : [...(m.reactions || []), { emoji, user: { id: me.id } }];
  let summary = (m.reaction_summary || [])
    .map(s => (s.emoji !== emoji ? s : { ...s, count: s.count + (mine ? -1 : 1), users: mine ? (s.users || []).filter(n => n !== myName) : [...(s.users || []), myName] }))
    .filter(s => s.count > 0);
  if (!mine && !summary.some(s => s.emoji === emoji)) summary = [...summary, { emoji, count: 1, users: [myName] }];
  return { ...m, reactions, reaction_summary: summary };
}

function typingText(list) {
  if (!list.length) return '';
  if (list.length === 1) return `${list[0]} is typing…`;
  if (list.length === 2) return `${list[0]} and ${list[1]} are typing…`;
  return 'Several people are typing…';
}

const headerBtn = {
  height: 32, minWidth: 32, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '0 8px',
  borderRadius: 8, border: '1px solid transparent', background: 'transparent', color: 'var(--text2)', cursor: 'pointer', fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit',
};

function HeaderButton({ icon: Icon, label, onClick, active, children, testId }) {
  return (
    <button type="button" onClick={onClick} title={label} aria-label={label} aria-pressed={active || undefined} data-header={testId}
      style={{ ...headerBtn, background: active ? SOFT_2 : 'transparent', color: active ? DARK : headerBtn.color }}
      onMouseEnter={e => { if (!active) e.currentTarget.style.background = SOFT; }}
      onMouseLeave={e => { if (!active) e.currentTarget.style.background = 'transparent'; }}>
      <Icon size={16} />{children}
    </button>
  );
}

const CSS = `
.rtm-msg:hover { background: rgba(25,118,210,0.045); }
.rtm-msg .rtm-tools { opacity: 0; pointer-events: none; transition: opacity .12s; }
.rtm-msg:hover .rtm-tools, .rtm-msg.is-active .rtm-tools, .rtm-msg.is-open .rtm-tools, .rtm-msg:focus-within .rtm-tools { opacity: 1; pointer-events: auto; }
.rtm-msg .rtm-gutter-time { visibility: hidden; }
.rtm-msg:hover .rtm-gutter-time, .rtm-msg.is-active .rtm-gutter-time, .rtm-msg:focus-within .rtm-gutter-time { visibility: visible; }
@media (hover: none) { .rtm-msg:hover { background: transparent; } }
@keyframes rtm-spin { to { transform: rotate(360deg); } }
.rtm-spin { animation: rtm-spin 1s linear infinite; }
@keyframes rtm-pulse { 0%, 100% { opacity: .5; } 50% { opacity: 1; } }
.rtm-skeleton { background: var(--bg3); border-radius: 6px; animation: rtm-pulse 1.4s ease-in-out infinite; }
@keyframes rtm-dot { 0%, 80%, 100% { opacity: .25; } 40% { opacity: 1; } }
.rtm-typing span { display: inline-block; width: 4px; height: 4px; margin-right: 2px; border-radius: 50%; background: currentColor; animation: rtm-dot 1.2s infinite; }
.rtm-typing span:nth-child(2) { animation-delay: .15s; } .rtm-typing span:nth-child(3) { animation-delay: .3s; }
.rtm-scroll { scrollbar-width: thin; }
.rtm-tip { position: relative; }
.rtm-tip::after { content: attr(data-tip); position: absolute; bottom: calc(100% + 8px); left: 50%; transform: translate(-50%, 3px); background: #0f172a; color: #fff; font-size: 12px; font-weight: 700; line-height: 1.2; padding: 6px 9px; border-radius: 7px; white-space: nowrap; pointer-events: none; opacity: 0; transition: opacity .12s, transform .12s; z-index: 60; }
.rtm-tip.tip-end::after { left: auto; right: 0; transform: translate(0, 3px); }
.rtm-tip:hover::after, .rtm-tip:focus-visible::after { opacity: 1; transform: translate(-50%, 0); transition-delay: .3s; }
.rtm-tip.tip-end:hover::after, .rtm-tip.tip-end:focus-visible::after { transform: translate(0, 0); }
@media (hover: none) { .rtm-tip::after { display: none; } }
.rtm-name:hover { text-decoration: underline; }
@keyframes rtm-blink { 50% { opacity: .2; } }
.rtm-rec-dot { animation: rtm-blink 1s steps(1) infinite; }
.rtm-format-bar { scrollbar-width: none; }
.rtm-format-bar::-webkit-scrollbar { display: none; }
.rtm-tab { display: inline-flex; align-items: center; gap: 6px; height: 38px; padding: 0 10px; border: none; border-bottom: 2px solid transparent; background: none; color: var(--text2); font-size: 13.5px; font-weight: 600; font-family: inherit; cursor: pointer; white-space: nowrap; }
.rtm-tab:hover { color: var(--text); }
.rtm-tab.is-on { color: var(--text); font-weight: 800; border-bottom-color: #1976D2; }
.rtm-day-pill { pointer-events: auto; font-size: 12px; font-weight: 700; color: var(--text2); padding: 4px 13px; border: 1px solid var(--border); border-radius: 20px; background: var(--bg2); box-shadow: 0 1px 3px rgba(13,71,161,0.08); }
@media (max-width: 560px) { .rtm-send-label, .rtm-hide-phone, .rtm-headline { display: none; } }
`;

export default function Chat() {
  const { activeWorkspace, user: me } = useStore();
  const presenceUsers = usePresenceStore(s => s.onlineUsers);
  const navigate = useNavigate();
  const location = useLocation();
  const isMobile = useIsMobile();
  const [sideWidth, setSideWidth, sideLimits] = usePanelWidth('chat-sidebar', { initial: 280, min: 220, max: 460, share: 0.34 });
  const wid = activeWorkspace?.id;
  const role = activeWorkspace?.role;
  const isManager = role === 'owner' || role === 'manager';
  const canCreate = !!role && role !== 'viewer';

  // ── conversations ──
  const [channels, setChannels] = useState([]);
  const [dms, setDms] = useState([]);
  const [roomsLoading, setRoomsLoading] = useState(true);
  const [roomsError, setRoomsError] = useState('');
  const [roomsReady, setRoomsReady] = useState(false);
  const [activeId, setActiveId] = useState(null);
  const [view, setView] = useState('room'); // 'room' | 'saved'
  const [showList, setShowList] = useState(true); // phones: the list or a conversation

  // ── the open conversation ──
  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [msgsLoading, setMsgsLoading] = useState(false);
  const [msgsError, setMsgsError] = useState('');
  const [olderLoading, setOlderLoading] = useState(false);
  const [loadedRoom, setLoadedRoom] = useState(null);
  const [newLineId, setNewLineId] = useState(null);
  const [atBottom, setAtBottom] = useState(true);
  const [unseen, setUnseen] = useState(0);
  const [typing, setTyping] = useState({}); // user id -> {name, until}
  const [editingId, setEditingId] = useState(null);
  const [highlightId, setHighlightId] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [socketDown, setSocketDown] = useState(false);

  // ── side panels and views ──
  const [panel, setPanel] = useState(null); // {type:'thread'|'details'|'search', tab?}
  const [thread, setThread] = useState({ parent: null, replies: [], loading: false });
  const [roomTab, setRoomTab] = useState('messages'); // messages | pins | files, above a conversation
  const [sharedTab, setSharedTab] = useState('files'); // files | pins, for Files & links across chats
  const [sharedKey, setSharedKey] = useState(0); // bumps when pins change, so those lists reload
  const [unreadHold, setUnreadHold] = useState(null); // the conversation you marked unread
  const [searchQuery, setSearchQuery] = useState('');
  const [search, setSearch] = useState({ results: [], searching: false });
  const [saved, setSaved] = useState({ items: [], loading: false, error: '' });
  const [files, setFiles] = useState({ items: [], loading: false });
  const [projects, setProjects] = useState([]);
  const [members, setMembers] = useState([]);
  const [modal, setModal] = useState(null); // {type, ...}
  const [browse, setBrowse] = useState({ items: [], loading: false });

  const scrollRef = useRef(null);
  const contentRef = useRef(null);
  const composerRef = useRef(null);
  const messagesRef = useRef([]);
  const hasMoreRef = useRef(false);
  const atBottomRef = useRef(true);
  const activeRef = useRef(null);
  const widRef = useRef(wid);
  const loadSeq = useRef(0);
  const olderBusy = useRef(false);
  const pendingScroll = useRef(null);
  const pendingJump = useRef(null);
  const readTimer = useRef(null);
  const dragDepth = useRef(0);
  const threadRef = useRef(thread);
  const holdRef = useRef(null);
  const savedScroll = useRef(0);

  useEffect(() => { messagesRef.current = messages; }, [messages]);
  useEffect(() => { hasMoreRef.current = hasMore; }, [hasMore]);
  useEffect(() => { activeRef.current = view === 'room' ? activeId : null; }, [activeId, view]);
  useEffect(() => { widRef.current = wid; }, [wid]);
  useEffect(() => { threadRef.current = thread; }, [thread]);
  useEffect(() => { holdRef.current = unreadHold; }, [unreadHold]);

  const rooms = useMemo(() => [...channels, ...dms], [channels, dms]);
  const active = useMemo(() => rooms.find(r => r.id === activeId) || null, [rooms, activeId]);
  const isDm = active?.room_type === 'private';
  const people = useMemo(() => members.map(m => ({ ...m.user, role: m.role })), [members]);
  // Each member's presence: active, away or offline, their status line and
  // working hours. The member list has all of it as it was when it loaded;
  // the live roster (which always includes you once it has arrived) says who
  // is here now.
  const presenceById = useMemo(() => {
    const live = new Map((presenceUsers || []).map(u => [u.id, u]));
    return new Map(members.filter(m => m.user?.id).map(m => [m.user.id, mergePresence(m, live)]));
  }, [presenceUsers, members]);
  const onlineIds = useMemo(() => new Set([...presenceById].filter(([, p]) => p.status && p.status !== 'offline').map(([id]) => id)), [presenceById]);
  const awayIds = useMemo(() => new Set([...presenceById].filter(([, p]) => p.status === 'away').map(([id]) => id)), [presenceById]);
  const mentionNames = useMemo(() => new Set(people.map(p => mentionToken(p).toLowerCase()).filter(Boolean)), [people]);
  const myFirstName = mentionToken(me || {});
  const label = active ? (isDm ? roomTitle(active, me) : `#${active.name}`) : '';

  // ── loading conversations ──

  const loadRooms = useCallback(async (quiet = false) => {
    if (!wid) return;
    if (!quiet) { setRoomsLoading(true); setRoomsError(''); }
    try {
      const [c, d] = await Promise.all([chat.channels(wid), chat.dms(wid)]);
      if (widRef.current !== wid) return;
      setChannels(listOf(c));
      setDms(listOf(d));
      setRoomsError('');
      setRoomsReady(true);
    } catch (err) {
      if (!quiet) setRoomsError(errText(err, "Couldn't load your conversations."));
    } finally {
      if (!quiet) setRoomsLoading(false);
    }
  }, [wid]);

  const loadMembers = useCallback(async () => {
    if (!wid) return;
    try { const res = await wsApi.members(wid); if (widRef.current === wid) setMembers(listOf(res)); } catch { /* the list just stays as it was */ }
  }, [wid]);

  const loadSaved = useCallback(async () => {
    if (!wid) return;
    setSaved(s => ({ ...s, loading: true, error: '' }));
    try { const res = await chat.saved(wid); setSaved({ items: listOf(res), loading: false, error: '' }); } catch (err) { setSaved(s => ({ ...s, loading: false, error: errText(err, "Couldn't load your saved items.") })); }
  }, [wid]);

  // A new workspace: start over.
  useEffect(() => {
    setChannels([]); setDms([]); setActiveId(null); setView('room'); setPanel(null); setRoomsReady(false);
    setMessages([]); setMembers([]); setProjects([]); setShowList(true);
    if (!wid) return undefined;
    loadRooms();
    loadMembers();
    loadSaved();
    proj.list(wid).then(res => { if (widRef.current === wid) setProjects(listOf(res)); }).catch(() => {});
    const roomsTimer = setInterval(() => { if (document.visibilityState === 'visible') loadRooms(true); }, 25000);
    const membersTimer = setInterval(() => { if (document.visibilityState === 'visible') loadMembers(); }, 60000);
    return () => { clearInterval(roomsTimer); clearInterval(membersTimer); };
  }, [wid]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── opening a conversation ──

  const openRoom = useCallback(id => {
    setView('room');
    setActiveId(id);
    setRoomTab('messages');
    savedScroll.current = 0;
    if (holdRef.current !== null) { holdRef.current = null; setUnreadHold(null); }
    setPanel(null);
    setEditingId(null);
    setShowList(false);
    try { localStorage.setItem(`rtm-chat-last-${wid}`, String(id)); } catch { /* private window */ }
  }, [wid]);

  const markRead = useCallback((roomId, messageId) => {
    // Marked unread on purpose: leave it until you come back to it.
    if (holdRef.current === roomId) return;
    clearTimeout(readTimer.current);
    readTimer.current = setTimeout(() => { chat.markRead(roomId, messageId).catch(() => {}); }, 400);
  }, []);

  const loadMessages = useCallback(async roomId => {
    const seq = ++loadSeq.current;
    setMsgsLoading(true); setMsgsError(''); setMessages([]); setHasMore(false); setNewLineId(null);
    setLoadedRoom(null); setUnseen(0); setTyping({});
    try {
      const res = await chat.messages({ channel: roomId, limit: PAGE });
      if (seq !== loadSeq.current) return;
      const list = listOf(res);
      const lastRead = res.meta?.last_read_id || 0;
      const firstUnread = lastRead ? list.find(m => m.id > lastRead && m.sender?.id !== me?.id && shown(m)) : null;
      setNewLineId(firstUnread?.id || null);
      pendingScroll.current = firstUnread ? { type: 'newline' } : { type: 'bottom' };
      setMessages(list);
      setHasMore(!!res.meta?.has_more);
      setLoadedRoom(roomId);
      if (list.length) markRead(roomId, list[list.length - 1].id);
      setChannels(cs => cs.map(c => (c.id === roomId ? { ...c, unread_count: 0 } : c)));
      setDms(ds => ds.map(d => (d.id === roomId ? { ...d, unread_count: 0 } : d)));
    } catch (err) {
      if (seq === loadSeq.current) setMsgsError(errText(err, "Couldn't load messages."));
    } finally {
      if (seq === loadSeq.current) setMsgsLoading(false);
    }
  }, [me?.id, markRead]);

  useEffect(() => {
    if (view === 'room' && activeId) loadMessages(activeId);
  }, [activeId, view, loadMessages]);

  // The first conversation to show: a link, the last one you had open, or #general.
  const linkKey = useRef('');
  useEffect(() => {
    if (!roomsReady) return;
    const params = new URLSearchParams(location.search);
    if (params.has('ws')) return; // Layout switches workspace first
    // /chat?dm=7 (the Message button on Team Members) opens a direct message with person 7.
    const dmParam = Number(params.get('dm'));
    if (dmParam && linkKey.current !== location.key) {
      linkKey.current = location.key;
      params.delete('dm');
      const rest = params.toString();
      navigate({ pathname: location.pathname, search: rest ? `?${rest}` : '' }, { replace: true });
      if (dmParam !== me?.id) { openDm({ id: dmParam }); return; } // eslint-disable-line no-use-before-define
    }
    const channelParam = params.get('channel');
    if (channelParam && linkKey.current !== location.key) {
      linkKey.current = location.key;
      const msg = Number(params.get('message')) || null;
      const reply = Number(params.get('reply')) || null;
      ['channel', 'message', 'reply'].forEach(k => params.delete(k));
      const rest = params.toString();
      navigate({ pathname: location.pathname, search: rest ? `?${rest}` : '' }, { replace: true });
      const roomId = Number(channelParam);
      if (rooms.some(r => r.id === roomId)) {
        pendingJump.current = msg ? { roomId, messageId: msg, replyId: reply } : null;
        if (activeId === roomId && view === 'room' && loadedRoom === roomId && msg) {
          const t = pendingJump.current; pendingJump.current = null; jumpTo(t); // eslint-disable-line no-use-before-define
        } else openRoom(roomId);
        return;
      }
      toast.error("That conversation isn't available. You may not be in it any more.");
    }
    if (activeId || view === 'saved') return;
    let last = null;
    try { last = Number(localStorage.getItem(`rtm-chat-last-${wid}`)); } catch { /* private window */ }
    const pick = rooms.find(r => r.id === last && !r.is_archived)
      || channels.find(c => c.kind === 'general' && !c.is_archived)
      || channels.find(c => !c.is_archived) || dms[0];
    // On a phone the list comes first: nothing opens (or is marked read) until tapped.
    if (pick && !isMobile) setActiveId(pick.id);
  }, [roomsReady, location.search, location.key]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── scrolling ──

  useLayoutEffect(() => {
    const el = scrollRef.current;
    const p = pendingScroll.current;
    if (!el || !p) return;
    pendingScroll.current = null;
    if (p.type === 'bottom') el.scrollTop = el.scrollHeight;
    else if (p.type === 'keep') el.scrollTop = el.scrollHeight - p.height + p.top;
    else if (p.type === 'newline') {
      const line = el.querySelector('[data-new-line]');
      el.scrollTop = line ? Math.max(0, line.offsetTop - 90) : el.scrollHeight;
    } else if (p.type === 'message') {
      const node = el.querySelector(`#msg-${p.id}`);
      if (node) el.scrollTop = Math.max(0, node.offsetTop - el.clientHeight / 3);
    }
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    atBottomRef.current = near;
    setAtBottom(near);
  }, [messages]);

  // Pictures load after the text: stay at the bottom if that's where you were.
  useEffect(() => {
    const el = scrollRef.current;
    const inner = contentRef.current;
    if (!el || !inner || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => { if (atBottomRef.current) el.scrollTop = el.scrollHeight; });
    ro.observe(inner);
    return () => ro.disconnect();
  }, [activeId, view, loadedRoom]);

  const scrollToBottom = () => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    setUnseen(0);
  };

  const fetchOlder = useCallback(async () => {
    const roomId = activeRef.current;
    const first = messagesRef.current.find(m => !isTemp(m));
    if (olderBusy.current || !roomId || !first) return [];
    olderBusy.current = true;
    setOlderLoading(true);
    const seq = loadSeq.current;
    try {
      const res = await chat.messages({ channel: roomId, before: first.id, limit: PAGE });
      if (seq !== loadSeq.current) return [];
      const older = listOf(res);
      const el = scrollRef.current;
      if (el) pendingScroll.current = { type: 'keep', height: el.scrollHeight, top: el.scrollTop };
      setMessages(prev => {
        const have = new Set(prev.map(m => m.id));
        return [...older.filter(m => !have.has(m.id)), ...prev];
      });
      setHasMore(!!res.meta?.has_more);
      hasMoreRef.current = !!res.meta?.has_more;
      return older;
    } catch (err) {
      toast.error(errText(err, "Couldn't load older messages."));
      return [];
    } finally {
      olderBusy.current = false;
      setOlderLoading(false);
    }
  }, []);

  // Pins and Files & links hide the conversation without unloading it; back
  // on Messages you're where you were.
  const switchTab = next => {
    if (roomTab === 'messages' && next !== 'messages' && scrollRef.current) savedScroll.current = scrollRef.current.scrollTop;
    setRoomTab(next);
  };
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (roomTab === 'messages' && el && savedScroll.current) el.scrollTop = savedScroll.current;
  }, [roomTab]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    if (near !== atBottomRef.current) { atBottomRef.current = near; setAtBottom(near); }
    if (near && unseen) setUnseen(0);
    if (el.scrollTop < 240 && hasMoreRef.current && !olderBusy.current && !msgsLoading) fetchOlder();
  };

  const flash = id => {
    setHighlightId(id);
    setTimeout(() => setHighlightId(h => (h === id ? null : h)), 2600);
  };

  // ── updating one message wherever it shows ──

  const updateMessage = useCallback((id, fn) => {
    setMessages(prev => prev.map(m => (m.id === id ? fn(m) : m)));
    setThread(t => ({
      ...t,
      parent: t.parent?.id === id ? fn(t.parent) : t.parent,
      replies: t.replies.map(r => (r.id === id ? fn(r) : r)),
    }));
  }, []);

  // A changed message from the server: keep whether *I* saved it.
  const applyServerCopy = useCallback(data => {
    if (!data) return;
    updateMessage(data.id, m => ({ ...data, is_saved: data.is_saved ?? m.is_saved }));
  }, [updateMessage]);

  // ── threads ──

  const openThread = useCallback(async (msg, highlightReply = null) => {
    if (isTemp(msg)) return;
    setPanel({ type: 'thread' });
    setThread({ parent: msg, replies: [], loading: true });
    try {
      const res = await chat.thread(msg.id);
      const parent = res.meta?.parent || msg;
      setThread(t => (t.parent?.id === msg.id ? { parent: { ...parent, is_saved: parent.is_saved ?? msg.is_saved }, replies: listOf(res), loading: false } : t));
      if (highlightReply) {
        setTimeout(() => {
          document.getElementById(`thread-msg-${highlightReply}`)?.scrollIntoView({ block: 'center' });
          flash(highlightReply);
        }, 60);
      }
    } catch (err) {
      setThread(t => ({ ...t, loading: false }));
      toast.error(errText(err, "Couldn't open the thread."));
    }
  }, []);

  // ── jumping to a message (links, pinned, search, saved, files) ──

  const jumpTo = useCallback(async target => {
    if (!target) return;
    if (target.roomId !== activeRef.current) {
      pendingJump.current = target;
      openRoom(target.roomId);
      return;
    }
    let pool = messagesRef.current;
    let found = pool.find(m => m.id === target.messageId);
    for (let tries = 0; !found && hasMoreRef.current && tries < 15; tries += 1) {
      const older = await fetchOlder(); // eslint-disable-line no-await-in-loop
      if (!older.length) break;
      pool = [...older, ...pool];
      found = pool.find(m => m.id === target.messageId);
    }
    if (!found || !shown(found)) { toast.error("That message isn't available any more."); return; }
    setTimeout(() => {
      pendingScroll.current = { type: 'message', id: found.id };
      setMessages(prev => [...prev]);
      flash(found.id);
    }, 30);
    if (target.replyId) openThread(found, target.replyId);
    if (isMobile) setShowList(false);
  }, [fetchOlder, openRoom, openThread, isMobile]);

  useEffect(() => {
    const t = pendingJump.current;
    if (t && loadedRoom && t.roomId === loadedRoom && loadedRoom === activeId && view === 'room') {
      pendingJump.current = null;
      jumpTo(t);
    }
  }, [loadedRoom, activeId, view, jumpTo]);

  // ── live updates ──

  const refreshLatest = useCallback(async () => {
    const roomId = activeRef.current;
    if (!roomId) return;
    try {
      const res = await chat.messages({ channel: roomId, limit: PAGE });
      if (activeRef.current !== roomId) return;
      setMessages(prev => mergeLatest(prev, listOf(res)));
    } catch { /* try again on the next tick */ }
  }, []);

  const onSocket = useCallback(data => {
    if (!data || typeof data !== 'object') return;
    const roomId = activeRef.current;
    if (data.type === 'message' && data.message) {
      const m = data.message;
      if (m.room && m.room !== roomId) return;
      const parentId = parentIdOf(m);
      if (parentId) {
        setThread(t => (t.parent?.id === parentId && !t.replies.some(r => r.id === m.id)
          ? { ...t, replies: replaceTempOrAdd(t.replies, m, me) } : t)); // eslint-disable-line no-use-before-define
        return;
      }
      const mine = m.sender?.id === me?.id;
      setMessages(prev => (prev.some(x => x.id === m.id) ? prev : replaceTempOrAdd(prev, m, me))); // eslint-disable-line no-use-before-define
      setTyping(t => { if (!t[m.sender?.id]) return t; const next = { ...t }; delete next[m.sender.id]; return next; });
      if (mine || atBottomRef.current) pendingScroll.current = { type: 'bottom' };
      else setUnseen(n => n + 1);
      if (document.visibilityState === 'visible' && (mine || atBottomRef.current)) markRead(roomId, m.id);
    } else if (data.type === 'updated' && data.message) {
      const m = data.message;
      setMessages(prev => prev.map(x => (x.id === m.id ? { ...m, is_saved: x.is_saved } : x)));
      setThread(t => {
        if (t.parent?.id === m.id) return { ...t, parent: { ...m, is_saved: t.parent.is_saved } };
        if (!t.replies.some(r => r.id === m.id)) return t;
        return { ...t, replies: m.is_deleted ? t.replies.filter(r => r.id !== m.id) : t.replies.map(r => (r.id === m.id ? { ...m, is_saved: r.is_saved } : r)) };
      });
      // A pinned message changed, or one was pinned or unpinned: the Pins lists reload.
      const before = messagesRef.current.find(x => x.id === m.id);
      if (m.is_pinned || before?.is_pinned) setSharedKey(k => k + 1);
    } else if (data.type === 'typing') {
      if (!data.user_id || data.user_id === me?.id) return;
      setTyping(t => {
        const next = { ...t };
        if (data.is_typing === false) delete next[data.user_id];
        else next[data.user_id] = { name: (data.username || 'Someone').split(' ')[0], until: Date.now() + 5000 };
        return next;
      });
    } else if (data.type === 'room_updated' && data.room) {
      const r = data.room;
      setChannels(cs => cs.map(c => {
        if (c.id !== r.id) return c;
        const merged = { ...c, ...r };
        return { ...merged, can_post: !merged.is_archived && (merged.posting !== 'admins' || merged.can_manage) };
      }));
    } else if (data.type === 'room_deleted') {
      setChannels(cs => cs.filter(c => c.id !== data.room_id));
      if (data.room_id === roomId) {
        toast('This channel was deleted.');
        setActiveId(null);
        setPanel(null);
      }
    }
  }, [me, markRead]);

  const socketUrl = view === 'room' && activeId ? `/ws/chat/${activeId}/` : null;
  const { send: socketSend, status: socketStatus } = useWebSocket(socketUrl, {
    enabled: !!socketUrl,
    onMessage: onSocket,
  });

  // Down for more than a few seconds: say so, and fetch new messages every 10 seconds.
  const wasDown = useRef(false);
  useEffect(() => {
    if (!socketUrl) { setSocketDown(false); return undefined; }
    if (socketStatus === 'open') {
      setSocketDown(false);
      if (wasDown.current) { wasDown.current = false; refreshLatest(); }
      return undefined;
    }
    const show = setTimeout(() => { setSocketDown(true); wasDown.current = true; }, 4000);
    const poll = setInterval(() => { if (document.visibilityState === 'visible') refreshLatest(); }, 10000);
    return () => { clearTimeout(show); clearInterval(poll); };
  }, [socketStatus, socketUrl, refreshLatest]);

  // Typing notes fade out on their own.
  useEffect(() => {
    if (!Object.keys(typing).length) return undefined;
    const timer = setInterval(() => {
      setTyping(t => {
        const now = Date.now();
        const next = Object.fromEntries(Object.entries(t).filter(([, v]) => v.until > now));
        return Object.keys(next).length === Object.keys(t).length ? t : next;
      });
    }, 1500);
    return () => clearInterval(timer);
  }, [typing]);

  // Coming back to the tab: catch up and mark it read.
  useEffect(() => {
    const onFocus = () => {
      if (document.visibilityState !== 'visible') return;
      loadRooms(true);
      const roomId = activeRef.current;
      const last = [...messagesRef.current].reverse().find(m => !isTemp(m));
      if (roomId && last && atBottomRef.current) markRead(roomId, last.id);
    };
    document.addEventListener('visibilitychange', onFocus);
    window.addEventListener('focus', onFocus);
    return () => { document.removeEventListener('visibilitychange', onFocus); window.removeEventListener('focus', onFocus); };
  }, [loadRooms, markRead]);

  // ── sending ──

  const onUpload = useCallback(async file => {
    const form = new FormData();
    form.append('file', file);
    form.append('workspace', wid);
    form.append('content_type', 'chat_message');
    form.append('object_id', activeRef.current || 0);
    try {
      const res = await chat.uploadFile(form);
      const att = res.data?.id ? res.data : res.data?.data;
      if (!att?.id) throw new Error("Couldn't upload");
      return att;
    } catch (err) {
      throw new Error(errText(err, "Couldn't upload"));
    }
  }, [wid]);

  const deliver = useCallback(async temp => {
    const body = { channel: temp._body.channel, content: temp._body.content };
    if (temp._body.attachments?.length) body.attachments = temp._body.attachments;
    if (temp._body.reply_to_id) body.reply_to_id = temp._body.reply_to_id;
    const inThread = !!temp._body.reply_to_id;
    try {
      const res = await chat.sendMessage(body);
      const real = res.data;
      const place = list => {
        if (list.some(m => m.id === real.id)) return list.filter(m => m.id !== temp.id).map(m => (m.id === real.id ? { ...real } : m));
        return list.map(m => (m.id === temp.id ? real : m));
      };
      // The thread's reply count in the conversation comes back over the socket.
      if (inThread) setThread(t => (t.parent?.id === temp._body.reply_to_id ? { ...t, replies: place(t.replies) } : t));
      else setMessages(place);
    } catch (err) {
      const fail = list => list.map(m => (m.id === temp.id ? { ...m, _status: 'failed' } : m));
      if (inThread) setThread(t => ({ ...t, replies: fail(t.replies) }));
      else setMessages(prev => fail(prev));
      toast.error(errText(err, "Your message wasn't sent."));
    }
  }, []);

  const post = useCallback((roomId, { text, attachments }, parent = null) => {
    // One message, however many files: they show together, like Slack.
    [{ content: text, files: attachments }].forEach((part, i) => {
      const temp = {
        id: `tmp-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
        room: roomId, sender: me, content: part.content, created_at: new Date().toISOString(),
        file_name: part.files[0]?.name || null, reactions: [], reaction_summary: [], reply_count: 0,
        reply_to: parent ? { id: parent.id } : null, _status: 'sending',
        _files: part.files.map(f => f.name),
        _body: { channel: roomId, content: part.content, attachments: part.files.map(f => f.id), reply_to_id: parent?.id },
      };
      if (parent) setThread(t => (t.parent?.id === parent.id ? { ...t, replies: [...t.replies, temp] } : t));
      else {
        pendingScroll.current = { type: 'bottom' };
        setMessages(prev => [...prev, temp]);
      }
      deliver(temp);
    });
    if (!parent) setNewLineId(null);
  }, [me, deliver]);

  const onSend = useCallback(payload => {
    if (!activeRef.current) return;
    post(activeRef.current, payload);
  }, [post]);

  const onSendReply = useCallback(payload => {
    const parent = threadRef.current.parent;
    if (!parent || !activeRef.current) return;
    post(activeRef.current, payload, parent);
  }, [post]);

  const onTyping = useCallback(() => { socketSend({ type: 'typing', is_typing: true }); }, [socketSend]);

  // ── message actions ──

  const readOnly = !!active?.is_archived;
  const blockIfArchived = () => {
    if (!readOnly) return false;
    toast('This channel is archived, so it is read-only.');
    return true;
  };

  const handlers = useMemo(() => ({
    onReact: async (msg, emoji) => {
      if (isTemp(msg) || blockIfArchived()) return;
      updateMessage(msg.id, m => toggleReaction(m, emoji, me));
      try { const res = await chat.addReaction(msg.id, emoji); applyServerCopy(res.data); } catch (err) {
        updateMessage(msg.id, m => toggleReaction(m, emoji, me));
        toast.error(errText(err, "Couldn't add the reaction."));
      }
    },
    onOpenThread: msg => openThread(msg),
    onTogglePin: async msg => {
      if (blockIfArchived()) return;
      try {
        const res = await chat.pinMessage(msg.id);
        applyServerCopy(res.data);
        toast.success(res.data?.is_pinned ? 'Pinned. Find it in the Pins tab.' : 'Unpinned.');
        setSharedKey(k => k + 1);
      } catch (err) { toast.error(errText(err, "Couldn't pin that message.")); }
    },
    onToggleSave: async msg => {
      try {
        const res = await chat.saveMessage(msg.id);
        const on = !!res.data?.is_saved;
        updateMessage(msg.id, m => ({ ...m, is_saved: on }));
        toast.success(on ? 'Saved. Find it in Saved items.' : 'Removed from saved items.');
        loadSaved();
      } catch (err) { toast.error(errText(err, "Couldn't save that message.")); }
    },
    onDelete: msg => setModal({ type: 'delete-message', msg }),
    onForward: msg => { if (!isTemp(msg)) setModal({ type: 'forward', msg }); },
    onMarkUnread: async msg => {
      const roomId = activeRef.current;
      if (isTemp(msg) || !roomId) return;
      try {
        await chat.markUnread(roomId, msg.id);
        clearTimeout(readTimer.current);
        holdRef.current = roomId;
        setUnreadHold(roomId);
        setNewLineId(msg.id);
        const count = messagesRef.current.filter(m => !isTemp(m) && m.id >= msg.id && shown(m)).length;
        const bump = r => (r.id === roomId ? { ...r, unread_count: Math.max(1, count) } : r);
        setChannels(cs => cs.map(bump));
        setDms(ds => ds.map(bump));
        toast.success('Marked as unread. It stays that way until you open it again.');
      } catch (err) { toast.error(errText(err, "Couldn't mark it unread.")); }
    },
    onStartEdit: msg => { if (!blockIfArchived()) setEditingId(msg.id); },
    onCancelEdit: () => setEditingId(null),
    onSaveEdit: async (msg, text) => {
      const next = text.trim();
      if (next === (msg.content || '').trim()) { setEditingId(null); return; }
      if (!next && !msg.file_url) { toast.error("A message can't be empty. Delete it instead."); return; }
      setEditingId(null);
      updateMessage(msg.id, m => ({ ...m, content: next, is_edited: true }));
      try { const res = await chat.editMessage(msg.id, next); applyServerCopy(res.data); } catch (err) {
        updateMessage(msg.id, () => msg);
        toast.error(errText(err, "Couldn't save your edit."));
      }
    },
    onCopyLink: async msg => {
      const parentId = parentIdOf(msg);
      const link = parentId ? `${messageLink(activeRef.current, parentId, wid)}&reply=${msg.id}` : messageLink(activeRef.current, msg.id, wid);
      try { await navigator.clipboard.writeText(link); toast.success('Link copied.'); } catch { toast.error("Couldn't copy the link."); }
    },
    onCopyText: async msg => {
      try { await navigator.clipboard.writeText(msg.content || ''); toast.success('Text copied.'); } catch { toast.error("Couldn't copy the text."); }
    },
    onRetry: msg => {
      const again = { ...msg, _status: 'sending' };
      const swap = list => list.map(m => (m.id === msg.id ? again : m));
      if (msg._body?.reply_to_id) setThread(t => ({ ...t, replies: swap(t.replies) }));
      else setMessages(swap);
      deliver(again);
    },
    onDiscard: msg => {
      if (msg._body?.reply_to_id) setThread(t => ({ ...t, replies: t.replies.filter(m => m.id !== msg.id) }));
      else setMessages(prev => prev.filter(m => m.id !== msg.id));
    },
  }), [me, wid, readOnly, updateMessage, applyServerCopy, openThread, deliver, loadSaved]); // eslint-disable-line react-hooks/exhaustive-deps

  const canDelete = useCallback(msg => !readOnly && !isTemp(msg) && (msg.sender?.id === me?.id || (isManager && !isDm)), [readOnly, me?.id, isManager, isDm]);

  const confirmDeleteMessage = async msg => {
    try {
      await chat.deleteMessage(msg.id);
      updateMessage(msg.id, m => ({ ...m, is_deleted: true, content: '', file_url: null, file_name: null, extra_files: [], reactions: [], reaction_summary: [], is_pinned: false }));
      setThread(t => (t.parent && parentIdOf(msg) === t.parent.id ? { ...t, replies: t.replies.filter(r => r.id !== msg.id) } : t));
      setModal(null);
      toast.success('Message deleted.');
    } catch (err) { toast.error(errText(err, "Couldn't delete that message.")); }
  };

  // ── panels ──

  const togglePanel = type => setPanel(p => (p?.type === type ? null : { type }));

  useEffect(() => {
    if (panel?.type !== 'search' || !activeId) return undefined;
    const q = searchQuery.trim();
    if (!q) { setSearch({ results: [], searching: false }); return undefined; }
    setSearch(s => ({ ...s, searching: true }));
    let live = true;
    const timer = setTimeout(() => {
      chat.searchMessages(activeId, q).then(res => { if (live) setSearch({ results: listOf(res), searching: false }); })
        .catch(() => { if (live) setSearch({ results: [], searching: false }); });
    }, 280);
    return () => { live = false; clearTimeout(timer); };
  }, [searchQuery, panel?.type, activeId]);

  useEffect(() => { setSearchQuery(''); setSearch({ results: [], searching: false }); setFiles({ items: [], loading: false }); }, [activeId]);

  const loadFiles = useCallback(async () => {
    if (!activeId) return;
    setFiles(f => ({ ...f, loading: true }));
    try { const res = await chat.files(activeId); setFiles({ items: listOf(res), loading: false }); } catch { setFiles({ items: [], loading: false }); }
  }, [activeId]);

  // Esc closes the side panel.
  useEffect(() => {
    const onKey = e => {
      if (e.key !== 'Escape' || modal || editingId) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (panel) setPanel(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [panel, modal, editingId]);

  // ── channel actions ──

  const mergeRoom = useCallback(room => {
    if (!room?.id) return;
    setChannels(cs => (cs.some(c => c.id === room.id) ? cs.map(c => (c.id === room.id ? { ...c, ...room } : c)) : [...cs, room]));
  }, []);

  const saveChannel = async fields => {
    try {
      const res = await chat.updateChannel(active.id, fields);
      mergeRoom(res.data);
      toast.success('Saved.');
      return true;
    } catch (err) {
      toast.error(errText(err, "Couldn't save that change."));
      return false;
    }
  };

  const archiveChannel = async archive => {
    try {
      const res = archive ? await chat.archiveChannel(active.id) : await chat.unarchiveChannel(active.id);
      mergeRoom(res.data);
      toast.success(archive ? `#${active.name} is archived. It stays readable.` : `#${active.name} is open again.`);
    } catch (err) { toast.error(errText(err, "Couldn't change that.")); }
  };

  const leaveChannel = async () => {
    try {
      await chat.leaveChannel(active.id);
      toast.success(`You left #${active.name}.`);
      setChannels(cs => cs.filter(c => c.id !== active.id));
      setActiveId(null); setPanel(null); setModal(null);
      setShowList(true);
    } catch (err) { toast.error(errText(err, "Couldn't leave the channel.")); }
  };

  const deleteChannel = async () => {
    try {
      await chat.deleteChannel(active.id);
      toast.success(`#${active.name} was deleted.`);
      setChannels(cs => cs.filter(c => c.id !== active.id));
      setActiveId(null); setPanel(null); setModal(null);
      setShowList(true);
    } catch (err) { toast.error(errText(err, "Couldn't delete the channel.")); }
  };

  const addPeople = async list => {
    try {
      const res = await chat.addPeople(active.id, list.map(p => p.id));
      mergeRoom(res.data);
      toast.success(res.message || 'Added.');
      setModal(null);
    } catch (err) { toast.error(errText(err, "Couldn't add them.")); }
  };

  const openDm = async person => {
    try {
      const res = await chat.createDm({ user_id: person.id, workspace: wid });
      const room = res.data;
      setDms(ds => (ds.some(d => d.id === room.id) ? ds : [room, ...ds]));
      setModal(null);
      openRoom(room.id);
    } catch (err) { toast.error(errText(err, "Couldn't open that conversation.")); }
  };

  const createChannel = async fields => {
    try {
      const res = await chat.createChannel({ ...fields, workspace: wid });
      const room = res.data;
      mergeRoom(room);
      setModal(null);
      openRoom(room.id);
      toast.success(`#${room.name} is ready.`);
      return null;
    } catch (err) { return errText(err, "Couldn't create the channel."); }
  };

  const openBrowse = async () => {
    setModal({ type: 'browse' });
    setBrowse({ items: [], loading: true });
    try { const res = await chat.browse(wid); setBrowse({ items: listOf(res), loading: false }); } catch (err) {
      setBrowse({ items: [], loading: false });
      toast.error(errText(err, "Couldn't load the channels."));
    }
  };

  const joinChannel = async room => {
    try {
      const res = await chat.joinChannel(room.id);
      mergeRoom(res.data || room);
      setModal(null);
      openRoom(room.id);
      toast.success(`You joined #${room.name}.`);
    } catch (err) { toast.error(errText(err, "Couldn't join the channel.")); }
  };

  const makeStarters = async () => {
    try {
      const res = await chat.starterChannels(wid);
      const made = listOf(res);
      made.forEach(mergeRoom);
      await loadRooms(true);
      const general = made.find(c => c.kind === 'general') || made[0];
      if (general) openRoom(general.id);
      toast.success(made.length ? 'Your #general and #announcements channels are ready.' : 'They are already here.');
    } catch (err) { toast.error(errText(err, "Couldn't set up the channels.")); }
  };

  const startCall = async () => {
    if (!active) return;
    const key = `chat-${active.id}-${Date.now().toString(36)}`;
    const others = (active.participants || []).map(p => p.id).filter(id => id !== me?.id);
    const invite = others.length <= 15 ? others : [];
    try { await calls.initiate(key, invite); } catch { /* the call still works by its link */ }
    if (active.can_post !== false && !active.is_archived) {
      chat.sendMessage({ channel: active.id, content: `Started a video call. Join here: ${window.location.origin}/call/${key}` }).catch(() => {});
    }
    navigate(`/call/${key}`, { state: { invite, channelName: label } });
  };

  const forwardTo = async (target, note) => {
    const msg = modal?.msg;
    if (!msg) return null;
    try {
      let roomId = target.room.id;
      if (target.newPerson) {
        const res = await chat.createDm({ user_id: target.person.id, workspace: wid });
        roomId = res.data.id;
        setDms(ds => (ds.some(d => d.id === res.data.id) ? ds : [res.data, ...ds]));
      }
      await chat.forward(msg.id, roomId, note);
      setModal(null);
      toast.success(`Forwarded to ${target.label}.`);
      return null;
    } catch (err) { return errText(err, "Couldn't forward that message."); }
  };

  // A video call with one person: it starts from your conversation with them.
  const callPerson = async person => {
    try {
      const res = await chat.createDm({ user_id: person.id, workspace: wid });
      const room = res.data;
      setDms(ds => (ds.some(d => d.id === room.id) ? ds : [room, ...ds]));
      const key = `chat-${room.id}-${Date.now().toString(36)}`;
      try { await calls.initiate(key, [person.id]); } catch { /* the call still works by its link */ }
      chat.sendMessage({ channel: room.id, content: `Started a video call. Join here: ${window.location.origin}/call/${key}` }).catch(() => {});
      navigate(`/call/${key}`, { state: { invite: [person.id], channelName: nameOf(person) } });
    } catch (err) { toast.error(errText(err, "Couldn't start the call.")); }
  };

  const peopleById = useMemo(() => new Map(people.map(p => [p.id, p])), [people]);
  const cardActions = useRef({});
  useLayoutEffect(() => { cardActions.current = { openDm, callPerson }; });
  const personCtx = useMemo(() => ({
    me,
    onlineIds,
    presenceOf: id => presenceById.get(id),
    profileOf: id => peopleById.get(id),
    onMessage: person => cardActions.current.openDm(person),
    onCall: person => cardActions.current.callPerson(person),
    onEditProfile: () => navigate('/settings'),
  }), [me, onlineIds, presenceById, peopleById, navigate]);

  // ── drag and drop ──

  const canPost = !!active && !readOnly && active.can_post !== false;
  const dragHandlers = canPost ? {
    onDragEnter: e => { if (!e.dataTransfer?.types?.includes('Files')) return; e.preventDefault(); dragDepth.current += 1; setDragging(true); },
    onDragOver: e => { if (e.dataTransfer?.types?.includes('Files')) e.preventDefault(); },
    onDragLeave: () => { dragDepth.current = Math.max(0, dragDepth.current - 1); if (!dragDepth.current) setDragging(false); },
    onDrop: e => {
      if (!e.dataTransfer?.files?.length) return;
      e.preventDefault();
      dragDepth.current = 0;
      setDragging(false);
      composerRef.current?.addFiles(e.dataTransfer.files);
    },
  } : {};

  // ── what the sidebar shows ──

  const sidebarChannels = useMemo(() => channels.map(c => (c.id === activeId && view === 'room' && c.id !== unreadHold ? { ...c, unread_count: 0 } : c)), [channels, activeId, view, unreadHold]);
  const sidebarDms = useMemo(() => dms.map(d => (d.id === activeId && view === 'room' && d.id !== unreadHold ? { ...d, unread_count: 0 } : d)), [dms, activeId, view, unreadHold]);
  const typingNames = useMemo(() => Object.values(typing).map(t => t.name), [typing]);
  const specials = active && !isDm && active.can_manage ? ['everyone', 'here'] : [];
  const visible = useMemo(() => messages.filter(shown), [messages]);
  // Messages by day: each day's date stays at the top while you scroll it.
  const days = useMemo(() => {
    const out = [];
    visible.forEach((m, i) => {
      const prev = visible[i - 1];
      if (!out.length || newDay(prev, m)) out.push({ key: new Date(m.created_at).toDateString(), label: dayLabel(m.created_at), items: [] });
      const day = out[out.length - 1];
      day.items.push({ m, prev, first: !day.items.length });
    });
    return out;
  }, [visible]);

  // Forward to any conversation, or to someone you haven't messaged yet.
  const forwardChoices = useMemo(() => {
    const list = rooms.map(r => (r.room_type === 'private'
      ? { room: r, label: roomTitle(r, me), person: dmPerson(r, me), can_post: true, is_archived: false }
      : { room: r, label: `#${r.name}`, person: null, can_post: r.can_post, is_archived: r.is_archived }));
    const talked = new Set(dms.filter(d => (d.participants || []).length === 2).flatMap(d => d.participants.map(p => p.id)));
    people.filter(p => p.id !== me?.id && !talked.has(p.id)).forEach(p => list.push({
      room: { id: `new-${p.id}`, room_type: 'private' }, label: nameOf(p), person: p, newPerson: true, can_post: true, is_archived: false,
    }));
    return list;
  }, [rooms, dms, people, me]);

  // ── render ──

  if (!activeWorkspace) {
    return (
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center', color: 'var(--text2)' }}>
        <div>
          <div style={{ width: 56, height: 56, borderRadius: 16, background: SOFT_2, color: DARK, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}><Hash size={26} /></div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', margin: '0 0 6px' }}>Pick a workspace to chat</h1>
          <p style={{ fontSize: 14, margin: 0 }}>Chat belongs to a workspace. Choose one from the menu, or create your own.</p>
        </div>
      </div>
    );
  }

  const sidebar = (
    <ChatSidebar
      workspaceName={activeWorkspace.name}
      channels={sidebarChannels}
      dms={sidebarDms}
      activeId={view === 'room' ? activeId : null}
      view={view}
      me={me}
      onlineIds={onlineIds}
      awayIds={awayIds}
      savedCount={saved.items.length}
      loading={roomsLoading && !roomsReady}
      error={roomsError}
      onRetry={() => loadRooms()}
      canCreate={canCreate}
      onOpenRoom={room => openRoom(room?.id ?? room)}
      onOpenSaved={() => { setView('saved'); setPanel(null); setShowList(false); loadSaved(); }}
      onOpenShared={() => { setView('shared'); setPanel(null); setShowList(false); }}
      onCreateChannel={() => setModal({ type: 'create' })}
      onBrowse={openBrowse}
      onNewMessage={() => setModal({ type: 'new-message' })}
    />
  );

  const noRooms = roomsReady && !channels.length && !dms.length;
  const showSidebar = !isMobile || showList;
  const showMain = !isMobile || !showList;
  const otherPerson = isDm ? dmPerson(active, me) : null;
  const otherPresence = otherPerson ? presenceById.get(otherPerson.id) : null;
  const otherState = otherPresence?.status || (onlineIds.has(otherPerson?.id) ? 'online' : 'offline');
  const OtherStatusIcon = statusIcon(otherPresence?.status_icon);
  const ChannelIcon = active ? channelIcon(active) : Hash;

  const header = active && (
    <div style={{ background: 'var(--bg2)', borderBottom: '1px solid var(--border)' }}>
    <header style={{ display: 'flex', alignItems: 'center', gap: 10, padding: isMobile ? '8px 10px 0' : '10px 16px 0', minHeight: 50, boxSizing: 'border-box' }}>
      {isMobile && (
        <button type="button" onClick={() => setShowList(true)} aria-label="Back to conversations" data-back
          style={{ ...headerBtn, padding: 0, width: 32, color: BLUE }}><ChevronLeft size={20} /></button>
      )}
      {isDm ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
          <div style={{ position: 'relative', flexShrink: 0 }}>
            <Avatar user={otherPerson} size={32} />
            <span title={otherState === 'online' ? 'Active' : otherState === 'away' ? 'Away' : 'Offline'} style={{ position: 'absolute', right: -1, bottom: -1, width: 10, height: 10, borderRadius: '50%', border: '2px solid var(--bg2)', background: otherState === 'online' ? GREEN : otherState === 'away' ? AWAY : 'var(--text3)' }} />
          </div>
          <div style={{ minWidth: 0 }}>
            <h1 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'var(--text3)', minWidth: 0 }} data-dm-presence={otherState}>
              {otherPerson?.id === me?.id ? 'Notes to yourself' : (
                <>
                  <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>{availabilityText({ ...otherPresence, status: otherState })}</span>
                  {otherPresence?.status_text && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, minWidth: 0, color: 'var(--text2)' }} data-dm-status>
                      <span aria-hidden="true">·</span>
                      <OtherStatusIcon size={13} style={{ flexShrink: 0, color: BLUE }} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{otherPresence.status_text}</span>
                    </span>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => togglePanel('details')} data-header="title" title="Channel details"
          style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1, background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit' }}>
          <ChannelIcon size={18} style={{ color: active.is_archived ? 'var(--text3)' : DARK, flexShrink: 0 }} />
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <h1 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{active.name}</h1>
              {active.is_archived && <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: 'var(--bg3)', color: 'var(--text2)', flexShrink: 0 }}>Archived</span>}
              {!active.is_archived && active.posting === 'admins' && !isMobile && <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: SOFT_2, color: DARK, flexShrink: 0 }}>Admins post</span>}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {active.description || KINDS[active.kind]?.text || 'Channel details'}
            </div>
          </div>
        </button>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>
        {!isDm && (() => {
          const on = panel?.type === 'details' && panel.tab === 'members';
          return (
            <button type="button" title={`${active.member_count} members`} aria-label={`${active.member_count} members`} aria-pressed={on} data-header="members"
              onClick={() => setPanel(p => (p?.type === 'details' && p.tab === 'members' ? null : { type: 'details', tab: 'members' }))}
              style={{ ...headerBtn, gap: 7, padding: '0 8px 0 4px', border: '1px solid var(--border)', background: on ? SOFT_2 : 'var(--bg2)', color: on ? DARK : 'var(--text2)', marginRight: 4 }}>
              <span style={{ display: 'inline-flex' }} aria-hidden="true">
                {(active.participants || []).slice(0, isMobile ? 2 : 3).map((p, i) => (
                  <span key={p.id} style={{ marginLeft: i ? -7 : 0, borderRadius: 7, boxShadow: '0 0 0 2px var(--bg2)', display: 'inline-flex', position: 'relative', zIndex: 3 - i }}><Avatar user={p} size={20} /></span>
                ))}
              </span>
              <span>{active.member_count}</span>
            </button>
          );
        })()}
        <HeaderButton icon={Search} label={`Search ${label}`} onClick={() => togglePanel('search')} active={panel?.type === 'search'} testId="search" />
        {!active.is_archived && <HeaderButton icon={Video} label="Start a video call" onClick={startCall} testId="call" />}
        {!isDm && <HeaderButton icon={Info} label="Channel details" onClick={() => setPanel(p => (p?.type === 'details' && !p.tab ? null : { type: 'details' }))} active={panel?.type === 'details' && !panel.tab} testId="details" />}
      </div>
    </header>
    <nav role="tablist" aria-label={`${label} views`} style={{ display: 'flex', gap: 2, padding: isMobile ? '0 4px' : '0 10px', overflowX: 'auto' }}>
      {[['messages', 'Messages', MessagesSquare], ['pins', 'Pins', Pin], ['files', 'Files & links', FolderOpen]].map(([key, text, Icon]) => (
        <button key={key} type="button" role="tab" aria-selected={roomTab === key} className={`rtm-tab${roomTab === key ? ' is-on' : ''}`} onClick={() => switchTab(key)} data-room-tab={key}>
          <Icon size={15} /> {text}
        </button>
      ))}
    </nav>
    </div>
  );

  const intro = active && !hasMore && !msgsLoading && (
    <div style={{ padding: '28px 16px 12px' }} data-intro>
      {isDm ? (
        <>
          <Avatar user={otherPerson} size={56} />
          <h2 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', margin: '12px 0 4px' }}>{label}</h2>
          <p style={{ fontSize: 14, color: 'var(--text2)', margin: 0, lineHeight: 1.55 }}>
            {otherPerson?.id === me?.id ? 'This is your space. Keep notes, links and drafts here; only you can see them.'
              : <>This is the beginning of your conversation with <strong>{nameOf(otherPerson)}</strong>. Only the two of you can see it.</>}
          </p>
        </>
      ) : (
        <>
          <div style={{ width: 56, height: 56, borderRadius: 14, background: SOFT_2, color: DARK, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><ChannelIcon size={26} /></div>
          <h2 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text)', margin: '12px 0 4px' }}>Welcome to #{active.name}</h2>
          <p style={{ fontSize: 14, color: 'var(--text2)', margin: '0 0 12px', lineHeight: 1.55, maxWidth: 640 }}>
            {active.description || KINDS[active.kind]?.text}
            {active.created_by_name ? ` ${active.created_by_name} made this channel on ${new Date(active.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}.` : ''}
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {active.can_manage && !active.is_archived && active.room_type !== 'workspace' && (
              <button type="button" onClick={() => setModal({ type: 'add-people' })} style={introBtn}><Users size={14} /> Add people</button>
            )}
            {active.can_manage && !active.is_archived && (
              <button type="button" onClick={() => setPanel({ type: 'details' })} style={introBtn}><Info size={14} /> {active.guidelines ? 'See the guidelines' : 'Add a description and guidelines'}</button>
            )}
            {!active.can_manage && active.guidelines && (
              <button type="button" onClick={() => setPanel({ type: 'details' })} style={introBtn}><Info size={14} /> Read the guidelines</button>
            )}
          </div>
        </>
      )}
    </div>
  );

  const conversation = active && (
    <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, minHeight: 0 }} {...dragHandlers} data-conversation={active.id}>
      {header}
      {socketDown && (
        <div role="status" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 16px', background: SOFT, borderBottom: '1px solid var(--border)', fontSize: 12.5, color: DARK }}>
          <WifiOff size={14} /> Reconnecting… New messages may take a few seconds to show.
        </div>
      )}

      <div ref={scrollRef} onScroll={onScroll} className="rtm-scroll" style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', minHeight: 0, position: 'relative', display: roomTab === 'messages' ? 'block' : 'none' }} data-messages>
        <div ref={contentRef} style={{ paddingBottom: 12 }}>
          {msgsError ? (
            <div role="alert" style={{ padding: 32, textAlign: 'center', fontSize: 14, color: 'var(--text2)' }}>
              {msgsError}{' '}
              <button type="button" onClick={() => loadMessages(active.id)} style={{ background: 'none', border: 'none', color: BLUE, fontWeight: 700, cursor: 'pointer', fontSize: 14 }}>Try again</button>
            </div>
          ) : msgsLoading ? (
            <div style={{ padding: '20px 16px' }} aria-label="Loading messages">
              {[0, 1, 2, 3, 4].map(i => (
                <div key={i} style={{ display: 'flex', gap: 10, marginBottom: 18 }}>
                  <div className="rtm-skeleton" style={{ width: 36, height: 36, borderRadius: 10, flexShrink: 0 }} />
                  <div style={{ flex: 1 }}>
                    <div className="rtm-skeleton" style={{ width: 140, height: 12, marginBottom: 8 }} />
                    <div className="rtm-skeleton" style={{ width: `${55 + ((i * 17) % 35)}%`, height: 12 }} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <>
              {hasMore && (
                <div style={{ display: 'flex', justifyContent: 'center', padding: 12 }}>
                  <button type="button" onClick={fetchOlder} disabled={olderLoading} data-load-older
                    style={{ padding: '6px 14px', borderRadius: 20, border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text2)', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
                    {olderLoading ? 'Loading…' : 'Load older messages'}
                  </button>
                </div>
              )}
              {intro}
              {days.map(day => (
                <section key={day.key} data-day={day.label}>
                  <div style={{ position: 'sticky', top: 6, zIndex: 20, transform: 'translateZ(0)', height: 0, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', pointerEvents: 'none' }}>
                    <span className="rtm-day-pill" style={{ marginTop: 4 }}>{day.label}</span>
                  </div>
                  <div aria-hidden="true" style={{ display: 'flex', alignItems: 'center', padding: '16px 16px 8px' }}><span style={{ flex: 1, height: 1, background: 'var(--border)' }} /></div>
                  {day.items.map(({ m, prev, first }) => {
                const isNewLine = m.id === newLineId;
                return (
                  <div key={m.id}>
                    {isNewLine && (
                      <div data-new-line style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 16px' }}>
                        <span style={{ flex: 1, height: 1, background: BLUE }} />
                        <span style={{ fontSize: 11.5, fontWeight: 800, color: BLUE, textTransform: 'uppercase', letterSpacing: '0.05em' }}>New</span>
                      </div>
                    )}
                    <MessageItem
                      msg={m}
                      me={me}
                      grouped={!first && !isNewLine && continues(prev, m)}
                      highlighted={highlightId === m.id}
                      editing={editingId === m.id}
                      canDelete={canDelete(m)}
                      mentionNames={mentionNames}
                      myFirstName={myFirstName}
                      {...handlers}
                    />
                  </div>
                );
                  })}
                </section>
              ))}
            </>
          )}
        </div>
      </div>

      {roomTab !== 'messages' && (
        <SharedView scope="room" tab={roomTab === 'pins' ? 'pins' : 'files'} roomId={active.id} mobile={isMobile} refreshKey={sharedKey}
          mentionNames={mentionNames} myName={myFirstName}
          onJump={m => { setRoomTab('messages'); jumpTo(targetOf(m, active.id)); }}
          onUnpin={readOnly ? null : m => handlers.onTogglePin(m)}
          canUnpin={() => !readOnly && active.can_post !== false} />
      )}

      {roomTab === 'messages' && !atBottom && !msgsLoading && (
        <button type="button" onClick={scrollToBottom} data-jump-latest
          style={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)', bottom: canPost ? 132 : 92, zIndex: 6, display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 14px', borderRadius: 20, border: 'none', background: BLUE, color: '#fff', fontSize: 12.5, fontWeight: 700, cursor: 'pointer', boxShadow: '0 6px 18px rgba(13,71,161,0.25)', fontFamily: 'inherit' }}>
          <ArrowDown size={14} /> {unseen ? `${unseen} new ${unseen === 1 ? 'message' : 'messages'}` : 'Jump to latest'}
        </button>
      )}

      <div style={{ padding: isMobile ? '6px 10px 10px' : '6px 16px 14px', display: roomTab === 'messages' ? 'block' : 'none' }}>
        {readOnly ? (
          <div data-notice="archived" style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: '12px 14px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--bg3)', fontSize: 13.5, color: 'var(--text2)' }}>
            <span style={{ flex: 1, minWidth: 200 }}>You're reading an archived channel. Nobody can post or react here.</span>
            {active.can_manage && (
              <button type="button" onClick={() => archiveChannel(false)} data-unarchive
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 12px', borderRadius: 8, border: 'none', background: BLUE, color: '#fff', fontWeight: 700, fontSize: 12.5, cursor: 'pointer', fontFamily: 'inherit' }}>
                <ArchiveRestore size={14} /> Unarchive
              </button>
            )}
          </div>
        ) : !canPost ? (
          <div data-notice="admins-only" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--bg3)', fontSize: 13.5, color: 'var(--text2)' }}>
            <Megaphone size={16} style={{ color: BLUE, flexShrink: 0 }} />
            <span>Only channel admins can post in #{active.name}. You can reply in threads and react.</span>
          </div>
        ) : (
          <Composer
            ref={composerRef}
            roomKey={`room-${active.id}`}
            placeholder={isDm ? `Message ${otherPerson?.id === me?.id ? 'yourself' : firstNameOf(otherPerson)}` : `Message #${active.name}`}
            people={active.participants || []}
            me={me}
            specials={specials}
            shortcuts={[
              ...(!active.is_archived ? [{ id: 'call', icon: Video, label: 'Start a video call', hint: `Invite everyone in ${label}`, run: startCall }] : []),
              { id: 'pins', icon: Pin, label: 'Show pinned messages', hint: 'The Pins tab of this conversation', run: () => switchTab('pins') },
              { id: 'files', icon: FolderOpen, label: 'Show files and links', hint: 'Everything shared here', run: () => switchTab('files') },
              { id: 'poll', icon: BarChart3, label: 'Create a poll', hint: 'Opens Polls', run: () => navigate('/polls') },
            ]}
            onSend={onSend}
            onUpload={onUpload}
            onTyping={onTyping}
            onEditLast={() => {
              const last = [...messagesRef.current].reverse().find(m => m.sender?.id === me?.id && !m.is_deleted && !isTemp(m));
              if (last) setEditingId(last.id);
            }}
            autoFocus={!isMobile}
          />
        )}
        <div aria-live="polite" style={{ height: 18, paddingTop: 3, fontSize: 12, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 6 }}>
          {typingNames.length > 0 && <><span className="rtm-typing" aria-hidden="true"><span /><span /><span /></span>{typingText(typingNames)}</>}
        </div>
      </div>

      {dragging && (
        <div style={{ position: 'absolute', inset: 8, zIndex: 20, borderRadius: 14, border: `2px dashed ${BLUE}`, background: 'rgba(25,118,210,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
          <div style={{ textAlign: 'center', color: DARK }}>
            <Upload size={30} />
            <div style={{ fontSize: 16, fontWeight: 800, marginTop: 8 }}>Drop to share in {label}</div>
            <div style={{ fontSize: 12.5, color: 'var(--text2)' }}>Up to 10 files, 10 MB each</div>
          </div>
        </div>
      )}
    </div>
  );

  const emptyMain = (
    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center' }} data-empty-chat>
      <div style={{ maxWidth: 440 }}>
        <div style={{ width: 60, height: 60, borderRadius: 18, background: SOFT_2, color: DARK, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}><Hash size={28} /></div>
        <h1 style={{ fontSize: 21, fontWeight: 800, color: 'var(--text)', margin: '0 0 6px' }}>{noRooms ? `Start talking in ${activeWorkspace.name}` : 'Pick a conversation'}</h1>
        <p style={{ fontSize: 14, color: 'var(--text2)', margin: '0 0 18px', lineHeight: 1.55 }}>
          {noRooms
            ? (isManager ? 'Set up #general for everyday talk and #announcements for official news. You can add department and project channels any time.'
              : 'There are no channels you can see yet. Make one for your topic, or message a teammate directly.')
            : 'Choose a channel or a direct message on the left.'}
        </p>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
          {noRooms && isManager && (
            <button type="button" onClick={makeStarters} data-starter style={{ ...introBtn, background: BLUE, color: '#fff', borderColor: BLUE }}>
              <Megaphone size={14} /> Set up #general and #announcements
            </button>
          )}
          {canCreate && <button type="button" onClick={() => setModal({ type: 'create' })} style={introBtn}><Plus size={14} /> Create a channel</button>}
          <button type="button" onClick={() => setModal({ type: 'new-message' })} style={introBtn}><MessageSquarePlus size={14} /> Message someone</button>
        </div>
      </div>
    </div>
  );

  const panelView = active && view === 'room' && panel && (
    panel.type === 'thread' && thread.parent ? (
      <ThreadPanel
        parent={thread.parent}
        replies={thread.replies}
        loading={thread.loading}
        roomLabel={label}
        me={me}
        people={active.participants || []}
        mobile={isMobile}
        handlers={handlers}
        editingId={editingId}
        highlightId={highlightId}
        canDelete={canDelete}
        mentionNames={mentionNames}
        myFirstName={myFirstName}
        onClose={() => setPanel(null)}
        onSendReply={readOnly ? () => toast('This channel is archived, so it is read-only.') : onSendReply}
        onUpload={onUpload}
        onTyping={onTyping}
      />
    ) : panel.type === 'details' && !isDm ? (
      <DetailsPanel
        room={active}
        me={me}
        mobile={isMobile}
        onlineIds={onlineIds}
        awayIds={awayIds}
        presenceOf={personCtx.presenceOf}
        files={files}
        projects={projects}
        initialTab={panel.tab || 'about'}
        onClose={() => setPanel(null)}
        onSave={saveChannel}
        onLeave={() => setModal({ type: 'leave' })}
        onDelete={() => setModal({ type: 'delete-channel' })}
        onArchive={archiveChannel}
        onAddPeople={() => setModal({ type: 'add-people' })}
        onMessagePerson={openDm}
        onLoadFiles={loadFiles}
        onShowFile={f => jumpTo(targetOf(f, active.id))}
      />
    ) : panel.type === 'search' ? (
      <SearchPanel roomLabel={label} query={searchQuery} onQuery={setSearchQuery} results={search.results} searching={search.searching}
        mobile={isMobile} onClose={() => setPanel(null)} onJump={m => jumpTo(targetOf(m, active.id))} />
    ) : null
  );

  const notInRoom = active ? people.filter(p => !(active.participants || []).some(x => x.id === p.id)) : [];

  return (
    <PersonCardContext.Provider value={personCtx}>
    <div style={{ position: 'absolute', inset: 0, display: 'flex', minHeight: 0, background: 'var(--bg)' }} data-chat>
      <style>{CSS}</style>
      {showSidebar && (
        <div data-resizable="chat-sidebar" style={{ width: isMobile ? '100%' : sideWidth, flexShrink: 0, borderRight: isMobile ? 'none' : '1px solid var(--border)', background: 'var(--bg2)', minHeight: 0, position: 'relative' }}>
          {sidebar}
          {!isMobile && <ResizeHandle width={sideWidth} onWidth={setSideWidth} limits={sideLimits} edge="right" label="Resize the channel list" testId="chat-sidebar" />}
        </div>
      )}
      {showMain && (
        <main style={{ flex: 1, display: 'flex', minWidth: 0, minHeight: 0, position: 'relative', background: 'var(--bg)' }}>
          {view === 'shared' ? (
            <SharedView scope="all" tab={sharedTab} onTab={setSharedTab} wid={wid} mobile={isMobile} refreshKey={sharedKey}
              mentionNames={mentionNames} myName={myFirstName}
              onBack={() => setShowList(true)}
              onJump={m => jumpTo(targetOf(m, m.room_id))} />
          ) : view === 'saved' ? (
            <SavedView items={saved.items} loading={saved.loading} error={saved.error} onRetry={loadSaved} mobile={isMobile}
              onBack={() => setShowList(true)}
              onJump={m => jumpTo(targetOf(m, m.room_id))}
              onRemove={async m => {
                try {
                  await chat.saveMessage(m.id);
                  setSaved(s => ({ ...s, items: s.items.filter(x => x.id !== m.id) }));
                  updateMessage(m.id, x => ({ ...x, is_saved: false }));
                } catch (err) { toast.error(errText(err, "Couldn't remove it.")); }
              }} />
          ) : active ? conversation : (
            roomsLoading && !roomsReady
              ? <div style={{ flex: 1 }} />
              : emptyMain
          )}
          {panelView}
        </main>
      )}

      <CreateChannelModal open={modal?.type === 'create'} onClose={() => setModal(null)} onCreate={createChannel} isManager={isManager} projects={projects} />
      <BrowseChannelsModal open={modal?.type === 'browse'} onClose={() => setModal(null)} channels={browse.items} loading={browse.loading}
        joinedIds={new Set(channels.map(c => c.id))} onJoin={joinChannel} onOpen={c => { setModal(null); openRoom(c.id); }} />
      <PeopleModal open={modal?.type === 'new-message'} onClose={() => setModal(null)} title="New message" people={people} onlineIds={onlineIds} awayIds={awayIds}
        actionText="Message" onPick={list => openDm(list[0])} note="Direct messages are private to the people in them." />
      <PeopleModal open={modal?.type === 'add-people'} onClose={() => setModal(null)} title={`Add people to ${label}`} people={notInRoom} onlineIds={onlineIds} awayIds={awayIds}
        multi actionText="Add" onPick={addPeople} />
      <ConfirmModal open={modal?.type === 'delete-message'} onClose={() => setModal(null)} title="Delete this message?"
        text="It will be removed for everyone. This can't be undone." confirmText="Delete" onConfirm={() => confirmDeleteMessage(modal.msg)} />
      <ConfirmModal open={modal?.type === 'leave'} onClose={() => setModal(null)} title={`Leave ${label}?`} danger={false}
        text={active?.is_private ? "It's private: you'll need someone to add you again to come back." : 'You can join again any time from Browse channels.'}
        confirmText="Leave" onConfirm={leaveChannel} />
      <ConfirmModal open={modal?.type === 'delete-channel'} onClose={() => setModal(null)} title={`Delete ${label}?`}
        text="All of its messages, files and threads will be removed for everyone. If you might need them later, archive it instead."
        confirmText="Delete channel" onConfirm={deleteChannel} />
      <ForwardModal open={modal?.type === 'forward'} onClose={() => setModal(null)} msg={modal?.msg} conversations={forwardChoices} me={me} onForward={forwardTo} />
      <FileViewerHost />
    </div>
    </PersonCardContext.Provider>
  );
}

const introBtn = {
  display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 9, border: '1px solid var(--border)',
  background: 'var(--bg2)', color: 'var(--text)', fontWeight: 700, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit',
};

// A message from the socket: if it's one of mine still showing as "Sending…",
// put the real one in its place; otherwise add it at the end.
function replaceTempOrAdd(list, m, me) {
  if (list.some(x => x.id === m.id)) return list;
  if (m.sender?.id === me?.id) {
    const i = list.findIndex(x => isTemp(x) && x._status === 'sending' && (x.content || '') === (m.content || '') && (x.file_name || null) === (m.file_name || null));
    if (i >= 0) return [...list.slice(0, i), m, ...list.slice(i + 1)];
  }
  const temps = list.filter(isTemp);
  return [...list.filter(x => !isTemp(x)), m, ...temps];
}
