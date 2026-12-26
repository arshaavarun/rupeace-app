const CACHE = 'rupeace-c5d2492332';
const SHELL = ["./", "index.html", "app.css?v=4dd0846be4", "core.js?v=566c4b1598", "core-icons.js?v=8d6967e622", "cat-pics.js?v=6d6971c703", "core-places.js?v=924a337567", "core-motion.js?v=7536735dca", "core-keypad.js?v=62dbf39e5c", "core-away.js?v=83967f9184", "features.js?v=82f823c37b", "gold.js?v=1fbc43fe44", "gold-look.js?v=7442442269", "gold-locks.js?v=429e4268d3", "applog.js?v=538605fad6", "ptr.js?v=e1821906cf", "qr.js?v=340b1acc88", "share.js?v=b80e799f01", "family-code.js?v=2efd388419", "cardlooks.js?v=45d933c360", "charts.js?v=955c9a18b0", "loan-chart.js?v=0e8d268770", "datepicker.js?v=18e66eb7f3", "phone-source.js?v=1779b86c3e", "logo-fill.js?v=ae8315c152", "phone.js?v=134feada28", "phone-cattop.js?v=dde028283c", "phone-tags.js?v=53cf07dc76", "phone-scene.js?v=5fd24aaaa8", "phone-scales.js?v=2574d70f31", "phone-lighthouse.js?v=5c1005abf6", "phone-piggy.js?v=3c98be4d41", "phone-coaster.js?v=9360cfa83c", "phone-run-art.js?v=5385273e76", "phone-run.js?v=89f733a587", "phone-empty.js?v=bfc1ddc494", "phone-event-art.js?v=b1b1fa362c", "phone-event-end.js?v=ad49993f8f", "phone-event-card.js?v=6c2df839f9", "phone-train.js?v=6e782472ea", "phone-rec-form.js?v=d92554ae62", "phone-rounds.js?v=47e5f8b010", "phone-loan-form.js?v=c94e2f3b29", "phone-ring-forms.js?v=8960ce847e", "phone-rec-line.js?v=84639751da", "phone-ahead.js?v=dd31ad1c60", "phone-spray.js?v=c08eac8ceb", "phone-month.js?v=7befa44111", "phone-home.js?v=12e6618061", "phone-activity.js?v=73b78df5ee", "phone-trips.js?v=e576c000f5", "phone-add.js?v=fa5ae5429b", "event-back.js?v=eabc538354", "phone-settings.js?v=d96b32e886", "phone-acct-close.js?v=aef9db09b0", "phone-budgets.js?v=f203763ca3", "phone-split.js?v=866700d70a", "phone-support.js?v=7913dd4ea7", "gold-plan.js?v=3890979d2a", "gold-give.js?v=31375f50e2", "phone-family.js?v=7637fadd38", "phone-ahead-setup.js?v=8a2f3dc513", "phone-place.js?v=43171790bb", "phone-savings-out.js?v=2eb0b9d2c8", "loan-pay.js?v=ee0a7f1a30", "loan-lock.js?v=0ee38213f1", "loan-bomb.js?v=22751555ca", "bomb-event.js?v=2cc60fbb9a", "phone-loan-close.js?v=776ddd6c78", "phone-backup.js?v=f1c971465a", "phone-setup.js?v=0e77fef81d", "phone-worth.js?v=5531d69cda", "card-stmt.js?v=ae5a2865c9", "phone-weigh.js?v=1e5c4baeb0", "phone-close.js?v=7ad564fd13", "phone-notify.js?v=cc7e49b49e", "phone-events.js?v=b921afd6c7", "sms-event.js?v=7e54a5819f", "phone-sms.js?v=43f9b5e10a", "phone-sms-open.js?v=e772ae8939", "phone-sms-wallets.js?v=fce3f3b21f", "phone-sms-queue.js?v=eef178c28b", "phone-sms-review.js?v=b4ba55964a", "phone-sms-home.js?v=227555172a", "phone-guide.js?v=e3ffaedf5a", "phone-news.js?v=fadd81d8f3", "phone-update.js?v=fab747cfd8", "engine.js?v=6b429e73f6", "drive-lock.js?v=d0675f9d54", "drive.js?v=b757e15309", "demo-seal.js?v=f63912843a", "demo-data.js?v=7ec41baf35", "demo.js?v=60f801b2c6", "bridge.js?v=94ffa8c2fb", "bridge-copy.js?v=33b8e7a1c5", "bridge-pin.js?v=b566ff5223", "bridge-hero.js?v=83de4ec75b", "bridge-gold.js?v=a44c1ee7b7", "bridge-lock.js?v=efe7b967eb", "bridge-family.js?v=5841971465", "bridge-datalock.js?v=7decc8ef19", "bridge-signin.js?v=67c9f1a972", "bridge-store.js?v=b503c83c63", "bridge-demo.js?v=686492349a", "sync-ui.js?v=c6e6499116", "sms-rules.json?v=899a346830"];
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
