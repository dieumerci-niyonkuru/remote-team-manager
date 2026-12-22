// Trash: what was deleted in this workspace, kept for 30 days so it can come
// back. Projects, tasks and wiki pages come from /api/trash/ (the person who
// deleted something, or an owner or admin, can restore it or delete it for
// good); your own deleted notes come from the notes trash, because notes are
// private. After 30 days the server deletes things for good by itself.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertTriangle, BookOpen, CheckSquare, Clock, FolderKanban, RefreshCw, RotateCcw, Search, StickyNote, Trash2, Users, X,
} from 'lucide-react';
import { useStore } from '../store';
import { notes as notesApi, trash as trashApi, unwrapData } from '../services/api';
import { Modal } from '../components/common/Modal';
import { fullDate, noteSnippet, noteTitle, timeAgo } from '../utils/notes';

const BLUE = '#1976D2';
const DARK = '#0D47A1';
const SOFT = 'rgba(25,118,210,0.08)';
const SOFT_2 = 'rgba(25,118,210,0.14)';
const RED = '#C62828';
const DAYS = 30;
const DAY_MS = 86400000;
const SOON = 3; // days left when the countdown turns red

const KINDS = {
  project: { label: 'Project', many: 'Projects', Icon: FolderKanban, link: id => `/projects?project=${id}` },
  task: { label: 'Task', many: 'Tasks', Icon: CheckSquare, link: id => `/tasks?task=${id}` },
  wiki: { label: 'Wiki page', many: 'Wiki pages', Icon: BookOpen, link: id => `/wiki?article=${id}` },
  note: { label: 'Note', many: 'Notes', Icon: StickyNote, link: id => `/notepad?note=${id}` },
};
const FILTERS = ['all', 'project', 'task', 'wiki', 'note'];
const ARRANGERS = new Set(['owner', 'manager']);

const errText = (err, fallback) => {
  const d = err?.response?.data;
  if (typeof d?.detail === 'string') return d.detail;
  if (typeof d?.error === 'string') return d.error;
  return err?.friendlyMessage || fallback;
};

// Whole days until something is deleted for good: 30 on the day it's
// deleted, 1 on its last day.
const daysLeftOf = (trashedAt, now) => Math.max(0, Math.ceil((new Date(trashedAt).getTime() + DAYS * DAY_MS - now) / DAY_MS));

const fromNote = note => ({
  key: `note-${note.id}`,
  kind: 'note',
  id: note.id,
  title: noteTitle(note),
  detail: noteSnippet(note, 90),
  trashed_at: note.trashed_at,
  trashed_by: null,
  mine: true,
  can_restore: true,
  can_delete: true,
  blocked: '',
});

