import {
  CheckSquare, FolderKanban, Users, StickyNote, BookOpen, FileText, MessageSquare, Hash,
  LayoutGrid, User, Lock, Bell, Palette, Settings, HelpCircle, Trash2,
} from 'lucide-react';
import { format, isPast, isToday, isTomorrow } from 'date-fns';
import { NAV_SECTIONS } from '../components/layout/navConfig';
import { timeAgo } from './notes';

// The kinds of things search finds, in the order they're listed.
export const RESULT_TYPES = [
  { key: 'tasks', type: 'task', label: 'Tasks', one: 'Task', Icon: CheckSquare },
  { key: 'projects', type: 'project', label: 'Projects', one: 'Project', Icon: FolderKanban },
  { key: 'people', type: 'person', label: 'People', one: 'Person', Icon: Users },
  { key: 'notes', type: 'note', label: 'Notes', one: 'Note', Icon: StickyNote },
  { key: 'wiki', type: 'wiki', label: 'Wiki', one: 'Wiki page', Icon: BookOpen },
  { key: 'files', type: 'file', label: 'Files', one: 'File', Icon: FileText },
  { key: 'messages', type: 'message', label: 'Messages', one: 'Message', Icon: MessageSquare },
  { key: 'channels', type: 'channel', label: 'Channels', one: 'Channel', Icon: Hash },
];
export const TYPE_INFO = Object.fromEntries(RESULT_TYPES.map(t => [t.type, t]));
TYPE_INFO.page = { key: 'pages', type: 'page', label: 'Pages', one: 'Page', Icon: LayoutGrid };

// Small words that don't help find anything ("where is the budget" → "budget").
const STOP = new Set(`a an the and or of to in on at for with from by about is are was were be do does did
have has i me my we our you your it its this that these those there here what which who where when why how
can could should would will show find search list give get tell open see look please`.split(/\s+/));

