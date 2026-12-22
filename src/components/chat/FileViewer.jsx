// Opens a shared file as it is: pictures full size, PDFs page by page,
// videos and sound with players, text and CSV files as text or a table.
// Anything else offers a download. Arrows move between the files of one
// message. Open it from anywhere with viewFiles(files, index, meta).
//
// Uploaded files are served as downloads (never shown as pages, so an
// uploaded web page can't run in RemoTeam), so the viewer fetches the bytes
// and shows them itself: PDFs are drawn with PDF.js, loaded only when needed.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Download, FileText, Loader2, X, ZoomIn, ZoomOut } from 'lucide-react';
import { ClipPlayer } from './ClipRecorder';
import { bytesText, downloadHref, fileExt, fileKind } from './chatUtils';

const EVENT = 'rtm:view-files';
const TEXT_LIMIT = 300 * 1024; // show the first 300 KB of a text file
const MAX_PDF_PAGES = 300;
const TEXT_EXT = /\.(txt|md|markdown|csv|tsv|json|log|xml|ya?ml|ini|cfg|conf|js|jsx|ts|tsx|py|rb|go|rs|java|kt|c|cc|cpp|h|cs|php|sh|ps1|sql|css|scss|html?)$/i;

// files: [{url, name, type, size}]; meta: {sender, when}
export const viewFiles = (files, index = 0, meta = null) => {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { files, index, meta } }));
};

const asMsg = f => ({ file_url: f.url, file_type: f.type || '', file_name: f.name || '' });
export function viewKind(f) {
  const kind = fileKind(asMsg(f));
  if (kind !== 'document') return kind;
  if (/pdf/i.test(f.type || '') || /\.pdf$/i.test(f.name || '')) return 'pdf';
  if (/\.(csv|tsv)$/i.test(f.name || '') || /csv/i.test(f.type || '')) return 'table';
  if (/^text\//.test(f.type || '') || /json|xml|yaml|javascript/.test(f.type || '') || TEXT_EXT.test(f.name || '')) return 'text';
  return 'other';
}

// A few hundred rows are plenty to read a CSV in chat.
function parseTable(text, tab) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const sep = tab ? '\t' : ',';
  for (let i = 0; i < text.length && rows.length < 300; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

const barBtn = {
  display: 'inline-flex', alignItems: 'center', gap: 7, height: 36, padding: '0 12px', borderRadius: 9, border: '1px solid rgba(255,255,255,0.22)',
  background: 'rgba(255,255,255,0.08)', color: '#fff', fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer', textDecoration: 'none',
};
const roundBtn = { ...barBtn, width: 44, height: 44, padding: 0, justifyContent: 'center', borderRadius: '50%' };

const Opening = ({ name }) => (
  <div style={{ color: '#fff', display: 'flex', alignItems: 'center', gap: 10, fontSize: 14 }} data-viewer-loading>
    <Loader2 size={20} className="rtm-spin" /> Opening {name}…
  </div>
);

// One PDF page, drawn when it scrolls near the screen.
function PdfPage({ pdf, n, width, ratio, root }) {
  const ref = useRef(null);
  const [height, setHeight] = useState(Math.round(width * ratio));
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    let task = null;
    let gone = false;
    const io = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      io.disconnect();
      (async () => {
        try {
          const page = await pdf.getPage(n);
          if (gone) return;
          const base = page.getViewport({ scale: 1 });
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const vp = page.getViewport({ scale: (width / base.width) * dpr });
          canvas.width = Math.floor(vp.width);
          canvas.height = Math.floor(vp.height);
          setHeight(Math.round(width * (base.height / base.width)));
          task = page.render({ canvasContext: canvas.getContext('2d'), viewport: vp });
          await task.promise;
          if (!gone) canvas.dataset.drawn = 'true';
        } catch { /* stopped, or a damaged page */ }
      })();
    }, { root: root.current, rootMargin: '800px 0px' });
    io.observe(canvas);
    return () => { gone = true; io.disconnect(); task?.cancel(); };
  }, [pdf, n, width, root]);
  return <canvas ref={ref} data-pdf-page={n} aria-label={`Page ${n}`} style={{ width, height, background: '#fff', borderRadius: 4, boxShadow: '0 8px 28px rgba(0,0,0,0.4)', flexShrink: 0 }} />;
}

