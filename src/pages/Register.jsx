// Sign up in three short steps: who RemoTeam is for, who you are, and a
// password. The answer to the first step carries into "Create a workspace"
// so it isn't asked twice.
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, Briefcase, Building2, Check, Eye, EyeOff, GraduationCap,
  HeartHandshake, Info, Rocket, Sparkles, User, UserPlus,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { auth } from '../services/api';
import { useStore } from '../store';
import AuthLayout from '../components/auth/AuthLayout';
import PasswordMeter from '../components/auth/PasswordMeter';

// The same answers as "Who it's for" in Create a workspace, plus joining a team.
const KINDS = [
  { id: 'company', label: 'A company', desc: 'A team or department at work', Icon: Building2 },
  { id: 'startup', label: 'A startup', desc: 'Building something new, fast', Icon: Rocket },
  { id: 'school', label: 'School or class', desc: 'Students, teachers or a study group', Icon: GraduationCap },
  { id: 'nonprofit', label: 'A nonprofit', desc: 'A charity, club or volunteers', Icon: HeartHandshake },
  { id: 'freelance', label: 'Freelancer or agency', desc: 'Work you do for clients', Icon: Briefcase },
  { id: 'personal', label: 'Just me', desc: 'My own work, study or goals', Icon: User },
  { id: 'join', label: 'Joining my team', desc: 'Someone invited me to their workspace', Icon: UserPlus },
  { id: 'other', label: 'Something else', desc: 'A family, community or side project', Icon: Sparkles },
];

