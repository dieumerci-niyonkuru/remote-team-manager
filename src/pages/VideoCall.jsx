import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import * as tokens from '../styles/tokens';
import { useStore } from '../store';
import api, { calls, unwrapData } from '../services/api';
import toast from 'react-hot-toast';
import { getT } from '../i18n';
import { Video, VideoOff, Mic, MicOff, PhoneOff, Hand, MessageSquare, Users, X, Monitor, MonitorOff, Grid, Maximize2, Clock, Copy, CheckCheck } from 'lucide-react';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { pageBeforeCall } from '../utils/callReturn';

const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }];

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
    if (store.rang.length) toast(`Ringing ${namesText(store.rang.map(m => m.name))}\u2026`, { id: 'call-ringing' });
    if (store.quiet.length) {
      const [first] = store.quiet;
      const why = store.quiet.length === 1
        ? (NO_RING[first.reason] || (who => `${who} can't be rung right now.`))(first.name || 'They')
        : `${namesText(store.quiet.map(m => m.name))} didn't get a ring because of their call settings.`;
      toast(`${why} The link is waiting in their notifications.`, { id: 'call-quiet', duration: 8000 });
    }
    store.rang = [];
    store.quiet = [];
  }, 600);
}

function VideoTile({ stream, name, isLocal, audioOff, videoOff, handRaised }) {
  const videoRef = useRef(null);
  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div style={{ background: '#1a1a2e', borderRadius: 8, position: 'relative', overflow: 'hidden', width: '100%', height: '100%', minHeight: isLocal ? 0 : 200 }}>
      {stream && !videoOff ? (
        <video ref={videoRef} autoPlay muted={isLocal} playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      ) : (
        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'var(--bg3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span style={{ fontSize: 22, fontWeight: 700, color: 'var(--text)' }}>{name?.charAt(0)?.toUpperCase() || '?'}</span>
          </div>
        </div>
      )}
      <div style={{ position: 'absolute', bottom: 6, left: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: '#fff', background: 'rgba(0,0,0,0.55)', borderRadius: 4, padding: '2px 6px' }}>{name || 'User'}</span>
      </div>
      <div style={{ position: 'absolute', top: 6, left: 6, display: 'flex', gap: 4 }}>
        {audioOff && <div style={{ background: 'var(--danger)', borderRadius: 4, padding: '2px 5px', display: 'flex' }}><MicOff size={10} color="#fff" /></div>}
        {videoOff && <div style={{ background: 'var(--danger)', borderRadius: 4, padding: '2px 5px', display: 'flex' }}><VideoOff size={10} color="#fff" /></div>}
      </div>
      {handRaised && (
        <div style={{ position: 'absolute', top: 6, right: 6, background: 'rgba(234,179,8,0.9)', borderRadius: 6, padding: '3px 6px', display: 'flex', alignItems: 'center' }}>
          <Hand size={14} color="#fff" />
        </div>
      )}
    </div>
  );
}

