// Records a short clip in the browser (from the camera, of the screen, or
// just the voice) and hands it back as a file, ready to attach to a message.
// Nothing leaves the computer until the person chooses "Attach clip".
import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, Circle, Mic, Monitor, RotateCcw, Square, Video } from 'lucide-react';
import { Modal } from '../common/Modal';
import { BLUE, DARK, RED, SOFT_2, bytesText } from './chatUtils';

// Uploads stop at 10 MB; the bit rates below keep a clip at its longest
// comfortably under that.
export const CLIP_MAX_BYTES = 10 * 1024 * 1024;
const MAX_SECONDS = { camera: 120, screen: 120, audio: 300 };
const VIDEO_BITS = 500_000;
const AUDIO_BITS = 48_000;

// VP8 first: its encoder starts at once, while VP9's can take seconds to warm
// up, long enough for a short clip to come out empty.
const VIDEO_TYPES = ['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus', 'video/webm', 'video/mp4;codecs=avc1,mp4a', 'video/mp4'];
const AUDIO_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];

export const canRecord = () => typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof window.MediaRecorder !== 'undefined';
export const canRecordScreen = () => canRecord() && !!navigator.mediaDevices?.getDisplayMedia;

const pickType = list => list.find(t => window.MediaRecorder.isTypeSupported?.(t)) || '';
const pad = n => String(n).padStart(2, '0');
const clock = s => `${Math.floor(s / 60)}:${pad(Math.floor(s % 60))}`;

