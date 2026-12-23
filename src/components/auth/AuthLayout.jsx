// The frame around signing in, signing up and resetting a password: a blue
// brand panel on wide screens, and the form on a light, softly patterned
// background. Pages put their own card inside.
import { Link } from 'react-router-dom';
import { CheckSquare, MessageSquare, Sparkles, Timer, Users } from 'lucide-react';

const POINTS = [
  { Icon: MessageSquare, title: 'Talk', text: 'Channels, direct messages and video calls' },
  { Icon: CheckSquare, title: 'Plan', text: 'Projects and tasks with clear owners and dates' },
  { Icon: Users, title: 'Grow', text: 'Team members, structure, HR and hiring' },
  { Icon: Timer, title: 'Track', text: 'Time, work plans and deadlines' },
  { Icon: Sparkles, title: 'Ask', text: 'RemoTeam AI to find, sum up and draft' },
];

export default function AuthLayout({ children }) {
  return (
    <div className="al-root">
      <style>{AUTH_CSS}</style>
      <aside className="al-brand">
        <div className="al-brand-bg" aria-hidden="true">
          <span className="al-orb al-orb-1" />
          <span className="al-orb al-orb-2" />
          <span className="al-ring" />
        </div>
        <div className="al-brand-inner">
          <Link to="/" className="al-logo">
            <img src="/remoteteam-logo.png" alt="" />
            RemoTeam
          </Link>
          <div className="al-pitch">
            <h2>Your whole team,<br />in one workspace.</h2>
            <p>47 tools behind one sign-in, made for teams that work from anywhere.</p>
            <ul className="al-points">
              {POINTS.map(({ Icon, title, text }) => (
                <li key={title}>
                  <span className="al-point-icon" aria-hidden="true"><Icon size={17} /></span>
                  <span><b>{title}.</b> {text}</span>
                </li>
              ))}
            </ul>
          </div>
          <p className="al-foot">Free to start. No card needed. Built in Rwanda.</p>
        </div>
      </aside>
      <main className="al-main">
        <div className="al-main-inner">{children}</div>
      </main>
    </div>
  );
}

