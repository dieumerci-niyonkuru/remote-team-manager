import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Camera, Check, Eye, EyeOff, Loader2, AlertCircle, ArrowRight, MessageSquare, CheckSquare, Users,
  Clock, Quote, ShieldCheck, LogOut,
} from 'lucide-react';
import { useStore } from '../store';
import { useWorkspaceStore } from '../store/workspaceStore';
import { auth, invites, ws as wsApi, unwrapData } from '../services/api';
import errorText from '../utils/errorText';
import Avatar from '../components/common/Avatar';

// /join/<token>: someone opens an invitation link. They see what it's for
// (workspace, who invited them, their role), set up their profile (photo
// and name, plus email and password when they're new), and join.

const MAX_PHOTO = 5 * 1024 * 1024;

const CSS = `
.jw-page{min-height:calc(100vh - 64px);display:flex;align-items:flex-start;justify-content:center;padding:40px 16px 56px;background:radial-gradient(1200px 400px at 50% -120px,rgba(25,118,210,.12),transparent),var(--bg)}
.jw-card{width:100%;max-width:540px;background:var(--bg2);border:1px solid var(--border);border-radius:20px;box-shadow:0 18px 50px -20px rgba(13,71,161,.3);overflow:hidden}
.jw-head{padding:28px 28px 22px;text-align:center;background:linear-gradient(180deg,rgba(25,118,210,.07),transparent)}
.jw-tile{width:68px;height:68px;border-radius:18px;margin:0 auto 14px;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#0D47A1,#42A5F5);color:#fff;font-size:26px;font-weight:800;box-shadow:0 8px 22px -8px rgba(13,71,161,.55);overflow:hidden}
.jw-tile img{width:100%;height:100%;object-fit:cover}
.jw-kicker{font-size:13px;color:var(--text2);margin:0}
.jw-title{font-size:23px;font-weight:800;color:var(--text);margin:4px 0 0;line-height:1.25}
.jw-faces{display:flex;align-items:center;justify-content:center;gap:10px;margin-top:14px;font-size:12.5px;color:var(--text2)}
.jw-stack{display:flex}.jw-stack>*{margin-left:-8px;border-radius:9px;box-shadow:0 0 0 2px var(--bg2)}.jw-stack>*:first-child{margin-left:0}
.jw-role{display:flex;gap:10px;align-items:flex-start;margin:18px 28px 0;padding:12px 14px;border-radius:12px;background:var(--brand-bg);font-size:13px;color:var(--text2);text-align:left}
.jw-role b{color:#1565C0}
.jw-note{display:flex;gap:10px;margin:12px 28px 0;padding:12px 14px;border-radius:12px;border:1px solid var(--border);font-size:13.5px;color:var(--text);line-height:1.55;text-align:left}
.jw-body{padding:22px 28px 26px}
.jw-steps{display:flex;align-items:center;gap:8px;margin-bottom:18px;font-size:12px;font-weight:700;color:var(--text3)}
.jw-step{display:flex;align-items:center;gap:6px}.jw-step i{width:20px;height:20px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-style:normal;font-size:11px;border:1.5px solid var(--border)}
.jw-step.on{color:#1565C0}.jw-step.on i{background:#1976D2;border-color:#1976D2;color:#fff}
.jw-step.ok{color:var(--text2)}.jw-step.ok i{background:var(--brand-bg);border-color:transparent;color:#1976D2}
.jw-line{flex:1;height:1.5px;background:var(--border);max-width:60px}
.jw-tabs{display:flex;gap:4px;padding:4px;border-radius:12px;background:var(--bg3);margin-bottom:18px}
.jw-tab{flex:1;min-height:0!important;padding:8px 10px;border:none;border-radius:9px;background:transparent;color:var(--text2);font-size:13px;font-weight:700;font-family:inherit;cursor:pointer}
.jw-tab[aria-selected="true"]{background:var(--bg2);color:#1565C0;box-shadow:0 1px 3px rgba(13,71,161,.15)}
.jw-photo{display:flex;align-items:center;gap:16px;margin-bottom:18px}
.jw-photo-btn{position:relative;width:76px;height:76px;min-height:0!important;padding:0;border-radius:50%;border:2px dashed rgba(25,118,210,.45);background:var(--brand-bg);cursor:pointer;display:flex;align-items:center;justify-content:center;color:#1976D2;overflow:hidden;flex-shrink:0}
.jw-photo-btn img{width:100%;height:100%;object-fit:cover}
.jw-photo-btn .jw-cam{position:absolute;right:2px;bottom:2px;width:24px;height:24px;border-radius:50%;background:#1976D2;color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 2px var(--bg2)}
.jw-photo-text{font-size:13px;color:var(--text2);line-height:1.5}
.jw-photo-text b{display:block;color:var(--text);font-size:14px}
.jw-link{min-height:0!important;border:none;background:none;padding:0;color:#1976D2;font-weight:700;font-size:12.5px;cursor:pointer;font-family:inherit}
.jw-row{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.jw-field{display:flex;flex-direction:column;gap:6px;margin-bottom:14px}
.jw-field label{font-size:12.5px;font-weight:700;color:var(--text2)}
.jw-card .jw-input{width:100%;box-sizing:border-box;padding:11px 13px;border-radius:10px;border:1px solid var(--border);background:var(--bg)!important;color:var(--text);font-size:14px;font-family:inherit;outline:none}
.jw-input:focus{border-color:#1976D2;box-shadow:0 0 0 3px rgba(25,118,210,.14)}
.jw-card .jw-input[readonly]{background:var(--bg3)!important;color:var(--text2)}
.jw-pw{position:relative}.jw-pw .jw-input{padding-right:42px}
.jw-eye{position:absolute;right:8px;top:50%;transform:translateY(-50%);min-height:0!important;border:none;background:none;color:var(--text3);cursor:pointer;padding:4px;display:flex}
.jw-hint{font-size:12px;color:var(--text3)}
.jw-btn{width:100%;display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:13px 18px;border:none;border-radius:12px;background:#1976D2;color:#fff;font-size:15px;font-weight:700;font-family:inherit;cursor:pointer;transition:background .15s}
.jw-btn:hover{background:#1565C0}.jw-btn:disabled{opacity:.6;cursor:default}
.jw-btn-2{background:var(--bg2);color:#1565C0;border:1px solid rgba(25,118,210,.35)}.jw-btn-2:hover{background:var(--brand-bg)}
.jw-error{display:flex;gap:8px;align-items:flex-start;padding:11px 13px;border-radius:10px;background:rgba(198,40,40,.07);color:#C62828;font-size:13px;margin-bottom:14px;line-height:1.5}
.jw-small{font-size:12px;color:var(--text3);text-align:center;margin:14px 0 0;line-height:1.6}
.jw-center{text-align:center;padding:32px 28px}
.jw-next{display:grid;gap:8px;margin:18px 0 20px;text-align:left}
.jw-next a{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:12px;border:1px solid var(--border);color:var(--text);text-decoration:none;font-size:13.5px;font-weight:600}
.jw-next a:hover{border-color:rgba(25,118,210,.5)}
.jw-next span.jw-ic{width:32px;height:32px;border-radius:9px;background:var(--brand-bg);color:#1976D2;display:flex;align-items:center;justify-content:center;flex-shrink:0}
.jw-me{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;background:var(--bg3);font-size:13px;color:var(--text2);margin-bottom:16px}
.jw-spin{animation:jwSpin .8s linear infinite}@keyframes jwSpin{to{transform:rotate(360deg)}}
@media (max-width:560px){.jw-page{padding:16px 12px 40px}.jw-head,.jw-body{padding-left:18px;padding-right:18px}.jw-role,.jw-note{margin-left:18px;margin-right:18px}.jw-row{grid-template-columns:1fr}}
`;

