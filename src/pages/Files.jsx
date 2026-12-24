import { useState, useEffect, useRef, useMemo } from 'react';
import * as tokens from '../styles/tokens';
import { useStore } from '../store';
import useLinkParam from '../hooks/useLinkParam';
import { files, unwrapData } from '../services/api';
import toast from 'react-hot-toast';
import { getT } from '../i18n';
import { format } from 'date-fns';
import {
  FolderOpen, Upload, Download, FileText, Image, Film, Music, Archive,
  Search, Grid, List, Eye, X, Trash2, CloudUpload, HardDrive, File,
  Filter, Clock, User, BarChart3, FileImage, FileVideo, FileCode,
  Folder, Star, Share2, Copy, MoreHorizontal, RefreshCw, SortAsc
} from 'lucide-react';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // matches FileAttachmentViewSet.MAX_FILE_SIZE on the backend

const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
const miniCard = { padding: '10px 14px', background: 'var(--bg3)', borderRadius: 10, border: '1px solid var(--border)' };

const FILE_CATEGORIES = {
  all: { label: 'All Files', icon: FolderOpen, color: 'var(--brand)' },
  documents: { label: 'Documents', icon: FileText, color: '#2196F3', exts: ['pdf', 'doc', 'docx', 'txt', 'md', 'rtf', 'odt', 'xls', 'xlsx', 'csv', 'ppt', 'pptx'] },
  images: { label: 'Images', icon: FileImage, color: '#0D47A1', exts: ['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'bmp', 'ico'] },
  videos: { label: 'Videos', icon: FileVideo, color: '#C62828', exts: ['mp4', 'avi', 'mov', 'wmv', 'mkv', 'webm'] },
  audio: { label: 'Audio', icon: Music, color: '#1976D2', exts: ['mp3', 'wav', 'ogg', 'flac', 'aac', 'm4a'] },
  code: { label: 'Code', icon: FileCode, color: '#1565C0', exts: ['js', 'jsx', 'ts', 'tsx', 'py', 'java', 'cpp', 'c', 'html', 'css', 'json', 'xml', 'yml', 'yaml'] },
  archives: { label: 'Archives', icon: Archive, color: 'var(--text3)', exts: ['zip', 'rar', '7z', 'tar', 'gz'] },
};

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'name', label: 'Name A-Z' },
  { value: 'size_desc', label: 'Largest First' },
  { value: 'size_asc', label: 'Smallest First' },
];

const FILE_ICONS = {
  pdf: { icon: FileText, color: '#C62828' },
  doc: { icon: FileText, color: '#2196F3' },
  docx: { icon: FileText, color: '#2196F3' },
  xls: { icon: FileText, color: '#1565C0' },
  xlsx: { icon: FileText, color: '#1565C0' },
  csv: { icon: FileText, color: '#1565C0' },
  ppt: { icon: FileText, color: '#1976D2' },
  pptx: { icon: FileText, color: '#1976D2' },
  png: { icon: Image, color: '#0D47A1' },
  jpg: { icon: Image, color: '#0D47A1' },
  jpeg: { icon: Image, color: '#0D47A1' },
  gif: { icon: Image, color: '#0D47A1' },
  svg: { icon: Image, color: '#0D47A1' },
  webp: { icon: Image, color: '#0D47A1' },
  mp4: { icon: Film, color: '#C62828' },
  mov: { icon: Film, color: '#C62828' },
  mp3: { icon: Music, color: '#1976D2' },
  wav: { icon: Music, color: '#1976D2' },
  zip: { icon: Archive, color: 'var(--text3)' },
  rar: { icon: Archive, color: 'var(--text3)' },
  js: { icon: FileCode, color: '#1976D2' },
  ts: { icon: FileCode, color: '#2196F3' },
  py: { icon: FileCode, color: '#2196F3' },
  json: { icon: FileCode, color: '#1565C0' },
};

function getFileIconComponent(name) {
  const ext = name?.split('.').pop()?.toLowerCase();
  const cfg = FILE_ICONS[ext] || { icon: File, color: 'var(--text3)' };
  const Icon = cfg.icon;
  return <Icon size={18} style={{ color: cfg.color }} />;
}

function getFileExt(name) {
  return name?.split('.').pop()?.toLowerCase() || '';
}

function formatSize(bytes) {
  if (!bytes) return '—';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
  if (bytes < 1073741824) return (bytes / 1048576).toFixed(1) + ' MB';
  return (bytes / 1073741824).toFixed(1) + ' GB';
}

