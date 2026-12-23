import { useState, useMemo } from 'react';
import {
  Palette, Plus, Trash2, Search, Star, StarOff,
  Eye, Grid3X3, List, Heart, MessageSquare, Tag,
  Layers, Image, Type, Hash,
  Briefcase, ClipboardList, Lightbulb, Megaphone,
} from 'lucide-react';

const LS_KEY = 'rtm-moodboard';
const SEED_MOOD = { boards: [
  { id: 1, name: 'Brand Inspiration', color: '#2196F3', created: Date.now()-14*86400000 },
  { id: 2, name: 'UI Ideas', color: '#0D47A1', created: Date.now()-7*86400000 },
], cards: [
  { id: 1, boardId: 1, type: 'note', content: 'Clean, minimal design with strong typography and lots of whitespace', color: '#2196F3', starred: true, created: Date.now()-10*86400000 },
  { id: 2, boardId: 1, type: 'color', content: '#1976D2', label: 'Brand Primary Blue', starred: false, created: Date.now()-9*86400000 },
  { id: 3, boardId: 1, type: 'note', content: 'Inspiration: Linear, Vercel, Raycast - fast, keyboard-first interfaces', color: '#1565C0', starred: true, created: Date.now()-8*86400000 },
  { id: 4, boardId: 2, type: 'note', content: 'Sidebar with collapsible sections and icon-only mode', color: '#0D47A1', starred: false, created: Date.now()-5*86400000 },
  { id: 5, boardId: 2, type: 'note', content: 'Dashboard cards with subtle hover animations and micro-interactions', color: '#1976D2', starred: false, created: Date.now()-3*86400000 },
]};
const load = () => { try { const d = JSON.parse(localStorage.getItem(LS_KEY)); return d && d.boards?.length ? d : SEED_MOOD; } catch { return SEED_MOOD; } };
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const CARD_TYPES = [
  { key: 'color', label: 'Color Swatch', icon: <Palette size={14} />, color: '#0D47A1' },
  { key: 'note', label: 'Text Note', icon: <Type size={14} />, color: '#2196F3' },
  { key: 'reference', label: 'Reference Link', icon: <Hash size={14} />, color: '#2196F3' },
  { key: 'idea', label: 'Idea', icon: <Star size={14} />, color: '#1976D2' },
];

const BOARD_THEMES = [
  { key: 'product', label: 'Product Design', Icon: Palette, color: '#0D47A1' },
  { key: 'brand', label: 'Brand Identity', Icon: Briefcase, color: '#2196F3' },
  { key: 'campaign', label: 'Campaign', Icon: Megaphone, color: '#1976D2' },
  { key: 'ux', label: 'UX Research', Icon: Search, color: '#1565C0' },
  { key: 'feature', label: 'Feature Concept', Icon: Lightbulb, color: '#2196F3' },
  { key: 'other', label: 'Other', Icon: ClipboardList, color: '#6b7280' },
];

// The brand blues, their light tints, and neutrals from navy to white.
const PRESET_COLORS = [
  '#0D47A1', '#1565C0', '#1976D2', '#2196F3', '#42A5F5', '#90CAF9',
  '#BBDEFB', '#E3F2FD', '#0a2540', '#1a1a2e', '#16213e', '#0f3460',
  '#2b2d42', '#334155', '#475569', '#64748b', '#8d99ae', '#94a3b8',
  '#cbd5e1', '#e2e8f0', '#edf2f4', '#f8fafc', '#ffffff', '#000000',
];

