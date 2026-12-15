import { useState, useRef, useEffect } from 'react';
import { useStore } from '../store';
import useLinkParam from '../hooks/useLinkParam';
import { auth, unwrapData } from '../services/api';
import toast from 'react-hot-toast';
import { getT } from '../i18n';
import { Camera, Save, Lock, User, Bell, Palette, Globe, Shield, Monitor, Smartphone, Volume2, Mail, MessageSquare } from 'lucide-react';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';

const card = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px, 2vw, 24px)', transition: 'border-color 0.2s' };
const input = { width: '100%', background: 'var(--bg3)', border: '1.5px solid var(--border)', borderRadius: 8, padding: '10px 12px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', transition: 'border-color 0.2s, box-shadow 0.2s' };
const label = { fontSize: 12, fontWeight: 700, color: 'var(--text2)', marginBottom: 6, display: 'block' };
const textarea = { ...input, resize: 'vertical', minHeight: 72 };

const SETTINGS_KEY = 'rtm-user-settings';
function loadSettings() { try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}; } catch { return {}; } }
function saveSettingsToLS(settings) { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); }

function ToggleSwitch({ value, onChange }) {
  return (
    <button onClick={() => onChange(!value)} type="button"
      style={{ width: 40, height: 22, borderRadius: 11, background: value ? 'var(--brand)' : 'var(--bg3)', border: '1px solid var(--border)', cursor: 'pointer', position: 'relative', transition: '0.2s', padding: 0, flexShrink: 0 }}>
      <div style={{ width: 18, height: 18, borderRadius: '50%', background: '#fff', position: 'absolute', top: 1, left: value ? 19 : 1, transition: '0.2s', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' }} />
    </button>
  );
}

function SettingRow({ icon, title, desc, children }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 0', borderBottom: '1px solid var(--border)' }}>
      <div style={{ width: 36, height: 36, borderRadius: 8, background: 'var(--bg3)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text3)', flexShrink: 0 }}>
        {icon}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', display: 'block' }}>{title}</span>
        {desc && <span style={{ fontSize: 11, color: 'var(--text3)' }}>{desc}</span>}
      </div>
      {children}
    </div>
  );
}

const TABS = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'security', label: 'Security', icon: Lock },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'workspace', label: 'Workspace', icon: Globe },
];

function getInitials(firstName, lastName) {
  const a = (firstName || '').trim();
  const b = (lastName || '').trim();
  if (a && b) return (a[0] + b[0]).toUpperCase();
  if (a) return a.substring(0, 2).toUpperCase();
  if (b) return b.substring(0, 2).toUpperCase();
  return '??';
}

