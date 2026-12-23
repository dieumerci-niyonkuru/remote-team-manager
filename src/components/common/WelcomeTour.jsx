import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useStore } from '../../store';
import { useUIStore } from '../../store/uiStore';
import { auth, unwrapData } from '../../services/api';
import { getT } from '../../i18n';
import { NAV_SECTIONS } from '../layout/navConfig';

const section = (id) => NAV_SECTIONS.find(s => s.id === id);
const linkTarget = (to) => `[data-tour="sidebar"] a[href="${to}"]`;

// The tour is built from the same config as the sidebar, so every feature in
// the menu is covered and the names always match.
//
// Step fields:
//   target   element to spotlight (no target = a centred welcome card)
//   items    sidebar links to list in the card, each with its description
//   open     id of a collapsible sidebar section to expand for this step
//   drawer   lives in the sidebar, which on phones is a drawer we must open
//   desktop / mobile   only show on that layout
function buildSteps() {
  // Everyday pages get a step each on a computer...
  const pageSteps = (id) => section(id).links.map(l => ({
    target: linkTarget(l.to), label: l, body: l.tour || l.desc, placement: 'right', drawer: true, desktop: true,
  }));
  // ...and one step per group, listing what's inside.
  const groupStep = (id, extra = {}) => {
    const s = section(id);
    return {
      target: `[data-tour-section="${id}"]`, title: s.title, body: s.tour, items: s.links,
      open: s.fixed ? null : id, placement: 'right', drawer: true, ...extra,
    };
  };

  return [
    { title: 'Welcome to RemoTeam', body: "Let's take a quick look at everything you can do here. Use Next or your arrow keys, and skip whenever you like." },
    { target: '[data-tour="create-workspace"]', title: 'Start here', body: 'Create your first workspace: a home for one team, with its own projects, tasks, chat and meetings.' },
    { target: '[data-tour="menu"]', title: 'The menu', body: 'Every feature lives in this menu. Tap here to open it any time. We’ll open it for you now.', mobile: true },
    { target: '[data-tour="workspace-switcher"]', title: 'Your workspaces', body: 'Switch between teams or clients, or create a new workspace, from here.', placement: 'right', drawer: true },
    ...pageSteps('main'),
    groupStep('main', { title: 'Your work', body: 'The pages you’ll use every day.', mobile: true }),
    ...pageSteps('communication'),
    groupStep('communication', { title: 'Talk to your team', mobile: true, body: 'Chat, meet and plan together.' }),
    groupStep('people'),
    groupStep('hr'),
    groupStep('finance'),
    groupStep('knowledge'),
    groupStep('clients'),
    groupStep('tools'),
    groupStep('more'),
    { target: '[data-tour-section="admin"]', title: 'Admin', body: 'Workspace settings and the activity log. Only owners and admins see this section.', placement: 'right', drawer: true },
    { target: '[data-tour="search"]', title: 'Search', body: 'Find any project, task, message or person. Shortcut: Ctrl + K.' },
    { target: '[data-ai-launcher]', title: 'RemoTeam AI', body: 'Ask RemoTeam AI to find things, sum up a long thread, or write a first draft of a message, task or plan.' },
    { target: '.topbar-hide-mobile .gt-trigger', title: 'Language and region', body: 'Read RemoTeam in your own language: pick from 21 languages and 26 regions.' },
    { target: '[data-timer-chip]', title: 'Timer', body: 'Start a timer for what you’re working on. It keeps running as you move around, and the time goes to Time Tracker when you stop.' },
    { target: '[data-tour="notifications"]', title: 'Notifications', body: 'Mentions, assignments and updates from your team land here.' },
    { target: '[data-tour="account"]', title: 'You and your status', body: 'Set a status, show you’re away, pause notifications or set your working hours. Your profile, settings and sign out are here too, and you can replay this tour any time.' },
    { target: '[data-tour="quick-actions"]', title: 'Quick actions', body: 'Create a project or a task, schedule a meeting or invite people, in one click.' },
    { target: '[data-tour="stats"]', title: 'Your numbers', body: 'Open, in-progress, completed and overdue tasks for this workspace. Click any card to jump to the work behind it.' },
    { target: '[data-tour="setup-checklist"]', title: 'Setup checklist', body: 'Follow these steps to get your workspace ready. Your numbers will appear here once work is underway.' },
  ];
}

const PAD = 6;        // breathing room between the element and the spotlight edge
const GAP = 14;       // distance between the spotlight and the card
const MARGIN = 12;    // keep the card this far from the viewport edges

