// Who is talking right now, from the loudness of each person's microphone.
// streams: { [personId]: MediaStream | null }. Gives the set of people
// talking now and the last person who talked (for speaker view).
import { useEffect, useRef, useState } from 'react';

const THRESHOLD = 0.035; // loudness (0 to 1) that counts as talking
const HOLD_MS = 700; // keep the highlight briefly between words

function sameSet(a, b) {
  if (a.size !== b.size) return false;
  for (const x of a) if (!b.has(x)) return false;
  return true;
}

export default function useSpeaking(streams) {
  const [speaking, setSpeaking] = useState(() => new Set());
  const [lastSpeaker, setLastSpeaker] = useState(null);
  const ctxRef = useRef(null);
  const nodesRef = useRef(new Map()); // id -> { trackId, track, src, analyser, data, heardAt }

  // Listen to each person's current microphone track.
  useEffect(() => {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ctxRef.current) {
      try { ctxRef.current = new AC(); } catch { return; }
    }
    const ctx = ctxRef.current;
    const nodes = nodesRef.current;
    const seen = new Set();
    for (const [id, stream] of Object.entries(streams || {})) {
      const track = stream?.getAudioTracks?.().find(t => t.readyState === 'live');
      if (!track) continue;
      seen.add(id);
      const cur = nodes.get(id);
      if (cur && cur.trackId === track.id) continue;
      if (cur) cur.src.disconnect();
      try {
        const src = ctx.createMediaStreamSource(new MediaStream([track]));
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        src.connect(analyser);
        nodes.set(id, { trackId: track.id, track, src, analyser, data: new Uint8Array(analyser.fftSize), heardAt: 0 });
      } catch { /* this track can't be measured */ }
    }
    for (const [id, n] of nodes) {
      if (!seen.has(id)) { n.src.disconnect(); nodes.delete(id); }
    }
  }, [streams]);

  useEffect(() => {
    const timer = setInterval(() => {
      const ctx = ctxRef.current;
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const now = Date.now();
      const talking = new Set();
      let loudest = null;
      let max = 0;
      for (const [id, n] of nodesRef.current) {
        if (!n.track.enabled || n.track.readyState !== 'live') continue;
        n.analyser.getByteTimeDomainData(n.data);
        let sum = 0;
        for (let i = 0; i < n.data.length; i += 1) { const d = (n.data[i] - 128) / 128; sum += d * d; }
        const level = Math.sqrt(sum / n.data.length);
        if (level > THRESHOLD) {
          n.heardAt = now;
          if (level > max) { max = level; loudest = id; }
        }
        if (now - n.heardAt < HOLD_MS) talking.add(id);
      }
      setSpeaking(prev => (sameSet(prev, talking) ? prev : talking));
      if (loudest) setLastSpeaker(loudest);
    }, 200);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => () => {
    nodesRef.current.forEach(n => n.src.disconnect());
    nodesRef.current.clear();
    ctxRef.current?.close().catch(() => {});
    ctxRef.current = null;
  }, []);

  return { speaking, lastSpeaker };
}