function PdfView({ file }) {
  const wrap = useRef(null);
  const [doc, setDoc] = useState(null); // {pdf, pages, ratio}
  const [error, setError] = useState('');
  const [width, setWidth] = useState(0);

  useEffect(() => {
    let gone = false;
    let loaded = null;
    (async () => {
      try {
        const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
        pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
        const res = await fetch(file.url, { credentials: 'same-origin' });
        if (!res.ok) throw new Error(String(res.status));
        const data = new Uint8Array(await res.arrayBuffer());
        loaded = await pdfjs.getDocument({ data, isEvalSupported: false }).promise;
        if (gone) return;
        const first = await loaded.getPage(1);
        const vp = first.getViewport({ scale: 1 });
        if (!gone) setDoc({ pdf: loaded, pages: loaded.numPages, ratio: vp.height / vp.width });
      } catch {
        if (!gone) setError("This PDF can't be shown here. Download it to read it.");
      }
    })();
    return () => { gone = true; loaded?.destroy(); };
  }, [file.url]);

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return undefined;
    const measure = () => setWidth(Math.max(240, Math.min(el.clientWidth - 24, 900)));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [doc]);

  if (error) return <NoPreview file={file} text={error} />;
  if (!doc) return <Opening name={file.name} />;
  return (
    <div ref={wrap} data-viewer-pdf={doc.pages}
      style={{ width: '100%', height: '100%', overflow: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: '4px 0 16px' }}>
      <div style={{ color: 'rgba(255,255,255,0.75)', fontSize: 12.5, fontWeight: 700 }}>{doc.pages === 1 ? '1 page' : `${doc.pages} pages`}</div>
      {width > 0 && Array.from({ length: Math.min(doc.pages, MAX_PDF_PAGES) }, (_, i) => (
        <PdfPage key={i} pdf={doc.pdf} n={i + 1} width={width} ratio={doc.ratio} root={wrap} />
      ))}
      {doc.pages > MAX_PDF_PAGES && <div style={{ color: 'rgba(255,255,255,0.75)', fontSize: 12.5 }}>Showing the first {MAX_PDF_PAGES} pages. Download the file to read the rest.</div>}
    </div>
  );
}

function Body({ file, kind }) {
  const [state, setState] = useState({ loading: kind === 'text' || kind === 'table', error: '', text: '', cut: false });
  const [zoom, setZoom] = useState(false);

  useEffect(() => {
    if (kind !== 'text' && kind !== 'table') return undefined;
    let gone = false;
    (async () => {
      try {
        const res = await fetch(file.url, { credentials: 'same-origin' });
        if (!res.ok) throw new Error(String(res.status));
        const blob = await res.blob();
        const text = await blob.slice(0, TEXT_LIMIT).text();
        if (!gone) setState({ loading: false, error: '', text, cut: blob.size > TEXT_LIMIT });
      } catch {
        if (!gone) setState(s => ({ ...s, loading: false, error: "This file can't be shown here. Download it to open it." }));
      }
    })();
    return () => { gone = true; };
  }, [file.url, kind]);

  if (kind === 'pdf') return <PdfView file={file} />;
  if (state.loading) return <Opening name={file.name} />;
  if (state.error) return <NoPreview file={file} text={state.error} />;

  if (kind === 'image') {
    return (
      <img src={file.url} alt={file.name} onClick={() => setZoom(z => !z)} data-viewer-image
        style={zoom ? { maxWidth: 'none', cursor: 'zoom-out' } : { maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', cursor: 'zoom-in', borderRadius: 6, boxShadow: '0 10px 40px rgba(0,0,0,0.45)' }} />
    );
  }
  if (kind === 'video') return <ClipPlayer src={file.url} label={file.name} style={{ maxWidth: '100%', maxHeight: '100%' }} />;
  if (kind === 'audio') return <div style={{ background: 'var(--bg2)', padding: 24, borderRadius: 14, width: 420, maxWidth: '100%' }}><ClipPlayer src={file.url} audio label={file.name} style={{ width: '100%' }} /></div>;
  if (kind === 'table') {
    const rows = parseTable(state.text, /\.tsv$/i.test(file.name || ''));
    const [head, ...rest] = rows;
    return (
      <div style={{ background: 'var(--bg2)', borderRadius: 10, overflow: 'auto', maxWidth: '100%', maxHeight: '100%' }} data-viewer-table>
        <table style={{ borderCollapse: 'collapse', fontSize: 13, color: 'var(--text)' }}>
          {head && <thead><tr>{head.map((c, i) => <th key={i} style={{ position: 'sticky', top: 0, background: 'var(--bg3)', padding: '8px 12px', textAlign: 'left', borderBottom: '1px solid var(--border)', whiteSpace: 'nowrap' }}>{c}</th>)}</tr></thead>}
          <tbody>{rest.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} style={{ padding: '6px 12px', borderBottom: '1px solid var(--border)', whiteSpace: 'nowrap', maxWidth: 360, overflow: 'hidden', textOverflow: 'ellipsis' }}>{c}</td>)}</tr>)}</tbody>
        </table>
        {(state.cut || rows.length >= 300) && <div style={{ padding: 10, fontSize: 12.5, color: 'var(--text3)' }}>Showing the first rows. Download the file to see all of it.</div>}
      </div>
    );
  }
  if (kind === 'text') {
    return (
      <div style={{ background: 'var(--bg2)', borderRadius: 10, maxWidth: 1000, width: '100%', maxHeight: '100%', overflow: 'auto' }} data-viewer-text>
        <pre style={{ margin: 0, padding: 18, fontSize: 13, lineHeight: 1.55, color: 'var(--text)', whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontFamily: 'ui-monospace, SFMono-Regular, Consolas, monospace' }}>{state.text}</pre>
        {state.cut && <div style={{ padding: '0 18px 14px', fontSize: 12.5, color: 'var(--text3)' }}>Showing the first 300 KB. Download the file to see all of it.</div>}
      </div>
    );
  }
  return <NoPreview file={file} text="There's no preview for this kind of file." />;
}

