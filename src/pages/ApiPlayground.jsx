import { useState, useMemo } from 'react';
import {
  Terminal, Plus, Trash2, Play, Copy, Clock, Save,
  ChevronDown, ChevronRight, Folder, Star, StarOff, Search
} from 'lucide-react';

const LS_KEY = 'rtm-apiplay';
const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];
const METHOD_COLORS = { GET: '#10b981', POST: '#3b82f6', PUT: '#f59e0b', PATCH: '#8b5cf6', DELETE: '#ef4444', HEAD: '#6b7280', OPTIONS: '#06b6d4' };
const STATUS_COLORS = { 2: '#10b981', 3: '#3b82f6', 4: '#f59e0b', 5: '#ef4444' };

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || 'null') || {
      collections: [
        { id: 1, name: 'RTM API', requests: [
          { id: 1, name: 'List Projects', method: 'GET', url: '/api/projects/', headers: '{\n  "Authorization": "Token demo-token"\n}', body: '', starred: false },
          { id: 2, name: 'Create Task', method: 'POST', url: '/api/tasks/', headers: '{\n  "Authorization": "Token demo-token",\n  "Content-Type": "application/json"\n}', body: '{\n  "title": "New task",\n  "priority": "high",\n  "project": 1\n}', starred: false },
          { id: 3, name: 'Get Team', method: 'GET', url: '/api/team/', headers: '{\n  "Authorization": "Token demo-token"\n}', body: '', starred: false },
        ]},
      ],
      history: [],
      nextId: 4,
      envVars: { base_url: 'http://localhost:8000', token: 'demo-token' },
    };
  } catch { return { collections: [], history: [], nextId: 1, envVars: {} }; }
};
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

