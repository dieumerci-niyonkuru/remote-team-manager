// RemoTeam service worker.
//
// It caches nothing. Pages, scripts and files always come from the network, so a
// new release reaches everyone straight away. Its one job is to show a friendly
// page when someone opens RemoTeam with no connection.
//
// An older version served everything from a cache first, which kept people on
// stale releases. Activating this one deletes those caches.

const OFFLINE_PAGE = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>RemoTeam | Offline</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:'Segoe UI',system-ui,-apple-system,sans-serif;background:#f8fafc;color:#0f172a}
.offline-card{text-align:center;padding:48px 40px;max-width:440px;width:100%}
.offline-icon{width:80px;height:80px;margin:0 auto 28px;border-radius:50%;background:linear-gradient(135deg,rgba(25,118,210,0.1),rgba(33,150,243,0.06));display:flex;align-items:center;justify-content:center}
.offline-icon svg{color:#1976D2}
.offline-card h1{font-size:24px;font-weight:800;color:#0f172a;margin-bottom:12px;letter-spacing:-0.02em}
.offline-card p{font-size:15px;color:#64748b;line-height:1.6;margin-bottom:28px}
.offline-btn{display:inline-flex;align-items:center;gap:8px;padding:12px 28px;border-radius:12px;background:linear-gradient(135deg,#1976D2,#2196F3);color:#fff;font-size:14px;font-weight:700;border:none;cursor:pointer;font-family:inherit;box-shadow:0 4px 14px rgba(25,118,210,0.3);transition:all 0.2s}
.offline-btn:hover{transform:translateY(-1px);box-shadow:0 8px 20px rgba(25,118,210,0.4)}
.offline-hint{margin-top:20px;font-size:12px;color:#94a3b8}
</style>
</head>
<body>
<div class="offline-card">
<div class="offline-icon">
<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
<line x1="1" y1="1" x2="23" y2="23"/>
<path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55"/>
<path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39"/>
<path d="M10.71 5.05A16 16 0 0 1 22.56 9"/>
<path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88"/>
<path d="M8.53 16.11a6 6 0 0 1 6.95 0"/>
<line x1="12" y1="20" x2="12.01" y2="20"/>
</svg>
</div>
<h1>You're Offline</h1>
<p>It looks like you've lost your internet connection. Please check your network and try again.</p>
<button class="offline-btn" onclick="window.location.reload()">
<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 2v6h-6"/><path d="M3 12a9 9 0 0 1 15-6.7L21 8M3 22v-6h6"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/></svg>
Try Again
</button>
<div class="offline-hint">RemoTeam</div>
</div>
</body>
</html>`;

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.mode !== 'navigate') return;
  const path = new URL(request.url).pathname;
  // Downloads and API pages go straight to the server, untouched.
  if (path.startsWith('/api/') || path.startsWith('/media/')) return;
  event.respondWith(
    fetch(request).catch(() => new Response(OFFLINE_PAGE, {
      status: 503,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
    }))
  );
});
