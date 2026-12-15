import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Camera, Loader2, Save, Trash2, Users, UserPlus, ShieldCheck, AlertCircle } from 'lucide-react';
import { useStore } from '../../store';
import { useWorkspaceStore } from '../../store/workspaceStore';
import { ws as wsApi, unwrapData } from '../../services/api';
import errorText from '../../utils/errorText';
import WorkspaceLogo from './WorkspaceLogo';

// Settings > Workspace: the workspace's picture, name, description and who
// it's for. Owners and admins can change them; everyone else can see them.

const ROLE_LABEL = { owner: 'Owner', manager: 'Admin', developer: 'Member', viewer: 'Guest' };
const KINDS = [
  ['', 'Not set'], ['company', 'A company'], ['startup', 'A startup'], ['school', 'A school or class'],
  ['nonprofit', 'A nonprofit'], ['freelance', 'A freelancer or agency'], ['personal', 'Just me'], ['other', 'Something else'],
];
const MAX_LOGO = 5 * 1024 * 1024;

const CSS = `
.wsp{background:var(--bg2);border:1px solid var(--border);border-radius:14px;padding:22px}
.wsp-top{display:flex;align-items:center;gap:18px;flex-wrap:wrap;padding-bottom:18px;border-bottom:1px solid var(--border);margin-bottom:18px}
.wsp-pic{position:relative;border:none;padding:0;min-height:0!important;background:none;cursor:pointer;border-radius:22px}
.wsp-pic[disabled]{cursor:default}
.wsp-pic .wsp-cam{position:absolute;right:-4px;bottom:-4px;width:30px;height:30px;border-radius:50%;background:#1976D2;color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 3px var(--bg2)}
.wsp-pic.drag{outline:3px dashed #1976D2;outline-offset:3px}
.wsp-btn{display:inline-flex;align-items:center;gap:6px;min-height:0!important;padding:8px 13px;border-radius:9px;border:1px solid rgba(25,118,210,.35);background:var(--bg2);color:#1565C0;font-size:12.5px;font-weight:700;font-family:inherit;cursor:pointer}
.wsp-btn:hover{background:var(--brand-bg)}
.wsp-main{display:inline-flex;align-items:center;gap:7px;padding:10px 18px;border:none;border-radius:10px;background:#1976D2;color:#fff;font-size:13.5px;font-weight:700;font-family:inherit;cursor:pointer}
.wsp-main:hover{background:#1565C0}.wsp-main:disabled{opacity:.55;cursor:default}
.wsp-field{margin-bottom:14px}
.wsp-field label{display:block;font-size:12.5px;font-weight:700;color:var(--text2);margin-bottom:6px}
.wsp-input{width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:var(--bg)!important;color:var(--text);font-size:14px;font-family:inherit;outline:none;resize:vertical}
.wsp-input:focus{border-color:#1976D2;box-shadow:0 0 0 3px rgba(25,118,210,.14)}
.wsp-input:disabled{background:var(--bg3)!important;color:var(--text2)}
.wsp-facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin:18px 0}
.wsp-fact{display:flex;align-items:center;gap:10px;padding:11px 12px;border-radius:11px;background:var(--bg3);font-size:13px;color:var(--text);text-decoration:none}
.wsp-fact span{color:var(--text3);font-size:12px;display:block}
.wsp-note{display:flex;gap:8px;align-items:flex-start;padding:10px 12px;border-radius:10px;background:var(--brand-bg);font-size:12.5px;color:var(--text2);margin-bottom:16px}
`;

