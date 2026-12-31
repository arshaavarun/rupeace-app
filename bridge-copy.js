/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — this phone's copy of the family's data (part of the link to Google, after bridge.js): opening it or
   getting it from Google, App.transport (every screen's call), App.sync, the opening screen's boot and signing out. */
(function () {
'use strict';
const B = window.App && App.br;
if (!B) return;                                // not in the app: bridge.js showed the download page
const { DRIVE, LKEY, PINS, sameMail, saveToken, savePerson, saveFam, freshProfile, plain, tripError, wait, retryMs, offlineNow, call, callMany, remote, pinsGet,
  redrawSoon, showSplash, hideSplash } = B;

/* Who this phone is, again by Google email: after Reset data on another phone (or people edited there) the person id
   kept here may be gone, or by now someone else's. Then this Google account's row is found again (or none, until they
   are added back), so nothing is written down as another member. */
function recheckMe() {
  if (!DRIVE || !B.fam || !B.fam.email || !local || mode !== 'local') return;
  const r = local.api('GET', '/api/options');
  if (!r.ok || !r.data || !Array.isArray(r.data.people)) return;
  const same = x => sameMail(x.email, B.fam.email);
  const cur = B.person ? r.data.people.find(x => Number(x.id) === Number(B.person)) : null;
  const mine = r.data.people.find(same);
  if (cur && (same(cur) || (!mine && !String(cur.email || '').trim()))) return;   // an old row without an email: still me
  const next = mine ? Number(mine.id) : null;
  if (next === B.person) return;
  savePerson(next);
  saveFam(Object.assign({}, B.fam, { person: next }));
  local.setPerson(next);
  App.opt = null;
  redrawSoon();
}

/* ---------- this device's copy (local engine) ---------- */
const ENGINE = !!(window.RPEngine && window.RPLocal && window.RPStore && RPEngine.hooks.localIds && RPEngine.hooks.capture);
let local = null;                 // RPLocal, once opened
let mode = 'remote';              // 'local': every data call is answered on this device
const subs = new Set();
const notify = () => subs.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });

async function syncSend(body) {
  if (offlineNow()) throw tripError('Can’t reach Google right now.', true);
  const r = await call('POST', '/api/sync', body);
  if (App.dataLock) { try { App.dataLock.onSync(r); } catch (e) { /* only a note */ } }   // a phone let in; changed outside RuPeace
  return r;
}

async function makeLocal() {
  if (local || !ENGINE) return local;
  local = RPLocal.create({
    store: RPStore.withBackup(await RPStore.best('rupeace'), (() => { try { return window.localStorage; } catch (e) { return null; } })()),
    engine: RPEngine, send: syncSend,
    isOnline: () => !offlineNow(),
    paused: () => !!(B.syncPaused && B.syncPaused()),                 // nowhere to send to yet (bridge-store.js)
    onChange: notify,
    onSynced: changed => { if (changed) { recheckMe(); redrawSoon(); } },
    onSignIn: () => { if (App.applog) App.applog.log('signin'); signInAgain().then(() => local && mode === 'local' && local.sync()).catch(() => {}); },
    log: (k, d) => { if (App.applog) App.applog.fromSync(k, d); },
    how: () => (App.applog && App.applog.how ? App.applog.how() : ''),
  });
  return local;
}

/** Opens this device's copy; the first time (or for another person) gets everything from Google, behind the opening
    screen. Ends in mode 'local', or 'remote' when this device can't keep a copy or the script can't sync yet. */
async function openLocal() {
  if (!(await makeLocal())) { mode = 'remote'; notify(); return; }
  let have = false;
  try { have = await local.load(); } catch (e) { have = false; if (App.applog) App.applog.log('copy', { x: e && e.message }); }
  if (have && B.person && local.person() !== B.person) {             // someone else signed in here
    const s = local.status();
    if (s.pending + s.conflicts) local.setPerson(B.person);           // changes not on Google yet are never thrown away
    else { await local.clear(); have = false; }
  }
  if (have) {
    mode = 'local';
    notify();
    local.sync();
    return;
  }
  if (DRIVE && B.fam && B.fam.local) { await startOnPhone(); return; }
  await firstPull();
}
/* A family kept only on this phone (its Google storage was full: bridge-signin.js): an empty copy with this person
   in it. Everything waits here until bridge-store.js moves it into a family file in Google Drive. */
async function startOnPhone() {
  await local.pull(null, { seq: 0, tables: {} });
  selfHere();
  offerAsked = true;
  mode = 'local';
  notify();
}

/** the person using a phone-only family: their row by their Google email (after a copy was put back), else a new one */
function selfHere() {
  const rows = () => { const r = local.api('GET', '/api/setup/people'); return (r.ok && r.data && r.data.rows) || []; };
  const name = B.fam.gname || String(B.fam.email || '').split('@')[0] || 'Me', bare = p => !String(p.email || '').trim();
  const list = rows();
  let me = list.find(p => sameMail(p.email, B.fam.email)) || list.find(p => bare(p) && (Number(p.id) === Number(B.person) || p.relation === 'Self'));
  if (!me) {
    const r = local.api('POST', '/api/setup/people', { name, relation: 'Self', email: B.fam.email || '', earns: 1, active: 1 });
    me = r.ok && r.data ? r.data.row || r.data : rows().find(p => String(p.name).trim().toLowerCase() === name.trim().toLowerCase());
  }
  const pid = me ? Number(me.id) || null : null;
  if (pid) { savePerson(pid); saveFam(Object.assign({}, B.fam, { person: pid })); local.setPerson(pid); }
}
/** a copy from a file into a family kept only on this phone (core/phone-backup.js saved what was here first). Only a copy
 *  made on such a phone: its rows still have temporary ids, so all of it goes into Google Drive later like anything added
 *  here. One from a family in Google Drive has that file's own ids, which would not match there. */
function importHere(body) {
  const t = (body && body.tables) || {};
  if (Object.keys(t).some(k => k !== 'settings' && Array.isArray(t[k]) && t[k].some(r => r && Number(r.id) > 0))) {
    throw new Error('That copy is from a family in Google Drive. It can come back once your data is in Google Drive too.');
  }
  const n = ((local.tables() || {}).entries || []).length, r = local.api('POST', '/api/import', body);
  if (!r.ok) throw new Error(r.error || 'That didn’t work. Try again.');
  selfHere();
  if (App.applog) App.applog.log('restoredfile', { entries: (t.entries || []).length, was: n });
  App.opt = null;
  return r.data;
}

/* the copy could not be made (Google slow or busy): keep trying quietly, so the phone never stays in the slow way */
let healTimer = null;
function healLater() {
  clearTimeout(healTimer);
  healTimer = setTimeout(async () => {
    if (mode === 'local' || !B.token || !local) return;
    if (offlineNow() || document.visibilityState !== 'visible') return healLater();
    await firstPull(true);
    if (mode === 'local') { try { await App.loadOptions(); } catch (e) { /* ignore */ } App.refresh(); }
  }, 30000);
}

/* The first copy on this phone. Until it is here the app does not open: the opening screen stays (and keeps trying),
   so nobody ever lands in a slow, half-loaded app. On a fresh start with no data on Google but backups in Drive (a
   reinstall, a new phone, after Reset data), it first asks whether to bring a backup back. */
let offerAsked = false;
async function firstPull(quiet) {
  if (!quiet) showSplash('Getting your data from Google…');
  const fc = B.firstCopy; B.firstCopy = null;                        // read a moment ago while joining (bridge-signin.js)
  if (!quiet && fc && Date.now() - fc.at < 10 * 60e3 && B.fam && fc.fam === B.fam.id && String(fc.person) === String(B.person)) {
    try {
      await local.pull(B.person, fc.data);
      offerAsked = true; mode = 'local'; recheckMe(); clearTimeout(healTimer); notify();
      local.sync();                                                  // anything newer than that copy comes next
      return;
    } catch (e) { /* the usual way below */ }
  }
  for (let tries = 0; ; tries++) {
    try {
      const reqs = [{ method: 'GET', url: '/api/auth/me' },
        { method: 'POST', url: '/api/sync', body: { device: local.newDevice(), since: 0, changes: [] } }];
      if (!quiet && !offerAsked) reqs.push({ method: 'GET', url: '/api/backups/offer' });
      const [meRes, res, offer] = await callMany(reqs);
      if (meRes.signin || res.signin) {
        if (quiet) { healLater(); return; }
        hideSplash();
        await signInAgain(true);
        showSplash('Getting your data from Google…');
        continue;
      }
      if (!res.ok) {
        if (res.error === 'Not found') { mode = 'remote'; notify(); return; }          // a script from before offline mode
        throw tripError(res.error, false);
      }
      if (meRes.ok && meRes.data && meRes.data.person) savePerson(meRes.data.person.id);
      if (offer && offer.ok && offer.data && offer.data.empty && (offer.data.backups || []).length && !offerAsked) {
        offerAsked = true;
        hideSplash();
        if (await recoverFromDrive(offer.data.backups)) { showSplash('Getting your data from Google…'); continue; }   // pull again, restored
        showSplash('Getting your data from Google…');
      }
      offerAsked = true;
      await local.pull(B.person, res.data);
      mode = 'local';
      recheckMe();
      clearTimeout(healTimer);
      notify();
      return;
    } catch (e) {
      if (quiet) { console.error(e); mode = 'remote'; notify(); healLater(); return; }
      showSplash((e.offline ? 'No internet yet. RuPeace needs it once to get your data.' : e.message || 'Google is busy.') + ' Trying again…');
      await wait(retryMs(tries + 1));
    }
  }
}

/* "Welcome back": pick a backup in Drive (newest first) or start fresh. Resolves true when one was restored. */
function recoverFromDrive(list) {
  B.lockCss();
  const esc = App.esc;
  const when = b => { const d = new Date(b.created); return isNaN(d) ? b.name : d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }); };
  const kind = k => ({ daily: 'automatic', 'before-reset': 'saved before a reset', 'before-restore': 'saved before a restore' }[k] || 'saved by hand');
  return new Promise(resolve => {
    let sel = list[0].id, err = '', busy = false;
    const box = document.createElement('div');
    box.className = 'rp-lock';
    const draw = () => {
      box.innerHTML = '<div class="rp-card"><div class="rp-logo">₹</div><h1>Welcome back</h1><p class="rp-sub">Your data is backed up in Google Drive. Bring it back?</p>' +
        '<div class="rp-bk" role="radiogroup" aria-label="Backups">' + list.map(b => '<button type="button" role="radio" aria-checked="' + (b.id === sel) + '" class="rp-bkrow" data-id="' + esc(b.id) + '">' +
          '<span class="rp-r"></span><span class="rp-bt"><b>' + esc(when(b)) + '</b><small>' + b.entries + (b.entries === 1 ? ' entry · ' : ' entries · ') + b.people + (b.people === 1 ? ' person · ' : ' people · ') + kind(b.kind) + '</small></span></button>').join('') + '</div>' +
        '<p class="rp-err" role="alert">' + esc(err) + '</p>' +
        '<button class="rp-go" type="button" data-restore' + (busy ? ' disabled' : '') + '>' + (busy ? 'Restoring…' : 'Restore this backup') + '</button>' +
        '<button class="rp-link" type="button" data-fresh' + (busy ? ' disabled' : '') + '>Start fresh instead</button>' +
        '<p class="rp-note">Everything comes back as it was then, and the app opens once it is all on this phone. PINs are not in backups: give the others new PINs in Settings → PINs.</p></div>';
    };
    box.addEventListener('click', async e => {
      if (busy) return;
      const r = e.target.closest('[data-id]'); if (r) { sel = r.dataset.id; return draw(); }
      if (e.target.closest('[data-fresh]')) {
        if (!(await App.confirm('The backups stay in Google Drive: Settings → Backup and reset can bring one back any time.', { title: 'Start with an empty RuPeace?', okLabel: 'Start fresh' }))) return;
        box.remove(); return resolve(false);
      }
      if (!e.target.closest('[data-restore]')) return;
      busy = true; err = ''; draw();
      try {
        const res = await call('POST', '/api/backups/restore', { id: sel, confirm: 'REPLACE' });
        if (!res.ok) throw new Error(res.error || 'That did not work. Try again.');
        box.remove();
        if (res.data && res.data.signin_again) { saveToken(null); savePerson(null); await B.signIn(); }
        resolve(true);
      } catch (ex) { busy = false; err = plain(ex); draw(); }
    });
    draw();
    document.body.appendChild(box);
  });
}

