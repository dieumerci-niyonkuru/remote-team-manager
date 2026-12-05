import { useState, useEffect, useMemo } from 'react';
import * as tokens from '../styles/tokens';
import { useStore } from '../store';
import { integrations, unwrapData } from '../services/api';
import toast from 'react-hot-toast';
import { getT } from '../i18n';
import {
  Check, Plus, Search, Unplug, Zap, Shield, Globe, Settings, Star,
  MessageSquare, Code, Cloud, Database, Mail, FileText, Video, BarChart3,
  Lock, ExternalLink
} from 'lucide-react';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';

const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: tokens.radius.lg, padding: 'clamp(16px,2vw,20px)' };
const miniCard = { padding: '10px 14px', background: 'var(--bg3)', borderRadius: tokens.radius.md, border: '1px solid var(--border)' };

function HoverCard({ children, style = {} }) {
  return (
    <div style={{ ...cardBase, ...style, transition: 'border-color 0.2s, box-shadow 0.2s, transform 0.2s' }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--brand)'; e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 8px 24px -8px rgba(0,0,0,0.25)'; }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}>
      {children}
    </div>
  );
}

const CATEGORIES = [
  { id: 'all', label: 'All Tools', icon: Globe },
  { id: 'communication', label: 'Communication', icon: MessageSquare },
  { id: 'development', label: 'Development', icon: Code },
  { id: 'storage', label: 'Storage', icon: Cloud },
  { id: 'productivity', label: 'Productivity', icon: Zap },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
];

const AVAILABLE_INTEGRATIONS = [
  { type: 'slack', name: 'Slack', desc: 'Team messaging and notifications', color: '#E01E5A', category: 'communication', icon: MessageSquare, popular: true },
  { type: 'github', name: 'GitHub', desc: 'Code repository & pull requests', color: '#333', category: 'development', icon: Code, popular: true },
  { type: 'google_drive', name: 'Google Drive', desc: 'Cloud file storage & sharing', color: '#4285F4', category: 'storage', icon: Cloud, popular: true },
  { type: 'notion', name: 'Notion', desc: 'Documentation & knowledge base', color: '#000', category: 'productivity', icon: FileText },
  { type: 'email', name: 'Email', desc: 'Email notifications & digests', color: '#EA4335', category: 'communication', icon: Mail },
  { type: 'webhook', name: 'Webhook', desc: 'Custom HTTP webhooks', color: '#6366f1', category: 'development', icon: Zap },
  { type: 'discord', name: 'Discord', desc: 'Community & voice channels', color: '#5865F2', category: 'communication', icon: MessageSquare },
  { type: 'jira', name: 'Jira', desc: 'Issue tracking & agile boards', color: '#0052CC', category: 'productivity', icon: CheckIcon },
  { type: 'figma', name: 'Figma', desc: 'Design files & prototypes', color: '#F24E1E', category: 'productivity', icon: Star },
  { type: 'zoom', name: 'Zoom', desc: 'Video meetings & recordings', color: '#2D8CFF', category: 'communication', icon: Video },
  { type: 'aws', name: 'AWS', desc: 'Cloud infrastructure & services', color: '#FF9900', category: 'development', icon: Cloud },
  { type: 'dropbox', name: 'Dropbox', desc: 'Cloud file storage & sync', color: '#0061FF', category: 'storage', icon: Database },
  { type: 'trello', name: 'Trello', desc: 'Visual project management boards', color: '#0079BF', category: 'productivity', icon: Globe },
  { type: 'gitlab', name: 'GitLab', desc: 'DevOps & CI/CD pipelines', color: '#FC6D26', category: 'development', icon: Code },
  { type: 'google_analytics', name: 'Google Analytics', desc: 'Web analytics & reporting', color: '#E37400', category: 'analytics', icon: BarChart3 },
  { type: 'sentry', name: 'Sentry', desc: 'Error tracking & monitoring', color: '#362D59', category: 'development', icon: Shield },
  { type: 'datadog', name: 'Datadog', desc: 'Infrastructure monitoring', color: '#632CA6', category: 'analytics', icon: BarChart3 },
  { type: 'onedrive', name: 'OneDrive', desc: 'Microsoft cloud storage', color: '#0078D4', category: 'storage', icon: Cloud },
];

function CheckIcon(props) { return <Check {...props} />; }

const TYPE_LABELS = Object.fromEntries(AVAILABLE_INTEGRATIONS.map(i => [i.type, i.name]));

