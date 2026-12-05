import { useState, useMemo } from 'react';
import {
  BarChart3, Plus, Trash2, Check, Users, Clock, Archive,
  ChevronDown, ChevronUp, ThumbsUp, Eye, Lock, Unlock
} from 'lucide-react';

const LS_KEY = 'rtm-polls';
const SEED_POLLS = [
  { id: 1, question: 'Which framework for the mobile app?', type: 'decision', options: [{ text: 'React Native', votes: 4 }, { text: 'Flutter', votes: 2 }, { text: 'Native (Swift/Kotlin)', votes: 1 }], anonymous: false, closed: false, created: Date.now()-2*86400000, creator: 'Sarah Chen' },
  { id: 2, question: 'Best day for team retrospective?', type: 'planning', options: [{ text: 'Monday', votes: 1 }, { text: 'Wednesday', votes: 3 }, { text: 'Friday', votes: 5 }], anonymous: false, closed: true, created: Date.now()-7*86400000, creator: 'James Wilson' },
  { id: 3, question: 'Rate the new onboarding experience (1-5)', type: 'feedback', options: [{ text: '5 - Excellent', votes: 3 }, { text: '4 - Good', votes: 4 }, { text: '3 - Average', votes: 1 }, { text: '2 - Needs work', votes: 0 }], anonymous: true, closed: false, created: Date.now()-86400000, creator: 'Maria Garcia' },
];
const getData = () => { try { const d = JSON.parse(localStorage.getItem(LS_KEY)); return d?.length ? d : SEED_POLLS; } catch { return SEED_POLLS; } };
const saveData = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const TYPES = [
  { key: 'decision', label: 'Decision', emoji: '🗳️', color: '#3b82f6' },
  { key: 'feedback', label: 'Feedback', emoji: '💬', color: '#8b5cf6' },
  { key: 'planning', label: 'Planning', emoji: '📋', color: '#10b981' },
  { key: 'fun', label: 'Fun', emoji: '🎉', color: '#f59e0b' },
];

