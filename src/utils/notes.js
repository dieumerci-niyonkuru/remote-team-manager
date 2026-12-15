import { Briefcase, CalendarCheck, FileText, Lightbulb, ListTodo, NotebookPen, RefreshCw } from 'lucide-react';
import { CHECK_ITEM, plainText } from '../components/notes/Markdown';

// Shared helpers for the Notepad page and the dashboard notes card.

const longDate = (d = new Date()) => d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const shortDate = (d = new Date()) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

// "{cursor}" marks where the caret goes when the note opens.
export const NOTE_TEMPLATES = [
  {
    key: 'blank', label: 'Blank note', desc: 'Start from an empty page', Icon: FileText,
    build: () => ({ title: '', content: '' }),
  },
  {
    key: 'meeting', label: 'Meeting notes', desc: 'Agenda, decisions and action items', Icon: NotebookPen,
    build: () => ({
      title: `Meeting notes · ${shortDate()}`,
      content: `**Date:** ${longDate()}\n**People:** {cursor}\n\n## Agenda\n- \n\n## Notes\n\n\n## Decisions\n- \n\n## Action items\n- [ ] `,
      tags: ['meeting'],
    }),
  },
  {
    key: 'todo', label: 'To-do list', desc: 'A checklist you can tick off', Icon: ListTodo,
    build: () => ({ title: 'To-do', content: '- [ ] {cursor}\n- [ ] \n- [ ] ' }),
  },
  {
    key: 'daily', label: 'Daily plan', desc: 'Your top three and the rest', Icon: CalendarCheck,
    build: () => ({
      title: `Plan for ${longDate()}`,
      content: '## Top three today\n1. {cursor}\n2. \n3. \n\n## Also on my list\n- [ ] \n\n## Notes\n',
      tags: ['plan'],
    }),
  },
  {
    key: 'brief', label: 'Project brief', desc: 'Goal, scope, milestones and risks', Icon: Briefcase,
    build: () => ({
      title: 'Project brief',
      content: '## Goal\n{cursor}\n\n## Scope\n- In: \n- Out: \n\n## Milestones\n| Milestone | Owner | Due |\n| --- | --- | --- |\n|  |  |  |\n\n## Risks\n- ',
      tags: ['project'],
    }),
  },
  {
    key: 'ideas', label: 'Brainstorm', desc: 'A question, ideas and a next step', Icon: Lightbulb,
    build: () => ({ title: 'Ideas', content: '## The question\n{cursor}\n\n## Ideas\n- \n\n## Next step\n- [ ] ' }),
  },
  {
    key: 'retro', label: 'Retrospective', desc: 'What went well, what to change', Icon: RefreshCw,
    build: () => ({
      title: `Retro · ${shortDate()}`,
      content: '## What went well\n- {cursor}\n\n## What could be better\n- \n\n## What we’ll try next\n- [ ] ',
      tags: ['retro'],
    }),
  },
];

export function noteTitle(note) {
  if (note?.title?.trim()) return note.title.trim();
  const first = plainText(note?.content).split('\n').map(l => l.trim()).find(Boolean);
  return first ? first.slice(0, 80) : 'Untitled note';
}

export function noteSnippet(note, max = 140) {
  const lines = plainText(note?.content).split('\n').map(l => l.trim()).filter(Boolean);
  if (!note?.title?.trim()) lines.shift(); // the first line is already the title
  const text = lines.join(' · ');
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function wordCount(source) {
  return plainText(source).split(/\s+/).filter(Boolean).length;
}

// Unticked "- [ ] item" lines, for turning into tasks.
export function openChecklistItems(source) {
  const out = [];
  String(source || '').split('\n').forEach((line, i) => {
    const m = CHECK_ITEM.exec(line);
    const text = m ? plainText(m[5]).trim() : '';
    if (m && m[3] === ' ' && text) out.push({ line: i, text });
  });
  return out;
}

export function timeAgo(value, now = Date.now()) {
  if (!value) return '';
  const date = new Date(value);
  const s = Math.max(0, (now - date.getTime()) / 1000);
  if (s < 45) return 'just now';
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min ago`;
  if (s < 86400) { const h = Math.round(s / 3600); return `${h} hour${h === 1 ? '' : 's'} ago`; }
  const days = Math.floor(s / 86400);
  if (days < 2) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  const thisYear = date.getFullYear() === new Date(now).getFullYear();
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(thisYear ? {} : { year: 'numeric' }) });
}

export function fullDate(value) {
  return value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '';
}

export function downloadNote(note) {
  const title = note.title?.trim();
  const body = title ? `# ${title}\n\n${note.content || ''}` : (note.content || '');
  const name = (title || noteTitle(note)).replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'note';
  const url = URL.createObjectURL(new Blob([body], { type: 'text/markdown;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}.md`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// The old dashboard "Quick Notes" kept notes only in this browser. These
// let people move them into their Notepad, where they're saved for good.
const OLD_KEY = 'rtm-quick-notes';

export function browserOnlyNotes() {
  try {
    const list = JSON.parse(localStorage.getItem(OLD_KEY) || '[]');
    return Array.isArray(list) ? list.filter(n => typeof n?.text === 'string' && n.text.trim()) : [];
  } catch {
    return [];
  }
}

export function keepBrowserOnlyNotes(list) {
  try {
    if (list.length) localStorage.setItem(OLD_KEY, JSON.stringify(list));
    else localStorage.removeItem(OLD_KEY);
  } catch { /* storage unavailable */ }
}

export function browserNoteToNote(old) {
  const text = old.text.trim();
  const [first, ...rest] = text.split('\n');
  const heading = first.replace(/^#+\s*/, '').trim();
  if (heading.length <= 120) return { title: heading, content: rest.join('\n').trim(), is_pinned: !!old.pinned };
  return { title: '', content: text, is_pinned: !!old.pinned };
}