export default function VideoCall() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const invitedUserIds = location.state?.invite || [];
  const ringNotesRef = useRef({ rang: [], quiet: [], timer: null });
  const invitesSentRef = useRef(false);
  const { user, lang = 'en' } = useStore();
  const t = getT(lang || 'en');

  const [joined, setJoined] = useState(false);
  const [starting, setStarting] = useState(false);
  const [videoOn, setVideoOn] = useState(true);
  const [audioOn, setAudioOn] = useState(true);
  const [handRaised, setHandRaised] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [showParticipants, setShowParticipants] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [layout, setLayout] = useState('grid');
  const [callDuration, setCallDuration] = useState(0);
  const [copied, setCopied] = useState(false);
  const screenStreamRef = useRef(null);
  const callTimerRef = useRef(null);

  const localStreamRef = useRef(null);
  const remoteStreamsRef = useRef({});
  const [remoteStreams, setRemoteStreams] = useState({});
  // Mirrors localStreamRef in state: a ref alone never triggers the re-render
  // the self-view tile needs once the camera finishes opening.
  const [localStream, setLocalStream] = useState(null);
  const pcRef = useRef({});
  const wsRef = useRef(null);
  const chatEndRef = useRef(null);

  const participantNamesRef = useRef({});
  const [participantNames, setParticipantNames] = useState({});
  const intentionalLeaveRef = useRef(false);
  const reconnectAttemptRef = useRef(0);
  const reconnectTimerRef = useRef(null);
  const heartbeatRef = useRef(null);

  const sendWs = useCallback((data) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(data));
    }
  }, []);

  const toggleAudio = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach(t => { t.enabled = !audioOn; });
    }
    setAudioOn(prev => !prev);
  }, [audioOn]);

  const toggleVideo = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach(t => { t.enabled = !videoOn; });
    }
    setVideoOn(prev => !prev);
  }, [videoOn]);

  const toggleHand = useCallback(() => {
    const next = !handRaised;
    setHandRaised(next);
    sendWs({ type: 'raise_hand', user: user?.id });
  }, [handRaised, sendWs, user?.id]);

  const toggleScreenShare = useCallback(async () => {
    if (screenSharing) {
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach(t => t.stop());
        screenStreamRef.current = null;
      }
      if (localStreamRef.current) {
        Object.values(pcRef.current).forEach(pc => {
          const sender = pc.getSenders().find(s => s.track?.kind === 'video');
          const videoTrack = localStreamRef.current.getVideoTracks()[0];
          if (sender && videoTrack) sender.replaceTrack(videoTrack);
        });
      }
      setScreenSharing(false);
    } else {
      try {
        const screen = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
        screenStreamRef.current = screen;
        const screenTrack = screen.getVideoTracks()[0];
        Object.values(pcRef.current).forEach(pc => {
          const sender = pc.getSenders().find(s => s.track?.kind === 'video');
          if (sender) sender.replaceTrack(screenTrack);
        });
        screenTrack.onended = () => {
          // Fires when the user stops sharing via the browser's native control, not our
          // button — call toggleScreenShare() here would close over a stale screenSharing
          // value and re-request getDisplayMedia instead of cleaning up, so inline the stop.
          screenStreamRef.current = null;
          if (localStreamRef.current) {
            Object.values(pcRef.current).forEach(pc => {
              const sender = pc.getSenders().find(s => s.track?.kind === 'video');
              const videoTrack = localStreamRef.current.getVideoTracks()[0];
              if (sender && videoTrack) sender.replaceTrack(videoTrack);
            });
          }
          setScreenSharing(false);
        };
        setScreenSharing(true);
      } catch {
        toast.error('Screen sharing cancelled');
      }
    }
  }, [screenSharing]);

  const formatDuration = (secs) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return h > 0
      ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
      : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const copyRoomLink = useCallback(() => {
    navigator.clipboard.writeText(`${window.location.origin}/call/${roomId}`).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => {});
  }, [roomId]);

  const sendChat = useCallback(() => {
    const text = chatInput.trim();
    if (!text) return;
    sendWs({ type: 'chat_message', content: text, user: user?.id });
    setChatMessages(prev => [...prev, { id: Date.now(), user: user?.id, name: user?.first_name || user?.username || 'You', content: text, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }]);
    setChatInput('');
  }, [chatInput, sendWs, user?.id, user?.first_name, user?.username]);

  const handleLeave = useCallback(() => {
    intentionalLeaveRef.current = true;
    if (callTimerRef.current) { clearInterval(callTimerRef.current); callTimerRef.current = null; }
    setCallDuration(0);
    if (screenStreamRef.current) { screenStreamRef.current.getTracks().forEach(t => t.stop()); screenStreamRef.current = null; }
    setScreenSharing(false);
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (heartbeatRef.current) {
      clearInterval(heartbeatRef.current);
      heartbeatRef.current = null;
    }
    Object.values(pcRef.current).forEach(pc => pc.close());
    pcRef.current = {};
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(t => t.stop());
      localStreamRef.current = null;
    }
    setLocalStream(null);
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    remoteStreamsRef.current = {};
    setRemoteStreams({});
    setParticipants([]);
    setHandRaised(false);
    setReconnecting(false);
    setJoined(false);
    // Back to where you started or joined the call (the chat, a DM...),
    // replacing the call in the history so Back doesn't reopen it.
    navigate(pageBeforeCall(location.state), { replace: true });
  }, [navigate, location.state]);

  useEffect(() => {
    if (!joined) return;

    intentionalLeaveRef.current = false;
    reconnectAttemptRef.current = 0;
    let unmounted = false;

    const setup = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        if (unmounted) { stream.getTracks().forEach(t => t.stop()); return; }
        localStreamRef.current = stream;
        setLocalStream(stream);
        setVideoOn(true);
        setAudioOn(true);
      } catch {
        toast.error('Could not access camera/microphone');
        if (!unmounted) setJoined(false);
        return;
      }

      const accessToken = localStorage.getItem('rtm_access');
      const wsProtocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
      // Same host rule as useWebSocket: VITE_WS_HOST when the site can't pass
      // WebSockets on itself (Netlify), otherwise this page's host.
      const wsHost = import.meta.env.VITE_WS_HOST || window.location.host;
      const wsUrl = `${wsProtocol}://${wsHost}/ws/call/${roomId}/?token=${accessToken}`;

      const startCallTimer = () => {
        if (callTimerRef.current) clearInterval(callTimerRef.current);
        setCallDuration(0);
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
          intentionalLeaveRef.current = false;
          reconnectAttemptRef.current = 0;
          setReconnecting(false);
          Object.values(pcRef.current).forEach(pc => pc.close());
          pcRef.current = {};
          remoteStreamsRef.current = {};
          setRemoteStreams({});
          setParticipants([]);
          setParticipantNames({});
          participantNamesRef.current = {};
          sendWs({ type: 'join', user: user?.id });
          if (!invitesSentRef.current && invitedUserIds.length > 0) {
            invitesSentRef.current = true;
            invitedUserIds.forEach(targetId => sendWs({ type: 'call_invite', target_user_id: targetId }));
          }
          startCallTimer();
          if (heartbeatRef.current) clearInterval(heartbeatRef.current);
          heartbeatRef.current = setInterval(() => {
            sendWs({ type: 'heartbeat' });
          }, 25000);
        };

        ws.onmessage = async (evt) => {
          let msg;
          try { msg = JSON.parse(evt.data); } catch { return; }

          if (msg.type === 'call_invite_result') { collectRingResult(ringNotesRef.current, msg); return; }
          if (msg.user == null || msg.user === user?.id) return;

          if (msg.type === 'user_joined') {
            const peerId = msg.user;
            if (!participantNamesRef.current[peerId]) {
              participantNamesRef.current[peerId] = msg.name || `User ${peerId}`;
              setParticipantNames({ ...participantNamesRef.current });
            }
            setParticipants(prev => prev.includes(peerId) ? prev : [...prev, peerId]);
            await createPeerConnection(peerId, true);
          } else if (msg.type === 'user_left') {
            const peerId = msg.user;
            if (pcRef.current[peerId]) { pcRef.current[peerId].close(); delete pcRef.current[peerId]; }
            delete remoteStreamsRef.current[peerId];
            delete participantNamesRef.current[peerId];
            setRemoteStreams({ ...remoteStreamsRef.current });
            setParticipantNames({ ...participantNamesRef.current });
            setParticipants(prev => prev.filter(p => p !== peerId));
          } else if (msg.type === 'offer') {
            const peerId = msg.user;
            if (!participantNamesRef.current[peerId]) {
              participantNamesRef.current[peerId] = msg.name || `User ${peerId}`;
              setParticipantNames({ ...participantNamesRef.current });
            }
            setParticipants(prev => prev.includes(peerId) ? prev : [...prev, peerId]);
            await handleOffer(peerId, msg.offer, msg.name);
          } else if (msg.type === 'answer') {
            const peerId = msg.user;
            const pc = pcRef.current[peerId];
            if (pc) await pc.setRemoteDescription(new RTCSessionDescription(msg.answer));
          } else if (msg.type === 'ice_candidate') {
            const peerId = msg.user;
            const pc = pcRef.current[peerId];
            if (pc && msg.candidate) {
              await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
            }
          } else if (msg.type === 'raise_hand') {
            const peerId = msg.user;
            setRemoteStreams(prev => {
              const updated = { ...prev };
              if (updated[peerId]) {
                updated[peerId] = { ...updated[peerId], handRaised: !updated[peerId].handRaised };
              }
              return updated;
            });
          } else if (msg.type === 'chat_message') {
            const peerId = msg.user;
            const name = participantNamesRef.current[peerId] || `User ${peerId}`;
            setChatMessages(prev => [...prev, { id: Date.now() + Math.random(), user: peerId, name, content: msg.content, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }]);
          } else if (msg.type === 'participant_info') {
            const peerId = msg.user;
            if (msg.name) {
              participantNamesRef.current[peerId] = msg.name;
              setParticipantNames({ ...participantNamesRef.current });
            }
          }
        };

        ws.onclose = () => {
          if (heartbeatRef.current) { clearInterval(heartbeatRef.current); heartbeatRef.current = null; }
          if (intentionalLeaveRef.current || unmounted) return;
          const attempt = reconnectAttemptRef.current;
          if (attempt >= 3) {
            setReconnecting(false);
            if (!callTimerRef.current) startCallTimer();
            return;
          }
          const delay = Math.min(1000 * 2 ** attempt, 10000);
          reconnectAttemptRef.current = attempt + 1;
          setReconnecting(true);
          reconnectTimerRef.current = setTimeout(() => {
            if (!unmounted && !intentionalLeaveRef.current) {
              connectWebSocket();
            }
          }, delay);
        };

        ws.onerror = () => {
          if (!callTimerRef.current) startCallTimer();
        };

        return ws;
      };

      connectWebSocket();
    };

    const createPeerConnection = async (peerId, initiator) => {
      if (pcRef.current[peerId]) return pcRef.current[peerId];

      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      pcRef.current[peerId] = pc;

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach(track => {
          pc.addTrack(track, localStreamRef.current);
        });
      }

      pc.onicecandidate = (e) => {
        if (e.candidate) {
          sendWs({ type: 'ice_candidate', user: user?.id, to: peerId, candidate: e.candidate.toJSON() });
        }
      };

      pc.ontrack = (e) => {
        remoteStreamsRef.current[peerId] = { ...remoteStreamsRef.current[peerId], stream: e.streams[0] };
        setRemoteStreams({ ...remoteStreamsRef.current });
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
          pc.close();
          delete pcRef.current[peerId];
          delete remoteStreamsRef.current[peerId];
          setRemoteStreams({ ...remoteStreamsRef.current });
        }
      };

      if (initiator) {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        sendWs({ type: 'offer', user: user?.id, to: peerId, offer: pc.localDescription.toJSON(), name: user?.first_name || user?.username });
      }

      return pc;
    };

    const handleOffer = async (peerId, offer, name) => {
      const pc = await createPeerConnection(peerId, false);
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      sendWs({ type: 'answer', user: user?.id, to: peerId, answer: pc.localDescription.toJSON(), name: user?.first_name || user?.username });
    };

    setup();

    return () => {
      unmounted = true;
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (heartbeatRef.current) {
        clearInterval(heartbeatRef.current);
        heartbeatRef.current = null;
      }
      if (callTimerRef.current) {
        clearInterval(callTimerRef.current);
        callTimerRef.current = null;
      }
      Object.values(pcRef.current).forEach(pc => pc.close());
      pcRef.current = {};
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach(t => t.stop());
        localStreamRef.current = null;
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      remoteStreamsRef.current = {};
    };
  }, [joined, roomId, user?.id, user?.first_name, user?.username, sendWs, handleLeave]);

  useEffect(() => {
    if (chatEndRef.current) chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  const previewRef = useRef(null);
  const previewStreamRef = useRef(null);

  useEffect(() => {
    if (joined) return;
    let cancelled = false;
    navigator.mediaDevices.getUserMedia({ video: true, audio: true }).then(stream => {
      if (cancelled) { stream.getTracks().forEach(t => t.stop()); return; }
      previewStreamRef.current = stream;
      if (previewRef.current) previewRef.current.srcObject = stream;
    }).catch(() => {});
    return () => {
      cancelled = true;
      if (previewStreamRef.current) {
        previewStreamRef.current.getTracks().forEach(t => t.stop());
        previewStreamRef.current = null;
      }
    };
  }, [joined]);

  useEffect(() => {
    if (!joined) return;
    if (previewStreamRef.current) {
      previewStreamRef.current.getTracks().forEach(t => t.stop());
      previewStreamRef.current = null;
    }
  }, [joined]);

  if (!joined) {
    return (
      <div style={{ background: '#0f172a', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24, maxWidth: 540, width: '100%' }}>
          {/* Camera preview */}
          <div style={{ width: '100%', maxWidth: 480, aspectRatio: '16/9', background: '#1e293b', borderRadius: 16, overflow: 'hidden', position: 'relative', border: '1px solid rgba(255,255,255,0.08)' }}>
            <video ref={previewRef} autoPlay muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover', display: videoOn ? 'block' : 'none' }} />
            {!videoOn && (
              <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                <div style={{ width: 72, height: 72, borderRadius: '50%', background: 'rgba(25,118,210,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <span style={{ fontSize: 28, fontWeight: 800, color: '#1976D2' }}>{(user?.first_name || user?.username || 'U').charAt(0).toUpperCase()}</span>
                </div>
                <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)' }}>Camera is off</span>
              </div>
            )}
            <div style={{ position: 'absolute', bottom: 12, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 8 }}>
              <button onClick={() => {
                if (previewStreamRef.current) previewStreamRef.current.getVideoTracks().forEach(t => { t.enabled = !videoOn; });
                setVideoOn(v => !v);
              }}
                style={{ width: 44, height: 44, borderRadius: 12, background: videoOn ? 'rgba(255,255,255,0.1)' : '#ef4444', backdropFilter: 'blur(8px)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#fff', transition: 'all 0.15s' }}>
                {videoOn ? <Video size={18} /> : <VideoOff size={18} />}
              </button>
              <button onClick={() => {
                if (previewStreamRef.current) previewStreamRef.current.getAudioTracks().forEach(t => { t.enabled = !audioOn; });
                setAudioOn(a => !a);
              }}
                style={{ width: 44, height: 44, borderRadius: 12, background: audioOn ? 'rgba(255,255,255,0.1)' : '#ef4444', backdropFilter: 'blur(8px)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#fff', transition: 'all 0.15s' }}>
                {audioOn ? <Mic size={18} /> : <MicOff size={18} />}
              </button>
            </div>
          </div>

          {/* Info + join button */}
          <div style={{ textAlign: 'center' }}>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: '#fff', margin: '0 0 6px' }}>Ready to join?</h2>
            <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)', margin: 0 }}>Room: <span style={{ fontFamily: 'monospace', color: 'rgba(255,255,255,0.7)' }}>{roomId}</span></p>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <button onClick={() => { setStarting(true); setJoined(true); }}
              disabled={starting}
              style={{ padding: '12px 32px', borderRadius: 12, background: '#1976D2', color: '#fff', border: 'none', fontWeight: 700, fontSize: 15, cursor: starting ? 'wait' : 'pointer', display: 'flex', alignItems: 'center', gap: 8, fontFamily: 'inherit', boxShadow: '0 4px 16px rgba(25,118,210,0.4)', transition: 'all 0.15s' }}>
              {starting ? <LoadingSpinner size={16} /> : <><Video size={16} /> Join now</>}
            </button>
            <button onClick={copyRoomLink}
              style={{ padding: '12px 20px', borderRadius: 12, background: 'rgba(255,255,255,0.08)', color: copied ? '#10b981' : 'rgba(255,255,255,0.7)', border: '1px solid rgba(255,255,255,0.1)', fontWeight: 600, fontSize: 13, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, fontFamily: 'inherit', transition: 'all 0.15s' }}>
              {copied ? <><CheckCheck size={14} /> Copied!</> : <><Copy size={14} /> Copy link</>}
            </button>
            <button type="button" onClick={() => navigate(pageBeforeCall(location.state), { replace: true })} data-call-back
              style={{ padding: '12px 18px', borderRadius: 12, background: 'transparent', color: 'rgba(255,255,255,0.7)', border: '1px solid rgba(255,255,255,0.1)', fontWeight: 600, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit' }}>
              Not now
            </button>
          </div>
          <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', margin: 0 }}>
            {user?.first_name || user?.username || 'You'} &middot; {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>
      </div>
    );
  }

  const allParticipants = [user?.id, ...participants];
  const localUserId = user?.id;

  return (
    <div style={{ background: 'var(--bg)', minHeight: '100vh', position: 'relative', display: 'flex' }}>
      <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
        {/* Call timer */}
        <div style={{ position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)', zIndex: 20, display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(0,0,0,0.6)', borderRadius: 8, padding: '4px 12px' }}>
          <Clock size={12} style={{ color: '#ef4444' }} />
          <span style={{ fontSize: 12, fontWeight: 700, color: '#fff', fontVariantNumeric: 'tabular-nums' }}>{formatDuration(callDuration)}</span>
          {screenSharing && <span style={{ fontSize: 9, fontWeight: 700, color: '#10b981', background: 'rgba(16,185,129,0.2)', padding: '1px 6px', borderRadius: 4 }}>Sharing Screen</span>}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: layout === 'speaker' && participants.length > 0 ? '1fr' : participants.length <= 1 ? '1fr' : participants.length <= 4 ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)', gap: 4, padding: 4, height: 'calc(100vh - 64px)' }}>
          {localUserId && (
            <VideoTile
              stream={localStream}
              name={`${user?.first_name || user?.username || 'You'} (You)`}
              isLocal
              audioOff={!audioOn}
              videoOff={!videoOn}
              handRaised={handRaised}
            />
          )}
          {participants.map(pid => {
            const rd = remoteStreams[pid] || {};
            return (
              <VideoTile
                key={pid}
                stream={rd.stream}
                name={participantNames[pid] || `User ${pid}`}
                audioOff={false}
                videoOff={!rd.stream}
                handRaised={!!rd.handRaised}
              />
            );
          })}
          {participants.length === 0 && (
            <div style={{ background: '#1a1a2e', borderRadius: 8, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
              <Users size={32} style={{ color: 'rgba(255,255,255,0.3)' }} />
              <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)', marginTop: 8 }}>Waiting for others to join...</p>
            </div>
          )}
        </div>

        <div style={{ position: 'absolute', bottom: 16, right: 16, width: 160, height: 120, borderRadius: 8, overflow: 'hidden', border: '2px solid rgba(255,255,255,0.15)', boxShadow: '0 4px 16px rgba(0,0,0,0.4)', zIndex: 10 }}>
          <VideoTile
            stream={localStream}
            name="You"
            isLocal
            audioOff={!audioOn}
            videoOff={!videoOn}
            handRaised={handRaised}
          />
        </div>

        <div style={{ position: 'fixed', bottom: 16, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 8, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: '8px 16px', boxShadow: '0 8px 32px rgba(0,0,0,0.3)', zIndex: 50, alignItems: 'center' }}>
          {reconnecting && (
            <div style={{ fontSize: 12, color: '#eab308', fontWeight: 600, marginRight: 4, whiteSpace: 'nowrap' }}>Reconnecting...</div>
          )}
          <button onClick={toggleAudio}
            style={{ width: 40, height: 40, borderRadius: 10, background: audioOn ? 'var(--bg3)' : 'var(--danger)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: audioOn ? 'var(--text)' : '#fff' }}>
            {audioOn ? <Mic size={16} /> : <MicOff size={16} />}
          </button>
          <button onClick={toggleVideo}
            style={{ width: 40, height: 40, borderRadius: 10, background: videoOn ? 'var(--bg3)' : 'var(--danger)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: videoOn ? 'var(--text)' : '#fff' }}>
            {videoOn ? <Video size={16} /> : <VideoOff size={16} />}
          </button>
          <button onClick={toggleHand}
            style={{ width: 40, height: 40, borderRadius: 10, background: handRaised ? '#eab308' : 'var(--bg3)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: handRaised ? '#fff' : 'var(--text)' }}>
            <Hand size={16} />
          </button>
          <button onClick={toggleScreenShare}
            style={{ width: 40, height: 40, borderRadius: 10, background: screenSharing ? '#10b981' : 'var(--bg3)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: screenSharing ? '#fff' : 'var(--text)' }}
            title={screenSharing ? 'Stop sharing' : 'Share screen'}>
            {screenSharing ? <MonitorOff size={16} /> : <Monitor size={16} />}
          </button>
          <button onClick={() => setLayout(l => l === 'grid' ? 'speaker' : 'grid')}
            style={{ width: 40, height: 40, borderRadius: 10, background: 'var(--bg3)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text)' }}
            title={layout === 'grid' ? 'Speaker view' : 'Grid view'}>
            {layout === 'grid' ? <Maximize2 size={16} /> : <Grid size={16} />}
          </button>
          <button onClick={copyRoomLink}
            style={{ width: 40, height: 40, borderRadius: 10, background: copied ? '#10b981' : 'var(--bg3)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: copied ? '#fff' : 'var(--text)' }}
            title="Copy invite link">
            {copied ? <CheckCheck size={16} /> : <Copy size={16} />}
          </button>
          <button onClick={() => setChatOpen(prev => !prev)}
            style={{ width: 40, height: 40, borderRadius: 10, background: chatOpen ? 'var(--brand)' : 'var(--bg3)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: chatOpen ? '#fff' : 'var(--text)' }}>
            <MessageSquare size={16} />
          </button>
          <button onClick={() => setShowParticipants(prev => !prev)}
            style={{ width: 40, height: 40, borderRadius: 10, background: showParticipants ? 'var(--brand)' : 'var(--bg3)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: showParticipants ? '#fff' : 'var(--text)', position: 'relative' }}>
            <Users size={16} />
            {participants.length > 0 && (
              <span style={{ position: 'absolute', top: -4, right: -4, background: 'var(--danger)', color: '#fff', fontSize: 10, fontWeight: 700, borderRadius: '50%', width: 16, height: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {participants.length + 1}
              </span>
            )}
          </button>
          <button type="button" onClick={handleLeave} aria-label="Leave call" title="Leave call" data-call-leave
            style={{ width: 40, height: 40, borderRadius: 10, background: 'var(--danger)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#fff' }}>
            <PhoneOff size={16} />
          </button>
        </div>
      </div>

      {showParticipants && (
        <div style={{ position: 'fixed', top: 0, right: chatOpen ? 320 : 0, width: 260, height: '100vh', background: 'var(--bg2)', borderLeft: '1px solid var(--border)', zIndex: 60, display: 'flex', flexDirection: 'column', transition: 'right 0.2s', boxShadow: '-4px 0 16px rgba(0,0,0,0.15)' }}>
          <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Participants ({allParticipants.length})</span>
            <button onClick={() => setShowParticipants(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', display: 'flex' }}><X size={16} /></button>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 8, background: 'var(--bg3)' }}>
              <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--brand-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, color: 'var(--brand)' }}>
                {(user?.first_name || user?.username || 'Y').charAt(0).toUpperCase()}
              </div>
              <div>
                <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', margin: 0 }}>{user?.first_name || user?.username || 'You'} (You)</p>
                {handRaised && <p style={{ fontSize: 11, color: '#eab308', margin: 0, display: 'flex', alignItems: 'center', gap: 3 }}><Hand size={10} /> Hand raised</p>}
              </div>
            </div>
            {participants.map(pid => {
              const rd = remoteStreams[pid] || {};
              return (
                <div key={pid} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 8 }}>
                  <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--bg3)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>
                    {(participantNames[pid] || 'U').charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', margin: 0 }}>{participantNames[pid] || `User ${pid}`}</p>
                    {rd.handRaised && <p style={{ fontSize: 11, color: '#eab308', margin: 0, display: 'flex', alignItems: 'center', gap: 3 }}><Hand size={10} /> Hand raised</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {chatOpen && (
        <div style={{ position: 'fixed', top: 0, right: 0, width: 320, height: '100vh', background: 'var(--bg2)', borderLeft: '1px solid var(--border)', zIndex: 70, display: 'flex', flexDirection: 'column', boxShadow: '-4px 0 16px rgba(0,0,0,0.15)' }}>
          <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>In-Call Chat</span>
            <button onClick={() => setChatOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', display: 'flex' }}><X size={16} /></button>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {chatMessages.length === 0 && (
              <p style={{ fontSize: 13, color: 'var(--text3)', textAlign: 'center', marginTop: 40 }}>No messages yet. Say hello!</p>
            )}
            {chatMessages.map((msg) => (
              <div key={msg.id} style={{ background: msg.user === localUserId ? 'var(--brand-bg)' : 'var(--bg3)', borderRadius: 8, padding: '8px 10px', maxWidth: '85%', alignSelf: msg.user === localUserId ? 'flex-end' : 'flex-start' }}>
                {msg.user !== localUserId && <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--brand)', margin: '0 0 2px' }}>{msg.name}</p>}
                <p style={{ fontSize: 13, color: 'var(--text)', margin: 0, wordBreak: 'break-word' }}>{msg.content}</p>
                <p style={{ fontSize: 10, color: 'var(--text3)', margin: '4px 0 0', textAlign: msg.user === localUserId ? 'right' : 'left' }}>{msg.time}</p>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>
          <div style={{ padding: '10px 12px', borderTop: '1px solid var(--border)', display: 'flex', gap: 8 }}>
            <input
              type="text"
              value={chatInput}
              onChange={e => setChatInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') sendChat(); }}
              placeholder="Type a message..."
              style={{ flex: 1, padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text)', fontSize: 13, outline: 'none' }}
            />
            <button onClick={sendChat}
              disabled={!chatInput.trim()}
              style={{ padding: '8px 14px', borderRadius: 8, background: chatInput.trim() ? 'var(--brand)' : 'var(--bg3)', color: chatInput.trim() ? '#fff' : 'var(--text3)', border: 'none', fontWeight: 600, fontSize: 13, cursor: chatInput.trim() ? 'pointer' : 'default' }}>
              Send
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
