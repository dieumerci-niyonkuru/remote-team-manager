import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft, Bell, Clock, Gamepad2, Loader2, Play, Power, RotateCcw, Settings as SettingsIcon, Sparkles,
  Trophy, Users, Volume2, VolumeX,
} from 'lucide-react';
import { useStore } from '../store';
import { games as gamesApi, unwrapData } from '../services/api';
import useWebSocket from '../hooks/useWebSocket';
import errorText from '../utils/errorText';
import Avatar from '../components/common/Avatar';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { Modal } from '../components/common/Modal';
import {
  BLUE, BLUE_DARK, GAMES, GAME_BY_KEY, SOFT, SOFT_BORDER, detailText, scoreText, setSound, soundOn,
} from '../components/games/gameKit';
import MemoryMatch from '../components/games/MemoryMatch';
import QuickMath from '../components/games/QuickMath';
import WordScramble from '../components/games/WordScramble';
import ReactionTime from '../components/games/ReactionTime';
import TypingSprint from '../components/games/TypingSprint';
import { timeAgo } from '../utils/notes';

const PLAYERS = { memory: MemoryMatch, math: QuickMath, words: WordScramble, reaction: ReactionTime, typing: TypingSprint };
const COUNTDOWN = new Set(['math', 'words', 'typing']);
const PERIODS = [
  { key: 'week', label: 'This week' },
  { key: 'month', label: 'This month' },
  { key: 'all', label: 'All time' },
];
const ADMIN_ROLES = ['owner', 'manager'];

const card = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 16 };
const ghostBtn = {
  display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 13px', borderRadius: 10,
  border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text2)', fontSize: 13,
  fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
};
const primaryBtn = { ...ghostBtn, border: 'none', background: BLUE, color: '#fff' };

