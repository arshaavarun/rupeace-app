// sw.js - written by google/web_build.py. Network first for the screens, the last good copy when offline.
// Data calls go to script.google.com and are never cached.
const CACHE = 'rupeace-9ad9ea0eb8';
const SHELL = ["./", "index.html", "app.css?v=9ad9ea0eb8", "core.js?v=9ad9ea0eb8", "ptr.js?v=9ad9ea0eb8", "qr.js?v=9ad9ea0eb8", "share.js?v=9ad9ea0eb8", "cardlooks.js?v=9ad9ea0eb8", "charts.js?v=9ad9ea0eb8", "datepicker.js?v=9ad9ea0eb8", "phone.js?v=9ad9ea0eb8", "phone-settings.js?v=9ad9ea0eb8", "phone-worth.js?v=9ad9ea0eb8", "phone-close.js?v=9ad9ea0eb8", "phone-sms.js?v=9ad9ea0eb8", "phone-guide.js?v=9ad9ea0eb8", "phone-update.js?v=9ad9ea0eb8", "restore.js?v=9ad9ea0eb8", "engine.js?v=9ad9ea0eb8", "drive.js?v=9ad9ea0eb8", "bridge.js?v=9ad9ea0eb8", "sync-ui.js?v=9ad9ea0eb8", "sms-rules.json?v=9ad9ea0eb8"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// The page and anything without a ?v= stamp: always asked fresh from the server (never the browser's 10-minute
// copy), so a new version reaches the phone the next time the app opens. Stamped files never change.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const fresh = e.request.mode === 'navigate' || !u.searchParams.has('v');
  const get = fresh ? fetch(u.href, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(e.request);
  e.respondWith(get.then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request).then(m => m || caches.match('index.html'))));
});
