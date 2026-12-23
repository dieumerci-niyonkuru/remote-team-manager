// Choose a new password from the link in the reset email:
// /reset-password/:uid/:token/
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, Check, CircleCheck, Eye, EyeOff, KeyRound, Link2Off } from 'lucide-react';
import api from '../services/api';
import AuthLayout from '../components/auth/AuthLayout';
import PasswordMeter from '../components/auth/PasswordMeter';
import { FP_CSS } from './ForgotPassword';

export default function ResetPassword() {
  const { uid = '', token = '' } = useParams();
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [linkBroken, setLinkBroken] = useState(!uid || !token);
  const [checking, setChecking] = useState(!!uid && !!token);
  const [done, setDone] = useState(false);

  // Check the link first, so an old one is caught before typing anything.
  useEffect(() => {
    if (!uid || !token) return undefined;
    let live = true;
    api.post('/auth/password-reset/confirm/', { uid, token, check_only: true })
      .catch(err => { if (live && err.response?.status === 400) setLinkBroken(true); })
      .finally(() => { if (live) setChecking(false); });
    return () => { live = false; };
  }, [uid, token]);

  const checks = [
    { ok: password.length >= 8, text: 'At least 8 characters' },
    { ok: !!password && !/^\d+$/.test(password), text: 'Not only numbers' },
    { ok: !!password && password === password2, text: 'Both passwords match' },
  ];

  const handleSubmit = async e => {
    e.preventDefault();
    setError('');
    if (password.length < 8) { setError('Use at least 8 characters.'); return; }
    if (password !== password2) { setError('The two passwords don\'t match.'); return; }
    setLoading(true);
    try {
      await api.post('/auth/password-reset/confirm/', { uid, token, new_password: password });
      setDone(true);
    } catch (err) {
      const msg = err.response?.data?.error;
      if (!err.response) setError('We couldn\'t reach RemoTeam. Check your connection and try again.');
      else if (err.response.status === 429) setError('Too many attempts. Wait a minute, then try again.');
      else if (Array.isArray(err.response.data?.new_password)) setError(err.response.data.new_password.join(' '));
      else if (/link/i.test(msg || '')) setLinkBroken(true);
      else setError(msg || 'We couldn\'t change your password. Try again.');
    } finally { setLoading(false); }
  };

  let body;
  if (checking) {
    body = (
      <div className="auth-card fpw-sent" aria-busy="true" data-reset-checking>
        <span className="auth-spinner rp-spin" aria-hidden="true" />
        <p className="fpw-desc" role="status">Checking your reset link…</p>
      </div>
    );
  } else if (done) {
    body = (
      <div className="auth-card fpw-sent" data-reset-done>
        <div className="fpw-icon" aria-hidden="true"><CircleCheck size={26} /></div>
        <h1 className="fpw-title">Password changed</h1>
        <p className="fpw-desc">Sign in with your new password. For your safety, you've been signed out on your other devices.</p>
        <Link to="/login" className="auth-submit rp-link">Sign in <ArrowRight size={15} aria-hidden="true" /></Link>
      </div>
    );
  } else if (linkBroken) {
    body = (
      <div className="auth-card fpw-sent" data-reset-broken>
        <div className="fpw-icon" aria-hidden="true"><Link2Off size={26} /></div>
        <h1 className="fpw-title">This link doesn't work anymore</h1>
        <p className="fpw-desc">Reset links work once and expire after 24 hours. Ask for a new one and use the newest email.</p>
        <Link to="/forgot-password" className="auth-submit rp-link">Get a new link <ArrowRight size={15} aria-hidden="true" /></Link>
        <p className="auth-switch">Remembered it? <Link to="/login">Sign in</Link></p>
      </div>
    );
  } else {
    body = (
      <>
        <div className="auth-header">
          <div className="fpw-icon" aria-hidden="true"><KeyRound size={24} /></div>
          <h1>Choose a new password</h1>
          <p className="auth-subtitle">Pick one you don't use anywhere else.</p>
        </div>
        <div className="auth-card">
          <form onSubmit={handleSubmit} className="auth-form" noValidate data-reset-form>
            <div className="auth-field">
              <label htmlFor="rp-pw">New password</label>
              <div className="auth-pw-wrap">
                <input id="rp-pw" type={showPw ? 'text' : 'password'} value={password} autoFocus autoComplete="new-password"
                  onChange={e => { setPassword(e.target.value); if (error) setError(''); }}
                  placeholder="Create a password" aria-describedby="rp-pw-meter" aria-invalid={error ? 'true' : undefined} />
                <button type="button" className="auth-pw-toggle" onClick={() => setShowPw(v => !v)}
                  aria-label={showPw ? 'Hide password' : 'Show password'} aria-pressed={showPw}>
                  {showPw ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                </button>
              </div>
              <PasswordMeter value={password} id="rp-pw-meter" />
            </div>
            <div className="auth-field">
              <label htmlFor="rp-pw2">Confirm new password</label>
              <input id="rp-pw2" type={showPw ? 'text' : 'password'} value={password2} autoComplete="new-password"
                onChange={e => { setPassword2(e.target.value); if (error) setError(''); }}
                placeholder="Type it again" aria-invalid={error ? 'true' : undefined} />
            </div>
            <ul className="rg-checks" aria-label="Password requirements">
              {checks.map(c => <li key={c.text} className={c.ok ? 'is-ok' : ''}><Check size={12} aria-hidden="true" /> {c.text}</li>)}
            </ul>
            {error && <p className="auth-error" role="alert" data-reset-error>{error}</p>}
            <button type="submit" className="auth-submit" disabled={loading || !password || !password2} data-reset-submit>
              {loading ? <><span className="auth-spinner" aria-hidden="true" /> Saving…</> : <>Save new password <ArrowRight size={15} aria-hidden="true" /></>}
            </button>
          </form>
        </div>
      </>
    );
  }

  return (
    <AuthLayout>
      <style>{FP_CSS + RP_CSS}</style>
      {body}
    </AuthLayout>
  );
}

const RP_CSS = `
  .rp-link { text-decoration: none; box-sizing: border-box; }
  .rp-spin { width: 26px; height: 26px; border-color: rgba(25,118,210,0.2); border-top-color: #1565C0; margin: 6px auto 14px; display: block; }
  .rp-link:focus-visible { outline: 2px solid #42A5F5; outline-offset: 2px; }
`;
