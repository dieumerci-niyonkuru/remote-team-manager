import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useStore } from '../../store';
import { auth, unwrapData } from '../../services/api';

// Each step spotlights a real element (found by `target`). Steps whose element
// isn't on screen — mobile layout, collapsed sidebar, no workspace yet — are
// dropped before the tour starts, so "Next (n/N)" always counts what you'll see.
const STEPS = [
  { title: 'Welcome to RemoTeam 👋', body: "Let's take a one-minute look around so you know where everything lives. You can skip the tour at any time." },
  { target: '[data-tour="create-workspace"]', title: 'Start here', body: 'Create your first workspace: a home for one team, with its own projects, tasks, chat and meetings.' },
  { target: '[data-tour="workspace-switcher"]', title: 'Your workspaces', body: 'Switch between teams or clients, or create a new workspace, from here.', placement: 'right' },
  { target: '[data-tour="sidebar"] a[href="/dashboard"]', title: 'Dashboard', body: 'Your home base: what needs your attention, team activity and progress at a glance.', placement: 'right' },
  { target: '[data-tour="sidebar"] a[href="/projects"]', title: 'Projects', body: 'Plan work on boards or lists and follow every project from kickoff to done.', placement: 'right' },
  { target: '[data-tour="sidebar"] a[href="/tasks"]', title: 'Tasks', body: 'Everything assigned to you and your team. Drag cards across the board to update their status.', placement: 'right' },
  { target: '[data-tour="sidebar"] a[href="/chat"]', title: 'Chat', body: 'Channels and direct messages with threads, reactions, pins and file sharing.', placement: 'right' },
  { target: '[data-tour="sidebar"] a[href="/call"]', title: 'Video calls', body: 'Start a video call with screen sharing straight from your workspace.', placement: 'right' },
  { target: '[data-tour="sidebar"] a[href="/calendar"]', title: 'Calendar', body: 'Meetings, deadlines and team events, all in one calendar.', placement: 'right' },
  { target: '[data-tour="sidebar"] a[href="/team"]', title: 'Team & HR', body: 'Your people and their roles, plus time off, payroll and hiring.', placement: 'right' },
  { target: '[data-section="Tools & Analytics"]', title: 'More tools', body: 'Open these sections for the AI Assistant, Analytics, OKRs, Finance, the Wiki and more.', placement: 'right' },
  { target: '[data-tour="menu"]', title: 'Menu', body: 'Tap here to open the sidebar and reach every feature.' },
  { target: '[data-tour="search"]', title: 'Search', body: 'Find any project, task, message or person. Shortcut: Ctrl + K.' },
  { target: '[data-tour="notifications"]', title: 'Notifications', body: 'Mentions, assignments and updates from your team land here.' },
  { target: '[data-tour="account"]', title: 'Your account', body: 'Your profile, settings and Log out. You can replay this tour from here any time.' },
  { target: '[data-tour="quick-actions"]', title: 'Quick actions', body: 'Create a project or a task, schedule a meeting or invite people, in one click.' },
  { target: '[data-tour="stats"]', title: 'Your numbers', body: 'Tasks by status and project count for the workspace you are in, always up to date.' },
  { target: '[data-tour="setup-checklist"]', title: 'Setup checklist', body: 'Follow these steps to get your workspace ready. Your stats will appear here once work is underway.' },
];

const PAD = 6;        // breathing room between the element and the spotlight edge
const GAP = 14;       // distance between the spotlight and the card
const MARGIN = 12;    // keep the card this far from the viewport edges

function findTarget(selector) {
  if (!selector) return null;
  for (const el of document.querySelectorAll(selector)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && r.right > 0 && r.left < window.innerWidth) return el;
  }
  return null;
}

