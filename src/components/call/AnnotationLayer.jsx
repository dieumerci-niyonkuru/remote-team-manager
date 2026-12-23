// Drawing on a shared screen. Strokes are kept as fractions of the shared
// picture (0 to 1 across and down), so they land on the same spot for
// everyone whatever the size of their window. The call page sends each
// stroke to the others as it is drawn.
import { useEffect, useRef } from 'react';
import { Pencil, Undo2, Trash2 } from 'lucide-react';

export const PENS = [
  { color: '#1976D2', label: 'Blue' },
  { color: '#0D47A1', label: 'Dark blue' },
  { color: '#42A5F5', label: 'Light blue' },
  { color: '#FFFFFF', label: 'White' },
];
const LINE = 0.004; // stroke width as a share of the picture's width
const SEND_EVERY = 60; // ms between batches of points sent while drawing
export const MAX_POINTS = 500; // per stroke, matching the server's limit

// Where the picture sits inside a <video> shown with object-fit: contain.
function contentRect(video, box) {
  const vw = video?.videoWidth || 16;
  const vh = video?.videoHeight || 9;
  const scale = Math.min(box.width / vw, box.height / vh);
  const w = vw * scale;
  const h = vh * scale;
  return { x: (box.width - w) / 2, y: (box.height - h) / 2, w, h };
}

/**
 * strokes: [{ id, color, points: [[x, y], ...] }] in fractions of the picture
 * drawing: true while the pen is on (the layer takes the pointer)
 * pen:     the colour to draw with
 * onDraw(id, newPoints, color): called with each batch of new points
 */
export default function AnnotationLayer({ videoRef, strokes, drawing, pen, onDraw }) {
  const canvasRef = useRef(null);
  const current = useRef(null); // { id, count, pending: [] }
  const flushTimer = useRef(null);

  // Repaint whenever the strokes, the window or the picture size change.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    let raf = 0;
    const paint = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const box = canvas.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        if (canvas.width !== Math.round(box.width * dpr) || canvas.height !== Math.round(box.height * dpr)) {
          canvas.width = Math.round(box.width * dpr);
          canvas.height = Math.round(box.height * dpr);
        }
        const ctx = canvas.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, box.width, box.height);
        const r = contentRect(videoRef.current, box);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (const s of strokes) {
          const pts = s.points || [];
          if (!pts.length) continue;
          ctx.strokeStyle = s.color;
          ctx.lineWidth = Math.max(2, LINE * r.w);
          // A dark edge keeps white and light strokes visible on light screens.
          ctx.shadowColor = 'rgba(0,0,0,0.35)';
          ctx.shadowBlur = 2;
          ctx.beginPath();
          ctx.moveTo(r.x + pts[0][0] * r.w, r.y + pts[0][1] * r.h);
          if (pts.length === 1) ctx.lineTo(r.x + pts[0][0] * r.w + 0.1, r.y + pts[0][1] * r.h);
          for (let i = 1; i < pts.length; i += 1) ctx.lineTo(r.x + pts[i][0] * r.w, r.y + pts[i][1] * r.h);
          ctx.stroke();
        }
      });
    };
    paint();
    const ro = new ResizeObserver(paint);
    ro.observe(canvas);
    const v = videoRef.current;
    v?.addEventListener('resize', paint);
    v?.addEventListener('loadedmetadata', paint);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      v?.removeEventListener('resize', paint);
      v?.removeEventListener('loadedmetadata', paint);
    };
  }, [strokes, videoRef]);

  useEffect(() => () => clearTimeout(flushTimer.current), []);

  const flush = () => {
    clearTimeout(flushTimer.current);
    flushTimer.current = null;
    const c = current.current;
    if (!c || !c.pending.length) return;
    const batch = c.pending;
    c.pending = [];
    onDraw(c.id, batch, c.color);
  };

  const pointAt = (e) => {
    const box = canvasRef.current.getBoundingClientRect();
    const r = contentRect(videoRef.current, box);
    const x = (e.clientX - box.left - r.x) / r.w;
    const y = (e.clientY - box.top - r.y) / r.h;
    const clamp = n => Math.round(Math.min(1, Math.max(0, n)) * 10000) / 10000;
    return [clamp(x), clamp(y)];
  };

  const add = (e) => {
    const c = current.current;
    if (!c || c.count >= MAX_POINTS) return;
    c.pending.push(pointAt(e));
    c.count += 1;
    if (!flushTimer.current) flushTimer.current = setTimeout(flush, SEND_EVERY);
  };

  const down = (e) => {
    if (!drawing || e.button > 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    current.current = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, color: pen, count: 0, pending: [] };
    add(e);
  };
  const move = (e) => { if (current.current) add(e); };
  const up = () => { flush(); current.current = null; };

  return (
    <canvas
      ref={canvasRef}
      data-annotation-layer
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      style={{
        position: 'absolute', inset: 0, width: '100%', height: '100%',
        pointerEvents: drawing ? 'auto' : 'none', cursor: drawing ? 'crosshair' : 'default',
        touchAction: drawing ? 'none' : 'auto', zIndex: 3,
      }}
    />
  );
}

// The pen controls shown above a shared screen.
export function AnnotationToolbar({ drawing, onToggle, pen, onPen, canUndo, onUndo, canClear, onClear }) {
  const btn = (active) => ({
    height: 32, minWidth: 32, padding: '0 10px', borderRadius: 8, border: 'none', cursor: 'pointer',
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 12, fontWeight: 600,
    fontFamily: 'inherit', background: active ? '#1976D2' : 'rgba(255,255,255,0.1)', color: '#fff',
  });
  return (
    <div data-annotation-toolbar role="toolbar" aria-label="Drawing tools"
      style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(10,20,36,0.82)', backdropFilter: 'blur(8px)', borderRadius: 10, padding: 6, boxShadow: '0 4px 16px rgba(0,0,0,0.3)' }}>
      <button type="button" onClick={onToggle} aria-pressed={drawing} style={btn(drawing)} data-annotate-toggle
        title={drawing ? 'Stop drawing' : 'Draw on the shared screen'}>
        <Pencil size={14} /> {drawing ? 'Drawing' : 'Draw'}
      </button>
      {drawing && PENS.map(p => (
        <button key={p.color} type="button" onClick={() => onPen(p.color)} aria-label={`${p.label} pen`} aria-pressed={pen === p.color}
          title={`${p.label} pen`}
          style={{ width: 22, height: 22, borderRadius: '50%', background: p.color, cursor: 'pointer', padding: 0,
            border: pen === p.color ? '2px solid #fff' : '2px solid rgba(255,255,255,0.25)',
            boxShadow: pen === p.color ? '0 0 0 2px #1976D2' : 'none' }} />
      ))}
      <button type="button" onClick={onUndo} disabled={!canUndo} style={{ ...btn(false), opacity: canUndo ? 1 : 0.4, cursor: canUndo ? 'pointer' : 'default' }}
        aria-label="Undo your last drawing" title="Undo your last drawing">
        <Undo2 size={14} />
      </button>
      <button type="button" onClick={onClear} disabled={!canClear} style={{ ...btn(false), opacity: canClear ? 1 : 0.4, cursor: canClear ? 'pointer' : 'default' }}
        aria-label="Clear all drawings" title="Clear all drawings for everyone" data-annotate-clear>
        <Trash2 size={14} />
      </button>
    </div>
  );
}