const initials = (name) => (name || '?').split(/\s+/).filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase();
const day = (iso) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

function WorkspaceTile({ workspace }) {
  return (
    <div className="jw-tile" aria-hidden="true">
      {workspace.logo_url ? <img src={workspace.logo_url} alt="" /> : initials(workspace.name)}
    </div>
  );
}

function PhotoPicker({ file, currentUrl, name, onPick, onClear }) {
  const inputRef = useRef(null);
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const shown = preview || currentUrl;
  const choose = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!f.type.startsWith('image/')) { toast.error('Choose a picture (JPG, PNG, GIF or WebP).'); return; }
    if (f.size > MAX_PHOTO) { toast.error('That picture is over 5 MB. Choose a smaller one.'); return; }
    onPick(f);
  };
  return (
    <div className="jw-photo">
      <button type="button" className="jw-photo-btn" onClick={() => inputRef.current?.click()} aria-label={shown ? 'Change your photo' : 'Add a photo'} data-photo-button>
        {shown ? <img src={shown} alt="" /> : <span style={{ fontSize: 22, fontWeight: 800 }}>{name ? initials(name) : <Camera size={24} />}</span>}
        <span className="jw-cam"><Camera size={13} /></span>
      </button>
      <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" onChange={choose} hidden data-photo-input />
      <div className="jw-photo-text">
        <b>{shown ? 'Looking good' : 'Add a profile photo'}</b>
        So your new teammates know who they’re working with.
        <div style={{ marginTop: 4, display: 'flex', gap: 12 }}>
          <button type="button" className="jw-link" onClick={() => inputRef.current?.click()}>{shown ? 'Change photo' : 'Choose a photo'}</button>
          {file && <button type="button" className="jw-link" style={{ color: 'var(--text3)' }} onClick={onClear}>Remove</button>}
        </div>
      </div>
    </div>
  );
}