export const searchWords = (q) => {
  const all = (q || '').toLowerCase().split(/[^\p{L}\p{N}'-]+/u).filter(Boolean);
  const kept = all.filter(w => !STOP.has(w));
  return (kept.length ? kept : all).slice(0, 6);
};

// Questions go to the AI helper first; short keyword searches don't.
export const looksLikeQuestion = (q) => {
  const text = (q || '').trim();
  if (!text) return false;
  return text.endsWith('?')
    || /^(who|what|whats|what's|where|when|why|how|which|can|could|should|is|are|do|does|did|show|find|list|tell|give|any)\b/i.test(text)
    || text.split(/\s+/).length >= 5;
};

// Every sidebar page, plus settings tabs and a few pages that live elsewhere.
const EXTRA_PAGES = [
  { to: '/trash', label: 'Trash', desc: 'Restore deleted projects, tasks, wiki pages and notes', Icon: Trash2, words: 'deleted delete restore recycle bin undo removed' },
  { to: '/settings?tab=profile', label: 'Profile settings', desc: 'Your name, photo and bio', Icon: User, words: 'account photo avatar picture name bio' },
  { to: '/settings?tab=security', label: 'Password and security', desc: 'Change your password', Icon: Lock, words: 'password login sign in' },
  { to: '/settings?tab=notifications', label: 'Notification settings', desc: 'Choose what you’re told about', Icon: Bell, words: 'alerts email notify' },
  { to: '/settings?tab=appearance', label: 'Appearance', desc: 'Light or dark theme', Icon: Palette, words: 'theme dark light mode colors' },
  { to: '/settings?tab=workspace', label: 'Workspace settings', desc: 'Name and details of this workspace', Icon: Settings, words: 'workspace settings' },
  { to: '/notifications', label: 'Notifications', desc: 'Everything you were told about', Icon: Bell, words: 'alerts inbox' },
  { to: '/help', label: 'Help', desc: 'Guides and answers', Icon: HelpCircle, words: 'support faq guide' },
];

export const PAGES = [
  ...NAV_SECTIONS.flatMap(s => s.links.map(l => ({ to: l.to, label: l.label, desc: l.desc || '', Icon: l.icon, section: s.title }))),
  ...EXTRA_PAGES,
].filter((p, i, all) => all.findIndex(x => x.to === p.to) === i);

export const pageByPath = (to) => PAGES.find(p => p.to === to);

// Pages whose name or description has every search word.
export function matchPages(q, limit = 4) {
  const words = searchWords(q);
  if (!words.length) return [];
  const scored = [];
  for (const p of PAGES) {
    const label = p.label.toLowerCase();
    const rest = `${p.desc} ${p.words || ''} ${p.section || ''}`.toLowerCase();
    let score = 0;
    for (const w of words) {
      if (label.startsWith(w)) score += 5;
      else if (label.includes(w)) score += 3;
      else if (rest.includes(w)) score += 1;
      else { score = 0; break; }
    }
    if (score) scored.push({ p, score });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map(x => x.p);
}

// What the AI helper may point at (the server checks these too).
export const pagesForAI = () => PAGES.map(p => ({ to: p.to, label: p.label, desc: p.desc }));

// The grey line under a result's title.
export function itemDetail(item) {
  const bits = [];
  if (item.type === 'task') {
    if (item.subtitle) bits.push(item.subtitle);
    if (item.status_label) bits.push(item.status_label);
    if (item.due_date && item.status !== 'done') {
      const due = new Date(item.due_date);
      if (isToday(due)) bits.push('Due today');
      else if (isTomorrow(due)) bits.push('Due tomorrow');
      else if (isPast(due)) bits.push(`Overdue since ${format(due, 'd MMM')}`);
      else bits.push(`Due ${format(due, 'EEE d MMM')}`);
    }
    bits.push(item.assignee_name || 'Not assigned');
  } else {
    if (item.subtitle) bits.push(item.subtitle);
    const when = item.created_at || item.updated_at || item.uploaded_at;
    if (when) bits.push(timeAgo(when));
  }
  if (item.workspace_name && item.showWorkspace) bits.push(item.workspace_name);
  return bits.join(' · ');
}

export const isOverdue = (item) => item.type === 'task' && item.status !== 'done' && item.due_date
  && isPast(new Date(item.due_date)) && !isToday(new Date(item.due_date));

// ── Recent searches and recently opened results (this browser only) ──
const RECENT_Q = 'rtm-recent-searches';
const RECENT_ITEMS = 'rtm-recent-opened';
const read = (key) => { try { const v = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const write = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* storage full or blocked */ } };

export const recentSearches = () => read(RECENT_Q).filter(x => typeof x === 'string');
export const rememberSearch = (q) => {
  const text = (q || '').trim();
  if (text.length < 2) return;
  write(RECENT_Q, [text, ...recentSearches().filter(s => s.toLowerCase() !== text.toLowerCase())].slice(0, 8));
};
export const forgetSearch = (q) => write(RECENT_Q, recentSearches().filter(s => s !== q));
export const clearSearches = () => write(RECENT_Q, []);

export const recentItems = () => read(RECENT_ITEMS).filter(x => x && x.url && x.title);
export const rememberItem = (item) => {
  const keep = { type: item.type, id: item.id, title: item.title, subtitle: item.subtitle || '', url: item.url, workspace_id: item.workspace_id };
  write(RECENT_ITEMS, [keep, ...recentItems().filter(x => !(x.type === keep.type && x.id === keep.id))].slice(0, 8));
};
export const clearRecentItems = () => write(RECENT_ITEMS, []);

// "Ctrl+" on Windows and Linux, "⌘" on a Mac.
export const MOD_KEY = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '') ? '⌘' : 'Ctrl+';

// Opens the quick search box from anywhere (the top bar button uses this).
export const openQuickSearch = (q = '') => window.dispatchEvent(new CustomEvent('rtm:open-search', { detail: { q } }));
