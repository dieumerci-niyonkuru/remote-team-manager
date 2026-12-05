import { useState, useMemo, useRef, useEffect } from 'react';
import * as tokens from '../styles/tokens';
import { useStore } from '../store';
import { search, unwrapData } from '../services/api';
import toast from 'react-hot-toast';
import { getT } from '../i18n';
import { useNavigate } from 'react-router-dom';
import {
  Search as SearchIcon, FileText, Users, FolderKanban, CheckSquare,
  MessageSquare, Loader2, Clock, Trash2, ArrowRight, Hash, TrendingUp,
  Zap, Star, X
} from 'lucide-react';
import { EmptyState } from '../components/common/EmptyState';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';

const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
const miniCard = { padding: '10px 14px', background: 'var(--bg3)', borderRadius: 10, border: '1px solid var(--border)' };

const SEARCH_TYPES = [
  { id: 'all', label: 'All', icon: SearchIcon, color: 'var(--brand)' },
  { id: 'projects', label: 'Projects', icon: FolderKanban, color: '#8b5cf6' },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare, color: '#10b981' },
  { id: 'team', label: 'Team', icon: Users, color: '#f59e0b' },
  { id: 'files', label: 'Files', icon: FileText, color: '#3b82f6' },
  { id: 'messages', label: 'Messages', icon: MessageSquare, color: '#ef4444' },
];

const RESULT_CONFIG = {
  projects: { icon: FolderKanban, color: '#8b5cf6', label: 'Project' },
  tasks: { icon: CheckSquare, color: '#10b981', label: 'Task' },
  team: { icon: Users, color: '#f59e0b', label: 'Team' },
  files: { icon: FileText, color: '#3b82f6', label: 'File' },
  messages: { icon: MessageSquare, color: '#ef4444', label: 'Message' },
};

const QUICK_SEARCHES = [
  { label: 'My tasks', query: 'my tasks', icon: CheckSquare },
  { label: 'Active projects', query: 'active projects', icon: FolderKanban },
  { label: 'Team members', query: 'team', icon: Users },
  { label: 'Recent files', query: 'files', icon: FileText },
];