function Steps({ step }) {
  const items = ['Your profile', 'Join'];
  return (
    <div className="jw-steps" aria-label={`Step ${step} of 2`}>
      {items.map((label, i) => (
        <span key={label} style={{ display: 'contents' }}>
          {i > 0 && <span className="jw-line" />}
          <span className={`jw-step ${i + 1 === step ? 'on' : i + 1 < step ? 'ok' : ''}`}>
            <i>{i + 1 < step ? <Check size={12} /> : i + 1}</i>{label}
          </span>
        </span>
      ))}
    </div>
  );
}

export default function JoinWorkspace() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { user, isAuth, setUser, logout, setActiveWorkspace } = useStore();
  const [preview, setPreview] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [mode, setMode] = useState('signup');
  const [form, setForm] = useState({ first_name: '', last_name: '', email: '', password: '' });
  const [photo, setPhoto] = useState(null);
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);
  const modeChosen = useRef(false);

  const set = (k, v) => { setForm(f => ({ ...f, [k]: v })); setError(''); };

  const load = useCallback(async (retried = false) => {
    try {
      const res = await invites.preview(token);
      setPreview(unwrapData(res));
      setLoadError('');
    } catch (err) {
      if (err.response?.status === 401 && !retried) {
        // A saved sign-in that has expired: forget it and look again.
        logout();
        return load(true);
      }
      setLoadError(errorText(err, 'This invitation link isn’t valid. Ask whoever invited you for a new one.'));
    }
    return undefined;
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load(); }, [load, isAuth]);

  // Fill in what we know: the invited email, or the signed-in person's name.
  useEffect(() => {
    if (!preview) return;
    if (!modeChosen.current) { setMode(preview.account_exists ? 'signin' : 'signup'); modeChosen.current = true; }
    if (preview.email) setForm(f => ({ ...f, email: f.email || preview.email }));
  }, [preview]);
  useEffect(() => {
    if (user) setForm(f => ({ ...f, first_name: f.first_name || user.first_name || '', last_name: f.last_name || user.last_name || '' }));
  }, [user]);

  const ws = preview?.workspace;
  const signedIn = isAuth && !!user;
  const me = preview?.me;

  const joinNow = async () => {
    const res = await invites.joinByToken(token);
    const d = unwrapData(res) || {};
    // Load the list again so the new workspace is in the switcher and is the one that's open.
    let joined = d.workspace || { id: d.workspace_id, name: d.workspace_name };
    try {
      const list = unwrapData(await wsApi.list()) || [];
      useWorkspaceStore.getState().setWorkspaces(list);
      joined = list.find(w => w.id === d.workspace_id) || joined;
    } catch { /* the switcher catches up on the next load */ }
    setActiveWorkspace(joined);
    setDone({ workspace: joined, roleLabel: d.role_label || preview.role_label, already: d.already_member });
  };

  const signUp = async (e) => {
    e.preventDefault();
    if (!form.first_name.trim()) { setError('Add your first name so your team knows who you are.'); return; }
    if (form.password.length < 8) { setError('Use at least 8 characters for your password.'); return; }
    setBusy(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('first_name', form.first_name.trim());
      fd.append('last_name', form.last_name.trim());
      fd.append('email', form.email.trim());
      fd.append('password', form.password);
      fd.append('password2', form.password);
      if (photo) fd.append('avatar', photo);
      const d = unwrapData(await auth.register(fd));
      localStorage.setItem('rtm_access', d.access);
      localStorage.setItem('rtm_refresh', d.refresh);
      setUser(d.user);
      await joinNow();
    } catch (err) {
      setError(errorText(err, 'We couldn’t create your account. Try again.'));
    } finally { setBusy(false); }
  };

  const signIn = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await auth.login({ email: form.email.trim(), password: form.password });
      const d = unwrapData(res) || res.data;
      localStorage.setItem('rtm_access', d.access);
      localStorage.setItem('rtm_refresh', d.refresh);
      const meRes = await auth.me();
      setUser(unwrapData(meRes));
      setForm(f => ({ ...f, password: '' }));
      // Next: the profile step (load() runs again now that we're signed in).
    } catch (err) {
      setError(err.response?.status === 401 ? 'That email and password don’t match. Try again.' : errorText(err, 'We couldn’t sign you in. Try again.'));
    } finally { setBusy(false); }
  };

  const saveProfileAndJoin = async (e) => {
    e.preventDefault();
    if (!form.first_name.trim()) { setError('Add your first name so your team knows who you are.'); return; }
    setBusy(true);
    setError('');
    try {
      const changed = photo || form.first_name.trim() !== (user.first_name || '') || form.last_name.trim() !== (user.last_name || '');
      if (changed) {
        const fd = new FormData();
        fd.append('first_name', form.first_name.trim());
        fd.append('last_name', form.last_name.trim());
        if (photo) fd.append('avatar', photo);
        setUser(unwrapData(await auth.updateProfile(fd)));
      }
      await joinNow();
    } catch (err) {
      setError(errorText(err, 'We couldn’t add you to the workspace. Try again.'));
    } finally { setBusy(false); }
  };

  const signOut = async () => {
    try { await auth.logout(localStorage.getItem('rtm_refresh')); } catch { /* signing out locally is enough */ }
    logout();
    setForm({ first_name: '', last_name: '', email: preview?.email || '', password: '' });
    setPhoto(null);
    modeChosen.current = false;
  };

  const openWorkspace = (target) => {
    const list = useWorkspaceStore.getState().workspaces || [];
    const found = list.find(w => w.id === target.id) || target;
    setActiveWorkspace(found);
    navigate('/dashboard');
  };

  // ── Screens ──
  let content;
  if (loadError) {
    content = (
      <div className="jw-center" data-join-state="invalid">
        <AlertCircle size={36} style={{ color: '#C62828' }} />
        <h1 className="jw-title" style={{ marginTop: 12 }}>This invitation can’t be opened</h1>
        <p style={{ fontSize: 14, color: 'var(--text2)', lineHeight: 1.6, margin: '10px 0 22px' }}>{loadError}</p>
        <Link to={signedIn ? '/dashboard' : '/'} className="jw-btn" style={{ textDecoration: 'none' }}>Go to RemoTeam</Link>
      </div>
    );
  } else if (!preview) {
    content = (
      <div className="jw-center"><Loader2 size={28} className="jw-spin" style={{ color: '#1976D2' }} /><p style={{ color: 'var(--text2)', fontSize: 14 }}>Opening your invitation…</p></div>
    );
  } else if (done) {
    content = (
      <div className="jw-center" data-join-state="done">
        <WorkspaceTile workspace={{ ...ws, ...done.workspace, logo_url: ws.logo_url }} />
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, color: '#1565C0', background: 'var(--brand-bg)', padding: '4px 10px', borderRadius: 999 }}>
          <Check size={13} /> {done.already ? 'Already a member' : `Joined as ${done.roleLabel}`}
        </div>
        <h1 className="jw-title" style={{ marginTop: 10 }}>{done.already ? `You’re already in ${ws.name}` : `Welcome to ${ws.name}!`}</h1>
        <p style={{ fontSize: 14, color: 'var(--text2)', margin: '8px 0 0' }}>Here are a few good first steps.</p>
        <div className="jw-next">
          <Link to="/chat" onClick={() => setActiveWorkspace(done.workspace)}><span className="jw-ic"><MessageSquare size={16} /></span>Say hello to the team in Chat<ArrowRight size={15} style={{ marginLeft: 'auto', color: 'var(--text3)' }} /></Link>
          <Link to="/tasks" onClick={() => setActiveWorkspace(done.workspace)}><span className="jw-ic"><CheckSquare size={16} /></span>See the tasks you can help with<ArrowRight size={15} style={{ marginLeft: 'auto', color: 'var(--text3)' }} /></Link>
          <Link to="/team" onClick={() => setActiveWorkspace(done.workspace)}><span className="jw-ic"><Users size={16} /></span>Meet everyone on the team<ArrowRight size={15} style={{ marginLeft: 'auto', color: 'var(--text3)' }} /></Link>
        </div>
        <button type="button" className="jw-btn" onClick={() => openWorkspace(done.workspace)} data-open-workspace>Open {ws.name} <ArrowRight size={16} /></button>
      </div>
    );
  } else {
    const closed = preview.state !== 'active';
    const header = (
      <div className="jw-head">
        <WorkspaceTile workspace={ws} />
        <p className="jw-kicker">{preview.invited_by.name} invited you to join</p>
        <h1 className="jw-title" data-join-workspace>{ws.name}</h1>
        {ws.description && <p style={{ fontSize: 13.5, color: 'var(--text2)', margin: '6px 0 0' }}>{ws.description}</p>}
        <div className="jw-faces">
          <span className="jw-stack">{ws.members.map((m, i) => <Avatar key={i} user={{ full_name: m.name, username: m.name, avatar_url: m.avatar_url || undefined }} size={26} />)}</span>
          {ws.member_count === 1 ? `${ws.members[0]?.name || 'One person'} is here` : `${ws.members.slice(0, 2).map(m => m.name).join(', ')}${ws.member_count > 2 ? ` and ${ws.member_count - 2} more` : ''} are here`}
        </div>
      </div>
    );
    if (closed) {
      content = (
        <>
          {header}
          <div className="jw-body" data-join-state={preview.state}>
            <div className="jw-error"><Clock size={16} style={{ flexShrink: 0, marginTop: 1 }} /> {preview.message}</div>
            <Link to={signedIn ? '/dashboard' : '/'} className="jw-btn jw-btn-2" style={{ textDecoration: 'none' }}>Go to RemoTeam</Link>
          </div>
        </>
      );
    } else {
      const roleBox = (
        <div className="jw-role"><ShieldCheck size={18} style={{ color: '#1976D2', flexShrink: 0, marginTop: 1 }} />
          <span>You’ll join as <b>{preview.role_label}</b>: you {preview.role_about}.</span>
        </div>
      );
      const noteBox = preview.note && (
        <div className="jw-note"><Quote size={16} style={{ color: '#1976D2', flexShrink: 0, marginTop: 2 }} />
          <span>{preview.note}<span style={{ display: 'block', fontSize: 12, color: 'var(--text3)', marginTop: 4 }}>{preview.invited_by.name}</span></span>
        </div>
      );
      let body;
      if (signedIn && me?.is_member) {
        body = (
          <div data-join-state="member">
            <p style={{ fontSize: 14, color: 'var(--text2)', margin: '0 0 16px', textAlign: 'center' }}>You’re already a member of {ws.name}.</p>
            <button type="button" className="jw-btn" onClick={() => openWorkspace(ws)}>Open {ws.name} <ArrowRight size={16} /></button>
          </div>
        );
      } else if (signedIn && me && !me.email_matches) {
        body = (
          <div data-join-state="wrong-email">
            <div className="jw-error"><AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>This invitation is for <b>{preview.email}</b>, but you’re signed in as <b>{user.email}</b>.</span></div>
            <button type="button" className="jw-btn" onClick={signOut}><LogOut size={16} /> Sign out and continue as {preview.email}</button>
          </div>
        );
      } else if (signedIn) {
        body = (
          <form onSubmit={saveProfileAndJoin} data-join-state="profile">
            <Steps step={1} />
            <div className="jw-me"><Avatar user={{ ...user, avatar_url: user.avatar_url || undefined }} size={28} /> Signed in as <b style={{ color: 'var(--text)' }}>{user.email}</b>
              <button type="button" className="jw-link" style={{ marginLeft: 'auto' }} onClick={signOut}>Not you?</button></div>
            <PhotoPicker file={photo} currentUrl={user.avatar_url} name={`${form.first_name} ${form.last_name}`.trim()} onPick={setPhoto} onClear={() => setPhoto(null)} />
            <div className="jw-row">
              <div className="jw-field"><label htmlFor="jw-first">First name</label><input id="jw-first" className="jw-input" value={form.first_name} onChange={e => set('first_name', e.target.value)} maxLength={150} autoComplete="given-name" /></div>
              <div className="jw-field"><label htmlFor="jw-last">Last name</label><input id="jw-last" className="jw-input" value={form.last_name} onChange={e => set('last_name', e.target.value)} maxLength={150} autoComplete="family-name" /></div>
            </div>
            {error && <div className="jw-error" role="alert"><AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} /> {error}</div>}
            <button type="submit" className="jw-btn" disabled={busy} data-join-button>
              {busy ? <Loader2 size={16} className="jw-spin" /> : null} Join {ws.name} <ArrowRight size={16} />
            </button>
          </form>
        );
      } else {
        body = (
          <div data-join-state="auth">
            <Steps step={1} />
            <div className="jw-tabs" role="tablist">
              <button type="button" role="tab" className="jw-tab" aria-selected={mode === 'signup'} onClick={() => { setMode('signup'); setError(''); }} data-mode="signup">I’m new to RemoTeam</button>
              <button type="button" role="tab" className="jw-tab" aria-selected={mode === 'signin'} onClick={() => { setMode('signin'); setError(''); }} data-mode="signin">I have an account</button>
            </div>
            {mode === 'signup' ? (
              <form onSubmit={signUp}>
                <PhotoPicker file={photo} currentUrl={null} name={`${form.first_name} ${form.last_name}`.trim()} onPick={setPhoto} onClear={() => setPhoto(null)} />
                <div className="jw-row">
                  <div className="jw-field"><label htmlFor="jw-first">First name</label><input id="jw-first" className="jw-input" value={form.first_name} onChange={e => set('first_name', e.target.value)} maxLength={150} autoComplete="given-name" required /></div>
                  <div className="jw-field"><label htmlFor="jw-last">Last name</label><input id="jw-last" className="jw-input" value={form.last_name} onChange={e => set('last_name', e.target.value)} maxLength={150} autoComplete="family-name" /></div>
                </div>
                <div className="jw-field"><label htmlFor="jw-email">Email</label>
                  <input id="jw-email" type="email" className="jw-input" value={form.email} onChange={e => set('email', e.target.value)} readOnly={!!preview.email} required autoComplete="email" />
                  {preview.email && <span className="jw-hint">This invitation is for this email.</span>}
                </div>
                <div className="jw-field"><label htmlFor="jw-pw">Password</label>
                  <div className="jw-pw"><input id="jw-pw" type={showPw ? 'text' : 'password'} className="jw-input" value={form.password} onChange={e => set('password', e.target.value)} required autoComplete="new-password" minLength={8} />
                    <button type="button" className="jw-eye" onClick={() => setShowPw(v => !v)} aria-label={showPw ? 'Hide password' : 'Show password'}>{showPw ? <EyeOff size={16} /> : <Eye size={16} />}</button></div>
                  <span className="jw-hint">At least 8 characters, not only numbers.</span>
                </div>
                {error && <div className="jw-error" role="alert"><AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} /> {error}</div>}
                <button type="submit" className="jw-btn" disabled={busy} data-join-button>
                  {busy ? <Loader2 size={16} className="jw-spin" /> : null} Create my profile and join <ArrowRight size={16} />
                </button>
              </form>
            ) : (
              <form onSubmit={signIn}>
                <div className="jw-field"><label htmlFor="jw-email2">Email</label>
                  <input id="jw-email2" type="email" className="jw-input" value={form.email} onChange={e => set('email', e.target.value)} required autoComplete="email" /></div>
                <div className="jw-field"><label htmlFor="jw-pw2">Password</label>
                  <div className="jw-pw"><input id="jw-pw2" type={showPw ? 'text' : 'password'} className="jw-input" value={form.password} onChange={e => set('password', e.target.value)} required autoComplete="current-password" />
                    <button type="button" className="jw-eye" onClick={() => setShowPw(v => !v)} aria-label={showPw ? 'Hide password' : 'Show password'}>{showPw ? <EyeOff size={16} /> : <Eye size={16} />}</button></div>
                  <Link to="/forgot-password" className="jw-hint" style={{ color: '#1976D2', fontWeight: 600 }}>Forgot your password?</Link>
                </div>
                {error && <div className="jw-error" role="alert"><AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} /> {error}</div>}
                <button type="submit" className="jw-btn" disabled={busy} data-signin-button>
                  {busy ? <Loader2 size={16} className="jw-spin" /> : null} Sign in to continue <ArrowRight size={16} />
                </button>
              </form>
            )}
          </div>
        );
      }
      content = (
        <>
          {header}
          {roleBox}
          {noteBox}
          <div className="jw-body">
            {body}
            <p className="jw-small">This invitation works until {day(preview.expires_at)}.</p>
          </div>
        </>
      );
    }
  }

  return (
    <div className="jw-page">
      <style>{CSS}</style>
      <div className="jw-card">{content}</div>
    </div>
  );
}
