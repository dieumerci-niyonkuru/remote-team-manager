import { useState, useMemo } from 'react';
import {
  Share2, Plus, Trash2, Search, Link2, Tag, Eye,
  Star, StarOff, ArrowRight, Layers, Filter
} from 'lucide-react';

const LS_KEY = 'rtm-knowledgegraph';
const NODE_TYPES = ['Concept','Person','Tool','Process','Project','Document','Skill','Team','Other'];
const NODE_COLORS = { Concept: '#3b82f6', Person: '#8b5cf6', Tool: '#06b6d4', Process: '#10b981', Project: '#f59e0b', Document: '#ec4899', Skill: '#ef4444', Team: '#0891b2', Other: '#6b7280' };
const RELATION_TYPES = ['relates to','depends on','owned by','uses','teaches','documents','part of','blocks','supports'];

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || 'null') || {
      nodes: [
        { id: 1, name: 'React', type: 'Tool', description: 'UI library for building component-based interfaces', tags: ['frontend','javascript','ui'], starred: false },
        { id: 2, name: 'TypeScript', type: 'Tool', description: 'Typed superset of JavaScript', tags: ['language','typing','frontend'], starred: false },
        { id: 3, name: 'RTM Platform', type: 'Project', description: 'Remote Team Manager SaaS application', tags: ['saas','product','core'], starred: true },
        { id: 4, name: 'Django', type: 'Tool', description: 'Python web framework for the backend', tags: ['backend','python','api'], starred: false },
        { id: 5, name: 'WebSocket', type: 'Concept', description: 'Real-time bidirectional communication protocol', tags: ['realtime','protocol','networking'], starred: false },
        { id: 6, name: 'CI/CD Pipeline', type: 'Process', description: 'Automated build, test, and deployment workflow', tags: ['devops','automation','deployment'], starred: false },
        { id: 7, name: 'Sarah Chen', type: 'Person', description: 'Engineering Manager, frontend architecture lead', tags: ['engineering','leadership'], starred: false },
      ],
      edges: [
        { id: 1, from: 3, to: 1, relation: 'uses' },
        { id: 2, from: 3, to: 2, relation: 'uses' },
        { id: 3, from: 3, to: 4, relation: 'uses' },
        { id: 4, from: 3, to: 5, relation: 'depends on' },
        { id: 5, from: 1, to: 2, relation: 'uses' },
        { id: 6, from: 6, to: 3, relation: 'supports' },
        { id: 7, from: 7, to: 3, relation: 'owned by' },
      ],
      nextId: 8,
    };
  } catch { return { nodes: [], edges: [], nextId: 1 }; }
};
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