function RankBadge({ rank }) {
  if (rank === 1) {
    return (
      <span title="First place" style={{ width: 28, height: 28, borderRadius: '50%', background: BLUE, color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <Trophy size={14} />
      </span>
    );
  }
  return (
    <span style={{ width: 28, height: 28, borderRadius: '50%', background: rank <= 3 ? SOFT : 'transparent', color: rank <= 3 ? BLUE_DARK : 'var(--text3)', fontSize: 13, fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      {rank}
    </span>
  );
}

function LeaderRows({ entries, game, compact = false, empty }) {
  if (!entries) return <div style={{ padding: 24, display: 'flex', justifyContent: 'center' }}><LoadingSpinner size={16} /></div>;
  if (!entries.length) return <div style={{ padding: '22px 12px', textAlign: 'center', fontSize: 13, color: 'var(--text3)' }}>{empty}</div>;
  return (
    <ol style={{ listStyle: 'none', margin: 0, padding: 0 }} data-leaderboard={game}>
      {entries.map(e => (
        <li key={e.user_id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: compact ? '7px 4px' : '9px 6px', borderBottom: '1px solid var(--border)', background: e.is_me ? 'rgba(25,118,210,0.05)' : 'none', borderRadius: e.is_me ? 8 : 0 }}>
          <RankBadge rank={e.rank} />
          <Avatar user={{ full_name: e.user_name, avatar_url: e.user_avatar_url }} size={compact ? 26 : 30} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {e.user_name}{e.is_me && !compact && <span style={{ marginLeft: 6, fontSize: 10.5, fontWeight: 700, color: BLUE, background: SOFT, padding: '1px 6px', borderRadius: 8 }}>You</span>}
            </div>
            {!compact && <div style={{ fontSize: 11.5, color: 'var(--text3)' }}>{detailText(game, e.detail)} · {timeAgo(e.created_at)}</div>}
          </div>
          <span style={{ fontSize: 14, fontWeight: 800, color: 'var(--text)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{e.score_text}</span>
        </li>
      ))}
    </ol>
  );
}

// ─── playing one game ─────────────────────────────────────────────────

function resultBadge(result) {
  if (result.rank === 1 && result.players > 1) return { Icon: Trophy, text: 'First place this week' };
  if (result.personal_best) return { Icon: Sparkles, text: 'New personal best' };
  if (result.first_time) return { Icon: Sparkles, text: 'Your first score' };
  return null;
}

function GameStage({ gameKey, wid, info, onExit, onSaved }) {
  const game = GAME_BY_KEY[gameKey];
  const Player = PLAYERS[gameKey];
  const [phase, setPhase] = useState('intro'); // intro | countdown | playing | saving | result | error
  const [count, setCount] = useState(3);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const [pending, setPending] = useState(null);
  const [error, setError] = useState('');
  const [board, setBoard] = useState(null);
  const startRef = useRef(null);

  const loadBoard = useCallback(() => {
    gamesApi.leaderboard(wid, gameKey, 'week').then(res => setBoard(unwrapData(res)?.entries || [])).catch(() => setBoard([]));
  }, [wid, gameKey]);
  useEffect(() => { loadBoard(); }, [loadBoard]);
  useEffect(() => { if (phase === 'intro') startRef.current?.focus(); }, [phase]);

  useEffect(() => {
    if (phase !== 'countdown') return undefined;
    if (count === 0) { setPhase('playing'); return undefined; }
    const t = setTimeout(() => setCount(c => c - 1), 650);
    return () => clearTimeout(t);
  }, [phase, count]);

  const start = () => {
    setResult(null);
    setError('');
    setAttempt(a => a + 1);
    if (COUNTDOWN.has(gameKey)) { setCount(3); setPhase('countdown'); } else setPhase('playing');
  };

  const save = async (detail) => {
    setPending(detail);
    setPhase('saving');
    try {
      const res = await gamesApi.submit(wid, gameKey, detail);
      const data = unwrapData(res);
      setResult({ ...data, message: res?.message });
      setPhase('result');
      loadBoard();
      onSaved();
    } catch (err) {
      setError(errorText(err, "Couldn't save your score."));
      setPhase('error');
    }
  };

  const best = info?.my_best_text;
  const badge = result ? resultBadge(result) : null;

  return (
    <div style={{ display: 'grid', gap: 16 }} data-stage={gameKey}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <button type="button" onClick={onExit} style={ghostBtn} data-back><ArrowLeft size={15} /> Game Room</button>
        <h1 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 10, fontSize: 21, fontWeight: 800, color: 'var(--text)' }}>
          <game.Icon size={21} style={{ color: BLUE }} /> {game.name}
        </h1>
        <span style={{ flex: 1 }} />
        {best && <span style={{ fontSize: 13, color: 'var(--text3)' }}>Your best: <strong style={{ color: 'var(--text)' }}>{best}</strong></span>}
      </div>

      <div className="game-stage-grid" style={{ display: 'grid', gap: 16, alignItems: 'start' }}>
        <div style={{ ...card, padding: 'clamp(18px, 3vw, 32px)', minHeight: 420, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {phase === 'intro' && (
            <div style={{ textAlign: 'center', maxWidth: 460 }}>
              <div style={{ width: 76, height: 76, borderRadius: 22, background: `linear-gradient(135deg, ${BLUE} 0%, ${BLUE_DARK} 100%)`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16, boxShadow: '0 10px 24px rgba(13,71,161,0.25)' }}>
                <game.Icon size={36} style={{ color: '#fff' }} />
              </div>
              <h2 style={{ margin: '0 0 6px', fontSize: 22, fontWeight: 800, color: 'var(--text)' }}>{game.name}</h2>
              <p style={{ margin: '0 0 16px', fontSize: 14, color: 'var(--text2)' }}>{game.tagline}</p>
              <ul style={{ margin: '0 auto 22px', padding: 0, listStyle: 'none', display: 'grid', gap: 8, textAlign: 'left', maxWidth: 380 }}>
                {game.how.map(line => (
                  <li key={line} style={{ display: 'flex', gap: 10, fontSize: 13.5, color: 'var(--text2)', lineHeight: 1.5 }}>
                    <span style={{ width: 6, height: 6, borderRadius: '50%', background: BLUE, marginTop: 8, flexShrink: 0 }} />{line}
                  </li>
                ))}
              </ul>
              <button ref={startRef} type="button" onClick={start} style={{ ...primaryBtn, padding: '12px 28px', fontSize: 15, borderRadius: 12 }} data-start>
                <Play size={16} fill="currentColor" /> Start
              </button>
              <div style={{ marginTop: 10, fontSize: 12, color: 'var(--text3)', display: 'inline-flex', alignItems: 'center', gap: 5, width: '100%', justifyContent: 'center' }}>
                <Clock size={12} /> {game.length}
              </div>
            </div>
          )}
          {phase === 'countdown' && (
            <div aria-live="assertive" style={{ fontSize: 96, fontWeight: 900, color: BLUE, fontVariantNumeric: 'tabular-nums' }} data-countdown>
              {count || 'Go!'}
            </div>
          )}
          {phase === 'playing' && <div style={{ width: '100%' }}><Player key={attempt} onFinish={save} /></div>}
          {phase === 'saving' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--text2)', fontSize: 15 }}>
              <Loader2 size={18} className="animate-spin" /> Saving your score…
            </div>
          )}
          {phase === 'error' && (
            <div style={{ textAlign: 'center', maxWidth: 420 }}>
              <p style={{ fontSize: 15, color: 'var(--text)', margin: '0 0 14px' }}>{error}</p>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
                <button type="button" onClick={() => save(pending)} style={primaryBtn}><RotateCcw size={15} /> Try saving again</button>
                <button type="button" onClick={start} style={ghostBtn}>Play again</button>
              </div>
            </div>
          )}
          {phase === 'result' && result && (
            <div style={{ textAlign: 'center', maxWidth: 480 }} data-result>
              {badge && (
                <div data-badge style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 12px', borderRadius: 20, background: SOFT, color: BLUE_DARK, fontSize: 12.5, fontWeight: 700, marginBottom: 12 }}>
                  <badge.Icon size={14} /> {badge.text}
                </div>
              )}
              <div style={{ fontSize: 'clamp(44px, 9vw, 64px)', fontWeight: 900, color: 'var(--text)', lineHeight: 1.1, fontVariantNumeric: 'tabular-nums' }} data-final-score>
                {result.score.score_text}
              </div>
              <div style={{ fontSize: 14, color: 'var(--text3)', marginTop: 6 }}>{detailText(gameKey, result.score.detail)}</div>
              <p style={{ fontSize: 15, color: 'var(--text2)', margin: '16px 0 4px' }}>{result.message}</p>
              {result.rank && (
                <p style={{ fontSize: 13.5, color: 'var(--text3)', margin: '0 0 20px' }}>
                  You’re #{result.rank} of {result.players} this week.
                </p>
              )}
              <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
                <button type="button" onClick={start} style={{ ...primaryBtn, padding: '11px 22px' }} autoFocus data-again><RotateCcw size={15} /> Play again</button>
                <button type="button" onClick={onExit} style={{ ...ghostBtn, padding: '11px 18px' }}>Back to the Game Room</button>
              </div>
            </div>
          )}
        </div>

        <div style={{ ...card, padding: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, padding: '0 4px' }}>
            <Trophy size={15} style={{ color: BLUE }} />
            <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>This week</span>
          </div>
          <LeaderRows entries={board ? board.slice(0, 8) : null} game={gameKey} compact empty="No scores yet this week. Be the first!" />
        </div>
      </div>
    </div>
  );
}

// ─── settings ─────────────────────────────────────────────────────────

function SwitchRow({ icon: Icon, title, desc, on, onToggle, loading, id }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '14px 0', borderBottom: '1px solid var(--border)' }}>
      <Icon size={18} style={{ color: BLUE, marginTop: 2, flexShrink: 0 }} />
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{title}</div>
        <div style={{ fontSize: 12.5, color: 'var(--text3)', marginTop: 2, lineHeight: 1.5 }}>{desc}</div>
      </div>
      <button type="button" role="switch" aria-checked={on} aria-label={title} onClick={onToggle} disabled={loading} id={id}
        style={{ width: 44, height: 26, borderRadius: 26, border: 'none', padding: 3, cursor: 'pointer', background: on ? BLUE : 'var(--border)', display: 'flex', justifyContent: on ? 'flex-end' : 'flex-start', flexShrink: 0, minHeight: 0, opacity: loading ? 0.6 : 1 }}>
        <span style={{ width: 20, height: 20, borderRadius: '50%', background: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,0.25)' }} />
      </button>
    </div>
  );
}

function SettingsModal({ open, onClose, summary, wid, isAdmin, onChanged }) {
  const [sound, setSoundState] = useState(soundOn());
  const [busy, setBusy] = useState('');

  const toggleSound = () => { const next = !sound; setSound(next); setSoundState(next); };
  const toggleNotify = async () => {
    setBusy('notify');
    try {
      const res = await gamesApi.setPrefs(wid, { notify_top_spot: !summary.prefs.notify_top_spot });
      toast.success(res?.message || 'Saved.');
      onChanged();
    } catch (err) { toast.error(errorText(err)); }
    finally { setBusy(''); }
  };
  const toggleRoom = async () => {
    setBusy('room');
    try {
      const res = await gamesApi.setEnabled(wid, !summary.enabled);
      toast.success(res?.message || 'Saved.');
      onChanged();
    } catch (err) { toast.error(errorText(err)); }
    finally { setBusy(''); }
  };

  return (
    <Modal isOpen={open} onClose={onClose} title="Game Room settings" size="md">
      {summary && (
        <div>
          <SwitchRow icon={sound ? Volume2 : VolumeX} title="Sound effects" id="gr-sound"
            desc="Small beeps for right and wrong answers. Saved on this device." on={sound} onToggle={toggleSound} />
          <SwitchRow icon={Bell} title="Tell me when someone takes my first place" id="gr-notify"
            desc="A notification when a teammate beats your top score of the week (at most one per game every 12 hours)."
            on={summary.prefs.notify_top_spot} onToggle={toggleNotify} loading={busy === 'notify'} />
          {isAdmin && (
            <SwitchRow icon={Power} title="Game Room for this workspace" id="gr-room"
              desc="Owners and admins can turn the Game Room off for everyone. Scores are kept and come back when it's on again."
              on={summary.enabled} onToggle={toggleRoom} loading={busy === 'room'} />
          )}
        </div>
      )}
    </Modal>
  );
}

// ─── the room ─────────────────────────────────────────────────────────

export default function GameRoom() {
  const { activeWorkspace, user } = useStore();
  const wid = activeWorkspace?.id;
  const isAdmin = ADMIN_ROLES.includes(activeWorkspace?.role);
  const [params, setParams] = useSearchParams();
  const playing = GAME_BY_KEY[params.get('play')] ? params.get('play') : null;
  const [summary, setSummary] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [boardGame, setBoardGame] = useState(() => (GAME_BY_KEY[params.get('game')] ? params.get('game') : 'memory'));
  const [period, setPeriod] = useState('week');
  const [board, setBoard] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const refreshTimer = useRef(null);

  // Returns whether the room is on, so callers only ask for leaderboards then.
  const loadSummary = useCallback(async () => {
    if (!wid) return false;
    try {
      const res = await gamesApi.summary(wid);
      const data = unwrapData(res);
      setSummary(data);
      setLoadError('');
      return !!data?.enabled;
    } catch (err) {
      setLoadError(errorText(err, "Couldn't open the Game Room."));
      return false;
    }
  }, [wid]);

  const loadBoard = useCallback(async () => {
    if (!wid) return;
    try {
      const res = await gamesApi.leaderboard(wid, boardGame, period);
      setBoard(unwrapData(res));
    } catch {
      setBoard({ entries: [], players: 0 });
    }
  }, [wid, boardGame, period]);

  useEffect(() => { setSummary(null); loadSummary(); }, [loadSummary]);
  useEffect(() => { if (summary?.enabled) { setBoard(null); loadBoard(); } }, [loadBoard, summary?.enabled]);

  // A notification link opens the right leaderboard: /games?game=math
  useEffect(() => {
    const g = params.get('game');
    if (g && GAME_BY_KEY[g]) {
      setBoardGame(g);
      setTimeout(() => document.querySelector('[data-board-card]')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 400);
      const next = new URLSearchParams(params);
      next.delete('game');
      setParams(next, { replace: true });
    }
  }, [params, setParams]);

  const refreshSoon = useCallback(() => {
    clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(async () => { if (await loadSummary()) loadBoard(); }, 300);
  }, [loadSummary, loadBoard]);

  useWebSocket(wid ? `/ws/games/${wid}/` : null, {
    enabled: !!wid,
    onMessage: (msg) => {
      if (msg?.type !== 'games_update') return;
      if (msg.kind === 'settings' || msg.user_id !== user?.id) refreshSoon();
    },
  });

  const info = useMemo(() => Object.fromEntries((summary?.games || []).map(g => [g.key, g])), [summary]);
  const play = (key) => { setParams({ play: key }); window.scrollTo({ top: 0 }); };
  const exit = async () => { setParams({}); if (await loadSummary()) loadBoard(); };

  if (!wid) {
    return <div className="p-4 md:p-6" style={{ background: 'var(--bg)', minHeight: '100vh' }}><div style={{ ...card, padding: 32, textAlign: 'center', color: 'var(--text3)' }}>Choose a workspace to open its Game Room.</div></div>;
  }

  return (
    <div className="p-4 md:p-6" style={{ background: 'var(--bg)', minHeight: '100vh', display: 'grid', gap: 18, alignContent: 'start' }}>
      <style>{`
        .game-grid{display:grid;gap:14px;grid-template-columns:repeat(auto-fill,minmax(270px,1fr))}
        @media (min-width: 1700px){.game-grid{grid-template-columns:repeat(5,minmax(0,1fr))}}
        .game-stage-grid{grid-template-columns:minmax(0,1fr) 300px}
        @media (max-width: 1000px){.game-stage-grid{grid-template-columns:1fr}}
        .game-card{transition:border-color .15s, box-shadow .15s, transform .15s}
        .game-card:hover{border-color:${BLUE};box-shadow:0 10px 26px rgba(13,71,161,0.12);transform:translateY(-2px)}
        @media (prefers-reduced-motion: reduce){.game-card,.game-card:hover{transition:none;transform:none}}
      `}</style>

      {playing && summary?.enabled ? (
        <GameStage gameKey={playing} wid={wid} info={info[playing]} onExit={exit} onSaved={loadSummary} />
      ) : (
        <>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 240 }}>
              <h1 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 10, fontSize: 22, fontWeight: 800, color: 'var(--text)' }}>
                <Gamepad2 size={23} style={{ color: BLUE }} /> Game Room
              </h1>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text3)' }}>
                Five quick games for a short break. Everyone’s best score this week goes on the board.
              </p>
            </div>
            <button type="button" onClick={() => setSettingsOpen(true)} style={ghostBtn} disabled={!summary} data-settings>
              <SettingsIcon size={15} /> Settings
            </button>
          </div>

          {loadError ? (
            <div style={{ ...card, padding: 28, textAlign: 'center', fontSize: 14, color: 'var(--text2)' }}>
              {loadError}
              <div><button type="button" onClick={loadSummary} style={{ ...ghostBtn, marginTop: 12 }}>Try again</button></div>
            </div>
          ) : !summary ? (
            <div style={{ padding: 40, display: 'flex', justifyContent: 'center' }}><LoadingSpinner size={22} /></div>
          ) : !summary.enabled ? (
            <div style={{ ...card, padding: '36px 24px', textAlign: 'center' }} data-room-off>
              <Gamepad2 size={34} style={{ color: BLUE, marginBottom: 10 }} />
              <h2 style={{ margin: '0 0 6px', fontSize: 18, fontWeight: 800, color: 'var(--text)' }}>The Game Room is turned off</h2>
              <p style={{ margin: '0 auto 16px', fontSize: 13.5, color: 'var(--text3)', maxWidth: 420 }}>
                {isAdmin ? 'Turn it on to let everyone in this workspace play. Old scores come back with it.' : 'An owner or admin of this workspace turned it off.'}
              </p>
              {isAdmin && (
                <button type="button" style={primaryBtn} data-room-on
                  onClick={async () => { try { const res = await gamesApi.setEnabled(wid, true); toast.success(res?.message || 'Turned on.'); loadSummary(); } catch (err) { toast.error(errorText(err)); } }}>
                  <Power size={15} /> Turn the Game Room on
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="game-grid">
                {GAMES.map(g => {
                  const s = info[g.key] || {};
                  return (
                    <div key={g.key} className="game-card" style={{ ...card, padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }} data-game-card={g.key}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <span style={{ width: 46, height: 46, borderRadius: 14, background: `linear-gradient(135deg, ${BLUE} 0%, ${BLUE_DARK} 100%)`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <g.Icon size={22} style={{ color: '#fff' }} />
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 15.5, fontWeight: 800, color: 'var(--text)' }}>{g.name}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 4 }}><Clock size={11} /> {g.length}</div>
                        </div>
                      </div>
                      <p style={{ margin: 0, fontSize: 13, color: 'var(--text2)', lineHeight: 1.5, minHeight: 39 }}>{g.tagline}</p>
                      <div style={{ display: 'grid', gap: 6, fontSize: 12.5, color: 'var(--text3)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <Sparkles size={13} style={{ color: BLUE }} />
                          {s.my_best_text ? (
                            <>
                              <span style={{ whiteSpace: 'nowrap' }}>Your best: <strong style={{ color: 'var(--text)' }}>{s.my_best_text}</strong></span>
                              {s.my_week_rank && <span style={{ marginLeft: 'auto', fontWeight: 700, color: BLUE_DARK, whiteSpace: 'nowrap' }}>#{s.my_week_rank} this week</span>}
                            </>
                          ) : 'You haven’t played yet'}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minHeight: 22 }}>
                          {s.leader ? (
                            <>
                              <Trophy size={13} style={{ color: BLUE }} />
                              <Avatar user={{ full_name: s.leader.user_name, avatar_url: s.leader.user_avatar_url }} size={20} />
                              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                <strong style={{ color: 'var(--text)' }}>{s.leader.is_me ? 'You' : s.leader.user_name.split(' ')[0]}</strong> lead{s.leader.is_me ? '' : 's'} with {s.leader.score_text}
                              </span>
                            </>
                          ) : (<><Users size={13} style={{ color: BLUE }} /> No scores this week yet</>)}
                        </div>
                      </div>
                      <button type="button" onClick={() => play(g.key)} style={{ ...primaryBtn, justifyContent: 'center', marginTop: 'auto', padding: '10px 14px' }} data-play={g.key}>
                        <Play size={14} fill="currentColor" /> Play
                      </button>
                    </div>
                  );
                })}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 14, alignItems: 'start' }}>
                <div style={{ ...card, padding: 16 }} data-board-card>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                    <Trophy size={16} style={{ color: BLUE }} />
                    <span style={{ fontSize: 15, fontWeight: 800, color: 'var(--text)' }}>Leaderboard</span>
                    <span style={{ flex: 1 }} />
                    <select value={period} onChange={e => setPeriod(e.target.value)} aria-label="Period"
                      style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '5px 8px', fontSize: 12.5, color: 'var(--text)', fontFamily: 'inherit' }}>
                      {PERIODS.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}
                    </select>
                  </div>
                  <div role="tablist" aria-label="Game" style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 8 }}>
                    {GAMES.map(g => {
                      const on = boardGame === g.key;
                      return (
                        <button key={g.key} type="button" role="tab" aria-selected={on} onClick={() => setBoardGame(g.key)} data-board-tab={g.key}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '6px 10px', borderRadius: 8, border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: 12, fontWeight: 700, background: on ? BLUE : SOFT, color: on ? '#fff' : 'var(--text2)', minHeight: 0 }}>
                          <g.Icon size={13} /> {g.name}
                        </button>
                      );
                    })}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text3)', margin: '0 2px 6px' }}>
                    {GAME_BY_KEY[boardGame].better === 'lower' ? 'Lowest average wins.' : 'Highest score wins.'} Each person’s best counts{period === 'week' ? '; the week starts on Monday' : ''}.
                  </div>
                  <LeaderRows entries={board?.entries || (board ? [] : null)} game={boardGame}
                    empty={period === 'week' ? 'Nobody has played this week yet. Be the first!' : 'No scores yet.'} />
                  {board?.me && board.me.rank > 20 && (
                    <div style={{ fontSize: 12.5, color: 'var(--text3)', padding: '8px 6px' }}>You’re #{board.me.rank} with {board.me.score_text}.</div>
                  )}
                </div>

                <div style={{ ...card, padding: 16 }} data-recent>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <Gamepad2 size={16} style={{ color: BLUE }} />
                    <span style={{ fontSize: 15, fontWeight: 800, color: 'var(--text)' }}>Recent plays</span>
                    <span style={{ fontSize: 11.5, color: 'var(--text3)', marginLeft: 'auto' }}>Updates live</span>
                  </div>
                  {summary.recent.length === 0 ? (
                    <div style={{ padding: '22px 12px', textAlign: 'center', fontSize: 13, color: 'var(--text3)' }}>No one has played yet. Pick a game above!</div>
                  ) : (
                    <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                      {summary.recent.map(r => {
                        const g = GAME_BY_KEY[r.game];
                        return (
                          <li key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 4px', borderBottom: '1px solid var(--border)' }}>
                            <Avatar user={{ full_name: r.user_name, avatar_url: r.user_avatar_url }} size={28} />
                            <div style={{ flex: 1, minWidth: 0, fontSize: 13, color: 'var(--text2)', lineHeight: 1.4 }}>
                              <strong style={{ color: 'var(--text)' }}>{r.is_me ? 'You' : r.user_name}</strong> scored <strong style={{ color: 'var(--text)' }}>{r.score_text}</strong> in {g?.name}
                              <div style={{ fontSize: 11.5, color: 'var(--text3)' }}>{timeAgo(r.created_at)}</div>
                            </div>
                            {g && <g.Icon size={16} style={{ color: BLUE, flexShrink: 0 }} />}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            </>
          )}
        </>
      )}

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} summary={summary} wid={wid} isAdmin={isAdmin} onChanged={loadSummary} />
    </div>
  );
}