function placeCard(rect, card, preferred) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (!rect) return { top: (vh - card.h) / 2, left: (vw - card.w) / 2, arrow: null };

  const fits = {
    bottom: vh - (rect.top + rect.height) >= card.h + GAP + MARGIN,
    top: rect.top >= card.h + GAP + MARGIN,
    right: vw - (rect.left + rect.width) >= card.w + GAP + MARGIN,
    left: rect.left >= card.w + GAP + MARGIN,
  };
  const side = [preferred, 'bottom', 'right', 'top', 'left'].find(s => s && fits[s]) || null;
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;

  let top;
  let left;
  if (side === 'bottom') { top = rect.top + rect.height + GAP; left = cx - card.w / 2; }
  else if (side === 'top') { top = rect.top - GAP - card.h; left = cx - card.w / 2; }
  else if (side === 'right') { left = rect.left + rect.width + GAP; top = cy - card.h / 2; }
  else if (side === 'left') { left = rect.left - GAP - card.w; top = cy - card.h / 2; }
  else { top = rect.top + GAP; left = (vw - card.w) / 2; } // target fills the screen: sit over it

  top = Math.max(MARGIN, Math.min(top, vh - card.h - MARGIN));
  left = Math.max(MARGIN, Math.min(left, vw - card.w - MARGIN));

  let arrow = null;
  if (side === 'bottom' || side === 'top') arrow = { side, offset: Math.max(20, Math.min(cx - left, card.w - 20)) };
  if (side === 'left' || side === 'right') arrow = { side, offset: Math.max(20, Math.min(cy - top, card.h - 20)) };
  return { top, left, arrow };
}

function arrowStyle(arrow) {
  const base = {
    position: 'absolute', width: 14, height: 14, background: 'var(--bg2)',
    transform: 'rotate(45deg)', border: '1px solid var(--border)',
  };
  // The arrow sits on the card edge that faces the spotlighted element.
  if (arrow.side === 'bottom') return { ...base, top: -8, left: arrow.offset - 7, borderRight: 'none', borderBottom: 'none' };
  if (arrow.side === 'top') return { ...base, bottom: -8, left: arrow.offset - 7, borderLeft: 'none', borderTop: 'none' };
  if (arrow.side === 'right') return { ...base, left: -8, top: arrow.offset - 7, borderTop: 'none', borderRight: 'none' };
  return { ...base, right: -8, top: arrow.offset - 7, borderBottom: 'none', borderLeft: 'none' };
}