/** The lock screen again (dead token). Same person: carry on with this device's copy; someone else: theirs. */
let relock = null, resetting = false;
function signInAgain(quiet) {
  if (resetting) return new Promise(() => {});                         // Reset data is running: it restarts the app itself
  if (relock) return relock;
  relock = (async () => {
    saveToken(null);
    const was = B.person;
    const who = await B.signIn();
    const now = who && who.id != null ? Number(who.id) : null;
    let keepCopy = false;
    if (!quiet && local && local.has() && now && local.person() !== now) {   // someone else: send what waits first, never throw it away
      if (local.status().pending) { try { await local.sync(); } catch (e) { /* kept below */ } }
      const s = local.status();
      if (s.pending + s.conflicts) { local.setPerson(now); keepCopy = true; }
    }
    if (!keepCopy && !quiet && local && local.has() && now && local.person() !== now) {
      await local.clear();
      mode = 'remote';
      await firstPull();
      hideSplash();
      App.opt = null;
      redrawSoon();
    } else if (!quiet && was !== now) {
      redrawSoon();
    }
    return who;
  })().finally(() => { relock = null; });
  return relock;
}

/** before everything is replaced or erased: what waits here goes to Google first, so the backup made there has it too */
async function sendWaiting() {
  if (local && mode === 'local' && local.status().pending) { try { await local.sync(); } catch (e) { /* the backup has what Google has */ } }
}

