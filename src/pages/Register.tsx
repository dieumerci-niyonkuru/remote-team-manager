import React from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useStore } from '../store';
import { auth } from '../services/api';
import { getT } from '../i18n';
import toast from 'react-hot-toast';
import { ArrowRight, Eye, EyeOff, User as UserIcon, CheckCircle } from 'lucide-react';

const PERKS = [
  'Unlimited workspaces & projects',
  'Real-time chat & video meetings',
  'AI-powered task intelligence',
  'No credit card required',
];

export default function Register() {
  const { setUser, lang = 'en' } = useStore();
  const t = getT(lang || 'en');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = searchParams.get('next') || '/onboarding';
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const [form, setForm] = React.useState({
    email: '', first_name: '', last_name: '', password: '', password2: '', username: '', role: 'member'
  });
  const [avatar, setAvatar] = React.useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = React.useState<string | null>(null);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [loading, setLoading] = React.useState(false);
  const [showPass, setShowPass] = React.useState(false);
  const [showPass2, setShowPass2] = React.useState(false);

  const updateForm = (k: string, v: string) => {
    setForm(p => ({ ...p, [k]: v }));
    setErrors(p => ({ ...p, [k]: '' }));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setAvatar(file);
      setAvatarPreview(URL.createObjectURL(file));
    }
  };

  const validate = () => {
    const required = t('error.required', 'This field is required.');
    const invalidEmail = t('error.invalid_email', 'Please enter a valid email address.');
    const passMin = t('error.too_short', 'Minimum 8 characters required.');
    const passMismatch = t('error.password_mismatch', 'Passwords do not match.');
    const e: Record<string, string> = {};
    if (!form.first_name) e.first_name = required;
    if (!form.last_name) e.last_name = required;
    if (!form.email) e.email = required;
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = invalidEmail;
    if (!form.password) e.password = required;
    else if (form.password.length < 8) e.password = passMin;
    if (form.password !== form.password2) e.password2 = passMismatch;
    setErrors(e);
    return !Object.keys(e).length;
  };

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!validate()) return;
    setLoading(true);

    const formData = new FormData();
    const finalForm = { ...form, username: form.username || form.email };
    Object.entries(finalForm).forEach(([k, v]) => formData.append(k, v));
    if (avatar) formData.append('avatar', avatar);

    try {
      const { data } = await auth.register(formData);
      if (data?.access) {
        localStorage.setItem('rtm_access', data.access);
        localStorage.setItem('rtm_refresh', data.refresh);
        setUser(data.user);
        toast.success('Account created! Welcome aboard.');
        navigate(nextPath === '/onboarding' ? '/onboarding' : nextPath);
      } else {
        toast.success('Account created! Please sign in.');
        navigate(nextPath !== '/onboarding' ? `/login?next=${encodeURIComponent(nextPath)}` : '/login');
      }
    } catch (err: any) {
      if (!err.response) {
        toast.error('Cannot connect to the server. Please check your connection.');
        return;
      }
      const errData = err.response?.data;
      let msg = 'Registration failed. Please check your details.';
      if (errData && typeof errData === 'object') {
        if (errData.detail) msg = String(errData.detail);
        else if (errData.message) msg = String(errData.message);
        else {
          const fieldErrs: Record<string, string> = {};
          for (const [field, val] of Object.entries(errData)) {
            fieldErrs[field] = Array.isArray(val) ? String((val as unknown[])[0]) : String(val);
          }
          setErrors(prev => ({ ...prev, ...fieldErrs }));
          const firstField = Object.keys(fieldErrs)[0];
          if (firstField) {
            msg = ['non_field_errors', 'detail', 'error', '__all__'].includes(firstField)
              ? fieldErrs[firstField]
              : `${firstField.replace(/_/g, ' ')}: ${fieldErrs[firstField]}`;
          }
        }
      }
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="reg-page">
      {/* Left branding panel */}
      <div className="reg-brand">
        <div className="reg-brand-content">
          <div className="reg-brand-logo">
            <div className="reg-logo-icon">
              <img src="/logo.png" alt="" onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
            </div>
            <span className="reg-logo-text">
              Remote<span>Team</span>
            </span>
          </div>

          <h2 className="reg-brand-title">
            {t('auth.register.brand_title', 'Start building your best team today')}
          </h2>
          <p className="reg-brand-desc">
            {t('auth.register.brand_desc', 'Join thousands of teams who ship faster with RemoteTeam Manager.')}
          </p>

          <div className="reg-perks">
            {PERKS.map((perk, i) => (
              <div key={i} className="reg-perk-item">
                <CheckCircle size={18} />
                <span>{perk}</span>
              </div>
            ))}
          </div>

          <div className="reg-brand-quote">
            <p>"RemoteTeam transformed how we collaborate across 12 time zones. Setup took 5 minutes."</p>
            <div className="reg-quote-author">
              <div className="reg-quote-avatar">DC</div>
              <div>
                <strong>David Chen</strong>
                <span>CTO, GlobalTech</span>
              </div>
            </div>
          </div>
        </div>

        <div className="reg-deco reg-deco-1" />
        <div className="reg-deco reg-deco-2" />
      </div>

      {/* Right form panel */}
      <div className="reg-form-panel">
        <div className="reg-form-wrapper">
          <div className="reg-form-header">
            <h1>{t('auth.register.title', 'Create your account')}</h1>
            <p>{t('auth.register.subtitle', 'Start managing your remote team in minutes.')}</p>
          </div>

          <form onSubmit={handleSubmit} className="reg-form">
            {/* Avatar */}
            <div className="reg-avatar-wrap">
              <div className="reg-avatar" onClick={() => fileInputRef.current?.click()}>
                {avatarPreview ? (
                  <img src={avatarPreview} alt="Preview" />
                ) : (
                  <UserIcon size={20} />
                )}
              </div>
              <input ref={fileInputRef} type="file" hidden accept="image/*" onChange={handleFileChange} />
            </div>

            {/* Name row */}
            <div className="reg-row-2">
              {([['first_name', t('auth.register.first_name', 'First name')], ['last_name', t('auth.register.last_name', 'Last name')]] as [string, string][]).map(([field, label]) => (
                <div key={field} className="reg-field">
                  <label>{label}</label>
                  <input
                    value={form[field as keyof typeof form]}
                    onChange={e => updateForm(field, e.target.value)}
                    placeholder={label}
                    className={`reg-input ${errors[field] ? 'reg-input-error' : ''}`}
                  />
                  {errors[field] && <p className="reg-error">{errors[field]}</p>}
                </div>
              ))}
            </div>

            {/* Email */}
            <div className="reg-field">
              <label>{t('common.email', 'Email')}</label>
              <input
                type="email"
                value={form.email}
                onChange={e => updateForm('email', e.target.value)}
                placeholder="name@company.com"
                className={`reg-input ${errors.email ? 'reg-input-error' : ''}`}
              />
              {errors.email && <p className="reg-error">{errors.email}</p>}
            </div>

            {/* Role */}
            <div className="reg-field">
              <label>{t('auth.register.role', 'Role')}</label>
              <select
                value={form.role}
                onChange={e => updateForm('role', e.target.value)}
                className="reg-input reg-select"
              >
                <option value="member">Team Member</option>
                <option value="manager">Project Manager</option>
                <option value="admin">Admin / Owner</option>
              </select>
            </div>

            {/* Passwords */}
            <div className="reg-row-2">
              <div className="reg-field">
                <label>{t('auth.login.password', 'Password')}</label>
                <div className="reg-input-wrap">
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={form.password}
                    onChange={e => updateForm('password', e.target.value)}
                    placeholder="Min 8 characters"
                    className={`reg-input reg-input-pwd ${errors.password ? 'reg-input-error' : ''}`}
                  />
                  <button type="button" onClick={() => setShowPass(!showPass)} className="reg-eye" tabIndex={-1}>
                    {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                {errors.password && <p className="reg-error">{errors.password}</p>}
              </div>
              <div className="reg-field">
                <label>{t('auth.register.confirm_password', 'Confirm')}</label>
                <div className="reg-input-wrap">
                  <input
                    type={showPass2 ? 'text' : 'password'}
                    value={form.password2}
                    onChange={e => updateForm('password2', e.target.value)}
                    placeholder="Repeat password"
                    className={`reg-input reg-input-pwd ${errors.password2 ? 'reg-input-error' : ''}`}
                  />
                  <button type="button" onClick={() => setShowPass2(!showPass2)} className="reg-eye" tabIndex={-1}>
                    {showPass2 ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                {errors.password2 && <p className="reg-error">{errors.password2}</p>}
              </div>
            </div>

            <button type="submit" disabled={loading} className="reg-submit">
              {loading ? (
                <>
                  <span className="reg-spinner" />
                  {t('auth.register.creating', 'Creating account...')}
                </>
              ) : (
                <>{t('auth.register.submit', 'Create Account')} <ArrowRight size={15} /></>
              )}
            </button>
          </form>

          <p className="reg-alt">
            {t('auth.register.have_account', 'Already have an account?')}{' '}
            <Link to="/login" className="reg-alt-link">{t('auth.login.submit', 'Sign in')}</Link>
          </p>
        </div>
      </div>

      <style>{`
        .reg-page {
          min-height: calc(100vh - 80px);
          display: flex;
          font-family: var(--font-body);
        }

        /* ── Left branding panel ── */
        .reg-brand {
          flex: 1;
          background: linear-gradient(145deg, #0891b2 0%, #0e7490 50%, #065f73 100%);
          color: #fff;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: clamp(32px, 5vw, 64px);
          position: relative;
          overflow: hidden;
        }
        .reg-brand-content {
          position: relative;
          z-index: 2;
          max-width: 460px;
        }
        .reg-brand-logo {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 32px;
        }
        .reg-logo-icon {
          width: 40px;
          height: 40px;
          border-radius: 10px;
          background: rgba(255,255,255,0.2);
          backdrop-filter: blur(8px);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 6px;
          overflow: hidden;
        }
        .reg-logo-icon img {
          width: 100%;
          height: 100%;
          object-fit: contain;
        }
        .reg-logo-text {
          font-family: var(--font-display);
          font-size: 22px;
          font-weight: 800;
          color: #fff;
          letter-spacing: -0.02em;
        }
        .reg-logo-text span {
          opacity: 0.7;
        }
        .reg-brand-title {
          font-family: var(--font-display);
          font-size: clamp(24px, 3vw, 34px);
          font-weight: 800;
          line-height: 1.2;
          letter-spacing: -0.03em;
          margin: 0 0 14px;
        }
        .reg-brand-desc {
          font-size: 15px;
          line-height: 1.7;
          opacity: 0.85;
          margin: 0 0 28px;
        }
        .reg-perks {
          display: flex;
          flex-direction: column;
          gap: 12px;
          margin-bottom: 32px;
        }
        .reg-perk-item {
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: 14px;
          font-weight: 600;
        }
        .reg-perk-item svg {
          flex-shrink: 0;
          opacity: 0.9;
        }
        .reg-brand-quote {
          padding: 20px;
          background: rgba(255,255,255,0.1);
          backdrop-filter: blur(12px);
          border-radius: 14px;
          border: 1px solid rgba(255,255,255,0.15);
        }
        .reg-brand-quote p {
          font-size: 14px;
          line-height: 1.6;
          font-style: italic;
          margin: 0 0 14px;
          opacity: 0.9;
        }
        .reg-quote-author {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .reg-quote-avatar {
          width: 36px;
          height: 36px;
          border-radius: 50%;
          background: rgba(255,255,255,0.2);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 12px;
          font-weight: 800;
          flex-shrink: 0;
        }
        .reg-quote-author strong {
          display: block;
          font-size: 13px;
          font-weight: 700;
        }
        .reg-quote-author span {
          font-size: 11px;
          opacity: 0.7;
        }

        .reg-deco {
          position: absolute;
          border-radius: 50%;
          pointer-events: none;
        }
        .reg-deco-1 {
          width: 300px;
          height: 300px;
          bottom: -100px;
          right: -80px;
          background: rgba(255,255,255,0.05);
        }
        .reg-deco-2 {
          width: 200px;
          height: 200px;
          top: -60px;
          left: -60px;
          background: rgba(255,255,255,0.04);
        }

        /* ── Right form panel ── */
        .reg-form-panel {
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: clamp(24px, 4vw, 48px);
          background: var(--bg);
          overflow-y: auto;
        }
        .reg-form-wrapper {
          width: 100%;
          max-width: 420px;
          animation: regSlide 0.5s cubic-bezier(0.4, 0, 0.2, 1) both;
        }
        .reg-form-header {
          margin-bottom: 24px;
        }
        .reg-form-header h1 {
          font-family: var(--font-display);
          font-size: clamp(24px, 4vw, 28px);
          font-weight: 800;
          color: var(--text);
          letter-spacing: -0.03em;
          margin: 0 0 6px;
        }
        .reg-form-header p {
          color: var(--text3);
          font-size: 14px;
          margin: 0;
        }
        .reg-form {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .reg-field {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .reg-field label {
          font-size: 13px;
          font-weight: 600;
          color: var(--text2);
        }
        .reg-row-2 {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
        }
        .reg-avatar-wrap {
          display: flex;
          justify-content: center;
          margin-bottom: 4px;
        }
        .reg-avatar {
          width: 64px;
          height: 64px;
          border-radius: 16px;
          border: 2px dashed var(--border);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          overflow: hidden;
          background: var(--bg3);
          color: var(--text3);
          transition: border-color 0.2s;
        }
        .reg-avatar:hover {
          border-color: #0891b2;
        }
        .reg-avatar img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .reg-input-wrap {
          position: relative;
        }
        .reg-input {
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
        .reg-select {
          appearance: none;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='%2394a3b8' viewBox='0 0 16 16'%3E%3Cpath d='M4.5 6l3.5 4 3.5-4z'/%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: right 12px center;
          padding-right: 36px;
          cursor: pointer;
        }
        .reg-select option {
          background: var(--bg3);
          color: var(--text);
        }
        .reg-input:focus {
          border-color: #0891b2;
          box-shadow: 0 0 0 3px rgba(8, 145, 178, 0.12);
        }
        .reg-input-error {
          border-color: var(--danger) !important;
        }
        .reg-input-pwd {
          padding-right: 40px;
        }
        .reg-eye {
          position: absolute;
          right: 10px;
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
        .reg-eye:hover {
          color: var(--text);
        }
        .reg-error {
          font-size: 11px;
          color: var(--danger);
          margin: 2px 0 0;
        }
        .reg-submit {
          width: 100%;
          padding: 13px;
          border-radius: 10px;
          font-size: 14px;
          font-weight: 700;
          background: linear-gradient(135deg, #0891b2, #06b6d4);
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
          box-shadow: 0 8px 24px rgba(8, 145, 178, 0.3);
        }
        .reg-submit:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 12px 32px rgba(8, 145, 178, 0.45);
        }
        .reg-submit:disabled {
          background: var(--bg3);
          color: var(--text3);
          box-shadow: none;
          cursor: default;
        }
        .reg-spinner {
          width: 16px;
          height: 16px;
          border: 2px solid rgba(255,255,255,0.3);
          border-top: 2px solid #fff;
          border-radius: 50%;
          display: inline-block;
          animation: spin 0.7s linear infinite;
        }
        .reg-alt {
          text-align: center;
          font-size: 13px;
          color: var(--text3);
          margin-top: 18px;
        }
        .reg-alt-link {
          color: #0891b2;
          font-weight: 700;
          text-decoration: none;
          display: inline-block;
          padding: 10px 6px;
          min-height: 44px;
          line-height: 24px;
          transition: opacity 0.2s;
        }
        .reg-alt-link:hover {
          opacity: 0.7;
        }

        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes regSlide {
          from { opacity: 0; transform: translateY(16px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        @media (max-width: 900px) {
          .reg-page { flex-direction: column; }
          .reg-brand { padding: 32px 24px; }
          .reg-brand-title { font-size: 22px; }
          .reg-perks { display: none; }
          .reg-brand-quote { display: none; }
        }
        @media (max-width: 480px) {
          .reg-brand { padding: 24px 20px; }
          .reg-brand-desc { display: none; }
          .reg-row-2 { grid-template-columns: 1fr; }
        }
      `}</style>
    </div>
  );
}
