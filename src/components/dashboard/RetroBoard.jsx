import { useState, useMemo } from 'react';
import { Plus, Trash2, ThumbsUp, MessageCircle, ArrowRight, Archive,
  Circle,
} from 'lucide-react';

const LS_KEY = 'rtm-retro';
const getData = () => { try { return JSON.parse(localStorage.getItem(LS_KEY) || '{"boards":[]}'); } catch { return { boards: [] }; } };
const saveData = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const COLUMNS = [
  { key: 'went_well', label: 'Went Well', Icon: Circle, color: '#1565C0' },
  { key: 'improve', label: 'To Improve', Icon: Circle, color: '#1976D2' },
  { key: 'actions', label: 'Action Items', Icon: Circle, color: '#C62828' },
];

export default function RetroBoard() {
  const [data, setData] = useState(getData);
  const [showNew, setShowNew] = useState(false);
  const [sprintName, setSprintName] = useState('');
  const [newItems, setNewItems] = useState({ went_well: '', improve: '', actions: '' });

  const activeBoardIdx = data.boards.findIndex(b => !b.archived);
  const board = activeBoardIdx >= 0 ? data.boards[activeBoardIdx] : null;

  const update = (fn) => {
    const next = { ...data, boards: [...data.boards] };
    fn(next);
    setData(next);
    saveData(next);
  };

  const createBoard = () => {
    if (!sprintName.trim()) return;
    update(d => {
      d.boards.unshift({ name: sprintName.trim(), created: Date.now(), archived: false, items: { went_well: [], improve: [], actions: [] } });
    });
    setSprintName('');
    setShowNew(false);
  };

  const addItem = (col) => {
    const text = newItems[col].trim();
    if (!text || activeBoardIdx < 0) return;
    update(d => {
      d.boards[activeBoardIdx].items[col].push({ id: Date.now(), text, votes: 0, comments: [] });
    });
    setNewItems(p => ({ ...p, [col]: '' }));
  };

  const voteItem = (col, id) => {
    update(d => {
      const item = d.boards[activeBoardIdx].items[col].find(i => i.id === id);
      if (item) item.votes++;
    });
  };

  const deleteItem = (col, id) => {
    update(d => {
      d.boards[activeBoardIdx].items[col] = d.boards[activeBoardIdx].items[col].filter(i => i.id !== id);
    });
  };

  const archiveBoard = () => {
    update(d => { d.boards[activeBoardIdx].archived = true; });
  };

  const archivedCount = data.boards.filter(b => b.archived).length;

  const totalItems = board ? Object.values(board.items).reduce((s, arr) => s + arr.length, 0) : 0;
  const totalVotes = board ? Object.values(board.items).reduce((s, arr) => s + arr.reduce((v, i) => v + i.votes, 0), 0) : 0;

  return (
    <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <MessageCircle size={16} style={{ color: '#0D47A1' }} />
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Retro Board</span>
          {board && (
            <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 6, background: 'rgba(13,71,161,0.1)', color: '#0D47A1' }}>
              {board.name}
            </span>
          )}
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          {board && (
            <button onClick={archiveBoard}
              style={{ background: 'var(--bg3)', border: 'none', cursor: 'pointer', fontSize: 10, color: 'var(--text3)', padding: '5px 10px', borderRadius: 6, fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 4 }}>
              <Archive size={10} /> Archive
            </button>
          )}
          <button onClick={() => setShowNew(!showNew)}
            style={{ background: showNew ? 'var(--bg3)' : '#0D47A1', border: 'none', cursor: 'pointer', fontSize: 10, fontWeight: 700, color: showNew ? 'var(--text3)' : '#fff', padding: '5px 12px', borderRadius: 6, fontFamily: 'inherit' }}>
            {showNew ? 'Cancel' : '+ New Sprint'}
          </button>
        </div>
      </div>

      {showNew && (
        <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
          <input value={sprintName} onChange={e => setSprintName(e.target.value)} placeholder="Sprint name (e.g. Sprint 23)..."
            onKeyDown={e => { if (e.key === 'Enter') createBoard(); }}
            style={{ flex: 1, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
          <button onClick={createBoard} disabled={!sprintName.trim()}
            style={{ padding: '7px 14px', borderRadius: 8, border: 'none', background: sprintName.trim() ? '#0D47A1' : 'var(--bg3)', color: sprintName.trim() ? '#fff' : 'var(--text3)', cursor: sprintName.trim() ? 'pointer' : 'default', fontSize: 11, fontWeight: 700, fontFamily: 'inherit' }}>
            Create
          </button>
        </div>
      )}

      {!board ? (
        <div style={{ textAlign: 'center', padding: 20 }}>
          <MessageCircle size={20} style={{ color: 'var(--text3)', margin: '0 auto 8px', display: 'block', opacity: 0.5 }} />
          <p style={{ fontSize: 12, color: 'var(--text3)', margin: '0 0 4px' }}>No active retro board</p>
          <p style={{ fontSize: 10, color: 'var(--text3)', margin: 0 }}>
            {archivedCount > 0 ? `${archivedCount} archived` : 'Create a sprint to start'}
          </p>
        </div>
      ) : (
        <>
          {/* Stats */}
          <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            <div style={{ flex: 1, background: 'var(--bg3)', borderRadius: 8, padding: '6px 10px', textAlign: 'center' }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>{totalItems}</div>
              <div style={{ fontSize: 9, color: 'var(--text3)' }}>Items</div>
            </div>
            <div style={{ flex: 1, background: 'var(--bg3)', borderRadius: 8, padding: '6px 10px', textAlign: 'center' }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#0D47A1' }}>{totalVotes}</div>
              <div style={{ fontSize: 9, color: 'var(--text3)' }}>Votes</div>
            </div>
            <div style={{ flex: 1, background: 'var(--bg3)', borderRadius: 8, padding: '6px 10px', textAlign: 'center' }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#C62828' }}>{board.items.actions.length}</div>
              <div style={{ fontSize: 9, color: 'var(--text3)' }}>Actions</div>
            </div>
          </div>

          {/* Columns */}
          <div style={{ display: 'flex', gap: 8, maxHeight: 280, overflowY: 'auto' }}>
            {COLUMNS.map(col => (
              <div key={col.key} style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 6 }}>
                  <col.Icon size={13} aria-hidden="true" fill={col.Icon === Circle ? col.color : 'none'} style={{ color: col.color, flexShrink: 0 }} />
                  <span style={{ fontSize: 10, fontWeight: 700, color: col.color }}>{col.label}</span>
                  <span style={{ fontSize: 9, color: 'var(--text3)', marginLeft: 'auto' }}>{board.items[col.key].length}</span>
                </div>

                {/* Add item */}
                <div style={{ display: 'flex', gap: 3, marginBottom: 6 }}>
                  <input value={newItems[col.key]} onChange={e => setNewItems(p => ({ ...p, [col.key]: e.target.value }))}
                    placeholder="Add..."
                    onKeyDown={e => { if (e.key === 'Enter') addItem(col.key); }}
                    style={{ flex: 1, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 6, padding: '5px 6px', color: 'var(--text)', fontSize: 10, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', minWidth: 0 }} />
                  <button onClick={() => addItem(col.key)} disabled={!newItems[col.key].trim()}
                    style={{ background: newItems[col.key].trim() ? col.color : 'var(--bg3)', border: 'none', borderRadius: 6, padding: '4px 6px', cursor: newItems[col.key].trim() ? 'pointer' : 'default', color: newItems[col.key].trim() ? '#fff' : 'var(--text3)', display: 'flex', alignItems: 'center' }}>
                    <Plus size={10} />
                  </button>
                </div>

                {/* Items */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {[...board.items[col.key]].sort((a, b) => b.votes - a.votes).map(item => (
                    <div key={item.id} style={{ background: `${col.color}08`, border: `1px solid ${col.color}20`, borderRadius: 8, padding: '6px 8px' }}>
                      <p style={{ fontSize: 10, color: 'var(--text2)', margin: '0 0 4px', lineHeight: 1.4, wordBreak: 'break-word' }}>{item.text}</p>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <button onClick={() => voteItem(col.key, item.id)}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3, fontSize: 9, color: item.votes > 0 ? col.color : 'var(--text3)', padding: 0 }}>
                          <ThumbsUp size={9} /> {item.votes}
                        </button>
                        <span style={{ flex: 1 }} />
                        <button onClick={() => deleteItem(col.key, item.id)}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                          onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                          onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                          <Trash2 size={9} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