App.transport = async (method, url, body) => {
  const path = String(url).split('#')[0].split('?')[0];
  if (path.indexOf('/api/auth/') === 0) return method === 'GET' && path === '/api/auth/pins' ? pinsGet(url) : remote(method, url, body);
  if (path.indexOf('/api/backups') === 0) {                         // backups live in Google Drive: always on Google
    let d;
    if (method === 'POST' && path === '/api/backups/restore') await sendWaiting();
    try { d = await remote(method, url, body); }
    catch (e) { if (method === 'POST' && path === '/api/backups' && App.applog && !(e && e.offline)) App.applog.log('backup', { x: e && e.message }); throw e; }
    if (method === 'POST' && path === '/api/backups/restore') {      // everything replaced: a fresh copy, then on
      if (local) await local.clear();
      if (d && d.signin_again) { saveToken(null); savePerson(null); location.replace(location.pathname); return d; }
      offerAsked = true;
      if (local) { mode = 'remote'; await firstPull(); hideSplash(); }
      App.opt = null;
    }
    return d;
  }
  if (path.indexOf('/api/lock') === 0) return remote(method, url, body);   // the family data lock: on the family file itself
  if (mode !== 'local' || path.indexOf('/api/sync') === 0) return remote(method, url, body);
  if (method === 'POST' && path === '/api/reset' && DRIVE && B.fam && B.fam.local) {   // only on this phone: it starts empty again
    resetting = true;
    showSplash('Starting fresh…');
    await local.clear();
    location.replace(location.pathname);
    return { ok: true };
  }
  if (method === 'POST' && path === '/api/reset') {                 // clean slate: Google is emptied, then this phone, then a fresh start
    await sendWaiting();
    resetting = true;                                                // no syncing and no sign-in screen half way through
    if (DRIVE && B.fam) body = Object.assign({}, body, { me: { name: (App.profile && App.profile.name) || B.fam.gname || '', email: B.fam.email || '' } });
    let d;
    try { d = await remote(method, url, body); } catch (e) { resetting = false; throw e; }
    showSplash('Starting fresh…');
    if (local) await local.clear();
    if (DRIVE && B.fam) {                                              // Drive: same family, same sign-in and PIN, an empty file
      const keepF = Object.assign({}, B.fam, { person: (d && d.person) || B.fam.person });
      const KEEP = [LKEY, 'rp.fk', 'rp.dev'], kept = {};               // the PIN, and the family data lock's keys
      try { KEEP.forEach(k => { kept[k] = localStorage.getItem(k); }); localStorage.clear(); sessionStorage.clear(); } catch (e) { /* ignore */ }
      saveFam(keepF);
      try { KEEP.forEach(k => { if (kept[k]) localStorage.setItem(k, kept[k]); }); } catch (e) { /* ignore */ }
      location.replace(location.pathname);
      return d;
    }
    saveToken(null);
    savePerson(null);
    try { localStorage.clear(); sessionStorage.clear(); } catch (e) { /* ignore */ }
    location.replace(location.pathname);
    return d;
  }
  if (method === 'POST' && path === '/api/import' && DRIVE && B.fam && B.fam.local) return importHere(body);
  if (method === 'POST' && path === '/api/import') {               // replaces everything: on Google, then a fresh copy
    await sendWaiting();
    const d = await remote(method, url, body);
    await local.clear();
    mode = 'remote';
    await firstPull();
    hideSplash();
    App.opt = null;
    return d;
  }
  const res = local.api(method, url, body);
  if (!res.ok) throw new Error(res.error || 'Something went wrong.');
  return res.data;
};

