/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* The app update sheet, in RuPeace's own look. The Android app (android/.../Updater.java) finds a newer version and
   calls window.RuPeaceUpdate(json); this sheet offers it, then follows window.RuPeaceUpdateState(state, arg) while the
   app downloads (with a percentage), installs, needs the one-time "install unknown apps" permission, or fails.
   After an update it says so once.
   The Google Play copy (app 2.6.8+, feature 'playupdate' in core/features.js; owner's pick A, 2026-12-19) uses this same
   sheet: its info is {play: true, code, state: 'offer' | 'ready'}, the notes come from the site's apk/version.json when
   its code matches, Play's own dialog comes after "Update now", Play downloads in the background while RuPeace stays
   usable, and 'ready' offers Restart (Play installs it). 'later' (Play's dialog declined) just closes the sheet. */
(function () {
'use strict';
const App = window.App;
const esc = App.esc;
const A = () => window.RuPeaceAndroid || {};
let info = null, sheet = null, queued = false;

/* only once RuPeace is open and unlocked: not over the splash, the PIN / fingerprint screen (.hx), a sheet or the guide */
const free = () => !document.querySelector('#rpSplash:not(.out), .rp-lock, .hx, dialog[open]:not([data-closing]), .gx') && !!App.opt;
const kb = n => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
/* the logo tile fills with water as the update downloads (core/logo-fill.js; owner's pick, 2026-12-19) */
const icon = () => (App.logoFill ? App.logoFill.html() : '');
const fillTo = pct => { if (App.logoFill && sheet) App.logoFill.set(sheet.querySelector('.lfw'), pct); };

function body(state, arg) {
  const cur = A().appVersion ? A().appVersion() : '';
  if (info && info.play) {                        // the Play copy: Play downloads and installs it
    if (state === 'downloading') return '<div class="up-status"><b>Downloading… <span data-pct>' + (Number(arg) || 0) + '%</span></b><span>Google Play is getting it. You can close this and keep using RuPeace.</span></div>';
    if (state === 'ready') return '<div class="up-status"><b>Downloaded</b><span>Restart RuPeace to finish. It takes a few seconds; your data stays as it is.</span></div>' +
      '<div class="qa-foot up-foot"><button type="button" class="btn" data-up="later">Later</button><button type="button" class="btn primary" data-up="now">Restart</button></div>';
    if (state === 'installing') return '<div class="up-status"><b>Restarting…</b><span>RuPeace opens again by itself.</span></div>';
  }
  if (state === 'downloading') {
    return '<div class="up-status"><b>Downloading… <span data-pct>' + (Number(arg) || 0) + '%</span></b><span>Keep RuPeace open for a few seconds.</span></div>';
  }
  if (state === 'installing') {
    return '<div class="up-status"><b>Installing…</b><span>If Android asks, tap <b>Update</b> or <b>Install</b>. RuPeace reopens by itself.</span></div>';
  }
  if (state === 'permission') {
    return '<div class="up-perm"><b>One-time permission</b><p>Android needs your OK before RuPeace can install its own updates. Tap <b>Allow</b>, switch on ' +
      '<b>Allow from this source</b>, then come back to RuPeace.</p></div>' +
      '<div class="qa-foot up-foot"><button type="button" class="btn" data-up="later">Not now</button><button type="button" class="btn primary" data-up="allow">Allow</button></div>';
  }
  if (state === 'error') {
    return '<div class="up-err">' + esc(arg || 'Something went wrong. Try again later.') + '</div>' +
      '<div class="qa-foot up-foot"><button type="button" class="btn" data-up="later">Close</button><button type="button" class="btn primary" data-up="now">Try again</button></div>';
  }
  /* what is new in this version: a short list (version.json notes: ["…", "…"]); an older text note stays a paragraph */
  const notes = Array.isArray(info.notes) ? info.notes.filter(Boolean) : null;
  return '<div class="up-notes"><b>What is new</b>' + (notes && notes.length ? '<ul class="up-list">' + notes.map(n => '<li>' + esc(n) + '</li>').join('') + '</ul>' : '<p>' + esc(info.notes || 'Improvements and fixes.') + '</p>') + '</div>' +
    '<div class="qa-foot up-foot"><button type="button" class="btn" data-up="later">Later</button><button type="button" class="btn primary" data-up="now">Update now</button></div>' +
    (cur ? '<p class="up-cur">You have ' + esc(cur) + '</p>' : '');
}

function draw(state, arg) {
  if (!sheet) return;
  sheet.dataset.state = state;
  sheet.querySelector('[data-up-body]').innerHTML = body(state, arg);
  fillTo(state === 'downloading' ? arg : state === 'installing' || state === 'ready' ? 100 : 0);
  if (App.logoFill) App.logoFill.done(sheet.querySelector('.lfw'), state === 'ready');
  const tag = sheet.querySelector('.up-tag');
  if (tag) tag.textContent = { downloading: 'Downloading', installing: 'Installing', ready: 'Update downloaded' }[state] || 'Update ready';
}

function open() {
  queued = false;
  if (!info) return;
  if (!free()) { queued = true; setTimeout(open, 1200); return; }
  sheet = App.bsheet({ title: 'Update', cls: 'upd', focus: false, onClose: () => { const st = sheet && sheet.dataset.state; if (st !== 'downloading' && st !== 'installing' && A().updateLater) A().updateLater(); sheet = null; },
    body: '<div class="up-hero">' + icon() + '<div><h3>RuPeace ' + esc(info.name || '') + '</h3>' +   // the name, then the tag and where it comes from on one line (owner, 2026-12-19)
      '<div class="up-meta"><span class="up-tag">Update ready</span><span class="up-sub">' + (info.play ? 'from Google Play' : (info.size ? kb(info.size) + ' · ' : '') + 'the app on this phone') + '</span></div></div></div><div data-up-body></div>' });
  sheet.addEventListener('click', e => {
    const b = e.target.closest('[data-up]'); if (!b) return;
    const k = b.dataset.up;
    if (k === 'now') {
      if (info.play) { if (sheet.dataset.state === 'ready') draw('installing'); }   // Play's own dialog comes first; its answer moves the sheet on
      else draw('downloading', '0');
      if (A().updateNow) A().updateNow();
    }
    if (k === 'allow') { if (A().updateAllow) A().updateAllow(); sheet.close2(); }
    if (k === 'later') { if (A().updateLater) A().updateLater(); sheet.close2(); }
  });
  draw(info.state === 'ready' ? 'ready' : 'offer');
}

/* the Play copy: the notes and version name from the site's apk/version.json, when it is the version Play offers */
const playNotes = async () => {
  try {
    const r = await Promise.race([fetch('apk/version.json', { cache: 'no-store' }), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 4000))]);
    const j = await r.json();
    if (j && Number(j.code) === Number(info.code)) { info.name = j.name; info.notes = j.notes; }
  } catch (e) { /* no notes: "Improvements and fixes." */ }
};

/* After an update: a permission this version needs is explained here first, then Android asks (never out of the blue).
   Notifications: reminders from the family (the close-off bell) and Bank messages. Asked once per app version; "Not now"
   waits for the next version, and the Account page can still turn them on. */
let permWait = false;
App.permCheck = tries => {
  const a = A();
  if (!a.notifyAllowed || !a.appVersion) return;
  let ok = true; try { ok = a.notifyAllowed(); } catch (e) { return; }
  if (ok) return;
  // one thing at a time: not over the welcome, a walk or another sheet (a new phone has several first-time asks)
  if (!free() || (App.guide && App.guide.quiet && !App.guide.quiet())) {
    if (!tries && permWait) return;                // already waiting (Home draws often)
    permWait = (tries || 0) < 300;
    if (permWait) setTimeout(() => App.permCheck((tries || 0) + 1), 2000);
    return;
  }
  permWait = false;
  const ver = a.appVersion(), k = 'rp.perm.notify';
  try { if (localStorage.getItem(k) === ver) return; localStorage.setItem(k, ver); } catch (e) { return; }
  const d = App.bsheet({ title: '', cls: 'upd perm', focus: false, body:
    '<div class="pm-hero"><span class="pm-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg></span>' +
    '<div class="up-tag">New in this version</div><h3>Allow notifications</h3></div>' +
    '<ul class="up-list pm-list"><li>Reminders from your family, like “Please check SBI for the November close-off”</li>' +
    '<li>' + (App.alerts ? 'Transaction alerts' : 'Bank messages') + ', if you turn them on (a tap to add each payment)</li><li>Nothing else: no ads, no daily nagging</li></ul>' +
    '<p class="pm-note">Android will ask you next. You can change it any time in the phone’s settings.</p>' +
    '<div class="qa-foot up-foot"><button type="button" class="btn" data-bs-close>Not now</button><button type="button" class="btn primary" data-pm-go>Continue</button></div>' });
  d.querySelector('[data-pm-go]').onclick = async () => {
    d.close2();
    App.permAsking = true;                         // Android's own prompt is up: the health-reports ask waits (core/applog.js)
    const r = await (window.RPDrive && RPDrive.native ? RPDrive.native('askNotify') : Promise.resolve({ ok: false }));
    setTimeout(() => { App.permAsking = false; }, 1500);
    App.toast(r.ok ? 'Notifications on' : 'Notifications stay off. You can allow them in the phone’s settings › Apps › RuPeace', !r.ok);
  };
};

/* called by the Android app */
/* p105: an update waiting to show, or on screen: What's new (core/phone-news.js) lets it go first */
App.updateWaiting = () => !!info && (queued || !!(sheet && sheet.isConnected && sheet.open));
window.RuPeaceUpdate = json => {
  let x; try { x = typeof json === 'string' ? JSON.parse(json) : json; } catch (e) { return 'none'; }
  if (x && x.play && !(App.features && App.features.on('playupdate'))) return 'none';   // core/features.js 'playupdate' off: nothing shows
  info = x;
  if (info.play) { if (!sheet && !queued) { queued = true; playNotes().then(open); } return 'shown'; }
  if (!sheet && !queued) open();
  return 'shown';
};
window.RuPeaceUpdateState = (state, arg) => {
  if (state === 'later') { if (sheet) sheet.close2(); return; }   // the Play copy: Play's dialog was declined
  if (!sheet) {                                   // the sheet was closed: still say how it ended
    if (state === 'ready' && info && info.play) { info.state = 'ready'; open(); return; }   // Play finished downloading: offer Restart
    if (state === 'error') App.toast(arg || 'The update did not install', true);
    if (state === 'permission' && info) open();
    if (sheet) draw(state, arg);
    return;
  }
  if (state === 'downloading' && sheet.dataset.state === 'downloading') {
    const p = sheet.querySelector('[data-pct]');
    if (p) p.textContent = (Number(arg) || 0) + '%';
    fillTo(arg);
    return;
  }
  draw(state, arg);
};

/* after an update: say so once */
(function updatedSince() {
  const v = A().appVersion ? A().appVersion() : '';
  if (!v) return;
  let was = null;
  try { was = localStorage.getItem('rp.appVersion'); localStorage.setItem('rp.appVersion', v); } catch (e) { return; }
  if (was && was !== v) {
    const say = () => { if (!free()) return setTimeout(say, 1200); App.toast('Updated to RuPeace ' + v); };
    setTimeout(say, 1500);
  }
})();
})();