const STEPS = [
  { title: 'How will you use RemoTeam?', sub: 'We\'ll set up your first workspace to fit.', short: 'Your team' },
  { title: 'Tell us about you', sub: 'Your team sees your name, never your email in place of it.', short: 'About you' },
  { title: 'Secure your account', sub: 'Pick a password you don\'t use anywhere else.', short: 'Password' },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;


function firstError(data, key) {
  const v = data?.[key];
  return Array.isArray(v) ? v[0] : typeof v === 'string' ? v : '';
}

export default function Register() {
  const [step, setStep] = useState(0);
  const [kind, setKind] = useState('');
  const [form, setForm] = useState({ first_name: '', last_name: '', email: '', password: '', password2: '' });
  const [errors, setErrors] = useState({});
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const { setUser } = useStore();
  const navigate = useNavigate();
  const headingRef = useRef(null);
  const firstRender = useRef(true);

  const set = (k, v) => {
    setForm(prev => ({ ...prev, [k]: v }));
    if (errors[k]) setErrors(prev => ({ ...prev, [k]: '' }));
  };

  // After moving between steps, put focus on the step's heading so keyboard
  // and screen reader users know the page changed.
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    headingRef.current?.focus();
  }, [step]);

  const pwChecks = [
    { ok: form.password.length >= 8, text: 'At least 8 characters' },
    { ok: !!form.password && form.password === form.password2, text: 'Both passwords match' },
  ];

  const checkStep = (i) => {
    const e = {};
    if (i === 1) {
      if (!form.first_name.trim()) e.first_name = 'Add your first name so your team knows who you are.';
      if (!form.email.trim()) e.email = 'Add the email you\'ll sign in with.';
      else if (!EMAIL_RE.test(form.email.trim())) e.email = 'That doesn\'t look like an email address.';
    }
    if (i === 2) {
      if (form.password.length < 8) e.password = 'Use at least 8 characters.';
      if (form.password !== form.password2) e.password2 = 'The two passwords don\'t match.';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const next = () => {
    if (step === 0) { setStep(1); return; }
    if (step === 1 && checkStep(1)) setStep(2);
  };
  const back = () => { setErrors({}); setStep(s => Math.max(0, s - 1)); };

  const submit = async () => {
    if (!checkStep(2)) return;
    setLoading(true);
    try {
      const res = await auth.register({
        first_name: form.first_name.trim(), last_name: form.last_name.trim(),
        email: form.email.trim(), password: form.password, password2: form.password2,
      });
      let tokens = res?.data;
      if (!tokens?.access) tokens = (await auth.login({ email: form.email.trim(), password: form.password })).data;
      localStorage.setItem('rtm_access', tokens.access);
      localStorage.setItem('rtm_refresh', tokens.refresh);
      const me = await auth.me();
      setUser(me.data);
      try { if (kind) sessionStorage.setItem('rtm-signup-kind', kind); } catch { /* storage blocked */ }
      toast.success(`Welcome to RemoTeam, ${form.first_name.trim()}!`);
      navigate(kind === 'join' ? '/invitations' : '/dashboard');
    } catch (err) {
      const data = err.response?.data;
      const emailErr = firstError(data, 'email');
      const nameErr = firstError(data, 'first_name');
      const pwErr = firstError(data, 'password') || firstError(data, 'password2');
      if (emailErr || nameErr) {
        setErrors({ email: emailErr, first_name: nameErr });
        setStep(1);
      } else if (pwErr) {
        setErrors({ password: pwErr });
      } else {
        toast.error(typeof data === 'string' ? data : data?.detail || data?.error || 'We couldn\'t create your account. Try again.');
      }
    } finally { setLoading(false); }
  };

  const onSubmit = (e) => {
    e.preventDefault();
    if (step < 2) next();
    else submit();
  };

  const s = STEPS[step];
  return (
    <AuthLayout>
      <style>{REG_CSS}</style>
      <div className="auth-header">
        <img src="/remoteteam-logo.png" alt="" className="auth-mark" />
        <h1>Create your RemoTeam account</h1>
        <p className="auth-subtitle">Free to start, no card needed.</p>
      </div>

      <div className="auth-card">
        <div className="rg-progress" data-reg-progress={step + 1}>
          <div className="rg-progress-top">
            <span>Step {step + 1} of {STEPS.length}</span>
            <span>{s.short}</span>
          </div>
          <div className="rg-bar" role="progressbar" aria-label="Sign-up progress" aria-valuemin={1} aria-valuemax={STEPS.length}
            aria-valuenow={step + 1} aria-valuetext={`Step ${step + 1} of ${STEPS.length}: ${s.short}`}>
            {STEPS.map((_, i) => <span key={i} className={i <= step ? 'is-on' : ''} />)}
          </div>
          <ol className="rg-steps">
            {STEPS.map((st, i) => (
              <li key={st.short} className={i === step ? 'is-current' : i < step ? 'is-done' : ''}>
                {i < step ? (
                  <button type="button" onClick={() => { setErrors({}); setStep(i); }} data-reg-goto={i + 1}>
                    <span className="rg-dot"><Check size={11} /></span>{st.short}
                  </button>
                ) : (
                  <span aria-current={i === step ? 'step' : undefined}><span className="rg-dot">{i + 1}</span>{st.short}</span>
                )}
              </li>
            ))}
          </ol>
        </div>

        <h2 className="rg-title" tabIndex={-1} ref={headingRef}>{s.title}</h2>
        <p className="rg-sub">{s.sub}</p>

        <form onSubmit={onSubmit} className="auth-form" noValidate>
          {step === 0 && (
            <>
              <div className="rg-kinds" role="radiogroup" aria-label="How will you use RemoTeam?">
                {KINDS.map(k => (
                  <button key={k.id} type="button" role="radio" aria-checked={kind === k.id}
                    className={`rg-kind${kind === k.id ? ' is-on' : ''}`} data-reg-kind={k.id}
                    onClick={() => setKind(k.id)}>
                    <span className="rg-kind-icon" aria-hidden="true"><k.Icon size={18} /></span>
                    <span className="rg-kind-text">
                      <span className="rg-kind-label">{k.label}</span>
                      <span className="rg-kind-desc">{k.desc}</span>
                    </span>
                    {kind === k.id && <span className="rg-kind-check" aria-hidden="true"><Check size={12} /></span>}
                  </button>
                ))}
              </div>
              {kind === 'join' && (
                <div className="rg-note" data-reg-join-note>
                  <Info size={16} aria-hidden="true" />
                  <p>
                    <b>Have an invite link?</b> Open it from your email or chat: it creates your account and adds you
                    to the team in one go. No link yet? Carry on, and you can join as soon as they invite you.
                  </p>
                </div>
              )}
              <div className="rg-actions">
                <button type="submit" className="auth-submit" disabled={!kind} data-reg-next>
                  Continue <ArrowRight size={15} aria-hidden="true" />
                </button>
              </div>
              <button type="button" className="rg-skip" onClick={() => { setKind(''); setStep(1); }} data-reg-skip>
                Skip this for now
              </button>
            </>
          )}

          {step === 1 && (
            <>
              <div className="rg-row">
                <div className="auth-field">
                  <label htmlFor="rg-first">First name <span className="auth-req" aria-hidden="true">*</span></label>
                  <input id="rg-first" type="text" value={form.first_name} onChange={e => set('first_name', e.target.value)}
                    placeholder="Amina" autoComplete="given-name" aria-required="true"
                    aria-invalid={!!errors.first_name} aria-describedby={errors.first_name ? 'rg-first-err' : undefined} />
                  {errors.first_name && <p className="auth-error" id="rg-first-err" role="alert">{errors.first_name}</p>}
                </div>
                <div className="auth-field">
                  <label htmlFor="rg-last">Last name</label>
                  <input id="rg-last" type="text" value={form.last_name} onChange={e => set('last_name', e.target.value)}
                    placeholder="Uwase" autoComplete="family-name" />
                </div>
              </div>
              <div className="auth-field">
                <label htmlFor="rg-email">Email <span className="auth-req" aria-hidden="true">*</span></label>
                <input id="rg-email" type="email" value={form.email} onChange={e => set('email', e.target.value)}
                  placeholder="name@company.com" autoComplete="email" aria-required="true"
                  aria-invalid={!!errors.email} aria-describedby={errors.email ? 'rg-email-err' : 'rg-email-hint'} />
                {errors.email
                  ? <p className="auth-error" id="rg-email-err" role="alert">{errors.email}{/already/i.test(errors.email) && <Link to="/login">Sign in instead</Link>}</p>
                  : <p className="auth-hint" id="rg-email-hint">You'll sign in with this. We only use it for your account.</p>}
              </div>
              <div className="rg-actions">
                <button type="button" className="auth-ghost" onClick={back} data-reg-back><ArrowLeft size={15} aria-hidden="true" /> Back</button>
                <button type="submit" className="auth-submit" data-reg-next>Continue <ArrowRight size={15} aria-hidden="true" /></button>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <input type="email" value={form.email} autoComplete="username" readOnly hidden />
              <div className="auth-field">
                <label htmlFor="rg-pw">Password <span className="auth-req" aria-hidden="true">*</span></label>
                <div className="auth-pw-wrap">
                  <input id="rg-pw" type={showPw ? 'text' : 'password'} value={form.password}
                    onChange={e => set('password', e.target.value)} placeholder="Create a password"
                    autoComplete="new-password" aria-required="true" aria-invalid={!!errors.password}
                    aria-describedby="rg-pw-meter" />
                  <button type="button" className="auth-pw-toggle" onClick={() => setShowPw(v => !v)}
                    aria-label={showPw ? 'Hide password' : 'Show password'} aria-pressed={showPw}>
                    {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <PasswordMeter value={form.password} id="rg-pw-meter" />
                {errors.password && <p className="auth-error" role="alert">{errors.password}</p>}
              </div>
              <div className="auth-field">
                <label htmlFor="rg-pw2">Confirm password <span className="auth-req" aria-hidden="true">*</span></label>
                <input id="rg-pw2" type={showPw ? 'text' : 'password'} value={form.password2}
                  onChange={e => set('password2', e.target.value)} placeholder="Type it again"
                  autoComplete="new-password" aria-required="true" aria-invalid={!!errors.password2} />
                {errors.password2 && <p className="auth-error" role="alert">{errors.password2}</p>}
              </div>
              <ul className="rg-checks" aria-label="Password requirements">
                {pwChecks.map(c => (
                  <li key={c.text} className={c.ok ? 'is-ok' : ''}><Check size={12} aria-hidden="true" /> {c.text}</li>
                ))}
              </ul>
              <div className="rg-actions">
                <button type="button" className="auth-ghost" onClick={back} disabled={loading} data-reg-back><ArrowLeft size={15} aria-hidden="true" /> Back</button>
                <button type="submit" className="auth-submit" disabled={loading} data-reg-submit>
                  {loading ? <><span className="auth-spinner" /> Creating your account...</> : <>Create account <ArrowRight size={15} aria-hidden="true" /></>}
                </button>
              </div>
              <p className="auth-notice">
                By creating an account, you agree to the <Link to="/terms">Terms of Use</Link> and acknowledge the <Link to="/privacy">Privacy Policy</Link>.
              </p>
            </>
          )}
        </form>
      </div>

      <p className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>
    </AuthLayout>
  );
}

const REG_CSS = `
  .rg-progress { margin-bottom: 20px; }
  .rg-progress-top { display: flex; justify-content: space-between; font-size: 12px; font-weight: 800; color: var(--text3); text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 8px; }
  .rg-bar { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .rg-bar span { height: 6px; border-radius: 999px; background: var(--bg3); transition: background 0.25s; }
  .rg-bar span.is-on { background: linear-gradient(90deg, #1565C0, #1976D2); }
  .rg-steps { list-style: none; margin: 10px 0 0; padding: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .rg-steps li > span, .rg-steps li > button { display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 700; color: var(--text3); background: none; border: none; padding: 0; font-family: inherit; }
  .rg-steps li > button { cursor: pointer; color: #1565C0; }
  .rg-steps li > button:hover { text-decoration: underline; }
  .rg-steps li.is-current > span { color: var(--text); }
  .rg-dot { width: 18px; height: 18px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 10.5px; font-weight: 800; background: var(--bg3); color: var(--text3); flex-shrink: 0; }
  .rg-steps li.is-current .rg-dot { background: #1565C0; color: #fff; }
  .rg-steps li.is-done .rg-dot { background: rgba(25,118,210,0.14); color: #1565C0; }

  .rg-title { font-size: 19px; font-weight: 900; color: var(--text); margin: 0; letter-spacing: -0.01em; outline: none; }
  .rg-sub { font-size: 13.5px; color: var(--text2); margin: 4px 0 18px; line-height: 1.5; }

  .rg-kinds { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .rg-kind {
    position: relative; display: flex; align-items: center; gap: 11px; text-align: left; width: 100%;
    padding: 12px; border-radius: 12px; border: 1.5px solid var(--border); background: var(--bg);
    cursor: pointer; font-family: inherit; color: var(--text); transition: border-color 0.15s, background 0.15s, box-shadow 0.15s;
  }
  .rg-kind:hover { border-color: rgba(25,118,210,0.55); }
  .rg-kind.is-on { border-color: #1565C0; background: rgba(25,118,210,0.06); box-shadow: 0 0 0 3px rgba(25,118,210,0.12); }
  .rg-kind:focus-visible { outline: 2px solid #42A5F5; outline-offset: 2px; }
  .rg-kind-icon { flex-shrink: 0; width: 36px; height: 36px; border-radius: 10px; display: inline-flex; align-items: center; justify-content: center; background: rgba(25,118,210,0.1); color: #1565C0; }
  .rg-kind.is-on .rg-kind-icon { background: #1565C0; color: #fff; }
  .rg-kind-text { min-width: 0; display: flex; flex-direction: column; gap: 2px; padding-right: 14px; }
  .rg-kind-label { font-size: 14px; font-weight: 800; }
  .rg-kind-desc { font-size: 12px; color: var(--text3); line-height: 1.4; }
  .rg-kind-check { position: absolute; top: 8px; right: 8px; width: 18px; height: 18px; border-radius: 50%; background: #1565C0; color: #fff; display: inline-flex; align-items: center; justify-content: center; }

  .rg-note { display: flex; gap: 10px; padding: 12px 14px; border-radius: 12px; background: rgba(25,118,210,0.07); border: 1px solid rgba(25,118,210,0.22); color: #1565C0; }
  .rg-note svg { flex-shrink: 0; margin-top: 2px; }
  .rg-note p { margin: 0; font-size: 13px; line-height: 1.55; color: var(--text2); }
  .rg-note b { color: var(--text); }

  .rg-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .rg-actions { display: flex; gap: 10px; margin-top: 4px; }
  .rg-actions .auth-submit { flex: 1; }
  .rg-skip { align-self: center; background: none; border: none; color: var(--text3); font-size: 13px; font-weight: 600; cursor: pointer; font-family: inherit; text-decoration: underline; text-underline-offset: 3px; padding: 2px 4px; margin-top: -4px; }
  .rg-skip:hover { color: #1565C0; }
  .rg-skip:focus-visible { outline: 2px solid #42A5F5; outline-offset: 2px; }
  .auth-error a { color: #1565C0; font-weight: 700; margin-left: 6px; }


  @media (max-width: 520px) {
    .rg-row { grid-template-columns: minmax(0, 1fr); }
    /* Two compact columns on phones, so Continue is in view sooner. */
    .rg-kinds { gap: 8px; }
    .rg-kind { gap: 8px; padding: 9px; min-height: 56px; }
    .rg-kind-icon { width: 28px; height: 28px; border-radius: 8px; }
    .rg-kind-icon svg { width: 15px; height: 15px; }
    .rg-kind-text { padding-right: 0; }
    .rg-kind-label { font-size: 13px; line-height: 1.25; overflow-wrap: normal; word-break: normal; }
    /* The blue border and filled icon show the choice; no room for the tick. */
    .rg-kind-check { display: none; }
    .rg-kind-desc { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
    .rg-steps li > span, .rg-steps li > button { font-size: 11.5px; }
  }
`;
