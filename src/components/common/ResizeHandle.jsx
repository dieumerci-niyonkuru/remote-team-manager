// Drag the edge of a sidebar or panel to make it wider or narrower: the
// cursor shows ←|→ on the edge. Double-click the edge to go back to the
// usual width, or focus it with Tab and use the arrow keys. Each panel's
// width is remembered on this device.
import { useCallback, useEffect, useRef, useState } from 'react';

const KEY = name => `rtm-width:${name}`;

/**
 * The width of a resizable panel.
 * - `initial`: the usual width; `min` / `max`: the limits in pixels.
 * - `share`: the most of the window the panel may take (0.3 = 30%), so the
 *   page beside it always keeps room, even on a smaller screen.
 * Returns [width to draw, setWidth, limits].
 */
export function usePanelWidth(name, { initial, min, max, share = 0.35 }) {
  const [stored, setStored] = useState(() => {
    try {
      const v = Number(localStorage.getItem(KEY(name)));
      return v >= min && v <= max ? v : initial;
    } catch { return initial; }
  });
  const [vw, setVw] = useState(() => window.innerWidth);
  useEffect(() => {
    const onResize = () => setVw(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const most = Math.max(min, Math.min(max, Math.round(vw * share)));
  const setWidth = useCallback(w => {
    const v = Math.round(Math.min(most, Math.max(min, w)));
    setStored(v);
    try { localStorage.setItem(KEY(name), String(v)); } catch { /* private window */ }
  }, [name, min, most]);

  return [Math.min(stored, most), setWidth, { min, max: most, initial: Math.min(initial, most) }];
}

// How wide the panel may get right now: up to its limit, while the page
// beside it (the panel's neighbour) keeps at least `keep` pixels.
function roomFor(handle, edge, width, limits, keep) {
  const panel = handle.closest('[data-resizable]');
  const sibling = el => (edge === 'right' ? el.nextElementSibling : el.previousElementSibling);
  let next = panel && sibling(panel);
  while (next && next.getBoundingClientRect().width === 0) next = sibling(next);
  const spare = next ? next.getBoundingClientRect().width - keep : Infinity;
  return Math.max(width, Math.min(limits.max, width + spare));
}

/**
 * The handle itself. Put it inside the panel, which needs position: relative
 * and a data-resizable attribute. `edge` is the panel side it sits on:
 * 'right' for a left sidebar, 'left' for a panel on the right of the page.
 * `keep` is the room the page beside it always keeps.
 */
export default function ResizeHandle({ width, onWidth, limits, edge = 'right', keep = 420, label, testId }) {
  const drag = useRef(null);
  const grow = edge === 'right' ? 1 : -1;

  const stop = useCallback(() => {
    if (!drag.current) return;
    drag.current = null;
    document.body.classList.remove('rtm-resizing');
  }, []);
  useEffect(() => stop, [stop]);

  const onPointerDown = e => {
    if (e.button !== 0) return;
    e.preventDefault();
    drag.current = { x: e.clientX, w: width, most: roomFor(e.currentTarget, edge, width, limits, keep) };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    document.body.classList.add('rtm-resizing');
  };
  const onPointerMove = e => {
    if (!drag.current) return;
    onWidth(Math.min(drag.current.most, drag.current.w + grow * (e.clientX - drag.current.x)));
  };
  const onKeyDown = e => {
    const step = e.shiftKey ? 64 : 16;
    const most = roomFor(e.currentTarget, edge, width, limits, keep);
    if (e.key === 'ArrowRight') { e.preventDefault(); onWidth(Math.min(most, width + grow * step)); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); onWidth(Math.min(most, width - grow * step)); }
    else if (e.key === 'Home') { e.preventDefault(); onWidth(limits.min); }
    else if (e.key === 'End') { e.preventDefault(); onWidth(most); }
    else if (e.key === 'Enter') { e.preventDefault(); onWidth(limits.initial); }
  };

  return (
    <div
      role="separator" aria-orientation="vertical" tabIndex={0}
      aria-label={label} aria-valuenow={width} aria-valuemin={limits.min} aria-valuemax={limits.max}
      title="Drag to resize. Double-click to reset."
      className="rtm-resize-handle" data-resize={testId}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove}
      onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}
      onDoubleClick={() => onWidth(limits.initial)} onKeyDown={onKeyDown}
      style={{ [edge]: -5 }}
    />
  );
}
