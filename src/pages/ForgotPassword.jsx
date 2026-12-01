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
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)', fontFamily: 'var(--font-body)', padding: 24, position: 'relative' }}>
      {/* Background decoration */}
      <div style={{ position: 'absolute', top: '20%', right: '15%', width: 150, height: 150, borderRadius: '50%', background: 'rgba(25,118,210,0.03)', pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', bottom: '25%', left: '10%', width: 100, height: 100, borderRadius: '50%', background: 'rgba(25,118,210,0.04)', pointerEvents: 'none' }} />

      <div style={{ width: '100%', maxWidth: 420 }}>
        <Link to="/login" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--text3)', textDecoration: 'none', fontSize: 13, fontWeight: 600, marginBottom: 28, transition: '0.15s' }}
          onMouseEnter={e => e.currentTarget.style.color = 'var(--brand)'}
          onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
          <ArrowLeft size={14} /> Back to login
        </Link>

        {sent ? (
          <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 16, padding: '40px 28px', textAlign: 'center', boxShadow: '0 8px 32px rgba(0,0,0,0.06)' }}>
            <div style={{ width: 64, height: 64, borderRadius: 18, background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
              <CheckCircle size={28} style={{ color: '#10b981' }} />
            </div>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text)', marginBottom: 8 }}>Check your inbox</h2>
            <p style={{ color: 'var(--text3)', fontSize: 14, lineHeight: 1.7, marginBottom: 24 }}>
              If an account with <strong style={{ color: 'var(--text)' }}>{email}</strong> exists, we've sent a password reset link.
            </p>

            {/* Tips */}
            <div style={{ textAlign: 'left', padding: '16px 18px', background: 'var(--bg3)', borderRadius: 12, marginBottom: 24, border: '1px solid var(--border)' }}>
              <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10, marginTop: 0 }}>Didn't receive it?</p>
              {[
                { icon: <Mail size={11} />, text: 'Check your spam or junk folder' },
                { icon: <Clock size={11} />, text: 'The link expires in 24 hours' },
                { icon: <Shield size={11} />, text: 'Make sure you entered the correct email' },
              ].map((tip, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: i < 2 ? 8 : 0, fontSize: 12, color: 'var(--text3)' }}>
                  <span style={{ color: 'var(--brand)' }}>{tip.icon}</span>
                  {tip.text}
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button onClick={handleResend} disabled={countdown > 0 || loading}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 6, padding: '10px 20px', borderRadius: 10,
                  background: countdown > 0 ? 'var(--bg3)' : 'var(--bg3)', border: '1px solid var(--border)',
                  color: countdown > 0 ? 'var(--text3)' : 'var(--text)', textDecoration: 'none', fontWeight: 600, fontSize: 13,
                  cursor: countdown > 0 ? 'default' : 'pointer', fontFamily: 'inherit', transition: '0.15s',
                }}>
                <RefreshCw size={13} />
                {countdown > 0 ? `Resend in ${countdown}s` : 'Resend email'}
              </button>
              <Link to="/login" style={{
                display: 'inline-flex', alignItems: 'center', gap: 6, padding: '10px 22px', borderRadius: 10,
                background: 'var(--brand)', color: '#fff', textDecoration: 'none', fontWeight: 700, fontSize: 13,
              }}>
                Return to login
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div style={{ marginBottom: 28, textAlign: 'center' }}>
              <div style={{ width: 56, height: 56, borderRadius: 16, background: 'rgba(25,118,210,0.06)', border: '1px solid rgba(25,118,210,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px', color: 'var(--brand)' }}>
                <Lock size={24} />
              </div>
              <h1 style={{ fontSize: 26, fontWeight: 800, color: 'var(--text)', margin: '0 0 6px', letterSpacing: '-0.02em' }}>
                Reset password
              </h1>
              <p style={{ color: 'var(--text3)', fontSize: 14, margin: 0, lineHeight: 1.5 }}>
                Enter your email and we'll send a reset link
              </p>
            </div>

            <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 16, padding: 28, boxShadow: '0 8px 32px rgba(0,0,0,0.06)' }}>
              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
                    Email address
                  </label>
                  <div style={{ position: 'relative' }}>
                    <Mail size={14} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
                    <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="name@company.com"
                      autoFocus autoComplete="email"
                      style={{
                        width: '100%', padding: '11px 14px 11px 36px', borderRadius: 10, fontSize: 14,
                        background: 'transparent', border: '1.5px solid var(--border2)',
                        color: 'var(--text)', outline: 'none', boxSizing: 'border-box',
                        fontFamily: 'var(--font-body)', transition: 'border-color 0.2s, box-shadow 0.2s',
                      }}
                      onFocus={e => { e.target.style.borderColor = 'var(--brand)'; e.target.style.boxShadow = '0 0 0 3px rgba(25,118,210,0.12)'; }}
                      onBlur={e => { e.target.style.borderColor = 'var(--border2)'; e.target.style.boxShadow = 'none'; }}
                    />
                  </div>
                </div>

                <button type="submit" disabled={loading || !email.trim()} style={{
                  width: '100%', padding: 12, borderRadius: 10, fontSize: 14, fontWeight: 700,
                  background: loading || !email.trim() ? 'var(--bg3)' : 'linear-gradient(135deg, var(--brand), var(--accent))',
                  color: loading || !email.trim() ? 'var(--text3)' : '#fff', border: 'none',
                  cursor: loading || !email.trim() ? 'default' : 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                  fontFamily: 'var(--font-body)', transition: 'all 0.2s',
                  boxShadow: loading || !email.trim() ? 'none' : '0 8px 24px rgba(25,118,210,0.3)',
                }}>
                  {loading ? (
                    <>
                      <span style={{ width: 16, height: 16, border: '2px solid rgba(255,255,255,0.3)', borderTop: '2px solid #fff', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.7s linear infinite' }} />
                      Sending...
                    </>
                  ) : (<><Mail size={15} /> Send reset link</>)}
                </button>
              </form>

              {/* Security note */}
              <div style={{ marginTop: 16, padding: '10px 14px', background: 'var(--bg3)', borderRadius: 8, display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, color: 'var(--text3)' }}>
                <Shield size={13} style={{ color: 'var(--brand)', flexShrink: 0 }} />
                <span>For security, the reset link will expire after 24 hours</span>
              </div>
            </div>

            <p style={{ textAlign: 'center', marginTop: 20, fontSize: 13, color: 'var(--text3)' }}>
              Remember your password? <Link to="/login" style={{ color: 'var(--brand)', fontWeight: 600, textDecoration: 'none' }}>Sign in</Link>
            </p>
          </>
        )}
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