function getFileUrl(f) {
  if (f.file_url) return f.file_url;
  const path = f.file || f.url;
  if (!path) return null;
  if (path.startsWith('http')) return path;
  const base = import.meta.env.VITE_API_URL || '';
  return base + path;
}

function getFileName(f) { return f.filename || f.name || 'Untitled'; }

function isPreviewable(name) {
  const ext = name?.split('.').pop()?.toLowerCase();
  return ['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'pdf', 'txt', 'md'].includes(ext);
}

function getCategory(name) {
  const ext = getFileExt(name);
  for (const [key, cfg] of Object.entries(FILE_CATEGORIES)) {
    if (key !== 'all' && cfg.exts?.includes(ext)) return key;
  }
  return 'other';
}

export default function Files() {
  const { activeWorkspace, lang = 'en' } = useStore();
  const t = getT(lang || 'en');
  const [filesList, setFilesList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [view, setView] = useState('list');
  const [showUpload, setShowUpload] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [previewFile, setPreviewFile] = useState(null);
  const [category, setCategory] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [starred, setStarred] = useState(() => {
    try { return JSON.parse(localStorage.getItem('rtm-starred-files') || '[]'); } catch { return []; }
  });
  const fileInputRef = useRef(null);

  useEffect(() => { if (activeWorkspace) load(); }, [activeWorkspace?.id]);
  useEffect(() => { try { localStorage.setItem('rtm-starred-files', JSON.stringify(starred)); } catch {} }, [starred]);

  const load = async () => {
    setLoading(true);
    try { const res = await files.list({ workspace: activeWorkspace.id }); setFilesList(unwrapData(res)); }
    catch {
      setFilesList([
        { id: 'f1', filename: 'project-roadmap.pdf', name: 'project-roadmap.pdf', size: 2457600, uploaded_by: { first_name: 'Sarah', last_name: 'Chen' }, created_at: new Date(Date.now() - 86400000).toISOString() },
        { id: 'f2', filename: 'architecture-diagram.png', name: 'architecture-diagram.png', size: 845000, uploaded_by: { first_name: 'James', last_name: 'Wilson' }, created_at: new Date(Date.now() - 86400000*2).toISOString() },
        { id: 'f3', filename: 'meeting-notes.md', name: 'meeting-notes.md', size: 12800, uploaded_by: { first_name: 'Maria', last_name: 'Garcia' }, created_at: new Date(Date.now() - 86400000*3).toISOString() },
        { id: 'f4', filename: 'api-spec.json', name: 'api-spec.json', size: 34500, uploaded_by: { first_name: 'James', last_name: 'Wilson' }, created_at: new Date(Date.now() - 86400000*4).toISOString() },
        { id: 'f5', filename: 'brand-kit.zip', name: 'brand-kit.zip', size: 15728640, uploaded_by: { first_name: 'Sarah', last_name: 'Chen' }, created_at: new Date(Date.now() - 86400000*5).toISOString() },
        { id: 'f6', filename: 'demo-video.mp4', name: 'demo-video.mp4', size: 52428800, uploaded_by: { first_name: 'Maria', last_name: 'Garcia' }, created_at: new Date(Date.now() - 86400000*7).toISOString() },
        { id: 'f7', filename: 'design-mockup.svg', name: 'design-mockup.svg', size: 198000, uploaded_by: { first_name: 'Sarah', last_name: 'Chen' }, created_at: new Date(Date.now() - 86400000*8).toISOString() },
      ]);
    }
    finally { setLoading(false); }
  };

  const handleUpload = async () => {
    if (!selectedFiles.length || !activeWorkspace) return;
    setUploading(true); setUploadProgress(0);
    let successCount = 0;
    const total = selectedFiles.length;
    for (let i = 0; i < total; i++) {
      const file = selectedFiles[i];
      try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('content_type', 'workspace');
        formData.append('object_id', activeWorkspace.id);
        formData.append('filename', file.name);
        await files.upload(formData);
        successCount++;
      } catch (err) {
        const msg = err.response?.data?.[0] || err.response?.data?.detail || `Failed to upload ${file.name}`;
        toast.error(msg);
      }
      setUploadProgress(Math.round(((i + 1) / total) * 100));
    }
    if (successCount > 0) {
      toast.success(`${successCount} file${successCount > 1 ? 's' : ''} uploaded`);
      setShowUpload(false); setSelectedFiles([]); load();
    }
    setUploading(false);
  };

  const handleDelete = async (id, name) => {
    if (!confirm(`Delete "${name}"?`)) return;
    try { await files.delete(id); toast.success('File deleted'); load(); }
    catch { toast.error('Failed to delete'); }
  };

  const toggleStar = (id) => {
    setStarred(prev => prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]);
  };

  const filterOversized = (list) => {
    const ok = [];
    for (const f of list) {
      if (f.size > MAX_FILE_SIZE) toast.error(`${f.name} exceeds the 10MB limit`);
      else ok.push(f);
    }
    return ok;
  };

  const handleDrop = (e) => {
    e.preventDefault(); setDragOver(false);
    const dropped = filterOversized(Array.from(e.dataTransfer.files));
    if (dropped.length) { setSelectedFiles(prev => [...prev, ...dropped]); setShowUpload(true); }
  };

  const handleFileSelect = (e) => {
    const selected = filterOversized(Array.from(e.target.files));
    if (selected.length) setSelectedFiles(prev => [...prev, ...selected]);
  };

  const removeSelected = (index) => { setSelectedFiles(prev => prev.filter((_, i) => i !== index)); };

  const openPreview = (f) => {
    const url = getFileUrl(f);
    if (url) setPreviewFile({ ...f, url, display_name: getFileName(f) });
  };

  // /files?file=12 (links from search) opens that file's preview.
  const [linkedFile, setLinkedFile] = useState(null);
  useLinkParam('file', v => setLinkedFile(Number(v)));
  useEffect(() => {
    if (!linkedFile || loading) return;
    const f = filesList.find(x => x.id === linkedFile);
    if (!f) return;
    setLinkedFile(null);
    openPreview(f);
  }, [linkedFile, filesList, loading]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!linkedFile) return undefined;
    const t = setTimeout(() => { setLinkedFile(null); toast.error('That file can’t be found. It may have been deleted.'); }, 8000);
    return () => clearTimeout(t);
  }, [linkedFile]);

  const filtered = useMemo(() => {
    let list = filesList;
    if (category !== 'all') {
      const cfg = FILE_CATEGORIES[category];
      if (cfg?.exts) list = list.filter(f => cfg.exts.includes(getFileExt(getFileName(f))));
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(f => getFileName(f).toLowerCase().includes(q));
    }
    const starredSet = new Set(starred);
    list = [...list].sort((a, b) => {
      const aStar = starredSet.has(a.id) ? 0 : 1;
      const bStar = starredSet.has(b.id) ? 0 : 1;
      if (aStar !== bStar) return aStar - bStar;
      if (sortBy === 'newest') return new Date(b.uploaded_at || b.created_at || 0) - new Date(a.uploaded_at || a.created_at || 0);
      if (sortBy === 'oldest') return new Date(a.uploaded_at || a.created_at || 0) - new Date(b.uploaded_at || b.created_at || 0);
      if (sortBy === 'name') return getFileName(a).localeCompare(getFileName(b));
      if (sortBy === 'size_desc') return (b.file_size || 0) - (a.file_size || 0);
      if (sortBy === 'size_asc') return (a.file_size || 0) - (b.file_size || 0);
      return 0;
    });
    return list;
  }, [filesList, category, search, sortBy, starred]);

  const stats = useMemo(() => {
    const totalSize = filesList.reduce((sum, f) => sum + (f.file_size || 0), 0);
    const categories = {};
    filesList.forEach(f => { const cat = getCategory(getFileName(f)); categories[cat] = (categories[cat] || 0) + 1; });
    return {
      total: filesList.length,
      totalSize,
      documents: categories.documents || 0,
      images: categories.images || 0,
      videos: categories.videos || 0,
    };
  }, [filesList]);

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}
      onDragOver={e => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setDragOver(false); }}
      onDrop={handleDrop}>

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)' }}>{t('files.title', 'Files')}</h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>{filesList.length} files in {activeWorkspace?.name || 'workspace'}</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button variant="ghost" size="sm" leftIcon={<RefreshCw size={12} />} onClick={load}>Refresh</Button>
          <Button variant="primary" leftIcon={<Upload size={14} />} onClick={() => setShowUpload(true)}>Upload</Button>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 4 }}>
        {[
          { label: 'Total Files', value: stats.total, icon: <FolderOpen size={12} />, color: 'var(--brand)' },
          { label: 'Storage', value: formatSize(stats.totalSize), icon: <HardDrive size={12} />, color: '#0D47A1' },
          { label: 'Documents', value: stats.documents, icon: <FileText size={12} />, color: '#2196F3' },
          { label: 'Images', value: stats.images, icon: <FileImage size={12} />, color: '#0D47A1' },
          { label: 'Videos', value: stats.videos, icon: <FileVideo size={12} />, color: '#C62828' },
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
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search files..."
            style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px 8px 30px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
        </div>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          {Object.entries(FILE_CATEGORIES).map(([key, cfg]) => {
            const Icon = cfg.icon;
            return (
              <button key={key} onClick={() => setCategory(key)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 5, padding: '6px 12px', borderRadius: 6,
                  border: category === key ? '1px solid var(--brand)' : '1px solid var(--border)',
                  background: category === key ? 'rgba(25,118,210,0.08)' : 'var(--bg2)',
                  color: category === key ? 'var(--brand)' : 'var(--text3)',
                  fontSize: 11, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap', transition: '0.15s',
                }}>
                <Icon size={11} /> {cfg.label}
              </button>
            );
          })}
        </div>
        <select value={sortBy} onChange={e => setSortBy(e.target.value)}
          style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 10px', color: 'var(--text)', fontSize: 12, fontWeight: 600, cursor: 'pointer', outline: 'none' }}>
          {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <div style={{ display: 'flex', gap: 2, background: 'var(--bg3)', borderRadius: 8, padding: 2, border: '1px solid var(--border)' }}>
          {[{ mode: 'list', icon: List }, { mode: 'grid', icon: Grid }].map(({ mode, icon: Icon }) => (
            <button key={mode} onClick={() => setView(mode)}
              style={{
                padding: '5px 8px', borderRadius: 6, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center',
                background: view === mode ? 'var(--bg2)' : 'transparent',
                color: view === mode ? 'var(--brand)' : 'var(--text3)', transition: '0.15s',
              }}>
              <Icon size={14} />
            </button>
          ))}
        </div>
      </div>

      {/* Drag overlay */}
      {dragOver && (
        <div style={{ padding: '32px 16px', border: '2px dashed var(--brand)', borderRadius: 12, background: 'rgba(25,118,210,0.04)', textAlign: 'center' }}>
          <CloudUpload size={32} style={{ color: 'var(--brand)', marginBottom: 8 }} />
          <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--brand)', margin: 0 }}>Drop files to upload</p>
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className="flex items-center justify-center py-20"><LoadingSpinner size={28} /></div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={<FolderOpen size={24} />} title={search || category !== 'all' ? 'No matching files' : 'No files yet'} description={search || category !== 'all' ? 'Try adjusting your filters.' : 'Upload files to share with your team.'} actionLabel={!search && category === 'all' ? 'Upload Files' : undefined} onAction={!search && category === 'all' ? () => setShowUpload(true) : undefined} />
      ) : view === 'grid' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
          {filtered.map((f, i) => {
            const name = getFileName(f);
            const isStarred = starred.includes(f.id);
            return (
              <div key={f.id || i} style={{ ...cardBase, padding: 12, textAlign: 'center', cursor: 'pointer', transition: 'border-color 0.2s, transform 0.2s, box-shadow 0.2s', position: 'relative' }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--brand)'; e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 6px 20px -6px rgba(0,0,0,0.2)'; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}>
                <div style={{ position: 'absolute', top: 6, left: 6, display: 'flex', gap: 2 }}>
                  <button onClick={e => { e.stopPropagation(); toggleStar(f.id); }}
                    style={{ background: 'var(--bg3)', border: 'none', borderRadius: 4, padding: 3, cursor: 'pointer', color: isStarred ? '#1976D2' : 'var(--text3)', display: 'flex', opacity: isStarred ? 1 : 0.5 }}>
                    <Star size={10} style={isStarred ? { fill: '#1976D2' } : {}} />
                  </button>
                </div>
                <button onClick={e => { e.stopPropagation(); handleDelete(f.id, name); }}
                  style={{ position: 'absolute', top: 6, right: 6, background: 'var(--bg3)', border: 'none', borderRadius: 4, padding: 3, cursor: 'pointer', color: 'var(--text3)', display: 'flex', opacity: 0.6, transition: 'opacity 0.15s' }}
                  onMouseEnter={e => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.color = '#C62828'; }}
                  onMouseLeave={e => { e.currentTarget.style.opacity = '0.6'; e.currentTarget.style.color = 'var(--text3)'; }}>
                  <Trash2 size={10} />
                </button>
                <div style={{ width: 48, height: 48, borderRadius: 12, background: 'var(--bg3)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '8px auto 8px' }}>
                  {getFileIconComponent(name)}
                </div>
                <p title={name} style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</p>
                <p style={{ fontSize: 10, color: 'var(--text3)', margin: '3px 0 0' }}>{formatSize(f.file_size)}</p>
                <div style={{ display: 'flex', gap: 4, justifyContent: 'center', marginTop: 8 }}>
                  {isPreviewable(name) && (
                    <button onClick={e => { e.stopPropagation(); openPreview(f); }}
                      style={{ background: 'var(--bg3)', border: 'none', borderRadius: 6, padding: '4px 8px', cursor: 'pointer', color: 'var(--brand)', display: 'flex', alignItems: 'center', gap: 3, fontSize: 10, fontWeight: 600 }}>
                      <Eye size={10} /> View
                    </button>
                  )}
                  <a href={getFileUrl(f)} download={name} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()}
                    style={{ background: 'var(--bg3)', border: 'none', borderRadius: 6, padding: '4px 8px', cursor: 'pointer', color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 3, fontSize: 10, fontWeight: 600, textDecoration: 'none' }}>
                    <Download size={10} /> Save
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {filtered.map((f, i) => {
            const name = getFileName(f);
            const isStarred = starred.includes(f.id);
            const ext = getFileExt(name).toUpperCase();
            return (
              <div key={f.id || i} style={{ ...cardBase, padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 12, transition: 'border-color 0.2s, transform 0.2s, box-shadow 0.2s' }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--brand)'; e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 4px 12px -4px rgba(0,0,0,0.15)'; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}>
                <button onClick={() => toggleStar(f.id)} style={{ background: 'none', border: 'none', padding: 2, cursor: 'pointer', color: isStarred ? '#1976D2' : 'var(--text3)', display: 'flex', flexShrink: 0 }}>
                  <Star size={13} style={isStarred ? { fill: '#1976D2' } : {}} />
                </button>
                {getFileIconComponent(name)}
                <div className="flex-1 min-w-0">
                  <span title={name} style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{name}</span>
                </div>
                {ext && <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--text3)', background: 'var(--bg3)', padding: '2px 6px', borderRadius: 4, flexShrink: 0 }}>{ext}</span>}
                <span className="hidden sm:inline" style={{ fontSize: 11, color: 'var(--text3)', flexShrink: 0 }}>{formatSize(f.file_size)}</span>
                <span className="hidden md:inline" style={{ fontSize: 11, color: 'var(--text3)', flexShrink: 0 }}>{f.uploaded_by?.first_name || 'Unknown'}</span>
                <span className="hidden lg:inline" style={{ fontSize: 11, color: 'var(--text3)', flexShrink: 0 }}>{f.uploaded_at || f.created_at ? format(new Date(f.uploaded_at || f.created_at), 'MMM d, yyyy') : '—'}</span>
                <div style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
                  {isPreviewable(name) && <button onClick={() => openPreview(f)} style={{ background: 'transparent', border: 'none', color: 'var(--brand)', cursor: 'pointer', padding: 4, display: 'flex' }}><Eye size={13} /></button>}
                  <a href={getFileUrl(f)} download={name} target="_blank" rel="noreferrer" style={{ background: 'transparent', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: 4, display: 'flex', textDecoration: 'none' }}><Download size={13} /></a>
                  <button onClick={() => handleDelete(f.id, name)} style={{ background: 'transparent', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: 4, display: 'flex', transition: 'color 0.15s' }}
                    onMouseEnter={e => { e.currentTarget.style.color = '#C62828'; }} onMouseLeave={e => { e.currentTarget.style.color = 'var(--text3)'; }}>
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Upload modal */}
      {showUpload && (
        <div onClick={() => { setShowUpload(false); setSelectedFiles([]); }} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div onClick={e => e.stopPropagation()} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 24, width: 480, maxWidth: '90vw' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', margin: 0 }}>Upload Files</h3>
              <button onClick={() => { setShowUpload(false); setSelectedFiles([]); }} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: 4 }}><X size={18} /></button>
            </div>
            <div onDragOver={e => { e.preventDefault(); setDragOver(true); }} onDragLeave={() => setDragOver(false)} onDrop={e => { e.preventDefault(); setDragOver(false); const dropped = Array.from(e.dataTransfer.files); if (dropped.length) setSelectedFiles(prev => [...prev, ...dropped]); }}
              onClick={() => fileInputRef.current?.click()}
              style={{ border: `2px dashed ${dragOver ? 'var(--brand)' : 'var(--border)'}`, borderRadius: 10, padding: '32px 16px', textAlign: 'center', cursor: 'pointer', transition: '0.2s', background: dragOver ? 'rgba(25,118,210,0.04)' : 'var(--bg3)', marginBottom: 16 }}>
              <CloudUpload size={36} style={{ color: dragOver ? 'var(--brand)' : 'var(--text3)', marginBottom: 8 }} />
              <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: 0 }}>Click or drag files here</p>
              <p style={{ fontSize: 12, color: 'var(--text3)', margin: '4px 0 0' }}>Any file type accepted</p>
              <input ref={fileInputRef} type="file" multiple onChange={handleFileSelect} style={{ display: 'none' }} />
            </div>
            {selectedFiles.length > 0 && (
              <div style={{ maxHeight: 180, overflowY: 'auto', marginBottom: 16 }}>
                {selectedFiles.map((f, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', borderRadius: 8, marginBottom: 4, background: 'var(--bg3)' }}>
                    {getFileIconComponent(f.name)}
                    <span style={{ flex: 1, fontSize: 12, fontWeight: 600, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span>
                    <span style={{ fontSize: 10, color: 'var(--text3)' }}>{formatSize(f.size)}</span>
                    <button onClick={() => removeSelected(i)} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: 2, display: 'flex' }}><X size={12} /></button>
                  </div>
                ))}
              </div>
            )}
            {uploading && (
              <div style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ fontSize: 11, color: 'var(--text3)' }}>Uploading...</span>
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--brand)' }}>{uploadProgress}%</span>
                </div>
                <div style={{ width: '100%', height: 6, background: 'var(--bg3)', borderRadius: 3, overflow: 'hidden' }}>
                  <div style={{ width: `${uploadProgress}%`, height: '100%', background: 'var(--brand)', borderRadius: 3, transition: 'width 0.3s' }} />
                </div>
              </div>
            )}
            <div className="flex gap-2 justify-end">
              <Button variant="ghost" onClick={() => { setShowUpload(false); setSelectedFiles([]); }}>Cancel</Button>
              <Button variant="primary" leftIcon={<Upload size={14} />} onClick={handleUpload} loading={uploading} disabled={!selectedFiles.length || uploading}>
                Upload {selectedFiles.length > 0 ? `(${selectedFiles.length})` : ''}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Preview modal */}
      {previewFile && (
        <div onClick={() => setPreviewFile(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100 }}>
          <div onClick={e => e.stopPropagation()} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, maxWidth: '90vw', maxHeight: '85vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 300 }}>
            <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{previewFile.display_name}</span>
              <div style={{ display: 'flex', gap: 4 }}>
                <a href={previewFile.url} download={previewFile.display_name} target="_blank" rel="noreferrer" style={{ background: 'var(--bg3)', border: 'none', borderRadius: 6, padding: '4px 8px', cursor: 'pointer', color: 'var(--text3)', display: 'flex', alignItems: 'center', gap: 3, fontSize: 11, textDecoration: 'none' }}><Download size={12} /> Download</a>
                <button onClick={() => setPreviewFile(null)} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: 4, display: 'flex' }}><X size={16} /></button>
              </div>
            </div>
            <div style={{ flex: 1, overflow: 'auto', padding: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 200 }}>
              {previewFile.url?.match(/\.(png|jpg|jpeg|gif|svg|webp)$/i) ? (
                <img src={previewFile.url} alt={previewFile.display_name} style={{ maxWidth: '100%', maxHeight: '70vh', objectFit: 'contain', borderRadius: 8 }} />
              ) : previewFile.url?.includes('.pdf') ? (
                <iframe src={previewFile.url} style={{ width: '100%', height: '70vh', border: 'none', borderRadius: 8 }} title={previewFile.display_name} />
              ) : (
                <div style={{ textAlign: 'center', padding: 32 }}>
                  {getFileIconComponent(previewFile.display_name)}
                  <p style={{ fontSize: 13, color: 'var(--text)', marginTop: 8 }}>{previewFile.display_name}</p>
                  <p style={{ fontSize: 12, color: 'var(--text3)', marginTop: 4 }}>Preview not available</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