const CSS = `
.tr-page { padding: clamp(16px, 2.4vw, 28px); max-width: 1100px; margin: 0 auto; }
.tr-btn { display: inline-flex; align-items: center; justify-content: center; gap: 7px; height: 40px; padding: 0 16px; border-radius: 10px; border: none; background: ${BLUE}; color: #fff; font-size: 13.5px; font-weight: 700; font-family: inherit; cursor: pointer; white-space: nowrap; }
.tr-btn:hover:not(:disabled) { background: #1565C0; }
.tr-btn.ghost { background: var(--bg2); color: var(--text); border: 1px solid var(--border); }
.tr-btn.ghost:hover:not(:disabled) { background: var(--bg3); }
.tr-btn.danger { background: var(--bg2); color: ${RED}; border: 1px solid rgba(198,40,40,0.35); }
.tr-btn.danger:hover:not(:disabled) { background: rgba(198,40,40,0.06); }
.tr-btn.solid-danger { background: ${RED}; color: #fff; }
.tr-btn.solid-danger:hover:not(:disabled) { background: #B71C1C; }
.tr-btn.small { height: 34px; padding: 0 12px; font-size: 13px; }
.tr-btn:disabled { opacity: 0.6; cursor: default; }
.tr-btn:focus-visible, .tr-seg button:focus-visible { outline: 2px solid ${BLUE}; outline-offset: 2px; }
.tr-why { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-top: 18px; }
.tr-why > div { display: flex; gap: 10px; align-items: flex-start; border: 1px solid var(--border); border-radius: 14px; background: var(--bg2); padding: 12px 14px; font-size: 13px; color: var(--text2); line-height: 1.45; }
.tr-why b { display: block; color: var(--text); font-size: 13.5px; margin-bottom: 2px; }
.tr-why svg { flex-shrink: 0; color: ${BLUE}; margin-top: 2px; }
.tr-tools { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; margin: 18px 0 14px; }
.tr-search { flex: 1; min-width: 220px; display: flex; align-items: center; gap: 8px; padding: 0 12px; height: 40px; border-radius: 10px; border: 1px solid var(--border); background: var(--bg2); }
.tr-search:focus-within { border-color: ${BLUE}; }
.tr-search input { flex: 1; min-width: 0; border: none; outline: none; background: transparent; color: var(--text); font-size: 13.5px; font-family: inherit; }
.tr-seg { display: inline-flex; flex-wrap: wrap; padding: 3px; border-radius: 10px; background: var(--bg3); gap: 2px; }
.tr-seg button { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 12px; border-radius: 8px; border: none; background: transparent; color: var(--text2); font-size: 13px; font-weight: 700; font-family: inherit; cursor: pointer; }
.tr-seg button.on { background: var(--bg2); color: ${DARK}; box-shadow: 0 1px 3px rgba(13,71,161,0.15); }
.tr-seg button i { font-style: normal; font-size: 11.5px; font-weight: 700; color: var(--text3); }
.tr-seg button.on i { color: ${BLUE}; }
.tr-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.tr-row { display: flex; align-items: center; gap: 14px; border: 1px solid var(--border); border-radius: 14px; background: var(--bg2); padding: 14px 16px; }
.tr-row:hover { border-color: rgba(25,118,210,0.35); }
.tr-icon { width: 40px; height: 40px; border-radius: 10px; background: ${SOFT_2}; color: ${DARK}; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
.tr-main { flex: 1; min-width: 0; }
.tr-title { font-size: 14.5px; font-weight: 700; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tr-meta { margin-top: 3px; font-size: 12.5px; color: var(--text3); display: flex; flex-wrap: wrap; gap: 4px 10px; }
.tr-meta span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
.tr-chip { display: inline-flex; align-items: center; gap: 4px; font-size: 11.5px; font-weight: 700; color: ${DARK}; background: ${SOFT_2}; padding: 2px 8px; border-radius: 20px; white-space: nowrap; }
.tr-chip.soon { color: ${RED}; background: rgba(198,40,40,0.08); }
.tr-side { display: flex; align-items: center; gap: 8px; flex-shrink: 0; flex-wrap: wrap; justify-content: flex-end; }
.tr-note { font-size: 12.5px; color: var(--text3); max-width: 240px; text-align: right; line-height: 1.4; }
.tr-empty { text-align: center; border: 1px dashed var(--border); border-radius: 16px; background: var(--bg2); padding: 48px 20px; color: var(--text2); }
.tr-skel { height: 70px; border-radius: 14px; background: linear-gradient(90deg, var(--bg2), var(--bg3), var(--bg2)); background-size: 200% 100%; animation: tr-shine 1.2s ease-in-out infinite; border: 1px solid var(--border); }
@keyframes tr-shine { from { background-position: 200% 0; } to { background-position: -200% 0; } }
@media (prefers-reduced-motion: reduce) { .tr-skel { animation: none; } }
@media (max-width: 860px) {
  .tr-why { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; padding-bottom: 4px; }
  .tr-why > div { flex: 0 0 min(80%, 320px); scroll-snap-align: start; }
}
@media (max-width: 640px) {
  .tr-row { flex-wrap: wrap; align-items: flex-start; }
  .tr-main { flex-basis: calc(100% - 54px); }
  .tr-side { width: 100%; justify-content: flex-start; padding-left: 54px; }
  .tr-note { text-align: left; max-width: none; }
  .tr-seg button span { display: none; }
}
`;

