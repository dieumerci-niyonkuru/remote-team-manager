import { useState, useRef, useEffect, useCallback } from 'react';
import {
  Pen, Square, Circle, Type, Eraser, Undo2, Redo2, Download, Trash2,
  Minus, Plus, MousePointer2, Move, Palette, Maximize2, Minimize2
} from 'lucide-react';

const COLORS = ['#000000', '#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#ffffff'];
const TOOLS = [
  { id: 'select', icon: MousePointer2, label: 'Select' },
  { id: 'pen', icon: Pen, label: 'Draw' },
  { id: 'line', icon: Minus, label: 'Line' },
  { id: 'rect', icon: Square, label: 'Rectangle' },
  { id: 'ellipse', icon: Circle, label: 'Ellipse' },
  { id: 'text', icon: Type, label: 'Text' },
  { id: 'eraser', icon: Eraser, label: 'Eraser' },
];

const LS_KEY = 'rtm-whiteboard';
const SEED_BOARDS = [
  { id: 1, name: 'Architecture Diagram', created: Date.now()-7*86400000, elements: [] },
  { id: 2, name: 'Sprint Retrospective', created: Date.now()-3*86400000, elements: [] },
];
const getBoards = () => { try { const d = JSON.parse(localStorage.getItem(LS_KEY)); return d?.length ? d : SEED_BOARDS; } catch { return SEED_BOARDS; } };
const saveBoards = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