export default function Polls() {
  const [polls, setPolls] = useState(getData);
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [type, setType] = useState('decision');
  const [anonymous, setAnonymous] = useState(false);
  const [multiVote, setMultiVote] = useState(false);
  const [tab, setTab] = useState('active');
  const [expanded, setExpanded] = useState(null);

  const save = (next) => { setPolls(next); saveData(next); };

  const createPoll = () => {
    const validOpts = options.filter(o => o.trim());
    if (!title.trim() || validOpts.length < 2) return;
    const poll = {
      id: Date.now(), title: title.trim(), description: description.trim(), type,
      options: validOpts.map((o, i) => ({ id: i, text: o.trim(), votes: 0, voters: [] })),
      anonymous, multiVote, closed: false, created: Date.now(), totalVoters: 0,
    };
    save([poll, ...polls]);
    setTitle(''); setDescription(''); setOptions(['', '']); setType('decision');
    setAnonymous(false); setMultiVote(false); setShowNew(false);
  };

  const vote = (pollId, optId) => {
    save(polls.map(p => {
      if (p.id !== pollId || p.closed) return p;
      const hasVoted = p.options.some(o => o.voters?.includes('me'));
      if (hasVoted && !p.multiVote) return p;
      return {
        ...p,
        totalVoters: hasVoted ? p.totalVoters : (p.totalVoters || 0) + 1,
        options: p.options.map(o => {
          if (o.id !== optId) return o;
          if (o.voters?.includes('me')) return { ...o, votes: o.votes - 1, voters: o.voters.filter(v => v !== 'me') };
          return { ...o, votes: o.votes + 1, voters: [...(o.voters || []), 'me'] };
        }),
      };
    }));
  };

  const closePoll = (id) => save(polls.map(p => p.id === id ? { ...p, closed: true } : p));
  const deletePoll = (id) => save(polls.filter(p => p.id !== id));

  const active = polls.filter(p => !p.closed);
  const closed = polls.filter(p => p.closed);
  const displayed = tab === 'active' ? active : closed;

  const timeAgo = (ts) => {
    const mins = Math.round((Date.now() - ts) / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  };

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)' }}>Polls & Voting</h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {active.length} active &middot; {closed.length} closed &middot; Make team decisions together
          </p>
        </div>
        <button onClick={() => setShowNew(!showNew)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showNew ? 'var(--bg3)' : 'var(--brand)', color: showNew ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showNew ? 'Cancel' : <><Plus size={14} /> New Poll</>}
        </button>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4 }}>
        {[
          { id: 'active', label: `Active (${active.length})` },
          { id: 'closed', label: `Closed (${closed.length})` },
        ].map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            style={{ padding: '7px 14px', borderRadius: 8, border: tab === t.id ? '1px solid var(--brand)' : '1px solid var(--border)', background: tab === t.id ? 'rgba(25,118,210,0.08)' : 'var(--bg2)', color: tab === t.id ? 'var(--brand)' : 'var(--text3)', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Create Form */}
      {showNew && (
        <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' }}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>Create a Poll</h3>

          <div style={{ display: 'flex', gap: 4, marginBottom: 10, flexWrap: 'wrap' }}>
            {TYPES.map(t => (
              <button key={t.key} onClick={() => setType(t.key)}
                style={{ padding: '4px 10px', borderRadius: 6, border: type === t.key ? `1px solid ${t.color}` : '1px solid var(--border)', background: type === t.key ? `${t.color}10` : 'var(--bg3)', cursor: 'pointer', fontSize: 11, color: type === t.key ? t.color : 'var(--text3)', fontWeight: 600, fontFamily: 'inherit' }}>
                {t.emoji} {t.label}
              </button>
            ))}
          </div>

          <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Poll question..."
            style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', marginBottom: 8 }} />

          <input value={description} onChange={e => setDescription(e.target.value)} placeholder="Description (optional)..."
            style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', marginBottom: 10 }} />

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
            {options.map((opt, i) => (
              <div key={i} style={{ display: 'flex', gap: 6 }}>
                <input value={opt} onChange={e => { const next = [...options]; next[i] = e.target.value; setOptions(next); }}
                  placeholder={`Option ${i + 1}...`}
                  style={{ flex: 1, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
                {options.length > 2 && (
                  <button onClick={() => setOptions(options.filter((_, j) => j !== i))}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', display: 'flex', alignItems: 'center' }}>
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
            ))}
            <button onClick={() => setOptions([...options, ''])}
              style={{ padding: '6px 12px', borderRadius: 8, border: '1px dashed var(--border)', background: 'transparent', cursor: 'pointer', fontSize: 11, color: 'var(--text3)', fontFamily: 'inherit' }}>
              + Add Option
            </button>
          </div>

          <div style={{ display: 'flex', gap: 16, marginBottom: 12, fontSize: 12 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', color: 'var(--text2)' }}>
              <input type="checkbox" checked={anonymous} onChange={e => setAnonymous(e.target.checked)} />
              {anonymous ? <Lock size={12} /> : <Unlock size={12} />} Anonymous
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', color: 'var(--text2)' }}>
              <input type="checkbox" checked={multiVote} onChange={e => setMultiVote(e.target.checked)} />
              <Check size={12} /> Multi-vote
            </label>
          </div>

          <button onClick={createPoll} disabled={!title.trim() || options.filter(o => o.trim()).length < 2}
            style={{ width: '100%', padding: '10px', borderRadius: 10, border: 'none', background: title.trim() && options.filter(o => o.trim()).length >= 2 ? 'var(--brand)' : 'var(--bg3)', color: title.trim() ? '#fff' : 'var(--text3)', cursor: title.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Create Poll
          </button>
        </div>
      )}

      {/* Poll List */}
      {displayed.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 40 }}>
          <BarChart3 size={32} style={{ color: 'var(--text3)', margin: '0 auto 12px', display: 'block', opacity: 0.5 }} />
          <p style={{ fontSize: 14, color: 'var(--text3)', margin: 0 }}>No {tab} polls</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {displayed.map(poll => {
            const pt = TYPES.find(x => x.key === poll.type) || TYPES[0];
            const totalVotes = poll.options.reduce((s, o) => s + o.votes, 0);
            const isExpanded = expanded === poll.id;
            const hasVoted = poll.options.some(o => o.voters?.includes('me'));
            const winner = [...poll.options].sort((a, b) => b.votes - a.votes)[0];

            return (
              <div key={poll.id} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)', borderLeft: `3px solid ${pt.color}` }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 8 }}>
                  <span style={{ fontSize: 18 }}>{pt.emoji}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', margin: 0 }}>{poll.title}</h3>
                      {poll.anonymous && <Lock size={10} style={{ color: 'var(--text3)' }} />}
                      {poll.multiVote && <span style={{ fontSize: 9, fontWeight: 600, padding: '1px 5px', borderRadius: 4, background: 'rgba(25,118,210,0.1)', color: 'var(--brand)' }}>Multi</span>}
                      {poll.closed && <span style={{ fontSize: 9, fontWeight: 600, padding: '1px 5px', borderRadius: 4, background: 'rgba(239,68,68,0.1)', color: '#ef4444' }}>Closed</span>}
                    </div>
                    {poll.description && <p style={{ fontSize: 12, color: 'var(--text3)', margin: '3px 0 0' }}>{poll.description}</p>}
                  </div>
                  <span style={{ fontSize: 10, color: 'var(--text3)' }}>{timeAgo(poll.created)}</span>
                </div>

                {/* Stats */}
                <div style={{ display: 'flex', gap: 12, marginBottom: 10, fontSize: 11, color: 'var(--text3)' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><ThumbsUp size={10} /> {totalVotes} votes</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><Users size={10} /> {poll.totalVoters || 0} voters</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><BarChart3 size={10} /> {poll.options.length} options</span>
                </div>

                {/* Options */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {poll.options.map(opt => {
                    const pct = totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;
                    const isWinner = poll.closed && opt.id === winner.id;
                    const voted = opt.voters?.includes('me');
                    return (
                      <div key={opt.id}
                        onClick={() => !poll.closed && vote(poll.id, opt.id)}
                        style={{ position: 'relative', padding: '8px 12px', borderRadius: 8, border: voted ? '1px solid var(--brand)' : '1px solid var(--border)', cursor: poll.closed ? 'default' : 'pointer', overflow: 'hidden', background: 'var(--bg3)', transition: '0.2s' }}>
                        <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${pct}%`, background: isWinner ? 'rgba(16,185,129,0.1)' : 'rgba(25,118,210,0.06)', transition: 'width 0.3s', borderRadius: 8 }} />
                        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 8 }}>
                          {voted && <Check size={12} style={{ color: 'var(--brand)' }} />}
                          <span style={{ flex: 1, fontSize: 13, fontWeight: voted ? 700 : 500, color: 'var(--text)' }}>{opt.text}</span>
                          {isWinner && <span style={{ fontSize: 14 }}>🏆</span>}
                          <span style={{ fontSize: 12, fontWeight: 700, color: pct > 50 ? '#10b981' : 'var(--text3)' }}>{pct}%</span>
                          <span style={{ fontSize: 10, color: 'var(--text3)' }}>({opt.votes})</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Actions */}
                <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                  {!poll.closed && (
                    <button onClick={() => closePoll(poll.id)}
                      style={{ padding: '5px 12px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--bg3)', cursor: 'pointer', fontSize: 10, fontWeight: 600, color: 'var(--text3)', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Archive size={10} /> Close Poll
                    </button>
                  )}
                  <button onClick={() => deletePoll(poll.id)}
                    style={{ padding: '5px 12px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--bg3)', cursor: 'pointer', fontSize: 10, fontWeight: 600, color: 'var(--text3)', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 4 }}
                    onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                    onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                    <Trash2 size={10} /> Delete
                  </button>
                  {hasVoted && <span style={{ fontSize: 10, color: 'var(--brand)', display: 'flex', alignItems: 'center', gap: 3, marginLeft: 'auto' }}><Check size={10} /> You voted</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