export const AUTH_CSS = `
  .al-root { display: flex; min-height: calc(100vh - 64px); background: var(--bg); }

  /* Brand panel */
  .al-brand {
    position: relative; overflow: hidden; flex: 0 0 min(44%, 640px); color: #fff;
    background: linear-gradient(150deg, #0D47A1 0%, #1565C0 48%, #1976D2 100%);
  }
  .al-brand-bg {
    position: absolute; inset: 0; pointer-events: none;
    background-image: radial-gradient(rgba(255,255,255,0.16) 1px, transparent 1.4px);
    background-size: 22px 22px;
    mask-image: linear-gradient(180deg, rgba(0,0,0,0.9), rgba(0,0,0,0.25));
    -webkit-mask-image: linear-gradient(180deg, rgba(0,0,0,0.9), rgba(0,0,0,0.25));
  }
  .al-orb { position: absolute; border-radius: 50%; filter: blur(2px); }
  .al-orb-1 { width: 420px; height: 420px; right: -140px; top: -120px; background: radial-gradient(circle, rgba(66,165,245,0.55), rgba(66,165,245,0) 70%); }
  .al-orb-2 { width: 520px; height: 520px; left: -200px; bottom: -220px; background: radial-gradient(circle, rgba(144,202,249,0.35), rgba(144,202,249,0) 70%); }
  .al-ring { position: absolute; width: 640px; height: 640px; right: -320px; bottom: -260px; border-radius: 50%; border: 1px solid rgba(255,255,255,0.14); box-shadow: 0 0 0 70px rgba(255,255,255,0.03), 0 0 0 140px rgba(255,255,255,0.02); }
  .al-brand-inner {
    position: relative; z-index: 1; height: 100%; box-sizing: border-box;
    display: flex; flex-direction: column; gap: 36px;
    padding: clamp(32px, 4vw, 56px) clamp(28px, 4vw, 64px);
  }
  .al-logo { display: inline-flex; align-items: center; gap: 10px; color: #fff; text-decoration: none; font-size: 20px; font-weight: 900; letter-spacing: -0.02em; }
  .al-logo img { width: 34px; height: 34px; border-radius: 9px; background: #fff; }
  .al-pitch { margin: auto 0; }
  .al-pitch h2 { font-size: clamp(28px, 2.8vw, 40px); line-height: 1.12; font-weight: 900; letter-spacing: -0.03em; margin: 0 0 14px; }
  .al-pitch > p { font-size: 16px; line-height: 1.6; color: rgba(255,255,255,0.86); margin: 0 0 28px; max-width: 440px; }
  .al-points { list-style: none; margin: 0; padding: 0; display: grid; gap: 14px; }
  .al-points li { display: flex; align-items: center; gap: 12px; font-size: 14.5px; color: rgba(255,255,255,0.92); line-height: 1.45; }
  .al-points b { color: #fff; }
  .al-point-icon { flex-shrink: 0; width: 34px; height: 34px; border-radius: 10px; display: inline-flex; align-items: center; justify-content: center; background: rgba(255,255,255,0.14); border: 1px solid rgba(255,255,255,0.22); }
  .al-foot { margin: 0; font-size: 13px; color: rgba(255,255,255,0.72); }

  /* Form side: light, with a soft blue glow and a faint grid. */
  .al-main {
    position: relative; flex: 1; min-width: 0; display: flex; align-items: center; justify-content: center;
    padding: clamp(28px, 5vw, 56px) clamp(16px, 4vw, 48px);
    background:
      radial-gradient(ellipse 60% 45% at 85% 0%, rgba(25,118,210,0.10), transparent 70%),
      radial-gradient(ellipse 50% 40% at 0% 100%, rgba(66,165,245,0.10), transparent 70%),
      var(--bg);
  }
  .al-main::before {
    content: ''; position: absolute; inset: 0; pointer-events: none;
    background-image: linear-gradient(rgba(25,118,210,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(25,118,210,0.06) 1px, transparent 1px);
    background-size: 44px 44px;
    mask-image: radial-gradient(ellipse 70% 60% at 50% 40%, #000 30%, transparent 75%);
    -webkit-mask-image: radial-gradient(ellipse 70% 60% at 50% 40%, #000 30%, transparent 75%);
  }
  .al-main-inner { position: relative; z-index: 1; width: 100%; max-width: 520px; }

  /* Shared form pieces */
  .auth-header { text-align: center; margin-bottom: 22px; }
  .auth-mark { display: none; width: 44px; height: 44px; border-radius: 12px; margin: 0 auto 14px; }
  .auth-header h1 { font-size: clamp(22px, 2.2vw, 26px); font-weight: 900; color: var(--text); margin: 0; letter-spacing: -0.02em; }
  .auth-subtitle { font-size: 14.5px; color: var(--text2); margin: 8px 0 0; line-height: 1.55; }
  .auth-card {
    background: var(--bg2); border: 1px solid var(--border); border-radius: 18px; padding: clamp(20px, 3vw, 30px);
    box-shadow: 0 1px 2px rgba(13,71,161,0.06), 0 18px 48px -18px rgba(13,71,161,0.25);
  }
  .auth-form { display: flex; flex-direction: column; gap: 16px; }
  .auth-field label, .auth-label { display: block; font-size: 13.5px; font-weight: 700; color: var(--text); margin-bottom: 6px; }
  .auth-req { color: #C62828; }
  .auth-label-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; }
  .auth-label-row label { margin-bottom: 0; }
  .auth-forgot { font-size: 13px; color: #1565C0; text-decoration: none; font-weight: 600; }
  .auth-forgot:hover { text-decoration: underline; }
  .auth-field input {
    width: 100%; padding: 11px 14px; border-radius: 10px; font-size: 14.5px;
    background: var(--bg); border: 1.5px solid var(--border); color: var(--text);
    outline: none; box-sizing: border-box; font-family: inherit; transition: border-color 0.15s, box-shadow 0.15s;
  }
  .auth-field input:focus { border-color: #1976D2; box-shadow: 0 0 0 3px rgba(25,118,210,0.15); }
  .auth-field input[aria-invalid="true"] { border-color: #C62828; }
  .auth-field input::placeholder { color: var(--text3); }
  .auth-hint { font-size: 12.5px; color: var(--text3); margin: 6px 0 0; line-height: 1.5; }
  .auth-error { font-size: 12.5px; color: #C62828; margin: 6px 0 0; line-height: 1.5; font-weight: 600; }
  .auth-pw-wrap { position: relative; }
  .auth-pw-wrap input { padding-right: 44px; }
  .auth-pw-toggle {
    position: absolute; right: 6px; top: 50%; transform: translateY(-50%); width: 34px; height: 34px;
    display: inline-flex; align-items: center; justify-content: center; border-radius: 8px;
    background: none; border: none; color: var(--text3); cursor: pointer;
  }
  .auth-pw-toggle:hover { color: #1565C0; background: rgba(25,118,210,0.08); }
  .auth-submit {
    width: 100%; padding: 12px 16px; border-radius: 10px; font-size: 14.5px; font-weight: 800;
    background: #1565C0; color: #fff; border: none; cursor: pointer; font-family: inherit;
    display: flex; align-items: center; justify-content: center; gap: 8px; transition: background 0.15s;
  }
  .auth-submit:hover:not(:disabled) { background: #0D47A1; }
  .auth-submit:disabled { opacity: 0.5; cursor: default; }
  .auth-ghost {
    padding: 12px 16px; border-radius: 10px; font-size: 14px; font-weight: 700; font-family: inherit;
    background: transparent; color: var(--text2); border: 1px solid var(--border); cursor: pointer;
    display: inline-flex; align-items: center; justify-content: center; gap: 6px; text-decoration: none;
  }
  .auth-ghost:hover { border-color: #1565C0; color: #1565C0; }
  .auth-submit:focus-visible, .auth-ghost:focus-visible, .auth-pw-toggle:focus-visible, .auth-forgot:focus-visible { outline: 2px solid #42A5F5; outline-offset: 2px; }
  .auth-spinner { width: 15px; height: 15px; border: 2px solid rgba(255,255,255,0.35); border-top-color: #fff; border-radius: 50%; display: inline-block; animation: auth-spin 0.7s linear infinite; }
  @keyframes auth-spin { to { transform: rotate(360deg); } }
  .auth-notice { font-size: 12.5px; color: var(--text3); margin: 16px 0 0; text-align: center; line-height: 1.6; }
  .auth-notice a { color: #1565C0; font-weight: 600; text-decoration: none; }
  .auth-notice a:hover { text-decoration: underline; }
  .auth-switch { text-align: center; margin: 18px 0 0; font-size: 14px; color: var(--text2); }
  .auth-switch a { color: #1565C0; font-weight: 800; text-decoration: none; }
  .auth-switch a:hover { text-decoration: underline; }

  /* Password strength (PasswordMeter) and the checks under it */
  .rg-meter { display: flex; align-items: center; gap: 10px; margin-top: 8px; }
  .rg-meter-bar { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; width: 132px; flex-shrink: 0; }
  .rg-meter-bar span { height: 5px; border-radius: 999px; background: var(--bg3); transition: background 0.2s; }
  .rg-meter[data-reg-strength="1"] .rg-meter-bar span.is-on { background: #90CAF9; }
  .rg-meter[data-reg-strength="2"] .rg-meter-bar span.is-on { background: #42A5F5; }
  .rg-meter[data-reg-strength="3"] .rg-meter-bar span.is-on { background: #1976D2; }
  .rg-meter[data-reg-strength="4"] .rg-meter-bar span.is-on { background: #0D47A1; }
  .rg-meter-label { font-size: 12.5px; color: var(--text3); font-weight: 600; }
  .rg-checks { list-style: none; margin: -4px 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px 16px; }
  .rg-checks li { display: inline-flex; align-items: center; gap: 5px; font-size: 12.5px; color: var(--text3); }
  .rg-checks li.is-ok { color: #1565C0; font-weight: 700; }

  /* Dark theme: the deep blues are too dark to read as text, so links and
     ticks use the light brand blue. */
  .dark .auth-forgot, .dark .auth-notice a, .dark .auth-switch a, .dark .auth-error a,
  .dark .rg-checks li.is-ok, .dark .fpw-ok, .dark .fpw-back:hover { color: #90CAF9; }
  .dark .auth-error { color: #EF9A9A; }
  .dark .auth-field input[aria-invalid="true"] { border-color: #EF9A9A; }

  @media (max-width: 1023px) {
    .al-brand { display: none; }
    .auth-mark { display: block; }
  }
  @media (max-width: 480px) {
    .auth-card { border-radius: 14px; }
  }
`;