export default function Whiteboard() {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const [tool, setTool] = useState('pen');
  const [color, setColor] = useState('#000000');
  const [lineWidth, setLineWidth] = useState(3);
  const [drawing, setDrawing] = useState(false);
  const [elements, setElements] = useState([]);
  const [history, setHistory] = useState([]);
  const [redoStack, setRedoStack] = useState([]);
  const [currentElement, setCurrentElement] = useState(null);
  const [boards, setBoards] = useState(getBoards);
  const [activeBoardId, setActiveBoardId] = useState(null);
  const [boardName, setBoardName] = useState('');
  const [showBoards, setShowBoards] = useState(false);
  const [textInput, setTextInput] = useState(null);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    if (boards.length > 0 && !activeBoardId) {
      setActiveBoardId(boards[0].id);
      setElements(boards[0].elements || []);
    }
  }, []);

  const getCanvasPoint = useCallback((e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return { x: (e.clientX - rect.left) / zoom, y: (e.clientY - rect.top) / zoom };
  }, [zoom]);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    ctx.save();
    ctx.scale(zoom, zoom);

    const drawEl = (el) => {
      ctx.strokeStyle = el.color;
      ctx.fillStyle = el.color;
      ctx.lineWidth = el.lineWidth || 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (el.type === 'pen' && el.points?.length > 1) {
        ctx.beginPath();
        ctx.moveTo(el.points[0].x, el.points[0].y);
        for (let i = 1; i < el.points.length; i++) ctx.lineTo(el.points[i].x, el.points[i].y);
        ctx.stroke();
      } else if (el.type === 'line') {
        ctx.beginPath();
        ctx.moveTo(el.x1, el.y1);
        ctx.lineTo(el.x2, el.y2);
        ctx.stroke();
      } else if (el.type === 'rect') {
        ctx.strokeRect(el.x, el.y, el.w, el.h);
      } else if (el.type === 'ellipse') {
        ctx.beginPath();
        ctx.ellipse(el.x + el.w / 2, el.y + el.h / 2, Math.abs(el.w / 2), Math.abs(el.h / 2), 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (el.type === 'text') {
        ctx.font = `${el.fontSize || 16}px Inter, system-ui, sans-serif`;
        ctx.fillText(el.text, el.x, el.y);
      } else if (el.type === 'eraser' && el.points?.length > 1) {
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.lineWidth = el.lineWidth || 20;
        ctx.beginPath();
        ctx.moveTo(el.points[0].x, el.points[0].y);
        for (let i = 1; i < el.points.length; i++) ctx.lineTo(el.points[i].x, el.points[i].y);
        ctx.stroke();
        ctx.restore();
      }
    };

    elements.forEach(drawEl);
    if (currentElement) drawEl(currentElement);
    ctx.restore();
  }, [elements, currentElement, zoom]);

  useEffect(() => { redraw(); }, [redraw]);

  useEffect(() => {
    const resizeCanvas = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;
      canvas.width = container.clientWidth;
      canvas.height = container.clientHeight;
      redraw();
    };
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    return () => window.removeEventListener('resize', resizeCanvas);
  }, [redraw]);

  const handleMouseDown = (e) => {
    const { x, y } = getCanvasPoint(e);
    if (tool === 'text') {
      setTextInput({ x, y });
      return;
    }
    setDrawing(true);
    setRedoStack([]);
    if (tool === 'pen' || tool === 'eraser') {
      setCurrentElement({ type: tool, points: [{ x, y }], color, lineWidth: tool === 'eraser' ? 20 : lineWidth });
    } else if (tool === 'line') {
      setCurrentElement({ type: 'line', x1: x, y1: y, x2: x, y2: y, color, lineWidth });
    } else if (tool === 'rect') {
      setCurrentElement({ type: 'rect', x, y, w: 0, h: 0, color, lineWidth });
    } else if (tool === 'ellipse') {
      setCurrentElement({ type: 'ellipse', x, y, w: 0, h: 0, color, lineWidth });
    }
  };

  const handleMouseMove = (e) => {
    if (!drawing || !currentElement) return;
    const { x, y } = getCanvasPoint(e);
    if (currentElement.type === 'pen' || currentElement.type === 'eraser') {
      setCurrentElement(prev => ({ ...prev, points: [...prev.points, { x, y }] }));
    } else if (currentElement.type === 'line') {
      setCurrentElement(prev => ({ ...prev, x2: x, y2: y }));
    } else if (currentElement.type === 'rect' || currentElement.type === 'ellipse') {
      setCurrentElement(prev => ({ ...prev, w: x - prev.x, h: y - prev.y }));
    }
  };

  const handleMouseUp = () => {
    if (!drawing || !currentElement) return;
    setDrawing(false);
    setElements(prev => [...prev, currentElement]);
    setHistory(prev => [...prev, currentElement]);
    setCurrentElement(null);
    autosave([...elements, currentElement]);
  };

  const addText = (text) => {
    if (!text.trim() || !textInput) return;
    const el = { type: 'text', x: textInput.x, y: textInput.y, text: text.trim(), color, fontSize: 16, lineWidth };
    setElements(prev => [...prev, el]);
    setHistory(prev => [...prev, el]);
    setTextInput(null);
    autosave([...elements, el]);
  };

  const undo = () => {
    if (elements.length === 0) return;
    const last = elements[elements.length - 1];
    setElements(prev => prev.slice(0, -1));
    setRedoStack(prev => [...prev, last]);
    autosave(elements.slice(0, -1));
  };

  const redo = () => {
    if (redoStack.length === 0) return;
    const last = redoStack[redoStack.length - 1];
    setRedoStack(prev => prev.slice(0, -1));
    setElements(prev => [...prev, last]);
    autosave([...elements, last]);
  };

  const clearCanvas = () => {
    setElements([]);
    setHistory([]);
    setRedoStack([]);
    autosave([]);
  };

  const autosave = (els) => {
    if (!activeBoardId) return;
    const updated = boards.map(b => b.id === activeBoardId ? { ...b, elements: els, updated: Date.now() } : b);
    setBoards(updated);
    saveBoards(updated);
  };

  const createBoard = () => {
    const name = boardName.trim() || `Board ${boards.length + 1}`;
    const board = { id: Date.now(), name, elements: [], created: Date.now(), updated: Date.now() };
    const updated = [board, ...boards];
    setBoards(updated);
    saveBoards(updated);
    setActiveBoardId(board.id);
    setElements([]);
    setBoardName('');
    setShowBoards(false);
  };

  const switchBoard = (id) => {
    const board = boards.find(b => b.id === id);
    if (!board) return;
    setActiveBoardId(id);
    setElements(board.elements || []);
    setRedoStack([]);
    setShowBoards(false);
  };

  const deleteBoard = (id) => {
    const updated = boards.filter(b => b.id !== id);
    setBoards(updated);
    saveBoards(updated);
    if (activeBoardId === id) {
      if (updated.length > 0) { setActiveBoardId(updated[0].id); setElements(updated[0].elements || []); }
      else { setActiveBoardId(null); setElements([]); }
    }
  };

  const exportCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `whiteboard-${Date.now()}.png`;
    link.href = canvas.toDataURL();
    link.click();
  };

  const activeBoard = boards.find(b => b.id === activeBoardId);

  const toolbarBtn = (active, onClick, children, title) => (
    <button onClick={onClick} title={title}
      style={{ width: 34, height: 34, borderRadius: 8, border: active ? '1px solid var(--brand)' : '1px solid transparent', background: active ? 'rgba(25,118,210,0.1)' : 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: active ? 'var(--brand)' : 'var(--text2)', transition: '0.15s' }}>
      {children}
    </button>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: 'var(--bg)' }}>
      {/* Toolbar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 12px', background: 'var(--bg2)', borderBottom: '1px solid var(--border)', flexWrap: 'wrap' }}>
        {/* Board selector */}
        <div style={{ position: 'relative' }}>
          <button onClick={() => setShowBoards(!showBoards)}
            style={{ padding: '5px 12px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg3)', cursor: 'pointer', fontSize: 12, fontWeight: 700, color: 'var(--text)', fontFamily: 'inherit', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {activeBoard?.name || 'No Board'}
          </button>
          {showBoards && (
            <div style={{ position: 'absolute', top: '100%', left: 0, marginTop: 4, width: 240, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: 8, zIndex: 100, boxShadow: '0 12px 32px rgba(0,0,0,0.3)' }}>
              <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
                <input value={boardName} onChange={e => setBoardName(e.target.value)} placeholder="New board name..."
                  onKeyDown={e => { if (e.key === 'Enter') createBoard(); }}
                  style={{ flex: 1, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 6, padding: '5px 8px', color: 'var(--text)', fontSize: 11, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
                <button onClick={createBoard}
                  style={{ padding: '5px 10px', borderRadius: 6, border: 'none', background: 'var(--brand)', color: '#fff', cursor: 'pointer', fontSize: 10, fontWeight: 700, fontFamily: 'inherit' }}>
                  <Plus size={12} />
                </button>
              </div>
              <div style={{ maxHeight: 200, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>
                {boards.map(b => (
                  <div key={b.id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 8px', borderRadius: 6, background: b.id === activeBoardId ? 'rgba(25,118,210,0.08)' : 'transparent', cursor: 'pointer' }}
                    onClick={() => switchBoard(b.id)}>
                    <span style={{ flex: 1, fontSize: 11, fontWeight: b.id === activeBoardId ? 700 : 500, color: b.id === activeBoardId ? 'var(--brand)' : 'var(--text2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.name}</span>
                    <span style={{ fontSize: 9, color: 'var(--text3)' }}>{(b.elements || []).length} items</span>
                    <button onClick={e => { e.stopPropagation(); deleteBoard(b.id); }}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                      onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                      onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                      <Trash2 size={10} />
                    </button>
                  </div>
                ))}
                {boards.length === 0 && <p style={{ fontSize: 11, color: 'var(--text3)', textAlign: 'center', margin: 0 }}>No boards yet</p>}
              </div>
            </div>
          )}
        </div>

        <div style={{ width: 1, height: 24, background: 'var(--border)' }} />

        {/* Drawing tools */}
        {TOOLS.map(t => {
          const Icon = t.icon;
          return toolbarBtn(tool === t.id, () => setTool(t.id), <Icon size={15} />, t.label);
        })}

        <div style={{ width: 1, height: 24, background: 'var(--border)' }} />

        {/* Colors */}
        <div style={{ display: 'flex', gap: 3 }}>
          {COLORS.map(c => (
            <button key={c} onClick={() => setColor(c)}
              style={{ width: 20, height: 20, borderRadius: 5, background: c, border: color === c ? '2px solid var(--brand)' : `1px solid ${c === '#ffffff' ? 'var(--border)' : c}`, cursor: 'pointer', outline: color === c ? '2px solid rgba(25,118,210,0.3)' : 'none', outlineOffset: 1, transition: '0.15s' }} />
          ))}
        </div>

        <div style={{ width: 1, height: 24, background: 'var(--border)' }} />

        {/* Line width */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <button onClick={() => setLineWidth(Math.max(1, lineWidth - 1))} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', display: 'flex', padding: 2 }}><Minus size={12} /></button>
          <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text)', width: 20, textAlign: 'center' }}>{lineWidth}</span>
          <button onClick={() => setLineWidth(Math.min(20, lineWidth + 1))} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', display: 'flex', padding: 2 }}><Plus size={12} /></button>
        </div>

        <div style={{ flex: 1 }} />

        {/* Zoom */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <button onClick={() => setZoom(z => Math.max(0.25, z - 0.25))} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', display: 'flex', padding: 2 }}><Minimize2 size={12} /></button>
          <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', width: 36, textAlign: 'center' }}>{Math.round(zoom * 100)}%</span>
          <button onClick={() => setZoom(z => Math.min(3, z + 0.25))} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', display: 'flex', padding: 2 }}><Maximize2 size={12} /></button>
        </div>

        {/* Actions */}
        {toolbarBtn(false, undo, <Undo2 size={15} />, 'Undo')}
        {toolbarBtn(false, redo, <Redo2 size={15} />, 'Redo')}
        {toolbarBtn(false, exportCanvas, <Download size={15} />, 'Export')}
        {toolbarBtn(false, clearCanvas, <Trash2 size={15} />, 'Clear')}
      </div>

      {/* Canvas */}
      <div ref={containerRef} style={{ flex: 1, position: 'relative', overflow: 'hidden', cursor: tool === 'text' ? 'text' : tool === 'eraser' ? 'crosshair' : tool === 'select' ? 'default' : 'crosshair' }}>
        {!activeBoardId ? (
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ textAlign: 'center' }}>
              <Pen size={32} style={{ color: 'var(--text3)', margin: '0 auto 12px', display: 'block', opacity: 0.5 }} />
              <h2 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text)', margin: '0 0 8px' }}>Whiteboard</h2>
              <p style={{ fontSize: 13, color: 'var(--text3)', margin: '0 0 16px' }}>Create a board to start drawing</p>
              <button onClick={createBoard}
                style={{ padding: '10px 24px', borderRadius: 10, border: 'none', background: 'var(--brand)', color: '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
                Create Board
              </button>
            </div>
          </div>
        ) : (
          <canvas ref={canvasRef}
            onMouseDown={handleMouseDown} onMouseMove={handleMouseMove} onMouseUp={handleMouseUp} onMouseLeave={handleMouseUp}
            style={{ display: 'block', width: '100%', height: '100%', background: '#ffffff' }} />
        )}

        {/* Text input overlay */}
        {textInput && (
          <div style={{ position: 'absolute', left: textInput.x * zoom, top: textInput.y * zoom, zIndex: 10 }}>
            <input autoFocus placeholder="Type text..."
              style={{ background: 'rgba(255,255,255,0.95)', border: '2px solid var(--brand)', borderRadius: 6, padding: '4px 8px', color: '#000', fontSize: 14, outline: 'none', fontFamily: 'inherit', minWidth: 120 }}
              onKeyDown={e => { if (e.key === 'Enter') addText(e.target.value); if (e.key === 'Escape') setTextInput(null); }}
              onBlur={e => addText(e.target.value)} />
          </div>
        )}
      </div>

      {/* Status bar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '4px 12px', background: 'var(--bg2)', borderTop: '1px solid var(--border)', fontSize: 10, color: 'var(--text3)' }}>
        <span>{elements.length} elements</span>
        <span>Tool: {TOOLS.find(t => t.id === tool)?.label}</span>
        <span>Width: {lineWidth}px</span>
        <span style={{ flex: 1 }} />
        <span>{boards.length} boards</span>
      </div>
    </div>
  );
}