function NoPreview({ file, text }) {
  return (
    <div style={{ background: 'var(--bg2)', borderRadius: 16, padding: '28px 32px', textAlign: 'center', maxWidth: 420, color: 'var(--text)' }} data-viewer-none>
      <span style={{ width: 64, height: 64, borderRadius: 14, background: 'rgba(25,118,210,0.12)', color: '#0D47A1', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 2, marginBottom: 12 }}>
        <FileText size={24} /><span style={{ fontSize: 10, fontWeight: 800 }}>{fileExt(file.name)}</span>
      </span>
      <div style={{ fontWeight: 800, fontSize: 15, wordBreak: 'break-word' }}>{file.name}</div>
      <div style={{ fontSize: 13, color: 'var(--text3)', margin: '6px 0 16px' }}>{text}</div>
      <a href={downloadHref(file)} download={file.name} style={{ ...barBtn, background: '#1976D2', border: 'none', display: 'inline-flex' }}><Download size={15} /> Download{file.size ? ` (${bytesText(file.size)})` : ''}</a>
    </div>
  );
}

// Mounted once (in Chat); opens when viewFiles() is called.
export function FileViewerHost() {
  const [view, setView] = useState(null); // {files, index, meta}
  const closeRef = useRef(null);
  const back = useRef(null);

  useEffect(() => {
    const open = e => {
      const { files, index, meta } = e.detail || {};
      if (!files?.length) return;
      back.current = document.activeElement;
      setView({ files, index: Math.min(Math.max(0, index || 0), files.length - 1), meta });
    };
    window.addEventListener(EVENT, open);
    return () => window.removeEventListener(EVENT, open);
  }, []);

  const close = useCallback(() => {
    setView(null);
    setTimeout(() => back.current?.focus?.(), 0);
  }, []);
  const step = useCallback(d => setView(v => (v ? { ...v, index: (v.index + d + v.files.length) % v.files.length } : v)), []);

  useEffect(() => {
    if (!view) return undefined;
    closeRef.current?.focus();
    const onKey = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
      else if (e.key === 'ArrowRight' && view.files.length > 1) step(1);
      else if (e.key === 'ArrowLeft' && view.files.length > 1) step(-1);
    };
    document.addEventListener('keydown', onKey, true);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey, true); document.body.style.overflow = prev; };
  }, [view, close, step]);

  if (!view) return null;
  const file = view.files[view.index];
  const kind = viewKind(file);
  const many = view.files.length > 1;

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`Viewing ${file.name}`} data-file-viewer={kind} className="no-sheet"
      onMouseDown={e => { if (e.target === e.currentTarget) close(); }}
      style={{ position: 'fixed', inset: 0, zIndex: 10000, background: 'rgba(6,14,30,0.9)', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', color: '#fff', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 160 }}>
          <div style={{ fontWeight: 800, fontSize: 15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} data-viewer-name>{file.name}</div>
          <div style={{ fontSize: 12.5, opacity: 0.75 }}>
            {[file.size ? bytesText(file.size) : '', view.meta?.sender, view.meta?.when, many ? `${view.index + 1} of ${view.files.length}` : ''].filter(Boolean).join(' · ')}
          </div>
        </div>
        <a href={downloadHref(file)} download={file.name} style={barBtn} data-viewer-download><Download size={15} /> Download</a>
        <button ref={closeRef} type="button" onClick={close} style={{ ...barBtn, width: 36, padding: 0, justifyContent: 'center' }} aria-label="Close" data-viewer-close><X size={18} /></button>
      </div>
      <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, padding: '0 16px 20px', position: 'relative' }}
        onMouseDown={e => { if (e.target === e.currentTarget) close(); }}>
        {many && <button type="button" style={roundBtn} className="fv-arrow fv-prev" onClick={() => step(-1)} aria-label="Previous file" data-viewer-prev><ChevronLeft size={22} /></button>}
        <div style={{ flex: 1, height: '100%', minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: kind === 'image' ? 'auto' : 'hidden' }}
          onMouseDown={e => { if (e.target === e.currentTarget) close(); }}>
          <Body key={file.url} file={file} kind={kind} />
        </div>
        {many && <button type="button" style={roundBtn} className="fv-arrow fv-next" onClick={() => step(1)} aria-label="Next file" data-viewer-next><ChevronRight size={22} /></button>}
      </div>
      {kind === 'image' && <div style={{ textAlign: 'center', color: 'rgba(255,255,255,0.6)', fontSize: 12, paddingBottom: 10, display: 'flex', gap: 6, justifyContent: 'center', alignItems: 'center' }}><ZoomIn size={13} /> Click the picture to see it full size <ZoomOut size={13} /></div>}
    </div>,
    document.body,
  );
}