/* ---------- App.sync: what the sync UI (google/client/sync-ui.js) reads ---------- */
const idle = () => ({ online: !offlineNow(), syncing: false, pending: 0, lastSync: null, conflicts: 0, error: null });
const on = () => !!(local && mode === 'local');
App.sync = {
  /** {online, syncing, pending, lastSync, conflicts, error} */
  status: () => (on() ? (DRIVE && B.fam && B.fam.local ? Object.assign(local.status(), { phoneOnly: true, lastSync: null, error: null }) : local.status()) : idle()),
  /** fn() on any status or conflicts change; returns an unsubscribe function */
  onChange(fn) { subs.add(fn); return () => subs.delete(fn); },
  /** true for rows not yet confirmed by Google (temporary ids or waiting changes) */
  isPending: (table, id) => on() && local.isPending(table, id),
  /** clashes waiting for a decision, each with a suggestion and its reason */
  conflicts: () => (on() ? local.conflicts() : []),
  /** turns the choice into changes and syncs them */
  resolve: (id, choice) => (on() ? local.resolve(id, choice) : Promise.reject(new Error('Nothing to sort out.'))),
  /** changes Google refused 5 times and set aside: shown, then put back or let go */
  dropped: () => (on() && local.dropped ? local.dropped() : []),
  retryDropped: id => (on() ? local.retryDropped(id) : Promise.reject(new Error('Nothing to put back.'))),
  retryAllDropped: () => (on() ? local.retryAllDropped() : Promise.reject(new Error('Nothing to put back.'))),
  forgetDropped: id => (on() ? local.forgetDropped(id) : Promise.resolve({ ok: true })),
  /** entries per day on this phone and in Google's last copy (counts only, for the app log's health check) */
  dayCounts: days => (on() && local.dayCounts ? local.dayCounts(days) : null),
  /** sync now (resolves when done, also when offline: see status()) */
  syncNow: () => (on() ? local.sync() : Promise.resolve({ ok: true, changed: false })),
  /** 'local': this phone answers from its own copy (fast); 'remote': every screen waits for Google (no copy yet) */
  mode: () => (ENGINE ? mode : 'none'),
  /** make this phone's copy again (one trip to Google), then redraw */
  rebuild: async () => {
    if (!(await makeLocal())) return;
    await firstPull();
    hideSplash();
    try { await App.loadOptions(); } catch (e) { /* ignore */ }
    App.refresh();
  },
  /** the real id of a row made offline, once synced (a screen may still hold its temporary id) */
  realId: (table, id) => (on() && local.realId ? local.realId(table, id) : id),
};