// Below Tailwind's md breakpoint the sidebar is an off-canvas drawer.
const isPhoneLayout = () => window.matchMedia('(max-width: 767px)').matches;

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
  else {
    // Nothing fits beside it (tall element, small screen): pin the card to
    // whichever end of the screen leaves more of the element visible.
    const roomBelow = vh - (rect.top + rect.height);
    top = roomBelow >= rect.top ? vh - card.h - MARGIN : MARGIN;
    left = (vw - card.w) / 2;
  }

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
  const { user, setUser, lang = 'en' } = useStore();
  const { setMobileSidebarOpen } = useUIStore();
  const t = getT(lang || 'en');
  const navigate = useNavigate();
  const location = useLocation();
  const [steps, setSteps] = useState(null);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState(null);
  const [card, setCard] = useState({ w: 360, h: 200 });
  const [saving, setSaving] = useState(false);
  const cardRef = useRef(null);
  const nextRef = useRef(null);
  const drawerOpenedRef = useRef(false);

  // The tour walks through the app shell + dashboard, so start there, then
  // wait for the dashboard to render before deciding which steps exist.
  useEffect(() => {
    if (location.pathname !== '/dashboard') navigate('/dashboard');
    let tries = 0;
    let timer;
    const resolve = () => {
      const ready = document.querySelector('[data-tour="quick-actions"], [data-tour="create-workspace"]');
      if (!ready && tries++ < 20) { timer = setTimeout(resolve, 150); return; }
      const phone = isPhoneLayout();
      setSteps(buildSteps().filter(s => {
        if (s.desktop && phone) return false;
        if (s.mobile && !phone) return false;
        if (!s.target) return true;
        // On phones the sidebar is closed (off screen) until its step opens it.
        if (s.drawer && phone) return Boolean(document.querySelector(s.target));
        return Boolean(findTarget(s.target));
      }));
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

  // Phones: open the menu drawer for sidebar steps, close it for the rest.
  useEffect(() => {
    if (!step || !isPhoneLayout()) return;
    if (step.drawer && !drawerOpenedRef.current) {
      setMobileSidebarOpen(true);
      drawerOpenedRef.current = true;
    } else if (!step.drawer && drawerOpenedRef.current) {
      setMobileSidebarOpen(false);
      drawerOpenedRef.current = false;
    }
  }, [step, setMobileSidebarOpen]);

  useEffect(() => () => {
    if (drawerOpenedRef.current) setMobileSidebarOpen(false);
  }, [setMobileSidebarOpen]);

  useEffect(() => {
    if (!step) return undefined;

    // Expand a collapsed sidebar group for its step, and fold it back up
    // afterwards so the sidebar looks the way the user left it.
    let openedButton = null;
    if (step.open) {
      const btn = document.querySelector(`[data-section="${step.open}"]`);
      if (btn && btn.getAttribute('aria-expanded') === 'false') {
        btn.click();
        openedButton = btn;
      }
    }

    const show = () => {
      findTarget(step.target)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      measure();
    };
    // Let a just-expanded section or a sliding drawer render before measuring.
    const first = setTimeout(show, step.open || step.drawer ? 60 : 0);
    let raf;
    const onChange = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(measure); };
    window.addEventListener('resize', onChange);
    window.addEventListener('scroll', onChange, true);
    const settle = setTimeout(show, 350);
    const settleLate = setTimeout(measure, 700);
    // The drawer's focus trap grabs focus when it opens; give it back.
    const refocus = setTimeout(() => nextRef.current?.focus(), 400);
    return () => {
      window.removeEventListener('resize', onChange);
      window.removeEventListener('scroll', onChange, true);
      cancelAnimationFrame(raf);
      [first, settle, settleLate, refocus].forEach(clearTimeout);
      if (openedButton && openedButton.isConnected && openedButton.getAttribute('aria-expanded') === 'true') {
        openedButton.click();
      }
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

  const title = step.title || (step.label?.i18n ? t(step.label.i18n, step.label.label) : step.label?.label);
  // Phones get a tighter card so long groups still fit beside the menu.
  const compact = isPhoneLayout();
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
          width: 360, maxWidth: 'calc(100vw - 24px)',
          maxHeight: 'calc(100vh - 24px)', overflowY: 'auto',
          background: 'var(--bg2)', color: 'var(--text)',
          border: '1px solid var(--border)', borderRadius: 16,
          boxShadow: '0 24px 60px rgba(0,0,0,0.3)',
          padding: compact ? '16px 18px 14px' : '20px 22px 18px', transition: 'top 0.3s ease, left 0.3s ease',
        }}
      >
        {pos.arrow && <span style={arrowStyle(pos.arrow)} />}
        <h3 id="tour-title" style={{ fontSize: 19, fontWeight: 800, margin: '0 0 8px', color: 'var(--text)' }}>{title}</h3>
        <p id="tour-body" style={{ fontSize: compact ? 13.5 : 14, lineHeight: compact ? 1.5 : 1.6, color: 'var(--text2)', margin: step.items ? '0 0 10px' : '0 0 18px' }}>{step.body}</p>
        {step.items && (
          <ul style={{ listStyle: 'none', margin: compact ? '0 0 12px' : '0 0 18px', padding: 0, display: 'flex', flexDirection: 'column', gap: compact ? 4 : 7 }}>
            {step.items.map(l => {
              const Icon = l.icon;
              return (
                <li key={l.to} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: compact ? 12 : 12.5, lineHeight: compact ? 1.35 : 1.45 }}>
                  <span style={{ width: 24, height: 24, borderRadius: 7, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(25,118,210,0.1)', color: '#1976D2' }}>
                    <Icon size={13} />
                  </span>
                  <span style={{ color: 'var(--text3)' }}>
                    <strong style={{ color: 'var(--text)', fontWeight: 700 }}>{l.i18n ? t(l.i18n, l.label) : l.label}</strong>
                    {' '}&middot; {l.desc}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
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