export default function MoodBoard() {
  const [data, setData] = useState(load);
  const [showNewBoard, setShowNewBoard] = useState(false);
  const [boardName, setBoardName] = useState('');
  const [boardTheme, setBoardTheme] = useState('product');
  const [activeBoard, setActiveBoard] = useState(null);
  const [showAddCard, setShowAddCard] = useState(false);
  const [cardType, setCardType] = useState('note');
  const [cardContent, setCardContent] = useState('');
  const [cardColor, setCardColor] = useState('#2196F3');
  const [cardTags, setCardTags] = useState('');
  const [searchQ, setSearchQ] = useState('');
  const [view, setView] = useState('grid');

  const persist = (next) => { setData(next); save(next); };

  const createBoard = () => {
    if (!boardName.trim()) return;
    const board = { id: Date.now(), name: boardName.trim(), theme: boardTheme, starred: false, created: Date.now() };
    persist({ ...data, boards: [board, ...data.boards] });
    setBoardName(''); setShowNewBoard(false); setActiveBoard(board.id);
  };

  const deleteBoard = (id) => {
    persist({ boards: data.boards.filter(b => b.id !== id), cards: data.cards.filter(c => c.boardId !== id) });
    if (activeBoard === id) setActiveBoard(null);
  };

  const toggleBoardStar = (id) => {
    persist({ ...data, boards: data.boards.map(b => b.id === id ? { ...b, starred: !b.starred } : b) });
  };

  const addCard = () => {
    if (!cardContent.trim() && cardType !== 'color') return;
    const card = {
      id: Date.now(), boardId: activeBoard, type: cardType,
      content: cardContent.trim(), color: cardColor,
      tags: cardTags.split(',').map(t => t.trim()).filter(Boolean),
      liked: false, created: Date.now(),
    };
    persist({ ...data, cards: [card, ...data.cards] });
    setCardContent(''); setCardTags(''); setShowAddCard(false);
  };

  const toggleLike = (cardId) => {
    persist({ ...data, cards: data.cards.map(c => c.id === cardId ? { ...c, liked: !c.liked } : c) });
  };

  const deleteCard = (cardId) => {
    persist({ ...data, cards: data.cards.filter(c => c.id !== cardId) });
  };

  const currentBoard = data.boards.find(b => b.id === activeBoard);
  const boardCards = useMemo(() => {
    if (!activeBoard) return [];
    let list = data.cards.filter(c => c.boardId === activeBoard);
    if (searchQ.trim()) {
      const q = searchQ.toLowerCase();
      list = list.filter(c => c.content.toLowerCase().includes(q) || c.tags.some(t => t.toLowerCase().includes(q)));
    }
    return list;
  }, [data.cards, activeBoard, searchQ]);

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Palette size={22} style={{ color: '#0D47A1' }} /> Mood Boards
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {data.boards.length} boards &middot; {data.cards.length} items &middot; Collect inspiration
          </p>
        </div>
        <button onClick={() => setShowNewBoard(!showNewBoard)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showNewBoard ? 'var(--bg3)' : 'var(--brand)', color: showNewBoard ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showNewBoard ? 'Cancel' : <><Plus size={14} /> New Board</>}
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8 }}>
        {[
          { label: 'Boards', value: data.boards.length, icon: <Layers size={14} />, color: '#0D47A1' },
          { label: 'Items', value: data.cards.length, icon: <Grid3X3 size={14} />, color: '#2196F3' },
          { label: 'Liked', value: data.cards.filter(c => c.liked).length, icon: <Heart size={14} />, color: '#C62828' },
          { label: 'Starred', value: data.boards.filter(b => b.starred).length, icon: <Star size={14} />, color: '#1976D2' },
        ].map(s => (
          <div key={s.label} style={{ ...cardBase, display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px' }}>
            <div style={{ color: s.color }}>{s.icon}</div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>{s.value}</div>
              <div style={{ fontSize: 10, color: 'var(--text3)', fontWeight: 600 }}>{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* New Board */}
      {showNewBoard && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>Create Board</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <input value={boardName} onChange={e => setBoardName(e.target.value)} placeholder="Board name..."
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 14, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {BOARD_THEMES.map(t => (
                <button key={t.key} onClick={() => setBoardTheme(t.key)}
                  style={{ padding: '5px 12px', borderRadius: 6, border: boardTheme === t.key ? `2px solid ${t.color}` : '1px solid var(--border)', background: boardTheme === t.key ? `${t.color}14` : 'var(--bg3)', color: boardTheme === t.key ? t.color : 'var(--text3)', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                  <t.Icon size={12} aria-hidden="true" style={{ verticalAlign: '-2px', flexShrink: 0 }} /> {t.label}
                </button>
              ))}
            </div>
          </div>
          <button onClick={createBoard} disabled={!boardName.trim()}
            style={{ width: '100%', marginTop: 12, padding: '10px', borderRadius: 10, border: 'none', background: boardName.trim() ? 'var(--brand)' : 'var(--bg3)', color: boardName.trim() ? '#fff' : 'var(--text3)', cursor: boardName.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Create Board
          </button>
        </div>
      )}

      {/* Board Selector */}
      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
        {data.boards.map(b => {
          const theme = BOARD_THEMES.find(t => t.key === b.theme) || BOARD_THEMES[5];
          const count = data.cards.filter(c => c.boardId === b.id).length;
          return (
            <button key={b.id} onClick={() => setActiveBoard(b.id)}
              style={{ ...cardBase, padding: '10px 14px', cursor: 'pointer', border: activeBoard === b.id ? `2px solid ${theme.color}` : '1px solid var(--border)', minWidth: 140, flexShrink: 0, textAlign: 'left' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                <span><theme.Icon size={12} aria-hidden="true" style={{ verticalAlign: '-2px', flexShrink: 0 }} /></span>
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>{b.name}</span>
                <button onClick={e => { e.stopPropagation(); toggleBoardStar(b.id); }}
                  style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', color: b.starred ? '#1976D2' : 'var(--text3)', padding: 0, display: 'flex' }}>
                  {b.starred ? <Star size={10} fill="#1976D2" /> : <StarOff size={10} />}
                </button>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 10, color: 'var(--text3)' }}>{count} items</span>
                <button onClick={e => { e.stopPropagation(); deleteBoard(b.id); }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex', fontSize: 10 }}
                  onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                  onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                  <Trash2 size={10} />
                </button>
              </div>
            </button>
          );
        })}
      </div>

      {/* Board Content */}
      {currentBoard && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 180, display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '0 12px' }}>
              <Search size={14} style={{ color: 'var(--text3)' }} />
              <input value={searchQ} onChange={e => setSearchQ(e.target.value)} placeholder="Search items..."
                style={{ flex: 1, background: 'transparent', border: 'none', padding: '8px 0', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit' }} />
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              {[{ key: 'grid', icon: <Grid3X3 size={14} /> }, { key: 'list', icon: <List size={14} /> }].map(v => (
                <button key={v.key} onClick={() => setView(v.key)}
                  style={{ padding: 6, borderRadius: 6, border: 'none', background: view === v.key ? 'var(--brand)' : 'var(--bg2)', color: view === v.key ? '#fff' : 'var(--text3)', cursor: 'pointer' }}>
                  {v.icon}
                </button>
              ))}
            </div>
            <button onClick={() => setShowAddCard(!showAddCard)}
              style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '6px 12px', borderRadius: 8, border: 'none', background: showAddCard ? 'var(--bg3)' : 'var(--brand)', color: showAddCard ? 'var(--text3)' : '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
              {showAddCard ? 'Cancel' : <><Plus size={12} /> Add</>}
            </button>
          </div>

          {/* Add card form */}
          {showAddCard && (
            <div style={cardBase}>
              <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                {CARD_TYPES.map(ct => (
                  <button key={ct.key} onClick={() => setCardType(ct.key)}
                    style={{ padding: '4px 10px', borderRadius: 6, border: cardType === ct.key ? `1px solid ${ct.color}` : '1px solid var(--border)', background: cardType === ct.key ? `${ct.color}14` : 'var(--bg3)', color: cardType === ct.key ? ct.color : 'var(--text3)', fontSize: 10, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 4 }}>
                    {ct.icon} {ct.label}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {cardType === 'color' ? (
                  <div>
                    <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase' }}>Pick Color</span>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                      {PRESET_COLORS.map(c => (
                        <button key={c} onClick={() => { setCardColor(c); setCardContent(c); }}
                          style={{ width: 28, height: 28, borderRadius: 6, background: c, border: cardColor === c ? '3px solid var(--text)' : '2px solid transparent', cursor: 'pointer' }} />
                      ))}
                    </div>
                    <input value={cardColor} onChange={e => { setCardColor(e.target.value); setCardContent(e.target.value); }} placeholder="#hex"
                      style={{ marginTop: 6, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'monospace', width: 120, boxSizing: 'border-box' }} />
                  </div>
                ) : (
                  <textarea value={cardContent} onChange={e => setCardContent(e.target.value)}
                    placeholder={cardType === 'reference' ? 'URL or reference...' : cardType === 'idea' ? 'Describe your idea...' : 'Write a note...'}
                    rows={3}
                    style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', resize: 'none', boxSizing: 'border-box' }} />
                )}
                <input value={cardTags} onChange={e => setCardTags(e.target.value)} placeholder="Tags (comma-separated)..."
                  style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
              </div>
              <button onClick={addCard}
                style={{ width: '100%', marginTop: 8, padding: '8px', borderRadius: 8, border: 'none', background: 'var(--brand)', color: '#fff', cursor: 'pointer', fontSize: 12, fontWeight: 700, fontFamily: 'inherit' }}>
                Add to Board
              </button>
            </div>
          )}

          {/* Cards */}
          {boardCards.length === 0 && (
            <div style={{ ...cardBase, textAlign: 'center', padding: 30 }}>
              <Palette size={28} style={{ color: 'var(--text3)', margin: '0 auto 8px' }} />
              <p style={{ color: 'var(--text3)', fontSize: 12, margin: 0 }}>Empty board — add items to start your mood board</p>
            </div>
          )}

          <div style={view === 'grid' ? { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 8 } : { display: 'flex', flexDirection: 'column', gap: 6 }}>
            {boardCards.map(card => {
              const ct = CARD_TYPES.find(t => t.key === card.type) || CARD_TYPES[1];
              return (
                <div key={card.id} style={{ ...cardBase, padding: view === 'grid' ? 12 : '8px 12px', borderTop: `3px solid ${card.type === 'color' ? card.color : ct.color}` }}>
                  {card.type === 'color' ? (
                    <div style={{ width: '100%', height: view === 'grid' ? 60 : 24, borderRadius: 6, background: card.color, marginBottom: 6 }} />
                  ) : null}
                  <div style={{ fontSize: 12, color: 'var(--text)', lineHeight: 1.5, marginBottom: card.tags.length > 0 ? 6 : 0 }}>
                    {card.type === 'color' ? (
                      <span style={{ fontFamily: 'monospace', fontSize: 11, fontWeight: 700 }}>{card.content}</span>
                    ) : card.content}
                  </div>
                  {card.tags.length > 0 && (
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 6 }}>
                      {card.tags.map(tag => (
                        <span key={tag} style={{ ...pillStyle('#2196F3'), fontSize: 8 }}>#{tag}</span>
                      ))}
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ ...pillStyle(ct.color), fontSize: 8 }}>{ct.label}</span>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button onClick={() => toggleLike(card.id)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: card.liked ? '#C62828' : 'var(--text3)', padding: 0, display: 'flex' }}>
                        <Heart size={12} fill={card.liked ? '#C62828' : 'none'} />
                      </button>
                      <button onClick={() => deleteCard(card.id)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                        onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                        onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {!currentBoard && data.boards.length === 0 && (
        <div style={{ ...cardBase, textAlign: 'center', padding: 40 }}>
          <Palette size={32} style={{ color: 'var(--text3)', margin: '0 auto 8px' }} />
          <p style={{ color: 'var(--text3)', fontSize: 13, margin: 0 }}>Create your first mood board</p>
        </div>
      )}
    </div>
  );
}
