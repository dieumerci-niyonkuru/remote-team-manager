import { useState, useEffect, useMemo } from 'react';
import * as tokens from '../styles/tokens';
import { useStore } from '../store';
import { ws, unwrapData } from '../services/api';
import toast from 'react-hot-toast';
import { getT } from '../i18n';
import { format, isToday, isYesterday, isThisWeek } from 'date-fns';
import {
  Activity as ActIcon, Clock, FileText, MessageSquare, CheckSquare, Users,
  GitBranch, Upload, Search, Filter, TrendingUp, Zap, RefreshCw, BarChart3
} from 'lucide-react';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';
import { Button } from '../components/common/Button';

const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: tokens.radius.lg, padding: 'clamp(16px,2vw,20px)' };
const miniCard = { padding: '10px 14px', background: 'var(--bg3)', borderRadius: tokens.radius.md, border: '1px solid var(--border)' };
const pillStyle = (color, bg) => ({ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 8px', borderRadius: 20, fontSize: 10, fontWeight: 600, color, background: bg });

const ACT_CONFIG = {
  task_created: { icon: <CheckSquare size={14} />, color: 'var(--brand)', label: 'Task' },
  task_completed: { icon: <CheckSquare size={14} />, color: '#1565C0', label: 'Task' },
  task_updated: { icon: <CheckSquare size={14} />, color: '#1976D2', label: 'Task' },
  comment_added: { icon: <MessageSquare size={14} />, color: '#0D47A1', label: 'Comment' },
  file_uploaded: { icon: <Upload size={14} />, color: '#1976D2', label: 'File' },
  member_joined: { icon: <Users size={14} />, color: '#1565C0', label: 'Team' },
  member_invited: { icon: <Users size={14} />, color: 'var(--brand)', label: 'Team' },
  project_created: { icon: <GitBranch size={14} />, color: 'var(--brand)', label: 'Project' },
  project_updated: { icon: <GitBranch size={14} />, color: '#1976D2', label: 'Project' },
};

function getActivityConfig(type) {
  return ACT_CONFIG[type] || { icon: <Zap size={14} />, color: 'var(--text3)', label: 'Activity' };
}

// Backend ActivityFeed rows carry action/object_type/object_name/actor_name/timestamp,
// not the type/description/user/created_at shape the rest of this page renders.
function fromApi(a) {
  return {
    id: a.id,
    type: `${a.object_type}_${a.action}`,
    description: `${a.action} ${a.object_type} "${a.object_name}"`,
    user: { first_name: a.actor_name },
    created_at: a.timestamp,
  };
}

function groupByDate(activities) {
  const groups = {};
  activities.forEach(a => {
    const date = a.created_at || a.timestamp;
    if (!date) {
      if (!groups['Unknown']) groups['Unknown'] = [];
      groups['Unknown'].push(a);
      return;
    }
    const d = new Date(date);
    let label;
    if (isToday(d)) label = 'Today';
    else if (isYesterday(d)) label = 'Yesterday';
    else if (isThisWeek(d)) label = 'This Week';
    else label = format(d, 'MMMM d, yyyy');
    if (!groups[label]) groups[label] = [];
    groups[label].push(a);
  });
  return groups;
}

export default function Activity() {
  const { activeWorkspace, lang = 'en' } = useStore();
  const t = getT(lang || 'en');
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('all');

  useEffect(() => { if (activeWorkspace) load(); }, [activeWorkspace?.id]);

  const load = async () => {
    setLoading(true);
    try {
      const r = await ws.activity(activeWorkspace.id);
      const list = unwrapData(r);
      setActivities(Array.isArray(list) ? list.map(fromApi) : []);
    } catch {
      setActivities([
        { id: 1, type: 'task_completed', description: 'Sarah completed "Setup CI/CD pipeline"', user: { first_name: 'Sarah', last_name: 'Chen' }, created_at: new Date(Date.now() - 1800000).toISOString() },
        { id: 2, type: 'comment_added', description: 'James commented on "Dashboard redesign"', user: { first_name: 'James', last_name: 'Wilson' }, created_at: new Date(Date.now() - 3600000).toISOString() },
        { id: 3, type: 'task_created', description: 'Maria created "Mobile app onboarding flow"', user: { first_name: 'Maria', last_name: 'Garcia' }, created_at: new Date(Date.now() - 7200000).toISOString() },
        { id: 4, type: 'member_joined', description: 'Alex Kim joined the workspace', user: { first_name: 'Alex', last_name: 'Kim' }, created_at: new Date(Date.now() - 14400000).toISOString() },
        { id: 5, type: 'project_created', description: 'Sarah created project "Mobile App v2"', user: { first_name: 'Sarah', last_name: 'Chen' }, created_at: new Date(Date.now() - 86400000).toISOString() },
        { id: 6, type: 'file_uploaded', description: 'James uploaded "architecture-diagram.png"', user: { first_name: 'James', last_name: 'Wilson' }, created_at: new Date(Date.now() - 86400000*2).toISOString() },
        { id: 7, type: 'task_updated', description: 'Maria moved "API docs" to In Progress', user: { first_name: 'Maria', last_name: 'Garcia' }, created_at: new Date(Date.now() - 86400000*2).toISOString() },
      ]);
    }
    finally { setLoading(false); }
  };

  const filtered = useMemo(() => {
    let items = activities;
    if (filterType !== 'all') {
      items = items.filter(a => (a.type || '').includes(filterType));
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      items = items.filter(a =>
        (a.description || '').toLowerCase().includes(q) ||
        (a.action || '').toLowerCase().includes(q) ||
        (a.user?.first_name || '').toLowerCase().includes(q) ||
        (a.actor?.first_name || '').toLowerCase().includes(q)
      );
    }
    return items;
  }, [activities, filterType, search]);

  const grouped = useMemo(() => groupByDate(filtered), [filtered]);

  const typeCounts = useMemo(() => {
    const counts = {};
    activities.forEach(a => {
      const type = a.type || 'other';
      counts[type] = (counts[type] || 0) + 1;
    });
    return counts;
  }, [activities]);

  const FILTER_OPTIONS = [
    { value: 'all', label: 'All Activity' },
    { value: 'task', label: 'Tasks' },
    { value: 'comment', label: 'Comments' },
    { value: 'member', label: 'Team' },
    { value: 'project', label: 'Projects' },
    { value: 'file', label: 'Files' },
  ];

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)' }}>{t('activity.title', 'Activity')}</h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>{activities.length} events &middot; Workspace activity feed</p>
        </div>
        <Button variant="ghost" size="sm" leftIcon={<RefreshCw size={12} />} onClick={load}>Refresh</Button>
      </div>

      {/* Stats Row */}
      {!loading && activities.length > 0 && (
        <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 4 }}>
          {[
            { label: 'Total Events', value: activities.length, icon: <ActIcon size={12} />, color: 'var(--brand)' },
            { label: 'Today', value: activities.filter(a => a.created_at && isToday(new Date(a.created_at))).length, icon: <Clock size={12} />, color: '#1565C0' },
            { label: 'Task Events', value: (typeCounts['task_created'] || 0) + (typeCounts['task_completed'] || 0), icon: <CheckSquare size={12} />, color: '#1976D2' },
            { label: 'Team Events', value: (typeCounts['member_joined'] || 0) + (typeCounts['member_invited'] || 0), icon: <Users size={12} />, color: '#0D47A1' },
          ].map((s, i) => (
            <div key={i} style={{ ...miniCard, display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap', flex: '0 0 auto' }}>
              <span style={{ color: s.color }}>{s.icon}</span>
              <span style={{ fontSize: 11, color: 'var(--text3)' }}>{s.label}</span>
              <span style={{ fontSize: 14, fontWeight: 800, color: s.color }}>{s.value}</span>
            </div>
          ))}
        </div>
      )}

      {/* Search + Filters */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: '1 1 200px', maxWidth: 320 }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search activity..."
            style={{ width: '100%', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px 8px 30px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
        </div>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          {FILTER_OPTIONS.map(opt => (
            <button key={opt.value} onClick={() => setFilterType(opt.value)}
              style={{
                padding: '6px 12px', borderRadius: 6,
                border: filterType === opt.value ? '1px solid var(--brand)' : '1px solid var(--border)',
                background: filterType === opt.value ? 'rgba(25,118,210,0.08)' : 'var(--bg2)',
                color: filterType === opt.value ? 'var(--brand)' : 'var(--text3)',
                fontSize: 11, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap', transition: '0.15s',
              }}>
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20"><LoadingSpinner size={28} /></div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={<ActIcon size={24} />} title={search || filterType !== 'all' ? 'No matching activity' : 'No activity yet'}
          description={search || filterType !== 'all' ? 'Try adjusting your search or filter.' : 'Activity will appear here as your team works.'} />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {Object.entries(grouped).map(([dateLabel, items]) => (
            <div key={dateLabel}>
              {/* Date Group Header */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--brand)', whiteSpace: 'nowrap' }}>{dateLabel}</span>
                <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
                <span style={pillStyle('var(--text3)', 'var(--bg3)')}>{items.length} event{items.length !== 1 ? 's' : ''}</span>
              </div>

              {/* Timeline */}
              <div style={{ position: 'relative', paddingLeft: 24 }}>
                {/* Vertical line */}
                <div style={{ position: 'absolute', left: 11, top: 0, bottom: 0, width: 2, background: 'var(--border)', borderRadius: 1 }} />

                {items.map((a, i) => {
                  const config = getActivityConfig(a.type);
                  const actorName = a.user?.first_name || a.actor?.first_name || a.user?.username || 'Someone';
                  return (
                    <div key={a.id || i} style={{ position: 'relative', marginBottom: i < items.length - 1 ? 8 : 0 }}>
                      {/* Timeline dot */}
                      <div style={{
                        position: 'absolute', left: -17, top: 12, width: 10, height: 10,
                        borderRadius: '50%', background: config.color, border: '2px solid var(--bg)',
                        zIndex: 1,
                      }} />

                      <div style={{ ...miniCard, transition: 'border-color 0.15s, background 0.15s' }}
                        onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--brand)'; e.currentTarget.style.background = 'var(--bg2)'; }}
                        onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.background = 'var(--bg3)'; }}>
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                          <div style={{ width: 30, height: 30, borderRadius: 8, background: `${config.color}12`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: config.color, flexShrink: 0 }}>
                            {config.icon}
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <p style={{ fontSize: 13, color: 'var(--text)', margin: 0, lineHeight: 1.4 }}>
                              <span style={{ fontWeight: 700 }}>{actorName}</span>
                              {' '}<span style={{ color: 'var(--text3)' }}>{a.description || a.action || a.message || 'performed an action'}</span>
                            </p>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                              <span style={pillStyle(config.color, `${config.color}12`)}>{config.label}</span>
                              {a.created_at && (
                                <span style={{ fontSize: 10, color: 'var(--text3)' }}>
                                  <Clock size={9} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 3 }} />
                                  {format(new Date(a.created_at), 'h:mm a')}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
