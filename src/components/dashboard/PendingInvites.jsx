import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Check, Loader2, Mail } from 'lucide-react';
import { useStore } from '../../store';
import { useWorkspaceStore } from '../../store/workspaceStore';
import { invites, ws as wsApi, unwrapData } from '../../services/api';
import errorText from '../../utils/errorText';

// "Invitations waiting for you" on the welcome screen, so someone who was
// invited can join in one click instead of creating a workspace of their own.
export default function PendingInvites() {
  const { setActiveWorkspace } = useStore();
  const [list, setList] = useState([]);
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    let live = true;
    invites.received().then(res => { if (live) setList(unwrapData(res) || []); }).catch(() => {});
    return () => { live = false; };
  }, []);

  const join = async (inv) => {
    setBusy(inv.id);
    try {
      const d = unwrapData(await invites.accept(inv.id));
      let joined = d.workspace || { id: d.workspace_id, name: d.workspace_name };
      try {
        const all = unwrapData(await wsApi.list()) || [];
        useWorkspaceStore.getState().setWorkspaces(all);
        joined = all.find(w => w.id === d.workspace_id) || joined;
      } catch { /* the switcher catches up later */ }
      setActiveWorkspace(joined);
      toast.success(`Welcome to ${d.workspace_name}!`);
    } catch (err) {
      toast.error(errorText(err, 'Couldn’t join. Try again.'));
      setBusy(null);
    }
  };

  if (!list.length) return null;
  return (
    <div data-pending-invites style={{ margin: '18px auto 0', maxWidth: 520, textAlign: 'left', border: '1px solid rgba(25,118,210,0.3)', background: 'var(--brand-bg)', borderRadius: 14, padding: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 800, color: '#1565C0', marginBottom: 10 }}>
        <Mail size={15} /> {list.length === 1 ? 'An invitation is waiting for you' : `${list.length} invitations are waiting for you`}
      </div>
      {list.map(inv => (
        <div key={inv.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderTop: '1px solid rgba(25,118,210,0.15)' }}>
          <span style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg,#0D47A1,#42A5F5)', color: '#fff', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, overflow: 'hidden' }}>
            {inv.workspace_logo_url ? <img src={inv.workspace_logo_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : (inv.workspace_name || 'W').charAt(0).toUpperCase()}
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{inv.workspace_name}</div>
            <div style={{ fontSize: 12, color: 'var(--text2)' }}>{inv.invited_by_name} invited you as {inv.role_label}</div>
          </div>
          <button type="button" onClick={() => join(inv)} disabled={busy === inv.id} data-pending-join
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', border: 'none', borderRadius: 9, background: '#1976D2', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
            {busy === inv.id ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Join
          </button>
        </div>
      ))}
    </div>
  );
}
