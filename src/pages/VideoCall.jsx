import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useStore } from '../store';
import { calls, presence } from '../services/api';
import toast from 'react-hot-toast';
import {
  Video, VideoOff, Mic, MicOff, PhoneOff, Hand, MessageSquare, Users, X, ScreenShare, ScreenShareOff,
  LayoutGrid, UserRound, Copy, CheckCheck, Captions, CircleDot, Download, Headphones, PhoneCall, ShieldAlert,
} from 'lucide-react';
import LoadingSpinner from '../components/common/LoadingSpinner';
import AnnotationLayer, { AnnotationToolbar, PENS, MAX_POINTS } from '../components/call/AnnotationLayer';
import useSpeechCaptions, { speechCaptionsSupported } from '../hooks/useSpeechCaptions';
import useSpeaking from '../hooks/useSpeaking';
import { canRecordCalls, startCallRecording, saveBlob } from '../utils/callRecorder';
import { pageBeforeCall } from '../utils/callReturn';

const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }];

// Notes in a call show at the top middle, clear of the side panel.
const AT = { position: 'top-center' };
const note = (m, o) => toast(m, { ...AT, ...o });
note.error = (m, o) => toast.error(m, { ...AT, ...o });
note.success = (m, o) => toast.success(m, { ...AT, ...o });

// The call screen is dark in both themes, in the brand's blues.
const UI = {
  page: '#07111F', tile: '#0E1C33', panel: '#0B1628', raised: 'rgba(255,255,255,0.08)', line: 'rgba(255,255,255,0.08)',
  text: '#FFFFFF', muted: 'rgba(255,255,255,0.66)', faint: 'rgba(255,255,255,0.42)',
  brand: '#1976D2', brandDark: '#1565C0', brandLight: '#42A5F5', soft: '#90CAF9', danger: '#C62828',
};

// "Brian", "Brian and Chloe", "Brian, Chloe and 2 others"
function namesText(names) {
  const list = names.filter(Boolean);
  if (list.length <= 1) return list[0] || 'They';
  if (list.length === 2) return `${list[0]} and ${list[1]}`;
  if (list.length === 3) return `${list[0]}, ${list[1]} and ${list[2]}`;
  return `${list[0]}, ${list[1]} and ${list.length - 2} others`;
}

const NO_RING = {
  not_taking_calls: who => `${who} isn't taking calls right now, so it didn't ring.`,
  outside_hours: who => `It's outside ${who}'s working hours, so it didn't ring.`,
  paused: who => `${who} has paused notifications, so it didn't ring.`,
};

// The server says, for each person the call invited, whether it rang them
// or their call settings kept it quiet (call_invite_result). They're
// gathered for a moment so a call to a whole channel shows one note.
function collectRingResult(store, msg) {
  if (msg.reason === 'unavailable') return; // not someone you work with
  (msg.rang ? store.rang : store.quiet).push(msg);
  clearTimeout(store.timer);
  store.timer = setTimeout(() => {
    if (store.rang.length) note(`Ringing ${namesText(store.rang.map(m => m.name))}\u2026`, { id: 'call-ringing' });
    if (store.quiet.length) {
      const [first] = store.quiet;
      const why = store.quiet.length === 1
        ? (NO_RING[first.reason] || (who => `${who} can't be rung right now.`))(first.name || 'They')
        : `${namesText(store.quiet.map(m => m.name))} didn't get a ring because of their call settings.`;
      note(`${why} The link is waiting in their notifications.`, { id: 'call-quiet', duration: 8000 });
    }
    store.rang = [];
    store.quiet = [];
  }, 600);
}

const DEVICE_NOTES = {
  blocked: 'Your browser is blocking the camera and microphone for this site. Allow them from the address bar and reload, or join to listen and chat.',
  missing: "We couldn't find a camera or microphone. You can still join to listen and chat.",
  unsupported: "This browser can't use a camera or microphone here. You can still join to listen and chat.",
  noCamera: "No camera is available, so you'll join with your microphone.",
  noMic: "No microphone is available, so others won't hear you. You can still use the chat.",
  camStopped: 'Your camera stopped. You can join with your microphone and turn the camera on in the call, or reload to try again.',
  micStopped: 'Your microphone stopped. You can join and turn it back on in the call, or reload to try again.',
};

// Opens what it can for the call: camera and microphone, the microphone
// alone, the camera alone, or nothing (you can still listen and chat).
async function openMedia() {
  const md = navigator.mediaDevices;
  if (!md?.getUserMedia) return { stream: new MediaStream(), problem: 'unsupported' };
  let blocked = false;
  for (const ask of [{ video: true, audio: true }, { audio: true }, { video: true }]) {
    try {
      return { stream: await md.getUserMedia(ask), problem: null };
    } catch (e) {
      if (e?.name === 'NotAllowedError' || e?.name === 'SecurityError') blocked = true;
    }
  }
  return { stream: new MediaStream(), problem: blocked ? 'blocked' : 'missing' };
}

async function openTrack(kind) {
  const what = kind === 'video' ? 'camera' : 'microphone';
  try {
    const s = await navigator.mediaDevices.getUserMedia({ [kind]: true });
    return s.getTracks()[0] || null;
  } catch (e) {
    note.error(e?.name === 'NotAllowedError'
      ? `Your browser is blocking the ${what}. Allow it from the address bar, then try again.`
      : `Couldn't find a ${what}.`, { id: `open-${kind}` });
    return null;
  }
}

// Each connection has one audio and one video slot from the start, so a
// camera, a microphone or a shared screen can be put in later without
// starting the connection again.
const senderFor = (pc, kind) => pc.getTransceivers().find(t => t.receiver?.track?.kind === kind)?.sender || null;

function mergeStroke(list, key, color, pts) {
  const i = list.findIndex(s => s.key === key);
  if (i === -1) return [...list, { key, color, points: pts.slice(0, MAX_POINTS) }].slice(-300);
  const next = list.slice();
  next[i] = { ...next[i], points: [...next[i].points, ...pts].slice(0, MAX_POINTS) };
  return next;
}

