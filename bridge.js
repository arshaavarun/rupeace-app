/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — the app's link to Google.
   Loaded after the screens and before App.boot() (google/web_build.py). Calls reach the Google script by a cookieless
   POST to its /exec link (window.RUPEACE_API), answered {ok: true, data} or {ok: false, error[, signin]}.
   The screens only open inside the RuPeace Android app (its WebView adds "RuPeaceAndroid" to the user agent); a plain
   browser gets a page that offers the app instead.

   Works offline first (OFFLINE.md): this device keeps a copy of every table (IndexedDB) and runs RuPeace's own server
   code on it (engine.js, window.RPEngine / RPLocal), so every screen and every save is answered here at once. Saves
   become waiting changes that sync with the Google Sheet in the background (POST /api/sync); when two people changed
   the same thing, App.sync.conflicts() says what happened and suggests what to do. Only sign-in and sync go to Google.
   If engine.js is missing or the script is too old to sync, every call goes to Google as before.

   PIN sign-in: the web app runs as the owner and opens for anyone with the link, so every request carries a token
   that this device got by signing in with a PIN (google/server/auth.js). No token, or a dead one: the lock screen
   shows, and once signed in the request goes through. The setup code (from the owner's laptop) makes the first PIN
   and resets a forgotten one. Settings → PINs sets everyone's PIN and signs this device out.

   In parts (google/web_build.py BRIDGE loads them in order; they share App.br, made at the end of this file):
   bridge.js (trips to Google, who is signed in, the opening screen), bridge-copy.js (this phone's copy, App.transport,
   App.sync, boot, sign out), bridge-pin.js (the web way's PIN screen), bridge-hero.js (the app 2.x sign-in look, PIN pad), bridge-open.js (the opening: from the unlock screen to Home),
   bridge-lock.js (app lock, Settings → Security), bridge-family.js (invites, Delete my data), bridge-clip.js (what to tap on Google's pages), bridge-signin.js
   (Continue with Google, the family file). */
(function () {
'use strict';
if (!window.App) throw new Error('bridge.js must load after core.js');
// The script's /exec link; posted to with NO cookies so Google never picks an account.
const API_URL = window.RUPEACE_API || '';

/* ---------- the app only ----------
   Outside the Android app (no "RuPeaceAndroid" in the user agent) nothing opens: a page offers the app's download.
   A test server on this computer (localhost) still opens, for development. */
const IN_APP = /RuPeaceAndroid/.test(navigator.userAgent) || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
if (!IN_APP || !API_URL) {
  App.boot = () => {
    const sp = document.getElementById('rpSplash'); if (sp) sp.remove();
    document.title = 'RuPeace';
    document.body.innerHTML = '<div style="min-height:100vh;display:grid;place-items:center;padding:24px;box-sizing:border-box;background:var(--page);color:var(--ink);font-family:var(--font)">' +
      '<div style="max-width:380px;text-align:center"><div style="width:64px;height:64px;border-radius:18px;margin:0 auto 18px;display:grid;place-items:center;background:var(--hero);color:#fff;font:800 32px/1 var(--font)">₹</div>' +
      '<h1 style="font-size:22px;margin:0 0 8px">RuPeace is an Android app</h1>' +
      '<p style="color:var(--muted);margin:0 0 20px">It does not open in a browser. Install the app on your phone and sign in with your PIN.</p>' +
      (API_URL ? '<a class="btn primary" style="height:48px;padding:0 22px;border-radius:14px;font-size:15px" href="get">Get the app</a>' : '') + '</div></div>';
  };
  return;
}

const KEY = 'rp.token', PKEY = 'rp.person';
const { sameMail } = window.RPLock;             // drive-lock.js, loaded before the bridge
let token = null, person = null;
try { token = localStorage.getItem(KEY); person = Number(localStorage.getItem(PKEY)) || null; } catch (e) { /* storage blocked: sign in each time */ }
function saveToken(t) {
  token = t || null;
  try { if (token) localStorage.setItem(KEY, token); else localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
}
function savePerson(p) {
  person = p == null ? null : Number(p) || null;
  try { if (person) localStorage.setItem(PKEY, String(person)); else localStorage.removeItem(PKEY); } catch (e) { /* ignore */ }
}

/* ---------- the new way (app 2.0): Google sign-in, the family's own Sheet in Drive, a PIN and fingerprint on this phone ----------
   google/client/drive.js does the Drive part. rp.drive = {id, name, email, person} once this phone belongs to a family. */
const DRIVE = !!(window.RPDrive && window.RPDrive.available);
const DKEY = 'rp.drive', LKEY = 'rp.lock';
let fam = null;
try { fam = JSON.parse(localStorage.getItem(DKEY) || 'null'); } catch (e) { fam = null; }
const famFile = () => { if (window.RPEngine && RPEngine.setFamily) RPEngine.setFamily(fam && fam.id); };   // Gold is for one family (google/server/gold.js)
famFile();
function saveFam(f) { fam = f || null; famFile(); try { if (fam) localStorage.setItem(DKEY, JSON.stringify(fam)); else localStorage.removeItem(DKEY); } catch (e) { /* ignore */ } }
if (DRIVE) { token = fam ? 'drive' : null; person = fam ? Number(fam.person) || null : null; }
/* the Google account's name and photo for the button top right: kept with the family, looked up again once a day */
if (DRIVE && fam) App.profile = { name: fam.gname || '', photo: fam.photo || '' };
async function freshProfile() {
  if (!DRIVE || !fam || (fam.photoAt && Date.now() - fam.photoAt < 864e5)) return;
  try {
    const u = await RPDrive.me();
    saveFam(Object.assign({}, fam, { gname: u.displayName || fam.gname || '', photo: u.photoLink || '', photoAt: Date.now() }));
    const was = JSON.stringify(App.profile);
    App.profile = { name: fam.gname, photo: fam.photo };
    if (JSON.stringify(App.profile) !== was) document.querySelectorAll('[data-avatar]').forEach(b => { b.outerHTML = App.avatar(); });
    if (App.sharePhoto) App.sharePhoto();
  } catch (e) { /* next time */ }
}

const offlineNow = () => navigator.onLine === false || window.__rpOffline === true;   // __rpOffline: a test switch
// Turn Google's technical failures into a sentence a person can act on.
const NET = /NetworkError|HTTP 0|Failed to fetch|network|offline|Load failed/i;
function plain(err) {
  const msg = String((err && err.message) || err || '').trim();
  if (NET.test(msg) || offlineNow())
    return "Can't reach Google right now. Check your internet connection and try again.";
  if (/server error occurred|Exceeded maximum execution time|too many times|Service (Spreadsheets )?(timed out|unavailable)|Lock timeout|try again/i.test(msg))
    return 'Google is busy for a moment. Please try again.';
  return msg || 'Something went wrong talking to Google. Please try again.';
}
/** An Error with a plain message; .offline = Google could not be reached at all. */
function tripError(err, offline) {
  const e = new Error(plain(err));
  e.offline = offline === undefined ? (NET.test(String((err && err.message) || err || '')) || offlineNow()) : offline;
  return e;
}
const wait = ms => new Promise(r => setTimeout(r, ms));
/** how long to wait before try n again (n from 1): 3 s more each time, at most 15 s */
const retryMs = n => Math.min(15000, 3000 * n);

/* ---------- trips to Google: one trip for many ----------
   Every trip to Google's script costs about 2.5 s however small it is, so requests made at the same moment travel
   together in one trip (apiBatch / doPost {batch}). */
let queue = [], flushTimer = null;
/** One api() call through the queue; resolves with the raw {ok, data | error, signin}; rejects when the trip fails. */
function call(method, url, body) {
  return new Promise((resolve, reject) => {
    let payload = null;
    try { payload = body == null ? null : JSON.parse(JSON.stringify(body)); }   // plain data only
    catch (e) { reject(new Error('That data could not be sent: ' + e.message)); return; }
    queue.push({ req: { method, url, body: payload }, resolve, reject });
    if (!flushTimer) flushTimer = setTimeout(flush, 12);
  });
}
/** Several calls in one trip, in this order. */
function callMany(reqs) {
  return Promise.all(reqs.map(r => call(r.method, r.url, r.body)));
}

async function flush() {
  flushTimer = null;
  const items = queue;
  queue = [];
  if (!items.length) return;
  try {
    const res = await sendBatch(items.map(i => i.req));
    items.forEach((it, k) => it.resolve(res[k] || { ok: false, error: 'No answer from the server. Please try again.' }));
  } catch (e) {
    items.forEach(it => it.reject(e));
  }
}

function sendBatch(reqs) {
  if (DRIVE) return driveBatch(reqs);
  return postWeb({ batch: reqs, token });
}
/** The new way: what the Google script answered is answered here, against the family's Sheet (drive.js). */
async function driveBatch(reqs) {
  if (!fam) return reqs.map(() => ({ ok: false, error: 'Sign in first.', signin: true }));
  if (!fam.id) return reqs.map(() => ({ ok: false, error: 'Your data is only on this phone for now: it isn’t in Google Drive yet.' }));   // a phone-only family (bridge-store.js)
  const out = [];
  for (const r of reqs) out.push(await RPDrive.call(fam.id, r.method, r.url, r.body, person));
  if (out.some(needsPick)) regrant();
  const off = out.find(x => x && x.offline);
  if (off) throw tripError(off.error, true);
  return out;
}

/* App 2.5 asks Google only for the files RuPeace may open (drive.file), no longer for every spreadsheet. Someone who
   joined a family before that has to show Google the family file once, in Google's own picker: until then the family
   file can't be opened (403/404). Asked once per opening of the app; Later keeps the app working from this phone's copy. */
let regrantAsked = false;
function regrant() {
  if (regrantAsked || !fam || !App.bsheet) return;
  regrantAsked = true;
  setTimeout(() => fam && pickSheet({ id: fam.id, title: 'One tap to keep syncing', go: 'Open the family file',
    lead: 'RuPeace now asks Google for access to the family file only, not to every spreadsheet in your account. Google shows you the file once: tap it, then <b>Select</b>.',
    note: '<b>Safer:</b> RuPeace can’t see your other files.',
    done: () => { App.toast('Syncing again'); App.sync.syncNow().catch(() => {}); } }), 600);
}
/** a file someone else made that this phone may not open yet (app 2.5, drive.file): Google's picker lets it in */
const needsPick = e => !!(e && (e.status === 403 || e.status === 404) && window.RPDrive && RPDrive.features && RPDrive.features.picker);
/** The pop-up that shows Google's picker for file o.id (o: title, lead, note, go: the button's words). Once that file is
 *  picked, o.next() (its error shows in the pop-up), then the pop-up closes and o.done(what o.next gave). */
function pickSheet(o) {
  const d = App.bsheet({ title: o.title, cls: 'qa pss-sheet', focus: false, body:
    '<p class="pss-lead" style="margin:0">' + o.lead + '</p>' +
    '<div class="pss-note rg-safe">' + App.ico('lock') + '<span>' + o.note + '</span></div>' +
    '<div class="qa-err" role="alert" data-err></div>' +
    '<div class="qa-foot"><button type="button" class="btn" data-bs-close>Later</button><button type="button" class="btn primary" data-go>' + o.go + '</button></div>' });
  const go = d.querySelector('[data-go]'), err = d.querySelector('[data-err]');
  go.onclick = async () => {
    go.disabled = true; err.textContent = '';
    try {
      const picked = await RPDrive.pick([o.id]);
      if (picked.indexOf(o.id) < 0) throw new Error(picked.length ? 'That’s a different file. Pick the family file.' : '');
      const got = o.next ? await o.next() : undefined;
      d.close2();
      if (o.done) o.done(got);
    } catch (ex) { err.textContent = ex.cancelled ? '' : ex.message; go.disabled = false; }
  };
  return d;
}

/** a health report (core/applog.js) to RuPeace's own script (google/main.js report_): {ok} once it is saved there */
App.postReport = async payload => { if (offlineNow()) return { ok: false }; try { return await postWeb({ report: payload }); } catch (e) { return { ok: false }; } };
/** A text/plain POST (no CORS pre-check), no cookies, following Google's redirect to the answer. */
async function postWeb(payload) {
  let r;
  try {
    r = await fetch(API_URL, {
      method: 'POST', credentials: 'omit', redirect: 'follow', cache: 'no-store',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });
  } catch (e) {
    throw tripError(e, true);
  }
  if (!r.ok) throw tripError(r.status >= 500 ? 'Google is busy for a moment. Please try again.' : 'The app could not reach its Google script (' + r.status + ').', false);
  const text = await r.text();
  try { return JSON.parse(text); }
  catch (e) { throw tripError(/<html/i.test(text) ? 'Google sent a web page instead of data. The script link may be wrong or not published to "Anyone".' : 'No answer from the server. Please try again.', false); }
}

/** One call to Google; a dead token shows the lock screen and asks once more. Resolves data or throws. */
async function remote(method, url, body) {
  let res = await call(method, url, body);
  if (!res.ok && res.signin) {
    await B.signInAgain();
    res = await call(method, url, body);
  }
  if (res.ok) return res.data;
  throw new Error(res.error || 'No answer from the server. Please try again.');
}

/** Settings → PINs opens from the last answer kept on this device, then refreshes quietly. */
const PINS = 'rp.pins';
async function pinsGet(url) {
  let kept = null;
  try { kept = JSON.parse(localStorage.getItem(PINS) || 'null'); } catch (e) { kept = null; }
  const fresh = remote('GET', url).then(d => {
    try { localStorage.setItem(PINS, JSON.stringify(d)); } catch (e) { /* ignore */ }
    if (kept && JSON.stringify(kept) !== JSON.stringify(d)) redrawSoon();
    return d;
  });
  if (kept) { fresh.catch(() => {}); return kept; }
  return fresh;
}

/* ---------- redraw after a sync (never while someone is typing or a sheet is open) ---------- */
let redrawTimer = null;
function busyTyping() {
  const a = document.activeElement;
  return !!(document.querySelector('dialog[open], .rp-lock, .dp') || (B.opening && B.opening()) ||
    (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)));
}
function redrawSoon() {
  clearTimeout(redrawTimer);
  redrawTimer = setTimeout(async () => {
    if (busyTyping()) return redrawSoon();                     // wait until the person is done
    try { await App.loadOptions(); } catch (e) { /* the page shows its own error */ }
    App.refresh();
    if (App.changed) App.changed();
  }, 350);
}


/* ---------- opening screen ----------
   The opening screen (google/client/splash.html, part of the page) shows while this device opens
   its copy, which is instant once it has one; only the very first time on a device (or after someone else signed in)
   does it wait for one trip to Google that brings every table. The first page draws behind it. */
function splash() { return document.getElementById('rpSplash'); }
/* the unlock screen, once unlocked, stays up in place of the opening screen until the app is ready (bridge-copy.js
   App.boot): the opening screen does not flash up again between the two. Whatever comes next takes it away. */
let held = null;
const release = () => { const b = held; held = null; return b; };
const letGo = how => { const b = release(); if (b) (b[how] || b.close)(); };   // how: hand (the opening goes on without the lock) or fade
function showSplash(text) {
  letGo('hand');
  const el = splash();
  if (el && B.sayOpening) B.sayOpening(el, text);
}
/* away at once: a question or a page of its own comes next. Ready for Home: B.landSplash (bridge-open.js) */
function hideSplash() {
  letGo('fade');
  const el = splash();
  if (el && B.fadeOpening && !el.closest('.hx')) B.fadeOpening();   // in the lock's box: it is the unlock screen now
}

/* ---------- what the other bridge files share: App.br (they load after this one, google/web_build.py BRIDGE) ----------
   Filled in by them: signInAgain, local, resetting (bridge-copy.js), signIn and lockCss (bridge-pin.js), the sign-in
   look (bridge-hero.js), appLock (bridge-lock.js), driveSignIn (bridge-signin.js). */
const B = App.br = {
  API_URL, DRIVE, LKEY, PINS,
  get token() { return token; }, set token(t) { token = t; },     // 'drive' once this phone belongs to a family (app 2.x)
  get person() { return person; },
  get fam() { return fam; },
  saveToken, savePerson, saveFam, freshProfile,
  plain, tripError, wait, retryMs, offlineNow, sameMail, needsPick, pickSheet,
  call, callMany, postWeb, remote, pinsGet, redrawSoon,
  showSplash, hideSplash, hold: box => { letGo(); held = box; }, holding: () => !!held, release,
};
})();