function clipFile(blob, source) {
  const audio = source === 'audio';
  const type = (blob.type || (audio ? 'audio/webm' : 'video/webm')).split(';')[0];
  const ext = /mp4/.test(type) ? (audio ? 'm4a' : 'mp4') : /ogg/.test(type) ? 'ogg' : audio ? 'weba' : 'webm';
  const d = new Date();
  const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}.${pad(d.getMinutes())}`;
  const what = audio ? 'Voice clip' : source === 'screen' ? 'Screen clip' : 'Video clip';
  return new File([blob], `${what} ${stamp}.${ext}`, { type });
}

function explain(err, source) {
  const name = err?.name || '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return source === 'screen' ? 'Screen sharing was not allowed. Choose a screen, window or tab to record.'
      : `Your browser blocked the ${source === 'audio' ? 'microphone' : 'camera'}. Allow it in the address bar, then try again.`;
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return `No ${source === 'audio' ? 'microphone' : 'camera'} was found on this device.`;
  if (name === 'NotReadableError') return `Another app is using the ${source === 'audio' ? 'microphone' : 'camera'}. Close it and try again.`;
  return 'Recording could not start in this browser.';
}

// Plays a clip. Clips recorded in Chrome don't say how long they are, so the
// player would show no length and a jumpy bar; asking it to seek to the end
// once makes the browser work the length out.
export function ClipPlayer({ src, audio = false, style, label }) {
  const ref = useRef(null);
  const onMeta = () => {
    const el = ref.current;
    if (!el || el.duration !== Infinity) return;
    const back = () => { el.removeEventListener('timeupdate', back); el.currentTime = 0; };
    el.addEventListener('timeupdate', back);
    el.currentTime = 1e101;
  };
  if (audio) return <audio ref={ref} src={src} controls preload="metadata" onLoadedMetadata={onMeta} aria-label={label} style={{ display: 'block', width: 300, maxWidth: '100%', height: 40, ...style }} />;
  return (
    <video ref={ref} src={src} controls playsInline preload="metadata" onLoadedMetadata={onMeta} aria-label={label}
      style={{ display: 'block', maxWidth: '100%', borderRadius: 10, background: '#000', ...style }} />
  );
}

const pill = (on) => ({
  display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 12px', borderRadius: 8, border: 'none', fontSize: 13, fontWeight: 700,
  fontFamily: 'inherit', cursor: 'pointer', background: on ? 'var(--bg2)' : 'transparent', color: on ? DARK : 'var(--text2)',
  boxShadow: on ? '0 1px 3px rgba(13,71,161,0.14)' : 'none',
});
const primary = { display: 'inline-flex', alignItems: 'center', gap: 7, padding: '9px 16px', borderRadius: 9, border: 'none', background: BLUE, color: '#fff', fontSize: 13.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' };
const secondary = { ...primary, background: 'var(--bg2)', color: 'var(--text)', border: '1px solid var(--border)' };

export default function ClipRecorder({ mode = 'camera', onClose, onDone }) {
  const [source, setSource] = useState(mode); // camera | screen | audio
  const [phase, setPhase] = useState('idle'); // idle | starting | ready | arming | recording | review | error
  const [error, setError] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [clip, setClip] = useState(null); // {file, url}
  const streamRef = useRef(null);
  const recRef = useRef(null);
  const chunks = useRef([]);
  const keep = useRef(true);
  const liveRef = useRef(null);
  const timer = useRef(null);
  const armTimer = useRef(0); // gives up if recording never starts
  const meter = useRef({ ctx: null, raf: 0 });
  const barsRef = useRef(null);
  const asked = useRef(0); // the latest camera/microphone request; older ones are dropped
  const audioOnly = source === 'audio';
  const limit = MAX_SECONDS[source];

  const stopMeter = () => {
    cancelAnimationFrame(meter.current.raf);
    meter.current.ctx?.close().catch(() => {});
    meter.current = { ctx: null, raf: 0 };
  };

  const stopStream = useCallback(() => {
    clearInterval(timer.current);
    stopMeter();
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
  }, []);

  // A moving level meter, so people can see the microphone hears them.
  const startMeter = stream => {
    if (!stream.getAudioTracks().length) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const draw = () => {
        analyser.getByteFrequencyData(data);
        const bars = barsRef.current?.children || [];
        for (let i = 0; i < bars.length; i++) {
          const v = data[Math.min(data.length - 1, i + 1)] / 255;
          bars[i].style.transform = `scaleY(${Math.max(0.08, v)})`;
        }
        meter.current.raf = requestAnimationFrame(draw);
      };
      meter.current = { ctx, raf: requestAnimationFrame(draw) };
    } catch { /* the meter is a nicety; recording still works without it */ }
  };

  // The live picture is connected by the effect below once the phase changes.
  const attach = stream => {
    streamRef.current = stream;
    startMeter(stream);
    setPhase('ready');
  };

  const start = useCallback(async which => {
    stopStream();
    setError('');
    setPhase('starting');
    const ask = ++asked.current;
    // Switching tabs while the browser is still asking must not leave the
    // first camera or microphone running unseen.
    const stale = stream => {
      if (keep.current && ask === asked.current) return false;
      stream.getTracks().forEach(t => t.stop());
      return true;
    };
    try {
      let stream;
      if (which === 'screen') {
        const screen = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 15 }, audio: false });
        if (stale(screen)) return;
        let voice = null;
        try { voice = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { /* record without a voice-over */ }
        if (voice && stale(voice)) { screen.getTracks().forEach(t => t.stop()); return; }
        stream = new MediaStream([...screen.getVideoTracks(), ...(voice ? voice.getAudioTracks() : [])]);
        // "Stop sharing" in the browser's own bar ends the recording too.
        screen.getVideoTracks()[0]?.addEventListener('ended', () => {
          if (recRef.current?.state === 'recording') recRef.current.stop();
          else { stopStream(); setPhase('idle'); }
        });
      } else if (which === 'audio') {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      } else {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
          audio: { echoCancellation: true, noiseSuppression: true },
        });
      }
      if (stale(stream)) return;
      attach(stream);
    } catch (err) {
      if (!keep.current || ask !== asked.current) return;
      setError(explain(err, which));
      setPhase(which === 'screen' && err?.name === 'NotAllowedError' ? 'idle' : 'error');
    }
  }, [stopStream]); // eslint-disable-line react-hooks/exhaustive-deps

  // The camera and microphone start on their own; screen recording waits for
  // a click, because the browser asks which screen to share.
  useEffect(() => {
    keep.current = true;
    if (!canRecord()) { setError('This browser cannot record clips. Try a recent Chrome, Edge, Firefox or Safari.'); setPhase('error'); return undefined; }
    if (source !== 'screen') start(source);
    else { stopStream(); setPhase('idle'); }
    return undefined;
  }, [source]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => {
    keep.current = false;
    clearTimeout(armTimer.current);
    if (recRef.current?.state === 'recording') { recRef.current.onstop = null; recRef.current.stop(); }
    stopStream();
  }, [stopStream]);

  useEffect(() => () => { if (clip?.url) URL.revokeObjectURL(clip.url); }, [clip]);

  // The live picture needs re-attaching when the video element appears.
  useEffect(() => {
    if (phase === 'ready' || phase === 'recording') {
      const el = liveRef.current;
      if (el && streamRef.current && el.srcObject !== streamRef.current) { el.srcObject = streamRef.current; el.play?.().catch(() => {}); }
    }
  }, [phase]);

  const record = () => {
    const stream = streamRef.current;
    if (!stream) return;
    const type = pickType(audioOnly ? AUDIO_TYPES : VIDEO_TYPES);
    let rec;
    try {
      rec = new window.MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: AUDIO_BITS, ...(audioOnly ? {} : { videoBitsPerSecond: VIDEO_BITS }) });
    } catch {
      setError('Recording could not start in this browser.');
      setPhase('error');
      return;
    }
    chunks.current = [];
    rec.ondataavailable = e => { if (e.data?.size) chunks.current.push(e.data); };
    rec.onstop = () => {
      clearInterval(timer.current);
      const blob = new Blob(chunks.current, { type: rec.mimeType || type || (audioOnly ? 'audio/webm' : 'video/webm') });
      stopStream();
      if (!keep.current) return;
      if (!blob.size) { setError('Nothing was recorded. Try again.'); setPhase('error'); return; }
      const file = clipFile(blob, source);
      setClip({ file, url: URL.createObjectURL(blob) });
      setPhase('review');
    };
    rec.onerror = () => {
      clearInterval(timer.current);
      clearTimeout(armTimer.current);
      stopStream();
      if (!keep.current) return;
      setError('Recording stopped because of a problem in the browser. Try again.');
      setPhase('error');
    };
    // The browser can take a few seconds to get its encoder going. The clock
    // starts when recording really starts, so a short clip isn't lost.
    rec.onstart = () => {
      clearTimeout(armTimer.current);
      if (!keep.current) return;
      const began = Date.now();
      setPhase('recording');
      timer.current = setInterval(() => {
        const secs = (Date.now() - began) / 1000;
        setElapsed(secs);
        if (secs >= limit && rec.state === 'recording') rec.stop();
      }, 250);
    };
    recRef.current = rec;
    setElapsed(0);
    setPhase('arming');
    rec.start(1000);
    armTimer.current = setTimeout(() => {
      if (!keep.current || recRef.current !== rec || rec.state === 'inactive') return;
      rec.onstop = null;
      try { rec.stop(); } catch { /* already stopped */ }
      stopStream();
      setError('Recording could not start in this browser. Try again.');
      setPhase('error');
    }, 10000);
  };

  const stop = () => { if (recRef.current?.state === 'recording') recRef.current.stop(); };

  const again = () => {
    setClip(null);
    setElapsed(0);
    if (source === 'screen') { setPhase('idle'); start('screen'); } else start(source);
  };

  const tooBig = clip && clip.file.size > CLIP_MAX_BYTES;
  const switchTo = next => { if (phase === 'recording' || phase === 'arming' || next === source) return; setClip(null); setSource(next); };
  const title = audioOnly ? 'Record a voice clip' : source === 'screen' ? 'Record your screen' : 'Record a video clip';

  return (
    <Modal isOpen onClose={onClose} title={title} size="md">
      <div data-clip-recorder={source}>
        {phase !== 'recording' && phase !== 'arming' && phase !== 'review' && (
          <div role="tablist" aria-label="What to record" style={{ display: 'inline-flex', gap: 2, padding: 3, borderRadius: 10, background: 'var(--bg3)', marginBottom: 14 }}>
            <button type="button" role="tab" aria-selected={source === 'camera'} style={pill(source === 'camera')} onClick={() => switchTo('camera')}><Video size={14} /> Camera</button>
            {canRecordScreen() && <button type="button" role="tab" aria-selected={source === 'screen'} style={pill(source === 'screen')} onClick={() => switchTo('screen')}><Monitor size={14} /> Screen</button>}
            <button type="button" role="tab" aria-selected={source === 'audio'} style={pill(source === 'audio')} onClick={() => switchTo('audio')}><Mic size={14} /> Voice</button>
          </div>
        )}

        {/* The stage: live picture, level meter or the finished clip. */}
        <div style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', background: audioOnly || phase === 'error' || phase === 'idle' ? 'var(--bg3)' : '#000', aspectRatio: audioOnly ? 'auto' : '16 / 9', minHeight: audioOnly ? 150 : 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {phase === 'review' && clip ? (
            audioOnly ? (
              <div style={{ padding: 24, width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                <span style={{ width: 46, height: 46, borderRadius: '50%', background: SOFT_2, color: DARK, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Mic size={22} /></span>
                <ClipPlayer src={clip.url} audio label="Your voice clip" />
              </div>
            ) : (
              <ClipPlayer src={clip.url} label="Your clip" style={{ width: '100%', height: '100%', borderRadius: 0 }} />
            )
          ) : phase === 'error' ? (
            <div style={{ padding: 24, textAlign: 'center', color: 'var(--text2)', fontSize: 14, lineHeight: 1.5 }} role="alert">
              <AlertCircle size={26} style={{ color: RED, marginBottom: 8 }} />
              <div>{error}</div>
            </div>
          ) : phase === 'idle' && source === 'screen' ? (
            <div style={{ padding: 24, textAlign: 'center', color: 'var(--text2)', fontSize: 14, lineHeight: 1.5 }}>
              <Monitor size={28} style={{ color: DARK, marginBottom: 8 }} />
              <div style={{ marginBottom: 12 }}>Show your team a screen, a window or a browser tab. Your microphone records a voice-over if you allow it.</div>
              {error && <div style={{ color: RED, fontSize: 13, marginBottom: 12 }} role="alert">{error}</div>}
              <button type="button" style={primary} onClick={() => start('screen')} data-clip-choose-screen><Monitor size={15} /> Choose what to share</button>
            </div>
          ) : audioOnly ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, padding: 24 }}>
              <div ref={barsRef} aria-hidden="true" style={{ display: 'flex', alignItems: 'center', gap: 4, height: 56 }}>
                {Array.from({ length: 18 }).map((_, i) => (
                  <span key={i} style={{ width: 5, height: 56, borderRadius: 3, background: phase === 'recording' ? BLUE : '#90CAF9', transform: 'scaleY(0.08)', transition: 'transform 60ms linear' }} />
                ))}
              </div>
              <div style={{ fontSize: 13, color: 'var(--text3)' }}>{phase === 'starting' ? 'Waiting for the microphone…' : phase === 'recording' ? 'Recording your voice' : 'Speak to check your microphone'}</div>
            </div>
          ) : (
            <>
              <video ref={liveRef} muted playsInline autoPlay aria-label="Live picture"
                style={{ width: '100%', height: '100%', objectFit: 'contain', transform: source === 'camera' ? 'scaleX(-1)' : 'none', display: phase === 'starting' ? 'none' : 'block' }} />
              {phase === 'starting' && <div style={{ color: '#fff', fontSize: 13.5, opacity: 0.85 }}>Waiting for the camera…</div>}
            </>
          )}

          {phase === 'recording' && (
            <div style={{ position: 'absolute', top: 10, left: 10, display: 'inline-flex', alignItems: 'center', gap: 7, padding: '5px 10px', borderRadius: 20, background: 'rgba(0,0,0,0.62)', color: '#fff', fontSize: 12.5, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }} data-clip-timer>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: RED }} className="rtm-rec-dot" />
              {clock(elapsed)} / {clock(limit)}
            </div>
          )}
        </div>

        {phase === 'recording' && (
          <div style={{ height: 4, borderRadius: 2, background: 'var(--bg3)', marginTop: 10, overflow: 'hidden' }} aria-hidden="true">
            <div style={{ height: '100%', width: `${Math.min(100, (elapsed / limit) * 100)}%`, background: BLUE, transition: 'width 0.25s linear' }} />
          </div>
        )}

        {phase === 'review' && clip && (
          <div style={{ marginTop: 10, fontSize: 12.5, color: tooBig ? RED : 'var(--text3)' }} role={tooBig ? 'alert' : undefined}>
            {tooBig ? `This clip is ${bytesText(clip.file.size)}, over the 10 MB limit. Record a shorter one.` : `${clip.file.name} · ${bytesText(clip.file.size)}`}
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12.5, color: 'var(--text3)' }}>
            {phase === 'review' ? 'Check it, then attach it to your message.' : `Up to ${limit / 60} minutes.`}
          </span>
          <div style={{ display: 'flex', gap: 8, marginLeft: 'auto' }}>
            {phase === 'ready' && (
              <button type="button" style={primary} onClick={record} data-clip-record><Circle size={14} fill="#fff" /> Start recording</button>
            )}
            {phase === 'arming' && (
              <button type="button" style={{ ...primary, opacity: 0.75, cursor: 'wait' }} disabled aria-live="polite" data-clip-arming><Circle size={14} /> Starting…</button>
            )}
            {phase === 'recording' && (
              <button type="button" style={{ ...primary, background: RED }} onClick={stop} data-clip-stop><Square size={13} fill="#fff" /> Stop</button>
            )}
            {phase === 'review' && (
              <>
                <button type="button" style={secondary} onClick={again} data-clip-again><RotateCcw size={14} /> Record again</button>
                {!tooBig && <button type="button" style={primary} onClick={() => onDone(clip.file)} data-clip-attach><Check size={15} /> Attach clip</button>}
              </>
            )}
            {phase === 'error' && (
              <button type="button" style={primary} onClick={() => start(source)}><RotateCcw size={14} /> Try again</button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
