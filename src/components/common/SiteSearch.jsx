import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Sparkles, ArrowRight, CornerDownLeft } from 'lucide-react';
import { PRODUCT_MEGA, SOLUTIONS_MEGA, ENTERPRISE_MEGA, RESOURCES_MEGA } from '../layout/megaMenuData';
import { matchAnswer } from './AIGuide';

const STATIC_PAGES = [
  { label: 'Pricing', to: '/pricing', desc: 'Plans and pricing for every team size' },
  { label: 'About Us', to: '/about', desc: 'Our story, team, and values' },
  { label: 'Help Center', to: '/help', desc: 'Guides, policies & support' },
  { label: 'Documentation', to: '/docs', desc: 'API & product documentation' },
  { label: 'Changelog', to: '/changelog', desc: 'Latest updates & releases' },
  { label: 'Sign In', to: '/login', desc: 'Access your workspace' },
  { label: 'Get Started', to: '/register', desc: 'Create a free workspace' },
];

function buildIndex() {
  const items = [];
  [PRODUCT_MEGA, SOLUTIONS_MEGA, ENTERPRISE_MEGA, RESOURCES_MEGA].forEach(mega => {
    mega.columns.forEach(col => {
      col.items.forEach(item => items.push({ ...item, group: col.title }));
    });
  });
  STATIC_PAGES.forEach(p => items.push({ ...p, group: 'PAGES' }));
  const seen = new Set();
  return items.filter(it => {
    const key = it.label + it.to;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const INDEX = buildIndex();

export default function SiteSearch({ open, onClose }) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const inputRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelected(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return INDEX.slice(0, 8);
    return INDEX.filter(it =>
      it.label.toLowerCase().includes(q) || (it.desc || '').toLowerCase().includes(q)
    ).slice(0, 8);
  }, [query]);

  const hasAskRow = query.trim().length > 0;
  const total = results.length + (hasAskRow ? 1 : 0);

  const goTo = (to) => { navigate(to); onClose(); };

  const askAI = () => {
    window.dispatchEvent(new CustomEvent('rtm:ask-ai', { detail: { question: query.trim() } }));
    onClose();
  };

  useEffect(() => {
    const handler = (e) => {
      if (!open) return;
      if (e.key === 'Escape') { onClose(); return; }
      if (e.key === 'ArrowDown') { e.preventDefault(); setSelected(s => Math.min(s + 1, total - 1)); }
      if (e.key === 'ArrowUp') { e.preventDefault(); setSelected(s => Math.max(s - 1, 0)); }
      if (e.key === 'Enter') {
        e.preventDefault();
        if (hasAskRow && selected === 0) askAI();
        else {
          const r = results[hasAskRow ? selected - 1 : selected];
          if (r) goTo(r.to);
        }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, results, selected, total, hasAskRow, query]);

  if (!open) return null;

  const aiPreview = hasAskRow ? matchAnswer(query).replace(/\*\*/g, '').replace(/\n/g, ' ').slice(0, 120) : '';

  const grouped = results.reduce((acc, r) => {
    (acc[r.group] = acc[r.group] || []).push(r);
    return acc;
  }, {});

  let rowIndex = hasAskRow ? 1 : 0;

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 10000,
      background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
      paddingTop: '12vh', padding: '12vh 16px 0',
    }} onClick={onClose}>
      <div style={{
        width: '100%', maxWidth: 600, background: 'var(--bg)',
        borderRadius: 16, border: '1px solid var(--border)',
        boxShadow: '0 24px 70px rgba(0,0,0,0.25)', overflow: 'hidden',
      }} onClick={e => e.stopPropagation()}>
        {/* Input */}
        <div style={{ display: 'flex', alignItems: 'center', padding: '14px 18px', borderBottom: '1px solid var(--border)', gap: 12 }}>
          <Search size={18} style={{ color: 'var(--text3)', flexShrink: 0 }} />
          <input
            ref={inputRef}
            value={query}
            onChange={e => { setQuery(e.target.value); setSelected(0); }}
            placeholder="Search pages, features, or ask the AI Guide..."
            style={{ flex: 1, background: 'none', border: 'none', outline: 'none', fontSize: 15, color: 'var(--text)', fontFamily: 'inherit' }}
          />
          <kbd style={{ fontSize: 11, fontFamily: 'monospace', padding: '2px 6px', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 6, color: 'var(--text3)' }}>ESC</kbd>
        </div>

        {/* Results */}
        <div style={{ maxHeight: 420, overflowY: 'auto', padding: 8 }}>
          {hasAskRow && (
            <button
              onClick={askAI}
              onMouseEnter={() => setSelected(0)}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', gap: 12,
                padding: '12px', borderRadius: 10, border: 'none', cursor: 'pointer',
                background: selected === 0 ? 'rgba(25,118,210,0.1)' : 'var(--bg2)',
                textAlign: 'left', marginBottom: 6,
              }}
            >
              <div style={{ width: 32, height: 32, borderRadius: 8, background: '#1565C0', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Sparkles size={16} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text)' }}>Ask AI Guide: "{query.trim()}"</div>
                <div style={{ fontSize: 12, color: 'var(--text3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{aiPreview}…</div>
              </div>
              <CornerDownLeft size={13} style={{ color: 'var(--text3)', flexShrink: 0 }} />
            </button>
          )}

          {results.length === 0 ? (
            <div style={{ padding: '28px 16px', textAlign: 'center', color: 'var(--text3)', fontSize: 13.5 }}>
              No pages found for "{query}" — try asking the AI Guide above.
            </div>
          ) : (
            Object.entries(grouped).map(([group, items]) => (
              <div key={group}>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', padding: '8px 10px 4px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  {group}
                </div>
                {items.map(item => {
                  const i = rowIndex; rowIndex++;
                  return (
                    <button
                      key={item.label + item.to}
                      onClick={() => goTo(item.to)}
                      onMouseEnter={() => setSelected(i)}
                      style={{
                        width: '100%', display: 'flex', alignItems: 'center', gap: 12,
                        padding: '9px 10px', borderRadius: 10, border: 'none', cursor: 'pointer',
                        background: selected === i ? 'var(--bg2)' : 'transparent',
                        textAlign: 'left', transition: 'background 0.1s',
                      }}
                    >
                      <span style={{ color: selected === i ? 'var(--brand, #1565C0)' : 'var(--text3)', flexShrink: 0 }}>{item.icon}</span>
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text)' }}>{item.label}</div>
                        {item.desc && <div style={{ fontSize: 11.5, color: 'var(--text3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.desc}</div>}
                      </span>
                      <ArrowRight size={13} style={{ color: 'var(--text3)', flexShrink: 0, opacity: selected === i ? 1 : 0 }} />
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div style={{ padding: '8px 16px', borderTop: '1px solid var(--border)', display: 'flex', gap: 16, fontSize: 11.5, color: 'var(--text3)' }}>
          <span><kbd style={{ fontFamily: 'monospace', padding: '1px 5px', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 4 }}>↑↓</kbd> navigate</span>
          <span><kbd style={{ fontFamily: 'monospace', padding: '1px 5px', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 4 }}>↵</kbd> select</span>
          <span><kbd style={{ fontFamily: 'monospace', padding: '1px 5px', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 4 }}>Esc</kbd> close</span>
        </div>
      </div>
    </div>
  );
}
