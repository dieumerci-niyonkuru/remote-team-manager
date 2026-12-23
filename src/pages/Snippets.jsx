import { useState, useMemo } from 'react';
import {
  Code2, Plus, Trash2, Copy, Check, Search, Star, StarOff,
  ChevronDown, ChevronUp, Eye, Tag, Clock, Users, Edit3, X,
  ClipboardList, Globe, Package, Palette, Settings, Wrench,
  Bug,
} from 'lucide-react';

const LS_KEY = 'rtm-snippets';
const SEED_SNIPPETS = [
  { id: 1, title: 'useDebounce Hook', language: 'javascript', code: 'function useDebounce(value, delay) {\n  const [debounced, setDebounced] = useState(value);\n  useEffect(() => {\n    const timer = setTimeout(() => setDebounced(value), delay);\n    return () => clearTimeout(timer);\n  }, [value, delay]);\n  return debounced;\n}', tags: ['react', 'hooks'], starred: true, created: Date.now()-5*86400000 },
  { id: 2, title: 'API Error Handler', language: 'typescript', code: 'async function apiCall<T>(fn: () => Promise<T>): Promise<[T, null] | [null, Error]> {\n  try {\n    const result = await fn();\n    return [result, null];\n  } catch (err) {\n    return [null, err as Error];\n  }\n}', tags: ['api', 'error-handling'], starred: false, created: Date.now()-10*86400000 },
  { id: 3, title: 'Python Retry Decorator', language: 'python', code: 'import time\nfrom functools import wraps\n\ndef retry(max_attempts=3, delay=1):\n    def decorator(func):\n        @wraps(func)\n        def wrapper(*args, **kwargs):\n            for attempt in range(max_attempts):\n                try:\n                    return func(*args, **kwargs)\n                except Exception as e:\n                    if attempt == max_attempts - 1:\n                        raise\n                    time.sleep(delay * (attempt + 1))\n        return wrapper\n    return decorator', tags: ['python', 'resilience'], starred: true, created: Date.now()-15*86400000 },
];
const load = () => { try { const d = JSON.parse(localStorage.getItem(LS_KEY)); return d?.length ? d : SEED_SNIPPETS; } catch { return SEED_SNIPPETS; } };
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

const LANGUAGES = [
  { key: 'javascript', label: 'JavaScript', color: '#1976D2', ext: 'js' },
  { key: 'typescript', label: 'TypeScript', color: '#2196F3', ext: 'ts' },
  { key: 'python', label: 'Python', color: '#1565C0', ext: 'py' },
  { key: 'html', label: 'HTML', color: '#C62828', ext: 'html' },
  { key: 'css', label: 'CSS', color: '#0D47A1', ext: 'css' },
  { key: 'sql', label: 'SQL', color: '#2196F3', ext: 'sql' },
  { key: 'bash', label: 'Bash/Shell', color: '#6b7280', ext: 'sh' },
  { key: 'json', label: 'JSON', color: '#2196F3', ext: 'json' },
  { key: 'markdown', label: 'Markdown', color: '#2196F3', ext: 'md' },
  { key: 'go', label: 'Go', color: '#00ADD8', ext: 'go' },
  { key: 'rust', label: 'Rust', color: '#b7410e', ext: 'rs' },
  { key: 'java', label: 'Java', color: '#e76f00', ext: 'java' },
  { key: 'other', label: 'Other', color: '#6b7280', ext: 'txt' },
];

const COLLECTIONS = [
  { key: 'utils', label: 'Utilities', Icon: Wrench },
  { key: 'api', label: 'API Patterns', Icon: Globe },
  { key: 'ui', label: 'UI Components', Icon: Palette },
  { key: 'config', label: 'Configuration', Icon: Settings },
  { key: 'debug', label: 'Debugging', Icon: Bug },
  { key: 'templates', label: 'Templates', Icon: ClipboardList },
  { key: 'other', label: 'Other', Icon: Package },
];