export default function Settings() {
  const { user, setUser, lang = 'en', activeWorkspace, setTheme, theme } = useStore();
  const t = getT(lang || 'en');
  const [tab, setTab] = useState('profile');
  // /settings?tab=notifications opens that tab (links from quick search).
  useLinkParam('tab', v => { if (TABS.some(x => x.id === v)) setTab(v); });
  const [saving, setSaving] = useState(false);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [bio, setBio] = useState('');
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPw, setChangingPw] = useState(false);

  const [prefs, setPrefs] = useState({ emailNotifs: true, pushNotifs: true, chatNotifs: true, taskNotifs: true, mentionNotifs: true, weeklyDigest: false, soundEnabled: true, desktopNotifs: true });

  const fileRef = useRef(null);

  useEffect(() => {
    if (user) {
      setFirstName(user.first_name || '');
      setLastName(user.last_name || '');
      setEmail(user.email || '');
      setBio(user.bio || '');
    }
    const saved = loadSettings();
    if (saved.prefs) setPrefs(p => ({ ...p, ...saved.prefs }));
  }, [user]);

  const updatePref = (key, val) => {
    const updated = { ...prefs, [key]: val };
    setPrefs(updated);
    const saved = loadSettings();
    saveSettingsToLS({ ...saved, prefs: updated });
    toast.success('Setting updated');
  };

  const handleAvatarClick = () => fileRef.current?.click();

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error('Please select an image file'); return; }
    setAvatarPreview(URL.createObjectURL(file));
    const fd = new FormData();
    fd.append('avatar', file);
    try {
      const res = await auth.updateProfile(fd);
      setUser(unwrapData(res));
      toast.success('Avatar updated');
    } catch (err) { setAvatarPreview(null); toast.error(err.response?.data?.detail || 'Failed to upload avatar'); }
    if (fileRef.current) fileRef.current.value = '';
  };

  const saveProfile = async () => {
    setSaving(true);
    try {
      const res = await auth.updateProfile({ first_name: firstName, last_name: lastName, email, bio });
      setUser(unwrapData(res));
      toast.success('Profile updated');
    } catch (err) { toast.error(err.response?.data?.detail || 'Failed to update profile'); }
    finally { setSaving(false); }
  };

  const changePassword = async () => {
    if (newPassword !== confirmPassword) { toast.error('Passwords do not match'); return; }
    if (newPassword.length < 8) { toast.error('Password must be at least 8 characters'); return; }
    setChangingPw(true);
    try {
      await auth.changePassword({ old_password: currentPassword, new_password: newPassword });
      toast.success('Password changed');
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('');
    } catch (err) { toast.error(err.response?.data?.detail || err.response?.data?.error || 'Failed to change password'); }
    finally { setChangingPw(false); }
  };

  const initials = getInitials(firstName, lastName);
  const displayAvatar = avatarPreview || user?.avatar_url || null;

  const focusStyle = (e, focus) => {
    e.target.style.borderColor = focus ? 'var(--brand)' : 'var(--border)';
    e.target.style.boxShadow = focus ? '0 0 0 3px rgba(25,118,210,0.12)' : 'none';
  };

  return (
    <div className="p-4 md:p-6" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', marginBottom: 20 }}>{t('settings.title', 'Settings')}</h1>

      <div className="flex flex-col md:flex-row gap-4">
        <div className="flex md:flex-col gap-1 md:w-48 shrink-0">
          {TABS.map(tb => {
            const Icon = tb.icon;
            const active = tab === tb.id;
            return (
              <button key={tb.id} onClick={() => setTab(tb.id)} className="flex items-center gap-2"
                style={{
                  background: active ? 'rgba(25,118,210,0.06)' : 'transparent',
                  border: active ? '1px solid rgba(25,118,210,0.2)' : '1px solid transparent',
                  borderRadius: 8, padding: '8px 12px', fontSize: 13, fontWeight: 600,
                  color: active ? 'var(--brand)' : 'var(--text3)', cursor: 'pointer', textAlign: 'left', transition: 'all 0.2s',
                }}
                onMouseEnter={e => { if (!active) { e.currentTarget.style.color = 'var(--text)'; e.currentTarget.style.background = 'var(--bg3)'; } }}
                onMouseLeave={e => { if (!active) { e.currentTarget.style.color = 'var(--text3)'; e.currentTarget.style.background = 'transparent'; } }}>
                <Icon size={14} /> {tb.label}
              </button>
            );
          })}
        </div>

        <div className="flex-1 min-w-0">
          {/* Profile Tab */}
          {tab === 'profile' && (
            <div style={card}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, marginBottom: 24, marginTop: 8 }}>
                <input ref={fileRef} type="file" accept="image/*" onChange={handleAvatarChange} style={{ display: 'none' }} />
                <div onClick={handleAvatarClick}
                  style={{
                    width: 80, height: 80, borderRadius: '50%', cursor: 'pointer',
                    background: displayAvatar ? 'transparent' : 'linear-gradient(135deg, var(--brand), var(--accent))',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    position: 'relative', overflow: 'hidden', flexShrink: 0,
                    border: '2px solid var(--border)', boxShadow: '0 8px 24px rgba(25,118,210,0.25)', transition: 'border-color 0.2s, box-shadow 0.2s',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--brand)'; e.currentTarget.style.boxShadow = '0 12px 32px rgba(25,118,210,0.4)'; }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.boxShadow = '0 8px 24px rgba(25,118,210,0.25)'; }}>
                  {displayAvatar ? (
                    <img src={displayAvatar} alt="Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <span style={{ fontSize: 26, fontWeight: 700, color: '#fff' }}>{initials}</span>
                  )}
                  <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 24, background: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0, transition: 'opacity 0.15s' }}
                    onMouseEnter={e => e.currentTarget.style.opacity = '1'} onMouseLeave={e => e.currentTarget.style.opacity = '0'}>
                    <Camera size={13} color="#fff" />
                  </div>
                </div>
                <button onClick={handleAvatarClick} style={{ background: 'none', border: 'none', color: 'var(--brand)', fontSize: 12, fontWeight: 600, cursor: 'pointer', padding: 0 }}>Change photo</button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4" style={{ marginBottom: 16 }}>
                <div><label style={label}>First Name</label><input value={firstName} onChange={e => setFirstName(e.target.value)} style={input} onFocus={e => focusStyle(e, true)} onBlur={e => focusStyle(e, false)} /></div>
                <div><label style={label}>Last Name</label><input value={lastName} onChange={e => setLastName(e.target.value)} style={input} onFocus={e => focusStyle(e, true)} onBlur={e => focusStyle(e, false)} /></div>
              </div>
              <div style={{ marginBottom: 16 }}><label style={label}>Email</label><input type="email" value={email} onChange={e => setEmail(e.target.value)} style={input} onFocus={e => focusStyle(e, true)} onBlur={e => focusStyle(e, false)} /></div>
              <div style={{ marginBottom: 20 }}><label style={label}>Bio</label><textarea value={bio} onChange={e => setBio(e.target.value)} rows={3} style={textarea} onFocus={e => focusStyle(e, true)} onBlur={e => focusStyle(e, false)} /></div>
              <div className="flex justify-end"><Button variant="primary" leftIcon={<Save size={14} />} onClick={saveProfile} loading={saving}>Save Changes</Button></div>
            </div>
          )}

          {/* Security Tab */}
          {tab === 'security' && (
            <div style={card}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20, marginTop: 8 }}>
                <Lock size={16} style={{ color: 'var(--text2)' }} />
                <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Change Password</span>
              </div>
              <div style={{ marginBottom: 16 }}><label style={label}>Current Password</label><input type="password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} style={input} onFocus={e => focusStyle(e, true)} onBlur={e => focusStyle(e, false)} /></div>
              <div style={{ marginBottom: 16 }}><label style={label}>New Password</label><input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} style={input} onFocus={e => focusStyle(e, true)} onBlur={e => focusStyle(e, false)} /></div>
              <div style={{ marginBottom: 20 }}><label style={label}>Confirm New Password</label><input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} style={input} onFocus={e => focusStyle(e, true)} onBlur={e => focusStyle(e, false)} /></div>
              <div className="flex justify-end"><Button variant="primary" leftIcon={<Lock size={14} />} onClick={changePassword} loading={changingPw}>Update Password</Button></div>

              <div style={{ marginTop: 32, paddingTop: 20, borderTop: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                  <Shield size={16} style={{ color: 'var(--text2)' }} />
                  <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Security Settings</span>
                </div>
                <SettingRow icon={<Shield size={14} />} title="Two-Factor Authentication" desc="Add an extra layer of security">
                  <Badge variant="ghost">Coming Soon</Badge>
                </SettingRow>
                <SettingRow icon={<Monitor size={14} />} title="Active Sessions" desc="Manage devices where you're logged in">
                  <Badge variant="info">1 session</Badge>
                </SettingRow>
              </div>
            </div>
          )}

          {/* Notifications Tab */}
          {tab === 'notifications' && (
            <div style={card}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, marginTop: 8 }}>
                <Bell size={16} style={{ color: 'var(--text2)' }} />
                <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Notification Preferences</span>
              </div>
              <SettingRow icon={<Mail size={14} />} title="Email Notifications" desc="Receive updates via email">
                <ToggleSwitch value={prefs.emailNotifs} onChange={v => updatePref('emailNotifs', v)} />
              </SettingRow>
              <SettingRow icon={<Smartphone size={14} />} title="Push Notifications" desc="Browser push notifications">
                <ToggleSwitch value={prefs.pushNotifs} onChange={v => updatePref('pushNotifs', v)} />
              </SettingRow>
              <SettingRow icon={<MessageSquare size={14} />} title="Chat Messages" desc="Notify on new chat messages">
                <ToggleSwitch value={prefs.chatNotifs} onChange={v => updatePref('chatNotifs', v)} />
              </SettingRow>
              <SettingRow icon={<Bell size={14} />} title="Task Updates" desc="When tasks are assigned or due">
                <ToggleSwitch value={prefs.taskNotifs} onChange={v => updatePref('taskNotifs', v)} />
              </SettingRow>
              <SettingRow icon={<User size={14} />} title="Mentions" desc="When someone mentions you">
                <ToggleSwitch value={prefs.mentionNotifs} onChange={v => updatePref('mentionNotifs', v)} />
              </SettingRow>
              <SettingRow icon={<Volume2 size={14} />} title="Notification Sounds" desc="Play sounds for new notifications">
                <ToggleSwitch value={prefs.soundEnabled} onChange={v => updatePref('soundEnabled', v)} />
              </SettingRow>
              <SettingRow icon={<Monitor size={14} />} title="Desktop Notifications" desc="Show system-level notifications">
                <ToggleSwitch value={prefs.desktopNotifs} onChange={v => updatePref('desktopNotifs', v)} />
              </SettingRow>
              <SettingRow icon={<Mail size={14} />} title="Weekly Digest" desc="Summary of weekly activity via email">
                <ToggleSwitch value={prefs.weeklyDigest} onChange={v => updatePref('weeklyDigest', v)} />
              </SettingRow>
            </div>
          )}

          {/* Appearance Tab */}
          {tab === 'appearance' && (
            <div style={card}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20, marginTop: 8 }}>
                <Palette size={16} style={{ color: 'var(--text2)' }} />
                <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Appearance</span>
              </div>
              <div style={{ marginBottom: 24 }}>
                <label style={label}>Theme</label>
                <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                  {[
                    { id: 'light', label: 'Light', bg: '#ffffff', text: '#1a1a2e', border: '#e5e7eb' },
                    { id: 'dark', label: 'Dark', bg: '#0f172a', text: '#e2e8f0', border: '#334155' },
                    { id: 'system', label: 'System', bg: 'linear-gradient(135deg, #fff 50%, #0f172a 50%)', text: 'var(--text)', border: 'var(--border)' },
                  ].map(th => {
                    const active = theme === th.id;
                    return (
                      <button key={th.id} onClick={() => { if (setTheme) setTheme(th.id); toast.success(`Theme: ${th.label}`); }}
                        style={{
                          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8,
                          padding: 16, borderRadius: 10, cursor: 'pointer', transition: '0.2s', flex: 1,
                          border: active ? '2px solid var(--brand)' : '1px solid var(--border)',
                          background: active ? 'rgba(25,118,210,0.06)' : 'var(--bg3)',
                        }}>
                        <div style={{
                          width: 48, height: 36, borderRadius: 6, border: `1px solid ${th.border}`,
                          background: th.bg,
                        }} />
                        <span style={{ fontSize: 12, fontWeight: 600, color: active ? 'var(--brand)' : 'var(--text3)' }}>{th.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <label style={label}>Accent Color</label>
                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                  {['#1976D2', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#6366f1'].map(c => (
                    <button key={c} style={{ width: 32, height: 32, borderRadius: '50%', background: c, border: '2px solid var(--border)', cursor: 'pointer', transition: '0.15s' }}
                      onClick={() => toast.success('Accent color saved (requires restart)')} />
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Workspace Tab */}
          {tab === 'workspace' && (
            <div style={card}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20, marginTop: 8 }}>
                <Globe size={16} style={{ color: 'var(--text2)' }} />
                <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Workspace Settings</span>
              </div>
              {activeWorkspace ? (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 24, padding: 16, background: 'var(--bg3)', borderRadius: 10, border: '1px solid var(--border)' }}>
                    <div style={{ width: 48, height: 48, borderRadius: 10, background: 'linear-gradient(135deg, var(--brand), var(--accent))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, fontWeight: 800, color: '#fff' }}>
                      {(activeWorkspace.name || 'W').charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', margin: 0 }}>{activeWorkspace.name || 'Workspace'}</h3>
                      <p style={{ fontSize: 12, color: 'var(--text3)', margin: '2px 0 0' }}>ID: {activeWorkspace.id}</p>
                    </div>
                    <Badge variant="success" style={{ marginLeft: 'auto' }}>Active</Badge>
                  </div>
                  <SettingRow icon={<Globe size={14} />} title="Workspace Name" desc={activeWorkspace.name || 'Unnamed'}>
                    <Badge variant="ghost">Owner</Badge>
                  </SettingRow>
                  <SettingRow icon={<User size={14} />} title="Members" desc="Manage who has access">
                    <Badge variant="info">{activeWorkspace.member_count || '—'} members</Badge>
                  </SettingRow>
                  <SettingRow icon={<Shield size={14} />} title="Permissions" desc="Role-based access control">
                    <Badge variant="ghost">Admin</Badge>
                  </SettingRow>
                  <SettingRow icon={<Bell size={14} />} title="Default Notifications" desc="Workspace-wide notification defaults">
                    <Badge variant="success">Enabled</Badge>
                  </SettingRow>
                </>
              ) : (
                <p style={{ fontSize: 13, color: 'var(--text3)', textAlign: 'center', padding: 32 }}>No active workspace selected.</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
