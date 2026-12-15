import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowRight, ListChecks, Loader2, Pin, Plus, StickyNote, Users } from 'lucide-react';
import { useStore } from '../../store';
import { notes as notesApi, unwrapData } from '../../services/api';
import errorText from '../../utils/errorText';
import { checklistCounts } from '../notes/Markdown';
import { browserOnlyNotes, noteSnippet, noteTitle, timeAgo } from '../../utils/notes';

const BLUE = '#1976D2';
const SOFT = 'rgba(25,118,210,0.08)';

// Dashboard card for the Notepad: jot something down, see your latest notes.
export default function QuickNotes() {
  const { activeWorkspace } = useStore();
  const wid = activeWorkspace?.id;
  const navigate = useNavigate();
  const [list, setList] = useState(null);
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [oldCount] = useState(() => browserOnlyNotes().length);

  const load = useCallback(() => {
    if (!wid) return;
    notesApi.list(wid, { scope: 'mine' }).then(res => setList(unwrapData(res) || [])).catch(() => setList([]));
  }, [wid]);

  useEffect(() => { setList(null); load(); }, [load]);

  const save = async () => {
    const value = text.trim();
    if (!value || saving || !wid) return;
    setSaving(true);
    const [first, ...rest] = value.split('\n');
    const short = first.trim().length <= 120;
    try {
      const res = await notesApi.create({
        workspace: wid,
        title: short ? first.trim() : '',
        content: short ? rest.join('\n').trim() : value,
      });
      setList(l => [unwrapData(res), ...(l || [])]);
      setText('');
      toast.success('Saved to your Notepad.');
    } catch (err) {
      toast.error(errorText(err, "Couldn't save the note."));
    } finally {
      setSaving(false);
    }
  };

  const recent = (list || []).slice(0, 4);

  return (
    <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)', display: 'flex', flexDirection: 'column', gap: 12 }} data-quick-notes>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <StickyNote size={16} style={{ color: BLUE }} />
        <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Notepad</span>
        {list && list.length > 0 && (
          <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', background: 'var(--bg3)', padding: '2px 7px', borderRadius: 6 }}>{list.length}</span>
        )}
        <span style={{ flex: 1 }} />
        <Link to="/notepad" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 600, color: BLUE, textDecoration: 'none' }}>
          Open <ArrowRight size={13} />
        </Link>
      </div>

      <div style={{ position: 'relative' }}>
        <textarea value={text} onChange={e => setText(e.target.value)} rows={2} aria-label="Quick note"
          placeholder="Jot something down…  (Ctrl+Enter saves it)"
          onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); } }}
          style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 10, padding: '9px 11px', paddingRight: text.trim() ? 84 : 11, color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', resize: 'vertical', boxSizing: 'border-box', lineHeight: 1.5, minHeight: 58 }} />
        {text.trim() && (
          <button type="button" onClick={save} disabled={saving}
            style={{ position: 'absolute', right: 8, bottom: 10, display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 11px', borderRadius: 8, border: 'none', background: BLUE, color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
            {saving ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />} Save
          </button>
        )}
      </div>

      <div style={{ display: 'grid', gap: 4 }}>
        {list === null ? (
          <div style={{ fontSize: 12, color: 'var(--text3)', padding: '8px 2px' }}>Loading your notes…</div>
        ) : recent.length === 0 ? (
          <div style={{ fontSize: 12.5, color: 'var(--text3)', padding: '6px 2px', lineHeight: 1.5 }}>
            No notes yet. Jot something down above, or <Link to="/notepad" style={{ color: BLUE, fontWeight: 600 }}>open the Notepad</Link> to start from a template.
          </div>
        ) : recent.map(note => {
          const { done, total } = checklistCounts(note.content);
          const snippet = noteSnippet(note, 90);
          return (
            <button key={note.id} type="button" onClick={() => navigate(`/notepad?note=${note.id}`)}
              style={{ display: 'block', width: '100%', textAlign: 'left', border: 'none', background: 'none', borderRadius: 9, padding: '8px 10px', cursor: 'pointer', fontFamily: 'inherit' }}
              onMouseEnter={e => { e.currentTarget.style.background = SOFT; }} onMouseLeave={e => { e.currentTarget.style.background = 'none'; }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {note.is_pinned && <Pin size={11} style={{ color: BLUE, flexShrink: 0 }} />}
                <span style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 600, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{noteTitle(note)}</span>
                {note.is_shared && <Users size={11} style={{ color: 'var(--text3)', flexShrink: 0 }} aria-label="Shared" />}
                {total > 0 && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 11, color: 'var(--text3)', flexShrink: 0 }}><ListChecks size={11} /> {done}/{total}</span>}
                <span style={{ fontSize: 11, color: 'var(--text3)', flexShrink: 0 }}>{timeAgo(note.updated_at)}</span>
              </div>
              {snippet && <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{snippet}</div>}
            </button>
          );
        })}
      </div>

      {oldCount > 0 && (
        <Link to="/notepad" style={{ fontSize: 12, color: BLUE, fontWeight: 600, textDecoration: 'none' }}>
          {oldCount} older note{oldCount === 1 ? ' is' : 's are'} only in this browser. Move {oldCount === 1 ? 'it' : 'them'} to your Notepad →
        </Link>
      )}
    </div>
  );
}
