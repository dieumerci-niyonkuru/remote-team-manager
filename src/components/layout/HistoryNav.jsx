// Back and forward arrows for the top bar, on every page. They follow the
// browser's own history, and grey out when there's nowhere to go.
import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';

const KEY = 'rtm-history-max';
const idxNow = () => (typeof window.history.state?.idx === 'number' ? window.history.state.idx : 0);
const readMax = () => { try { return Number(sessionStorage.getItem(KEY)) || 0; } catch { return 0; } };
const writeMax = n => { try { sessionStorage.setItem(KEY, String(n)); } catch { /* private mode */ } };

export default function HistoryNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const type = useNavigationType();
  const [pos, setPos] = useState(() => ({ idx: idxNow(), max: Math.max(readMax(), idxNow()) }));

  // A new page (not back/forward) cuts off the pages you could go forward to.
  useEffect(() => {
    const idx = idxNow();
    setPos(p => {
      const max = type === 'PUSH' ? idx : Math.max(p.max, idx);
      writeMax(max);
      return { idx, max };
    });
  }, [location.key, type]);

  const canBack = pos.idx > 0;
  const canForward = pos.idx < pos.max;
  const btn = on => ({
    width: 32, height: 32, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 8,
    border: '1px solid var(--border)', background: 'var(--bg2)', color: on ? 'var(--text)' : 'var(--text3)',
    opacity: on ? 1 : 0.45, cursor: on ? 'pointer' : 'default', transition: 'background 0.15s, color 0.15s',
  });

  return (
    <div className="topbar-history" style={{ display: 'flex', gap: 4 }} data-history-nav>
      <button type="button" onClick={() => canBack && navigate(-1)} disabled={!canBack} style={btn(canBack)}
        title="Back (Alt+Left)" aria-label="Back" data-history="back"
        onMouseEnter={e => { if (canBack) e.currentTarget.style.background = 'var(--bg3)'; }} onMouseLeave={e => { e.currentTarget.style.background = 'var(--bg2)'; }}>
        <ArrowLeft size={16} />
      </button>
      <button type="button" onClick={() => canForward && navigate(1)} disabled={!canForward} style={btn(canForward)}
        title="Forward (Alt+Right)" aria-label="Forward" data-history="forward"
        onMouseEnter={e => { if (canForward) e.currentTarget.style.background = 'var(--bg3)'; }} onMouseLeave={e => { e.currentTarget.style.background = 'var(--bg2)'; }}>
        <ArrowRight size={16} />
      </button>
    </div>
  );
}
