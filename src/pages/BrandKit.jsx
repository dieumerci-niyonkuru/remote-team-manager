import { useState, useMemo } from 'react';
import {
  Paintbrush, Plus, Trash2, Copy, Eye, Edit3,
  Type, Palette, Layers, Hash, Star, StarOff, Search,
  ClipboardList, Image, MessageSquare, Ruler, Sparkles,
} from 'lucide-react';

const LS_KEY = 'rtm-brandkit';
const load = () => {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || 'null') || {
      colors: [
        { id: 1, name: 'Primary', hex: '#1976D2', usage: 'Main brand color, CTAs, links' },
        { id: 2, name: 'Primary Light', hex: '#42A5F5', usage: 'Hover states, accents' },
        { id: 3, name: 'Primary Dark', hex: '#1565C0', usage: 'Headers, active states' },
        { id: 4, name: 'Success', hex: '#1565C0', usage: 'Success messages, positive indicators' },
        { id: 5, name: 'Warning', hex: '#1976D2', usage: 'Warnings, pending states' },
        { id: 6, name: 'Danger', hex: '#C62828', usage: 'Errors, destructive actions' },
      ],
      fonts: [
        { id: 1, name: 'Plus Jakarta Sans', usage: 'Primary UI font, headings, body', weights: '400, 500, 700, 800', category: 'sans-serif' },
        { id: 2, name: 'JetBrains Mono', usage: 'Code blocks, monospace elements', weights: '400, 500, 700', category: 'monospace' },
      ],
      guidelines: [
        { id: 1, title: 'Logo Usage', content: 'Always maintain clear space around the logo equal to the height of the logomark. Never stretch, rotate, or recolor the logo.', category: 'logo' },
        { id: 2, title: 'Tone of Voice', content: 'Professional but approachable. Clear and concise. Use active voice. Avoid jargon when possible.', category: 'voice' },
        { id: 3, title: 'Border Radius', content: 'Cards: 12px. Buttons: 10px. Inputs: 8px. Chips/pills: 20px. Avatars: 50%.', category: 'spacing' },
      ],
    };
  } catch { return { colors: [], fonts: [], guidelines: [] }; }
};
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const GUIDE_CATEGORIES = [
  { key: 'logo', label: 'Logo', Icon: Palette, color: '#0D47A1' },
  { key: 'voice', label: 'Voice & Tone', Icon: MessageSquare, color: '#2196F3' },
  { key: 'spacing', label: 'Spacing & Layout', Icon: Ruler, color: '#2196F3' },
  { key: 'imagery', label: 'Imagery', Icon: Image, color: '#1565C0' },
  { key: 'icons', label: 'Icons', Icon: Sparkles, color: '#1976D2' },
  { key: 'other', label: 'Other', Icon: ClipboardList, color: '#6b7280' },
];

