// Live captions of your own voice, using the browser's speech recognition
// (Chrome and Edge; Safari partly). Each finished phrase goes to onFinal,
// the words so far to onInterim. It keeps listening until turned off.
import { useEffect, useRef } from 'react';

export function speechCaptionsSupported() {
  return typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export default function useSpeechCaptions({ enabled, muted, lang, onFinal, onInterim, onError }) {
  const handlers = useRef({ onFinal, onInterim, onError });
  handlers.current = { onFinal, onInterim, onError };

  useEffect(() => {
    if (!enabled || muted || !speechCaptionsSupported()) return undefined;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = lang || navigator.language || 'en-US';
    let stopped = false;
    let restarts = 0;

    rec.onresult = (e) => {
      restarts = 0;
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i += 1) {
        const r = e.results[i];
        const text = r[0]?.transcript?.trim();
        if (!text) continue;
        if (r.isFinal) handlers.current.onFinal?.(text);
        else interim += `${text} `;
      }
      handlers.current.onInterim?.(interim.trim());
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        stopped = true;
        handlers.current.onError?.('Captions need permission to use your microphone for speech recognition.');
      } else if (e.error === 'network') {
        handlers.current.onError?.('Captions lost their connection. They will try again.');
      }
    };
    // Recognition stops by itself after silence: start it again while on.
    rec.onend = () => {
      if (stopped) return;
      restarts += 1;
      if (restarts > 20) { handlers.current.onError?.('Captions stopped. Turn them off and on to try again.'); return; }
      setTimeout(() => { if (!stopped) { try { rec.start(); } catch { /* already running */ } } }, 300);
    };
    try { rec.start(); } catch { /* already running */ }
    return () => {
      stopped = true;
      handlers.current.onInterim?.('');
      try { rec.abort(); } catch { /* not running */ }
    };
  }, [enabled, muted, lang]);
}