export default function Snippets() {
  const [snippets, setSnippets] = useState(load);
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [language, setLanguage] = useState('javascript');
  const [collection, setCollection] = useState('utils');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [searchQ, setSearchQ] = useState('');
  const [filterLang, setFilterLang] = useState('all');
  const [filterColl, setFilterColl] = useState('all');
  const [expandedId, setExpandedId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editCode, setEditCode] = useState('');

  const persist = (next) => { setSnippets(next); save(next); };

  const addSnippet = () => {
    if (!title.trim() || !code.trim()) return;
    const snippet = {
      id: Date.now(), title: title.trim(), code: code.trim(), language, collection,
      description: description.trim(), tags: tags.split(',').map(t => t.trim()).filter(Boolean),
      starred: false, views: 0, created: Date.now(), updated: Date.now(),
    };
    persist([snippet, ...snippets]);
    setTitle(''); setCode(''); setDescription(''); setTags(''); setShowNew(false);
  };

  const deleteSnippet = (id) => persist(snippets.filter(s => s.id !== id));
  const toggleStar = (id) => persist(snippets.map(s => s.id === id ? { ...s, starred: !s.starred } : s));

  const copyCode = (snippet) => {
    navigator.clipboard?.writeText(snippet.code);
    setCopiedId(snippet.id);
    setTimeout(() => setCopiedId(null), 2000);
    persist(snippets.map(s => s.id === snippet.id ? { ...s, views: (s.views || 0) + 1 } : s));
  };

  const startEdit = (snippet) => { setEditingId(snippet.id); setEditCode(snippet.code); };
  const saveEdit = (id) => {
    persist(snippets.map(s => s.id === id ? { ...s, code: editCode, updated: Date.now() } : s));
    setEditingId(null);
  };

  const filtered = useMemo(() => {
    let list = snippets;
    if (filterLang !== 'all') list = list.filter(s => s.language === filterLang);
    if (filterColl !== 'all') list = list.filter(s => s.collection === filterColl);
    if (searchQ.trim()) {
      const q = searchQ.toLowerCase();
      list = list.filter(s =>
        s.title.toLowerCase().includes(q) || s.code.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) || s.tags.some(t => t.toLowerCase().includes(q))
      );
    }
    return list;
  }, [snippets, filterLang, filterColl, searchQ]);

  const starred = useMemo(() => snippets.filter(s => s.starred), [snippets]);
  const langCounts = useMemo(() => {
    const c = {};
    snippets.forEach(s => { c[s.language] = (c[s.language] || 0) + 1; });
    return c;
  }, [snippets]);

  const timeAgo = (ts) => {
    const d = Date.now() - ts;
    if (d < 3600000) return `${Math.floor(d / 60000)}m ago`;
    if (d < 86400000) return `${Math.floor(d / 3600000)}h ago`;
    return new Date(ts).toLocaleDateString();
  };

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Code2 size={22} style={{ color: 'var(--brand)' }} /> Snippets
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {snippets.length} snippets &middot; {Object.keys(langCounts).length} languages &middot; Share and reuse code
          </p>
        </div>
        <button onClick={() => setShowNew(!showNew)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showNew ? 'var(--bg3)' : 'var(--brand)', color: showNew ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showNew ? 'Cancel' : <><Plus size={14} /> New Snippet</>}
        </button>
      </div>

      {/* Language pills */}
      <div style={{ display: 'flex', gap: 4, overflowX: 'auto', paddingBottom: 4 }}>
        <button onClick={() => setFilterLang('all')}
          style={{ padding: '4px 10px', borderRadius: 6, border: filterLang === 'all' ? '1px solid var(--brand)' : '1px solid var(--border)', background: filterLang === 'all' ? 'rgba(25,118,210,0.08)' : 'transparent', color: filterLang === 'all' ? 'var(--brand)' : 'var(--text3)', fontSize: 10, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}>
          All ({snippets.length})
        </button>
        {LANGUAGES.filter(l => langCounts[l.key]).map(l => (
          <button key={l.key} onClick={() => setFilterLang(filterLang === l.key ? 'all' : l.key)}
            style={{ padding: '4px 10px', borderRadius: 6, border: filterLang === l.key ? `1px solid ${l.color}` : '1px solid var(--border)', background: filterLang === l.key ? `${l.color}08` : 'transparent', color: filterLang === l.key ? l.color : 'var(--text3)', fontSize: 10, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}>
            {l.label} ({langCounts[l.key]})
          </button>
        ))}
      </div>

      {/* Search + Collection filter */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 200, display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '0 12px' }}>
          <Search size={14} style={{ color: 'var(--text3)' }} />
          <input value={searchQ} onChange={e => setSearchQ(e.target.value)} placeholder="Search snippets, code, tags..."
            style={{ flex: 1, background: 'transparent', border: 'none', padding: '10px 0', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit' }} />
        </div>
        <select value={filterColl} onChange={e => setFilterColl(e.target.value)}
          style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 12px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
          <option value="all">All Collections</option>
          {COLLECTIONS.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
        </select>
      </div>

      {/* New Form */}
      {showNew && (
        <div style={cardBase}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>New Snippet</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Snippet title..."
              style={{ gridColumn: '1 / -1', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 14, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <input value={description} onChange={e => setDescription(e.target.value)} placeholder="Description (optional)..."
              style={{ gridColumn: '1 / -1', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <textarea value={code} onChange={e => setCode(e.target.value)} placeholder="Paste your code here..."
              rows={8} style={{ gridColumn: '1 / -1', background: '#1a1a2e', border: '1px solid var(--border)', borderRadius: 8, padding: '10px', color: '#e2e8f0', fontSize: 13, fontFamily: 'Fira Code, Consolas, Monaco, monospace', outline: 'none', resize: 'vertical', boxSizing: 'border-box', lineHeight: 1.6, tabSize: 2 }} />
            <select value={language} onChange={e => setLanguage(e.target.value)}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
              {LANGUAGES.map(l => <option key={l.key} value={l.key}>{l.label}</option>)}
            </select>
            <select value={collection} onChange={e => setCollection(e.target.value)}
              style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', color: 'var(--text)', fontSize: 12, fontFamily: 'inherit', outline: 'none' }}>
              {COLLECTIONS.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
            </select>
            <input value={tags} onChange={e => setTags(e.target.value)} placeholder="Tags (comma separated)..."
              style={{ gridColumn: '1 / -1', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 12, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
          </div>
          <button onClick={addSnippet} disabled={!title.trim() || !code.trim()}
            style={{ width: '100%', padding: '10px', borderRadius: 10, border: 'none', background: title.trim() && code.trim() ? 'var(--brand)' : 'var(--bg3)', color: title.trim() && code.trim() ? '#fff' : 'var(--text3)', cursor: title.trim() && code.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
            Save Snippet
          </button>
        </div>
      )}

      {/* Starred */}
      {starred.length > 0 && filterLang === 'all' && filterColl === 'all' && !searchQ && (
        <div>
          <h3 style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', margin: '0 0 8px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Starred</h3>
          <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
            {starred.map(s => {
              const lang = LANGUAGES.find(l => l.key === s.language);
              return (
                <div key={s.id} onClick={() => setExpandedId(expandedId === s.id ? null : s.id)}
                  style={{ ...cardBase, padding: '10px 14px', minWidth: 180, flexShrink: 0, cursor: 'pointer', borderLeft: `3px solid ${lang?.color || 'var(--brand)'}` }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>{s.title}</div>
                  <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 2 }}>{lang?.label} · {s.code.split('\n').length} lines</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Snippet List */}
      {filtered.length === 0 && (
        <div style={{ ...cardBase, textAlign: 'center', padding: 40 }}>
          <Code2 size={32} style={{ color: 'var(--text3)', margin: '0 auto 8px' }} />
          <p style={{ color: 'var(--text3)', fontSize: 13, margin: 0 }}>No snippets found</p>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {filtered.map(snippet => {
          const lang = LANGUAGES.find(l => l.key === snippet.language) || LANGUAGES[12];
          const coll = COLLECTIONS.find(c => c.key === snippet.collection);
          const isExpanded = expandedId === snippet.id;
          const isEditing = editingId === snippet.id;
          const isCopied = copiedId === snippet.id;
          const lineCount = snippet.code.split('\n').length;
          return (
            <div key={snippet.id} style={{ ...cardBase, borderLeft: `3px solid ${lang.color}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
                onClick={() => setExpandedId(isExpanded ? null : snippet.id)}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{snippet.title}</span>
                    <span style={pillStyle(lang.color)}>{lang.label}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3, flexWrap: 'wrap' }}>
                    {coll && <span style={{ fontSize: 9, color: 'var(--text3)' }}><coll.Icon size={12} aria-hidden="true" style={{ verticalAlign: '-2px', flexShrink: 0 }} /> {coll.label}</span>}
                    <span style={{ fontSize: 9, color: 'var(--text3)' }}>{lineCount} lines</span>
                    <span style={{ fontSize: 9, color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 2 }}><Eye size={8} /> {snippet.views || 0}</span>
                    <span style={{ fontSize: 9, color: 'var(--text3)' }}>{timeAgo(snippet.updated || snippet.created)}</span>
                    {snippet.tags.length > 0 && snippet.tags.slice(0, 3).map(tag => (
                      <span key={tag} style={pillStyle('#6b7280')}>{tag}</span>
                    ))}
                  </div>
                </div>
                <button onClick={e => { e.stopPropagation(); copyCode(snippet); }}
                  style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '5px 10px', borderRadius: 6, border: 'none', background: isCopied ? '#1565C0' : 'var(--brand)', color: '#fff', cursor: 'pointer', fontSize: 10, fontWeight: 700, fontFamily: 'inherit' }}>
                  {isCopied ? <><Check size={10} /> Copied</> : <><Copy size={10} /> Copy</>}
                </button>
                <button onClick={e => { e.stopPropagation(); toggleStar(snippet.id); }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: snippet.starred ? '#1976D2' : 'var(--text3)', padding: 0, display: 'flex' }}>
                  {snippet.starred ? <Star size={14} fill="#1976D2" /> : <StarOff size={14} />}
                </button>
                <button onClick={e => { e.stopPropagation(); deleteSnippet(snippet.id); }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                  onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                  onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                  <Trash2 size={13} />
                </button>
                {isExpanded ? <ChevronUp size={14} style={{ color: 'var(--text3)' }} /> : <ChevronDown size={14} style={{ color: 'var(--text3)' }} />}
              </div>

              {isExpanded && (
                <div style={{ marginTop: 10 }}>
                  {snippet.description && <p style={{ fontSize: 12, color: 'var(--text2)', margin: '0 0 8px', lineHeight: 1.5 }}>{snippet.description}</p>}
                  {isEditing ? (
                    <div>
                      <textarea value={editCode} onChange={e => setEditCode(e.target.value)}
                        rows={Math.min(lineCount + 2, 20)}
                        style={{ width: '100%', background: '#1a1a2e', border: '1px solid var(--border)', borderRadius: 8, padding: '12px', color: '#e2e8f0', fontSize: 13, fontFamily: 'Fira Code, Consolas, Monaco, monospace', outline: 'none', resize: 'vertical', boxSizing: 'border-box', lineHeight: 1.6, tabSize: 2 }} />
                      <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                        <button onClick={() => saveEdit(snippet.id)}
                          style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '5px 12px', borderRadius: 6, border: 'none', background: 'var(--brand)', color: '#fff', cursor: 'pointer', fontSize: 11, fontWeight: 700, fontFamily: 'inherit' }}>
                          <Check size={12} /> Save
                        </button>
                        <button onClick={() => setEditingId(null)}
                          style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '5px 12px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--bg3)', color: 'var(--text3)', cursor: 'pointer', fontSize: 11, fontWeight: 600, fontFamily: 'inherit' }}>
                          <X size={12} /> Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ position: 'relative' }}>
                      <button onClick={() => startEdit(snippet)}
                        style={{ position: 'absolute', top: 8, right: 8, background: 'rgba(255,255,255,0.1)', border: 'none', borderRadius: 4, padding: '3px 6px', cursor: 'pointer', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 3, fontSize: 10 }}>
                        <Edit3 size={10} /> Edit
                      </button>
                      <pre style={{ background: '#1a1a2e', border: '1px solid var(--border)', borderRadius: 8, padding: '12px', color: '#e2e8f0', fontSize: 13, fontFamily: 'Fira Code, Consolas, Monaco, monospace', overflow: 'auto', maxHeight: 400, margin: 0, lineHeight: 1.6, tabSize: 2 }}>
                        <code>{snippet.code}</code>
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
