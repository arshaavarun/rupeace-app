const CACHE = 'rupeace-a02e98f9d1';
const SHELL = ["./", "index.html", "app.css?v=76a4495719", "core.js?v=14e0a6e043", "core-icons.js?v=b2b1a3f6cf", "core-motion.js?v=6e5680fa33", "core-away.js?v=83967f9184", "features.js?v=21f6080ff4", "applog.js?v=70bbfa90be", "ptr.js?v=e1821906cf", "qr.js?v=340b1acc88", "share.js?v=bab5dd95d1", "cardlooks.js?v=ae164d750a", "charts.js?v=edd88867d9", "datepicker.js?v=f87e90ee56", "phone.js?v=c077573837", "phone-cattop.js?v=1f63c309fe", "phone-tags.js?v=268a8ba9b9", "phone-ahead.js?v=deaa0f5c22", "phone-home.js?v=42d98faabe", "phone-activity.js?v=723a75985d", "phone-trips.js?v=e576c000f5", "phone-add.js?v=dcecca3aab", "phone-settings.js?v=d741b776d0", "phone-budgets.js?v=846bf3ea99", "phone-split.js?v=c4bb9349ae", "phone-family.js?v=6b19a9205f", "phone-ahead-setup.js?v=f4da3af9aa", "phone-backup.js?v=3747cbc114", "phone-setup.js?v=58754dfe23", "phone-worth.js?v=b8f84e4266", "phone-close.js?v=e6c5f6edf8", "phone-events.js?v=fd822e7581", "phone-sms.js?v=ef88fd05a7", "phone-sms-wallets.js?v=9c1baec103", "phone-sms-queue.js?v=1360574c98", "phone-sms-review.js?v=38857b8d1a", "phone-sms-home.js?v=517d2634b7", "phone-guide.js?v=a080fbe39d", "phone-news.js?v=e1b657f9b6", "phone-update.js?v=048297b050", "restore.js?v=d169c9f3b1", "engine.js?v=103901c2e0", "drive-lock.js?v=baed5dcda7", "drive.js?v=1915789ac9", "bridge.js?v=a7931893bc", "bridge-copy.js?v=6f630449f2", "bridge-pin.js?v=f30225fa3a", "bridge-hero.js?v=63265d9a41", "bridge-lock.js?v=51b8b8913c", "bridge-family.js?v=2da0bfa412", "bridge-datalock.js?v=c07a238fcd", "bridge-signin.js?v=224b93abc9", "bridge-store.js?v=9b500c0c59", "sync-ui.js?v=244b460d93", "sms-rules.json?v=f8d3eef12d"];
// sw.js - written by google/web_build.py. Stamped files from this phone's copy; the page fresh, or the copy after 2 s.
// Data calls go to script.google.com and are never cached.
// a new version: files whose stamp did not change are copied from the old copy, only the changed ones are downloaded
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(a =>
  (a.indexOf('?v=') > 0 ? caches.match(a) : Promise.resolve(null)).then(m => (m ? c.put(a, m) : c.add(a))))))
  .then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => { const mine = ks.filter(k => k.indexOf('rupeace-') === 0 && k !== CACHE);
  const keep = new Set([CACHE, mine[mine.length - 1]]); return Promise.all(ks.filter(k => !keep.has(k)).map(k => caches.delete(k))); })
  .then(() => self.clients.claim())); });
const keepCopy = (req, r) => { if (r && r.ok) { const c = r.clone(); caches.open(CACHE).then(k => k.put(req, c)); } return r; };
const copyOf = req => caches.match(req).then(m => m || (req.mode === 'navigate' ? caches.match('./').then(x => x || caches.match('index.html')) : null));
self.addEventListener('fetch', e => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== location.origin) return;
  if (req.mode !== 'navigate' && u.searchParams.has('v')) {           // stamped: never changes
    e.respondWith(caches.match(req).then(m => m || fetch(req).then(r => keepCopy(req, r))));
    return;
  }
  const net = fetch(u.href, { cache: 'no-cache', credentials: 'same-origin' }).then(r => keepCopy(req, r));
  e.waitUntil(net.catch(() => null));                                // a late fresh copy is still kept for next time
  e.respondWith(new Promise(done => {
    let over = false;
    const finish = r => { if (!over && r) { over = true; done(r); } };
    const useCopy = () => copyOf(req).then(m => { if (m) finish(m); });
    const timer = setTimeout(useCopy, 2000);
    net.then(r => { clearTimeout(timer); if (r.ok || over) return finish(r); return copyOf(req).then(m => finish(m || r)); })
      .catch(() => { clearTimeout(timer); copyOf(req).then(m => finish(m || Response.error())); });
  }));
});