// when to sync: on start (openLocal), after saves (RPLocal, ~1 s), coming back online, every 60 s while visible, and at
// once when RuPeace is put away with something waiting (31 Dec 2026): closed a moment later, it is still on its way
window.addEventListener('online', () => { notify(); if (on()) local.sync(); });
window.addEventListener('offline', notify);
document.addEventListener('visibilitychange', () => {
  if (!on()) return;
  if (document.visibilityState !== 'visible') { const s = local.status(); if (s.pending && !s.syncing && !resetting) local.sync(); return; }
  const last = Date.parse(local.status().lastSync || 0) || 0;
  if (Date.now() - last > 20000) local.sync();
});
setInterval(() => { if (on() && !resetting && document.visibilityState === 'visible') local.sync(); }, 60000);

// Sign in first if this device has no token; then open this device's copy (or get it), then the first page.
const realBoot = App.boot;
App.boot = async () => {
  const t0 = Date.now();
  if (DRIVE && B.token) {
    const unlocked = B.appLock(true);                  // up first, then the opening screen goes from under it
    hideSplash();
    await unlocked;
    if (!B.holding()) showSplash();                    // no unlock screen left to wait behind (a new PIN, signed in again)
    setTimeout(freshProfile, 1500);
  }
  if (!B.token) {
    hideSplash();
    await B.signIn();
    showSplash();
  }
  try { await openLocal(); } catch (e) { console.error(e); mode = 'remote'; notify(); }
  realBoot();
  await wait(Math.max(0, 350 - (Date.now() - t0)));    // no flash of the opening screen
  await (B.landSplash ? B.landSplash() : hideSplash());   // the full logo opens into Home (bridge-open.js)
  if (DRIVE && B.storeCheck) setTimeout(() => B.storeCheck(true), 2500);   // Google storage (bridge-store.js)
};

