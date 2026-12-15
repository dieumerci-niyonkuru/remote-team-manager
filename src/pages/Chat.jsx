import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useStore } from '../store';
import useLinkParam from '../hooks/useLinkParam';
import api, { chat, ws as wsApi, presence, calls, unwrapData } from '../services/api';
import toast from 'react-hot-toast';
import { getT } from '../i18n';
import { Hash, Send, Plus, MessageSquare, X, Users, Search, Reply, ChevronLeft, Video, Trash2, Smile, LogOut, Paperclip, Pin, Bookmark, BookmarkCheck, Shield, FileText, Edit3, CheckSquare, FilePlus, PhoneCall, Bot, PenLine, HelpCircle } from 'lucide-react';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { Avatar } from '../components/common/Avatar';
import EmojiPicker from '../components/chat/EmojiPicker';

function useIsMobile(breakpoint = 768) {
  const [mobile, setMobile] = useState(() => window.innerWidth < breakpoint);
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpoint}px)`);
    const handler = (e) => setMobile(e.matches);
    mq.addEventListener('change', handler);
    setMobile(mq.matches);
    return () => mq.removeEventListener('change', handler);
  }, [breakpoint]);
  return mobile;
}

const inputStyle = { width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 12px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' };

// The API returns each reaction's `user` as a full user object ({id, username, ...}),
// but local optimistic updates key reactions by raw user id. Normalize to the same
// shape on every load so "did I react" checks and toggling stay consistent instead
// of drifting out of sync with the server after a reload.
function normalizeReaction(r) {
  return { emoji: r.emoji, user: (r.user && typeof r.user === 'object') ? r.user.id : r.user };
}

const QUICK_EMOJI = ['👍', '❤️', '😂', '🎉', '🔥', '👀'];

// Hoisted to module scope (not defined inside Chat's render body) so its
// identity is stable across renders. A component redefined on every render
// of its parent gets remounted by React whenever the parent re-renders -
// which, for the inline edit <input> below, happened on every keystroke
// (editText lives in Chat's state), stealing focus after each character.
function MessageBubble({
  msg, isThread = false, user, isMobile, replyCounts, messageReactions, highlightedMsgId,
  editingMsgId, editText, setEditText, setEditingMsgId, handleEditMessage, handleReact,
  handleDeleteMessage, handlePinMessage, openThread, startEditMessage, toggleSaveMessage,
  isSaved, showEmojiPicker, setShowEmojiPicker, emojiAnchorRect, setEmojiAnchorRect,
}) {
  const sender = msg.sender || msg.user || {};
  const isMe = sender.id === user?.id;
  const replyCount = isThread ? 0 : (replyCounts[msg.id] || 0);
  const maxW = isMobile ? '85%' : '70%';
  const reactions = messageReactions[msg.id] || msg.reactions || [];
  const groupedReactions = reactions.reduce((acc, r) => {
    acc[r.emoji] = (acc[r.emoji] || 0) + 1;
    return acc;
  }, {});
  return (
    <div id={`msg-${msg.id}`} style={{ display: 'flex', gap: 8, marginBottom: 10, flexDirection: isMe ? 'row-reverse' : 'row', background: highlightedMsgId === msg.id ? 'var(--brand-bg)' : 'transparent', borderRadius: 8, padding: highlightedMsgId === msg.id ? '4px 0' : 0, transition: 'background 0.3s' }}>
      <Avatar user={sender} size={isMobile ? 26 : 28} style={{ marginTop: 2, flexShrink: 0 }} />
      <div style={{ maxWidth: maxW, textAlign: isMe ? 'right' : 'left' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4, justifyContent: isMe ? 'flex-end' : 'flex-start' }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text)' }}>{sender.first_name || sender.username || 'Unknown'}</span>
          <span style={{ fontSize: 10, color: 'var(--text3)' }}>{msg.created_at ? new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</span>
        </div>
        {editingMsgId === msg.id ? (
          <div style={{ display: 'flex', gap: 6, alignItems: 'flex-end' }}>
            <input value={editText} onChange={e => setEditText(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleEditMessage(msg.id); if (e.key === 'Escape') { setEditingMsgId(null); setEditText(''); } }}
              autoFocus
              style={{ flex: 1, padding: '8px 12px', borderRadius: 8, border: '1px solid var(--brand)', background: 'var(--bg3)', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <button onClick={() => handleEditMessage(msg.id)} style={{ padding: '6px 12px', borderRadius: 6, background: 'var(--brand)', color: '#fff', border: 'none', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>Save</button>
            <button onClick={() => { setEditingMsgId(null); setEditText(''); }} style={{ padding: '6px 10px', borderRadius: 6, background: 'var(--bg3)', color: 'var(--text3)', border: '1px solid var(--border)', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>Cancel</button>
          </div>
        ) : (
          <div style={{ padding: isMobile ? '7px 10px' : '8px 12px', borderRadius: 12, fontSize: isMobile ? 14 : 13, lineHeight: 1.5, background: isMe ? 'var(--brand)' : 'var(--bg3)', color: isMe ? '#fff' : 'var(--text)', borderTopRightRadius: isMe ? 4 : 12, borderTopLeftRadius: isMe ? 12 : 4, wordBreak: 'break-word' }}>
            {msg.content}
            {msg.edited && <span style={{ fontSize: 9, opacity: 0.6, marginLeft: 6 }}>(edited)</span>}
          </div>
        )}
        {Object.keys(groupedReactions).length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4, justifyContent: isMe ? 'flex-end' : 'flex-start' }}>
            {Object.entries(groupedReactions).map(([emoji, count]) => {
              const iReacted = reactions.some(r => r.emoji === emoji && r.user === user?.id);
              return (
                <button key={emoji} onClick={() => handleReact(msg.id, emoji)}
                  style={{ display: 'flex', alignItems: 'center', gap: 3, padding: '2px 6px', borderRadius: 10, fontSize: 12, cursor: 'pointer', border: iReacted ? '1px solid var(--brand)' : '1px solid var(--border)', background: iReacted ? 'var(--brand-bg)' : 'var(--bg3)', color: 'var(--text)' }}>
                  <span>{emoji}</span>
                  <span style={{ fontSize: 10, fontWeight: 700 }}>{count}</span>
                </button>
              );
            })}
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4, justifyContent: isMe ? 'flex-end' : 'flex-start', position: 'relative' }}>
          {!isThread && (
            <button onClick={() => openThread(msg)} style={{ background: 'none', border: 'none', color: 'var(--brand)', cursor: 'pointer', padding: '2px 4px', display: 'flex', alignItems: 'center', gap: 3, fontSize: 11, fontWeight: 600 }}>
              <Reply size={12} /> Reply
            </button>
          )}
          {!isThread && replyCount > 0 && (
            <button onClick={() => openThread(msg)} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: '2px 4px', fontSize: 11 }}>
              {replyCount} {replyCount === 1 ? 'reply' : 'replies'}
            </button>
          )}
          <button onClick={(e) => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); setEmojiAnchorRect({ top: r.top, bottom: r.bottom, left: r.left, right: r.right }); setShowEmojiPicker(showEmojiPicker === msg.id ? null : msg.id); }} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: '2px 4px', display: 'flex', alignItems: 'center', fontSize: 11 }}
            onMouseEnter={e => e.currentTarget.style.color = 'var(--brand)'}
            onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}
            title="Add reaction">
            <Smile size={13} />
          </button>
          {isMe && (
            <button onClick={() => startEditMessage(msg)} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: '2px 4px', display: 'flex', alignItems: 'center', fontSize: 11 }}
              onMouseEnter={e => e.currentTarget.style.color = 'var(--brand)'}
              onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}
              title="Edit message">
              <Edit3 size={12} />
            </button>
          )}
          {isMe && (
            <button onClick={() => handleDeleteMessage(msg.id)} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: '2px 4px', display: 'flex', alignItems: 'center', fontSize: 11 }}
              onMouseEnter={e => e.currentTarget.style.color = 'var(--danger)'}
              onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}
              title="Delete message">
              <Trash2 size={12} />
            </button>
          )}
          {!isThread && (
            <button onClick={() => handlePinMessage(msg.id)} style={{ background: msg.is_pinned ? 'rgba(25,118,210,0.1)' : 'none', borderRadius: 4, border: 'none', color: msg.is_pinned ? 'var(--brand)' : 'var(--text3)', cursor: 'pointer', padding: '2px 4px', display: 'flex', alignItems: 'center', fontSize: 11 }}
              onMouseEnter={e => e.currentTarget.style.color = 'var(--brand)'}
              onMouseLeave={e => e.currentTarget.style.color = msg.is_pinned ? 'var(--brand)' : 'var(--text3)'}
              title={msg.is_pinned ? 'Unpin message' : 'Pin message'}>
              <Pin size={12} />
            </button>
          )}
          <button onClick={() => toggleSaveMessage(msg)} style={{ background: 'none', border: 'none', color: isSaved(msg.id) ? '#f59e0b' : 'var(--text3)', cursor: 'pointer', padding: '2px 4px', display: 'flex', alignItems: 'center', fontSize: 11 }}
            onMouseEnter={e => { if (!isSaved(msg.id)) e.currentTarget.style.color = '#f59e0b'; }}
            onMouseLeave={e => { if (!isSaved(msg.id)) e.currentTarget.style.color = 'var(--text3)'; }}
            title={isSaved(msg.id) ? 'Unsave message' : 'Save message'}>
            {isSaved(msg.id) ? <BookmarkCheck size={12} /> : <Bookmark size={12} />}
          </button>
          {showEmojiPicker === msg.id && (
            <EmojiPicker
              position={isMe ? 'top-right' : 'top-left'}
              anchorRect={emojiAnchorRect}
              quickEmojis={QUICK_EMOJI}
              onSelect={(emoji) => handleReact(msg.id, emoji)}
              onClose={() => setShowEmojiPicker(null)}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default function Chat() {
  const { activeWorkspace, user, lang = 'en' } = useStore();
  const navigate = useNavigate();
  const t = getT(lang);
  const isMobile = useIsMobile();

  const [channels, setChannels] = useState([]);
  const [allChannels, setAllChannels] = useState([]);
  const [dms, setDms] = useState([]);
  const [messages, setMessages] = useState([]);
  const [activeChannel, setActiveChannel] = useState(null);
  const [newMsg, setNewMsg] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingChannels, setLoadingChannels] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [channelSearch, setChannelSearch] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createType, setCreateType] = useState('group');
  const [creating, setCreating] = useState(false);
  const wsRef = useRef(null);
  const messagesEndRef = useRef(null);

  const [threadMsg, setThreadMsg] = useState(null);
  const threadMsgRef = useRef(null);
  useEffect(() => { threadMsgRef.current = threadMsg; }, [threadMsg]);
  const [threadReplies, setThreadReplies] = useState([]);
  const [loadingThread, setLoadingThread] = useState(false);
  const [threadReply, setThreadReply] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const threadEndRef = useRef(null);

  const [showMembers, setShowMembers] = useState(false);
  const [members, setMembers] = useState([]);
  const [onlineIds, setOnlineIds] = useState(new Set());

  const [showSidebar, setShowSidebar] = useState(true);

  const [replyCounts, setReplyCounts] = useState({});
  const [showEmojiPicker, setShowEmojiPicker] = useState(null);
  const [messageReactions, setMessageReactions] = useState({});

  const [typingTimeout, setTypingTimeout] = useState(null);
  const [isTyping, setIsTyping] = useState(false);
  const [typingUsers, setTypingUsers] = useState([]);
  const [savedMessages, setSavedMessages] = useState(() => { try { return JSON.parse(localStorage.getItem('rtm-saved-msgs') || '[]'); } catch { return []; } });
  const [showSaved, setShowSaved] = useState(false);
  const [showPinned, setShowPinned] = useState(false);
  const [unreadCounts, setUnreadCounts] = useState({});
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const searchTimerRef = useRef(null);
  const fileInputRef = useRef(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState(null);

  const [inputMode, setInputMode] = useState('message');
  const [editingMsgId, setEditingMsgId] = useState(null);
  const [editText, setEditText] = useState('');
  const [showChannelInfo, setShowChannelInfo] = useState(false);
  const [channelRules, setChannelRules] = useState({});
  const [editingRules, setEditingRules] = useState(false);
  const [rulesText, setRulesText] = useState('');
  const [rulesDescription, setRulesDescription] = useState('');
  const [showInputEmoji, setShowInputEmoji] = useState(false);
  const [emojiAnchorRect, setEmojiAnchorRect] = useState(null);

  useEffect(() => {
    if (!activeWorkspace) return;
    loadChannels();
    loadAllChannels();
    loadDms();
  }, [activeWorkspace]);

  useEffect(() => {
    if (activeChannel) {
      loadMessages();
      connectWebSocket();
      if (isMobile) setShowSidebar(false);
    }
    return () => {
      if (wsRef.current) { wsRef.current.close(); wsRef.current = null; }
    };
  }, [activeChannel]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [threadReplies]);

  useEffect(() => {
    if (!isMobile) setShowSidebar(true);
  }, [isMobile]);

  useEffect(() => {
    if (!showSearch || !activeChannel) return;
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    if (!searchQuery.trim()) { setSearchResults([]); return; }
    setSearching(true);
    searchTimerRef.current = setTimeout(async () => {
      if (demoMode) {
        const q = searchQuery.trim().toLowerCase();
        const results = messages.filter(m => m.content?.toLowerCase().includes(q));
        setSearchResults(results);
        setSearching(false);
        return;
      }
      try {
        const res = await chat.searchMessages(activeChannel.id, searchQuery.trim());
        setSearchResults(unwrapData(res));
      } catch { setSearchResults([]); } finally { setSearching(false); }
    }, 300);
    return () => { if (searchTimerRef.current) clearTimeout(searchTimerRef.current); };
  }, [searchQuery, showSearch, activeChannel]);

  useEffect(() => {
    if (!activeChannel) return;
    const stored = channelRules[activeChannel.id];
    if (!stored) {
      const saved = (() => { try { return JSON.parse(localStorage.getItem('rtm-channel-rules') || '{}'); } catch { return {}; } })();
      if (saved[activeChannel.id]) {
        setChannelRules(prev => ({ ...prev, [activeChannel.id]: saved[activeChannel.id] }));
      }
    }
  }, [activeChannel]);

  const DEMO_CHANNELS = [
    { id: 'demo-general', name: 'general', room_type: 'workspace', description: 'General discussions for the whole team', member_count: 8 },
    { id: 'demo-engineering', name: 'engineering', room_type: 'group', description: 'Engineering team channel', member_count: 5 },
    { id: 'demo-design', name: 'design', room_type: 'group', description: 'Design discussions and reviews', member_count: 3 },
    { id: 'demo-random', name: 'random', room_type: 'workspace', description: 'Off-topic & fun stuff', member_count: 8 },
    { id: 'demo-announcements', name: 'announcements', room_type: 'workspace', description: 'Important updates', member_count: 8 },
  ];

  const getDemoMessages = (channelId) => {
    const now = new Date();
    const mins = (m) => new Date(now.getTime() - m * 60000).toISOString();
    const base = [
      { id: 1, content: 'Hey team! Welcome to the channel.', sender: { id: 'u1', first_name: 'Sarah', last_name: 'Chen' }, created_at: mins(120), reactions: [] },
      { id: 2, content: 'Thanks for setting this up. Looking forward to collaborating here!', sender: { id: 'u2', first_name: 'James', last_name: 'Wilson' }, created_at: mins(90), reactions: [{ emoji: '👍', count: 2 }] },
      { id: 3, content: 'Quick update: the new sprint board is live at /sprints — feel free to check it out and add your tasks.', sender: { id: 'u3', first_name: 'Maria', last_name: 'Garcia' }, created_at: mins(45), reactions: [{ emoji: '🚀', count: 3 }] },
      { id: 4, content: 'Great work everyone on the Q4 deliverables. Let\'s keep the momentum going!', sender: { id: 'u1', first_name: 'Sarah', last_name: 'Chen' }, created_at: mins(15), reactions: [] },
    ];
    if (channelId === 'demo-engineering') return [
      { id: 10, content: 'PR #142 is ready for review — refactored the auth middleware for token refresh.', sender: { id: 'u2', first_name: 'James', last_name: 'Wilson' }, created_at: mins(60), reactions: [] },
      { id: 11, content: 'I\'ll take a look this afternoon. Any breaking changes?', sender: { id: 'u3', first_name: 'Maria', last_name: 'Garcia' }, created_at: mins(55), reactions: [] },
      { id: 12, content: 'None — backward compatible. Just improved error handling and added retry logic.', sender: { id: 'u2', first_name: 'James', last_name: 'Wilson' }, created_at: mins(50), reactions: [{ emoji: '✅', count: 1 }] },
    ];
    if (channelId === 'demo-design') return [
      { id: 20, content: 'New mockups for the dashboard redesign are in Figma. Link: check the wiki page.', sender: { id: 'u4', first_name: 'Alex', last_name: 'Kim' }, created_at: mins(180), reactions: [{ emoji: '🎨', count: 2 }] },
      { id: 21, content: 'Love the new color system! The blue palette feels cohesive.', sender: { id: 'u1', first_name: 'Sarah', last_name: 'Chen' }, created_at: mins(120), reactions: [] },
    ];
    return base;
  };

  const [demoMode, setDemoMode] = useState(false);

  // Links from notifications (/chat?channel=12) open that conversation.
  const location = useLocation();
  const linkedChannel = new URLSearchParams(location.search).get('channel');
  useEffect(() => {
    if (!linkedChannel) return;
    const found = [...channels, ...dms].find(c => String(c.id) === linkedChannel);
    if (found && String(activeChannel?.id) !== linkedChannel) setActiveChannel(found);
  }, [linkedChannel, channels, dms]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadChannels = async () => {
    setLoadingChannels(true);
    try {
      const res = await chat.channels();
      const ch = unwrapData(res);
      setChannels(ch);
      if (ch.length && !activeChannel) setActiveChannel(ch[0]);
      setDemoMode(false);
    } catch {
      setChannels(DEMO_CHANNELS);
      if (!activeChannel) setActiveChannel(DEMO_CHANNELS[0]);
      setDemoMode(true);
    } finally { setLoadingChannels(false); }
  };

  const loadAllChannels = async () => {
    try {
      const res = await api.get('/channels/', { params: { workspace: activeWorkspace.id, all: true } });
      setAllChannels(unwrapData(res));
    } catch {
      if (demoMode) setAllChannels(DEMO_CHANNELS);
    }
  };

  const loadDms = async () => {
    try { const res = await chat.dms(); setDms(unwrapData(res)); } catch {}
  };

  const loadMessages = async () => {
    if (!activeChannel) return;
    setLoadingMessages(true);
    try {
      const res = await chat.messages({ channel: activeChannel.id });
      const msgs = unwrapData(res);
      setMessages(msgs);
      const initialReactions = {};
      const initialReplyCounts = {};
      msgs.forEach(m => {
        if (m.reactions?.length) initialReactions[m.id] = m.reactions.map(normalizeReaction);
        if (m.reply_count) initialReplyCounts[m.id] = m.reply_count;
      });
      setMessageReactions(prev => ({ ...prev, ...initialReactions }));
      setReplyCounts(prev => ({ ...prev, ...initialReplyCounts }));
    } catch {
      if (demoMode) {
        setMessages(getDemoMessages(activeChannel.id));
      }
    } finally { setLoadingMessages(false); }
  };

  const connectWebSocket = useCallback(() => {
    if (wsRef.current) { wsRef.current.close(); wsRef.current = null; }
    if (!activeChannel || demoMode) return;
    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const token = localStorage.getItem('rtm_access');
    const url = `${protocol}://${window.location.host}/ws/chat/${activeChannel.id}/?token=${token}`;
    let ws;
    try { ws = new WebSocket(url); } catch { return; }
    wsRef.current = ws;
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'message' && data.message) {
          const msg = data.message;
          if (msg.reply_to) {
            const parentId = msg.reply_to.id;
            // Only splice into the thread panel if that's the thread currently
            // open — threadMsg itself would be stale here since this socket
            // callback is only recreated when activeChannel changes.
            if (threadMsgRef.current?.id === parentId) {
              setThreadReplies(prev => {
                if (prev.find(r => r.id === msg.id)) return prev;
                return [...prev, msg];
              });
            }
            setReplyCounts(prev => ({ ...prev, [parentId]: (prev[parentId] || 0) + 1 }));
          } else {
            setMessages(prev => {
              if (prev.find(m => m.id === msg.id)) return prev;
              return [...prev, msg];
            });
          }
          if (msg.reactions) {
            setMessageReactions(prev => ({ ...prev, [msg.id]: msg.reactions.map(normalizeReaction) }));
          }
        }
        if (data.type === 'typing' && data.user) {
          setTypingUsers(prev => {
            const filtered = prev.filter(u => u.name !== data.user);
            return [...filtered, { name: data.user, time: Date.now() }];
          });
          setTimeout(() => {
            setTypingUsers(prev => prev.filter(u => Date.now() - u.time < 3000));
          }, 3500);
        }
      } catch {}
    };
    ws.onerror = () => {};
    ws.onclose = () => {};
  }, [activeChannel]);

  const handleSend = async (e) => {
    e.preventDefault();
    const text = newMsg.trim();
    if (!text || !activeChannel) return;
    setSending(true);
    const content = inputMode === 'post' ? `📋 **Post**\n\n${text}` : text;
    if (demoMode) {
      const localMsg = { id: Date.now(), content, sender: { id: user?.id || 'me', first_name: user?.first_name || 'You', last_name: user?.last_name || '' }, created_at: new Date().toISOString(), reactions: [] };
      setMessages(prev => [...prev, localMsg]);
      setNewMsg('');
      if (inputMode === 'post') toast.success('Post published');
      setSending(false);
      return;
    }
    try {
      await chat.sendMessage({ channel: activeChannel.id, content });
      setNewMsg('');
      if (inputMode === 'post') toast.success('Post published');
      await loadMessages();
    } catch { toast.error('Failed to send message'); } finally { setSending(false); }
  };

  const handleCreateChannel = async (e) => {
    e.preventDefault();
    if (!createName.trim()) return;
    setCreating(true);
    if (demoMode) {
      const newCh = { id: `demo-${Date.now()}`, name: createName.trim(), room_type: createType, description: '', member_count: 1 };
      setChannels(prev => [...prev, newCh]);
      setActiveChannel(newCh);
      setShowCreateModal(false);
      setCreateName('');
      setCreateType('group');
      toast.success('Channel created');
      setCreating(false);
      return;
    }
    try {
      const res = await chat.createChannel({ name: createName.trim(), room_type: createType, workspace: activeWorkspace.id });
      const created = unwrapData(res);
      const newChannel = Array.isArray(created) ? created[0] : created;
      if (newChannel?.id) {
        await chat.joinChannel(newChannel.id);
        await loadChannels();
        await loadAllChannels();
        setActiveChannel(newChannel);
      }
      setShowCreateModal(false);
      setCreateName('');
      setCreateType('group');
      toast.success('Channel created');
    } catch { toast.error('Failed to create channel'); } finally { setCreating(false); }
  };

  const handleJoinChannel = async (channel) => {
    if (demoMode) {
      if (!channels.find(c => c.id === channel.id)) {
        setChannels(prev => [...prev, channel]);
      }
      setActiveChannel(channel);
      toast.success(`Joined #${channel.name}`);
      return;
    }
    try {
      await chat.joinChannel(channel.id);
      await loadChannels();
      setActiveChannel(channel);
      toast.success(`Joined #${channel.name}`);
    } catch { toast.error('Failed to join channel'); }
  };

  const openThread = async (msg) => {
    setThreadMsg(msg);
    setLoadingThread(true);
    if (demoMode) {
      setThreadReplies([]);
      setLoadingThread(false);
      return;
    }
    try {
      const res = await chat.thread(msg.id);
      const replies = unwrapData(res);
      setThreadReplies(replies);
      setReplyCounts(prev => ({ ...prev, [msg.id]: replies.length }));
      const initialReactions = {};
      replies.forEach(m => {
        if (m.reactions?.length) initialReactions[m.id] = m.reactions.map(normalizeReaction);
      });
      setMessageReactions(prev => ({ ...prev, ...initialReactions }));
    } catch { setThreadReplies([]); } finally { setLoadingThread(false); }
  };

  const handleThreadReply = async (e) => {
    e.preventDefault();
    const text = threadReply.trim();
    if (!text || !threadMsg) return;
    setSendingReply(true);
    if (demoMode) {
      const reply = { id: Date.now(), content: text, sender: { id: user?.id || 'me', first_name: user?.first_name || 'You', last_name: user?.last_name || '' }, created_at: new Date().toISOString(), parent: threadMsg.id };
      setThreadReplies(prev => [...prev, reply]);
      setReplyCounts(prev => ({ ...prev, [threadMsg.id]: (prev[threadMsg.id] || 0) + 1 }));
      setThreadReply('');
      setSendingReply(false);
      return;
    }
    try {
      await chat.sendMessage({ channel: activeChannel.id, content: text, reply_to_id: threadMsg.id });
      setThreadReply('');
      const res = await chat.thread(threadMsg.id);
      setThreadReplies(unwrapData(res));
    } catch { toast.error('Failed to send reply'); } finally { setSendingReply(false); }
  };

  const loadMembers = async () => {
    if (!activeWorkspace) return;
    try {
      const [memRes, onlineRes] = await Promise.all([
        wsApi.members(activeWorkspace.id),
        presence.onlineUsers().catch(() => ({ data: [] })),
      ]);
      setMembers(unwrapData(memRes));
      const online = unwrapData(onlineRes);
      setOnlineIds(new Set(online.map(u => u.id || u.user?.id).filter(Boolean)));
    } catch {
      if (demoMode) {
        setMembers([
          { id: 'u1', user: { id: 'u1', first_name: 'Sarah', last_name: 'Chen', email: 'sarah@remoteteam.io' }, role: 'admin', is_online: true },
          { id: 'u2', user: { id: 'u2', first_name: 'James', last_name: 'Wilson', email: 'james@remoteteam.io' }, role: 'member', is_online: true },
          { id: 'u3', user: { id: 'u3', first_name: 'Maria', last_name: 'Garcia', email: 'maria@remoteteam.io' }, role: 'member', is_online: false },
          { id: 'u4', user: { id: 'u4', first_name: 'Alex', last_name: 'Kim', email: 'alex@remoteteam.io' }, role: 'member', is_online: true },
          { id: user?.id || 'me', user: { id: user?.id || 'me', first_name: user?.first_name || 'You', last_name: user?.last_name || '', email: user?.email || '' }, role: 'owner', is_online: true },
        ]);
        setOnlineIds(new Set(['u1', 'u2', 'u4', user?.id || 'me']));
      }
    }
  };

  const toggleMembers = () => {
    const next = !showMembers;
    setShowMembers(next);
    if (next) loadMembers();
  };

  const handleStartCall = async () => {
    if (!activeChannel) return;
    const roomId = `channel-${activeChannel.id}-${Date.now()}`;
    const navState = { invite: [], channelName: activeChannel.name };
    if (demoMode) {
      navigate(`/call/${roomId}`, { state: navState });
      return;
    }
    const userIds = members.map(m => m.id).filter(id => id !== user?.id);
    navState.invite = userIds;
    try {
      await calls.initiate(roomId, userIds);
    } catch {
      // Room id is still usable even if the acknowledgement call fails —
      // the real-time invite happens over the call's own socket below.
    }
    navigate(`/call/${roomId}`, { state: navState });
  };

  const handleLeaveChannel = async () => {
    if (!activeChannel || activeChannel.is_dm) return;
    if (demoMode) {
      setChannels(prev => prev.filter(c => c.id !== activeChannel.id));
      const remaining = channels.filter(c => c.id !== activeChannel.id);
      setActiveChannel(remaining.length > 0 ? remaining[0] : null);
      toast.success(`Left #${activeChannel.name}`);
      return;
    }
    try {
      await chat.leaveChannel(activeChannel.id);
      setChannels(prev => prev.filter(c => c.id !== activeChannel.id));
      const remaining = channels.filter(c => c.id !== activeChannel.id);
      setActiveChannel(remaining.length > 0 ? remaining[0] : null);
      toast.success(`Left #${activeChannel.name}`);
    } catch {
      toast.error('Failed to leave channel');
    }
  };

  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !activeChannel) return;
    if (demoMode) {
      const localMsg = { id: Date.now(), content: `📎 ${file.name}`, sender: { id: user?.id || 'me', first_name: user?.first_name || 'You', last_name: user?.last_name || '' }, created_at: new Date().toISOString(), reactions: [] };
      setMessages(prev => [...prev, localMsg]);
      toast.success('File sent');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    const formData = new FormData();
    formData.append('file', file);
    formData.append('workspace', activeWorkspace.id);
    formData.append('content_type', 'chat_message');
    formData.append('object_id', activeChannel.id);
    try {
      const res = await chat.uploadFile(formData);
      const uploaded = unwrapData(res);
      const fileUrl = uploaded?.url || uploaded?.file || file.name;
      await chat.sendMessage({ channel: activeChannel.id, content: fileUrl });
      await loadMessages();
      toast.success('File sent');
    } catch {
      toast.error('Failed to upload file');
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handlePinMessage = async (msgId) => {
    if (demoMode) {
      let nowPinned = false;
      setMessages(prev => prev.map(m => {
        if (m.id !== msgId) return m;
        nowPinned = !m.is_pinned;
        return { ...m, is_pinned: nowPinned };
      }));
      toast.success(nowPinned ? 'Message pinned' : 'Message unpinned');
      return;
    }
    try {
      const res = await chat.pinMessage(msgId);
      const nowPinned = !!unwrapData(res).is_pinned;
      setMessages(prev => prev.map(m => m.id === msgId ? { ...m, is_pinned: nowPinned } : m));
      setThreadReplies(prev => prev.map(m => m.id === msgId ? { ...m, is_pinned: nowPinned } : m));
      toast.success(nowPinned ? 'Message pinned' : 'Message unpinned');
    } catch {
      toast.error('Failed to pin message');
    }
  };

  const scrollToMessage = (msgId) => {
    setHighlightedMsgId(msgId);
    const el = document.getElementById(`msg-${msgId}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => setHighlightedMsgId(null), 3000);
  };

  // /chat?channel=3&message=12 (links from search) scrolls to that message
  // once the conversation has loaded.
  const [linkedMessage, setLinkedMessage] = useState(null);
  useLinkParam('message', v => setLinkedMessage(Number(v)));
  useEffect(() => {
    if (!linkedMessage || loadingMessages) return;
    if (!messages.some(m => m.id === linkedMessage)) return;
    const id = linkedMessage;
    setLinkedMessage(null);
    setTimeout(() => scrollToMessage(id), 400);
  }, [linkedMessage, messages, loadingMessages]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!linkedMessage) return undefined;
    const t = setTimeout(() => setLinkedMessage(null), 10000);
    return () => clearTimeout(t);
  }, [linkedMessage]);

  const handleDeleteMessage = async (msgId) => {
    if (!confirm('Delete this message?')) return;
    if (demoMode) {
      setMessages(prev => prev.filter(m => m.id !== msgId));
      setThreadReplies(prev => prev.filter(m => m.id !== msgId));
      toast.success('Message deleted');
      return;
    }
    try {
      await chat.deleteMessage(msgId);
      setMessages(prev => prev.filter(m => m.id !== msgId));
      setThreadReplies(prev => prev.filter(m => m.id !== msgId));
      toast.success('Message deleted');
    } catch {
      toast.error('Failed to delete message');
    }
  };

  const startEditMessage = (msg) => {
    setEditingMsgId(msg.id);
    setEditText(msg.content);
  };

  const handleEditMessage = async (msgId) => {
    const text = editText.trim();
    if (!text) return;
    if (demoMode) {
      setMessages(prev => prev.map(m => m.id === msgId ? { ...m, content: text, edited: true } : m));
      setEditingMsgId(null);
      setEditText('');
      toast.success('Message edited');
      return;
    }
    try {
      await chat.editMessage(msgId, text);
      setMessages(prev => prev.map(m => m.id === msgId ? { ...m, content: text, edited: true } : m));
      toast.success('Message edited');
    } catch {
      toast.error('Failed to edit message');
    }
    setEditingMsgId(null);
    setEditText('');
  };

  const handleReact = async (msgId, emoji) => {
    setShowEmojiPicker(null);
    const updateReactions = () => {
      setMessageReactions(prev => {
        const existing = prev[msgId] || [];
        const userReaction = existing.find(r => r.emoji === emoji && r.user === user?.id);
        let next;
        if (userReaction) {
          next = existing.filter(r => !(r.emoji === emoji && r.user === user?.id));
        } else {
          next = [...existing, { emoji, user: user?.id }];
        }
        return { ...prev, [msgId]: next };
      });
    };
    if (demoMode) { updateReactions(); return; }
    try {
      await chat.addReaction(msgId, emoji);
      updateReactions();
    } catch {
      toast.error('Failed to react');
    }
  };

  const handleTyping = useCallback(() => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    try { wsRef.current.send(JSON.stringify({ type: 'typing', user: user?.first_name || user?.username || 'Someone' })); } catch {}
  }, [user]);

  const handleInputChange = (e) => {
    setNewMsg(e.target.value);
    handleTyping();
  };

  const saveChannelRules = () => {
    if (!activeChannel) return;
    const updated = { ...channelRules, [activeChannel.id]: { rules: rulesText, description: rulesDescription, updatedAt: Date.now() } };
    setChannelRules(updated);
    try { localStorage.setItem('rtm-channel-rules', JSON.stringify(updated)); } catch {}
    setEditingRules(false);
    toast.success('Channel guidelines saved');
  };

  const openChannelInfo = () => {
    if (!activeChannel) return;
    const info = channelRules[activeChannel.id] || {};
    setRulesText(info.rules || '');
    setRulesDescription(info.description || activeChannel.description || '');
    setShowChannelInfo(true);
    setEditingRules(false);
  };

  const toggleSaveMessage = (msg) => {
    setSavedMessages(prev => {
      const exists = prev.find(s => s.id === msg.id);
      const next = exists ? prev.filter(s => s.id !== msg.id) : [...prev, { ...msg, savedAt: Date.now(), channelName: activeChannel?.name }];
      try { localStorage.setItem('rtm-saved-msgs', JSON.stringify(next.slice(-50))); } catch {}
      return next;
    });
  };

  const isSaved = (msgId) => savedMessages.some(s => s.id === msgId);

  const openDm = async (dm) => {
    const other = dm.participants?.find(p => p.id !== user?.id) || dm.participants?.[0];
    const name = other?.full_name || [other?.first_name, other?.last_name].filter(Boolean).join(' ') || other?.username || dm.name || 'Direct Message';
    setActiveChannel({ id: dm.id, name, description: 'Direct Message', is_dm: true, dm_user: other });
  };

  const getDmName = (dm) => {
    const other = dm.participants?.find(p => p.id !== user?.id) || dm.participants?.[0];
    return other?.full_name || [other?.first_name, other?.last_name].filter(Boolean).join(' ') || other?.username || dm.name || 'Direct Message';
  };

  const getDmUser = (dm) => {
    return dm.participants?.find(p => p.id !== user?.id) || dm.participants?.[0] || {};
  };

  const joinedIds = new Set(channels.map(c => c.id));
  const filteredJoined = channels.filter(c => c.name?.toLowerCase().includes(channelSearch.toLowerCase()));
  const filteredAll = allChannels.filter(c => !joinedIds.has(c.id) && c.name?.toLowerCase().includes(channelSearch.toLowerCase()));
  const filteredDms = dms.filter(dm => {
    const label = getDmName(dm);
    return label.toLowerCase().includes(channelSearch.toLowerCase());
  });

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(e); }
  };

  const pad = isMobile ? '10px 12px' : '16px 24px';
  const containerH = isMobile ? 'calc(100vh - 100px)' : 'calc(100vh - 140px)';

  const ChannelList = () => (
    <div style={{ flex: 1, overflowY: 'auto', padding: isMobile ? '6px 4px' : '8px 6px' }}>
      {loadingChannels ? (
        <div style={{ padding: 16, display: 'flex', justifyContent: 'center' }}><LoadingSpinner size={16} /></div>
      ) : (
        <>
          {filteredJoined.length > 0 && (
            <div style={{ marginBottom: 8 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em', padding: '4px 8px' }}>Your Channels</div>
              {filteredJoined.map(ch => (
                  <button key={ch.id} onClick={() => { setThreadMsg(null); setActiveChannel(ch); }}
                    title={ch.name}
                    style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: isMobile ? '10px 8px' : '7px 8px', borderRadius: 6, border: 'none', cursor: 'pointer', textAlign: 'left', background: activeChannel?.id === ch.id && !threadMsg ? 'var(--brand-bg)' : 'transparent', color: activeChannel?.id === ch.id && !threadMsg ? 'var(--brand)' : 'var(--text3)' }}>
                    <Hash size={13} />
                    <span style={{ fontSize: isMobile ? 13 : 12, fontWeight: 600, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ch.name}</span>
                </button>
              ))}
            </div>
          )}
          {filteredAll.length > 0 && (
            <div style={{ marginBottom: 8 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em', padding: '4px 8px' }}>All Channels</div>
              {filteredAll.map(ch => (
                <button key={ch.id} onClick={() => handleJoinChannel(ch)}
                  title={ch.name}
                  style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: isMobile ? '10px 8px' : '7px 8px', borderRadius: 6, border: 'none', cursor: 'pointer', textAlign: 'left', background: 'transparent', color: 'var(--text3)' }}>
                  <Plus size={12} />
                  <span style={{ fontSize: isMobile ? 13 : 12, fontWeight: 500, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ch.name}</span>
                </button>
              ))}
            </div>
          )}
          {filteredDms.length > 0 && (
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em', padding: '4px 8px', marginTop: 4 }}>DMs</div>
              {filteredDms.map(dm => {
                const dmUser = getDmUser(dm);
                return (
                  <button key={dm.id} onClick={() => { setThreadMsg(null); openDm(dm); }}
                    title={getDmName(dm)}
                    style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: isMobile ? '10px 8px' : '7px 8px', borderRadius: 6, border: 'none', cursor: 'pointer', textAlign: 'left', background: activeChannel?.id === dm.id && !threadMsg ? 'var(--brand-bg)' : 'transparent', color: activeChannel?.id === dm.id && !threadMsg ? 'var(--brand)' : 'var(--text3)' }}>
                    <Avatar user={dmUser} size={isMobile ? 24 : 20} />
                    <span style={{ fontSize: isMobile ? 13 : 12, fontWeight: 500, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {getDmName(dm)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          {filteredJoined.length === 0 && filteredAll.length === 0 && (
            <div style={{ padding: 16, textAlign: 'center', color: 'var(--text3)', fontSize: 11 }}>No channels found</div>
          )}
        </>
      )}
    </div>
  );

  const bubbleProps = {
    user, isMobile, replyCounts, messageReactions, highlightedMsgId,
    editingMsgId, editText, setEditText, setEditingMsgId, handleEditMessage, handleReact,
    handleDeleteMessage, handlePinMessage, openThread, startEditMessage, toggleSaveMessage,
    isSaved, showEmojiPicker, setShowEmojiPicker, emojiAnchorRect, setEmojiAnchorRect,
  };

  return (
    <div style={{ padding: pad, background: 'var(--bg)', minHeight: '100vh', boxSizing: 'border-box' }}>
      {!isMobile && <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', marginBottom: 16 }}>{t('chat.title', 'Chat')}</h1>}
      <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, display: 'flex', height: containerH, overflow: 'hidden', position: 'relative' }}>
        {/* Sidebar */}
        {(!isMobile || showSidebar) && (
          <div style={{ width: isMobile ? '100%' : 260, borderRight: isMobile ? 'none' : '1px solid var(--border)', display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
            <div style={{ padding: isMobile ? '10px 12px 6px' : '12px 12px 8px', borderBottom: '1px solid var(--border)' }}>
              {isMobile && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <h2 style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)', margin: 0 }}>{t('chat.title', 'Chat')}</h2>
                  <button onClick={() => setShowCreateModal(true)} style={{ background: 'var(--brand)', border: 'none', color: '#fff', cursor: 'pointer', padding: 6, borderRadius: 8, display: 'flex' }}><Plus size={16} /></button>
                </div>
              )}
              <div style={{ position: 'relative', marginBottom: 8 }}>
                <Search size={12} style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
                <input value={channelSearch} onChange={e => setChannelSearch(e.target.value)} placeholder="Search..."
                  style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 6, padding: isMobile ? '8px 8px 8px 28px' : '5px 8px 5px 24px', color: 'var(--text)', fontSize: isMobile ? 13 : 11, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
              </div>
              {!isMobile && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Channels</span>
                  <button onClick={() => setShowCreateModal(true)} style={{ background: 'transparent', border: 'none', color: 'var(--brand)', cursor: 'pointer', padding: 2, display: 'flex' }}><Plus size={14} /></button>
                </div>
              )}
            </div>
            <ChannelList />
          </div>
        )}

        {/* Main chat area */}
        {(!isMobile || !showSidebar) && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            {/* Header */}
            <div style={{ padding: isMobile ? '8px 10px' : '10px 16px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: isMobile ? 6 : 10 }}>
              {isMobile && showSidebar === false && (
                <button onClick={() => { setShowSidebar(true); setThreadMsg(null); }} style={{ background: 'none', border: 'none', color: 'var(--brand)', cursor: 'pointer', padding: 4, display: 'flex', flexShrink: 0 }}>
                  <ChevronLeft size={20} />
                </button>
              )}
              {threadMsg && (
                <button onClick={() => setThreadMsg(null)} style={{ background: 'none', border: 'none', color: 'var(--brand)', cursor: 'pointer', padding: 2, display: 'flex', flexShrink: 0 }}>
                  <ChevronLeft size={16} />
                </button>
              )}
              {activeChannel?.is_dm && activeChannel?.dm_user ? (
                <Avatar user={activeChannel.dm_user} size={isMobile ? 24 : 28} style={{ flexShrink: 0 }} />
              ) : (
                <Hash size={isMobile ? 14 : 16} style={{ color: 'var(--brand)', flexShrink: 0 }} />
              )}
              <div style={{ flex: 1, minWidth: 0, position: 'relative' }}>
                <h2 title={threadMsg ? 'Thread' : activeChannel?.name || 'Select a channel'} style={{ fontSize: isMobile ? 13 : 14, fontWeight: 700, color: 'var(--text)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {threadMsg ? `Thread` : activeChannel?.name || 'Select a channel'}
                </h2>
                {!threadMsg && showSearch && activeChannel ? (
                  <div style={{ position: 'relative' }}>
                    <input autoFocus value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                      placeholder="Search messages..." style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--brand)', borderRadius: 6, padding: '4px 8px', color: 'var(--text)', fontSize: 11, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', marginTop: 2 }} />
                    {searchQuery.trim() && (
                      <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8, maxHeight: 260, overflowY: 'auto', zIndex: 30, boxShadow: '0 4px 16px rgba(0,0,0,0.3)', marginTop: 4 }}>
                        {searching ? (
                          <div style={{ padding: 12, display: 'flex', justifyContent: 'center' }}><LoadingSpinner size={14} /></div>
                        ) : searchResults.length === 0 ? (
                          <p style={{ fontSize: 11, color: 'var(--text3)', textAlign: 'center', padding: 12, margin: 0 }}>No results found</p>
                        ) : (
                          searchResults.map(r => (
                            <button key={r.id} onClick={() => { scrollToMessage(r.id); setShowSearch(false); setSearchQuery(''); setSearchResults([]); }}
                              style={{ display: 'block', width: '100%', textAlign: 'left', background: 'transparent', border: 'none', borderBottom: '1px solid var(--border)', padding: '8px 10px', cursor: 'pointer', fontFamily: 'inherit' }}
                              onMouseEnter={e => e.currentTarget.style.background = 'var(--bg3)'}
                              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text)' }}>{r.sender?.first_name || r.user?.first_name || 'Unknown'}</span>
                                <span style={{ fontSize: 10, color: 'var(--text3)' }}>{r.created_at ? new Date(r.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</span>
                              </div>
                              <p style={{ fontSize: 12, color: 'var(--text)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.content}</p>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                ) : !threadMsg && activeChannel?.description && (
                  <p style={{ fontSize: 11, color: 'var(--text3)', margin: '1px 0 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{activeChannel.description}</p>
                )}
                {threadMsg && <p style={{ fontSize: 11, color: 'var(--text3)', margin: '1px 0 0' }}>{threadReplies.length} replies</p>}
              </div>
              {!threadMsg && activeChannel && (
                <button onClick={handleStartCall} title="Start video call" style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--bg3)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text3)', flexShrink: 0 }}>
                  <Video size={15} />
                </button>
              )}
              {!threadMsg && (
                <button onClick={toggleMembers} style={{ width: 32, height: 32, borderRadius: 8, background: showMembers ? 'var(--brand)' : 'var(--bg3)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: showMembers ? '#fff' : 'var(--text3)', flexShrink: 0 }}>
                  <Users size={15} />
                </button>
              )}
              {!threadMsg && activeChannel && (
                <button onClick={() => { setShowSearch(prev => !prev); setSearchQuery(''); setSearchResults([]); }} title="Search messages" style={{ width: 32, height: 32, borderRadius: 8, background: showSearch ? 'var(--brand)' : 'var(--bg3)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: showSearch ? '#fff' : 'var(--text3)', flexShrink: 0 }}>
                  <Search size={15} />
                </button>
              )}
              {!threadMsg && (
                <button onClick={() => setShowSaved(!showSaved)} title={`Saved messages (${savedMessages.length})`} style={{ width: 32, height: 32, borderRadius: 8, background: showSaved ? '#f59e0b' : 'var(--bg3)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: showSaved ? '#fff' : 'var(--text3)', flexShrink: 0, position: 'relative' }}>
                  <Bookmark size={15} />
                  {savedMessages.length > 0 && <span style={{ position: 'absolute', top: -2, right: -2, width: 14, height: 14, borderRadius: '50%', background: '#f59e0b', color: '#fff', fontSize: 8, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{savedMessages.length}</span>}
                </button>
              )}
              {!threadMsg && activeChannel && (
                <button onClick={() => setShowPinned(!showPinned)} title={`Pinned messages (${messages.filter(m => m.is_pinned).length})`} style={{ width: 32, height: 32, borderRadius: 8, background: showPinned ? 'var(--brand)' : 'var(--bg3)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: showPinned ? '#fff' : 'var(--text3)', flexShrink: 0, position: 'relative' }}>
                  <Pin size={15} />
                  {messages.filter(m => m.is_pinned).length > 0 && <span style={{ position: 'absolute', top: -2, right: -2, width: 14, height: 14, borderRadius: '50%', background: 'var(--brand)', color: '#fff', fontSize: 8, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{messages.filter(m => m.is_pinned).length}</span>}
                </button>
              )}
              {!threadMsg && activeChannel && !activeChannel.is_dm && (
                <button onClick={openChannelInfo} title="Channel info & rules" style={{ width: 32, height: 32, borderRadius: 8, background: showChannelInfo ? 'var(--brand)' : 'var(--bg3)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: showChannelInfo ? '#fff' : 'var(--text3)', flexShrink: 0 }}>
                  <Shield size={15} />
                </button>
              )}
              {!threadMsg && activeChannel && !activeChannel.is_dm && (
                <button onClick={handleLeaveChannel} title="Leave channel" style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--bg3)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text3)', flexShrink: 0 }}
                  onMouseEnter={e => e.currentTarget.style.color = 'var(--danger)'}
                  onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                  <LogOut size={15} />
                </button>
              )}
            </div>

            <div style={{ flex: 1, display: 'flex', overflow: 'hidden', position: 'relative' }}>
              {/* Messages */}
              <div style={{ flex: 1, overflowY: 'auto', padding: isMobile ? '8px 10px' : '12px 16px' }} onClick={() => setShowEmojiPicker(null)}>
                {!activeChannel ? (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text3)' }}>
                    <MessageSquare size={32} style={{ marginBottom: 8, opacity: 0.4 }} />
                    <p style={{ fontSize: 13 }}>Select a channel to start chatting</p>
                  </div>
                ) : loadingMessages ? (
                  <div style={{ display: 'flex', justifyContent: 'center', padding: 32 }}><LoadingSpinner size={20} /></div>
                ) : threadMsg ? (
                  <div>
                    <div style={{ padding: '10px 14px', background: 'var(--bg3)', borderRadius: 10, marginBottom: 12, borderLeft: '3px solid var(--brand)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                        <Avatar user={threadMsg.sender || threadMsg.user || {}} size={20} />
                        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>{(threadMsg.sender || threadMsg.user || {}).first_name || 'Unknown'}</span>
                        <span style={{ fontSize: 10, color: 'var(--text3)' }}>{threadMsg.created_at ? new Date(threadMsg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</span>
                      </div>
                      <p style={{ fontSize: 13, color: 'var(--text)', margin: 0, lineHeight: 1.5, wordBreak: 'break-word' }}>{threadMsg.content}</p>
                    </div>
                    <div style={{ borderTop: '1px solid var(--border)', paddingTop: 8 }}>
                      {loadingThread ? (
                        <div style={{ display: 'flex', justifyContent: 'center', padding: 16 }}><LoadingSpinner size={16} /></div>
                      ) : threadReplies.length === 0 ? (
                        <p style={{ fontSize: 12, color: 'var(--text3)', textAlign: 'center', padding: 16 }}>No replies yet</p>
                      ) : (
                        threadReplies.map((reply, i) => <MessageBubble key={reply.id || i} msg={reply} isThread {...bubbleProps} />)
                      )}
                      <div ref={threadEndRef} />
                    </div>
                  </div>
                ) : messages.length === 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text3)', gap: 16, padding: 24 }}>
                    <Hash size={36} style={{ opacity: 0.3 }} />
                    <div style={{ textAlign: 'center' }}>
                      <p style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', margin: '0 0 4px' }}>Welcome to #{activeChannel?.name}</p>
                      <p style={{ fontSize: 12, margin: 0 }}>This is the start of the channel. Get things going!</p>
                    </div>
                    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center', marginTop: 8 }}>
                      {[
                        { icon: CheckSquare, label: 'Track Tasks', desc: 'Create & assign tasks', action: () => navigate('/tasks') },
                        { icon: FilePlus, label: 'Add Doc', desc: 'Share a document', action: () => navigate('/wiki') },
                        { icon: PhoneCall, label: 'Start SyncUp', desc: 'Quick video call', action: () => handleStartCall() },
                      ].map(card => (
                        <button key={card.label} onClick={card.action} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '16px 20px', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 12, cursor: 'pointer', minWidth: 130, transition: 'all 0.15s' }}
                          onMouseEnter={e => { e.currentTarget.style.borderColor = '#1976D2'; e.currentTarget.style.background = 'rgba(25,118,210,0.06)'; }}
                          onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.background = 'var(--bg3)'; }}>
                          <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(25,118,210,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <card.icon size={18} style={{ color: '#1976D2' }} />
                          </div>
                          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>{card.label}</span>
                          <span style={{ fontSize: 10, color: 'var(--text3)' }}>{card.desc}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div>
                    {messages.map((msg, i) => {
                      const msgDate = msg.created_at ? new Date(msg.created_at) : null;
                      const prevDate = i > 0 && messages[i-1].created_at ? new Date(messages[i-1].created_at) : null;
                      const showDate = msgDate && (!prevDate || msgDate.toDateString() !== prevDate.toDateString());
                      const today = new Date();
                      const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
                      const dateLabel = msgDate ? (msgDate.toDateString() === today.toDateString() ? 'Today' : msgDate.toDateString() === yesterday.toDateString() ? 'Yesterday' : msgDate.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric', year: msgDate.getFullYear() !== today.getFullYear() ? 'numeric' : undefined })) : '';
                      return (
                        <div key={msg.id || i}>
                          {showDate && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '16px 0 12px' }}>
                              <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
                              <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.06em', flexShrink: 0 }}>{dateLabel}</span>
                              <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
                            </div>
                          )}
                          <MessageBubble msg={msg} {...bubbleProps} />
                        </div>
                      );
                    })}
                    <div ref={messagesEndRef} />
                  </div>
                )}
              </div>

              {/* Saved messages panel */}
              {showSaved && !threadMsg && (
                <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: isMobile ? 280 : 300, background: 'var(--bg2)', borderLeft: '1px solid var(--border)', display: 'flex', flexDirection: 'column', zIndex: 15, boxShadow: '-4px 0 16px rgba(0,0,0,0.3)' }}>
                  <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 6 }}><BookmarkCheck size={14} style={{ color: '#f59e0b' }} /> Saved ({savedMessages.length})</span>
                    <button onClick={() => setShowSaved(false)} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: 2, display: 'flex' }}><X size={14} /></button>
                  </div>
                  <div style={{ flex: 1, overflowY: 'auto', padding: '8px 10px' }}>
                    {savedMessages.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: 20 }}>
                        <Bookmark size={20} style={{ color: 'var(--text3)', margin: '0 auto 8px', display: 'block', opacity: 0.5 }} />
                        <p style={{ fontSize: 12, color: 'var(--text3)', margin: 0 }}>No saved messages yet</p>
                        <p style={{ fontSize: 10, color: 'var(--text3)', margin: '4px 0 0' }}>Click the bookmark icon on any message to save it</p>
                      </div>
                    ) : (
                      [...savedMessages].reverse().map((msg, i) => {
                        const sender = msg.sender || msg.user || {};
                        return (
                          <div key={msg.id || i} style={{ padding: '8px 10px', background: 'var(--bg3)', borderRadius: 8, marginBottom: 6, border: '1px solid var(--border)', borderLeft: '3px solid #f59e0b' }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text)' }}>{sender.first_name || sender.username || 'Unknown'}</span>
                                {msg.channelName && <span style={{ fontSize: 9, color: 'var(--brand)', background: 'rgba(25,118,210,0.08)', padding: '1px 5px', borderRadius: 4 }}>#{msg.channelName}</span>}
                              </div>
                              <button onClick={() => toggleSaveMessage(msg)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: 2, fontSize: 10 }}>
                                <X size={10} />
                              </button>
                            </div>
                            <p style={{ fontSize: 12, color: 'var(--text2)', margin: 0, lineHeight: 1.4 }}>{msg.content}</p>
                            <span style={{ fontSize: 9, color: 'var(--text3)', marginTop: 3, display: 'block' }}>{msg.created_at ? new Date(msg.created_at).toLocaleDateString() : ''}</span>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* Pinned messages panel */}
              {showPinned && !threadMsg && (
                <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: isMobile ? 280 : 300, background: 'var(--bg2)', borderLeft: '1px solid var(--border)', display: 'flex', flexDirection: 'column', zIndex: 15, boxShadow: '-4px 0 16px rgba(0,0,0,0.3)' }}>
                  <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 6 }}><Pin size={14} style={{ color: 'var(--brand)' }} /> Pinned ({messages.filter(m => m.is_pinned).length})</span>
                    <button onClick={() => setShowPinned(false)} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: 2, display: 'flex' }}><X size={14} /></button>
                  </div>
                  <div style={{ flex: 1, overflowY: 'auto', padding: '8px 10px' }}>
                    {messages.filter(m => m.is_pinned).length === 0 ? (
                      <div style={{ textAlign: 'center', padding: 20 }}>
                        <Pin size={20} style={{ color: 'var(--text3)', margin: '0 auto 8px', display: 'block', opacity: 0.5 }} />
                        <p style={{ fontSize: 12, color: 'var(--text3)', margin: 0 }}>No pinned messages yet</p>
                        <p style={{ fontSize: 10, color: 'var(--text3)', margin: '4px 0 0' }}>Click the pin icon on any message to pin it here</p>
                      </div>
                    ) : (
                      [...messages].filter(m => m.is_pinned).reverse().map((msg, i) => {
                        const sender = msg.sender || msg.user || {};
                        return (
                          <div key={msg.id || i} onClick={() => { setShowPinned(false); scrollToMessage(msg.id); }}
                            style={{ padding: '8px 10px', background: 'var(--bg3)', borderRadius: 8, marginBottom: 6, border: '1px solid var(--border)', borderLeft: '3px solid var(--brand)', cursor: 'pointer' }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text)' }}>{sender.first_name || sender.username || 'Unknown'}</span>
                              <button onClick={e => { e.stopPropagation(); handlePinMessage(msg.id); }} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: 2, fontSize: 10 }}>
                                <X size={10} />
                              </button>
                            </div>
                            <p style={{ fontSize: 12, color: 'var(--text2)', margin: 0, lineHeight: 1.4 }}>{msg.content}</p>
                            <span style={{ fontSize: 9, color: 'var(--text3)', marginTop: 3, display: 'block' }}>{msg.created_at ? new Date(msg.created_at).toLocaleDateString() : ''}</span>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* Channel Info / Rules Panel */}
              {showChannelInfo && !threadMsg && activeChannel && !activeChannel.is_dm && (
                <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: isMobile ? 300 : 320, background: 'var(--bg2)', borderLeft: '1px solid var(--border)', display: 'flex', flexDirection: 'column', zIndex: 15, boxShadow: '-4px 0 16px rgba(0,0,0,0.1)' }}>
                  <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Shield size={14} style={{ color: 'var(--brand)' }} /> Channel Info
                    </span>
                    <button onClick={() => setShowChannelInfo(false)} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: 2, display: 'flex' }}><X size={14} /></button>
                  </div>
                  <div style={{ flex: 1, overflowY: 'auto', padding: '12px 14px' }}>
                    <div style={{ marginBottom: 16 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                        <Hash size={18} style={{ color: 'var(--brand)' }} />
                        <h3 style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)', margin: 0 }}>{activeChannel.name}</h3>
                      </div>
                      {!editingRules ? (
                        <>
                          <div style={{ background: 'var(--bg3)', borderRadius: 10, padding: 12, marginBottom: 12 }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Description</span>
                              <button onClick={() => setEditingRules(true)} style={{ background: 'none', border: 'none', color: 'var(--brand)', cursor: 'pointer', padding: 2, display: 'flex', alignItems: 'center', gap: 3, fontSize: 10, fontWeight: 600 }}>
                                <Edit3 size={10} /> Edit
                              </button>
                            </div>
                            <p style={{ fontSize: 12, color: 'var(--text2)', margin: 0, lineHeight: 1.5 }}>
                              {(channelRules[activeChannel.id]?.description || activeChannel.description) || 'No description set'}
                            </p>
                          </div>
                          <div style={{ background: 'var(--bg3)', borderRadius: 10, padding: 12 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                              <FileText size={13} style={{ color: 'var(--brand)' }} />
                              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Channel Rules & Guidelines</span>
                            </div>
                            {channelRules[activeChannel.id]?.rules ? (
                              <div style={{ fontSize: 12, color: 'var(--text2)', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
                                {channelRules[activeChannel.id].rules}
                              </div>
                            ) : (
                              <div style={{ textAlign: 'center', padding: '12px 8px' }}>
                                <Shield size={20} style={{ color: 'var(--text3)', opacity: 0.4, margin: '0 auto 6px', display: 'block' }} />
                                <p style={{ fontSize: 11, color: 'var(--text3)', margin: 0 }}>No rules set for this channel</p>
                                <button onClick={() => setEditingRules(true)}
                                  style={{ marginTop: 8, background: 'var(--brand)', border: 'none', borderRadius: 6, padding: '6px 14px', color: '#fff', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
                                  Add Rules
                                </button>
                              </div>
                            )}
                          </div>
                          {channelRules[activeChannel.id]?.updatedAt && (
                            <p style={{ fontSize: 9, color: 'var(--text3)', marginTop: 8, textAlign: 'right' }}>
                              Last updated {new Date(channelRules[activeChannel.id].updatedAt).toLocaleDateString()}
                            </p>
                          )}
                          {/* Quick actions */}
                          <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 2 }}>
                            {[
                              { icon: Users, label: 'Followers', count: members.length, action: () => { setShowChannelInfo(false); setShowMembers(true); } },
                              { icon: Search, label: 'Find in Channel', action: () => { setShowChannelInfo(false); setShowSearch(true); } },
                              { icon: Reply, label: 'Replies', count: Object.values(replyCounts).reduce((a, b) => a + b, 0), action: () => toast('Thread replies panel') },
                              { icon: Pin, label: 'Pinned Messages', count: messages.filter(m => m.is_pinned).length, action: () => { setShowChannelInfo(false); setShowPinned(true); } },
                              { icon: CheckSquare, label: 'Assigned', action: () => navigate('/tasks') },
                              { icon: Shield, label: 'Settings', action: () => setEditingRules(true) },
                            ].map(item => (
                              <button key={item.label} onClick={item.action}
                                style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', background: 'none', border: 'none', borderRadius: 8, cursor: 'pointer', color: 'var(--text2)', fontSize: 12, fontFamily: 'inherit', width: '100%', textAlign: 'left', transition: 'background 0.12s' }}
                                onMouseEnter={e => e.currentTarget.style.background = 'var(--bg3)'}
                                onMouseLeave={e => e.currentTarget.style.background = 'none'}>
                                <item.icon size={14} style={{ color: 'var(--text3)', flexShrink: 0 }} />
                                <span style={{ flex: 1 }}>{item.label}</span>
                                {item.count != null && <span style={{ fontSize: 10, color: 'var(--text3)', background: 'var(--bg3)', borderRadius: 10, padding: '2px 7px', fontWeight: 600 }}>{item.count}</span>}
                              </button>
                            ))}
                          </div>
                        </>
                      ) : (
                        <div>
                          <label style={{ display: 'block', marginBottom: 10 }}>
                            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', display: 'block', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Description</span>
                            <input value={rulesDescription} onChange={e => setRulesDescription(e.target.value)}
                              placeholder="What is this channel about?"
                              style={{ ...inputStyle, fontSize: 12 }} />
                          </label>
                          <label style={{ display: 'block', marginBottom: 12 }}>
                            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', display: 'block', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Rules & Guidelines</span>
                            <textarea value={rulesText} onChange={e => setRulesText(e.target.value)}
                              placeholder={"1. Be respectful and professional\n2. Stay on topic\n3. No spam or self-promotion\n4. Use threads for long discussions\n5. Search before asking"}
                              rows={8}
                              style={{ ...inputStyle, fontSize: 12, resize: 'vertical', minHeight: 120, lineHeight: 1.5 }} />
                          </label>
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button onClick={saveChannelRules}
                              style={{ flex: 1, background: 'var(--brand)', border: 'none', borderRadius: 8, padding: '8px', color: '#fff', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
                              Save
                            </button>
                            <button onClick={() => setEditingRules(false)}
                              style={{ flex: 1, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px', color: 'var(--text2)', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Members panel — overlay on mobile, side panel on desktop */}
              {showMembers && !threadMsg && (
                <div style={isMobile ? {
                  position: 'absolute', top: 0, right: 0, bottom: 0, width: 260, background: 'var(--bg2)', borderLeft: '1px solid var(--border)', display: 'flex', flexDirection: 'column', zIndex: 10, boxShadow: '-4px 0 16px rgba(0,0,0,0.3)'
                } : {
                  width: 220, borderLeft: '1px solid var(--border)', display: 'flex', flexDirection: 'column', flexShrink: 0, background: 'var(--bg2)'
                }}>
                  <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>Members ({members.length})</span>
                    <button onClick={() => setShowMembers(false)} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: 2, display: 'flex' }}><X size={14} /></button>
                  </div>
                  <div style={{ flex: 1, overflowY: 'auto', padding: '8px 10px' }}>
                    {members.length === 0 ? (
                      <p style={{ fontSize: 12, color: 'var(--text3)', textAlign: 'center', padding: 16 }}>No members found</p>
                    ) : (
                      members.map((m, i) => {
                        const isOnline = onlineIds.has(m.id);
                        const name = m.first_name ? `${m.first_name} ${m.last_name || ''}`.trim() : m.username || m.email;
                        return (
                          <div key={m.id || i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', borderRadius: 6, marginBottom: 2 }}>
                            <div style={{ position: 'relative' }}>
                              <Avatar user={m} size={28} />
                              <div style={{ position: 'absolute', bottom: 0, right: 0, width: 8, height: 8, borderRadius: '50%', background: isOnline ? 'var(--success)' : 'var(--bg3)', border: '2px solid var(--bg2)' }} />
                            </div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</p>
                              <p style={{ fontSize: 10, color: isOnline ? 'var(--success)' : 'var(--text3)', margin: 0 }}>{isOnline ? 'Online' : 'Offline'}</p>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Input */}
            {/* Typing indicator */}
            {!threadMsg && typingUsers.length > 0 && (
              <div style={{ padding: '2px 16px', fontSize: 11, color: 'var(--text3)', fontStyle: 'italic', display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ display: 'inline-flex', gap: 2 }}>
                  <span style={{ width: 4, height: 4, borderRadius: '50%', background: 'var(--brand)', animation: 'typingDot 1.2s infinite', animationDelay: '0s' }} />
                  <span style={{ width: 4, height: 4, borderRadius: '50%', background: 'var(--brand)', animation: 'typingDot 1.2s infinite', animationDelay: '0.2s' }} />
                  <span style={{ width: 4, height: 4, borderRadius: '50%', background: 'var(--brand)', animation: 'typingDot 1.2s infinite', animationDelay: '0.4s' }} />
                </span>
                {typingUsers.map(u => u.name).join(', ')} {typingUsers.length === 1 ? 'is' : 'are'} typing...
              </div>
            )}
            {!threadMsg ? (
              <div style={{ borderTop: '1px solid var(--border)' }}>
                {/* Message / Post / Ask tabs */}
                {activeChannel && (
                  <div style={{ display: 'flex', gap: 0, padding: '0 16px', borderBottom: '1px solid var(--border)' }}>
                    {[
                      { key: 'message', icon: PenLine, label: 'Message' },
                      { key: 'post', icon: FileText, label: 'Post' },
                      { key: 'ask', icon: HelpCircle, label: 'Ask' },
                    ].map(tab => (
                      <button key={tab.key} onClick={() => setInputMode(tab.key)}
                        style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '8px 14px', background: 'none', border: 'none', borderBottom: inputMode === tab.key ? '2px solid #1976D2' : '2px solid transparent', color: inputMode === tab.key ? '#1976D2' : 'var(--text3)', fontSize: 12, fontWeight: inputMode === tab.key ? 700 : 500, cursor: 'pointer', fontFamily: 'inherit', transition: 'all 0.15s' }}
                        onMouseEnter={e => { if (inputMode !== tab.key) e.currentTarget.style.color = 'var(--text2)'; }}
                        onMouseLeave={e => { if (inputMode !== tab.key) e.currentTarget.style.color = 'var(--text3)'; }}>
                        <tab.icon size={13} />
                        {tab.label}
                      </button>
                    ))}
                  </div>
                )}
                <form onSubmit={inputMode === 'ask' ? (e) => { e.preventDefault(); if (!newMsg.trim()) return; navigate('/ai', { state: { question: newMsg.trim(), from: `#${activeChannel?.name}` } }); setNewMsg(''); toast.success('Question sent to AI Assistant'); } : handleSend} style={{ padding: isMobile ? '8px 10px' : '10px 16px', display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input type="file" ref={fileInputRef} onChange={handleFileSelect} style={{ display: 'none' }} />
                  <button type="button" onClick={() => fileInputRef.current?.click()} disabled={!activeChannel} title="Attach file" style={{ background: 'none', border: 'none', color: activeChannel ? 'var(--text3)' : 'var(--text3)', cursor: activeChannel ? 'pointer' : 'default', padding: '4px', display: 'flex', alignItems: 'center', flexShrink: 0, opacity: activeChannel ? 1 : 0.5 }}
                    onMouseEnter={e => { if (activeChannel) e.currentTarget.style.color = 'var(--brand)'; }}
                    onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                    <Paperclip size={isMobile ? 18 : 16} />
                  </button>
                  <div style={{ position: 'relative', flexShrink: 0 }}>
                    <button type="button" onClick={() => { if (activeChannel) setShowInputEmoji(v => !v); }} disabled={!activeChannel} title="Add emoji" style={{ background: 'none', border: 'none', color: showInputEmoji ? 'var(--brand)' : 'var(--text3)', cursor: activeChannel ? 'pointer' : 'default', padding: '4px', display: 'flex', alignItems: 'center', opacity: activeChannel ? 1 : 0.5 }}
                      onMouseEnter={e => { if (activeChannel && !showInputEmoji) e.currentTarget.style.color = 'var(--brand)'; }}
                      onMouseLeave={e => { if (!showInputEmoji) e.currentTarget.style.color = 'var(--text3)'; }}>
                      <Smile size={isMobile ? 18 : 16} />
                    </button>
                    {showInputEmoji && (
                      <EmojiPicker
                        position="top-left"
                        onSelect={(emoji) => { setNewMsg(prev => prev + emoji); setShowInputEmoji(false); }}
                        onClose={() => setShowInputEmoji(false)}
                      />
                    )}
                  </div>
                  {inputMode === 'post' ? (
                    <textarea value={newMsg} onChange={handleInputChange}
                      placeholder={activeChannel ? `Write a post in #${activeChannel.name}...` : 'Select a channel'}
                      disabled={!activeChannel || sending}
                      rows={3}
                      style={{ ...inputStyle, flex: 1, opacity: activeChannel ? 1 : 0.5, fontSize: isMobile ? 15 : 13, padding: isMobile ? '10px 12px' : '8px 12px', resize: 'vertical', minHeight: 60 }}
                    />
                  ) : (
                    <input value={newMsg} onChange={handleInputChange} onKeyDown={handleKeyDown}
                      placeholder={activeChannel ? (inputMode === 'ask' ? `Ask AI a question about #${activeChannel.name}...` : `Message #${activeChannel.name}...`) : 'Select a channel'}
                      disabled={!activeChannel || sending}
                      style={{ ...inputStyle, flex: 1, opacity: activeChannel ? 1 : 0.5, fontSize: isMobile ? 15 : 13, padding: isMobile ? '10px 12px' : '8px 12px' }}
                      inputMode="text" autoComplete="off" />
                  )}
                  <button type="submit" disabled={!newMsg.trim() || !activeChannel || sending}
                    style={{ background: newMsg.trim() && activeChannel ? (inputMode === 'ask' ? '#7c3aed' : 'var(--brand)') : 'var(--bg3)', border: 'none', borderRadius: 8, padding: isMobile ? '10px' : '8px 12px', color: newMsg.trim() && activeChannel ? '#fff' : 'var(--text3)', cursor: newMsg.trim() && activeChannel ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, fontSize: 12, fontWeight: 600, flexShrink: 0 }}>
                    {sending ? <LoadingSpinner size={14} /> : inputMode === 'ask' ? <Bot size={isMobile ? 18 : 15} /> : <Send size={isMobile ? 18 : 15} />}
                    {!isMobile && (sending ? 'Sending...' : inputMode === 'post' ? 'Post' : inputMode === 'ask' ? 'Ask AI' : 'Send')}
                  </button>
                </form>
              </div>
            ) : (
              <form onSubmit={handleThreadReply} style={{ padding: isMobile ? '8px 10px' : '10px 16px', borderTop: '1px solid var(--border)', display: 'flex', gap: 8, alignItems: 'center' }}>
                <input value={threadReply} onChange={e => setThreadReply(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleThreadReply(e); } }}
                  placeholder="Reply to thread..." autoFocus
                  style={{ ...inputStyle, flex: 1, fontSize: isMobile ? 15 : 13, padding: isMobile ? '10px 12px' : '8px 12px' }}
                  inputMode="text" autoComplete="off" />
                <button type="submit" disabled={!threadReply.trim() || sendingReply}
                  style={{ background: threadReply.trim() ? 'var(--brand)' : 'var(--bg3)', border: 'none', borderRadius: 8, padding: isMobile ? '10px' : '8px 12px', color: threadReply.trim() ? '#fff' : 'var(--text3)', cursor: threadReply.trim() ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, fontSize: 12, fontWeight: 600, flexShrink: 0 }}>
                  {sendingReply ? <LoadingSpinner size={14} /> : <Send size={isMobile ? 18 : 15} />}
                  {!isMobile && 'Reply'}
                </button>
              </form>
            )}
          </div>
        )}
      </div>

      {/* Create channel modal */}
      {showCreateModal && (
        <div onClick={() => setShowCreateModal(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div onClick={e => e.stopPropagation()} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: isMobile ? 16 : 24, width: 360, maxWidth: '90vw' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', margin: 0 }}>Create Channel</h3>
              <button onClick={() => setShowCreateModal(false)} style={{ background: 'transparent', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: 4 }}><X size={18} /></button>
            </div>
            <form onSubmit={handleCreateChannel}>
              <label style={{ display: 'block', marginBottom: 12 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)', display: 'block', marginBottom: 4 }}>Name</span>
                <input value={createName} onChange={e => setCreateName(e.target.value)} placeholder="e.g. general" autoFocus style={{ ...inputStyle, fontSize: isMobile ? 15 : 13 }} />
              </label>
              <label style={{ display: 'block', marginBottom: 12 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)', display: 'block', marginBottom: 4 }}>Type</span>
                <select value={createType} onChange={e => setCreateType(e.target.value)} style={{ ...inputStyle, fontSize: isMobile ? 15 : 13 }}>
                  <option value="group">Group</option>
                  <option value="workspace">Workspace</option>
                </select>
              </label>
              <label style={{ display: 'block', marginBottom: 16 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)', display: 'block', marginBottom: 4 }}>Description <span style={{ fontWeight: 400, color: 'var(--text3)' }}>(optional)</span></span>
                <input placeholder="What is this channel about?" style={{ ...inputStyle, fontSize: isMobile ? 15 : 13 }} />
              </label>
              <button type="submit" disabled={!createName.trim() || creating}
                style={{ width: '100%', background: createName.trim() ? 'var(--brand)' : 'var(--bg3)', border: 'none', borderRadius: 8, padding: '10px', color: createName.trim() ? '#fff' : 'var(--text3)', fontSize: 13, fontWeight: 600, cursor: createName.trim() ? 'pointer' : 'default', fontFamily: 'inherit' }}>
                {creating ? 'Creating...' : 'Create Channel'}
              </button>
            </form>
          </div>
        </div>
      )}
      <style>{`@keyframes typingDot { 0%, 60%, 100% { opacity: 0.3; transform: translateY(0); } 30% { opacity: 1; transform: translateY(-3px); } }`}</style>
    </div>
  );
}