export default function WorkspaceSettingsPanel() {
  const { activeWorkspace } = useStore();
  const canEdit = activeWorkspace?.role === 'owner' || activeWorkspace?.role === 'manager';
  const [form, setForm] = useState({ name: '', description: '', kind: '' });
  const [logo, setLogo] = useState(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [drag, setDrag] = useState(false);
  const [saving, setSaving] = useState(false);
  const [details, setDetails] = useState(null);
  const fileRef = useRef(null);
  const wid = activeWorkspace?.id;

  useEffect(() => {
    if (!wid) return undefined;
    let live = true;
    setLogo(null);
    setRemoveLogo(false);
    wsApi.get(wid).then(res => {
      if (!live) return;
      const d = unwrapData(res);
      setDetails(d);
      setForm({ name: d.name || '', description: d.description || '', kind: d.kind || '' });
    }).catch(() => {
      if (live) setForm({ name: activeWorkspace.name || '', description: activeWorkspace.description || '', kind: activeWorkspace.kind || '' });
    });
    return () => { live = false; };
  }, [wid]); // eslint-disable-line react-hooks/exhaustive-deps

  const preview = useMemo(() => (logo ? URL.createObjectURL(logo) : null), [logo]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  if (!activeWorkspace) {
    return <p style={{ fontSize: 13, color: 'var(--text3)', textAlign: 'center', padding: 32 }}>No workspace is open. Pick one from the switcher at the top of the sidebar.</p>;
  }

  const current = details || activeWorkspace;
  const shownLogo = removeLogo ? null : preview || current.logo_url;
  const choose = (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error('Choose a picture (JPG, PNG, GIF or WebP).'); return; }
    if (file.size > MAX_LOGO) { toast.error('That picture is over 5 MB. Choose a smaller one.'); return; }
    setLogo(file);
    setRemoveLogo(false);
  };
  const dirty = logo || removeLogo || form.name.trim() !== (current.name || '') || form.description !== (current.description || '') || form.kind !== (current.kind || '');

  const save = async () => {
    if (!form.name.trim()) { toast.error('Give the workspace a name.'); return; }
    setSaving(true);
    try {
      let body;
      if (logo) {
        body = new FormData();
        body.append('name', form.name.trim());
        body.append('description', form.description);
        body.append('kind', form.kind);
        body.append('logo', logo);
      } else {
        body = { name: form.name.trim(), description: form.description, kind: form.kind, ...(removeLogo ? { remove_logo: true } : {}) };
      }
      const updated = unwrapData(await wsApi.update(wid, body));
      useWorkspaceStore.getState().updateWorkspace(wid, {
        name: updated.name, description: updated.description, kind: updated.kind, logo_url: updated.logo_url,
      });
      setDetails(updated);
      setLogo(null);
      setRemoveLogo(false);
      toast.success('Workspace saved');
    } catch (err) {
      toast.error(errorText(err, 'Couldn’t save the workspace. Try again.'));
    } finally { setSaving(false); }
  };

  return (
    <div className="wsp" data-workspace-settings>
      <style>{CSS}</style>
      {!canEdit && (
        <div className="wsp-note"><ShieldCheck size={15} style={{ flexShrink: 0, marginTop: 1, color: '#1976D2' }} /> Only owners and admins can change the workspace’s picture and details.</div>
      )}
      <div className="wsp-top">
        <button type="button" className={`wsp-pic${drag ? ' drag' : ''}`} disabled={!canEdit} onClick={() => fileRef.current?.click()}
          aria-label="Change the workspace picture"
          onDragOver={e => { if (canEdit) { e.preventDefault(); setDrag(true); } }} onDragLeave={() => setDrag(false)}
          onDrop={e => { e.preventDefault(); setDrag(false); if (canEdit) choose(e.dataTransfer.files?.[0]); }} data-wsp-logo>
          <WorkspaceLogo workspace={{ name: form.name || current.name, logo_url: shownLogo }} size={84} radius={22} />
          {canEdit && <span className="wsp-cam"><Camera size={14} /></span>}
        </button>
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden onChange={e => { choose(e.target.files?.[0]); e.target.value = ''; }} data-wsp-logo-input />
        <div style={{ flex: 1, minWidth: 200 }}>
          <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text)' }}>{current.name}</div>
          <div style={{ fontSize: 12.5, color: 'var(--text3)', margin: '2px 0 10px' }}>You’re {ROLE_LABEL[current.role] === 'Owner' ? 'the owner' : `${/^[AEIOU]/.test(ROLE_LABEL[current.role] || 'M') ? 'an' : 'a'} ${ROLE_LABEL[current.role] || 'Member'}`} of this workspace.</div>
          {canEdit && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="wsp-btn" onClick={() => fileRef.current?.click()}><Camera size={13} /> {shownLogo ? 'Change picture' : 'Add a picture'}</button>
              {shownLogo && <button type="button" className="wsp-btn" onClick={() => { setLogo(null); setRemoveLogo(true); }} data-wsp-remove><Trash2 size={13} /> Remove</button>}
            </div>
          )}
        </div>
      </div>

      <div className="wsp-field">
        <label htmlFor="wsp-name">Name</label>
        <input id="wsp-name" className="wsp-input" value={form.name} disabled={!canEdit} maxLength={100} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
      </div>
      <div className="wsp-field">
        <label htmlFor="wsp-desc">What it’s for</label>
        <textarea id="wsp-desc" className="wsp-input" rows={2} value={form.description} disabled={!canEdit} maxLength={300} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
      </div>
      <div className="wsp-field" style={{ maxWidth: 320 }}>
        <label htmlFor="wsp-kind">Who it’s for</label>
        <select id="wsp-kind" className="wsp-input" value={form.kind} disabled={!canEdit} onChange={e => setForm(f => ({ ...f, kind: e.target.value }))}>
          {KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>

      <div className="wsp-facts">
        <Link to="/team" className="wsp-fact"><Users size={17} style={{ color: '#1976D2' }} /><div>{current.member_count ?? '—'} {current.member_count === 1 ? 'person' : 'people'}<span>See the team</span></div></Link>
        {canEdit && <Link to="/invitations" className="wsp-fact"><UserPlus size={17} style={{ color: '#1976D2' }} /><div>Invite people<span>Links and email invitations</span></div></Link>}
      </div>

      {canEdit && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button type="button" className="wsp-main" disabled={!dirty || saving} onClick={save} data-wsp-save>
            {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Save changes
          </button>
          {dirty && !saving && <span style={{ fontSize: 12.5, color: 'var(--text3)', display: 'inline-flex', gap: 5, alignItems: 'center' }}><AlertCircle size={13} /> Not saved yet</span>}
        </div>
      )}
    </div>
  );
}
