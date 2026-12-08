import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowLeft, CheckCircle, Shield, Clock, Lock, RefreshCw } from 'lucide-react';
import api from '../services/api';
import toast from 'react-hot-toast';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [countdown, setCountdown] = useState(0);

  const handleSubmit = async e => {
    e.preventDefault();
    if (countdown > 0) return;
    setLoading(true);
    try {
      await api.post('/auth/password-reset/', { email });
      setSent(true);
      startCountdown();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to send reset email.');
    } finally { setLoading(false); }
  };

  const startCountdown = () => {
    setCountdown(60);
    const timer = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) { clearInterval(timer); return 0; }
        return prev - 1;
      });
    }, 1000);
  };

  const handleResend = async () => {
    if (countdown > 0) return;
    setLoading(true);
    try {
      await api.post('/auth/password-reset/', { email });
      toast.success('Reset link sent again');
      startCountdown();
    } catch { toast.error('Failed to resend'); }
    finally { setLoading(false); }
  };

  return (
    <div className="auth-page">
      <style>{fpStyles}</style>
      <div className="auth-container">
        <Link to="/login" className="fp-back"><ArrowLeft size={14} /> Back to sign in</Link>

        {sent ? (
          <div className="auth-card fp-sent-card">
            <div className="fp-success-icon"><CheckCircle size={28} /></div>
            <h2>Check your inbox</h2>
            <p className="fp-sent-desc">
              If an account with <strong>{email}</strong> exists, we've sent a password reset link.
            </p>

            <div className="fp-tips">
              <p className="fp-tips-title">Didn't receive it?</p>
              {[
                { icon: <Mail size={11} />, text: 'Check your spam or junk folder' },
                { icon: <Clock size={11} />, text: 'The link expires in 24 hours' },
                { icon: <Shield size={11} />, text: 'Make sure you entered the correct email' },
              ].map((tip, i) => (
                <div key={i} className="fp-tip">
                  <span className="fp-tip-icon">{tip.icon}</span>
                  {tip.text}
                </div>
              ))}
            </div>

            <div className="fp-actions">
              <button onClick={handleResend} disabled={countdown > 0 || loading} className="fp-resend">
                <RefreshCw size={13} />
                {countdown > 0 ? `Resend in ${countdown}s` : 'Resend email'}
              </button>
              <Link to="/login" className="fp-return">Return to sign in</Link>
            </div>
          </div>
        ) : (
          <>
            <div className="auth-header">
              <div className="fp-lock-icon"><Lock size={22} /></div>
              <h1>Reset password</h1>
              <p className="auth-subtitle">Enter your email and we'll send a reset link</p>
            </div>

            <div className="auth-card">
              <form onSubmit={handleSubmit} className="auth-form">
                <div className="auth-field">
                  <label>Email address <span className="auth-req">*</span></label>
                  <input type="email" required value={email} onChange={e => setEmail(e.target.value)}
                    placeholder="name@company.com" autoFocus autoComplete="email" />
                </div>

                <button type="submit" disabled={loading || !email.trim()} className="auth-submit">
                  {loading ? (
                    <><span className="auth-spinner" /> Sending...</>
                  ) : (<><Mail size={15} /> Send reset link</>)}
                </button>
              </form>

              <p className="fp-security-note">
                <Shield size={12} /> For security, the reset link will expire after 24 hours
              </p>
            </div>

            <p className="auth-switch">
              Remember your password? <Link to="/login">Sign in</Link>
            </p>
          </>
        )}
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

const fpStyles = `
  .auth-page {
    min-height: 100vh; display: flex; align-items: center; justify-content: center;
    background: var(--bg); padding: 24px;
  }
  .auth-container { width: 100%; max-width: 440px; }

  .fp-back {
    display: inline-flex; align-items: center; gap: 5px; color: var(--text3);
    text-decoration: none; font-size: 13px; font-weight: 600; margin-bottom: 24px;
    transition: color 0.15s;
  }
  .fp-back:hover { color: var(--text); }

  .auth-header { text-align: center; margin-bottom: 28px; }
  .fp-lock-icon {
    width: 52px; height: 52px; border-radius: 14px; background: var(--bg2);
    border: 1px solid var(--border); display: flex; align-items: center; justify-content: center;
    margin: 0 auto 14px; color: var(--text2);
  }
  .auth-header h1 {
    font-size: 22px; font-weight: 800; color: var(--text);
    margin: 0; letter-spacing: -0.02em;
  }
  .auth-subtitle { font-size: 14px; color: var(--text3); margin: 6px 0 0; }

  .auth-card {
    background: var(--bg); border: 1px solid var(--border);
    border-radius: 16px; padding: 28px;
  }
  .auth-form { display: flex; flex-direction: column; gap: 16px; }
  .auth-field label {
    display: block; font-size: 14px; font-weight: 600; color: var(--text); margin-bottom: 6px;
  }
  .auth-req { color: #dc2626; }
  .auth-field input {
    width: 100%; padding: 11px 14px; border-radius: 10px; font-size: 14px;
    background: var(--bg); border: 1.5px solid var(--border);
    color: var(--text); outline: none; box-sizing: border-box;
    font-family: inherit; transition: border-color 0.15s;
  }
  .auth-field input:focus { border-color: var(--text); }
  .auth-field input::placeholder { color: var(--text3); }

  .auth-submit {
    width: 100%; padding: 12px; border-radius: 10px; font-size: 14px; font-weight: 700;
    background: var(--text); color: var(--bg); border: none;
    cursor: pointer; font-family: inherit; transition: opacity 0.15s;
    display: flex; align-items: center; justify-content: center; gap: 8px;
  }
  .auth-submit:hover { opacity: 0.85; }
  .auth-submit:disabled { opacity: 0.4; cursor: default; }
  .auth-spinner {
    width: 15px; height: 15px; border: 2px solid rgba(255,255,255,0.3);
    border-top: 2px solid #fff; border-radius: 50%;
    display: inline-block; animation: spin 0.7s linear infinite;
  }

  .fp-security-note {
    display: flex; align-items: center; gap: 7px; margin: 16px 0 0;
    font-size: 12px; color: var(--text3);
  }
  .fp-security-note svg { flex-shrink: 0; }

  .auth-switch {
    text-align: center; margin-top: 20px; font-size: 14px; color: var(--text3);
  }
  .auth-switch a { color: var(--text); font-weight: 700; text-decoration: none; }
  .auth-switch a:hover { text-decoration: underline; }

  .fp-sent-card { text-align: center; padding: 36px 28px; }
  .fp-success-icon {
    width: 56px; height: 56px; border-radius: 16px; background: rgba(16,185,129,0.06);
    border: 1px solid rgba(16,185,129,0.15); display: flex; align-items: center;
    justify-content: center; margin: 0 auto 14px; color: #10b981;
  }
  .fp-sent-card h2 { font-size: 22px; font-weight: 800; color: var(--text); margin: 0 0 8px; }
  .fp-sent-desc { font-size: 14px; color: var(--text3); line-height: 1.7; margin: 0 0 20px; }
  .fp-sent-desc strong { color: var(--text); }

  .fp-tips {
    text-align: left; padding: 14px 16px; background: var(--bg2); border-radius: 12px;
    margin-bottom: 20px; border: 1px solid var(--border);
  }
  .fp-tips-title {
    font-size: 11px; font-weight: 700; color: var(--text3); text-transform: uppercase;
    letter-spacing: 0.06em; margin: 0 0 10px;
  }
  .fp-tip { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; font-size: 12px; color: var(--text3); }
  .fp-tip:last-child { margin-bottom: 0; }
  .fp-tip-icon { color: var(--text2); }

  .fp-actions { display: flex; gap: 10px; justify-content: center; }
  .fp-resend {
    display: inline-flex; align-items: center; gap: 6px; padding: 10px 18px;
    border-radius: 10px; background: var(--bg2); border: 1px solid var(--border);
    color: var(--text2); font-size: 13px; font-weight: 600; cursor: pointer;
    font-family: inherit; transition: 0.15s;
  }
  .fp-resend:hover { border-color: var(--text3); color: var(--text); }
  .fp-resend:disabled { opacity: 0.5; cursor: default; }
  .fp-return {
    display: inline-flex; align-items: center; gap: 6px; padding: 10px 20px;
    border-radius: 10px; background: var(--text); color: var(--bg);
    text-decoration: none; font-weight: 700; font-size: 13px;
    transition: opacity 0.15s;
  }
  .fp-return:hover { opacity: 0.85; }
`;
