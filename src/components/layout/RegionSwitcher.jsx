import { useState, useEffect } from 'react';
import { Globe, ChevronDown } from 'lucide-react';

const REGIONS = [
  { title: 'AMERICAS', items: [
    { code: 'es', cc: 'MX', name: 'Latinoamérica', sub: 'español' },
    { code: 'pt', cc: 'BR', name: 'Brasil', sub: 'português' },
    { code: 'en', cc: 'US', name: 'United States', sub: 'English' },
  ]},
  { title: 'EUROPE', items: [
    { code: 'de', cc: 'DE', name: 'Deutschland', sub: 'Deutsch' },
    { code: 'es', cc: 'ES', name: 'España', sub: 'español' },
    { code: 'fr', cc: 'FR', name: 'France', sub: 'français' },
    { code: 'it', cc: 'IT', name: 'Italia', sub: 'italiano' },
    { code: 'en', cc: 'GB', name: 'United Kingdom', sub: 'English' },
    { code: 'nl', cc: 'NL', name: 'Nederland', sub: 'Nederlands' },
    { code: 'pl', cc: 'PL', name: 'Polska', sub: 'Polski' },
    { code: 'ru', cc: 'RU', name: 'Россия', sub: 'Русский' },
    { code: 'tr', cc: 'TR', name: 'Türkiye', sub: 'Türkçe' },
  ]},
  { title: 'AFRICA', items: [
    { code: 'rw', cc: 'RW', name: 'Rwanda', sub: 'Kinyarwanda' },
    { code: 'sw', cc: 'KE', name: 'Kenya', sub: 'Kiswahili' },
    { code: 'fr', cc: 'CD', name: 'Congo (RDC)', sub: 'français' },
    { code: 'en', cc: 'NG', name: 'Nigeria', sub: 'English' },
    { code: 'en', cc: 'ZA', name: 'South Africa', sub: 'English' },
    { code: 'ar', cc: 'EG', name: 'مصر', sub: 'العربية' },
  ]},
  { title: 'ASIA PACIFIC', items: [
    { code: 'zh-CN', cc: 'CN', name: '简体中文', sub: '' },
    { code: 'zh-TW', cc: 'TW', name: '繁體中文', sub: '' },
    { code: 'hi', cc: 'IN', name: 'India', sub: 'English' },
    { code: 'ja', cc: 'JP', name: '日本', sub: '日本語' },
    { code: 'ko', cc: 'KR', name: '대한민국', sub: '한국어' },
    { code: 'vi', cc: 'VN', name: 'Việt Nam', sub: 'Tiếng Việt' },
    { code: 'th', cc: 'TH', name: 'ไทย', sub: '' },
    { code: 'id', cc: 'ID', name: 'Indonesia', sub: 'Bahasa' },
  ]},
];

function triggerGoogleTranslate(langCode) {
  const el = document.querySelector('#google_translate_element select');
  if (el) {
    el.value = langCode;
    el.dispatchEvent(new Event('change'));
  }
}

function getSelectedCC() {
  try { return localStorage.getItem('rtm-region') || 'US'; } catch { return 'US'; }
}

export { REGIONS };

export default function RegionSwitcher() {
  const [open, setOpen] = useState(false);
  const [currentCC, setCurrentCC] = useState(getSelectedCC);

  useEffect(() => {
    if (!open) return;
    const h = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [open]);

  const select = (item) => {
    try { localStorage.setItem('rtm-region', item.cc); } catch {}
    setCurrentCC(item.cc);
    if (item.code === 'en') {
      document.cookie = 'googtrans=; path=/; expires=Thu, 01 Jan 1970 00:00:00 UTC';
      document.cookie = 'googtrans=; path=/; domain=.' + window.location.hostname + '; expires=Thu, 01 Jan 1970 00:00:00 UTC';
      window.location.reload();
    } else {
      triggerGoogleTranslate(item.code);
    }
    setOpen(false);
  };

  return (
    <div className="notranslate">
      <button className="gt-trigger" onClick={() => setOpen(v => !v)}>
        <Globe size={15} />
        <span>Select Region</span>
        <ChevronDown size={11} style={{ opacity: 0.6, transform: open ? 'rotate(180deg)' : 'none', transition: '0.2s' }} />
      </button>
      {open && (
        <>
          <div className="gt-region-backdrop" onClick={() => setOpen(false)} />
          <div className="gt-region-panel">
            <button className="gt-region-close" onClick={() => setOpen(false)}>&times;</button>
            <div className="gt-region-header">
              <h3>Change Region</h3>
              <p>Selecting a different region will change the language and content of remoteam.app.</p>
            </div>
            <div className="gt-region-grid">
              {REGIONS.map(region => (
                <div key={region.title} className="gt-region-col">
                  <div className="gt-region-title">{region.title}</div>
                  {region.items.map((item, idx) => (
                    <button key={item.name + idx}
                      className={`gt-region-item${currentCC === item.cc ? ' gt-region-active' : ''}`}
                      onClick={() => select(item)}>
                      <span className="gt-cc">{item.cc}</span>
                      <span>{item.name}{item.sub ? ` (${item.sub})` : ''}</span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
