import { useState, useMemo } from 'react';
import {
  Headphones, Plus, Search, Trash2, ChevronDown, ChevronRight, MessageSquare,
  Clock, AlertTriangle, CheckCircle2, User, Tag, ArrowUpDown
} from 'lucide-react';

const LS_KEY = 'rtm-servicedesk';
const CATEGORIES = ['Hardware', 'Software', 'Network', 'Access & Permissions', 'Email', 'Security', 'Onboarding', 'General'];
const PRIORITIES = ['Critical', 'High', 'Medium', 'Low'];
const PRIORITY_COLORS = { Critical: '#ef4444', High: '#f59e0b', Medium: '#3b82f6', Low: '#6b7280' };
const STATUSES = ['Open', 'In Progress', 'Waiting on User', 'Escalated', 'Resolved', 'Closed'];
const STATUS_COLORS = { Open: '#3b82f6', 'In Progress': '#f59e0b', 'Waiting on User': '#8b5cf6', Escalated: '#ef4444', Resolved: '#10b981', Closed: '#6b7280' };

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || 'null') || {
      tickets: [
        { id: 1001, subject: 'VPN not connecting from home', category: 'Network', priority: 'High', status: 'In Progress', requester: 'Sarah Chen', assignee: 'IT Support', createdDate: '2026-11-28', updatedDate: '2026-11-29', description: 'Unable to establish VPN connection. Getting error "Authentication Failed" despite correct credentials. Tried resetting password.', messages: [
          { id: 1, author: 'Sarah Chen', date: '2026-11-28', text: 'VPN stopped working yesterday. I\'ve tried restarting and re-entering credentials.' },
          { id: 2, author: 'IT Support', date: '2026-11-29', text: 'We\'re investigating. Can you check if your VPN client is updated to v5.2+?' },
        ], slaTarget: 4, starred: true },
        { id: 1002, subject: 'Request new monitor - 27" 4K', category: 'Hardware', priority: 'Medium', status: 'Open', requester: 'David Kim', assignee: '', createdDate: '2026-11-30', updatedDate: '2026-11-30', description: 'Need a 27-inch 4K monitor for design work. Current 24" FHD is insufficient for detailed UI work.', messages: [
          { id: 1, author: 'David Kim', date: '2026-11-30', text: 'Requesting upgrade from 24" FHD to 27" 4K for design tasks.' },
        ], slaTarget: 24, starred: false },
        { id: 1003, subject: 'Cannot access Jira - permission denied', category: 'Access & Permissions', priority: 'High', status: 'Resolved', requester: 'Maya Johnson', assignee: 'IT Support', createdDate: '2026-11-25', updatedDate: '2026-11-26', description: 'Getting 403 Forbidden when trying to access Jira project PLATFORM. Was working last week.', messages: [
          { id: 1, author: 'Maya Johnson', date: '2026-11-25', text: 'Can\'t access PLATFORM project in Jira anymore.' },
          { id: 2, author: 'IT Support', date: '2026-11-26', text: 'Your access was accidentally removed during the Q4 permission audit. Re-added now.' },
          { id: 3, author: 'Maya Johnson', date: '2026-11-26', text: 'Working now, thank you!' },
        ], slaTarget: 8, starred: false },
        { id: 1004, subject: 'Laptop running extremely slow', category: 'Hardware', priority: 'Critical', status: 'Escalated', requester: 'Tom Brown', assignee: 'Senior IT', createdDate: '2026-11-27', updatedDate: '2026-11-29', description: 'MacBook Pro taking 10+ minutes to boot. Apps constantly freezing. Affecting productivity severely.', messages: [
          { id: 1, author: 'Tom Brown', date: '2026-11-27', text: 'Laptop is unusable. Boot takes forever, Chrome crashes every 30 min.' },
          { id: 2, author: 'IT Support', date: '2026-11-28', text: 'Ran diagnostics remotely. SSD showing SMART warnings. Escalating for hardware replacement.' },
          { id: 3, author: 'Senior IT', date: '2026-11-29', text: 'New laptop being prepared. Expected delivery: Dec 2.' },
        ], slaTarget: 2, starred: true },
        { id: 1005, subject: 'New hire onboarding - accounts setup', category: 'Onboarding', priority: 'Medium', status: 'In Progress', requester: 'HR Team', assignee: 'IT Support', createdDate: '2026-11-29', updatedDate: '2026-11-30', description: 'New engineer starting Dec 5. Need: Google Workspace, GitHub, Slack, Jira, AWS console access.', messages: [
          { id: 1, author: 'HR Team', date: '2026-11-29', text: 'Please set up all standard engineering accounts for Alex Rivera starting Dec 5.' },
          { id: 2, author: 'IT Support', date: '2026-11-30', text: 'Google Workspace and Slack done. GitHub and Jira in progress.' },
        ], slaTarget: 48, starred: false },
      ],
      nextId: 1006,
      nextMsgId: 10,
    };
  } catch { return { tickets: [], nextId: 1001, nextMsgId: 1 }; }
};
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

