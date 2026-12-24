import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store';
import useLinkParam from '../hooks/useLinkParam';
import { wiki, unwrapData } from '../services/api';
import toast from 'react-hot-toast';
import { movedToTrash } from '../utils/trashToast';
import { getT } from '../i18n';
import { format } from 'date-fns';
import {
  BookOpen, Plus, Search, FileText, ChevronRight, Clock, Eye, X, Trash2,
  Edit3, ArrowLeft, RotateCcw, Star, StarOff, RefreshCw, Hash, TrendingUp,
  Bookmark, BookMarked, ArrowUpDown, LayoutGrid, List, Tag, Users, Copy,
  ClipboardList, Lock, Package, Palette, Plug, Rocket, Wrench,
} from 'lucide-react';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';

const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
const miniCard = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 14px' };
const inputStyle = { width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 12px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', transition: 'border-color 0.2s, box-shadow 0.2s' };

const LS_KEY = 'rtm-wiki-bookmarks';
const getBookmarks = () => { try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]'); } catch { return []; } };

const readingTime = (text) => {
  if (!text) return '< 1 min';
  const words = text.trim().split(/\s+/).length;
  const mins = Math.max(1, Math.round(words / 200));
  return `${mins} min read`;
};

const SORT_OPTIONS = [
  { key: 'recent', label: 'Most Recent' },
  { key: 'title', label: 'Title A-Z' },
  { key: 'views', label: 'Most Viewed' },
];

const CATEGORY_ICONS = {
  onboarding: Rocket, guides: BookOpen, api: Plug, engineering: Wrench, design: Palette,
  product: Package, hr: Users, security: Lock, general: ClipboardList,
};

function CategoryIcon({ category, size = 12 }) {
  const Icon = CATEGORY_ICONS[String(category || '').toLowerCase()] || FileText;
  return <Icon size={size} aria-hidden="true" style={{ flexShrink: 0 }} />;
}

export default function Wiki() {
  const { activeWorkspace, lang = 'en' } = useStore();
  const t = getT(lang || 'en');
  const navigate = useNavigate();
  const [articles, setArticles] = useState([]);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [view, setView] = useState('list');
  const [activeArticle, setActiveArticle] = useState(null);
  const [articleDetail, setArticleDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ title: '', content: '', category: '' });
  const [saving, setSaving] = useState(false);
  const [revisions, setRevisions] = useState([]);
  const [showRevisions, setShowRevisions] = useState(false);
  const [loadingRevisions, setLoadingRevisions] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortBy, setSortBy] = useState('recent');
  const [viewMode, setViewMode] = useState('grid');
  const [bookmarks, setBookmarks] = useState(getBookmarks);
  const [demoMode, setDemoMode] = useState(false);

  useEffect(() => { if (activeWorkspace && view === 'list') load(); }, [activeWorkspace?.id, view]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await wiki.list(search || undefined, activeWorkspace?.id);
      setArticles(unwrapData(res));
    } catch {
      setDemoMode(true);
      setArticles([
        { id: 'w1', title: 'Getting Started Guide', content: 'Welcome to RemoTeam! This guide will help you set up your workspace and get familiar with all the features available to your team.\n\n## Quick Setup\n1. Create a workspace\n2. Invite your team\n3. Set up your first project\n4. Start collaborating!', category: 'onboarding', views: 142, author: { id: 'u1', first_name: 'Sarah', last_name: 'Chen' }, updated_at: new Date(Date.now() - 86400000).toISOString() },
        { id: 'w2', title: 'API Documentation', content: 'REST API reference for integrating with RemoTeam.\n\n## Authentication\nAll API requests require a Bearer token.\n\n## Endpoints\n- GET /api/projects - List projects\n- POST /api/tasks - Create task\n- PUT /api/tasks/:id - Update task', category: 'api', views: 89, author: { id: 'u2', first_name: 'James', last_name: 'Wilson' }, updated_at: new Date(Date.now() - 86400000*3).toISOString() },
        { id: 'w3', title: 'Engineering Standards', content: 'Code review guidelines, branching strategy, and deployment processes for the engineering team.', category: 'engineering', views: 67, author: { id: 'u1', first_name: 'Sarah', last_name: 'Chen' }, updated_at: new Date(Date.now() - 86400000*5).toISOString() },
        { id: 'w4', title: 'Design System', content: 'Color palette, typography, components and spacing guidelines for consistent UI across all products.', category: 'design', views: 54, author: { id: 'u3', first_name: 'Maria', last_name: 'Garcia' }, updated_at: new Date(Date.now() - 86400000*7).toISOString() },
        { id: 'w5', title: 'Security Policy', content: 'Information security policies including data handling, access control, and incident response procedures.', category: 'security', views: 38, author: { id: 'u2', first_name: 'James', last_name: 'Wilson' }, updated_at: new Date(Date.now() - 86400000*10).toISOString() },
      ]);
    } finally { setLoading(false); }
  };

  const handleSearch = async (val) => {
    setSearch(val);
    if (!val.trim()) { load(); return; }
    try { const res = await wiki.list(val, activeWorkspace?.id); setArticles(unwrapData(res)); } catch { toast.error('Search failed'); }
  };

  const toggleBookmark = (id) => {
    const next = bookmarks.includes(id) ? bookmarks.filter(b => b !== id) : [...bookmarks, id];
    setBookmarks(next);
    try { localStorage.setItem(LS_KEY, JSON.stringify(next)); } catch {}
  };

  const categories = useMemo(() => {
    const cats = new Set();
    articles.forEach(a => { if (a.category) cats.add(a.category.toLowerCase()); });
    return ['all', ...Array.from(cats).sort()];
  }, [articles]);

  const stats = useMemo(() => {
    const totalViews = articles.reduce((s, a) => s + (a.views ?? 0), 0);
    const totalWords = articles.reduce((s, a) => s + (a.content || '').trim().split(/\s+/).length, 0);
    const catCount = new Set(articles.map(a => a.category).filter(Boolean)).size;
    // The API sends the author as a plain id; older data had an object.
    const authCount = new Set(articles.map(a => a.author?.id ?? a.author).filter(Boolean)).size;
    return { totalViews, totalWords, catCount, authCount, bookmarkCount: bookmarks.length };
  }, [articles, bookmarks]);

  const filtered = useMemo(() => {
    let list = [...articles];
    if (categoryFilter !== 'all') list = list.filter(a => (a.category || '').toLowerCase() === categoryFilter);

    const bookmarkSet = new Set(bookmarks);
    list.sort((a, b) => {
      const ab = bookmarkSet.has(a.id) ? 0 : 1;
      const bb = bookmarkSet.has(b.id) ? 0 : 1;
      if (ab !== bb) return ab - bb;
      if (sortBy === 'title') return (a.title || '').localeCompare(b.title || '');
      if (sortBy === 'views') return (b.views ?? 0) - (a.views ?? 0);
      return new Date(b.updated_at || 0) - new Date(a.updated_at || 0);
    });
    return list;
  }, [articles, categoryFilter, sortBy, bookmarks]);

  const openArticle = async (a) => {
    setActiveArticle(a);
    setView('detail');
    setLoadingDetail(true);
    try {
      const res = await wiki.get(a.id);
      setArticleDetail(unwrapData(res));
    } catch { setArticleDetail(a); } finally { setLoadingDetail(false); }
  };

  // /wiki?article=12 (links from search) opens that page.
  useLinkParam('article', async (v) => {
    try {
      const a = unwrapData(await wiki.get(v));
      if (!a?.id) throw new Error('missing');
      setActiveArticle(a);
      setArticleDetail(a);
      setView('detail');
    } catch {
      toast.error('That wiki page can’t be found. If it was deleted, look in the Trash.');
    }
  }, !!activeWorkspace);

  const openCreate = () => { setEditing(null); setForm({ title: '', content: '', category: '' }); setShowModal(true); };
  const openEdit = (a) => { setEditing(a); setForm({ title: a.title || '', content: a.content || '', category: a.category || '' }); setShowModal(true); };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    const payload = { title: form.title.trim(), content: form.content.trim(), category: form.category.trim() || undefined };
    if (demoMode) {
      if (editing) {
        setArticles(prev => prev.map(a => a.id === editing.id ? { ...a, ...payload, updated_at: new Date().toISOString() } : a));
        if (view === 'detail') setArticleDetail(prev => ({ ...prev, ...payload }));
        toast.success('Article updated');
      } else {
        const newArticle = { id: 'w-' + Date.now(), ...payload, views: 0, author: { id: 'me', first_name: 'You' }, updated_at: new Date().toISOString() };
        setArticles(prev => [newArticle, ...prev]);
        toast.success('Article created');
      }
      setShowModal(false); setForm({ title: '', content: '', category: '' }); setEditing(null);
      setSaving(false);
      return;
    }
    try {
      const data = payload;
      if (editing) {
        await wiki.update(editing.id, data);
        toast.success('Article updated');
        if (view === 'detail') { const res = await wiki.get(editing.id); setArticleDetail(unwrapData(res)); }
      } else {
        data.workspace = activeWorkspace?.id;
        await wiki.create(data);
        toast.success('Article created');
      }
      setShowModal(false); setForm({ title: '', content: '', category: '' }); setEditing(null);
      if (view === 'list') load();
    } catch { toast.error(editing ? 'Failed to update' : 'Failed to create'); } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    const target = deleteTarget;
    if (!target) return;
    const leave = () => { if (view === 'detail') { setView('list'); setActiveArticle(null); setArticleDetail(null); } };
    if (demoMode) {
      setArticles(prev => prev.filter(a => a.id !== target.id));
      setDeleteTarget(null);
      leave();
      toast.success('Article deleted');
      return;
    }
    setDeleting(true);
    try {
      await wiki.delete(target.id);
      setDeleteTarget(null);
      setArticles(prev => prev.filter(a => a.id !== target.id));
      movedToTrash({ wid: activeWorkspace?.id, kind: 'wiki', id: target.id, title: target.title, onUndone: load, navigate });
      leave();
    } catch (err) {
      toast.error(err?.response?.status === 403 ? 'Only the person who wrote this page, or an owner or admin, can delete it.' : 'Couldn’t delete the page. Try again.');
    } finally { setDeleting(false); }
  };

  const openRevisions = async (articleId) => {
    setShowRevisions(true); setLoadingRevisions(true);
    try { const res = await wiki.revisions(articleId); setRevisions(unwrapData(res)); }
    catch { setRevisions([]); } finally { setLoadingRevisions(false); }
  };

  const handleRestore = async (articleId, revisionId) => {
    if (!confirm('Restore this revision? Current content will be overwritten.')) return;
    try {
      await wiki.restore(articleId, revisionId);
      toast.success('Revision restored');
      setShowRevisions(false);
      const res = await wiki.get(articleId);
      setArticleDetail(unwrapData(res));
    } catch { toast.error('Failed to restore revision'); }
  };

  const handleCopyLink = (a) => {
    navigator.clipboard?.writeText(`${window.location.origin}/wiki#${a.id}`);
    toast.success('Link copied');
  };

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      {view === 'list' && (
        <>
          {/* Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)' }}>{t('wiki.title', 'Wiki')}</h1>
              <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>{articles.length} articles &middot; Knowledge base</p>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button variant="ghost" size="sm" leftIcon={<RefreshCw size={12} />} onClick={load}>Refresh</Button>
              <Button variant="primary" leftIcon={<Plus size={14} />} onClick={openCreate}>New Article</Button>
            </div>
          </div>

          {/* Stats */}
          <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 4 }}>
            {[
              { label: 'Articles', value: articles.length, icon: <FileText size={12} />, color: 'var(--brand)' },
              { label: 'Total Views', value: stats.totalViews, icon: <Eye size={12} />, color: '#1565C0' },
              { label: 'Categories', value: stats.catCount, icon: <Tag size={12} />, color: '#2196F3' },
              { label: 'Contributors', value: stats.authCount, icon: <Users size={12} />, color: '#0D47A1' },
              { label: 'Bookmarked', value: stats.bookmarkCount, icon: <Bookmark size={12} />, color: '#42A5F5' },
            ].map((s, i) => (
              <div key={i} style={{ ...miniCard, display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap', flex: '0 0 auto' }}>
                <span style={{ color: s.color }}>{s.icon}</span>
                <span style={{ fontSize: 11, color: 'var(--text3)' }}>{s.label}</span>
                <span style={{ fontSize: 14, fontWeight: 800, color: s.color }}>{s.value}</span>
              </div>
            ))}
          </div>

          {/* Search + Filters */}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ position: 'relative', flex: '1 1 200px', maxWidth: 280 }}>
              <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
              <input value={search} onChange={e => handleSearch(e.target.value)} placeholder="Search wiki..."
                style={{ ...inputStyle, paddingLeft: 30 }} />
            </div>
            <div style={{ display: 'flex', gap: 4, overflowX: 'auto', flexWrap: 'nowrap' }}>
              {categories.map(cat => (
                <button key={cat} onClick={() => setCategoryFilter(cat)}
                  style={{
                    padding: '6px 12px', borderRadius: 6,
                    border: categoryFilter === cat ? '1px solid var(--brand)' : '1px solid var(--border)',
                    background: categoryFilter === cat ? 'rgba(25,118,210,0.08)' : 'var(--bg2)',
                    color: categoryFilter === cat ? 'var(--brand)' : 'var(--text3)',
                    fontSize: 11, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap', transition: '0.15s',
                    display: 'flex', alignItems: 'center', gap: 4,
                  }}>
                  {cat !== 'all' && <CategoryIcon category={cat} />}
                  {cat === 'all' ? 'All' : cat.charAt(0).toUpperCase() + cat.slice(1)}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 'auto' }}>
              <select value={sortBy} onChange={e => setSortBy(e.target.value)}
                style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 8px', color: 'var(--text)', fontSize: 11, fontWeight: 600, cursor: 'pointer', outline: 'none' }}>
                {SORT_OPTIONS.map(o => <option key={o.key} value={o.key}>{o.label}</option>)}
              </select>
              <div style={{ display: 'flex', border: '1px solid var(--border)', borderRadius: 6, overflow: 'hidden' }}>
                {[{ key: 'grid', icon: <LayoutGrid size={13} /> }, { key: 'list', icon: <List size={13} /> }].map(v => (
                  <button key={v.key} onClick={() => setViewMode(v.key)}
                    style={{ padding: '5px 8px', border: 'none', cursor: 'pointer', background: viewMode === v.key ? 'var(--brand)' : 'var(--bg2)', color: viewMode === v.key ? '#fff' : 'var(--text3)', transition: '0.15s', display: 'flex', alignItems: 'center' }}>
                    {v.icon}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Articles */}
          {loading ? (
            <div className="flex items-center justify-center py-20"><LoadingSpinner size={28} /></div>
          ) : articles.length === 0 ? (
            <EmptyState icon={<BookOpen size={24} />} title="No articles yet" description="Create your first wiki article to build your team's knowledge base." actionLabel="New Article" onAction={openCreate} />
          ) : filtered.length === 0 ? (
            <EmptyState icon={<Search size={24} />} title="No matching articles" description="Try adjusting your search or category filter." />
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filtered.map((a, i) => {
                const isBookmarked = bookmarks.includes(a.id);
                return (
                  <div key={a.id || i} onClick={() => openArticle(a)}
                    style={{ ...cardBase, cursor: 'pointer', transition: 'all 0.2s', position: 'relative', borderLeft: a.category ? `3px solid ${a.category === 'engineering' ? '#1565C0' : a.category === 'design' ? '#42A5F5' : a.category === 'api' ? '#0D47A1' : 'var(--brand)'}` : undefined }}
                    onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--brand)'; e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.06)'; }}
                    onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.boxShadow = 'none'; }}>
                    <div style={{ display: 'flex', alignItems: 'start', justifyContent: 'space-between', marginBottom: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
                        <FileText size={15} style={{ color: 'var(--brand)', flexShrink: 0 }} />
                        <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.title}</h3>
                      </div>
                      <button onClick={e => { e.stopPropagation(); toggleBookmark(a.id); }}
                        style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: 4, color: isBookmarked ? '#1976D2' : 'var(--text3)', flexShrink: 0 }}>
                        {isBookmarked ? <BookMarked size={14} fill="#1976D2" /> : <Bookmark size={14} />}
                      </button>
                    </div>
                    <p style={{ fontSize: 12, color: 'var(--text3)', margin: '0 0 10px', lineHeight: 1.5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      {a.content || a.summary || 'No content'}
                    </p>
                    <div style={{ display: 'flex', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
                      {a.category && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, padding: '2px 8px', borderRadius: 20, fontSize: 10, fontWeight: 600, color: 'var(--brand)', background: 'rgba(25,118,210,0.08)' }}>
                          <CategoryIcon category={a.category} size={10} /> {a.category}
                        </span>
                      )}
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, padding: '2px 8px', borderRadius: 20, fontSize: 10, fontWeight: 600, color: 'var(--text3)', background: 'var(--bg3)' }}>
                        {readingTime(a.content)}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 10, color: 'var(--text3)' }}>
                      <div style={{ display: 'flex', gap: 10 }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><Clock size={10} /> {a.updated_at ? format(new Date(a.updated_at), 'MMM d, yyyy') : '—'}</span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><Eye size={10} /> {a.views ?? 0}</span>
                      </div>
                      {a.author?.first_name && (
                        <span style={{ fontWeight: 600 }}>{a.author.first_name}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((a, i) => {
                const isBookmarked = bookmarks.includes(a.id);
                return (
                  <div key={a.id || i} onClick={() => openArticle(a)}
                    style={{ ...cardBase, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 14, transition: 'all 0.15s', borderLeft: a.category ? `3px solid ${a.category === 'engineering' ? '#1565C0' : a.category === 'design' ? '#42A5F5' : 'var(--brand)'}` : undefined }}
                    onMouseEnter={e => e.currentTarget.style.background = 'var(--bg3)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'var(--bg2)'}>
                    <FileText size={16} style={{ color: 'var(--brand)', flexShrink: 0 }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.title}</span>
                        {a.category && <Badge variant="secondary" size="xs">{a.category}</Badge>}
                      </div>
                      <p style={{ fontSize: 11, color: 'var(--text3)', margin: '2px 0 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.content || 'No content'}</p>
                    </div>
                    <div style={{ display: 'flex', gap: 12, fontSize: 10, color: 'var(--text3)', flexShrink: 0 }}>
                      <span>{readingTime(a.content)}</span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><Eye size={10} /> {a.views ?? 0}</span>
                      <span>{a.updated_at ? format(new Date(a.updated_at), 'MMM d') : '—'}</span>
                    </div>
                    <button onClick={e => { e.stopPropagation(); toggleBookmark(a.id); }}
                      style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: 4, color: isBookmarked ? '#1976D2' : 'var(--text3)', flexShrink: 0 }}>
                      {isBookmarked ? <BookMarked size={13} fill="#1976D2" /> : <Bookmark size={13} />}
                    </button>
                    <ChevronRight size={14} style={{ color: 'var(--text3)', flexShrink: 0 }} />
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Detail View */}
      {view === 'detail' && (
        <div style={{ maxWidth: 800, margin: '0 auto' }}>
          <button onClick={() => { setView('list'); setActiveArticle(null); setArticleDetail(null); }}
            style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'none', border: 'none', color: 'var(--brand)', cursor: 'pointer', padding: '4px 0', marginBottom: 16, fontSize: 13, fontWeight: 600 }}>
            <ArrowLeft size={14} /> Back to Wiki
          </button>

          {loadingDetail ? (
            <div className="flex justify-center py-20"><LoadingSpinner size={28} /></div>
          ) : articleDetail ? (
            <div style={cardBase}>
              <div style={{ display: 'flex', alignItems: 'start', justifyContent: 'space-between', marginBottom: 16 }}>
                <div style={{ flex: 1 }}>
                  <h1 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text)', margin: 0, lineHeight: 1.3 }}>{articleDetail.title}</h1>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 10, flexWrap: 'wrap', fontSize: 11, color: 'var(--text3)' }}>
                    {articleDetail.author?.first_name && (
                      <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <div style={{ width: 20, height: 20, borderRadius: '50%', background: 'rgba(25,118,210,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, fontWeight: 700, color: 'var(--brand)' }}>
                          {articleDetail.author.first_name.charAt(0)}
                        </div>
                        {articleDetail.author.first_name} {articleDetail.author.last_name || ''}
                      </span>
                    )}
                    {articleDetail.updated_at && <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><Clock size={10} /> {format(new Date(articleDetail.updated_at), 'MMM d, yyyy h:mm a')}</span>}
                    <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><Eye size={10} /> {articleDetail.views ?? 0} views</span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><BookOpen size={10} /> {readingTime(articleDetail.content)}</span>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  <button onClick={() => toggleBookmark(articleDetail.id)} style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--bg3)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: bookmarks.includes(articleDetail.id) ? '#1976D2' : 'var(--text3)' }} title="Bookmark">
                    {bookmarks.includes(articleDetail.id) ? <BookMarked size={14} fill="#1976D2" /> : <Bookmark size={14} />}
                  </button>
                  <button onClick={() => handleCopyLink(articleDetail)} style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--bg3)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text3)' }} title="Copy link">
                    <Copy size={14} />
                  </button>
                  <button onClick={() => openRevisions(articleDetail.id)} style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--bg3)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text3)' }} title="Revisions">
                    <RotateCcw size={14} />
                  </button>
                  <button onClick={() => openEdit(articleDetail)} style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--bg3)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--brand)' }} title="Edit">
                    <Edit3 size={14} />
                  </button>
                  <button onClick={() => setDeleteTarget(articleDetail)} aria-label="Delete this page" data-wiki-delete style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--bg3)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--danger)' }} title="Delete">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {articleDetail.category && (
                <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 10px', borderRadius: 20, fontSize: 11, fontWeight: 600, color: 'var(--brand)', background: 'rgba(25,118,210,0.08)' }}>
                    <CategoryIcon category={articleDetail.category} /> {articleDetail.category}
                  </span>
                </div>
              )}

              <div style={{ fontSize: 14, color: 'var(--text)', lineHeight: 1.9, whiteSpace: 'pre-wrap', borderTop: '1px solid var(--border)', paddingTop: 20 }}>
                {articleDetail.content || 'No content'}
              </div>

              {/* Article Footer */}
              <div style={{ marginTop: 24, paddingTop: 16, borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, color: 'var(--text3)' }}>
                <div style={{ display: 'flex', gap: 12 }}>
                  {articleDetail.created_at && <span>Created: {format(new Date(articleDetail.created_at), 'MMM d, yyyy')}</span>}
                  {articleDetail.updated_at && <span>Last updated: {format(new Date(articleDetail.updated_at), 'MMM d, yyyy')}</span>}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <Button variant="ghost" size="sm" leftIcon={<Edit3 size={12} />} onClick={() => openEdit(articleDetail)}>Edit</Button>
                  <Button variant="ghost" size="sm" leftIcon={<Copy size={12} />} onClick={() => handleCopyLink(articleDetail)}>Copy Link</Button>
                </div>
              </div>
            </div>
          ) : (
            <EmptyState icon={<FileText size={24} />} title="Article not found" description="This article may have been deleted." />
          )}
        </div>
      )}

      {/* Create / Edit modal */}
      {showModal && (
        <div onClick={() => { setShowModal(false); setEditing(null); }} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div onClick={e => e.stopPropagation()} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 24, width: 560, maxWidth: '90vw', maxHeight: '85vh', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', margin: 0 }}>{editing ? 'Edit Article' : 'New Article'}</h3>
              <button onClick={() => { setShowModal(false); setEditing(null); }} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: 4 }}><X size={18} /></button>
            </div>
            <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
              <label style={{ display: 'block', marginBottom: 12 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)', display: 'block', marginBottom: 4 }}>Title <span style={{ color: 'var(--danger)' }}>*</span></span>
                <input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Article title" autoFocus style={inputStyle} required />
              </label>
              <label style={{ display: 'block', marginBottom: 12 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)', display: 'block', marginBottom: 4 }}>Category</span>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
                  {['Onboarding', 'Guides', 'API', 'Engineering', 'Design', 'Product', 'HR', 'Security', 'General'].map(cat => (
                    <button key={cat} type="button" onClick={() => setForm({ ...form, category: form.category === cat.toLowerCase() ? '' : cat.toLowerCase() })}
                      style={{
                        padding: '4px 10px', borderRadius: 20, fontSize: 10, fontWeight: 600, cursor: 'pointer', transition: '0.15s',
                        border: form.category === cat.toLowerCase() ? '1px solid var(--brand)' : '1px solid var(--border)',
                        background: form.category === cat.toLowerCase() ? 'rgba(25,118,210,0.08)' : 'var(--bg3)',
                        color: form.category === cat.toLowerCase() ? 'var(--brand)' : 'var(--text3)',
                        display: 'inline-flex', alignItems: 'center', gap: 4,
                      }}>
                      <CategoryIcon category={cat} size={11} /> {cat}
                    </button>
                  ))}
                </div>
                <input value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} placeholder="Or type a custom category..." style={inputStyle} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', marginBottom: 16, flex: 1 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)', display: 'block', marginBottom: 4 }}>Content</span>
                <textarea value={form.content} onChange={e => setForm({ ...form, content: e.target.value })} placeholder="Write your article content here... (supports plain text)"
                  style={{ ...inputStyle, flex: 1, minHeight: 200, resize: 'vertical', lineHeight: 1.6 }} />
                <div style={{ display: 'flex', justifyContent: 'flex-end', fontSize: 10, color: 'var(--text3)', marginTop: 4 }}>
                  {form.content.trim().split(/\s+/).filter(Boolean).length} words &middot; {readingTime(form.content)}
                </div>
              </label>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <Button variant="ghost" type="button" onClick={() => { setShowModal(false); setEditing(null); }}>Cancel</Button>
                <Button variant="primary" type="submit" loading={saving}>{editing ? 'Update' : 'Create'}</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Revisions modal */}
      {showRevisions && (
        <div onClick={() => { setShowRevisions(false); setRevisions([]); }} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div onClick={e => e.stopPropagation()} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 24, width: 440, maxWidth: '90vw', maxHeight: '70vh', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', margin: 0 }}>Revision History</h3>
              <button onClick={() => { setShowRevisions(false); setRevisions([]); }} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: 4 }}><X size={18} /></button>
            </div>
            <div style={{ flex: 1, overflowY: 'auto' }}>
              {loadingRevisions ? (
                <div className="flex justify-center py-8"><LoadingSpinner size={20} /></div>
              ) : revisions.length === 0 ? (
                <p style={{ fontSize: 12, color: 'var(--text3)', textAlign: 'center', padding: 20 }}>No revision history</p>
              ) : (
                <div className="space-y-2">
                  {revisions.map((rev, i) => (
                    <div key={rev.id || i} style={{ padding: '12px 14px', background: 'var(--bg3)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div>
                        <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)', margin: 0 }}>Revision {revisions.length - i}</p>
                        <p style={{ fontSize: 11, color: 'var(--text3)', margin: '2px 0 0' }}>
                          {rev.created_at ? format(new Date(rev.created_at), 'MMM d, yyyy h:mm a') : '—'}
                          {rev.author?.first_name && ` by ${rev.author.first_name}`}
                        </p>
                      </div>
                      {i > 0 && (
                        <Button variant="ghost" size="sm" leftIcon={<RotateCcw size={12} />} onClick={() => handleRestore(activeArticle?.id, rev.id)}>
                          Restore
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <Modal isOpen onClose={() => !deleting && setDeleteTarget(null)} title="Delete page?" size="sm"
          footer={<div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><Button variant="ghost" onClick={() => setDeleteTarget(null)} disabled={deleting}>Cancel</Button><Button variant="danger" onClick={handleDelete} loading={deleting}>Move to Trash</Button></div>}>
          <p style={{ fontSize: 13.5, color: 'var(--text)', margin: 0, lineHeight: 1.5 }} data-delete-note><strong>{deleteTarget.title || 'This page'}</strong> moves to the Trash, with its history. It can be restored from there for 30 days. Pages inside it move up one level.</p>
        </Modal>
      )}
    </div>
  );
}