function stamp(ms) {
  const d = new Date(ms);
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}-${p(d.getMinutes())}`;
}

const clock = ms => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

function formatDuration(secs) {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const CSS = `
.vc-top{display:flex;align-items:center;gap:10px;padding:10px 14px;min-height:52px;flex-wrap:wrap}
.vc-title{font-size:14px;font-weight:700;color:#fff;margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:40vw}
.vc-pill{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;padding:4px 10px;border-radius:999px;background:rgba(255,255,255,0.08);color:#fff;white-space:nowrap}
.vc-pill button{background:none;border:none;color:inherit;cursor:pointer;display:flex;padding:0;font:inherit}
.vc-bar{display:flex;align-items:flex-start;justify-content:center;gap:4px;padding:8px 12px 12px;overflow-x:auto}
.vc-ctrl{display:flex;flex-direction:column;align-items:center;gap:4px;background:none;border:none;color:#fff;cursor:pointer;font-family:inherit;padding:0 2px;min-width:58px;flex:none}
.vc-ctrl:disabled{cursor:default;opacity:.45}
.vc-ctrl-btn{width:44px;height:44px;border-radius:12px;display:flex;align-items:center;justify-content:center;position:relative;transition:filter .15s,background .15s}
.vc-ctrl:not(:disabled):hover .vc-ctrl-btn{filter:brightness(1.2)}
.vc-ctrl:focus-visible{outline:none}
.vc-ctrl:focus-visible .vc-ctrl-btn{outline:2px solid #90CAF9;outline-offset:2px}
.vc-ctrl-label{font-size:11px;color:rgba(255,255,255,0.75);white-space:nowrap}
.vc-badge{position:absolute;top:-4px;right:-4px;min-width:16px;height:16px;padding:0 4px;border-radius:8px;background:#1976D2;border:2px solid #07111F;color:#fff;font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center;box-sizing:content-box}
.vc-sep{width:1px;height:32px;background:rgba(255,255,255,0.12);margin:6px 6px 0;flex:none}
.vc-stagewrap{flex:1;min-width:0;display:flex;gap:8px;padding:0 8px 8px;min-height:0}
.vc-stage{flex:1;min-width:0;min-height:0}
.vc-strip{width:220px;flex:none;display:flex;flex-direction:column;gap:8px;overflow-y:auto}
.vc-strip>div{height:132px !important;flex:none}
.vc-grid{flex:1;min-width:0;display:grid;gap:8px;padding:0 8px 8px;min-height:0}
.vc-panel{width:340px;flex:none;background:#0B1628;border-left:1px solid rgba(255,255,255,0.08);display:flex;flex-direction:column;height:100vh;color:#fff}
.vc-tabs{display:flex;gap:4px;padding:10px 10px 0;border-bottom:1px solid rgba(255,255,255,0.08)}
.vc-tab{background:none;border:none;color:rgba(255,255,255,0.66);font:600 13px inherit;font-family:inherit;padding:8px 10px;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px}
.vc-tab[aria-selected="true"]{color:#fff;border-bottom-color:#42A5F5}
.vc-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;border-radius:10px;border:none;font:600 13px inherit;font-family:inherit;cursor:pointer;padding:9px 14px}
.vc-btn-primary{background:#1976D2;color:#fff}
.vc-btn-primary:hover{background:#1565C0}
.vc-btn-ghost{background:rgba(255,255,255,0.08);color:#fff;border:1px solid rgba(255,255,255,0.12)}
.vc-btn-ghost:hover{background:rgba(255,255,255,0.14)}
.vc-btn:disabled{opacity:.5;cursor:default}
.vc-btn:focus-visible{outline:2px solid #90CAF9;outline-offset:2px}
.vc-panel input[type="text"]{background:rgba(255,255,255,0.06) !important;color:#fff !important}
.vc-panel input[type="text"]::placeholder{color:rgba(255,255,255,0.42)}
@media (max-width:860px){.vc-ctrl-label{display:none}.vc-ctrl{min-width:46px}.vc-title{max-width:55vw}}
@media (max-width:760px){.vc-stagewrap{flex-direction:column}.vc-strip{width:auto;height:112px;flex-direction:row;overflow-x:auto;overflow-y:hidden}.vc-strip>div{width:150px !important;height:100% !important}.vc-panel{position:fixed;inset:0;width:auto;z-index:80}}
`;

function VideoTile({ id, stream, name, isLocal, mirror, audioOff, videoOff, handRaised, speaking, note, register, label }) {
  const videoRef = useRef(null);
  useEffect(() => {
    const v = videoRef.current;
    if (v && v.srcObject !== (stream || null)) v.srcObject = stream || null;
  }, [stream]);
  useEffect(() => {
    if (!register) return undefined;
    register(id, videoRef.current);
    return () => register(id, null);
  }, [id, register]);
  const showVideo = !!stream && !videoOff;
  const initial = (name || '?').trim().charAt(0).toUpperCase() || '?';

  return (
    <div data-call-tile={id} style={{ background: UI.tile, borderRadius: 12, position: 'relative', overflow: 'hidden', width: '100%', height: '100%', minHeight: 0 }}>
      {/* Always there, so a person's voice plays even with their camera off. */}
      <video ref={videoRef} autoPlay muted={isLocal} playsInline
        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', visibility: showVideo ? 'visible' : 'hidden', transform: mirror ? 'scaleX(-1)' : 'none' }} />
      {!showVideo && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 8 }}>
          <div style={{ width: 'clamp(44px, 22%, 72px)', aspectRatio: '1', borderRadius: '50%', background: UI.brandDark, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: speaking ? '0 0 0 6px rgba(66,165,245,0.35)' : 'none', transition: 'box-shadow .15s' }}>
            <span style={{ fontSize: 22, fontWeight: 700, color: '#fff' }}>{initial}</span>
          </div>
          {note && <span style={{ fontSize: 12, color: UI.muted, textAlign: 'center' }}>{note}</span>}
        </div>
      )}
      <div aria-hidden style={{ position: 'absolute', inset: 0, borderRadius: 12, pointerEvents: 'none', boxShadow: speaking ? `inset 0 0 0 3px ${UI.brandLight}` : `inset 0 0 0 1px ${UI.line}`, transition: 'box-shadow .15s' }} />
      <div style={{ position: 'absolute', bottom: 8, left: 8, right: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, maxWidth: '100%', fontSize: 12, fontWeight: 600, color: '#fff', background: 'rgba(0,0,0,0.55)', borderRadius: 6, padding: '3px 8px' }}>
          {audioOff && <MicOff size={12} aria-label="Microphone off" style={{ flex: 'none', color: '#EF9A9A' }} />}
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name || 'Guest'}</span>
          {label && <span style={{ color: UI.soft, flex: 'none' }}>{label}</span>}
        </span>
      </div>
      {handRaised && (
        <div title="Hand raised" style={{ position: 'absolute', top: 8, right: 8, background: UI.brand, borderRadius: 8, padding: '4px 7px', display: 'flex', alignItems: 'center', gap: 4, color: '#fff', fontSize: 11, fontWeight: 700 }}>
          <Hand size={13} /> Hand
        </div>
      )}
    </div>
  );
}

// The shared screen, large, with drawings on top.
function StageTile({ stream, label, register, strokes, drawing, pen, onDraw, toolbar }) {
  const videoRef = useRef(null);
  useEffect(() => {
    const v = videoRef.current;
    if (v && v.srcObject !== (stream || null)) v.srcObject = stream || null;
  }, [stream]);
  useEffect(() => {
    register('stage', videoRef.current);
    return () => register('stage', null);
  }, [register]);
  return (
    <div data-call-stage style={{ position: 'relative', width: '100%', height: '100%', background: '#000', borderRadius: 12, overflow: 'hidden' }}>
      {/* Muted: the presenter's voice plays from their own tile. */}
      <video ref={videoRef} autoPlay muted playsInline style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />
      <AnnotationLayer videoRef={videoRef} strokes={strokes} drawing={drawing} pen={pen} onDraw={onDraw} />
      <div style={{ position: 'absolute', top: 10, left: 10, zIndex: 4, maxWidth: 'calc(100% - 20px)' }}>{toolbar}</div>
      <div style={{ position: 'absolute', bottom: 10, left: 10, zIndex: 4, fontSize: 12, fontWeight: 600, color: '#fff', background: 'rgba(0,0,0,0.6)', borderRadius: 6, padding: '4px 10px' }}>{label}</div>
    </div>
  );
}

function Control({ label, onClick, tone = 'plain', badge, disabled, children, ...rest }) {
  const bg = tone === 'danger' ? UI.danger : tone === 'active' ? UI.brand : UI.raised;
  return (
    <button type="button" className="vc-ctrl" onClick={onClick} aria-label={label} title={label} disabled={disabled} {...rest}>
      <span className="vc-ctrl-btn" style={{ background: bg }}>
        {children}
        {badge ? <span className="vc-badge">{badge > 9 ? '9+' : badge}</span> : null}
      </span>
      <span className="vc-ctrl-label">{label}</span>
    </button>
  );
}

export default function VideoCall() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const invitedUserIds = location.state?.invite || [];
  const ringNotesRef = useRef({ rang: [], quiet: [], timer: null });
  const invitesSentRef = useRef(false);
  const { user } = useStore();
  const myId = user?.id;
  const firstName = user?.first_name || 'You';
  const myName = [user?.first_name, user?.last_name].filter(Boolean).join(' ') || 'You';

  // Before joining
  const [access, setAccess] = useState({ checked: false, allowed: true, title: '' });
  const [joined, setJoined] = useState(false);
  const [starting, setStarting] = useState(false);
  const [previewStream, setPreviewStream] = useState(null);
  const [deviceNote, setDeviceNote] = useState('');
  const [deviceReady, setDeviceReady] = useState(false);
  const previewStreamRef = useRef(null);
  const handOverRef = useRef(null);

  // In the call
  const [videoOn, setVideoOn] = useState(true);
  const [audioOn, setAudioOn] = useState(true);
  const [localStream, setLocalStream] = useState(null);
  const [handRaised, setHandRaised] = useState(false);
  const [panel, setPanel] = useState(null); // 'chat' | 'people' | 'transcript'
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState([]);
  const [unread, setUnread] = useState(0);
  const [participants, setParticipants] = useState([]);
  const [names, setNames] = useState({});
  const [peers, setPeers] = useState({}); // id -> { stream, audio, video, handRaised, failed }
  const [reconnecting, setReconnecting] = useState(false);
  const [denied, setDenied] = useState(false);
  const [screenStream, setScreenStream] = useState(null);
  const [presenterId, setPresenterId] = useState(null);
  const [layout, setLayout] = useState('grid');
  const [callDuration, setCallDuration] = useState(0);
  const [copied, setCopied] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordingBy, setRecordingBy] = useState({});
  const [captionsOn, setCaptionsOn] = useState(false);
  const [captionLines, setCaptionLines] = useState({});
  const [transcript, setTranscript] = useState([]);
  const [strokes, setStrokes] = useState([]);
  const [drawing, setDrawing] = useState(false);
  const [pen, setPen] = useState(PENS[0].color);
  const [colleagues, setColleagues] = useState(null);
  const [rung, setRung] = useState(() => new Set());
  const [focusId, setFocusId] = useState(null);
  const [narrow, setNarrow] = useState(() => !!window.matchMedia?.('(max-width: 760px)').matches);
  const [, setTick] = useState(0);

  const screenStreamRef = useRef(null);
  const callTimerRef = useRef(null);
  const localStreamRef = useRef(null);
  const peersRef = useRef({});
  const namesRef = useRef({});
  const pcRef = useRef({});
  const pendingIceRef = useRef({});
  const wsRef = useRef(null);
  const chatEndRef = useRef(null);
  const intentionalLeaveRef = useRef(false);
  const reconnectAttemptRef = useRef(0);
  const reconnectTimerRef = useRef(null);
  const heartbeatRef = useRef(null);
  const recRef = useRef(null);
  const videoElsRef = useRef({});
  const myStrokesRef = useRef([]);
  const stopShareRef = useRef(null);
  const interimSentRef = useRef(0);

  const hasMic = !!localStream?.getAudioTracks().length;
  const hasCam = !!localStream?.getVideoTracks().length;
  const presenting = presenterId != null && presenterId === myId && !!screenStream;

  // The latest of everything, for socket handlers and the recorder, which
  // outlive any one render.
  const liveRef = useRef({});
  liveRef.current = {
    ...liveRef.current,
    audioOn, videoOn, handRaised, presenting, recording, captionsOn, panel,
    names, participants, peers, presenterId, recordingBy,
  };

  const sendWs = useCallback((data) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send(JSON.stringify(data));
  }, []);

  const patchPeer = useCallback((id, patch) => {
    peersRef.current = { ...peersRef.current, [id]: { ...peersRef.current[id], ...patch } };
    setPeers(peersRef.current);
  }, []);

  const sendMedia = useCallback((patch = {}) => {
    const s = liveRef.current;
    sendWs({ type: 'media_state', audio: !!s.audioOn, video: !!(s.videoOn || s.presenting), ...patch });
  }, [sendWs]);

  // Tell someone who just arrived what they missed: mic and camera, a
  // raised hand, a shared screen, a recording, captions.
  const announce = useCallback((to) => {
    const s = liveRef.current;
    const t = to ? { to } : {};
    sendMedia(t);
    if (!to) return;
    if (s.handRaised) sendWs({ type: 'raise_hand', raised: true, ...t });
    if (s.presenting) sendWs({ type: 'screen_share', on: true, ...t });
    if (s.recording) sendWs({ type: 'recording', on: true, ...t });
    if (s.captionsOn) sendWs({ type: 'captions', on: true, ...t });
  }, [sendMedia, sendWs]);

  const registerVideo = useCallback((id, el) => {
    if (el) videoElsRef.current[id] = el;
    else delete videoElsRef.current[id];
  }, []);

  // ── Microphone and camera ─────────────────────────────────────────────
  // A camera or microphone can stop by itself (unplugged, or taken by
  // another app): show it as off and say so, rather than a frozen tile.
  // Browsers don't always fire 'ended', so the call also checks every few
  // seconds (see the effect below). Tracks we stop ourselves are removed
  // from the stream first, so they never get here.
  const dropEndedTrack = useCallback((track) => {
    const stream = localStreamRef.current;
    if (!stream || !stream.getTracks().includes(track)) return;
    stream.removeTrack(track);
    setLocalStream(new MediaStream(stream.getTracks()));
    if (track.kind === 'video') {
      liveRef.current.videoOn = false;
      setVideoOn(false);
      if (!liveRef.current.presenting) Object.values(pcRef.current).forEach(pc => senderFor(pc, 'video')?.replaceTrack(null).catch(() => {}));
      sendMedia({ video: !!liveRef.current.presenting });
      note('Your camera stopped. Turn it back on with the camera button.', { id: 'cam-ended' });
    } else {
      liveRef.current.audioOn = false;
      setAudioOn(false);
      sendMedia({ audio: false });
      note('Your microphone stopped. Turn it back on with the microphone button.', { id: 'mic-ended' });
    }
  }, [sendMedia]);

  const watchLocalTrack = useCallback((track) => {
    track.addEventListener('ended', () => dropEndedTrack(track));
  }, [dropEndedTrack]);

  useEffect(() => {
    if (!joined) return undefined;
    const timer = setInterval(() => {
      localStreamRef.current?.getTracks().filter(t => t.readyState === 'ended').forEach(dropEndedTrack);
    }, 2000);
    return () => clearInterval(timer);
  }, [joined, dropEndedTrack]);

  const toggleAudio = useCallback(async () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    let track = stream.getAudioTracks()[0];
    if (!track) {
      track = await openTrack('audio');
      if (!track) return;
      stream.addTrack(track);
      watchLocalTrack(track);
      Object.values(pcRef.current).forEach(pc => senderFor(pc, 'audio')?.replaceTrack(track).catch(() => {}));
      setLocalStream(new MediaStream(stream.getTracks()));
      liveRef.current.audioOn = true;
      setAudioOn(true);
      sendMedia({ audio: true });
      return;
    }
    const next = !liveRef.current.audioOn;
    track.enabled = next;
    liveRef.current.audioOn = next;
    setAudioOn(next);
    sendMedia({ audio: next });
  }, [sendMedia, watchLocalTrack]);

  // Turning the camera off stops it, so its light goes off too.
  const toggleVideo = useCallback(async () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const s = liveRef.current;
    if (s.videoOn) {
      stream.getVideoTracks().forEach(t => { t.stop(); stream.removeTrack(t); });
      if (!s.presenting) Object.values(pcRef.current).forEach(pc => senderFor(pc, 'video')?.replaceTrack(null).catch(() => {}));
      liveRef.current.videoOn = false;
      setVideoOn(false);
      setLocalStream(new MediaStream(stream.getTracks()));
      sendMedia({ video: !!s.presenting });
      return;
    }
    const track = await openTrack('video');
    if (!track) return;
    stream.addTrack(track);
    watchLocalTrack(track);
    if (!liveRef.current.presenting) Object.values(pcRef.current).forEach(pc => senderFor(pc, 'video')?.replaceTrack(track).catch(() => {}));
    liveRef.current.videoOn = true;
    setVideoOn(true);
    setLocalStream(new MediaStream(stream.getTracks()));
    sendMedia({ video: true });
  }, [sendMedia, watchLocalTrack]);

  const toggleHand = useCallback(() => {
    const next = !liveRef.current.handRaised;
    liveRef.current.handRaised = next;
    setHandRaised(next);
    sendWs({ type: 'raise_hand', raised: next });
  }, [sendWs]);

  // ── Sharing your screen ───────────────────────────────────────────────
  const clearDrawings = useCallback(() => {
    setStrokes([]);
    myStrokesRef.current = [];
    setDrawing(false);
  }, []);

  const stopShare = useCallback((quiet = false) => {
    const screen = screenStreamRef.current;
    if (!screen) return;
    screen.getTracks().forEach(t => t.stop());
    screenStreamRef.current = null;
    setScreenStream(null);
    const cam = localStreamRef.current?.getVideoTracks()[0] || null;
    Object.values(pcRef.current).forEach(pc => senderFor(pc, 'video')?.replaceTrack(cam).catch(() => {}));
    liveRef.current.presenting = false;
    if (liveRef.current.presenterId === myId) { setPresenterId(null); clearDrawings(); }
    if (!quiet) sendWs({ type: 'screen_share', on: false });
    sendMedia({ video: !!cam });
  }, [myId, sendWs, sendMedia, clearDrawings]);
  stopShareRef.current = stopShare;

  const startShare = useCallback(async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      note.error("This browser can't share its screen. Try Chrome, Edge or Firefox on a computer.");
      return;
    }
    let screen;
    try {
      screen = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
    } catch {
      note('Screen sharing was cancelled.', { id: 'share-cancel' });
      return;
    }
    const track = screen.getVideoTracks()[0];
    screenStreamRef.current = screen;
    setScreenStream(screen);
    Object.values(pcRef.current).forEach(pc => senderFor(pc, 'video')?.replaceTrack(track).catch(() => {}));
    // Stopped from the browser's own "Stop sharing" bar.
    track.onended = () => stopShareRef.current?.();
    clearDrawings();
    setPresenterId(myId);
    liveRef.current.presenterId = myId;
    liveRef.current.presenting = true;
    sendWs({ type: 'screen_share', on: true });
    sendMedia({ video: true });
  }, [myId, sendWs, sendMedia, clearDrawings]);

  // ── Drawing on a shared screen ────────────────────────────────────────
  const onDraw = useCallback((id, pts, color) => {
    if (!myStrokesRef.current.includes(id)) myStrokesRef.current.push(id);
    setStrokes(prev => mergeStroke(prev, `${myId}:${id}`, color, pts));
    sendWs({ type: 'annotation', stroke: { id, color, points: pts } });
  }, [myId, sendWs]);

  const undoDrawing = useCallback(() => {
    const id = myStrokesRef.current.pop();
    if (!id) return;
    setStrokes(prev => prev.filter(s => s.key !== `${myId}:${id}`));
    sendWs({ type: 'annotation_undo', stroke_id: id });
  }, [myId, sendWs]);

  const clearAllDrawings = useCallback(() => {
    setStrokes([]);
    myStrokesRef.current = [];
    sendWs({ type: 'annotation_clear' });
  }, [sendWs]);

  // ── Recording ─────────────────────────────────────────────────────────
  const startRecording = useCallback(() => {
    if (!canRecordCalls()) {
      note.error("This browser can't record calls. Try Chrome, Edge or Firefox on a computer.");
      return;
    }
    try {
      recRef.current = startCallRecording({
        tiles: () => {
          const s = liveRef.current;
          const list = [];
          if (s.presenterId != null) {
            const whose = s.presenterId === myId ? 'Your' : `${s.names[s.presenterId] || 'Someone'}'s`;
            list.push({ video: videoElsRef.current.stage, name: `${whose} screen` });
          }
          list.push({ video: videoElsRef.current[myId], name: myName, videoOff: !s.videoOn });
          for (const pid of s.participants) {
            const p = s.peers[pid] || {};
            list.push({ video: videoElsRef.current[pid], name: s.names[pid] || 'Guest', videoOff: p.video === false || pid === s.presenterId });
          }
          return list;
        },
        streams: () => [localStreamRef.current, ...Object.values(liveRef.current.peers).map(p => p.stream)],
      });
    } catch {
      note.error("Couldn't start recording.");
      return;
    }
    liveRef.current.recording = true;
    setRecording(true);
    sendWs({ type: 'recording', on: true });
    note('Recording. Everyone in the call can see that you are recording, and the file saves to this computer.', { id: 'rec-start', duration: 6000 });
  }, [myId, myName, sendWs]);

  const stopRecording = useCallback(async () => {
    const rec = recRef.current;
    recRef.current = null;
    liveRef.current.recording = false;
    setRecording(false);
    sendWs({ type: 'recording', on: false });
    if (!rec) return;
    try {
      const blob = await rec.stop();
      saveBlob(blob, `RemoTeam call ${stamp(rec.startedAt)}.webm`);
      note.success('Recording saved to your downloads.', { id: 'rec-saved' });
    } catch {
      note.error("Couldn't save the recording.");
    }
  }, [sendWs]);

  // Closing the tab would lose the recording: ask first.
  useEffect(() => {
    if (!recording) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [recording]);

  // ── Captions ──────────────────────────────────────────────────────────
  const captionsSupported = speechCaptionsSupported();

  const toggleCaptions = useCallback(() => {
    const next = !liveRef.current.captionsOn;
    liveRef.current.captionsOn = next;
    setCaptionsOn(next);
    sendWs({ type: 'captions', on: next });
    if (next) {
      note(captionsSupported
        ? "Captions are on for everyone. Each person's browser turns their own speech into text; Chrome and Edge send the audio to their speech service to do this."
        : "Captions are on for everyone. This browser can't turn your own speech into text, but you'll see everyone else's.", { id: 'captions', duration: 8000 });
    }
  }, [captionsSupported, sendWs]);

  useSpeechCaptions({
    enabled: joined && captionsOn && hasMic && captionsSupported,
    muted: !audioOn,
    onFinal: (text) => {
      const t = text.slice(0, 500);
      const at = Date.now();
      setCaptionLines(prev => ({ ...prev, [myId]: { name: 'You', text: t, at } }));
      setTranscript(prev => [...prev, { id: `me-${at}`, name: myName, text: t, at }].slice(-2000));
      sendWs({ type: 'caption', text: t, final: true });
    },
    onInterim: (text) => {
      if (!text) return;
      setCaptionLines(prev => ({ ...prev, [myId]: { name: 'You', text: text.slice(-500), at: Date.now() } }));
      const now = Date.now();
      if (now - interimSentRef.current > 350) {
        interimSentRef.current = now;
        sendWs({ type: 'caption', text: text.slice(-500), final: false });
      }
    },
    onError: (m) => note.error(m, { id: 'captions-error' }),
  });

  // Captions fade after a few seconds of quiet.
  useEffect(() => {
    if (!captionsOn) return undefined;
    const timer = setInterval(() => setTick(n => n + 1), 1000);
    return () => clearInterval(timer);
  }, [captionsOn]);

  const downloadTranscript = useCallback(() => {
    const title = access.title || location.state?.channelName || 'RemoTeam call';
    const lines = transcript.map(l => `[${clock(l.at)}] ${l.name}: ${l.text}`);
    const text = `${title}\n${new Date().toLocaleString()}\n\n${lines.join('\n')}\n`;
    saveBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), `RemoTeam transcript ${stamp(Date.now())}.txt`);
  }, [transcript, access.title, location.state]);

  // ── Links, chat, people ───────────────────────────────────────────────
  const copyRoomLink = useCallback(() => {
    navigator.clipboard.writeText(`${window.location.origin}/call/${roomId}`).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => note.error("Couldn't copy the link."));
  }, [roomId]);

  const sendChat = useCallback(() => {
    const text = chatInput.trim().slice(0, 2000);
    if (!text) return;
    sendWs({ type: 'chat_message', content: text });
    setChatMessages(prev => [...prev, { id: Date.now(), user: myId, name: firstName, content: text, time: clock(Date.now()) }]);
    setChatInput('');
  }, [chatInput, sendWs, myId, firstName]);

  const openPanel = useCallback((which) => {
    setPanel(p => (p === which ? null : which));
    if (which === 'chat') setUnread(0);
  }, []);

  useEffect(() => {
    if (panel !== 'people' || colleagues !== null) return;
    presence.onlineUsers()
      .then(res => setColleagues(Array.isArray(res?.data?.data) ? res.data.data : []))
      .catch(() => setColleagues([]));
  }, [panel, colleagues]);

  const ring = useCallback((person) => {
    sendWs({ type: 'call_invite', target_user_id: person.id });
    setRung(prev => new Set(prev).add(person.id));
  }, [sendWs]);

  // ── Leaving ───────────────────────────────────────────────────────────
  const stopEverything = useCallback(() => {
    intentionalLeaveRef.current = true;
    if (recRef.current) stopRecording();
    if (callTimerRef.current) { clearInterval(callTimerRef.current); callTimerRef.current = null; }
    if (screenStreamRef.current) { screenStreamRef.current.getTracks().forEach(t => t.stop()); screenStreamRef.current = null; }
    if (reconnectTimerRef.current) { clearTimeout(reconnectTimerRef.current); reconnectTimerRef.current = null; }
    if (heartbeatRef.current) { clearInterval(heartbeatRef.current); heartbeatRef.current = null; }
    Object.values(pcRef.current).forEach(pc => pc.close());
    pcRef.current = {};
    if (localStreamRef.current) { localStreamRef.current.getTracks().forEach(t => t.stop()); localStreamRef.current = null; }
    if (wsRef.current) { wsRef.current.close(); wsRef.current = null; }
  }, [stopRecording]);

  const handleLeave = useCallback(() => {
    stopEverything();
    // Back to where you started or joined the call (the chat, a DM...),
    // replacing the call in the history so Back doesn't reopen it.
    navigate(pageBeforeCall(location.state), { replace: true });
  }, [stopEverything, navigate, location.state]);

  // ── May I join? ──────────────────────────────────────────────────────
  useEffect(() => {
    let gone = false;
    calls.check(roomId).then((res) => {
      if (gone) return;
      const d = res?.data?.data || res?.data || {};
      setAccess({ checked: true, allowed: d.allowed !== false, title: d.title || '' });
    }).catch(() => { if (!gone) setAccess(a => ({ ...a, checked: true })); });
    return () => { gone = true; };
  }, [roomId]);

  useEffect(() => {
    const mq = window.matchMedia?.('(max-width: 760px)');
    if (!mq) return undefined;
    const on = () => setNarrow(mq.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);

  // ── The waiting room: camera preview ─────────────────────────────────
  useEffect(() => {
    if (joined || !access.allowed) return undefined;
    let cancelled = false;
    openMedia().then(({ stream, problem }) => {
      if (cancelled) { stream.getTracks().forEach(t => t.stop()); return; }
      previewStreamRef.current = stream;
      setPreviewStream(stream);
      const v = stream.getVideoTracks().length > 0;
      const a = stream.getAudioTracks().length > 0;
      setVideoOn(v);
      setAudioOn(a);
      setDeviceNote(problem ? DEVICE_NOTES[problem] : (!v && a) ? DEVICE_NOTES.noCamera : (v && !a) ? DEVICE_NOTES.noMic : '');
      setDeviceReady(true);
    });
    // The camera or microphone stopping while you wait shows here too.
    const watch = setInterval(() => {
      const s = previewStreamRef.current;
      const gone = s?.getTracks().filter(t => t.readyState === 'ended') || [];
      if (!gone.length) return;
      gone.forEach(t => s.removeTrack(t));
      setPreviewStream(new MediaStream(s.getTracks()));
      if (gone.some(t => t.kind === 'video')) { setVideoOn(false); setDeviceNote(DEVICE_NOTES.camStopped); }
      if (gone.some(t => t.kind === 'audio')) { setAudioOn(false); setDeviceNote(DEVICE_NOTES.micStopped); }
    }, 1500);
    return () => {
      cancelled = true;
      clearInterval(watch);
      previewStreamRef.current?.getTracks().forEach(t => t.stop());
      previewStreamRef.current = null;
    };
  }, [joined, access.allowed]);

  const join = (mode) => {
    const stream = previewStreamRef.current;
    if (stream) {
      if (mode === 'audio' || !videoOn) stream.getVideoTracks().forEach(t => { t.stop(); stream.removeTrack(t); });
      stream.getAudioTracks().forEach(t => { t.enabled = audioOn; });
      handOverRef.current = stream; // the call keeps it: no second permission prompt
      previewStreamRef.current = null;
    }
    setStarting(true);
    setJoined(true);
  };

  // ── In the call: media, the call socket and connections to everyone ───
  useEffect(() => {
    if (!joined) return undefined;

    intentionalLeaveRef.current = false;
    reconnectAttemptRef.current = 0;
    let unmounted = false;

    const localTrack = kind => localStreamRef.current?.getTracks().find(t => t.kind === kind && t.readyState === 'live') || null;
    const outgoing = kind => (kind === 'video' ? (screenStreamRef.current?.getVideoTracks()[0] || localTrack('video')) : localTrack('audio'));

    const newPc = (peerId) => {
      pcRef.current[peerId]?.close();
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      pcRef.current[peerId] = pc;
      pendingIceRef.current[peerId] = [];
      pc.onicecandidate = (e) => {
        if (e.candidate) sendWs({ type: 'ice_candidate', to: peerId, candidate: e.candidate.toJSON() });
      };
      pc.ontrack = (e) => {
        const track = e.track;
        const old = peersRef.current[peerId]?.stream;
        const keep = (old?.getTracks() || []).filter(t => t.kind !== track.kind);
        patchPeer(peerId, { stream: new MediaStream([...keep, track]), failed: false });
        track.onmute = () => setTick(n => n + 1);
        track.onunmute = () => setTick(n => n + 1);
      };
      pc.onconnectionstatechange = () => {
        if (pcRef.current[peerId] !== pc) return;
        if (pc.connectionState === 'failed') patchPeer(peerId, { failed: true });
        if (pc.connectionState === 'connected') patchPeer(peerId, { failed: false });
      };
      return pc;
    };

    const drainIce = async (peerId) => {
      const pc = pcRef.current[peerId];
      const list = pendingIceRef.current[peerId] || [];
      pendingIceRef.current[peerId] = [];
      for (const c of list) {
        try { await pc?.addIceCandidate(c); } catch { /* stale candidate */ }
      }
    };

    // Candidates can arrive before the offer or answer they belong to has
    // been applied: hold them until it has.
    const addIce = async (peerId, candidate) => {
      if (!candidate) return;
      const pc = pcRef.current[peerId];
      if (!pc || !pc.remoteDescription) {
        (pendingIceRef.current[peerId] ||= []).push(candidate);
        return;
      }
      try { await pc.addIceCandidate(candidate); } catch { /* stale candidate */ }
    };

    // Whoever was in the call first makes the offer to the newcomer.
    const connectTo = async (peerId) => {
      const pc = newPc(peerId);
      const stream = localStreamRef.current;
      for (const kind of ['audio', 'video']) {
        pc.addTransceiver(outgoing(kind) || kind, { direction: 'sendrecv', streams: stream ? [stream] : [] });
      }
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      sendWs({ type: 'offer', to: peerId, offer: pc.localDescription.toJSON() });
    };

    const answerOffer = async (peerId, offer) => {
      const pc = newPc(peerId);
      await pc.setRemoteDescription(offer);
      for (const t of pc.getTransceivers()) {
        t.direction = 'sendrecv';
        const track = outgoing(t.receiver.track.kind);
        if (track) await t.sender.replaceTrack(track);
      }
      await drainIce(peerId);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      sendWs({ type: 'answer', to: peerId, answer: pc.localDescription.toJSON() });
    };

    const dropPeer = (peerId) => {
      pcRef.current[peerId]?.close();
      delete pcRef.current[peerId];
      delete pendingIceRef.current[peerId];
      const next = { ...peersRef.current };
      delete next[peerId];
      peersRef.current = next;
      setPeers(next);
      setParticipants(prev => prev.filter(p => p !== peerId));
      setRecordingBy(prev => { if (!(peerId in prev)) return prev; const n = { ...prev }; delete n[peerId]; return n; });
      setCaptionLines(prev => { if (!(peerId in prev)) return prev; const n = { ...prev }; delete n[peerId]; return n; });
      if (liveRef.current.presenterId === peerId) { setPresenterId(null); liveRef.current.presenterId = null; clearDrawings(); }
    };

    const handle = async (msg) => {
      if (msg.type === 'call_invite_result') { collectRingResult(ringNotesRef.current, msg); return; }
      const from = msg.user;
      if (from == null || from === myId) return;
      if (msg.name && namesRef.current[from] !== msg.name) {
        namesRef.current = { ...namesRef.current, [from]: msg.name };
        setNames(namesRef.current);
      }
      const who = namesRef.current[from] || 'Someone';
      const arrive = () => setParticipants(prev => (prev.includes(from) ? prev : [...prev, from]));

      switch (msg.type) {
        case 'user_joined':
          arrive();
          await connectTo(from);
          announce(from);
          break;
        case 'user_left':
          dropPeer(from);
          break;
        case 'offer':
          arrive();
          await answerOffer(from, msg.offer);
          break;
        case 'answer': {
          const pc = pcRef.current[from];
          if (pc && pc.signalingState === 'have-local-offer') {
            await pc.setRemoteDescription(msg.answer);
            await drainIce(from);
          }
          break;
        }
        case 'ice_candidate':
          await addIce(from, msg.candidate);
          break;
        case 'media_state':
          patchPeer(from, { audio: msg.audio !== false, video: msg.video !== false });
          break;
        case 'raise_hand': {
          const raised = typeof msg.raised === 'boolean' ? msg.raised : !peersRef.current[from]?.handRaised;
          patchPeer(from, { handRaised: raised });
          if (raised) note(`${who} raised their hand`, { id: `hand-${from}` });
          break;
        }
        case 'chat_message':
          if (!msg.content) break;
          setChatMessages(prev => [...prev, { id: Date.now() + Math.random(), user: from, name: who, content: msg.content, time: clock(Date.now()) }]);
          if (liveRef.current.panel !== 'chat') setUnread(n => n + 1);
          break;
        case 'screen_share':
          if (msg.on) {
            if (screenStreamRef.current) {
              stopShareRef.current?.(true);
              note(`${who} is presenting now, so your screen stopped sharing.`, { id: 'presenting' });
            } else if (liveRef.current.presenterId !== from) {
              note(`${who} is presenting`, { id: 'presenting' });
            }
            if (liveRef.current.presenterId !== from) clearDrawings();
            liveRef.current.presenterId = from;
            setPresenterId(from);
          } else if (liveRef.current.presenterId === from) {
            liveRef.current.presenterId = null;
            setPresenterId(null);
            clearDrawings();
          }
          break;
        case 'recording':
          if (msg.on && !liveRef.current.recordingBy[from]) note(`${who} is recording this call`, { id: `rec-${from}`, duration: 6000 });
          setRecordingBy(prev => {
            const n = { ...prev };
            if (msg.on) n[from] = who; else delete n[from];
            return n;
          });
          break;
        case 'captions':
          if (!!msg.on !== !!liveRef.current.captionsOn) {
            note(msg.on ? `${who} turned on captions` : `${who} turned off captions`, { id: 'captions' });
          }
          liveRef.current.captionsOn = !!msg.on;
          setCaptionsOn(!!msg.on);
          break;
        case 'caption':
          if (!msg.text) break;
          setCaptionLines(prev => ({ ...prev, [from]: { name: who, text: msg.text, at: Date.now() } }));
          if (msg.final) setTranscript(prev => [...prev, { id: `${from}-${Date.now()}`, name: who, text: msg.text, at: Date.now() }].slice(-2000));
          break;
        case 'annotation': {
          const st = msg.stroke;
          if (!st?.id || !Array.isArray(st.points)) break;
          setStrokes(prev => mergeStroke(prev, `${from}:${st.id}`, st.color, st.points));
          break;
        }
        case 'annotation_undo':
          setStrokes(prev => prev.filter(s => s.key !== `${from}:${msg.stroke_id}`));
          break;
        case 'annotation_clear':
          setStrokes([]);
          myStrokesRef.current = [];
          note(`${who} cleared the drawings`, { id: 'drawings-cleared' });
          break;
        default:
          break;
      }
    };

    const setup = async () => {
      let stream = handOverRef.current;
      handOverRef.current = null;
      if (!stream) stream = (await openMedia()).stream;
      if (unmounted) { stream.getTracks().forEach(t => t.stop()); return; }
      stream.getTracks().filter(t => t.readyState === 'ended').forEach(t => stream.removeTrack(t));
      localStreamRef.current = stream;
      stream.getTracks().forEach(watchLocalTrack);
      setLocalStream(new MediaStream(stream.getTracks()));
      const mic = stream.getAudioTracks()[0];
      const a = !!mic && mic.enabled;
      const v = stream.getVideoTracks().length > 0;
      liveRef.current.audioOn = a;
      liveRef.current.videoOn = v;
      setAudioOn(a);
      setVideoOn(v);
      setStarting(false);

      const accessToken = localStorage.getItem('rtm_access');
      const wsProtocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
      // Same host rule as useWebSocket: VITE_WS_HOST when the site can't pass
      // WebSockets on itself (Netlify), otherwise this page's host.
      const wsHost = import.meta.env.VITE_WS_HOST || window.location.host;
      const wsUrl = `${wsProtocol}://${wsHost}/ws/call/${encodeURIComponent(roomId)}/?token=${accessToken}`;

      const startCallTimer = () => {
        if (callTimerRef.current) return;
        callTimerRef.current = setInterval(() => setCallDuration(d => d + 1), 1000);
      };

      const connectWebSocket = () => {
        if (intentionalLeaveRef.current) return;
        let ws;
        try {
          ws = new WebSocket(wsUrl);
        } catch {
          startCallTimer();
          return;
        }
        wsRef.current = ws;

        ws.onopen = () => {
          reconnectAttemptRef.current = 0;
          setReconnecting(false);
          Object.values(pcRef.current).forEach(pc => pc.close());
          pcRef.current = {};
          pendingIceRef.current = {};
          peersRef.current = {};
          setPeers({});
          setParticipants([]);
          announce();
          if (!invitesSentRef.current && invitedUserIds.length > 0) {
            invitesSentRef.current = true;
            invitedUserIds.forEach(targetId => sendWs({ type: 'call_invite', target_user_id: targetId }));
          }
          startCallTimer();
          if (heartbeatRef.current) clearInterval(heartbeatRef.current);
          heartbeatRef.current = setInterval(() => sendWs({ type: 'heartbeat' }), 25000);
        };

        ws.onmessage = (evt) => {
          let msg;
          try { msg = JSON.parse(evt.data); } catch { return; }
          if (msg.type === 'pong') return;
          handle(msg).catch(() => { /* one bad message shouldn't end the call */ });
        };

        ws.onclose = (e) => {
          if (heartbeatRef.current) { clearInterval(heartbeatRef.current); heartbeatRef.current = null; }
          if (intentionalLeaveRef.current || unmounted) return;
          if (e.code === 4403) {
            stopEverything();
            setDenied(true);
            return;
          }
          const attempt = reconnectAttemptRef.current;
          if (attempt >= 3) {
            setReconnecting(false);
            note.error('Lost the connection to the call. Leave and join again.', { id: 'call-lost' });
            return;
          }
          const delay = Math.min(1000 * 2 ** attempt, 10000);
          reconnectAttemptRef.current = attempt + 1;
          setReconnecting(true);
          reconnectTimerRef.current = setTimeout(() => {
            if (!unmounted && !intentionalLeaveRef.current) connectWebSocket();
          }, delay);
        };

        ws.onerror = () => startCallTimer();
      };

      connectWebSocket();
    };

    setup();

    return () => {
      unmounted = true;
      if (reconnectTimerRef.current) { clearTimeout(reconnectTimerRef.current); reconnectTimerRef.current = null; }
      if (heartbeatRef.current) { clearInterval(heartbeatRef.current); heartbeatRef.current = null; }
      if (callTimerRef.current) { clearInterval(callTimerRef.current); callTimerRef.current = null; }
      Object.values(pcRef.current).forEach(pc => pc.close());
      pcRef.current = {};
      if (screenStreamRef.current) { screenStreamRef.current.getTracks().forEach(t => t.stop()); screenStreamRef.current = null; }
      if (localStreamRef.current) { localStreamRef.current.getTracks().forEach(t => t.stop()); localStreamRef.current = null; }
      if (wsRef.current) { wsRef.current.close(); wsRef.current = null; }
      peersRef.current = {};
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [joined, roomId, myId]);

  // A recording still running when the page closes is saved.
  useEffect(() => () => { if (recRef.current) stopRecording(); }, [stopRecording]);

  useEffect(() => {
    if (panel === 'chat' && chatEndRef.current) chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, panel]);

  // Who is talking: a ring around their tile, and speaker view follows them.
  const speakStreams = useMemo(() => {
    if (!joined) return previewStream ? { [String(myId)]: previewStream } : {};
    const map = {};
    if (localStream) map[String(myId)] = localStream;
    for (const [id, p] of Object.entries(peers)) if (p.stream) map[id] = p.stream;
    return map;
  }, [joined, previewStream, localStream, peers, myId]);
  const { speaking, lastSpeaker } = useSpeaking(speakStreams);
  useEffect(() => {
    if (lastSpeaker != null && Number(lastSpeaker) !== myId) setFocusId(Number(lastSpeaker));
  }, [lastSpeaker, myId]);

  const callTitle = access.title || (location.state?.channelName ? `Call with ${location.state.channelName}` : 'Meeting');

  // ── Can't join ────────────────────────────────────────────────────────
  if (denied || (access.checked && !access.allowed)) {
    return (
      <div style={{ background: UI.page, minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }} data-call-denied>
        <style>{CSS}</style>
        <div style={{ maxWidth: 440, textAlign: 'center', color: '#fff' }}>
          <div style={{ width: 64, height: 64, borderRadius: 16, margin: '0 auto 18px', background: 'rgba(25,118,210,0.18)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <ShieldAlert size={28} color={UI.soft} />
          </div>
          <h1 style={{ fontSize: 22, fontWeight: 800, margin: '0 0 10px' }}>You can't join this call</h1>
          <p style={{ fontSize: 14, lineHeight: 1.6, color: UI.muted, margin: '0 0 22px' }}>
            This call is for the people in its chat or workspace. Ask the person who started it to invite you, or check that you have the right link.
          </p>
          <button type="button" className="vc-btn vc-btn-primary" onClick={() => navigate(pageBeforeCall(location.state), { replace: true })}>Go back</button>
        </div>
      </div>
    );
  }

  // ── The waiting room ──────────────────────────────────────────────────
  if (!joined) {
    const camOk = !!previewStream?.getVideoTracks().length;
    const micOk = !!previewStream?.getAudioTracks().length;
    const heard = micOk && audioOn && speaking.has(String(myId));
    const mainLabel = (camOk && videoOn) ? 'Join now' : micOk ? 'Join with audio' : 'Join to listen';
    const lobbyBtn = (on, danger) => ({ width: 44, height: 44, borderRadius: 12, background: danger ? UI.danger : 'rgba(255,255,255,0.12)', backdropFilter: 'blur(8px)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: on ? 'pointer' : 'default', color: '#fff', opacity: on ? 1 : 0.45 });
    return (
      <div style={{ background: UI.page, minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }} data-call-lobby>
        <style>{CSS}</style>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20, maxWidth: 560, width: '100%' }}>
          <div style={{ width: '100%', maxWidth: 500, aspectRatio: '16/9', background: UI.tile, borderRadius: 16, overflow: 'hidden', position: 'relative', border: `1px solid ${UI.line}`, boxShadow: heard ? `0 0 0 3px ${UI.brandLight}` : 'none', transition: 'box-shadow .15s' }}>
            <video ref={(el) => { if (el && el.srcObject !== previewStream) el.srcObject = previewStream; }} autoPlay muted playsInline
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: camOk && videoOn ? 'block' : 'none', transform: 'scaleX(-1)' }} />
            {!(camOk && videoOn) && (
              <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                {!deviceReady ? <LoadingSpinner size={22} /> : (
                  <>
                    <div style={{ width: 72, height: 72, borderRadius: '50%', background: UI.brandDark, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <span style={{ fontSize: 28, fontWeight: 800, color: '#fff' }}>{firstName.charAt(0).toUpperCase()}</span>
                    </div>
                    <span style={{ fontSize: 13, color: UI.muted }}>{camOk ? 'Camera is off' : 'No camera'}</span>
                  </>
                )}
              </div>
            )}
            <div style={{ position: 'absolute', bottom: 12, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 8 }}>
              <button type="button" disabled={!camOk} aria-label={videoOn ? 'Turn camera off' : 'Turn camera on'} title={camOk ? (videoOn ? 'Turn camera off' : 'Turn camera on') : 'No camera'}
                onClick={() => { previewStream?.getVideoTracks().forEach(t => { t.enabled = !videoOn; }); setVideoOn(v => !v); }}
                style={lobbyBtn(camOk, camOk && !videoOn)}>
                {camOk && videoOn ? <Video size={18} /> : <VideoOff size={18} />}
              </button>
              <button type="button" disabled={!micOk} aria-label={audioOn ? 'Mute microphone' : 'Unmute microphone'} title={micOk ? (audioOn ? 'Mute microphone' : 'Unmute microphone') : 'No microphone'}
                onClick={() => { previewStream?.getAudioTracks().forEach(t => { t.enabled = !audioOn; }); setAudioOn(a => !a); }}
                style={lobbyBtn(micOk, micOk && !audioOn)}>
                {micOk && audioOn ? <Mic size={18} /> : <MicOff size={18} />}
              </button>
            </div>
            {micOk && audioOn && (
              <div style={{ position: 'absolute', top: 10, left: 10, fontSize: 11, fontWeight: 600, color: '#fff', background: 'rgba(0,0,0,0.55)', borderRadius: 6, padding: '3px 8px', display: 'flex', alignItems: 'center', gap: 5 }} data-mic-check>
                <Mic size={11} color={heard ? UI.brandLight : '#fff'} /> {heard ? 'We can hear you' : 'Say something to test your microphone'}
              </div>
            )}
          </div>

          {deviceNote && (
            <p role="status" style={{ fontSize: 13, lineHeight: 1.5, color: UI.soft, background: 'rgba(25,118,210,0.12)', border: '1px solid rgba(66,165,245,0.25)', borderRadius: 10, padding: '10px 14px', margin: 0, maxWidth: 500 }} data-device-note>
              {deviceNote}
            </p>
          )}

          <div style={{ textAlign: 'center' }}>
            <h1 style={{ fontSize: 20, fontWeight: 800, color: '#fff', margin: '0 0 6px' }}>Ready to join?</h1>
            <p style={{ fontSize: 13, color: UI.muted, margin: 0 }}>{callTitle}</p>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
            <button type="button" className="vc-btn vc-btn-primary" onClick={() => join('video')} disabled={starting || !deviceReady} data-call-join
              style={{ padding: '12px 26px', fontSize: 15, borderRadius: 12, boxShadow: '0 4px 16px rgba(25,118,210,0.4)' }}>
              {starting ? <LoadingSpinner size={16} /> : <>{(camOk && videoOn) ? <Video size={16} /> : micOk ? <Mic size={16} /> : <Headphones size={16} />} {mainLabel}</>}
            </button>
            {camOk && micOk && videoOn && (
              <button type="button" className="vc-btn vc-btn-ghost" onClick={() => join('audio')} disabled={starting} data-call-join-audio style={{ padding: '12px 18px', borderRadius: 12 }}>
                <Mic size={15} /> Audio only
              </button>
            )}
            <button type="button" className="vc-btn vc-btn-ghost" onClick={copyRoomLink} style={{ padding: '12px 18px', borderRadius: 12 }}>
              {copied ? <><CheckCheck size={14} /> Link copied</> : <><Copy size={14} /> Copy link</>}
            </button>
            <button type="button" className="vc-btn" onClick={() => navigate(pageBeforeCall(location.state), { replace: true })} data-call-back
              style={{ padding: '12px 16px', borderRadius: 12, background: 'transparent', color: UI.muted }}>
              Not now
            </button>
          </div>
          <p style={{ fontSize: 12, color: UI.faint, margin: 0, textAlign: 'center' }}>
            Joining as {myName}. Anyone in the call can share their screen, draw on it, turn on captions or record.
          </p>
        </div>
      </div>
    );
  }

  // ── The call ──────────────────────────────────────────────────────────
  const recorders = Object.values(recordingBy);
  const anyRecording = recording || recorders.length > 0;
  const presenterName = presenterId === myId ? 'You' : (names[presenterId] || 'Someone');
  const now = Date.now();
  const liveCaptions = Object.entries(captionLines).filter(([, l]) => now - l.at < 6000).sort((a, b) => a[1].at - b[1].at).slice(-3);

  const peerVideoOff = (pid) => {
    const p = peers[pid] || {};
    const track = p.stream?.getVideoTracks()[0];
    return p.video === false || !track || track.muted || track.readyState !== 'live';
  };
  const meTile = (
    <VideoTile key="me" id={myId} stream={localStream} name={`${firstName} (You)`} isLocal mirror
      audioOff={!audioOn} videoOff={!videoOn || !hasCam} handRaised={handRaised}
      speaking={audioOn && speaking.has(String(myId))} register={registerVideo}
      note={!hasMic && !hasCam ? 'Listening only' : ''} label={presenting ? 'Presenting' : ''} />
  );
  const peerTile = (pid) => {
    const p = peers[pid] || {};
    const isPresenter = pid === presenterId;
    return (
      <VideoTile key={pid} id={pid} stream={p.stream} name={names[pid] || 'Guest'}
        audioOff={p.audio === false} videoOff={isPresenter || peerVideoOff(pid)} handRaised={!!p.handRaised}
        speaking={speaking.has(String(pid))} register={registerVideo}
        note={p.failed ? "Can't connect" : !p.stream ? 'Connecting\u2026' : ''} label={isPresenter ? 'Presenting' : ''} />
    );
  };
  const waitingTile = (
    <div key="waiting" style={{ background: UI.tile, borderRadius: 12, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 16, textAlign: 'center', boxShadow: `inset 0 0 0 1px ${UI.line}` }} data-call-waiting>
      <Users size={30} color={UI.faint} />
      <p style={{ fontSize: 14, color: UI.muted, margin: 0 }}>Waiting for others to join</p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
        <button type="button" className="vc-btn vc-btn-ghost" onClick={copyRoomLink}>{copied ? <><CheckCheck size={14} /> Copied</> : <><Copy size={14} /> Copy link</>}</button>
        <button type="button" className="vc-btn vc-btn-primary" onClick={() => setPanel('people')}><PhoneCall size={14} /> Ring someone</button>
      </div>
    </div>
  );

  let main;
  if (presenterId != null && (presenting || peers[presenterId]?.stream)) {
    const stageStream = presenting ? screenStream : peers[presenterId]?.stream;
    main = (
      <div className="vc-stagewrap">
        <div className="vc-stage">
          <StageTile
            stream={stageStream}
            register={registerVideo}
            label={presenting ? 'You are presenting. Everyone sees your screen, and drawings appear here.' : `${presenterName} is presenting`}
            strokes={strokes} drawing={drawing} pen={pen} onDraw={onDraw}
            toolbar={(
              <AnnotationToolbar drawing={drawing} onToggle={() => setDrawing(d => !d)} pen={pen} onPen={setPen}
                canUndo={strokes.some(s => s.key.startsWith(`${myId}:`))} onUndo={undoDrawing}
                canClear={strokes.length > 0} onClear={clearAllDrawings} />
            )}
          />
        </div>
        <div className="vc-strip">{meTile}{participants.map(peerTile)}</div>
      </div>
    );
  } else if (layout === 'speaker' && participants.length > 0) {
    const mainId = participants.includes(focusId) ? focusId : participants[0];
    main = (
      <div className="vc-stagewrap">
        <div className="vc-stage">{peerTile(mainId)}</div>
        <div className="vc-strip">{meTile}{participants.filter(p => p !== mainId).map(peerTile)}</div>
      </div>
    );
  } else {
    const count = participants.length + 1 + (participants.length === 0 ? 1 : 0);
    const cols = narrow ? (count <= 2 ? 1 : 2) : count <= 1 ? 1 : count <= 4 ? 2 : count <= 9 ? 3 : 4;
    const rows = Math.ceil(count / cols);
    main = (
      <div className="vc-grid" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>
        {meTile}
        {participants.map(peerTile)}
        {participants.length === 0 && waitingTile}
      </div>
    );
  }

  const inCall = new Set([myId, ...participants]);
  const ringable = (colleagues || []).filter(c => !inCall.has(c.id));
  const personName = c => [c.first_name, c.last_name].filter(Boolean).join(' ') || 'Teammate';

  return (
    <div style={{ background: UI.page, height: '100vh', display: 'flex', color: UI.text, overflow: 'hidden' }} data-call-room>
      <style>{CSS}</style>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', position: 'relative' }}>
        <header className="vc-top">
          <h1 className="vc-title" title={callTitle}>{callTitle}</h1>
          <span className="vc-pill" style={{ fontVariantNumeric: 'tabular-nums' }} aria-label="Call length">{formatDuration(callDuration)}</span>
          {anyRecording && (
            <span className="vc-pill" data-recording-pill style={{ background: 'rgba(198,40,40,0.18)' }}>
              <CircleDot size={13} color="#EF9A9A" />
              {recording
                ? (recorders.length ? `You and ${namesText(recorders)} are recording` : 'You are recording')
                : `${namesText(recorders)} ${recorders.length === 1 ? 'is' : 'are'} recording`}
            </span>
          )}
          {captionsOn && (
            <span className="vc-pill" data-captions-pill>
              <Captions size={13} color={UI.soft} /> Captions on
              <button type="button" onClick={() => setPanel('transcript')} style={{ color: UI.soft, textDecoration: 'underline' }}>Transcript</button>
            </span>
          )}
          {reconnecting && <span className="vc-pill" style={{ color: UI.soft }}><LoadingSpinner size={12} /> Reconnecting</span>}
          <span style={{ flex: 1 }} />
          <button type="button" className="vc-btn vc-btn-ghost" onClick={copyRoomLink} style={{ padding: '7px 12px' }} title="Copy the link to this call">
            {copied ? <><CheckCheck size={14} /> Copied</> : <><Copy size={14} /> Copy link</>}
          </button>
        </header>

        <main style={{ flex: 1, minHeight: 0, display: 'flex', position: 'relative' }}>
          {main}
          {captionsOn && liveCaptions.length > 0 && (
            <div aria-live="polite" data-captions style={{ position: 'absolute', left: '50%', bottom: 52, transform: 'translateX(-50%)', width: 'min(720px, calc(100% - 32px))', background: 'rgba(0,0,0,0.72)', borderRadius: 10, padding: '10px 14px', zIndex: 6, pointerEvents: 'none' }}>
              {liveCaptions.map(([id, l]) => (
                <p key={id} style={{ margin: '2px 0', fontSize: 16, lineHeight: 1.45, color: '#fff' }}>
                  <strong style={{ color: UI.soft, fontWeight: 700 }}>{l.name}:</strong> {l.text}
                </p>
              ))}
            </div>
          )}
        </main>

        <footer className="vc-bar" role="toolbar" aria-label="Call controls">
          <Control label={!hasMic ? 'Add mic' : audioOn ? 'Mute' : 'Unmute'} tone={hasMic && !audioOn ? 'danger' : 'plain'} onClick={toggleAudio} data-call-mic>
            {hasMic && audioOn ? <Mic size={18} /> : <MicOff size={18} />}
          </Control>
          <Control label={videoOn && hasCam ? 'Stop video' : 'Start video'} tone={!(videoOn && hasCam) ? 'danger' : 'plain'} onClick={toggleVideo} data-call-camera>
            {videoOn && hasCam ? <Video size={18} /> : <VideoOff size={18} />}
          </Control>
          <Control label={presenting ? 'Stop sharing' : 'Share screen'} tone={presenting ? 'active' : 'plain'} onClick={presenting ? () => stopShare() : startShare} data-call-share>
            {presenting ? <ScreenShareOff size={18} /> : <ScreenShare size={18} />}
          </Control>
          <Control label={handRaised ? 'Lower hand' : 'Raise hand'} tone={handRaised ? 'active' : 'plain'} onClick={toggleHand} data-call-hand>
            <Hand size={18} />
          </Control>
          <Control label="Captions" tone={captionsOn ? 'active' : 'plain'} onClick={toggleCaptions} aria-pressed={captionsOn} data-call-captions>
            <Captions size={18} />
          </Control>
          <Control label={recording ? 'Stop recording' : 'Record'} tone={recording ? 'danger' : 'plain'} onClick={recording ? stopRecording : startRecording} data-call-record>
            <CircleDot size={18} />
          </Control>
          <span className="vc-sep" aria-hidden />
          <Control label={layout === 'grid' ? 'Speaker view' : 'Grid view'} onClick={() => setLayout(l => (l === 'grid' ? 'speaker' : 'grid'))} disabled={presenterId != null || participants.length === 0} data-call-layout>
            {layout === 'grid' ? <UserRound size={18} /> : <LayoutGrid size={18} />}
          </Control>
          <Control label="People" tone={panel === 'people' ? 'active' : 'plain'} onClick={() => openPanel('people')} badge={participants.length + 1} data-call-people>
            <Users size={18} />
          </Control>
          <Control label="Chat" tone={panel === 'chat' ? 'active' : 'plain'} onClick={() => openPanel('chat')} badge={unread} data-call-chat>
            <MessageSquare size={18} />
          </Control>
          <span className="vc-sep" aria-hidden />
          <Control label="Leave" tone="danger" onClick={handleLeave} data-call-leave>
            <PhoneOff size={18} />
          </Control>
        </footer>
      </div>

      {panel && (
        <aside className="vc-panel" aria-label="Call side panel" data-call-panel={panel}>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <div className="vc-tabs" role="tablist" style={{ flex: 1 }}>
              <button type="button" role="tab" className="vc-tab" aria-selected={panel === 'chat'} onClick={() => { setPanel('chat'); setUnread(0); }}>Chat{unread ? ` (${unread})` : ''}</button>
              <button type="button" role="tab" className="vc-tab" aria-selected={panel === 'people'} onClick={() => setPanel('people')}>People ({participants.length + 1})</button>
              <button type="button" role="tab" className="vc-tab" aria-selected={panel === 'transcript'} onClick={() => setPanel('transcript')}>Transcript</button>
            </div>
            <button type="button" onClick={() => setPanel(null)} aria-label="Close panel" style={{ background: 'none', border: 'none', cursor: 'pointer', color: UI.muted, display: 'flex', padding: 12 }}><X size={18} /></button>
          </div>

          {panel === 'chat' && (
            <>
              <div style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {chatMessages.length === 0 && (
                  <p style={{ fontSize: 13, color: UI.faint, textAlign: 'center', marginTop: 40, lineHeight: 1.5 }}>Messages here are seen by everyone in the call, and aren't kept after it ends.</p>
                )}
                {chatMessages.map(msg => {
                  const mine = msg.user === myId;
                  return (
                    <div key={msg.id} style={{ background: mine ? 'rgba(25,118,210,0.28)' : UI.raised, borderRadius: 10, padding: '8px 10px', maxWidth: '85%', alignSelf: mine ? 'flex-end' : 'flex-start' }}>
                      {!mine && <p style={{ fontSize: 11, fontWeight: 700, color: UI.soft, margin: '0 0 2px' }}>{msg.name}</p>}
                      <p style={{ fontSize: 13, color: '#fff', margin: 0, wordBreak: 'break-word', whiteSpace: 'pre-wrap' }}>{msg.content}</p>
                      <p style={{ fontSize: 10, color: UI.faint, margin: '4px 0 0', textAlign: mine ? 'right' : 'left' }}>{msg.time}</p>
                    </div>
                  );
                })}
                <div ref={chatEndRef} />
              </div>
              <form onSubmit={(e) => { e.preventDefault(); sendChat(); }} style={{ padding: '10px 12px', borderTop: `1px solid ${UI.line}`, display: 'flex', gap: 8 }}>
                <input type="text" value={chatInput} onChange={e => setChatInput(e.target.value)} maxLength={2000} placeholder="Message everyone" aria-label="Message everyone in the call"
                  style={{ flex: 1, padding: '9px 12px', borderRadius: 10, border: `1px solid ${UI.line}`, background: 'rgba(255,255,255,0.06)', color: '#fff', fontSize: 13, outline: 'none', fontFamily: 'inherit' }} />
                <button type="submit" className="vc-btn vc-btn-primary" disabled={!chatInput.trim()}>Send</button>
              </form>
            </>
          )}

          {panel === 'people' && (
            <div style={{ flex: 1, overflowY: 'auto', padding: 12 }}>
              <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.06em', textTransform: 'uppercase', color: UI.faint, margin: '4px 4px 8px' }}>In this call</p>
              {[myId, ...participants].map(pid => {
                const me = pid === myId;
                const p = me ? { audio: audioOn && hasMic, video: videoOn && hasCam, handRaised } : (peers[pid] || {});
                const nm = me ? `${myName} (You)` : (names[pid] || 'Guest');
                const tags = [
                  pid === presenterId && 'Presenting',
                  (me ? recording : !!recordingBy[pid]) && 'Recording',
                  p.handRaised && 'Hand raised',
                ].filter(Boolean);
                return (
                  <div key={pid} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 6px', borderRadius: 8 }}>
                    <div style={{ width: 32, height: 32, borderRadius: '50%', background: UI.brandDark, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, flex: 'none', boxShadow: speaking.has(String(pid)) ? `0 0 0 2px ${UI.brandLight}` : 'none' }}>
                      {nm.charAt(0).toUpperCase()}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ fontSize: 13, fontWeight: 600, margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nm}</p>
                      {tags.length > 0 && <p style={{ fontSize: 11, color: UI.soft, margin: 0 }}>{tags.join(' \u00b7 ')}</p>}
                    </div>
                    {p.audio === false ? <MicOff size={15} color="#EF9A9A" aria-label="Microphone off" /> : <Mic size={15} color={UI.muted} aria-label="Microphone on" />}
                    {p.video === false ? <VideoOff size={15} color={UI.faint} aria-label="Camera off" /> : <Video size={15} color={UI.muted} aria-label="Camera on" />}
                  </div>
                );
              })}

              <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.06em', textTransform: 'uppercase', color: UI.faint, margin: '18px 4px 8px' }}>Ring someone in</p>
              {colleagues === null && <div style={{ padding: 12, display: 'flex', justifyContent: 'center' }}><LoadingSpinner size={16} /></div>}
              {colleagues !== null && ringable.length === 0 && (
                <p style={{ fontSize: 13, color: UI.faint, margin: '0 4px 10px', lineHeight: 1.5 }}>Nobody else from your workspaces is online right now. Send them the link instead.</p>
              )}
              {ringable.map(c => (
                <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 6px' }} data-ring-row>
                  <div style={{ width: 30, height: 30, borderRadius: '50%', background: UI.raised, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, flex: 'none' }}>{personName(c).charAt(0).toUpperCase()}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: 13, fontWeight: 600, margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{personName(c)}</p>
                    {c.status_text && <p style={{ fontSize: 11, color: UI.faint, margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.status_text}</p>}
                  </div>
                  <button type="button" className="vc-btn vc-btn-ghost" style={{ padding: '6px 10px', fontSize: 12 }} disabled={rung.has(c.id)} onClick={() => ring(c)}>
                    <PhoneCall size={13} /> {rung.has(c.id) ? 'Rung' : 'Ring'}
                  </button>
                </div>
              ))}
              <button type="button" className="vc-btn vc-btn-ghost" onClick={copyRoomLink} style={{ width: '100%', marginTop: 12 }}>
                {copied ? <><CheckCheck size={14} /> Link copied</> : <><Copy size={14} /> Copy the link to this call</>}
              </button>
            </div>
          )}

          {panel === 'transcript' && (
            <>
              <div style={{ padding: '10px 14px', borderBottom: `1px solid ${UI.line}`, display: 'flex', alignItems: 'center', gap: 8 }}>
                <p style={{ flex: 1, fontSize: 12, color: UI.muted, margin: 0, lineHeight: 1.5 }}>
                  {captionsOn ? 'Captions are on. What people say is written here.' : 'Turn on captions to write down what people say.'}
                </p>
                <button type="button" className="vc-btn vc-btn-ghost" style={{ padding: '6px 10px', fontSize: 12 }} onClick={downloadTranscript} disabled={!transcript.length} data-transcript-download>
                  <Download size={13} /> Save
                </button>
              </div>
              <div style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                {!captionsOn && (
                  <button type="button" className="vc-btn vc-btn-primary" onClick={toggleCaptions} style={{ alignSelf: 'center', marginTop: 20 }}><Captions size={15} /> Turn on captions</button>
                )}
                {captionsOn && !captionsSupported && (
                  <p style={{ fontSize: 12, color: UI.soft, margin: 0, lineHeight: 1.5 }}>This browser can't turn your own speech into text, so your words won't appear. Chrome and Edge can.</p>
                )}
                {transcript.map(l => (
                  <div key={l.id}>
                    <p style={{ fontSize: 11, color: UI.faint, margin: 0 }}><strong style={{ color: UI.soft }}>{l.name}</strong> {clock(l.at)}</p>
                    <p style={{ fontSize: 13, margin: '2px 0 0', lineHeight: 1.5 }}>{l.text}</p>
                  </div>
                ))}
                <p style={{ fontSize: 11, color: UI.faint, margin: 'auto 0 0', lineHeight: 1.5 }}>
                  The transcript stays in this browser. Save it before you leave. Each person's browser makes the captions for their own voice; Chrome and Edge send that audio to their speech service.
                </p>
              </div>
            </>
          )}
        </aside>
      )}
    </div>
  );
}