export default function Integrations() {
  const { activeWorkspace, lang = 'en' } = useStore();
  const t = getT(lang || 'en');
  const [connected, setConnected] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [connecting, setConnecting] = useState(null);
  const [activeCategory, setActiveCategory] = useState('all');
  const [demoMode, setDemoMode] = useState(false);

  useEffect(() => { if (activeWorkspace) load(); }, [activeWorkspace]);

  const load = async () => {
    setLoading(true);
    try { const r = await integrations.list(activeWorkspace.id); setConnected(unwrapData(r)); }
    catch {
      setDemoMode(true);
      setConnected([
        { id: 'demo-1', type: 'slack', status: 'active' },
        { id: 'demo-2', type: 'github', status: 'active' },
      ]);
    }
    finally { setLoading(false); }
  };

  const connect = async (intType) => {
    setConnecting(intType);
    if (demoMode) {
      setConnected(prev => [...prev, { id: 'demo-' + Date.now(), type: intType, status: 'active' }]);
      toast.success(`${TYPE_LABELS[intType] || intType} connected`);
      setConnecting(null);
      return;
    }
    try {
      await integrations.connect({ type: intType, workspace: activeWorkspace.id });
      toast.success(`${TYPE_LABELS[intType] || intType} connected`);
      load();
    } catch (e) {
      const msg = e.response?.data?.type?.[0] || e.response?.data?.detail || e.response?.data?.error || 'Failed to connect';
      toast.error(msg);
    } finally { setConnecting(null); }
  };

  const disconnect = async (id, label) => {
    if (!confirm(`Disconnect ${label}?`)) return;
    if (demoMode) { setConnected(prev => prev.filter(c => c.id !== id)); toast.success(`${label} disconnected`); return; }
    try { await integrations.delete(id); toast.success(`${label} disconnected`); load(); }
    catch (e) { toast.error(e.response?.data?.detail || 'Failed to disconnect'); }
  };

  const connectedTypes = new Set(connected.map(c => c.type?.toLowerCase()));

  const filtered = useMemo(() => {
    let items = AVAILABLE_INTEGRATIONS;
    if (activeCategory !== 'all') items = items.filter(i => i.category === activeCategory);
    if (search.trim()) {
      const q = search.toLowerCase();
      items = items.filter(i => i.name.toLowerCase().includes(q) || i.desc.toLowerCase().includes(q) || i.type.includes(q));
    }
    return items;
  }, [activeCategory, search]);

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)' }}>{t('integrations.title', 'Integrations')}</h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>Connect your favorite tools to streamline workflows</p>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 4 }}>
        {[
          { label: 'Available', value: AVAILABLE_INTEGRATIONS.length, icon: <Globe size={12} />, color: 'var(--brand)' },
          { label: 'Connected', value: connected.length, icon: <Zap size={12} />, color: '#10b981' },
          { label: 'Categories', value: CATEGORIES.length - 1, icon: <Settings size={12} />, color: '#8b5cf6' },
        ].map((s, i) => (
          <div key={i} style={{ ...miniCard, display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap', flex: '0 0 auto' }}>
            <span style={{ color: s.color }}>{s.icon}</span>
            <span style={{ fontSize: 11, color: 'var(--text3)' }}>{s.label}</span>
            <span style={{ fontSize: 14, fontWeight: 800, color: s.color }}>{s.value}</span>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20"><LoadingSpinner size={28} /></div>
      ) : (
        <>
          {/* Connected */}
          {connected.length > 0 && (
            <div>
              <h2 style={{ fontSize: 12, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10 }}>Connected ({connected.length})</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {connected.map((c, i) => {
                  const label = TYPE_LABELS[c.type] || c.type || 'Integration';
                  const match = AVAILABLE_INTEGRATIONS.find(a => a.type === c.type);
                  return (
                    <HoverCard key={c.id || i}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{ width: 40, height: 40, borderRadius: 10, background: `${match?.color || 'var(--success)'}12`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: match?.color || 'var(--success)', flexShrink: 0 }}>
                          {match?.icon ? <match.icon size={18} /> : <span style={{ fontWeight: 800, fontSize: 15 }}>{label.charAt(0)}</span>}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', margin: 0 }}>{label}</h3>
                          <p style={{ fontSize: 11, color: 'var(--text3)', margin: '1px 0 0' }}>{match?.desc || 'Connected'}</p>
                        </div>
                        <Badge variant="success">Active</Badge>
                        <button onClick={() => disconnect(c.id, label)} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', padding: 4, display: 'flex' }} title="Disconnect">
                          <Unplug size={14} />
                        </button>
                      </div>
                    </HoverCard>
                  );
                })}
              </div>
            </div>
          )}

          {/* Marketplace */}
          <div>
            <h2 style={{ fontSize: 12, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10 }}>Integration Marketplace</h2>

            {/* Search + Categories */}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
              <div style={{ position: 'relative', flex: '1 1 200px', maxWidth: 280 }}>
                <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
                <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search integrations..."
                  style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px 8px 30px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
              </div>
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                {CATEGORIES.map(cat => {
                  const Icon = cat.icon;
                  const active = activeCategory === cat.id;
                  return (
                    <button key={cat.id} onClick={() => setActiveCategory(cat.id)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 5, padding: '6px 12px', borderRadius: 6,
                        border: active ? '1px solid var(--brand)' : '1px solid var(--border)',
                        background: active ? 'rgba(25,118,210,0.08)' : 'var(--bg2)',
                        color: active ? 'var(--brand)' : 'var(--text3)',
                        fontSize: 11, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap', transition: '0.15s',
                      }}>
                      <Icon size={12} /> {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {filtered.length === 0 ? (
              <EmptyState icon={<Search size={24} />} title="No integrations found" description="Try adjusting your search or category filter." />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filtered.map((int, i) => {
                  const isConn = connectedTypes.has(int.type);
                  const Icon = int.icon;
                  return (
                    <HoverCard key={i}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                        <div style={{ width: 42, height: 42, borderRadius: 10, background: `${int.color}12`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: int.color, flexShrink: 0 }}>
                          <Icon size={18} />
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                            <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: 0 }}>{int.name}</h3>
                            {int.popular && <Star size={10} style={{ color: '#f59e0b', fill: '#f59e0b' }} />}
                          </div>
                          <p style={{ fontSize: 12, color: 'var(--text3)', margin: '0 0 10px', lineHeight: 1.5 }}>{int.desc}</p>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            {isConn ? (
                              <Badge variant="success">Connected</Badge>
                            ) : (
                              <Button variant="primary" size="sm" loading={connecting === int.type} onClick={() => connect(int.type)} leftIcon={<Plus size={12} />}>
                                Connect
                              </Button>
                            )}
                            <span style={{ fontSize: 10, color: 'var(--text3)', textTransform: 'capitalize' }}>{int.category}</span>
                          </div>
                        </div>
                      </div>
                    </HoverCard>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
