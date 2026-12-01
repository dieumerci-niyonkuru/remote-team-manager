import React from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useStore } from '../store';
import { auth } from '../services/api';
import { getT } from '../i18n';
import toast from 'react-hot-toast';
import { Eye, EyeOff } from 'lucide-react';

export default function Login() {
  const { setUser, lang = 'en' } = useStore();
  const t = getT(lang);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = searchParams.get('next') || '/dashboard';
  const [form, setForm] = React.useState({ email: '', password: '' });
  const [loading, setLoading] = React.useState(false);
  const [showPass, setShowPass] = React.useState(false);

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setLoading(true);
    try {
      const response = await auth.login({ username: form.email, password: form.password });
      const result = response.data;
      localStorage.setItem('rtm_access', result.access);
      localStorage.setItem('rtm_refresh', result.refresh);
      setUser(result.user);
      toast.success('Welcome back!');
      navigate(nextPath);
    } catch (err: any) {
      if (!err.response) {
        toast.error('Cannot connect to the server. Make sure the backend is running.');
        return;
      }
      const data = err.response?.data;
      let msg = 'Invalid email or password.';
      if (data?.message) msg = data.message;
      else if (data?.detail) msg = data.detail;
      else if (data?.non_field_errors?.[0]) msg = data.non_field_errors[0];
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSocial = (provider: string) => {
    toast(`${provider} login coming soon!`, { icon: 'info' });
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo">
          <img src="/remoteteam-logo.png" alt="RemoteTeam" />
        </div>
        <h1 className="auth-title">Log In</h1>

        <div className="auth-socials">
          <button className="auth-social-btn" onClick={() => handleSocial('Google')}>
            <svg width="18" height="18" viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18A10.96 10.96 0 001 12c0 1.77.42 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
            Continue with Google
          </button>
          <button className="auth-social-btn" onClick={() => handleSocial('Apple')}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/></svg>
            Continue with Apple
          </button>
          <button className="auth-social-btn" onClick={() => handleSocial('Microsoft')}>
            <svg width="18" height="18" viewBox="0 0 24 24"><rect x="1" y="1" width="10" height="10" fill="#F25022"/><rect x="13" y="1" width="10" height="10" fill="#7FBA00"/><rect x="1" y="13" width="10" height="10" fill="#00A4EF"/><rect x="13" y="13" width="10" height="10" fill="#FFB900"/></svg>
            Continue with Microsoft
          </button>
        </div>

        <div className="auth-divider">
          <span>or continue with email</span>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="auth-field">
            <input
              type="email" required value={form.email}
              onChange={e => setForm({ ...form, email: e.target.value })}
              placeholder="Email"
              className="auth-input"
            />
          </div>

          <div className="auth-field">
            <div className="auth-input-wrap">
              <input
                type={showPass ? 'text' : 'password'} required value={form.password}
                onChange={e => setForm({ ...form, password: e.target.value })}
                placeholder="Password"
                className="auth-input"
              />
              <button type="button" onClick={() => setShowPass(!showPass)} className="auth-eye" tabIndex={-1}>
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={loading} className="auth-submit">
            {loading ? (
              <>
                <span className="auth-spinner" />
                Signing in...
              </>
            ) : (
              'Log In'
            )}
          </button>
        </form>

        <p className="auth-alt">
          Don't have an account?{' '}
          <Link to="/register" className="auth-alt-link">Register</Link>
        </p>
      </div>

      <style>{`
        .auth-page {
          min-height: calc(100vh - 80px);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 40px 20px;
          font-family: var(--font-body);
          background: var(--bg);
        }
        .auth-card {
          width: 100%;
          max-width: 380px;
          background: var(--bg);
          border: 1px solid var(--border);
          border-radius: 20px;
          padding: 36px 32px 32px;
          box-shadow: 0 8px 40px rgba(0,0,0,0.06), 0 1px 3px rgba(0,0,0,0.04);
          animation: authFadeIn 0.5s cubic-bezier(0.4,0,0.2,1) both;
        }
        .auth-logo {
          text-align: center;
          margin-bottom: 8px;
        }
        .auth-logo img {
          width: 56px;
          height: 56px;
          border-radius: 50%;
          object-fit: cover;
        }
        .auth-title {
          text-align: center;
          font-family: var(--font-display);
          font-size: 22px;
          font-weight: 800;
          color: var(--text);
          letter-spacing: -0.02em;
          margin: 0 0 24px;
        }

        /* Social buttons */
        .auth-socials {
          display: flex;
          flex-direction: column;
          gap: 10px;
          margin-bottom: 20px;
        }
        .auth-social-btn {
          width: 100%;
          padding: 11px 16px;
          border-radius: 10px;
          border: 1.5px solid var(--border2);
          background: var(--bg);
          color: var(--text);
          font-size: 14px;
          font-weight: 600;
          font-family: var(--font-body);
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          transition: all 0.2s;
        }
        .auth-social-btn:hover {
          border-color: #1976D2;
          background: var(--bg2);
          box-shadow: 0 2px 8px rgba(25,118,210,0.08);
        }

        /* Divider */
        .auth-divider {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 20px;
        }
        .auth-divider::before, .auth-divider::after {
          content: '';
          flex: 1;
          height: 1px;
          background: var(--border);
        }
        .auth-divider span {
          font-size: 12px;
          color: var(--text3);
          font-weight: 500;
          white-space: nowrap;
        }

        /* Form */
        .auth-form {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .auth-field {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .auth-input-wrap {
          position: relative;
        }
        .auth-input {
          width: 100%;
          padding: 12px 14px;
          border-radius: 10px;
          font-size: 14px;
          background: var(--bg3) !important;
          border: 1.5px solid var(--border2);
          color: var(--text) !important;
          outline: none;
          box-sizing: border-box;
          font-family: var(--font-body);
          transition: border-color 0.2s, box-shadow 0.2s;
        }
        .auth-input:focus {
          border-color: #1976D2;
          box-shadow: 0 0 0 3px rgba(25,118,210,0.12);
        }
        .auth-input-wrap .auth-input {
          padding-right: 40px;
        }
        .auth-eye {
          position: absolute;
          right: 12px;
          top: 50%;
          transform: translateY(-50%);
          background: none;
          border: none;
          color: var(--text3);
          cursor: pointer;
          padding: 4px;
          display: flex;
          transition: color 0.2s;
        }
        .auth-eye:hover {
          color: var(--text);
        }
        .auth-submit {
          width: 100%;
          padding: 13px;
          border-radius: 10px;
          font-size: 15px;
          font-weight: 700;
          background: linear-gradient(135deg, #1976D2, #2196F3);
          color: #fff;
          border: none;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          font-family: var(--font-body);
          margin-top: 4px;
          transition: transform 0.2s, box-shadow 0.2s;
          box-shadow: 0 6px 20px rgba(25,118,210,0.3);
        }
        .auth-submit:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 10px 28px rgba(25,118,210,0.45);
        }
        .auth-submit:disabled {
          background: var(--bg3);
          color: var(--text3);
          box-shadow: none;
          cursor: default;
        }
        .auth-spinner {
          width: 16px;
          height: 16px;
          border: 2px solid rgba(255,255,255,0.3);
          border-top: 2px solid #fff;
          border-radius: 50%;
          display: inline-block;
          animation: spin 0.7s linear infinite;
        }
        .auth-alt {
          text-align: center;
          font-size: 13px;
          color: var(--text3);
          margin-top: 20px;
        }
        .auth-alt-link {
          color: #1976D2;
          font-weight: 700;
          text-decoration: none;
          transition: opacity 0.2s;
        }
        .auth-alt-link:hover {
          opacity: 0.7;
        }

        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes authFadeIn {
          from { opacity: 0; transform: translateY(16px) scale(0.98); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }

        @media (max-width: 480px) {
          .auth-card {
            padding: 28px 20px 24px;
            border-radius: 16px;
          }
        }
      `}</style>
    </div>
  );
}