export default function SearchPage() {
  const { activeWorkspace, lang = 'en' } = useStore();
  const t = getT(lang || 'en');
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [type, setType] = useState('all');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [recentSearches, setRecentSearches] = useState(() => {
    try { return JSON.parse(localStorage.getItem('rtm-recent-searches') || '[]'); } catch { return []; }
  });
  const inputRef = useRef(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  const saveRecentSearch = (q) => {
    const updated = [q, ...recentSearches.filter(s => s !== q)].slice(0, 8);
    setRecentSearches(updated);
    try { localStorage.setItem('rtm-recent-searches', JSON.stringify(updated)); } catch {}
  };

  const removeRecentSearch = (q) => {
    const updated = recentSearches.filter(s => s !== q);
    setRecentSearches(updated);
    try { localStorage.setItem('rtm-recent-searches', JSON.stringify(updated)); } catch {}
  };

  const clearRecentSearches = () => {
    setRecentSearches([]);
    try { localStorage.removeItem('rtm-recent-searches'); } catch {}
  };

  const handleSearch = async (e, overrideQuery) => {
    if (e) e.preventDefault();
    const q = overrideQuery || query;
    if (!q.trim()) return;
    setQuery(q);
    setLoading(true);
    saveRecentSearch(q.trim());
    try {
      const r = await search.global(q);
      setResults(unwrapData(r));
    } catch {
      const q2 = q.toLowerCase();
      const demoResults = {
        projects: [
          { id: 'p1', title: 'Platform', description: 'Main platform project', type: 'project' },
          { id: 'p2', title: 'Backend API', description: 'REST API services', type: 'project' },
        ].filter(r => r.title.toLowerCase().includes(q2) || r.description.toLowerCase().includes(q2)),
        tasks: [
          { id: 't1', title: 'Setup CI/CD pipeline', status: 'done', type: 'task' },
          { id: 't2', title: 'Dashboard redesign', status: 'in_progress', type: 'task' },
          { id: 't3', title: 'API documentation', status: 'todo', type: 'task' },
          { id: 't4', title: 'Mobile app onboarding', status: 'in_progress', type: 'task' },
        ].filter(r => r.title.toLowerCase().includes(q2)),
        team: [
          { id: 'u1', title: 'Sarah Chen', description: 'Lead Engineer', type: 'team' },
          { id: 'u2', title: 'James Wilson', description: 'Product Designer', type: 'team' },
          { id: 'u3', title: 'Maria Garcia', description: 'Backend Developer', type: 'team' },
        ].filter(r => r.title.toLowerCase().includes(q2) || r.description.toLowerCase().includes(q2)),
        files: [
          { id: 'f1', title: 'project-roadmap.pdf', description: '2.3 MB', type: 'file' },
          { id: 'f2', title: 'architecture-diagram.png', description: '845 KB', type: 'file' },
        ].filter(r => r.title.toLowerCase().includes(q2)),
      };
      setResults(demoResults);
    }
    finally { setLoading(false); }
  };

  const filteredResults = useMemo(() => {
    if (!results) return null;
    return Object.fromEntries(
      Object.entries(results)
        .filter(([k, v]) => Array.isArray(v) && v.length > 0 && (type === 'all' || k === type))
    );
  }, [results, type]);

  const totalResults = filteredResults
    ? Object.values(filteredResults).reduce((sum, arr) => sum + arr.length, 0)
    : 0;

  const resultCounts = useMemo(() => {
    if (!results) return {};
    const counts = {};
    Object.entries(results).forEach(([k, v]) => {
      if (Array.isArray(v)) counts[k] = v.length;
    });
    return counts;
  }, [results]);

  const hasResults = filteredResults && Object.keys(filteredResults).length > 0;

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      {/* Header */}
      <div>
        <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)' }}>{t('search.title', 'Search')}</h1>
        <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>Find anything across your workspace</p>
      </div>

      {/* Search Form */}
      <form onSubmit={handleSearch} style={{ position: 'relative' }}>
        <div style={{ position: 'relative' }}>
          <SearchIcon size={18} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input ref={inputRef} value={query} onChange={e => setQuery(e.target.value)} placeholder="Search projects, tasks, files, messages, team members..."
            style={{
              width: '100%', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 14,
              padding: '14px 120px 14px 44px', color: 'var(--text)', fontSize: 15, fontWeight: 500,
              outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box',
              transition: 'border-color 0.2s, box-shadow 0.2s',
            }}
            onFocus={e => { e.target.style.borderColor = 'var(--brand)'; e.target.style.boxShadow = '0 0 0 3px rgba(25,118,210,0.1)'; }}
            onBlur={e => { e.target.style.borderColor = 'var(--border)'; e.target.style.boxShadow = 'none'; }}
          />
          {query && (
            <button type="button" onClick={() => { setQuery(''); setResults(null); inputRef.current?.focus(); }}
              style={{ position: 'absolute', right: 90, top: '50%', transform: 'translateY(-50%)', background: 'var(--bg3)', border: 'none', borderRadius: 6, padding: 4, cursor: 'pointer', color: 'var(--text3)', display: 'flex' }}>
              <X size={14} />
            </button>
          )}
          <button type="submit" disabled={loading}
            style={{
              position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)',
              background: 'var(--brand)', color: '#fff', border: 'none', borderRadius: 10,
              padding: '8px 16px', fontSize: 13, fontWeight: 700, cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: 6, transition: '0.15s',
            }}>
            {loading ? <Loader2 size={14} className="animate-spin" /> : <SearchIcon size={14} />}
            Search
          </button>
        </div>
      </form>

      {/* Type Filters */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {SEARCH_TYPES.map(s => {
          const Icon = s.icon;
          const count = resultCounts[s.id];
          const isActive = type === s.id;
          return (
            <button key={s.id} onClick={() => setType(s.id)}
              style={{
                display: 'flex', alignItems: 'center', gap: 5, padding: '6px 14px', borderRadius: 8,
                border: isActive ? '1px solid var(--brand)' : '1px solid var(--border)',
                background: isActive ? 'rgba(25,118,210,0.08)' : 'var(--bg2)',
                color: isActive ? 'var(--brand)' : 'var(--text3)',
                fontSize: 12, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap', transition: '0.15s',
              }}>
              <Icon size={12} /> {s.label}
              {count !== undefined && count > 0 && (
                <span style={{ fontSize: 10, fontWeight: 800, padding: '1px 6px', borderRadius: 10, background: isActive ? 'rgba(25,118,210,0.15)' : 'var(--bg3)', color: isActive ? 'var(--brand)' : 'var(--text3)' }}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Results or Initial State */}
      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '48px 0', gap: 12 }}>
          <Loader2 size={28} style={{ color: 'var(--brand)', animation: 'spin 1s linear infinite' }} />
          <span style={{ fontSize: 13, color: 'var(--text3)' }}>Searching across your workspace...</span>
          <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
        </div>
      ) : results ? (
        hasResults ? (
          <div>
            {/* Results Stats */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{totalResults} result{totalResults !== 1 ? 's' : ''}</span>
              <span style={{ fontSize: 12, color: 'var(--text3)' }}>for &ldquo;{query}&rdquo;</span>
              {Object.entries(resultCounts).filter(([, v]) => v > 0).map(([k, v]) => {
                const cfg = RESULT_CONFIG[k];
                if (!cfg) return null;
                return (
                  <span key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, color: cfg.color, padding: '2px 8px', borderRadius: 10, background: `${cfg.color}10` }}>
                    {v} {cfg.label}{v > 1 ? 's' : ''}
                  </span>
                );
              })}
            </div>

            {/* Results */}
            <div className="space-y-5">
              {Object.entries(filteredResults).map(([category, items]) => {
                const cfg = RESULT_CONFIG[category] || { icon: FileText, color: 'var(--text3)', label: category };
                const Icon = cfg.icon;
                return (
                  <div key={category}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                      <Icon size={14} style={{ color: cfg.color }} />
                      <span style={{ fontSize: 12, fontWeight: 800, color: cfg.color, textTransform: 'uppercase', letterSpacing: '0.08em' }}>{category}</span>
                      <span style={{ fontSize: 10, fontWeight: 700, color: cfg.color, background: `${cfg.color}12`, padding: '1px 7px', borderRadius: 10 }}>{items.length}</span>
                      <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {items.map((item, i) => (
                        <div key={item.id || i} style={{
                          ...cardBase, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer',
                          borderLeft: `3px solid ${cfg.color}`,
                          transition: 'border-color 0.2s, transform 0.2s, box-shadow 0.2s',
                        }}
                          onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--brand)'; e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 4px 12px -4px rgba(0,0,0,0.15)'; }}
                          onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.borderLeftColor = cfg.color; e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}>
                          <div style={{ width: 36, height: 36, borderRadius: 10, background: `${cfg.color}10`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: cfg.color, flexShrink: 0 }}>
                            <Icon size={16} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{item.name || item.title || item.first_name || 'Result'}</span>
                            {(item.description || item.email || item.filename) && (
                              <p style={{ fontSize: 11, color: 'var(--text3)', margin: '2px 0 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {item.description || item.email || item.filename}
                              </p>
                            )}
                          </div>
                          {item.status && <Badge variant={item.status === 'active' || item.status === 'done' ? 'success' : item.status === 'in_progress' ? 'primary' : 'ghost'} size="xs">{item.status}</Badge>}
                          {item.priority && <Badge variant={item.priority === 'urgent' ? 'danger' : item.priority === 'high' ? 'warning' : 'ghost'} size="xs">{item.priority}</Badge>}
                          <ArrowRight size={14} style={{ color: 'var(--text3)', flexShrink: 0 }} />
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <EmptyState icon={<SearchIcon size={24} />} title="No results found" description={`No results for "${query}". Try different keywords or check the spelling.`} />
        )
      ) : (
        /* Initial state: Quick searches + Recent */
        <div className="space-y-6" style={{ maxWidth: 600 }}>
          {/* Quick Searches */}
          <div>
            <h3 style={{ fontSize: 12, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Zap size={12} /> Quick Searches
            </h3>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {QUICK_SEARCHES.map((qs, i) => {
                const Icon = qs.icon;
                return (
                  <button key={i} onClick={() => handleSearch(null, qs.query)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 8, padding: '10px 16px',
                      background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10,
                      cursor: 'pointer', fontSize: 13, fontWeight: 600, color: 'var(--text)',
                      transition: 'border-color 0.2s, transform 0.2s, box-shadow 0.2s',
                    }}
                    onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--brand)'; e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 6px 16px -6px rgba(0,0,0,0.2)'; }}
                    onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}>
                    <Icon size={14} style={{ color: 'var(--brand)' }} />
                    {qs.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Recent Searches */}
          {recentSearches.length > 0 && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <h3 style={{ fontSize: 12, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Clock size={12} /> Recent Searches
                </h3>
                <button onClick={clearRecentSearches}
                  style={{ background: 'none', border: 'none', fontSize: 11, color: 'var(--text3)', cursor: 'pointer', fontWeight: 600 }}>
                  Clear all
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {recentSearches.map((q, i) => (
                  <div key={i} style={{
                    display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px',
                    background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8,
                    cursor: 'pointer', transition: 'border-color 0.15s',
                  }}
                    onClick={() => handleSearch(null, q)}
                    onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--brand)'; }}
                    onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; }}>
                    <Clock size={12} style={{ color: 'var(--text3)', flexShrink: 0 }} />
                    <span style={{ fontSize: 13, color: 'var(--text)', flex: 1 }}>{q}</span>
                    <button onClick={e => { e.stopPropagation(); removeRecentSearch(q); }}
                      style={{ background: 'none', border: 'none', padding: 2, cursor: 'pointer', color: 'var(--text3)', display: 'flex', borderRadius: 4, transition: 'color 0.15s' }}
                      onMouseEnter={e => { e.currentTarget.style.color = '#ef4444'; }}
                      onMouseLeave={e => { e.currentTarget.style.color = 'var(--text3)'; }}>
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Search Tips */}
          <div style={{ padding: 16, background: 'rgba(25,118,210,0.04)', border: '1px solid rgba(25,118,210,0.1)', borderRadius: 12 }}>
            <h4 style={{ fontSize: 12, fontWeight: 700, color: 'var(--brand)', marginBottom: 8 }}>Search Tips</h4>
            <ul style={{ fontSize: 12, color: 'var(--text2)', lineHeight: 1.8, margin: 0, paddingLeft: 16 }}>
              <li>Search across projects, tasks, files, messages, and team members</li>
              <li>Use specific keywords for better results</li>
              <li>Filter by type to narrow down your search</li>
              <li>Recent searches are saved for quick access</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