export default function WelcomeTour({ onFinish }) {
  const { user, setUser } = useStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [steps, setSteps] = useState(null);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState(null);
  const [card, setCard] = useState({ w: 340, h: 200 });
  const [saving, setSaving] = useState(false);
  const cardRef = useRef(null);
  const nextRef = useRef(null);

  // The tour walks through the app shell + dashboard, so start there, then
  // wait for the dashboard to render before deciding which steps exist.
  useEffect(() => {
    if (location.pathname !== '/dashboard') navigate('/dashboard');
    let tries = 0;
    let timer;
    const resolve = () => {
      const ready = document.querySelector('[data-tour="quick-actions"], [data-tour="create-workspace"]');
      if (!ready && tries++ < 20) { timer = setTimeout(resolve, 150); return; }
      setSteps(STEPS.filter(s => !s.target || findTarget(s.target)));
    };
    timer = setTimeout(resolve, 100);
    return () => clearTimeout(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const step = steps?.[index];

  const measure = useCallback(() => {
    const el = step && findTarget(step.target);
    if (!el) { setRect(null); return; }
    const r = el.getBoundingClientRect();
    setRect({ top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 });
  }, [step]);

  useEffect(() => {
    if (!step) return undefined;
    findTarget(step.target)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    measure();
    let raf;
    const onChange = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(measure); };
    window.addEventListener('resize', onChange);
    window.addEventListener('scroll', onChange, true);
    const settle = setTimeout(measure, 350);
    return () => {
      window.removeEventListener('resize', onChange);
      window.removeEventListener('scroll', onChange, true);
      cancelAnimationFrame(raf);
      clearTimeout(settle);
    };
  }, [step, measure]);

  // Card size depends on its text; measure it after each render to place it.
  useLayoutEffect(() => {
    const el = cardRef.current;
    if (el && (el.offsetWidth !== card.w || el.offsetHeight !== card.h)) {
      setCard({ w: el.offsetWidth, h: el.offsetHeight });
    }
  });

  useEffect(() => { nextRef.current?.focus(); }, [index, steps]);

  const finish = useCallback(async () => {
    if (saving) return;
    setSaving(true);
    try {
      const res = await auth.updateProfile({ has_completed_onboarding: true });
      setUser({ ...user, ...unwrapData(res), has_completed_onboarding: true });
    } catch {
      // Close locally even if the server update fails — a flaky request must
      // never trap the user behind the tour.
      setUser({ ...user, has_completed_onboarding: true });
    }
    setSaving(false);
    onFinish?.();
  }, [saving, user, setUser, onFinish]);

  const isLast = steps && index === steps.length - 1;
  const next = useCallback(() => { if (isLast) finish(); else setIndex(i => i + 1); }, [isLast, finish]);
  const back = useCallback(() => setIndex(i => Math.max(0, i - 1)), []);

  useEffect(() => {
    const onKey = (e) => {
      if (!steps) return;
      if (e.key === 'Escape') finish();
      else if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') back();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [steps, finish, next, back]);

  if (!step) return null;

  const pos = placeCard(rect, card, step.placement);
  const spot = rect || { top: window.innerHeight / 2, left: window.innerWidth / 2, width: 0, height: 0 };
  const move = 'top 0.3s ease, left 0.3s ease, width 0.3s ease, height 0.3s ease';

  return (
    <>
      {/* Blocks clicks on the page while the tour is running */}
      <div style={{ position: 'fixed', inset: 0, zIndex: 2000 }} aria-hidden="true" />

      {/* Spotlight: the huge shadow dims everything except the target */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed', zIndex: 2001, pointerEvents: 'none',
          top: spot.top, left: spot.left, width: spot.width, height: spot.height,
          borderRadius: 12, transition: move,
          boxShadow: rect
            ? '0 0 0 2px rgba(255,255,255,0.85), 0 0 0 9999px rgba(15,23,42,0.62)'
            : '0 0 0 9999px rgba(15,23,42,0.62)',
        }}
      />

      <div
        ref={cardRef}
        className="rtm-tour-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        style={{
          position: 'fixed', zIndex: 2002, top: pos.top, left: pos.left,
          width: 340, maxWidth: 'calc(100vw - 24px)',
          background: 'var(--bg2)', color: 'var(--text)',
          border: '1px solid var(--border)', borderRadius: 16,
          boxShadow: '0 24px 60px rgba(0,0,0,0.3)',
          padding: '22px 22px 18px', transition: 'top 0.3s ease, left 0.3s ease',
        }}
      >
        {pos.arrow && <span style={arrowStyle(pos.arrow)} />}
        <h3 id="tour-title" style={{ fontSize: 19, fontWeight: 800, margin: '0 0 10px', color: 'var(--text)' }}>{step.title}</h3>
        <p id="tour-body" style={{ fontSize: 14, lineHeight: 1.6, color: 'var(--text2)', margin: '0 0 20px' }}>{step.body}</p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            ref={nextRef}
            onClick={next}
            disabled={saving}
            style={{
              background: 'linear-gradient(135deg, #1976D2, #1565C0)', color: '#fff', border: 'none',
              borderRadius: 10, padding: '10px 18px', fontSize: 13.5, fontWeight: 700, cursor: 'pointer',
              fontFamily: 'inherit', boxShadow: '0 4px 12px rgba(25,118,210,0.3)',
            }}
          >
            {isLast ? 'Finish' : `Next (${index + 1}/${steps.length})`}
          </button>
          {!isLast && (
            <button
              onClick={finish}
              disabled={saving}
              style={{ background: 'none', border: 'none', color: 'var(--text2)', fontSize: 13.5, fontWeight: 700, cursor: 'pointer', padding: '10px 12px', fontFamily: 'inherit' }}
            >
              Skip tour
            </button>
          )}
          <div style={{ flex: 1 }} />
          {index > 0 && (
            <button
              onClick={back}
              disabled={saving}
              aria-label="Previous step"
              title="Previous step"
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center', width: 34, height: 34,
                borderRadius: 9, background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text2)', cursor: 'pointer',
              }}
            >
              <ArrowLeft size={15} />
            </button>
          )}
        </div>
      </div>
    </>
  );
}