export default function KnowledgeGraph() {
  const [data, setData] = useState(load);
  const [tab, setTab] = useState('graph');
  const [showAdd, setShowAdd] = useState(false);
  const [addType, setAddType] = useState('node');
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [selected, setSelected] = useState(null);
  const [nodeForm, setNodeForm] = useState({ name:'', type:'Concept', description:'', tags:'' });
  const [edgeForm, setEdgeForm] = useState({ from:'', to:'', relation:'relates to' });

  const persist = (next) => { setData(next); save(next); };

  const filtered = useMemo(() => {
    let r = data.nodes;
    if (filterType !== 'all') r = r.filter(n => n.type === filterType);
    if (search) {
      const s = search.toLowerCase();
      r = r.filter(n => n.name.toLowerCase().includes(s) || n.description.toLowerCase().includes(s) || n.tags.some(t => t.toLowerCase().includes(s)));
    }
    return r.sort((a,b) => (b.starred?1:0) - (a.starred?1:0) || a.name.localeCompare(b.name));
  }, [data.nodes, filterType, search]);

  const getConnections = (nodeId) => {
    const outgoing = data.edges.filter(e => e.from === nodeId);
    const incoming = data.edges.filter(e => e.to === nodeId);
    return { outgoing, incoming, total: outgoing.length + incoming.length };
  };

  const getNodeName = (id) => data.nodes.find(n => n.id === id)?.name || 'Unknown';
  const getNodeType = (id) => data.nodes.find(n => n.id === id)?.type || 'Other';

  const addNode = () => {
    if (!nodeForm.name.trim()) return;
    const node = { id: data.nextId, name: nodeForm.name.trim(), type: nodeForm.type, description: nodeForm.description.trim(), tags: nodeForm.tags.split(',').map(t=>t.trim()).filter(Boolean), starred: false };
    persist({ ...data, nodes: [...data.nodes, node], nextId: data.nextId + 1 });
    setNodeForm({ name:'', type:'Concept', description:'', tags:'' });
    setShowAdd(false);
  };

  const addEdge = () => {
    const fromId = parseInt(edgeForm.from);
    const toId = parseInt(edgeForm.to);
    if (!fromId || !toId || fromId === toId) return;
    const edge = { id: Date.now(), from: fromId, to: toId, relation: edgeForm.relation };
    persist({ ...data, edges: [...data.edges, edge] });
    setEdgeForm({ from:'', to:'', relation:'relates to' });
    setShowAdd(false);
  };

  const deleteNode = (id) => {
    persist({ ...data, nodes: data.nodes.filter(n => n.id !== id), edges: data.edges.filter(e => e.from !== id && e.to !== id) });
    if (selected === id) setSelected(null);
  };

  const deleteEdge = (id) => persist({ ...data, edges: data.edges.filter(e => e.id !== id) });
  const toggleStar = (id) => persist({ ...data, nodes: data.nodes.map(n => n.id === id ? { ...n, starred: !n.starred } : n) });

  const typeCounts = useMemo(() => {
    const c = {};
    data.nodes.forEach(n => { c[n.type] = (c[n.type]||0)+1; });
    return c;
  }, [data.nodes]);

  const selectedNode = data.nodes.find(n => n.id === selected);
  const selectedConns = selected ? getConnections(selected) : null;

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });
  const inputStyle = { background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', width: '100%' };

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Share2 size={22} style={{ color: '#8b5cf6' }} /> Knowledge Graph
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {data.nodes.length} nodes &middot; {data.edges.length} connections
          </p>
        </div>
        <button onClick={() => setShowAdd(!showAdd)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: showAdd ? 'var(--bg3)' : 'var(--brand)', color: showAdd ? 'var(--text3)' : '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          {showAdd ? 'Cancel' : <><Plus size={14} /> Add</>}
        </button>
      </div>

      {/* Type distribution */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {NODE_TYPES.filter(t => typeCounts[t]).map(t => (
          <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '4px 10px', borderRadius: 20, background: `${NODE_COLORS[t]}14`, cursor: 'pointer', border: filterType === t ? `2px solid ${NODE_COLORS[t]}` : '2px solid transparent' }} onClick={() => setFilterType(filterType === t ? 'all' : t)}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: NODE_COLORS[t] }} />
            <span style={{ fontSize: 10, fontWeight: 700, color: NODE_COLORS[t] }}>{t}</span>
            <span style={{ fontSize: 9, fontWeight: 800, color: NODE_COLORS[t] }}>{typeCounts[t]}</span>
          </div>
        ))}
      </div>

      {/* Add Forms */}
      {showAdd && (
        <div style={cardBase}>
          <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
            {['node','connection'].map(t => (
              <button key={t} onClick={() => setAddType(t)}
                style={{ padding: '4px 12px', borderRadius: 6, border: 'none', background: addType === t ? 'var(--brand)' : 'var(--bg3)', color: addType === t ? '#fff' : 'var(--text3)', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', textTransform: 'capitalize' }}>
                {t}
              </button>
            ))}
          </div>
          {addType === 'node' ? (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <input value={nodeForm.name} onChange={e => setNodeForm({...nodeForm,name:e.target.value})} placeholder="Node name..." style={inputStyle} />
                <select value={nodeForm.type} onChange={e => setNodeForm({...nodeForm,type:e.target.value})} style={{ ...inputStyle, fontSize: 12 }}>
                  {NODE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <input value={nodeForm.description} onChange={e => setNodeForm({...nodeForm,description:e.target.value})} placeholder="Description..." style={{ ...inputStyle, marginTop: 8 }} />
              <input value={nodeForm.tags} onChange={e => setNodeForm({...nodeForm,tags:e.target.value})} placeholder="Tags (comma separated)..." style={{ ...inputStyle, marginTop: 8, fontSize: 12 }} />
              <button onClick={addNode} disabled={!nodeForm.name.trim()}
                style={{ width: '100%', marginTop: 12, padding: '10px', borderRadius: 10, border: 'none', background: nodeForm.name.trim() ? 'var(--brand)' : 'var(--bg3)', color: nodeForm.name.trim() ? '#fff' : 'var(--text3)', cursor: nodeForm.name.trim() ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
                Add Node
              </button>
            </>
          ) : (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 8, alignItems: 'center' }}>
                <select value={edgeForm.from} onChange={e => setEdgeForm({...edgeForm,from:e.target.value})} style={{ ...inputStyle, fontSize: 12 }}>
                  <option value="">From...</option>
                  {data.nodes.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}
                </select>
                <ArrowRight size={16} style={{ color: 'var(--text3)' }} />
                <select value={edgeForm.to} onChange={e => setEdgeForm({...edgeForm,to:e.target.value})} style={{ ...inputStyle, fontSize: 12 }}>
                  <option value="">To...</option>
                  {data.nodes.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}
                </select>
              </div>
              <select value={edgeForm.relation} onChange={e => setEdgeForm({...edgeForm,relation:e.target.value})} style={{ ...inputStyle, marginTop: 8, fontSize: 12 }}>
                {RELATION_TYPES.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
              <button onClick={addEdge} disabled={!edgeForm.from || !edgeForm.to}
                style={{ width: '100%', marginTop: 12, padding: '10px', borderRadius: 10, border: 'none', background: (edgeForm.from && edgeForm.to) ? 'var(--brand)' : 'var(--bg3)', color: (edgeForm.from && edgeForm.to) ? '#fff' : 'var(--text3)', cursor: (edgeForm.from && edgeForm.to) ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
                Add Connection
              </button>
            </>
          )}
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 6 }}>
        {[{ key: 'graph', label: 'Graph View' }, { key: 'list', label: 'Node List' }, { key: 'connections', label: 'Connections' }].map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            style={{ padding: '6px 14px', borderRadius: 8, border: 'none', background: tab === t.key ? 'var(--brand)' : 'var(--bg2)', color: tab === t.key ? '#fff' : 'var(--text3)', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
            {t.label}
          </button>
        ))}
      </div>

      <div style={{ position: 'relative' }}>
        <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search nodes..."
          style={{ ...inputStyle, paddingLeft: 30 }} />
      </div>

      {/* Graph View — visual bubble layout */}
      {tab === 'graph' && (
        <div style={{ display: 'grid', gridTemplateColumns: selected ? '1fr 300px' : '1fr', gap: 12 }}>
          <div style={{ ...cardBase, minHeight: 400, position: 'relative', overflow: 'hidden' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', padding: 20 }}>
              {filtered.map(node => {
                const conns = getConnections(node.id);
                const size = Math.max(60, 40 + conns.total * 12);
                const color = NODE_COLORS[node.type];
                const isSelected = selected === node.id;
                return (
                  <div key={node.id} onClick={() => setSelected(isSelected ? null : node.id)}
                    style={{ width: size, height: size, borderRadius: '50%', background: `${color}${isSelected ? '40' : '18'}`, border: `2px solid ${isSelected ? color : 'transparent'}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', transition: 'all 0.2s', position: 'relative' }}>
                    <div style={{ fontSize: Math.max(9, 8 + conns.total), fontWeight: 700, color, textAlign: 'center', lineHeight: 1.1, padding: '0 4px', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: size - 8 }}>{node.name}</div>
                    <div style={{ fontSize: 7, fontWeight: 700, color: 'var(--text3)', marginTop: 1 }}>{conns.total} links</div>
                    {node.starred && <Star size={8} fill="#f59e0b" stroke="#f59e0b" style={{ position: 'absolute', top: 4, right: 4 }} />}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Detail panel */}
          {selected && selectedNode && (
            <div style={cardBase}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>{selectedNode.name}</div>
                  <span style={pillStyle(NODE_COLORS[selectedNode.type])}>{selectedNode.type}</span>
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button onClick={() => toggleStar(selected)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: selectedNode.starred ? '#f59e0b' : 'var(--text3)', padding: 0, display: 'flex' }}>
                    {selectedNode.starred ? <Star size={12} fill="#f59e0b" /> : <StarOff size={12} />}
                  </button>
                  <button onClick={() => deleteNode(selected)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                    onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                    onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
              {selectedNode.description && <p style={{ fontSize: 12, color: 'var(--text2)', margin: '0 0 8px', lineHeight: 1.5 }}>{selectedNode.description}</p>}
              {selectedNode.tags.length > 0 && (
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 10 }}>
                  {selectedNode.tags.map((t, i) => <span key={i} style={{ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: 'var(--bg3)', color: 'var(--text3)' }}>{t}</span>)}
                </div>
              )}
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>Connections ({selectedConns.total})</div>
              {selectedConns.outgoing.map(e => (
                <div key={e.id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 0', fontSize: 11, color: 'var(--text2)' }}>
                  <ArrowRight size={10} style={{ color: '#10b981' }} />
                  <span style={{ color: 'var(--text3)', fontStyle: 'italic' }}>{e.relation}</span>
                  <span onClick={() => setSelected(e.to)} style={{ color: NODE_COLORS[getNodeType(e.to)], cursor: 'pointer', fontWeight: 600 }}>{getNodeName(e.to)}</span>
                  <button onClick={() => deleteEdge(e.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex', marginLeft: 'auto' }}><Trash2 size={8} /></button>
                </div>
              ))}
              {selectedConns.incoming.map(e => (
                <div key={e.id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 0', fontSize: 11, color: 'var(--text2)' }}>
                  <ArrowRight size={10} style={{ color: '#3b82f6', transform: 'rotate(180deg)' }} />
                  <span onClick={() => setSelected(e.from)} style={{ color: NODE_COLORS[getNodeType(e.from)], cursor: 'pointer', fontWeight: 600 }}>{getNodeName(e.from)}</span>
                  <span style={{ color: 'var(--text3)', fontStyle: 'italic' }}>{e.relation}</span>
                  <button onClick={() => deleteEdge(e.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex', marginLeft: 'auto' }}><Trash2 size={8} /></button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* List View */}
      {tab === 'list' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 8 }}>
          {filtered.map(node => {
            const conns = getConnections(node.id);
            const color = NODE_COLORS[node.type];
            return (
              <div key={node.id} style={cardBase} onClick={() => { setSelected(node.id); setTab('graph'); }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <div style={{ width: 10, height: 10, borderRadius: '50%', background: color }} />
                      <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{node.name}</span>
                      {node.starred && <Star size={10} fill="#f59e0b" stroke="#f59e0b" />}
                    </div>
                    <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                      <span style={pillStyle(color)}>{node.type}</span>
                      <span style={pillStyle('#6b7280')}>{conns.total} links</span>
                    </div>
                  </div>
                  <button onClick={e => { e.stopPropagation(); deleteNode(node.id); }}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex' }}
                    onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                    onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                    <Trash2 size={12} />
                  </button>
                </div>
                {node.description && <p style={{ fontSize: 11, color: 'var(--text3)', margin: '6px 0 0', lineHeight: 1.4 }}>{node.description}</p>}
                {node.tags.length > 0 && (
                  <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap', marginTop: 6 }}>
                    {node.tags.map((t, i) => <span key={i} style={{ fontSize: 8, fontWeight: 700, padding: '1px 6px', borderRadius: 20, background: 'var(--bg3)', color: 'var(--text3)' }}>{t}</span>)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Connections View */}
      {tab === 'connections' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {data.edges.map(e => {
            const fromColor = NODE_COLORS[getNodeType(e.from)];
            const toColor = NODE_COLORS[getNodeType(e.to)];
            return (
              <div key={e.id} style={{ ...cardBase, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
                <span onClick={() => { setSelected(e.from); setTab('graph'); }} style={{ fontWeight: 700, color: fromColor, cursor: 'pointer' }}>{getNodeName(e.from)}</span>
                <span style={pillStyle('#6b7280')}>{e.relation}</span>
                <ArrowRight size={12} style={{ color: 'var(--text3)' }} />
                <span onClick={() => { setSelected(e.to); setTab('graph'); }} style={{ fontWeight: 700, color: toColor, cursor: 'pointer' }}>{getNodeName(e.to)}</span>
                <button onClick={() => deleteEdge(e.id)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex', marginLeft: 'auto' }}
                  onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                  onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                  <Trash2 size={12} />
                </button>
              </div>
            );
          })}
          {data.edges.length === 0 && (
            <div style={{ textAlign: 'center', padding: 40, color: 'var(--text3)', fontSize: 13 }}>No connections yet. Add nodes and connect them.</div>
          )}
        </div>
      )}
    </div>
  );
}
