// The message after deleting a project, task or wiki page: it went to the
// Trash, with Undo to bring it straight back and a link to the Trash.
import toast from 'react-hot-toast';
import { trash } from '../services/api';

const BLUE = '#1976D2';
const linkBtn = {
  border: 'none', background: 'none', color: BLUE, fontWeight: 800, cursor: 'pointer',
  padding: 0, fontFamily: 'inherit', fontSize: 'inherit',
};

const short = (text, max = 40) => (text && text.length > max ? `${text.slice(0, max - 1)}…` : text || '');

// wid: the workspace; kind: 'project' | 'task' | 'wiki'; onUndone runs after
// a successful Undo so the page can show the item again; navigate opens /trash.
export function movedToTrash({ wid, kind, id, title, onUndone, navigate }) {
  toast.success(t => (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }} data-trash-toast>
      <span>{title ? `“${short(title)}” moved to the Trash.` : 'Moved to the Trash.'}</span>
      <button type="button" style={linkBtn} data-trash-undo onClick={async () => {
        toast.dismiss(t.id);
        try {
          await trash.restore(wid, kind, id);
          toast.success('Restored.');
          onUndone?.();
        } catch (err) {
          toast.error(err?.response?.data?.detail || 'Couldn’t undo. You can still restore it from the Trash.');
        }
      }}>Undo</button>
      {navigate && (
        <button type="button" style={{ ...linkBtn, fontWeight: 700, color: 'var(--text2)' }} onClick={() => { toast.dismiss(t.id); navigate('/trash'); }}>
          Open Trash
        </button>
      )}
    </span>
  ), { duration: 7000 });
}

export const TRASH_NOTE = 'It moves to the Trash, where it can be restored for 30 days.';
