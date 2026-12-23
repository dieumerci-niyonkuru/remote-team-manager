import { useState, useMemo } from 'react';
import {
  Download, FileJson, FileSpreadsheet, FileText, Clock,
  CheckCircle, AlertTriangle, Trash2, Play, Archive, Filter,
  Timer, Folder, CheckSquare, Users, Wallet, Receipt, FileSignature, Palmtree, Scale,
  Package, Banknote, Siren, MessageSquare, Target, BarChart3,
} from 'lucide-react';

const LS_KEY = 'rtm-dataexport';
const MODULES = [
  { key: 'projects', label: 'Projects', icon: Folder, lsKey: null },
  { key: 'tasks', label: 'Tasks', icon: CheckSquare, lsKey: null },
  { key: 'team', label: 'Team Members', icon: Users, lsKey: 'rtm-directory' },
  { key: 'invoices', label: 'Invoices', icon: Wallet, lsKey: 'rtm-invoices' },
  { key: 'expenses', label: 'Expenses', icon: Receipt, lsKey: 'rtm-expenses' },
  { key: 'contracts', label: 'Contracts', icon: FileSignature, lsKey: 'rtm-contracts' },
  { key: 'leaves', label: 'Leave Requests', icon: Palmtree, lsKey: 'rtm-leaves' },
  { key: 'risks', label: 'Risk Register', icon: AlertTriangle, lsKey: 'rtm-risks' },
  { key: 'decisions', label: 'Decision Log', icon: Scale, lsKey: 'rtm-decisions' },
  { key: 'assets', label: 'Asset Inventory', icon: Package, lsKey: 'rtm-assets' },
  { key: 'payroll', label: 'Payroll', icon: Banknote, lsKey: 'rtm-payroll' },
  { key: 'timetracker', label: 'Time Entries', icon: Timer, lsKey: 'rtm-timetracker' },
  { key: 'incidents', label: 'Incidents', icon: Siren, lsKey: 'rtm-incidents' },
  { key: 'feedback', label: '360° Feedback', icon: MessageSquare, lsKey: 'rtm-feedback360' },
  { key: 'goals', label: 'Goals & Habits', icon: Target, lsKey: 'rtm-goals-habits' },
  { key: 'surveys', label: 'Surveys', icon: BarChart3, lsKey: 'rtm-surveys' },
];

const FORMATS = [
  { key: 'json', label: 'JSON', icon: <FileJson size={14} />, color: '#1976D2', desc: 'Structured data, ideal for APIs and imports' },
  { key: 'csv', label: 'CSV', icon: <FileSpreadsheet size={14} />, color: '#1565C0', desc: 'Spreadsheet compatible, opens in Excel/Sheets' },
  { key: 'txt', label: 'Plain Text', icon: <FileText size={14} />, color: '#2196F3', desc: 'Human readable, simple backup' },
];

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || 'null') || { history: [] };
  } catch { return { history: [] }; }
};
const save = (d) => { try { localStorage.setItem(LS_KEY, JSON.stringify(d)); } catch {} };

function flattenForCSV(data) {
  if (Array.isArray(data)) return data;
  if (typeof data === 'object' && data !== null) {
    const values = Object.values(data);
    for (const v of values) {
      if (Array.isArray(v)) return v;
    }
    return [data];
  }
  return [{ value: data }];
}

function toCSV(items) {
  if (!items.length) return '';
  const flat = items.map(item => {
    const row = {};
    Object.entries(item).forEach(([k, v]) => {
      row[k] = Array.isArray(v) ? v.map(x => typeof x === 'object' ? JSON.stringify(x) : x).join('; ') : typeof v === 'object' && v !== null ? JSON.stringify(v) : v;
    });
    return row;
  });
  const headers = [...new Set(flat.flatMap(r => Object.keys(r)))];
  const rows = [headers.join(',')];
  flat.forEach(row => {
    rows.push(headers.map(h => {
      const val = row[h] ?? '';
      const str = String(val);
      return str.includes(',') || str.includes('"') || str.includes('\n') ? `"${str.replace(/"/g, '""')}"` : str;
    }).join(','));
  });
  return rows.join('\n');
}