export default function Trash() {
  const navigate = useNavigate();
  const { activeWorkspace, user } = useStore();
  const wid = activeWorkspace?.id;
  const isArranger = ARRANGERS.has(activeWorkspace?.role);

  const [items, setItems] = useState([]);
  const [notesMissing, setNotesMissing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState('all');
  const [words, setWords] = useState('');
  const [busy, setBusy] = useState(''); // key of the row being restored or deleted
  const [confirm, setConfirm] = useState(null); // an item to delete for good, or 'all'
  const [emptying, setEmptying] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async ({ quiet = false } = {}) => {
    if (!wid) return;
    if (!quiet) setLoading(true);
    setFailed(false);
    const [shared, own] = await Promise.allSettled([
      trashApi.list(wid),
      notesApi.list(wid, { scope: 'trash' }),
    ]);
    const next = [];
    if (shared.status === 'fulfilled') {
      const list = unwrapData(shared.value);
      (Array.isArray(list) ? list : []).forEach(it => next.push({ ...it, key: `${it.kind}-${it.id}`, mine: it.trashed_by?.id === user?.id }));
    } else {
      setFailed(true);
    }
    if (own.status === 'fulfilled') {
      const list = unwrapData(own.value);
      (Array.isArray(list) ? list : []).forEach(n => next.push(fromNote(n)));
      setNotesMissing(false);
    } else {
      setNotesMissing(true);
    }
    next.sort((a, b) => new Date(b.trashed_at) - new Date(a.trashed_at));
    setItems(next);
    setNow(Date.now());
    setLoading(false);
  }, [wid, user?.id]);

  useEffect(() => { setItems([]); setFilter('all'); setWords(''); load(); }, [load]);

  // Keep "2 days left" and "5 min ago" true while the page stays open.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);

  const counts = useMemo(() => {
    const c = { all: items.length, project: 0, task: 0, wiki: 0, note: 0 };
    items.forEach(it => { c[it.kind] = (c[it.kind] || 0) + 1; });
    return c;
  }, [items]);

  const shown = useMemo(() => {
    const q = words.trim().toLowerCase();
    return items.filter(it => (filter === 'all' || it.kind === filter)
      && (!q || `${it.title} ${it.detail || ''} ${it.trashed_by?.name || ''}`.toLowerCase().includes(q)));
  }, [items, filter, words]);

  const deletable = useMemo(() => items.filter(it => it.can_delete), [items]);

  const openItem = (it) => navigate(KINDS[it.kind].link(it.id));

  const restore = async (it) => {
    setBusy(it.key);
    try {
      if (it.kind === 'note') await notesApi.restore(it.id);
      else await trashApi.restore(wid, it.kind, it.id);
      setItems(prev => prev.filter(x => x.key !== it.key));
      toast.success(t => (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
          Restored “{it.title.length > 40 ? `${it.title.slice(0, 39)}…` : it.title}”.
          <button type="button" onClick={() => { toast.dismiss(t.id); openItem(it); }}
            style={{ border: 'none', background: 'none', color: BLUE, fontWeight: 800, cursor: 'pointer', padding: 0, fontFamily: 'inherit', fontSize: 'inherit' }}>
            Open
          </button>
        </span>
      ), { duration: 6000 });
      // A restored project can make its deleted tasks restorable again.
      if (it.kind === 'project') load({ quiet: true });
    } catch (err) {
      toast.error(errText(err, 'Couldn’t restore it. Try again.'));
      load({ quiet: true });
    } finally {
      setBusy('');
    }
  };

  const deleteForGood = async (it) => {
    setBusy(it.key);
    try {
      if (it.kind === 'note') await notesApi.remove(it.id);
      else await trashApi.remove(wid, it.kind, it.id);
      setItems(prev => prev.filter(x => x.key !== it.key && !(it.kind === 'project' && x.kind === 'task' && x.project_id === it.id)));
      setConfirm(null);
      toast.success('Deleted for good.');
    } catch (err) {
      toast.error(errText(err, 'Couldn’t delete it. Try again.'));
      load({ quiet: true });
    } finally {
      setBusy('');
    }
  };

  const emptyTrash = async () => {
    setEmptying(true);
    const hasShared = deletable.some(it => it.kind !== 'note');
    const hasNotes = deletable.some(it => it.kind === 'note');
    const results = await Promise.allSettled([
      hasShared ? trashApi.empty(wid) : Promise.resolve(null),
      hasNotes ? notesApi.emptyTrash(wid) : Promise.resolve(null),
    ]);
    setEmptying(false);
    setConfirm(null);
    if (results.some(r => r.status === 'rejected')) {
      toast.error(errText(results.find(r => r.status === 'rejected').reason, 'Some things couldn’t be deleted. Try again.'));
    } else {
      toast.success('Trash emptied.');
    }
    load({ quiet: true });
  };

  if (!wid) {
    return (
      <div className="tr-page">
        <style>{CSS}</style>
        <h1 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text)' }}>Trash</h1>
        <p style={{ color: 'var(--text2)' }}>Choose or create a workspace to see its Trash.</p>
      </div>
    );
  }

  const leftOut = items.length - deletable.length;
  const confirmItem = confirm && confirm !== 'all' ? confirm : null;

  return (
    <div className="tr-page" data-trash-page>
      <style>{CSS}</style>

      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 240 }}>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ width: 38, height: 38, borderRadius: 10, background: SOFT_2, color: DARK, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Trash2 size={20} /></span>
            Trash
          </h1>
          <p style={{ margin: '8px 0 0', color: 'var(--text2)', fontSize: 14, lineHeight: 1.5, maxWidth: 680 }}>
            Things deleted in {activeWorkspace?.name || 'this workspace'} wait here for {DAYS} days, so a slip of the mouse is never final. Restore what you need; after {DAYS} days the rest is deleted for good.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="tr-btn ghost" onClick={() => load()} title="Refresh" aria-label="Refresh the Trash"><RefreshCw size={15} /></button>
          {deletable.length > 0 && (
            <button type="button" className="tr-btn danger" onClick={() => setConfirm('all')} disabled={loading} data-trash-empty>
              <Trash2 size={15} /> Empty trash
            </button>
          )}
        </div>
      </div>

      <div className="tr-why" data-trash-why>
        <div><RotateCcw size={16} /><span><b>Bring it back</b>Restore puts it back where it was, with its comments, files and history.</span></div>
        <div><Clock size={16} /><span><b>{DAYS} days to decide</b>Each item shows how long is left before it’s deleted for good.</span></div>
        <div><Users size={16} /><span><b>Who can restore</b>{isArranger ? 'As an owner or admin, you can restore or delete anything here.' : 'The person who deleted something, or an owner or admin. Your own deleted notes are only seen by you.'}</span></div>
      </div>

      <div className="tr-tools">
        <label className="tr-search">
          <Search size={15} style={{ color: 'var(--text3)', flexShrink: 0 }} />
          <input value={words} onChange={e => setWords(e.target.value)} placeholder="Search the Trash" aria-label="Search the Trash" data-trash-search />
          {words && <button type="button" onClick={() => setWords('')} aria-label="Clear search" style={{ border: 'none', background: 'none', color: 'var(--text3)', cursor: 'pointer', display: 'flex', padding: 2 }}><X size={14} /></button>}
        </label>
        <div className="tr-seg" role="group" aria-label="Show" data-trash-filter>
          {FILTERS.map(f => {
            const Icon = f === 'all' ? Trash2 : KINDS[f].Icon;
            return (
              <button key={f} type="button" className={filter === f ? 'on' : ''} aria-pressed={filter === f} onClick={() => setFilter(f)} data-filter={f}
                title={f === 'all' ? 'Everything' : KINDS[f].many} aria-label={`${f === 'all' ? 'All' : KINDS[f].many}: ${counts[f] || 0}`}>
                <Icon size={14} /><span>{f === 'all' ? 'All' : KINDS[f].many}</span><i>{counts[f] || 0}</i>
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }} aria-busy="true" aria-label="Loading the Trash">
          {[0, 1, 2].map(i => <div key={i} className="tr-skel" />)}
        </div>
      ) : (
        <>
          {failed && (
            <div role="alert" style={{ display: 'flex', alignItems: 'center', gap: 10, border: '1px solid rgba(198,40,40,0.3)', background: 'rgba(198,40,40,0.05)', color: RED, borderRadius: 12, padding: '10px 14px', fontSize: 13.5, marginBottom: 12 }}>
              <AlertTriangle size={16} style={{ flexShrink: 0 }} />
              <span style={{ flex: 1 }}>Couldn’t load deleted projects, tasks and wiki pages.</span>
              <button type="button" className="tr-btn ghost small" onClick={() => load()}>Try again</button>
            </div>
          )}
          {notesMissing && !failed && (
            <p style={{ fontSize: 13, color: 'var(--text3)', margin: '0 0 12px' }}>Your deleted notes couldn’t be loaded. <button type="button" onClick={() => load()} style={{ border: 'none', background: 'none', color: BLUE, fontWeight: 700, cursor: 'pointer', padding: 0, fontFamily: 'inherit', fontSize: 'inherit' }}>Try again</button></p>
          )}

          {shown.length === 0 ? (
            !failed && (
              <div className="tr-empty" data-trash-empty-state>
                <span style={{ width: 52, height: 52, borderRadius: 14, background: SOFT, color: BLUE, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Trash2 size={24} /></span>
                {items.length === 0 ? (
                  <>
                    <h2 style={{ margin: '14px 0 6px', fontSize: 17, color: 'var(--text)' }}>The Trash is empty</h2>
                    <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.5, maxWidth: 460, marginInline: 'auto' }}>
                      When a project, task, wiki page or note is deleted, it waits here for {DAYS} days so it can be brought back.
                    </p>
                  </>
                ) : (
                  <>
                    <h2 style={{ margin: '14px 0 6px', fontSize: 17, color: 'var(--text)' }}>Nothing matches</h2>
                    <p style={{ margin: '0 0 14px', fontSize: 13.5 }}>Try other words, or show everything.</p>
                    <button type="button" className="tr-btn ghost small" onClick={() => { setWords(''); setFilter('all'); }}>Show everything</button>
                  </>
                )}
              </div>
            )
          ) : (
            <ul className="tr-list" aria-label="Deleted items">
              {shown.map(it => {
                const kind = KINDS[it.kind];
                const left = daysLeftOf(it.trashed_at, now);
                const who = it.kind === 'note' || it.mine ? 'you' : (it.trashed_by?.name || 'someone');
                const rowBusy = busy === it.key;
                return (
                  <li key={it.key} className="tr-row" data-trash-row data-kind={it.kind} data-id={it.id}>
                    <span className="tr-icon" aria-hidden="true"><kind.Icon size={19} /></span>
                    <div className="tr-main">
                      <div className="tr-title" title={it.title}>{it.title}</div>
                      <div className="tr-meta">
                        <span style={{ fontWeight: 700, color: 'var(--text2)' }}>{kind.label}</span>
                        {it.detail && <span title={it.detail}>{it.detail}</span>}
                        <span title={fullDate(it.trashed_at)}>Deleted by {who} · {timeAgo(it.trashed_at, now)}</span>
                      </div>
                    </div>
                    <div className="tr-side">
                      <span className={`tr-chip${left <= SOON ? ' soon' : ''}`} title={`Deleted for good on ${fullDate(new Date(new Date(it.trashed_at).getTime() + DAYS * DAY_MS))}`} data-days-left={left}>
                        <Clock size={11} /> {left <= 1 ? 'Last day' : `${left} days left`}
                      </span>
                      {it.blocked ? (
                        <span className="tr-note" data-trash-blocked>{it.blocked}</span>
                      ) : !it.can_restore && !it.can_delete ? (
                        <span className="tr-note">Only {it.trashed_by?.name || 'the person who deleted it'} or an owner or admin can restore this.</span>
                      ) : null}
                      {it.can_restore && !it.blocked && (
                        <button type="button" className="tr-btn small" onClick={() => restore(it)} disabled={rowBusy} aria-label={`Restore ${it.title}`} data-trash-restore>
                          <RotateCcw size={14} /> {rowBusy ? 'Restoring…' : 'Restore'}
                        </button>
                      )}
                      {it.can_delete && (
                        <button type="button" className="tr-btn danger small" onClick={() => setConfirm(it)} disabled={rowBusy} aria-label={`Delete ${it.title} for good`} data-trash-delete>
                          <Trash2 size={14} /> Delete for good
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {confirmItem && (
        <Modal isOpen onClose={() => !busy && setConfirm(null)} title="Delete for good?" size="sm"
          footer={(
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button type="button" className="tr-btn ghost" onClick={() => setConfirm(null)} disabled={!!busy}>Cancel</button>
              <button type="button" className="tr-btn solid-danger" onClick={() => deleteForGood(confirmItem)} disabled={!!busy} data-trash-confirm-delete>
                <Trash2 size={15} /> {busy ? 'Deleting…' : 'Delete for good'}
              </button>
            </div>
          )}>
          <div data-trash-confirm>
            <p style={{ margin: 0, fontSize: 14, color: 'var(--text)', lineHeight: 1.5 }}>
              “{confirmItem.title}” will be deleted for good. This can’t be undone.
            </p>
            {confirmItem.kind === 'project' && (
              <p style={{ margin: '10px 0 0', fontSize: 13, color: 'var(--text2)', lineHeight: 1.5 }}>
                Its tasks, files and comments are deleted with it{confirmItem.detail ? ` (${confirmItem.detail})` : ''}.
              </p>
            )}
            {confirmItem.kind === 'task' && (
              <p style={{ margin: '10px 0 0', fontSize: 13, color: 'var(--text2)', lineHeight: 1.5 }}>Its subtasks, comments and files are deleted with it.</p>
            )}
          </div>
        </Modal>
      )}

      {confirm === 'all' && (
        <Modal isOpen onClose={() => !emptying && setConfirm(null)} title="Empty the Trash?" size="sm"
          footer={(
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button type="button" className="tr-btn ghost" onClick={() => setConfirm(null)} disabled={emptying}>Cancel</button>
              <button type="button" className="tr-btn solid-danger" onClick={emptyTrash} disabled={emptying} data-trash-confirm-empty>
                <Trash2 size={15} /> {emptying ? 'Emptying…' : `Delete ${deletable.length} for good`}
              </button>
            </div>
          )}>
          <div data-trash-confirm>
            <p style={{ margin: 0, fontSize: 14, color: 'var(--text)', lineHeight: 1.5 }}>
              {deletable.length === 1 ? 'The 1 item' : `All ${deletable.length} items`} you can delete will be deleted for good. This can’t be undone.
            </p>
            {leftOut > 0 && (
              <p style={{ margin: '10px 0 0', fontSize: 13, color: 'var(--text2)', lineHeight: 1.5 }}>
                {leftOut === 1 ? '1 item stays' : `${leftOut} items stay`}: only the person who deleted {leftOut === 1 ? 'it' : 'them'}, or an owner or admin, can delete {leftOut === 1 ? 'it' : 'them'}.
              </p>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
