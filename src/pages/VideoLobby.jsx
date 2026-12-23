import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store';
import { calls } from '../services/api';
import { Video, Plus, ArrowRight, Users, Copy, CheckCheck, Clock, Shield, Captions } from 'lucide-react';

// Hard to guess: 12 random letters and numbers from the browser's secure random source.
function generateRoomId() {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const abc = 'abcdefghijkmnpqrstuvwxyz23456789';
  const s = Array.from(bytes, b => abc[b % abc.length]).join('');
  return `room-${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`;
}

export default function VideoLobby() {
  const { user } = useStore();
  const navigate = useNavigate();
  const [joinCode, setJoinCode] = useState('');
  const [newRoomId] = useState(generateRoomId);
  const [copied, setCopied] = useState(false);
  const [recentRooms] = useState(() => {
    try { return JSON.parse(localStorage.getItem('rtm-recent-rooms') || '[]'); } catch { return []; }
  });

  const startNewCall = async () => {
    const rooms = [{ id: newRoomId, time: new Date().toISOString(), name: `Meeting by ${user?.first_name || 'You'}` }, ...recentRooms.slice(0, 4)];
    try { localStorage.setItem('rtm-recent-rooms', JSON.stringify(rooms)); } catch {}
    // Claims the link for you, so people from your workspaces can join it
    // and nobody else can. Joining claims it too, if this fails.
    try { await calls.initiate(newRoomId, []); } catch { /* claimed on joining instead */ }
    navigate(`/call/${newRoomId}`);
  };

  const joinCall = (e) => {
    e.preventDefault();
    const code = joinCode.trim();
    if (!code) return;
    const roomId = code.includes('/call/') ? code.split('/call/').pop() : code;
    navigate(`/call/${roomId}`);
  };

  const copyLink = () => {
    navigator.clipboard.writeText(`${window.location.origin}/call/${newRoomId}`).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => {});
  };

  return (
    <div style={{ padding: '40px 24px', maxWidth: 1120, margin: '0 auto' }}>
      <div style={{ textAlign: 'center', marginBottom: 48 }}>
        <div style={{
          width: 64, height: 64, borderRadius: 16, margin: '0 auto 20px',
          background: 'linear-gradient(135deg, #1976D2, #42A5F5)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 8px 24px rgba(25,118,210,0.3)',
        }}>
          <Video size={28} color="#fff" />
        </div>
        <h1 style={{ fontSize: 28, fontWeight: 800, color: 'var(--text)', margin: '0 0 8px', letterSpacing: '-0.02em' }}>
          Video Meetings
        </h1>
        <p style={{ fontSize: 15, color: 'var(--text3)', margin: 0 }}>
          Start a new call or join an existing meeting
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 24 }}>
        {/* Start New Call */}
        <div style={{
          background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 16,
          padding: 28, display: 'flex', flexDirection: 'column', gap: 20,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 40, height: 40, borderRadius: 10,
              background: 'rgba(25,118,210,0.08)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Plus size={18} color="#1976D2" />
            </div>
            <div>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', margin: 0 }}>New Meeting</h3>
              <p style={{ fontSize: 12, color: 'var(--text3)', margin: 0 }}>Create a room and invite others</p>
            </div>
          </div>

          <div style={{
            padding: '10px 14px', borderRadius: 10,
            background: 'var(--bg3)', border: '1px solid var(--border)',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          }}>
            <span style={{ fontSize: 13, color: 'var(--text2)', fontFamily: 'monospace' }}>{newRoomId}</span>
            <button onClick={copyLink} style={{
              background: 'none', border: 'none', cursor: 'pointer', padding: 4,
              color: copied ? '#1565C0' : 'var(--text3)',
            }}>
              {copied ? <CheckCheck size={14} /> : <Copy size={14} />}
            </button>
          </div>

          <button onClick={startNewCall} style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            padding: '12px 24px', borderRadius: 10,
            background: 'linear-gradient(135deg, #1976D2, #2196F3)',
            color: '#fff', border: 'none', cursor: 'pointer',
            fontSize: 14, fontWeight: 700, fontFamily: 'inherit',
            boxShadow: '0 4px 14px rgba(25,118,210,0.3)',
            transition: '0.2s',
          }}>
            <Video size={16} />
            Start Meeting
          </button>
        </div>

        {/* Join Existing Call */}
        <div style={{
          background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 16,
          padding: 28, display: 'flex', flexDirection: 'column', gap: 20,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 40, height: 40, borderRadius: 10,
              background: 'rgba(25,118,210,0.08)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Users size={18} color="#1976D2" />
            </div>
            <div>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', margin: 0 }}>Join Meeting</h3>
              <p style={{ fontSize: 12, color: 'var(--text3)', margin: 0 }}>Enter a room code or link</p>
            </div>
          </div>

          <form onSubmit={joinCall} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input
              type="text"
              value={joinCode}
              onChange={e => setJoinCode(e.target.value)}
              placeholder="Enter room code or paste link..."
              style={{
                padding: '10px 14px', borderRadius: 10, fontSize: 13,
                border: '1px solid var(--border)', background: 'var(--bg3)',
                outline: 'none', fontFamily: 'inherit', color: 'var(--text)',
                transition: '0.15s', boxSizing: 'border-box',
              }}
              onFocus={e => e.target.style.borderColor = '#1976D2'}
              onBlur={e => e.target.style.borderColor = 'var(--border)'}
            />
            <button type="submit" disabled={!joinCode.trim()} style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              padding: '12px 24px', borderRadius: 10,
              background: joinCode.trim() ? '#1976D2' : 'var(--bg3)',
              color: joinCode.trim() ? '#fff' : 'var(--text3)',
              border: 'none', cursor: joinCode.trim() ? 'pointer' : 'not-allowed',
              fontSize: 14, fontWeight: 700, fontFamily: 'inherit',
              transition: '0.2s',
            }}>
              <ArrowRight size={16} />
              Join Meeting
            </button>
          </form>
        </div>
      </div>

      {/* Recent rooms + tips */}
      {recentRooms.length > 0 && (
        <div style={{ marginTop: 32, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 16, padding: 24 }}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Clock size={14} style={{ color: 'var(--text3)' }} /> Recent Meetings
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {recentRooms.slice(0, 5).map((room, i) => (
              <button key={i} onClick={() => navigate(`/call/${room.id}`)}
                style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit', transition: 'border-color 0.15s' }}
                onMouseEnter={e => e.currentTarget.style.borderColor = '#1976D2'}
                onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}>
                <Video size={14} style={{ color: '#1976D2', flexShrink: 0 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>{room.name || room.id}</div>
                  <div style={{ fontSize: 10, color: 'var(--text3)' }}>{room.time ? new Date(room.time).toLocaleDateString() : ''}</div>
                </div>
                <span style={{ fontSize: 10, color: 'var(--text3)', fontFamily: 'monospace' }}>{room.id}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div style={{ marginTop: recentRooms.length > 0 ? 16 : 32, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 16, padding: 24 }}>
        <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>Quick Tips</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 16 }}>
          {[
            { icon: Copy, title: 'Share the link', desc: 'People who share a workspace with you can join, and so can anyone you ring in from the call. Nobody else can.' },
            { icon: Video, title: 'Camera & microphone', desc: 'Allow them when your browser asks. No camera? Join with audio only, or just to listen and chat.' },
            { icon: Captions, title: 'Captions, drawing, recording', desc: 'Turn on live captions, draw on a shared screen together, or record. Everyone sees when someone records.' },
            { icon: Shield, title: 'Private by default', desc: 'Video and voice go straight between browsers, encrypted. Recordings and transcripts stay on your computer.' },
          ].map((tip, i) => (
            <div key={i} style={{ padding: 14, borderRadius: 10, background: 'var(--bg3)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <tip.icon size={13} style={{ color: '#1976D2' }} />
                <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{tip.title}</span>
              </div>
              <p style={{ fontSize: 12, color: 'var(--text3)', margin: 0, lineHeight: 1.5 }}>{tip.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
