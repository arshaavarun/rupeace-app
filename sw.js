// sw.js - written by google/web_build.py. Network first for the screens, the last good copy when offline.
// Data calls go to script.google.com and are never cached.
const CACHE = 'rupeace-e5204a930a';
const SHELL = ["./", "index.html", "app.css?v=e5204a930a", "core.js?v=e5204a930a", "ptr.js?v=e5204a930a", "cardlooks.js?v=e5204a930a", "charts.js?v=e5204a930a", "datepicker.js?v=e5204a930a", "phone.js?v=e5204a930a", "phone-settings.js?v=e5204a930a", "phone-worth.js?v=e5204a930a", "phone-close.js?v=e5204a930a", "phone-sms.js?v=e5204a930a", "phone-guide.js?v=e5204a930a", "phone-update.js?v=e5204a930a", "restore.js?v=e5204a930a", "engine.js?v=e5204a930a", "drive.js?v=e5204a930a", "bridge.js?v=e5204a930a", "sync-ui.js?v=e5204a930a", "sms-rules.json?v=e5204a930a"];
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
