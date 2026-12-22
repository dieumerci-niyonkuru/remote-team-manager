// The card under a message for a link it shares: the site, the page's title
// and description, and its picture. The server reads the page (safely) and
// keeps the result, so each link is fetched once for everyone.
import { useEffect, useState } from 'react';
import { chat } from '../../services/api';
import { BLUE, DARK, SOFT_2, linksIn, siteOf } from './chatUtils';

const MAX_CARDS = 2;
const cache = new Map(); // url -> Promise<preview|null>

function load(messageId, url) {
  if (!cache.has(url)) {
    cache.set(url, chat.preview(messageId, url)
      .then(res => res?.data || null)
      .catch(() => { setTimeout(() => cache.delete(url), 60000); return null; }));
  }
  return cache.get(url);
}

// Links inside code don't get cards; neither do links to this app.
export function previewLinks(text) {
  const plain = (text || '').replace(/```[\s\S]*?```/g, ' ').replace(/`[^`\n]*`/g, ' ');
  return linksIn(plain)
    .map(l => l.url)
    .filter(u => { try { return new URL(u).origin !== window.location.origin; } catch { return false; } })
    .slice(0, MAX_CARDS);
}

function Card({ messageId, url }) {
  const [data, setData] = useState(null);
  const [imgOk, setImgOk] = useState(true);

  useEffect(() => {
    let live = true;
    load(messageId, url).then(d => { if (live) setData(d); });
    return () => { live = false; };
  }, [messageId, url]);

  if (!data) return null;
  const site = data.site_name || siteOf(url);
  return (
    <div data-link-preview={url}
      style={{ display: 'flex', gap: 12, marginTop: 6, maxWidth: 560, padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border)', borderLeft: `3px solid ${BLUE}`, background: 'var(--bg2)' }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text3)', fontWeight: 700, marginBottom: 3 }}>
          <span aria-hidden="true" style={{ width: 16, height: 16, borderRadius: 4, background: SOFT_2, color: DARK, fontSize: 10, fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>{site.charAt(0).toUpperCase()}</span>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{site}</span>
        </div>
        {data.title && (
          <a href={url} target="_blank" rel="noopener noreferrer" data-link-title
            style={{ fontSize: 14, fontWeight: 800, color: BLUE, textDecoration: 'none', lineHeight: 1.35, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
            {data.title}
          </a>
        )}
        {data.description && (
          <div style={{ fontSize: 13, color: 'var(--text2)', lineHeight: 1.45, marginTop: 3, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical' }}>{data.description}</div>
        )}
      </div>
      {data.image && imgOk && (
        <a href={url} target="_blank" rel="noopener noreferrer" tabIndex={-1} aria-hidden="true" style={{ flexShrink: 0 }}>
          <img src={data.image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setImgOk(false)}
            style={{ width: 92, height: 92, objectFit: 'cover', borderRadius: 8, display: 'block', background: 'var(--bg3)' }} />
        </a>
      )}
    </div>
  );
}

export default function LinkPreviews({ messageId, text }) {
  const urls = previewLinks(text);
  if (!messageId || !urls.length) return null;
  return urls.map(u => <Card key={u} messageId={messageId} url={u} />);
}