/* ---------- Settings → PINs ---------- */
App.signOut = async () => {
  if (on() && DRIVE && B.fam && B.fam.local) {   // nothing of it is in Google Drive: signing out deletes it
    if (!(await App.confirm('Your RuPeace data is only on this phone: it isn’t in Google Drive yet. Signing out deletes all of it. Save a copy first (Account › Backup and reset) if you may want it back.', { title: 'Delete everything and sign out?', okLabel: 'Delete and sign out', danger: true }))) return;
  } else if (on()) {                                   // changes not on Google yet would be lost: try once, then ask
    if (local.status().pending) await local.sync();
    const st = local.status();
    if (st.pending + st.conflicts && !(await App.confirm((st.pending + st.conflicts) + (st.pending + st.conflicts > 1 ? ' changes on this phone have' : ' change on this phone has') +
      ' not reached Google yet and will be lost if you sign out now.', { title: 'Sign out anyway?', okLabel: 'Sign out', danger: true }))) return;
  }
  if (DRIVE) { try { await RPDrive.signOut(); } catch (e) { /* signed out here either way */ } saveFam(null); try { localStorage.removeItem(LKEY); } catch (e) { /* ignore */ } }
  else { try { await call('POST', '/api/auth/logout'); } catch (e) { /* signed out locally either way */ } }
  saveToken(null);
  savePerson(null);
  try { localStorage.removeItem('rp.goldlook'); } catch (e) { /* ignore */ }   // the next opening is nobody's: not gold
  try { localStorage.removeItem(PINS); } catch (e) { /* ignore */ }
  if (local) await local.clear();
  mode = 'remote';
  notify();
  App.opt = null;
  await B.signIn();
  await openLocal();
  hideSplash();
  await App.loadOptions();
  App.refresh();
};

B.signInAgain = signInAgain;
Object.defineProperties(B, {
  local: { get: () => local },                  // RPLocal once this phone's copy is open
  resetting: { get: () => resetting, set: v => { resetting = v; } },   // Reset data / Delete my data running
});
})();