function toPlainText(data, label) {
  const lines = [`=== ${label} Export ===`, `Date: ${new Date().toISOString()}`, ''];
  const items = flattenForCSV(data);
  items.forEach((item, i) => {
    lines.push(`--- Item ${i + 1} ---`);
    Object.entries(item).forEach(([k, v]) => {
      const val = Array.isArray(v) ? v.map(x => typeof x === 'object' ? JSON.stringify(x) : x).join(', ') : typeof v === 'object' && v !== null ? JSON.stringify(v) : v;
      lines.push(`  ${k}: ${val}`);
    });
    lines.push('');
  });
  return lines.join('\n');
}

export default function DataExport() {
  const [data, setData] = useState(load);
  const [selectedModules, setSelectedModules] = useState([]);
  const [format, setFormat] = useState('json');
  const [exporting, setExporting] = useState(false);

  const persist = (next) => { setData(next); save(next); };

  const toggleModule = (key) => {
    setSelectedModules(prev => prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]);
  };

  const selectAll = () => {
    setSelectedModules(selectedModules.length === MODULES.length ? [] : MODULES.map(m => m.key));
  };

  const getModuleData = (mod) => {
    if (mod.lsKey) {
      try { return JSON.parse(localStorage.getItem(mod.lsKey) || 'null') || []; } catch { return []; }
    }
    return { note: `${mod.label} data would come from the API in production.` };
  };

  const runExport = () => {
    if (!selectedModules.length) return;
    setExporting(true);

    const exportData = {};
    selectedModules.forEach(key => {
      const mod = MODULES.find(m => m.key === key);
      if (mod) exportData[key] = getModuleData(mod);
    });

    let content, filename, mimeType;
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

    if (format === 'json') {
      content = JSON.stringify(exportData, null, 2);
      filename = `rtm-export-${timestamp}.json`;
      mimeType = 'application/json';
    } else if (format === 'csv') {
      const sections = [];
      Object.entries(exportData).forEach(([key, val]) => {
        const items = flattenForCSV(val);
        if (items.length) {
          sections.push(`# ${key}`);
          sections.push(toCSV(items));
          sections.push('');
        }
      });
      content = sections.join('\n');
      filename = `rtm-export-${timestamp}.csv`;
      mimeType = 'text/csv';
    } else {
      const sections = [];
      Object.entries(exportData).forEach(([key, val]) => {
        const mod = MODULES.find(m => m.key === key);
        sections.push(toPlainText(val, mod?.label || key));
      });
      content = sections.join('\n\n');
      filename = `rtm-export-${timestamp}.txt`;
      mimeType = 'text/plain';
    }

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);

    const histEntry = { id: Date.now(), modules: [...selectedModules], format, filename, timestamp: new Date().toISOString(), size: new Blob([content]).size };
    persist({ ...data, history: [histEntry, ...data.history].slice(0, 30) });
    setExporting(false);
  };

  const deleteHistory = (id) => persist({ ...data, history: data.history.filter(h => h.id !== id) });

  const cardBase = { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 'clamp(16px,2vw,20px)' };
  const pillStyle = (c) => ({ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: `${c}14`, color: c });

  return (
    <div className="p-4 md:p-6 space-y-5" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Archive size={22} style={{ color: '#2196F3' }} /> Data Export Center
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text3)', margin: '4px 0 0' }}>
            {MODULES.length} modules available &middot; {data.history.length} past exports
          </p>
        </div>
        <button onClick={runExport} disabled={!selectedModules.length || exporting}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 10, border: 'none', background: selectedModules.length ? '#1565C0' : 'var(--bg3)', color: selectedModules.length ? '#fff' : 'var(--text3)', cursor: selectedModules.length ? 'pointer' : 'default', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
          <Download size={14} /> {exporting ? 'Exporting...' : `Export ${selectedModules.length} Module${selectedModules.length !== 1 ? 's' : ''}`}
        </button>
      </div>

      {/* Format Selection */}
      <div style={cardBase}>
        <h3 style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', margin: '0 0 10px' }}>Export Format</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
          {FORMATS.map(f => (
            <div key={f.key} onClick={() => setFormat(f.key)}
              style={{ padding: '12px 14px', borderRadius: 10, border: `2px solid ${format === f.key ? f.color : 'var(--border)'}`, background: format === f.key ? `${f.color}08` : 'var(--bg3)', cursor: 'pointer', transition: 'all 0.15s' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                <span style={{ color: f.color }}>{f.icon}</span>
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{f.label}</span>
              </div>
              <p style={{ fontSize: 10, color: 'var(--text3)', margin: 0 }}>{f.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Module Selection */}
      <div style={cardBase}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <h3 style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', margin: 0 }}>Select Data Modules</h3>
          <button onClick={selectAll}
            style={{ padding: '4px 12px', borderRadius: 6, border: 'none', background: 'var(--bg3)', color: 'var(--text3)', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
            {selectedModules.length === MODULES.length ? 'Deselect All' : 'Select All'}
          </button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 6 }}>
          {MODULES.map(mod => {
            const isSelected = selectedModules.includes(mod.key);
            return (
              <div key={mod.key} onClick={() => toggleModule(mod.key)}
                style={{ padding: '10px 12px', borderRadius: 8, border: `2px solid ${isSelected ? 'var(--brand)' : 'var(--border)'}`, background: isSelected ? 'var(--brand-light, rgba(25,118,210,0.08))' : 'var(--bg3)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, transition: 'all 0.15s' }}>
                <div style={{ width: 18, height: 18, borderRadius: 4, border: `2px solid ${isSelected ? 'var(--brand)' : 'var(--border)'}`, background: isSelected ? 'var(--brand)' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  {isSelected && <CheckCircle size={12} style={{ color: '#fff' }} />}
                </div>
                <mod.icon size={15} aria-hidden="true" style={{ color: '#1565C0', flexShrink: 0 }} />
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>{mod.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Export History */}
      <div style={cardBase}>
        <h3 style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', margin: '0 0 10px' }}>Export History</h3>
        {data.history.length === 0 ? (
          <p style={{ fontSize: 12, color: 'var(--text3)', textAlign: 'center', padding: 20 }}>No exports yet. Select modules and export your data.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {data.history.map(h => {
              const fmt = FORMATS.find(f => f.key === h.format);
              return (
                <div key={h.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', background: 'var(--bg3)', borderRadius: 8, fontSize: 12 }}>
                  <span style={{ color: fmt?.color || 'var(--text3)' }}>{fmt?.icon || <FileText size={14} />}</span>
                  <span style={{ fontWeight: 600, color: 'var(--text)', flex: '0 0 auto' }}>{h.filename}</span>
                  <div style={{ display: 'flex', gap: 3, flex: 1, flexWrap: 'wrap' }}>
                    {h.modules.slice(0, 4).map(m => <span key={m} style={pillStyle('#6b7280')}>{m}</span>)}
                    {h.modules.length > 4 && <span style={pillStyle('#6b7280')}>+{h.modules.length - 4}</span>}
                  </div>
                  <span style={{ fontSize: 10, color: 'var(--text3)', flexShrink: 0 }}>{(h.size / 1024).toFixed(1)}KB</span>
                  <span style={{ fontSize: 10, color: 'var(--text3)', flexShrink: 0 }}>{new Date(h.timestamp).toLocaleDateString()}</span>
                  <button onClick={() => deleteHistory(h.id)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', padding: 0, display: 'flex', flexShrink: 0 }}
                    onMouseEnter={e => e.currentTarget.style.color = '#C62828'}
                    onMouseLeave={e => e.currentTarget.style.color = 'var(--text3)'}>
                    <Trash2 size={12} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
