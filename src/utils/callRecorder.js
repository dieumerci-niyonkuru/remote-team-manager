// Records a call on this computer: everyone's video drawn side by side into
// one picture, and everyone's voice mixed together, saved as a .webm file.
// Nothing is uploaded. The call page tells everyone in the call while it runs.

const W = 1280;
const H = 720;
const FPS = 24;

export function canRecordCalls() {
  return typeof window !== 'undefined' && typeof window.MediaRecorder !== 'undefined'
    && typeof HTMLCanvasElement !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream
    && !!(window.AudioContext || window.webkitAudioContext);
}

function pickMime() {
  const options = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  return options.find(t => window.MediaRecorder.isTypeSupported?.(t)) || '';
}

// Rows and columns that fit n tiles in a 16:9 frame.
function gridFor(n) {
  const cols = Math.ceil(Math.sqrt(n));
  return { cols, rows: Math.ceil(n / cols) };
}

function drawCover(ctx, video, x, y, w, h) {
  const vw = video.videoWidth || 16;
  const vh = video.videoHeight || 9;
  const scale = Math.max(w / vw, h / vh);
  const sw = w / scale;
  const sh = h / scale;
  ctx.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, x, y, w, h);
}

/**
 * startCallRecording({ tiles, streams })
 *   tiles():   [{ video: HTMLVideoElement | null, name: string }] to draw, in order
 *   streams(): MediaStream[] whose audio should be in the recording
 * Returns { stop(): Promise<Blob>, startedAt }.
 */
export function startCallRecording({ tiles, streams }) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const AC = window.AudioContext || window.webkitAudioContext;
  const audio = new AC();
  const mixed = audio.createMediaStreamDestination();
  const connected = new Map(); // track id -> source node

  // People join and leave during a call: connect new voices as they appear.
  const syncAudio = () => {
    const live = new Set();
    for (const s of streams()) {
      for (const track of s?.getAudioTracks?.() || []) {
        if (track.readyState !== 'live') continue;
        live.add(track.id);
        if (!connected.has(track.id)) {
          const src = audio.createMediaStreamSource(new MediaStream([track]));
          src.connect(mixed);
          connected.set(track.id, src);
        }
      }
    }
    for (const [id, src] of connected) {
      if (!live.has(id)) { src.disconnect(); connected.delete(id); }
    }
  };

  const draw = () => {
    const list = tiles().filter(Boolean);
    ctx.fillStyle = '#0B1B33';
    ctx.fillRect(0, 0, W, H);
    const { cols, rows } = gridFor(Math.max(list.length, 1));
    const gap = 6;
    const tw = (W - gap * (cols + 1)) / cols;
    const th = (H - gap * (rows + 1)) / rows;
    list.forEach((t, i) => {
      const x = gap + (i % cols) * (tw + gap);
      const y = gap + Math.floor(i / cols) * (th + gap);
      ctx.fillStyle = '#12284A';
      ctx.fillRect(x, y, tw, th);
      const v = t.video;
      if (v && v.readyState >= 2 && !t.videoOff) {
        try { drawCover(ctx, v, x, y, tw, th); } catch { /* frame not ready */ }
      } else {
        ctx.fillStyle = '#1565C0';
        const r = Math.min(tw, th) * 0.16;
        ctx.beginPath(); ctx.arc(x + tw / 2, y + th / 2, r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = `700 ${Math.round(r)}px system-ui, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText((t.name || '?').charAt(0).toUpperCase(), x + tw / 2, y + th / 2 + 1);
      }
      if (t.name) {
        ctx.font = '600 18px system-ui, sans-serif';
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        const label = t.name.length > 40 ? `${t.name.slice(0, 39)}…` : t.name;
        const lw = ctx.measureText(label).width + 16;
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(x + 10, y + th - 38, lw, 28);
        ctx.fillStyle = '#fff';
        ctx.fillText(label, x + 18, y + th - 18);
      }
    });
  };

  syncAudio();
  draw();
  const frame = setInterval(() => { draw(); }, 1000 / FPS);
  const audioSync = setInterval(syncAudio, 1000);

  const out = new MediaStream([...canvas.captureStream(FPS).getVideoTracks(), ...mixed.stream.getAudioTracks()]);
  const mimeType = pickMime();
  const recorder = new window.MediaRecorder(out, mimeType ? { mimeType, videoBitsPerSecond: 2_500_000 } : undefined);
  const chunks = [];
  recorder.ondataavailable = e => { if (e.data?.size) chunks.push(e.data); };
  recorder.start(1000);

  const cleanup = () => {
    clearInterval(frame);
    clearInterval(audioSync);
    out.getTracks().forEach(t => t.stop());
    connected.forEach(src => src.disconnect());
    audio.close().catch(() => {});
  };

  return {
    startedAt: Date.now(),
    stop: () => new Promise(resolve => {
      if (recorder.state === 'inactive') { cleanup(); resolve(new Blob(chunks, { type: mimeType || 'video/webm' })); return; }
      recorder.onstop = () => { cleanup(); resolve(new Blob(chunks, { type: mimeType || 'video/webm' })); };
      recorder.stop();
    }),
  };
}

export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
