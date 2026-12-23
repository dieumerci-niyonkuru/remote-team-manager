// Forgot password: ask for a reset link by email. The link opens
// ResetPassword.jsx, where you choose the new password.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Clock, Inbox, KeyRound, Mail, RefreshCw, ShieldCheck } from 'lucide-react';
import api from '../services/api';
import AuthLayout from '../components/auth/AuthLayout';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const WAIT = 60;

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [resent, setResent] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const timer = useRef(null);

  useEffect(() => () => clearInterval(timer.current), []);

  const startCountdown = () => {
    clearInterval(timer.current);
    setCountdown(WAIT);
    timer.current = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) { clearInterval(timer.current); return 0; }
        return prev - 1;
      });
    }, 1000);
  };

  const send = async () => {
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/password-reset/', { email: email.trim() });
      return true;
    } catch (err) {
      if (err.response?.status === 429) setError('Too many requests. Wait a minute, then try again.');
      else if (!err.response) setError('We couldn\'t reach RemoTeam. Check your connection and try again.');
      else setError(err.response?.data?.error || 'We couldn\'t send the link. Try again in a moment.');
      return false;
    } finally { setLoading(false); }
  };

  const handleSubmit = async e => {
    e.preventDefault();
    if (!EMAIL_RE.test(email.trim())) { setError('Enter the email you signed up with, like name@company.com.'); return; }
    if (await send()) { setSent(true); setResent(false); startCountdown(); }
  };

  const handleResend = async () => {
    if (countdown > 0 || loading) return;
    if (await send()) { setResent(true); startCountdown(); }
  };

  return (
    <AuthLayout>
      <style>{FP_CSS}</style>
      <Link to="/login" className="fpw-back"><ArrowLeft size={14} aria-hidden="true" /> Back to sign in</Link>

      {sent ? (
        <div className="auth-card fpw-sent" data-forgot-sent>
          <div className="fpw-icon" aria-hidden="true"><Inbox size={26} /></div>
          <h1 className="fpw-title">Check your inbox</h1>
          <p className="fpw-desc">
            If <strong>{email.trim()}</strong> has a RemoTeam account, a link to choose a new password is on its way.
          </p>
          {resent && <p className="fpw-ok" role="status">We sent another link. Use the newest one.</p>}

          <ul className="fpw-tips" aria-label="If the email doesn't arrive">
            <li><Mail size={14} aria-hidden="true" /> Look in spam or junk if it isn't there in a few minutes.</li>
            <li><Clock size={14} aria-hidden="true" /> The link works once and expires after 24 hours.</li>
            <li><ShieldCheck size={14} aria-hidden="true" /> Choosing a new password signs you out on your other devices.</li>
          </ul>

          <div className="fpw-actions">
            <button type="button" onClick={handleResend} disabled={countdown > 0 || loading} className="auth-ghost" data-forgot-resend>
              <RefreshCw size={14} aria-hidden="true" />
              {countdown > 0 ? `Send again in ${countdown}s` : 'Send again'}
            </button>
            <button type="button" className="auth-ghost" onClick={() => { setSent(false); setError(''); }}>Use another email</button>
          </div>
          {error && <p className="auth-error" role="alert">{error}</p>}
        </div>
      ) : (
        <>
          <div className="auth-header">
            <div className="fpw-icon" aria-hidden="true"><KeyRound size={24} /></div>
            <h1>Forgot your password?</h1>
            <p className="auth-subtitle">Enter the email you sign in with and we'll send you a link to choose a new one.</p>
          </div>

          <div className="auth-card">
            <form onSubmit={handleSubmit} className="auth-form" noValidate data-forgot-form>
              <div className="auth-field">
                <label htmlFor="fp-email">Email address</label>
                <input id="fp-email" type="email" required value={email} autoFocus autoComplete="email"
                  onChange={e => { setEmail(e.target.value); if (error) setError(''); }}
                  placeholder="name@company.com" aria-invalid={error ? 'true' : undefined}
                  aria-describedby={error ? 'fp-email-err' : undefined} />
                {error && <p className="auth-error" id="fp-email-err" role="alert">{error}</p>}
              </div>
              <button type="submit" disabled={loading || !email.trim()} className="auth-submit" data-forgot-submit>
                {loading ? <><span className="auth-spinner" aria-hidden="true" /> Sending…</> : <><Mail size={15} aria-hidden="true" /> Send reset link</>}
              </button>
            </form>
            <p className="auth-notice">For your security we won't say whether an email has an account.</p>
          </div>

          <p className="auth-switch">Remembered it? <Link to="/login">Sign in</Link></p>
        </>
      )}
    </AuthLayout>
  );
}

export const FP_CSS = `
  .fpw-back {
    display: inline-flex; align-items: center; gap: 6px; margin-bottom: 18px;
    font-size: 13.5px; font-weight: 700; color: var(--text2); text-decoration: none;
  }
  .fpw-back:hover { color: #1565C0; }
  .fpw-back:focus-visible { outline: 2px solid #42A5F5; outline-offset: 2px; border-radius: 6px; }
  .fpw-icon {
    width: 52px; height: 52px; border-radius: 14px; margin: 0 auto 14px;
    display: flex; align-items: center; justify-content: center;
    color: #1565C0; background: rgba(25,118,210,0.08); border: 1px solid rgba(25,118,210,0.2);
  }
  .dark .fpw-icon, [data-theme="dark"] .fpw-icon { color: #90CAF9; }
  .fpw-sent { text-align: center; }
  .fpw-title { font-size: clamp(22px, 2.2vw, 26px); font-weight: 900; color: var(--text); margin: 0 0 8px; letter-spacing: -0.02em; }
  .fpw-desc { font-size: 14.5px; color: var(--text2); line-height: 1.65; margin: 0 0 16px; overflow-wrap: anywhere; }
  .fpw-desc strong { color: var(--text); }
  .fpw-ok { font-size: 13px; font-weight: 700; color: #1565C0; margin: -6px 0 14px; }
  .fpw-tips {
    list-style: none; margin: 0 0 18px; padding: 14px 16px; text-align: left; display: grid; gap: 9px;
    background: var(--bg); border: 1px solid var(--border); border-radius: 12px;
  }
  .fpw-tips li { display: flex; align-items: flex-start; gap: 9px; font-size: 13px; color: var(--text2); line-height: 1.5; }
  .fpw-tips svg { flex-shrink: 0; margin-top: 2px; color: #1976D2; }
  .fpw-actions { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
  .fpw-actions .auth-ghost:disabled { opacity: 0.55; cursor: default; border-color: var(--border); color: var(--text3); }
`;
