// Sign in. Shares its frame with sign up and password reset (AuthLayout).
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';
import { auth } from '../services/api';
import { useStore } from '../store';
import AuthLayout from '../components/auth/AuthLayout';

// Only send people back to a page inside the app, never to another site.
function safeReturn(state) {
  const from = state?.from;
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') && from !== '/login'
    ? from : '/dashboard';
}

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { setUser } = useStore();
  const navigate = useNavigate();
  const location = useLocation();

  const handleSubmit = async e => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await auth.login({ email: email.trim(), password });
      localStorage.setItem('rtm_access', data.access);
      localStorage.setItem('rtm_refresh', data.refresh);
      const me = await auth.me();
      setUser(me.data);
      toast.success(`Welcome back${me.data?.first_name ? `, ${me.data.first_name}` : ''}`);
      navigate(safeReturn(location.state), { replace: true });
    } catch (err) {
      const status = err.response?.status;
      const msg = err.response?.data?.detail || err.response?.data?.error;
      if (!err.response) setError('We couldn\'t reach RemoTeam. Check your connection and try again.');
      else if (status === 429) setError('Too many attempts. Wait a minute, then try again.');
      else if (status === 401 || status === 400) setError('That email and password don\'t match an account. Check them, or reset your password.');
      else setError(typeof msg === 'string' && msg ? msg : 'Something went wrong signing in. Try again in a moment.');
    } finally { setLoading(false); }
  };

  return (
    <AuthLayout>
      <style>{LOGIN_CSS}</style>
      <div className="auth-header">
        <img src="/remoteteam-logo.png" alt="" className="auth-mark" />
        <h1>Welcome back</h1>
        <p className="auth-subtitle">Sign in to pick up where your team left off.</p>
      </div>

      <div className="auth-card">
        <form onSubmit={handleSubmit} className="auth-form" noValidate data-login-form>
          {error && <div className="lg-alert" role="alert" data-login-error>{error}</div>}

          <div className="auth-field">
            <label htmlFor="login-email">Email address</label>
            <input id="login-email" type="email" required value={email} autoFocus autoComplete="email"
              onChange={e => { setEmail(e.target.value); if (error) setError(''); }}
              placeholder="name@company.com" aria-invalid={error ? 'true' : undefined} />
          </div>

          <div className="auth-field">
            <div className="auth-label-row">
              <label htmlFor="login-password">Password</label>
              <Link to="/forgot-password" className="auth-forgot">Forgot password?</Link>
            </div>
            <div className="auth-pw-wrap">
              <input id="login-password" type={showPw ? 'text' : 'password'} required value={password}
                onChange={e => { setPassword(e.target.value); if (error) setError(''); }}
                placeholder="Your password" autoComplete="current-password" aria-invalid={error ? 'true' : undefined} />
              <button type="button" className="auth-pw-toggle" onClick={() => setShowPw(v => !v)}
                aria-label={showPw ? 'Hide password' : 'Show password'} aria-pressed={showPw}>
                {showPw ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={loading || !email.trim() || !password} className="auth-submit" data-login-submit>
            {loading ? <><span className="auth-spinner" aria-hidden="true" /> Signing in…</> : <>Sign in <ArrowRight size={15} aria-hidden="true" /></>}
          </button>
        </form>

        <div className="lg-invite">
          <b>Got an invite link?</b> Open it to join your team's workspace. You can sign in or create an account from there.
        </div>

        <p className="auth-notice">
          By signing in, you agree to the <Link to="/terms">Terms of Use</Link> and the <Link to="/privacy">Privacy Policy</Link>.
        </p>
      </div>

      <p className="auth-switch">New to RemoTeam? <Link to="/register">Create an account</Link></p>
    </AuthLayout>
  );
}

const LOGIN_CSS = `
  .lg-alert {
    padding: 11px 14px; border-radius: 10px; font-size: 13.5px; font-weight: 600; line-height: 1.5;
    color: #C62828; background: rgba(198,40,40,0.07); border: 1px solid rgba(198,40,40,0.25);
  }
  .dark .lg-alert { color: #EF9A9A; }
  .lg-invite {
    margin-top: 18px; padding: 12px 14px; border-radius: 10px; font-size: 13px; line-height: 1.55;
    color: var(--text2); background: rgba(25,118,210,0.06); border: 1px solid rgba(25,118,210,0.18);
  }
  .lg-invite b { color: var(--text); }
`;