export default function ApiPlayground() {
  const [data, setData] = useState(load);
  const [tab, setTab] = useState('requests');
  const [activeReq, setActiveReq] = useState(null);
  const [response, setResponse] = useState(null);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [showAddReq, setShowAddReq] = useState(false);
  const [showAddColl, setShowAddColl] = useState(false);
  const [newCollName, setNewCollName] = useState('');
  const [expandedColl, setExpandedColl] = useState(1);
  const [reqForm, setReqForm] = useState({ name:'', method:'GET', url:'', headers:'{\n  "Content-Type": "application/json"\n}', body:'', collId: 1 });
  const [envEdit, setEnvEdit] = useState(false);
  const [envText, setEnvText] = useState(JSON.stringify(data.envVars, null, 2));
  const [respTab, setRespTab] = useState('body');

  const persist = (next) => { setData(next); save(next); };

  const allRequests = useMemo(() => {
    return data.collections.flatMap(c => c.requests.map(r => ({ ...r, collName: c.name, collId: c.id })));
  }, [data.collections]);

  const filteredReqs = useMemo(() => {
    if (!search) return allRequests;
    const s = search.toLowerCase();
    return allRequests.filter(r => r.name.toLowerCase().includes(s) || r.url.toLowerCase().includes(s));
  }, [allRequests, search]);

  const interpolate = (str) => {
    let result = str;
    Object.entries(data.envVars).forEach(([k, v]) => {
      result = result.replace(new RegExp(`\\{\\{${k}\\}\\}`, 'g'), v);
    });
    return result;
  };

  const sendRequest = async (req) => {
    setLoading(true);
    setResponse(null);
    const start = Date.now();
    try {
      let headers = {};
      try { headers = JSON.parse(interpolate(req.headers)); } catch {}
      const url = interpolate(req.url);
      const fullUrl = url.startsWith('http') ? url : `${data.envVars.base_url || ''}${url}`;
      const opts = { method: req.method, headers };
      if (['POST','PUT','PATCH'].includes(req.method) && req.body.trim()) {
        opts.body = interpolate(req.body);
      }
      const res = await fetch(fullUrl, opts);
      const duration = Date.now() - start;
      let bodyText = '';
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('json')) {
        const json = await res.json();
        bodyText = JSON.stringify(json, null, 2);
      } else {
        bodyText = await res.text();
      }
      const respHeaders = {};
      res.headers.forEach((v, k) => { respHeaders[k] = v; });
      const result = { status: res.status, statusText: res.statusText, duration, body: bodyText, headers: respHeaders, size: new Blob([bodyText]).size };
      setResponse(result);
      const histItem = { id: Date.now(), name: req.name, method: req.method, url, status: res.status, duration, timestamp: new Date().toISOString() };
      persist({ ...data, history: [histItem, ...data.history].slice(0, 50) });
    } catch (err) {
      const duration = Date.now() - start;
      setResponse({ status: 0, statusText: 'Error', duration, body: err.message, headers: {}, size: 0 });
    }
    setLoading(false);
  };

  const addCollection = () => {
    if (!newCollName.trim()) return;
    persist({ ...data, collections: [...data.collections, { id: Date.now(), name: newCollName.trim(), requests: [] }] });
    setNewCollName(''); setShowAddColl(false);
  };

  const addRequest = () => {
    if (!reqForm.name.trim()) return;
    const req = { id: data.nextId, name: reqForm.name.trim(), method: reqForm.method, url: reqForm.url, headers: reqForm.headers, body: reqForm.body, starred: false };
    persist({ ...data, collections: data.collections.map(c => c.id === reqForm.collId ? { ...c, requests: [...c.requests, req] } : c), nextId: data.nextId + 1 });
    setReqForm({ name:'', method:'GET', url:'', headers:'{\n  "Content-Type": "application/json"\n}', body:'', collId: reqForm.collId });
    setShowAddReq(false);
  };

  const deleteRequest = (collId, reqId) => {
    persist({ ...data, collections: data.collections.map(c => c.id === collId ? { ...c, requests: c.requests.filter(r => r.id !== reqId) } : c) });
  };

  const toggleStar = (collId, reqId) => {
    persist({ ...data, collections: data.collections.map(c => c.id === collId ? { ...c, requests: c.requests.map(r => r.id === reqId ? { ...r, starred: !r.starred } : r) } : c) });
  };

  const saveEnvVars = () => {
    try {
      const vars = JSON.parse(envText);
      persist({ ...data, envVars: vars });
      setEnvEdit(false);
    } catch {}
  };

  const copyText = (text) => { try { navigator.clipboard.writeText(text); } catch {} };

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });
  const inputStyle = { background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', width: '100%' };
  const codeStyle = { background: '#1a1a2e', color: '#22d3ee', borderRadius: 8, padding: '12px 14px', fontSize: 12, fontFamily: 'JetBrains Mono, monospace', whiteSpace: 'pre-wrap', overflowX: 'auto', lineHeight: 1.6, border: '1px solid #2a2a4e' };

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Terminal size={22} style={{ color: '#06b6d4' }} /> API Playground
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {allRequests.length} requests &middot; {data.collections.length} collections &middot; {data.history.length} in history
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 6 }}>
        {[{ key: 'requests', label: 'Requests' }, { key: 'history', label: 'History' }, { key: 'env', label: 'Environment' }].map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            style={{ padding: '6px 14px', borderRadius: 8, border: 'none', background: tab === t.key ? 'var(--brand)' : 'var(--bg2)', color: tab === t.key ? '#fff' : 'var(--text3)', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'requests' && (
        <div style={{ display: 'grid', gridTemplateColumns: '260px 1fr', gap: 12 }}>
          {/* Sidebar */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ position: 'relative' }}>
              <Search size={12} style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)' }} />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search..."
                style={{ ...inputStyle, paddingLeft: 26, fontSize: 11 }} />
            </div>

            {data.collections.map(coll => (
              <div key={coll.id}>
                <div onClick={() => setExpandedColl(expandedColl === coll.id ? null : coll.id)}
                  style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 8px', borderRadius: 6, cursor: 'pointer', background: 'var(--bg2)', fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>
                  {expandedColl === coll.id ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                  <Folder size={12} style={{ color: '#f59e0b' }} /> {coll.name}
                  <span style={{ fontSize: 9, color: 'var(--text3)', marginLeft: 'auto' }}>{coll.requests.length}</span>
                </div>
                {expandedColl === coll.id && (
                  <div style={{ marginLeft: 20, display: 'flex', flexDirection: 'column', gap: 2, marginTop: 2 }}>
                    {(search ? filteredReqs.filter(r => r.collId === coll.id) : coll.requests).map(req => (
                      <div key={req.id}
                        onClick={() => { setActiveReq({ ...req, collId: coll.id }); setResponse(null); }}
                        style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 8px', borderRadius: 4, cursor: 'pointer', background: activeReq?.id === req.id ? 'var(--bg3)' : 'transparent', fontSize: 11, color: 'var(--text2)' }}>
                        <span style={{ fontSize: 8, fontWeight: 800, color: METHOD_COLORS[req.method], fontFamily: 'monospace', minWidth: 30 }}>{req.method}</span>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{req.name}</span>
                      </div>
                    ))}
                    <button onClick={() => { setShowAddReq(true); setReqForm({ ...reqForm, collId: coll.id }); }}
                      style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '3px 8px', border: 'none', background: 'none', color: 'var(--text3)', fontSize: 10, cursor: 'pointer', fontFamily: 'inherit' }}>
                      <Plus size={10} /> New request
                    </button>
                  </div>
                )}
              </div>
            ))}
            <button onClick={() => setShowAddColl(true)}
              style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '6px 8px', borderRadius: 6, border: '1px dashed var(--border)', background: 'none', color: 'var(--text3)', fontSize: 11, cursor: 'pointer', fontFamily: 'inherit' }}>
              <Plus size={12} /> New collection
            </button>
            {showAddColl && (
              <div style={{ display: 'flex', gap: 4 }}>
                <input value={newCollName} onChange={e => setNewCollName(e.target.value)} placeholder="Collection name..."
                  style={{ ...inputStyle, fontSize: 11 }} />
                <button onClick={addCollection} style={{ padding: '4px 10px', borderRadius: 6, border: 'none', background: 'var(--brand)', color: '#fff', fontSize: 10, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>Add</button>
              </div>
            )}
          </div>

          {/* Main Panel */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {showAddReq ? (
              <div style={cardBase}>
                <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>New Request</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <input value={reqForm.name} onChange={e => setReqForm({...reqForm,name:e.target.value})} placeholder="Request name..." style={inputStyle} />
                  <div style={{ display: 'flex', gap: 6 }}>
                    <select value={reqForm.method} onChange={e => setReqForm({...reqForm,method:e.target.value})}
                      style={{ ...inputStyle, width: 100, fontWeight: 700, color: METHOD_COLORS[reqForm.method], fontSize: 12 }}>
                      {METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                    <input value={reqForm.url} onChange={e => setReqForm({...reqForm,url:e.target.value})} placeholder="{{base_url}}/api/..." style={{ ...inputStyle, fontFamily: 'monospace', fontSize: 12 }} />
                  </div>
                  <textarea value={reqForm.headers} onChange={e => setReqForm({...reqForm,headers:e.target.value})} placeholder="Headers (JSON)..." rows={3}
                    style={{ ...inputStyle, fontFamily: 'JetBrains Mono, monospace', fontSize: 11, resize: 'none' }} />
                  <textarea value={reqForm.body} onChange={e => setReqForm({...reqForm,body:e.target.value})} placeholder="Body (JSON)..." rows={3}
                    style={{ ...inputStyle, fontFamily: 'JetBrains Mono, monospace', fontSize: 11, resize: 'none' }} />
                </div>
                <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                  <button onClick={addRequest}
                    style={{ flex: 1, padding: '10px', borderRadius: 10, border: 'none', background: 'var(--brand)', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>Save Request</button>
                  <button onClick={() => setShowAddReq(false)}
                    style={{ padding: '10px 16px', borderRadius: 10, border: 'none', background: 'var(--bg3)', color: 'var(--text3)', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>Cancel</button>
                </div>
              </div>
            ) : activeReq ? (
              <>
                {/* Request builder */}
                <div style={cardBase}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                    <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{activeReq.name}</span>
                    <button onClick={() => toggleStar(activeReq.collId, activeReq.id)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: activeReq.starred ? '#f59e0b' : 'var(--text3)', padding: 0, display: 'flex' }}>
                      {activeReq.starred ? <Star size={12} fill="#f59e0b" /> : <StarOff size={12} />}
                    </button>
                    <button onClick={() => deleteRequest(activeReq.collId, activeReq.id)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex', marginLeft: 'auto' }}
                      onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                      onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                      <Trash2 size={12} />
                    </button>
                  </div>
                  <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
                    <div style={{ padding: '8px 12px', borderRadius: 8, background: `${METHOD_COLORS[activeReq.method]}14`, color: METHOD_COLORS[activeReq.method], fontSize: 12, fontWeight: 800, fontFamily: 'monospace' }}>{activeReq.method}</div>
                    <div style={{ flex: 1, padding: '8px 12px', borderRadius: 8, background: 'var(--bg3)', fontSize: 12, fontFamily: 'JetBrains Mono, monospace', color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {interpolate(activeReq.url)}
                    </div>
                    <button onClick={() => sendRequest(activeReq)} disabled={loading}
                      style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '8px 16px', borderRadius: 8, border: 'none', background: loading ? 'var(--bg3)' : '#10b981', color: loading ? 'var(--text3)' : '#fff', cursor: loading ? 'default' : 'pointer', fontSize: 12, fontWeight: 700, fontFamily: 'inherit' }}>
                      <Play size={12} /> {loading ? 'Sending...' : 'Send'}
                    </button>
                  </div>
                  {activeReq.headers && (
                    <div style={{ marginBottom: 8 }}>
                      <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', marginBottom: 4 }}>Headers</div>
                      <div style={codeStyle}>{activeReq.headers}</div>
                    </div>
                  )}
                  {activeReq.body && (
                    <div>
                      <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', marginBottom: 4 }}>Body</div>
                      <div style={codeStyle}>{activeReq.body}</div>
                    </div>
                  )}
                </div>

                {/* Response */}
                {response && (
                  <div style={cardBase}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                      <span style={{ fontSize: 18, fontWeight: 800, color: STATUS_COLORS[Math.floor(response.status / 100)] || '#6b7280' }}>
                        {response.status || 'ERR'}
                      </span>
                      <span style={{ fontSize: 12, color: 'var(--text3)' }}>{response.statusText}</span>
                      <span style={pillStyle('#8b5cf6')}>{response.duration}ms</span>
                      <span style={pillStyle('#6b7280')}>{(response.size / 1024).toFixed(1)}KB</span>
                      <button onClick={() => copyText(response.body)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex', marginLeft: 'auto' }}>
                        <Copy size={12} />
                      </button>
                    </div>
                    <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
                      {['body','headers'].map(t => (
                        <button key={t} onClick={() => setRespTab(t)}
                          style={{ padding: '4px 10px', borderRadius: 6, border: 'none', background: respTab === t ? 'var(--brand)' : 'var(--bg3)', color: respTab === t ? '#fff' : 'var(--text3)', fontSize: 10, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', textTransform: 'capitalize' }}>
                          {t}
                        </button>
                      ))}
                    </div>
                    <div style={{ ...codeStyle, maxHeight: 400, overflow: 'auto' }}>
                      {respTab === 'body' ? response.body : JSON.stringify(response.headers, null, 2)}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div style={{ ...cardBase, textAlign: 'center', padding: 40 }}>
                <Terminal size={32} style={{ color: 'var(--text3)', margin: '0 auto 10px' }} />
                <p style={{ fontSize: 13, color: 'var(--text3)' }}>Select a request from the sidebar or create a new one.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {data.history.length === 0 && (
            <div style={{ textAlign: 'center', padding: 40, color: 'var(--text3)', fontSize: 13 }}>No request history yet.</div>
          )}
          {data.history.map(h => (
            <div key={h.id} style={{ ...cardBase, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
              <span style={{ fontSize: 9, fontWeight: 800, color: METHOD_COLORS[h.method], fontFamily: 'monospace', minWidth: 36 }}>{h.method}</span>
              <span style={{ color: 'var(--text2)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: 'monospace', fontSize: 11 }}>{h.url}</span>
              <span style={pillStyle(STATUS_COLORS[Math.floor(h.status / 100)] || '#6b7280')}>{h.status}</span>
              <span style={{ fontSize: 10, color: 'var(--text3)' }}>{h.duration}ms</span>
              <span style={{ fontSize: 9, color: 'var(--text3)' }}>{new Date(h.timestamp).toLocaleTimeString()}</span>
            </div>
          ))}
        </div>
      )}

      {tab === 'env' && (
        <div style={cardBase}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: 0 }}>Environment Variables</h3>
            {envEdit ? (
              <div style={{ display: 'flex', gap: 4 }}>
                <button onClick={saveEnvVars} style={{ padding: '4px 12px', borderRadius: 6, border: 'none', background: 'var(--brand)', color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>Save</button>
                <button onClick={() => { setEnvEdit(false); setEnvText(JSON.stringify(data.envVars, null, 2)); }}
                  style={{ padding: '4px 12px', borderRadius: 6, border: 'none', background: 'var(--bg3)', color: 'var(--text3)', fontSize: 11, cursor: 'pointer', fontFamily: 'inherit' }}>Cancel</button>
              </div>
            ) : (
              <button onClick={() => setEnvEdit(true)}
                style={{ padding: '4px 12px', borderRadius: 6, border: 'none', background: 'var(--bg3)', color: 'var(--text3)', fontSize: 11, cursor: 'pointer', fontFamily: 'inherit' }}>Edit</button>
            )}
          </div>
          <p style={{ fontSize: 11, color: 'var(--text3)', margin: '0 0 10px' }}>
            Use <code style={{ background: 'var(--bg3)', padding: '2px 6px', borderRadius: 4, fontSize: 10 }}>{'{{variable_name}}'}</code> in URLs, headers, and bodies to reference these.
          </p>
          {envEdit ? (
            <textarea value={envText} onChange={e => setEnvText(e.target.value)} rows={10}
              style={{ ...inputStyle, fontFamily: 'JetBrains Mono, monospace', fontSize: 12, resize: 'vertical' }} />
          ) : (
            <div style={codeStyle}>{JSON.stringify(data.envVars, null, 2)}</div>
          )}
        </div>
      )}
    </div>
  );
}
