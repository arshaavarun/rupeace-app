// sw.js - written by google/web_build.py. Network first for the screens, the last good copy when offline.
// Data calls go to script.google.com and are never cached.
const CACHE = 'rupeace-bd9f1799c2';
const SHELL = ["./", "index.html", "app.css?v=bd9f1799c2", "core.js?v=bd9f1799c2", "ptr.js?v=bd9f1799c2", "qr.js?v=bd9f1799c2", "share.js?v=bd9f1799c2", "cardlooks.js?v=bd9f1799c2", "charts.js?v=bd9f1799c2", "datepicker.js?v=bd9f1799c2", "phone.js?v=bd9f1799c2", "phone-settings.js?v=bd9f1799c2", "phone-worth.js?v=bd9f1799c2", "phone-close.js?v=bd9f1799c2", "phone-sms.js?v=bd9f1799c2", "phone-guide.js?v=bd9f1799c2", "phone-update.js?v=bd9f1799c2", "restore.js?v=bd9f1799c2", "engine.js?v=bd9f1799c2", "drive.js?v=bd9f1799c2", "bridge.js?v=bd9f1799c2", "sync-ui.js?v=bd9f1799c2", "sms-rules.json?v=bd9f1799c2"];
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