export default function BrandKit() {
  const [data, setData] = useState(load);
  const [tab, setTab] = useState('colors');
  const [showAdd, setShowAdd] = useState(false);
  const [colorName, setColorName] = useState('');
  const [colorHex, setColorHex] = useState('#2196F3');
  const [colorUsage, setColorUsage] = useState('');
  const [fontName, setFontName] = useState('');
  const [fontUsage, setFontUsage] = useState('');
  const [fontWeights, setFontWeights] = useState('400, 700');
  const [fontCategory, setFontCategory] = useState('sans-serif');
  const [guideTitle, setGuideTitle] = useState('');
  const [guideContent, setGuideContent] = useState('');
  const [guideCat, setGuideCat] = useState('logo');

  const persist = (next) => { setData(next); save(next); };

  const copyColor = (hex) => { try { navigator.clipboard.writeText(hex); } catch {} };

  const addColor = () => {
    if (!colorName.trim()) return;
    const c = { id: Date.now(), name: colorName.trim(), hex: colorHex, usage: colorUsage.trim() };
    persist({ ...data, colors: [...data.colors, c] });
    setColorName(''); setColorUsage(''); setShowAdd(false);
  };

  const addFont = () => {
    if (!fontName.trim()) return;
    const f = { id: Date.now(), name: fontName.trim(), usage: fontUsage.trim(), weights: fontWeights, category: fontCategory };
    persist({ ...data, fonts: [...data.fonts, f] });
    setFontName(''); setFontUsage(''); setShowAdd(false);
  };

  const addGuideline = () => {
    if (!guideTitle.trim()) return;
    const g = { id: Date.now(), title: guideTitle.trim(), content: guideContent.trim(), category: guideCat };
    persist({ ...data, guidelines: [...data.guidelines, g] });
    setGuideTitle(''); setGuideContent(''); setShowAdd(false);
  };

  const deleteColor = (id) => persist({ ...data, colors: data.colors.filter(c => c.id !== id) });
  const deleteFont = (id) => persist({ ...data, fonts: data.fonts.filter(f => f.id !== id) });
  const deleteGuideline = (id) => persist({ ...data, guidelines: data.guidelines.filter(g => g.id !== id) });

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Paintbrush size={22} style={{ color: '#0D47A1' }} /> Brand Kit
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {data.colors.length} colors &middot; {data.fonts.length} fonts &middot; {data.guidelines.length} guidelines
          </p>
        </div>
        <button onClick={() => setShowAdd(!showAdd)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showAdd ? 'var(--bg3)' : 'var(--brand)', color: showAdd ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showAdd ? 'Cancel' : <><Plus size={14} /> Add</>}
        </button>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 6 }}>
        {[
          { key: 'colors', label: 'Colors', icon: <Palette size={12} /> },
          { key: 'typography', label: 'Typography', icon: <Type size={12} /> },
          { key: 'guidelines', label: 'Guidelines', icon: <Layers size={12} /> },
        ].map(t => (
          <button key={t.key} onClick={() => { setTab(t.key); setShowAdd(false); }}
            style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '6px 14px', borderRadius: 8, border: 'none', background: tab === t.key ? 'var(--brand)' : 'var(--bg2)', color: tab === t.key ? '#fff' : 'var(--text3)', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* Add Forms */}
      {showAdd && tab === 'colors' && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>Add Color</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 100px', gap: 8 }}>
              <input value={colorName} onChange={e => setColorName(e.target.value)} placeholder="Color name..."
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
              <input type="color" value={colorHex} onChange={e => setColorHex(e.target.value)}
                style={{ width: '100%', height: 38, border: '1px solid var(--border)', borderRadius: 8, cursor: 'pointer', boxSizing: 'border-box' }} />
            </div>
            <input value={colorUsage} onChange={e => setColorUsage(e.target.value)} placeholder="Usage guidelines..."
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
          </div>
          <button onClick={addColor} disabled={!colorName.trim()}
            style={{ width: '100%', marginTop: 12, padding: '10px', borderRadius: 10, border: 'none', background: colorName.trim() ? 'var(--brand)' : 'var(--bg3)', color: colorName.trim() ? '#fff' : 'var(--text3)', cursor: colorName.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Add Color
          </button>
        </div>
      )}

      {showAdd && tab === 'typography' && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>Add Font</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input value={fontName} onChange={e => setFontName(e.target.value)} placeholder="Font family name..."
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
              <select value={fontCategory} onChange={e => setFontCategory(e.target.value)}
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
                <option value="sans-serif">Sans-Serif</option>
                <option value="serif">Serif</option>
                <option value="monospace">Monospace</option>
                <option value="display">Display</option>
              </select>
            </div>
            <input value={fontWeights} onChange={e => setFontWeights(e.target.value)} placeholder="Weights (e.g. 400, 500, 700)..."
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <input value={fontUsage} onChange={e => setFontUsage(e.target.value)} placeholder="Usage..."
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
          </div>
          <button onClick={addFont} disabled={!fontName.trim()}
            style={{ width: '100%', marginTop: 12, padding: '10px', borderRadius: 10, border: 'none', background: fontName.trim() ? 'var(--brand)' : 'var(--bg3)', color: fontName.trim() ? '#fff' : 'var(--text3)', cursor: fontName.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Add Font
          </button>
        </div>
      )}

      {showAdd && tab === 'guidelines' && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>Add Guideline</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input value={guideTitle} onChange={e => setGuideTitle(e.target.value)} placeholder="Guideline title..."
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
              <select value={guideCat} onChange={e => setGuideCat(e.target.value)}
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
                {GUIDE_CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
              </select>
            </div>
            <textarea value={guideContent} onChange={e => setGuideContent(e.target.value)} placeholder="Guideline details..." rows={4}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', resize: 'none', boxSizing: 'border-box' }} />
          </div>
          <button onClick={addGuideline} disabled={!guideTitle.trim()}
            style={{ width: '100%', marginTop: 12, padding: '10px', borderRadius: 10, border: 'none', background: guideTitle.trim() ? 'var(--brand)' : 'var(--bg3)', color: guideTitle.trim() ? '#fff' : 'var(--text3)', cursor: guideTitle.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Add Guideline
          </button>
        </div>
      )}

      {/* Colors Tab */}
      {tab === 'colors' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 8 }}>
          {data.colors.map(c => (
            <div key={c.id} style={cardBase}>
              <div style={{ width: '100%', height: 60, borderRadius: 8, background: c.hex, marginBottom: 10 }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{c.name}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                    <code style={{ fontSize: 11, fontFamily: 'monospace', color: c.hex, fontWeight: 700 }}>{c.hex.toUpperCase()}</code>
                    <button onClick={() => copyColor(c.hex)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}>
                      <Copy size={10} />
                    </button>
                  </div>
                </div>
                <button onClick={() => deleteColor(c.id)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                  onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                  onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                  <Trash2 size={12} />
                </button>
              </div>
              {c.usage && <p style={{ fontSize: 10, color: 'var(--text3)', margin: '6px 0 0', lineHeight: 1.4 }}>{c.usage}</p>}
            </div>
          ))}
        </div>
      )}

      {/* Typography Tab */}
      {tab === 'typography' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {data.fonts.map(f => (
            <div key={f.id} style={cardBase}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', fontFamily: f.name }}>{f.name}</div>
                  <div style={{ display: 'flex', gap: 6, marginTop: 4, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span style={pillStyle('#0D47A1')}>{f.category}</span>
                    <span style={{ fontSize: 10, color: 'var(--text3)' }}>Weights: {f.weights}</span>
                  </div>
                  {f.usage && <p style={{ fontSize: 11, color: 'var(--text3)', margin: '6px 0 0' }}>{f.usage}</p>}
                </div>
                <button onClick={() => deleteFont(f.id)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                  onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                  onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                  <Trash2 size={12} />
                </button>
              </div>
              <div style={{ marginTop: 10, padding: '10px 12px', background: 'var(--bg3)', borderRadius: 8 }}>
                <div style={{ fontFamily: f.name, fontSize: 24, fontWeight: 800, color: 'var(--text)' }}>The quick brown fox</div>
                <div style={{ fontFamily: f.name, fontSize: 16, fontWeight: 400, color: 'var(--text2)', marginTop: 4 }}>jumps over the lazy dog — 0123456789</div>
                <div style={{ fontFamily: f.name, fontSize: 12, fontWeight: 500, color: 'var(--text3)', marginTop: 4 }}>ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Guidelines Tab */}
      {tab === 'guidelines' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {data.guidelines.map(g => {
            const cat = GUIDE_CATEGORIES.find(c => c.key === g.category) || GUIDE_CATEGORIES[5];
            return (
              <div key={g.id} style={{ ...cardBase, borderLeft: `4px solid ${cat.color}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                      <cat.Icon size={15} aria-hidden="true" style={{ flexShrink: 0 }} />
                      <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{g.title}</span>
                      <span style={pillStyle(cat.color)}>{cat.label}</span>
                    </div>
                    <p style={{ fontSize: 12, color: 'var(--text2)', margin: 0, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{g.content}</p>
                  </div>
                  <button onClick={() => deleteGuideline(g.id)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex', flexShrink: 0 }}
                    onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                    onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
