import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight, Check } from 'lucide-react';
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

  const pwChecks = [
    { ok: form.password.length >= 8, text: 'At least 8 characters' },
    { ok: form.password && form.password === form.password2, text: 'Passwords match' },
  ];

  return (
    <div className="auth-page">
      <style>{authStyles}</style>
      <div className="auth-container">
        <div className="auth-header">
          <Link to="/" className="auth-logo">
            <img src="/remoteteam-logo.png" alt="RemoTeam" className="auth-logo-img" />
            RemoTeam
          </Link>
          <h1>Create your workspace</h1>
          <p className="auth-subtitle">Get started free — no credit card required</p>
        </div>

        <div className="auth-card">
          <form onSubmit={handleSubmit} className="auth-form">
            <div className="auth-name-row">
              <div className="auth-field">
                <label>First name <span className="auth-req">*</span></label>
                <input type="text" required value={form.first_name} onChange={e => set('first_name', e.target.value)}
                  placeholder="Dieu Merci" autoFocus autoComplete="given-name" />
              </div>
              <div className="auth-field">
                <label>Last name</label>
                <input type="text" value={form.last_name} onChange={e => set('last_name', e.target.value)}
                  placeholder="Niyonkuru" autoComplete="family-name" />
              </div>
            </div>

            <div className="auth-field">
              <label>Email address <span className="auth-req">*</span></label>
              <input type="email" required value={form.email} onChange={e => set('email', e.target.value)}
                placeholder="name@company.com" autoComplete="email" />
            </div>

            <div className="auth-field">
              <label>Password <span className="auth-req">*</span></label>
              <div className="auth-pw-wrap">
                <input type={showPw ? 'text' : 'password'} required value={form.password}
                  onChange={e => set('password', e.target.value)}
                  placeholder="Create a password" autoComplete="new-password" />
                <button type="button" className="auth-pw-toggle" onClick={() => setShowPw(!showPw)}>
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="auth-field">
              <label>Confirm password <span className="auth-req">*</span></label>
              <div className="auth-pw-wrap">
                <input type={showPw ? 'text' : 'password'} required value={form.password2}
                  onChange={e => set('password2', e.target.value)}
                  placeholder="Confirm your password" autoComplete="new-password" />
              </div>
            </div>

            {form.password && (
              <div className="auth-checks">
                {pwChecks.map((c, i) => (
                  <div key={i} className={`auth-check${c.ok ? ' ok' : ''}`}>
                    <Check size={12} /> {c.text}
                  </div>
                ))}
              </div>
            )}

            <button type="submit" disabled={loading || !valid} className="auth-submit">
              {loading ? (
                <><span className="auth-spinner" /> Creating workspace...</>
              ) : (<>Sign up for free <ArrowRight size={15} /></>)}
            </button>
          </form>

          <div className="auth-divider">
            <span>Or continue with</span>
          </div>

          <div className="auth-social-row">
            {[
              { name: 'Google', icon: <svg width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.9 33.6 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.2-2.7-.4-3.9z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.4 15.5 18.8 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.3 35.2 26.7 36 24 36c-5.3 0-9.8-3.4-11.4-8.1l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.8 39.3 44 34 44 24c0-1.3-.2-2.7-.4-3.9z"/></svg> },
              { name: 'Microsoft', icon: <svg width="18" height="18" viewBox="0 0 21 21"><rect x="1" y="1" width="9" height="9" fill="#F25022"/><rect x="11" y="1" width="9" height="9" fill="#7FBA00"/><rect x="1" y="11" width="9" height="9" fill="#00A4EF"/><rect x="11" y="11" width="9" height="9" fill="#FFB900"/></svg> },
              { name: 'Apple', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/></svg> },
              { name: 'GitHub', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/></svg> },
            ].map(s => (
              <button key={s.name} type="button" className="auth-social-btn"
                onClick={() => toast(`${s.name} SSO coming soon!`)}>
                {s.icon}
              </button>
            ))}
          </div>

          <p className="auth-notice">
            By signing up, you agree to the <Link to="/terms">Terms of Use</Link> and acknowledge the <Link to="/privacy">Privacy Policy</Link>.
          </p>
        </div>

        <p className="auth-switch">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

const authStyles = `
  .auth-page {
    min-height: 100vh; display: flex; align-items: center; justify-content: center;
    background: var(--bg); padding: 24px;
  }
  .auth-container { width: 100%; max-width: 440px; }

  .auth-header { text-align: center; margin-bottom: 28px; }
  .auth-logo {
    display: inline-flex; align-items: center; gap: 9px;
    font-size: 20px; font-weight: 900; color: var(--text);
    text-decoration: none; letter-spacing: -0.03em; margin-bottom: 16px;
  }
  .auth-logo-img { width: 32px; height: 32px; border-radius: 8px; }
  .auth-header h1 {
    font-size: 22px; font-weight: 800; color: var(--text);
    margin: 0; letter-spacing: -0.02em;
  }
  .auth-subtitle {
    font-size: 14px; color: var(--text3); margin: 6px 0 0;
  }

  .auth-card {
    background: var(--bg); border: 1px solid var(--border);
    border-radius: 16px; padding: 28px;
  }

  .auth-form { display: flex; flex-direction: column; gap: 16px; }

  .auth-field label {
    display: block; font-size: 14px; font-weight: 600; color: var(--text);
    margin-bottom: 6px;
  }
  .auth-req { color: #dc2626; }
  .auth-label-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; }
  .auth-label-row label { margin-bottom: 0; }
  .auth-forgot { font-size: 13px; color: var(--text2); text-decoration: underline; font-weight: 500; }
  .auth-forgot:hover { color: var(--text); }

  .auth-field input, .auth-pw-wrap input {
    width: 100%; padding: 11px 14px; border-radius: 10px; font-size: 14px;
    background: var(--bg); border: 1.5px solid var(--border);
    color: var(--text); outline: none; box-sizing: border-box;
    font-family: inherit; transition: border-color 0.15s;
  }
  .auth-field input:focus, .auth-pw-wrap input:focus {
    border-color: var(--text);
  }
  .auth-field input::placeholder, .auth-pw-wrap input::placeholder {
    color: var(--text3);
  }

  .auth-pw-wrap { position: relative; }
  .auth-pw-wrap input { padding-right: 42px; }
  .auth-pw-toggle {
    position: absolute; right: 12px; top: 50%; transform: translateY(-50%);
    background: none; border: none; color: var(--text3); cursor: pointer; padding: 2px;
  }
  .auth-pw-toggle:hover { color: var(--text); }

  .auth-submit {
    width: 100%; padding: 12px; border-radius: 10px; font-size: 14px; font-weight: 700;
    background: var(--text); color: var(--bg); border: none;
    cursor: pointer; font-family: inherit; transition: opacity 0.15s;
    display: flex; align-items: center; justify-content: center; gap: 8px;
    margin-top: 4px;
  }
  .auth-submit:hover { opacity: 0.85; }
  .auth-submit:disabled { opacity: 0.4; cursor: default; }
  .auth-spinner {
    width: 15px; height: 15px; border: 2px solid rgba(255,255,255,0.3);
    border-top: 2px solid #fff; border-radius: 50%;
    display: inline-block; animation: spin 0.7s linear infinite;
  }

  .auth-divider {
    display: flex; align-items: center; gap: 14px; margin: 20px 0;
  }
  .auth-divider::before, .auth-divider::after {
    content: ''; flex: 1; height: 1px; background: var(--border);
  }
  .auth-divider span { font-size: 12px; color: var(--text3); font-weight: 500; white-space: nowrap; }

  .auth-social-row { display: flex; gap: 10px; }
  .auth-social-btn {
    flex: 1; padding: 10px; border-radius: 10px; background: var(--bg);
    border: 1.5px solid var(--border); color: var(--text); cursor: pointer;
    display: flex; align-items: center; justify-content: center;
    transition: border-color 0.15s;
  }
  .auth-social-btn:hover { border-color: var(--text3); }

  .auth-notice {
    font-size: 12px; color: var(--text3); margin: 18px 0 0; text-align: center; line-height: 1.6;
  }
  .auth-notice a { color: var(--text2); text-decoration: underline; }
  .auth-notice a:hover { color: var(--text); }

  .auth-switch {
    text-align: center; margin-top: 20px; font-size: 14px; color: var(--text3);
  }
  .auth-switch a { color: var(--text); font-weight: 700; text-decoration: none; }
  .auth-switch a:hover { text-decoration: underline; }

  .auth-name-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }

  .auth-checks {
    display: flex; flex-wrap: wrap; gap: 10px 18px; font-size: 12px; margin-top: -4px;
  }
  .auth-check { display: flex; align-items: center; gap: 5px; color: var(--text3); }
  .auth-check.ok { color: #10b981; }

  @media (max-width: 480px) {
    .auth-card { padding: 20px; }
    .auth-name-row { grid-template-columns: 1fr; }
  }
`;