export default function ServiceDesk() {
  const [data, setData] = useState(load);
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterPriority, setFilterPriority] = useState('all');
  const [filterCategory, setFilterCategory] = useState('all');
  const [expanded, setExpanded] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [sortBy, setSortBy] = useState('date');
  const [form, setForm] = useState({ subject:'', category:'General', priority:'Medium', description:'', requester:'' });

  const persist = (next) => { setData(next); save(next); };

  const stats = useMemo(() => {
    const total = data.tickets.length;
    const open = data.tickets.filter(t => ['Open','In Progress','Escalated','Waiting on User'].includes(t.status)).length;
    const resolved = data.tickets.filter(t => ['Resolved','Closed'].includes(t.status)).length;
    const critical = data.tickets.filter(t => t.priority === 'Critical' && !['Resolved','Closed'].includes(t.status)).length;
    const avgResponseTime = '2.4h';
    return { total, open, resolved, critical, avgResponseTime };
  }, [data.tickets]);

  const filtered = useMemo(() => {
    let r = data.tickets;
    if (filterStatus !== 'all') r = r.filter(t => t.status === filterStatus);
    if (filterPriority !== 'all') r = r.filter(t => t.priority === filterPriority);
    if (filterCategory !== 'all') r = r.filter(t => t.category === filterCategory);
    if (search) {
      const s = search.toLowerCase();
      r = r.filter(t => t.subject.toLowerCase().includes(s) || t.requester.toLowerCase().includes(s) || t.description.toLowerCase().includes(s));
    }
    if (sortBy === 'priority') {
      const order = { Critical: 0, High: 1, Medium: 2, Low: 3 };
      r = [...r].sort((a, b) => order[a.priority] - order[b.priority]);
    } else {
      r = [...r].sort((a, b) => b.updatedDate.localeCompare(a.updatedDate));
    }
    return r;
  }, [data.tickets, search, filterStatus, filterPriority, filterCategory, sortBy]);

  const addTicket = () => {
    if (!form.subject.trim()) return;
    const ticket = { ...form, id: data.nextId, status: 'Open', assignee: '', createdDate: new Date().toISOString().slice(0, 10), updatedDate: new Date().toISOString().slice(0, 10), messages: [], slaTarget: form.priority === 'Critical' ? 2 : form.priority === 'High' ? 4 : 24, starred: false };
    persist({ ...data, tickets: [...data.tickets, ticket], nextId: data.nextId + 1 });
    setForm({ subject:'', category:'General', priority:'Medium', description:'', requester:'' });
    setShowAdd(false);
  };

  const deleteTicket = (id) => { persist({ ...data, tickets: data.tickets.filter(t => t.id !== id) }); if (expanded === id) setExpanded(null); };
  const updateStatus = (id, status) => { persist({ ...data, tickets: data.tickets.map(t => t.id === id ? { ...t, status, updatedDate: new Date().toISOString().slice(0, 10) } : t) }); };
  const assignTicket = (id, assignee) => { persist({ ...data, tickets: data.tickets.map(t => t.id === id ? { ...t, assignee, updatedDate: new Date().toISOString().slice(0, 10) } : t) }); };
  const toggleStar = (id) => { persist({ ...data, tickets: data.tickets.map(t => t.id === id ? { ...t, starred: !t.starred } : t) }); };

  const addReply = (ticketId) => {
    if (!replyText.trim()) return;
    const msg = { id: data.nextMsgId, author: 'You', date: new Date().toISOString().slice(0, 10), text: replyText };
    persist({ ...data, tickets: data.tickets.map(t => t.id === ticketId ? { ...t, messages: [...t.messages, msg], updatedDate: new Date().toISOString().slice(0, 10) } : t), nextMsgId: data.nextMsgId + 1 });
    setReplyText('');
  };

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });
  const inputStyle = { background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', width: '100%' };
  const btnPrimary = { background: 'var(--brand)', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' };

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Headphones size={22} color="var(--brand)" /> Service Desk
          </h1>
          <p style={{ fontSize: 12, color: 'var(--text2)', marginTop: 2 }}>Internal IT help desk & support tickets</p>
        </div>
        <button onClick={() => setShowAdd(!showAdd)} style={btnPrimary}><Plus size={14} style={{ marginRight: 4 }} /> New Ticket</button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
        {[
          { label: 'Total Tickets', value: stats.total, color: '#6b7280' },
          { label: 'Open', value: stats.open, color: '#3b82f6' },
          { label: 'Resolved', value: stats.resolved, color: '#10b981' },
          { label: 'Critical Active', value: stats.critical, color: '#ef4444' },
          { label: 'Avg Response', value: stats.avgResponseTime, color: '#f59e0b' },
        ].map(s => (
          <div key={s.label} style={{ ...cardBase, padding: '12px 14px', textAlign: 'center' }}>
            <div style={{ fontSize: 20, fontWeight: 800, color: s.color }}>{s.value}</div>
            <div style={{ fontSize: 10, color: 'var(--text2)', marginTop: 2 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative' }}>
          <Search size={14} style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search tickets..." style={{ ...inputStyle, paddingLeft: 28, width: 200 }} />
        </div>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{ ...inputStyle, width: 'auto' }}>
          <option value="all">All Status</option>
          {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={filterPriority} onChange={e => setFilterPriority(e.target.value)} style={{ ...inputStyle, width: 'auto' }}>
          <option value="all">All Priority</option>
          {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
        </select>
        <select value={filterCategory} onChange={e => setFilterCategory(e.target.value)} style={{ ...inputStyle, width: 'auto' }}>
          <option value="all">All Categories</option>
          {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <button onClick={() => setSortBy(sortBy === 'date' ? 'priority' : 'date')} style={{ ...inputStyle, width: 'auto', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, fontSize: 12 }}>
          <ArrowUpDown size={12} /> {sortBy === 'date' ? 'By Date' : 'By Priority'}
        </button>
      </div>

      {/* Add Form */}
      {showAdd && (
        <div style={{ ...cardBase, border: '2px solid var(--brand)' }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 12 }}>Submit New Ticket</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 8 }}>
            <input value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })} placeholder="Subject *" style={inputStyle} />
            <input value={form.requester} onChange={e => setForm({ ...form, requester: e.target.value })} placeholder="Requester name" style={inputStyle} />
            <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} style={inputStyle}>
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })} style={inputStyle}>
              {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
          <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Describe the issue..." rows={3} style={{ ...inputStyle, marginTop: 8, resize: 'vertical' }} />
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <button onClick={addTicket} style={btnPrimary}>Submit Ticket</button>
            <button onClick={() => setShowAdd(false)} style={{ ...btnPrimary, background: 'var(--bg3)', color: 'var(--text2)' }}>Cancel</button>
          </div>
        </div>
      )}

      {/* Ticket List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {filtered.map(ticket => (
          <div key={ticket.id} style={{ ...cardBase, borderLeft: `4px solid ${PRIORITY_COLORS[ticket.priority]}` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }} onClick={() => setExpanded(expanded === ticket.id ? null : ticket.id)}>
              {expanded === ticket.id ? <ChevronDown size={16} color="var(--text2)" /> : <ChevronRight size={16} color="var(--text2)" />}
              <span style={{ fontSize: 11, color: 'var(--text3)', fontFamily: 'monospace' }}>#{ticket.id}</span>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{ticket.subject}</span>
                  {ticket.starred && <span style={{ color: '#f59e0b' }}>★</span>}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text2)', marginTop: 2 }}>
                  {ticket.requester} · {ticket.category} · {ticket.updatedDate}
                </div>
              </div>
              <span style={pillStyle(PRIORITY_COLORS[ticket.priority])}>{ticket.priority}</span>
              <span style={pillStyle(STATUS_COLORS[ticket.status])}>{ticket.status}</span>
              <select value={ticket.status} onChange={e => { e.stopPropagation(); updateStatus(ticket.id, e.target.value); }} onClick={e => e.stopPropagation()} style={{ ...inputStyle, width: 'auto', fontSize: 11, padding: '4px 6px' }}>
                {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
              <Trash2 size={14} color="#ef4444" style={{ cursor: 'pointer', flexShrink: 0 }} onClick={e => { e.stopPropagation(); deleteTicket(ticket.id); }} />
            </div>

            {expanded === ticket.id && (
              <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                <p style={{ fontSize: 12, color: 'var(--text2)', lineHeight: 1.6, marginBottom: 10 }}>{ticket.description}</p>
                <div style={{ display: 'flex', gap: 12, fontSize: 11, color: 'var(--text3)', marginBottom: 10 }}>
                  <span><User size={11} /> Assignee: <input value={ticket.assignee} onChange={e => assignTicket(ticket.id, e.target.value)} placeholder="Unassigned" style={{ ...inputStyle, width: 120, fontSize: 11, padding: '2px 6px', display: 'inline' }} /></span>
                  <span><Clock size={11} /> SLA: {ticket.slaTarget}h</span>
                  <span><Tag size={11} /> {ticket.category}</span>
                  <span style={{ cursor: 'pointer' }} onClick={() => toggleStar(ticket.id)}>
                    {ticket.starred ? '★ Starred' : '☆ Star'}
                  </span>
                </div>

                {/* Messages */}
                <div style={{ marginTop: 8 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>Conversation ({ticket.messages.length})</div>
                  {ticket.messages.map(msg => (
                    <div key={msg.id} style={{ padding: '8px 10px', marginBottom: 4, background: msg.author === 'You' ? 'rgba(25,118,210,0.06)' : 'var(--bg3)', borderRadius: 8, borderLeft: `3px solid ${msg.author === 'You' ? 'var(--brand)' : 'var(--border)'}` }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
                        <span style={{ fontWeight: 700, color: msg.author === 'You' ? 'var(--brand)' : 'var(--text)' }}>{msg.author}</span>
                        <span style={{ color: 'var(--text3)' }}>{msg.date}</span>
                      </div>
                      <p style={{ fontSize: 12, color: 'var(--text2)', margin: '4px 0 0', lineHeight: 1.5 }}>{msg.text}</p>
                    </div>
                  ))}
                  <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                    <input value={replyText} onChange={e => setReplyText(e.target.value)} placeholder="Type a reply..." style={{ ...inputStyle, flex: 1 }} onKeyDown={e => e.key === 'Enter' && addReply(ticket.id)} />
                    <button onClick={() => addReply(ticket.id)} style={{ ...btnPrimary, fontSize: 11, padding: '6px 12px' }}>
                      <MessageSquare size={12} style={{ marginRight: 4 }} /> Reply
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}
        {filtered.length === 0 && (
          <div style={{ ...cardBase, textAlign: 'center', padding: 32, color: 'var(--text3)', fontSize: 13 }}>
            No tickets found
          </div>
        )}
      </div>
    </div>
  );
}
