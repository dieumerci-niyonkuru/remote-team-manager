// "Set a status": a few words and an icon that show next to your name (In a
// meeting, On holiday), and when they clear themselves. Saved on the server,
// so everyone in your workspaces sees it.
import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { X } from 'lucide-react';
import { Modal } from '../common/Modal';
import { presence as presenceApi } from '../../services/api';
import { CLEAR_AFTER, STATUS_ICONS, STATUS_PRESETS, statusIcon, untilFor, whenText } from '../../utils/status';

const BLUE = '#1976D2';
const DARK = '#0D47A1';
const SOFT = 'rgba(25,118,210,0.10)';
const MAX = 100;

const btn = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, height: 38, padding: '0 16px',
  borderRadius: 10, border: 'none', fontSize: 13.5, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer',
};

export default function StatusDialog({ open, onClose, me, onSaved }) {
  const [text, setText] = useState('');
  const [icon, setIcon] = useState('');
  const [clear, setClear] = useState('today');
  const [saving, setSaving] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setText(me?.status_text || '');
    setIcon(me?.status_icon || '');
    setClear(me?.status_text ? (me?.status_expires_at ? 'keep' : 'never') : 'today');
    setTimeout(() => inputRef.current?.focus(), 50);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (body, message) => {
    setSaving(true);
    try {
      const res = await presenceApi.updateMe(body);
      onSaved?.(res.data);
      toast.success(message);
      onClose();
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Couldn’t save your status. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const submit = (e) => {
    e?.preventDefault();
    const words = text.trim().replace(/\s+/g, ' ');
    if (!words) { save({ status_text: '', status_icon: '', status_expires_at: null }, 'Status cleared.'); return; }
    const expires = clear === 'keep' ? me?.status_expires_at : untilFor(clear)?.toISOString() || null;
    save({ status_text: words, status_icon: icon, status_expires_at: expires }, 'Status saved.');
  };

  const pick = (preset) => {
    setText(preset.text);
    setIcon(preset.icon);
    setClear(preset.clear);
    inputRef.current?.focus();
  };

  const Current = statusIcon(icon);
  const clearLabel = key => CLEAR_AFTER.find(c => c.key === key)?.label || '';

  return (
    <Modal isOpen={open} onClose={() => !saving && onClose()} title="Set a status" size="sm"
      footer={(
        <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between', flexWrap: 'wrap', width: '100%' }}>
          <div>
            {me?.status_text && (
              <button type="button" style={{ ...btn, background: 'transparent', color: 'var(--text2)', border: '1px solid var(--border)' }}
                onClick={() => save({ status_text: '', status_icon: '', status_expires_at: null }, 'Status cleared.')} disabled={saving} data-status-clear>
                Clear status
              </button>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" style={{ ...btn, background: 'var(--bg2)', color: 'var(--text)', border: '1px solid var(--border)' }} onClick={onClose} disabled={saving}>Cancel</button>
            <button type="button" style={{ ...btn, background: BLUE, color: '#fff' }} onClick={submit} disabled={saving} data-status-save>{saving ? 'Saving…' : 'Save'}</button>
          </div>
        </div>
      )}>
      <form onSubmit={submit} data-status-dialog>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, border: `1.5px solid ${BLUE}`, borderRadius: 10, padding: '0 8px 0 10px', height: 44, background: 'var(--bg)' }}>
          <Current size={18} style={{ color: DARK, flexShrink: 0 }} aria-hidden="true" />
          <input ref={inputRef} value={text} maxLength={MAX} onChange={e => setText(e.target.value)} placeholder="What’s your status?"
            aria-label="Your status" data-status-text
            style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', color: 'var(--text)', fontSize: 14.5, fontFamily: 'inherit' }} />
          {text && (
            <button type="button" onClick={() => { setText(''); setIcon(''); inputRef.current?.focus(); }} aria-label="Clear the text"
              style={{ border: 'none', background: 'none', color: 'var(--text3)', cursor: 'pointer', display: 'flex', padding: 4 }}>
              <X size={15} />
            </button>
          )}
        </div>

        <div role="group" aria-label="Icon" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
          {Object.entries(STATUS_ICONS).map(([key, { Icon, label }]) => (
            <button key={key} type="button" onClick={() => setIcon(icon === key ? '' : key)} aria-pressed={icon === key} title={label} aria-label={label}
              style={{ width: 36, height: 36, borderRadius: 9, border: `1px solid ${icon === key ? BLUE : 'var(--border)'}`, background: icon === key ? SOFT : 'var(--bg2)', color: icon === key ? DARK : 'var(--text2)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
              <Icon size={16} />
            </button>
          ))}
        </div>

        {!text.trim() && (
          <div style={{ marginTop: 16 }}>
            <div style={{ fontSize: 11.5, fontWeight: 800, letterSpacing: 0.4, textTransform: 'uppercase', color: 'var(--text3)', marginBottom: 6 }}>For example</div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {STATUS_PRESETS.map(p => {
                const Icon = STATUS_ICONS[p.icon].Icon;
                return (
                  <button key={p.text} type="button" onClick={() => pick(p)} data-status-preset={p.text}
                    style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 10px', borderRadius: 9, border: 'none', background: 'transparent', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left', color: 'var(--text)' }}
                    onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg3)'; }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}>
                    <Icon size={16} style={{ color: DARK, flexShrink: 0 }} />
                    <span style={{ fontSize: 13.5, fontWeight: 600 }}>{p.text}</span>
                    <span style={{ fontSize: 12.5, color: 'var(--text3)' }}>· {clearLabel(p.clear)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <label style={{ display: 'block', marginTop: 16, fontSize: 12.5, fontWeight: 700, color: 'var(--text2)' }}>
          Clear after
          <select value={clear} onChange={e => setClear(e.target.value)} data-status-clear-after
            style={{ display: 'block', width: '100%', marginTop: 6, height: 40, borderRadius: 9, border: '1.5px solid var(--border)', background: 'var(--bg)', color: 'var(--text)', padding: '0 10px', fontSize: 13.5, fontFamily: 'inherit' }}>
            {clear === 'keep' && <option value="keep">{`Keep: clears ${whenText(me?.status_expires_at)}`}</option>}
            {CLEAR_AFTER.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
          </select>
        </label>
        <p style={{ margin: '10px 0 0', fontSize: 12.5, color: 'var(--text3)', lineHeight: 1.45 }}>
          People in your workspaces see it next to your name, in chat and on Team Members.
        </p>
      </form>
    </Modal>
  );
}
