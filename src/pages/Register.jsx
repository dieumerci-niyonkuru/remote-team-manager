import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User, Mail, Lock, Eye, EyeOff, ArrowRight, Briefcase, Shield, Check } from 'lucide-react';
import { auth } from '../services/api';
import { useStore } from '../store';
import toast from 'react-hot-toast';

export default function Register() {
  const [form, setForm] = useState({ first_name: '', last_name: '', email: '', password: '', password2: '' });
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const { setUser } = useStore();
  const navigate = useNavigate();

  const set = (k, v) => setForm(prev => ({ ...prev, [k]: v }));

  const valid = form.first_name.trim() && form.email.trim() && form.password && form.password === form.password2 && form.password.length >= 8;

  const handleSubmit = async e => {
    e.preventDefault();
    if (!valid) return;
    setLoading(true);
    try {
      await auth.register({
        first_name: form.first_name, last_name: form.last_name,
        email: form.email, password: form.password, password2: form.password2,
      });
      const login = await auth.login({ email: form.email, password: form.password });
      localStorage.setItem('rtm_access', login.data.access);
      localStorage.setItem('rtm_refresh', login.data.refresh);
      const me = await auth.me();
      setUser(me.data);
      toast.success('Welcome to RemoTeam!');
      navigate('/dashboard');
    } catch (err) {
      const data = err.response?.data;
      const msg = typeof data === 'string' ? data
        : data?.email?.[0] || data?.password?.[0] || data?.detail || data?.error || 'Registration failed';
      toast.error(msg);
    } finally { setLoading(false); }
  };

  const inputStyle = {
    width: '100%', padding: '12px 14px 12px 40px', borderRadius: 12, fontSize: 14,
    background: 'var(--bg)', border: '1.5px solid var(--border2)',
    color: 'var(--text)', outline: 'none', boxSizing: 'border-box',
    fontFamily: 'inherit', transition: 'border-color 0.2s, box-shadow 0.2s',
  };

  const focusInput = e => { e.target.style.borderColor = '#1976D2'; e.target.style.boxShadow = '0 0 0 3px rgba(25,118,210,0.12)'; };
  const blurInput = e => { e.target.style.borderColor = 'var(--border2)'; e.target.style.boxShadow = 'none'; };

  const pwChecks = [
    { ok: form.password.length >= 8, text: 'At least 8 characters' },
    { ok: form.password && form.password === form.password2, text: 'Passwords match' },
  ];

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)', padding: 24, position: 'relative' }}>
      <div style={{ position: 'absolute', top: '10%', left: '15%', width: 160, height: 160, borderRadius: '50%', background: 'rgba(25,118,210,0.04)', pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', bottom: '15%', right: '10%', width: 120, height: 120, borderRadius: '50%', background: 'rgba(25,118,210,0.03)', pointerEvents: 'none' }} />

      <div style={{ width: '100%', maxWidth: 440 }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, textDecoration: 'none', marginBottom: 16 }}>
            <img src="/remoteteam-logo.png" alt="RemoTeam" style={{ width: 48, height: 48, borderRadius: '50%', objectFit: 'cover', background: '#fff', padding: 2, border: '1.5px solid rgba(25,118,210,0.15)' }} />
            <span style={{ fontSize: 20, fontWeight: 900, letterSpacing: '-0.03em', color: 'var(--text)' }}>
              Remo<span style={{ color: '#1976D2' }}>Team</span>
            </span>
          </Link>
          <h1 style={{ fontSize: 28, fontWeight: 800, color: 'var(--text)', margin: '16px 0 6px', letterSpacing: '-0.02em' }}>
            Create your workspace
          </h1>
          <p style={{ color: 'var(--text3)', fontSize: 14, margin: 0, lineHeight: 1.5 }}>
            Get started free — no credit card required
          </p>
        </div>

        {/* Form Card */}
        <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 18, padding: 'clamp(24px,4vw,32px)', boxShadow: '0 8px 40px rgba(0,0,0,0.06)' }}>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
                  First name
                </label>
                <div style={{ position: 'relative' }}>
                  <User size={15} style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
                  <input type="text" required value={form.first_name} onChange={e => set('first_name', e.target.value)}
                    placeholder="Dieu Merci" autoFocus autoComplete="given-name"
                    style={inputStyle} onFocus={focusInput} onBlur={blurInput} />
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
                  Last name
                </label>
                <div style={{ position: 'relative' }}>
                  <Briefcase size={15} style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
                  <input type="text" value={form.last_name} onChange={e => set('last_name', e.target.value)}
                    placeholder="Niyonkuru" autoComplete="family-name"
                    style={inputStyle} onFocus={focusInput} onBlur={blurInput} />
                </div>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
                Work email
              </label>
              <div style={{ position: 'relative' }}>
                <Mail size={15} style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
                <input type="email" required value={form.email} onChange={e => set('email', e.target.value)}
                  placeholder="name@company.com" autoComplete="email"
                  style={inputStyle} onFocus={focusInput} onBlur={blurInput} />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
                Password
              </label>
              <div style={{ position: 'relative' }}>
                <Lock size={15} style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
                <input type={showPw ? 'text' : 'password'} required value={form.password} onChange={e => set('password', e.target.value)}
                  placeholder="Create a password" autoComplete="new-password"
                  style={inputStyle} onFocus={focusInput} onBlur={blurInput} />
                <button type="button" onClick={() => setShowPw(!showPw)}
                  style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: 2 }}>
                  {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
                Confirm password
              </label>
              <div style={{ position: 'relative' }}>
                <Lock size={15} style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
                <input type={showPw ? 'text' : 'password'} required value={form.password2} onChange={e => set('password2', e.target.value)}
                  placeholder="Confirm your password" autoComplete="new-password"
                  style={inputStyle} onFocus={focusInput} onBlur={blurInput} />
              </div>
            </div>

            {/* Password checks */}
            {form.password && (
              <div style={{ display: 'flex', gap: 16, fontSize: 12, color: 'var(--text3)' }}>
                {pwChecks.map((c, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 5, color: c.ok ? '#10b981' : 'var(--text3)' }}>
                    <Check size={12} /> {c.text}
                  </div>
                ))}
              </div>
            )}

            <button type="submit" disabled={loading || !valid}
              style={{
                width: '100%', padding: 13, borderRadius: 12, fontSize: 14, fontWeight: 700,
                background: loading || !valid ? 'var(--bg3)' : 'linear-gradient(135deg, #1976D2, #2196F3)',
                color: loading || !valid ? 'var(--text3)' : '#fff',
                border: 'none', cursor: loading || !valid ? 'default' : 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                fontFamily: 'inherit', transition: 'all 0.2s',
                boxShadow: loading || !valid ? 'none' : '0 8px 24px rgba(25,118,210,0.3)',
              }}>
              {loading ? (
                <><span style={{ width: 16, height: 16, border: '2px solid rgba(255,255,255,0.3)', borderTop: '2px solid #fff', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.7s linear infinite' }} /> Creating workspace...</>
              ) : (<>Open RemoTeam <ArrowRight size={15} /></>)}
            </button>
          </form>

          {/* Divider */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, margin: '20px 0' }}>
            <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
            <span style={{ fontSize: 12, color: 'var(--text3)', fontWeight: 600, whiteSpace: 'nowrap' }}>Or continue with</span>
            <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
          </div>

          {/* Social Login Buttons */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[
              { name: 'Google', color: '#4285F4', icon: <svg width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.9 33.6 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.2-2.7-.4-3.9z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.4 15.5 18.8 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.3 35.2 26.7 36 24 36c-5.3 0-9.8-3.4-11.4-8.1l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.8 39.3 44 34 44 24c0-1.3-.2-2.7-.4-3.9z"/></svg> },
              { name: 'Microsoft', color: '#00A4EF', icon: <svg width="18" height="18" viewBox="0 0 21 21"><rect x="1" y="1" width="9" height="9" fill="#F25022"/><rect x="11" y="1" width="9" height="9" fill="#7FBA00"/><rect x="1" y="11" width="9" height="9" fill="#00A4EF"/><rect x="11" y="11" width="9" height="9" fill="#FFB900"/></svg> },
              { name: 'Apple', color: '#000', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/></svg> },
              { name: 'GitHub', color: '#181717', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/></svg> },
            ].map(s => (
              <button key={s.name} type="button" onClick={() => toast(`${s.name} SSO coming soon!`)}
                style={{
                  width: '100%', padding: 11, borderRadius: 12, fontSize: 14, fontWeight: 600,
                  background: 'var(--bg)', border: '1.5px solid var(--border)',
                  color: 'var(--text)', cursor: 'pointer', fontFamily: 'inherit',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
                  transition: 'all 0.2s',
                }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = '#1976D2'; e.currentTarget.style.background = 'var(--bg2)'; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.background = 'var(--bg)'; }}
              >
                {s.icon} {s.name}
              </button>
            ))}
          </div>

          <div style={{ marginTop: 16, padding: '10px 14px', background: 'var(--bg3)', borderRadius: 10, display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, color: 'var(--text3)' }}>
            <Shield size={13} style={{ color: '#1976D2', flexShrink: 0 }} />
            <span>Your data is encrypted and securely stored</span>
          </div>

          <p style={{ fontSize: 11, color: 'var(--text3)', margin: '12px 0 0', textAlign: 'center', lineHeight: 1.5 }}>
            By signing up, you acknowledge the <a href="/privacy" style={{ color: '#1976D2', textDecoration: 'underline' }}>RemoTeam Privacy Policy</a>
          </p>
        </div>

        <p style={{ textAlign: 'center', marginTop: 24, fontSize: 13, color: 'var(--text3)' }}>
          Already have an account? <Link to="/login" style={{ color: '#1976D2', fontWeight: 700, textDecoration: 'none' }}>Sign in</Link>
        </p>
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
