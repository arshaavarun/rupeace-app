/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace offline mode — sync UI (OFFLINE.md, Contract 3).
   Status chip, yellow "not synced yet" marks on ledger rows, the "N changes need you" card and the sort-out sheet.
   Uses only App.sync (Contract 2) and core helpers; does nothing until App.sync exists.
   Loads after core.js, the screens and bridge.js, before App.boot() (google/web_build.py). */
(function () {
'use strict';
const App = window.App;
if (!App) return;
const esc = App.esc;
const on = () => !!(App.sync && typeof App.sync.status === 'function');
const SVG = p => '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>';
const I = {
  off: SVG('<path d="M2 2l20 20"/><path d="M8.5 16.5a5 5 0 0 1 7 0"/><path d="M5 12.9a10 10 0 0 1 5.2-2.8M19 12.9a10 10 0 0 0-2.5-1.7"/><path d="M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8A15 15 0 0 0 11 5"/><path d="M12 20h.01"/>'),
  spin: SVG('<path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 4v5h-5"/>'),
  warn: SVG('<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>'),
  up: SVG('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  merge: SVG('<path d="M6 3v6a6 6 0 0 0 6 6h6"/><path d="M15 12l3 3-3 3"/><circle cx="6" cy="3" r="0"/><path d="M18 3v6"/>'),
  check: SVG('<path d="M5 12.5 10 17 19 7"/>'),
};

/* ---------- status chip ---------- */
let syncingSince = 0, slowTimer = null;
/* the copy can't be kept on this phone (storage full, or it would not open): said plainly, with what to do */
const saveWords = v => {
  if (!v) return '';
  const what = v.kind === 'memory' ? 'RuPeace can’t open its storage on this phone.' : 'RuPeace can’t save on this phone (is its storage full?).';
  return what + (v.backup ? ' What you add is kept in a small backup until it reaches Google.' : ' Keep RuPeace open until it shows Synced.') +
    (v.kind === 'memory' ? ' If this stays, restart the phone.' : ' Free up some space.');
};
const chipState = () => {
  if (!on()) return null;
  let s = {};
  try { s = App.sync.status() || {}; } catch (e) { return null; }
  const n = Number(s.pending) || 0;
  if (s.phoneOnly && !s.save) return null;                       // Home says it (bridge-store.js: Data only on phone)
  if (s.save) return { k: 'bad', icon: I.warn, text: 'Can’t save on this phone', err: saveWords(s.save), act: 'retry' };
  if (s.error) return { k: 'bad', icon: I.warn, text: 'Sync problem — tap to retry', err: String(s.error), act: 'retry' };
  if (s.online === false) return { k: 'warn', icon: I.off, text: 'Offline' + (n ? ' · ' + n + ' to sync' : ''), act: 'offline' };
  if (s.syncing) {
    // the quiet background check every minute is not worth a chip: show "Syncing…" when changes are going up or it takes a while
    if (!syncingSince) { syncingSince = Date.now(); clearTimeout(slowTimer); slowTimer = setTimeout(paint, 900); }
    if (n || Date.now() - syncingSince >= 800) return { k: 'busy', icon: I.spin, text: 'Syncing…', act: null };
    return null;
  }
  syncingSince = 0;
  if (n) return { k: 'idle', icon: I.up, text: n + ' to sync', act: 'retry' };
  return null;
};

/* the avatar menu's sync line: what is going on, and Sync now */
const ago = iso => { const m = Math.round((Date.now() - Date.parse(iso || 0)) / 60000); return !iso ? '' : m < 1 ? 'just now' : m < 60 ? m + ' min ago' : Math.round(m / 60) + 'h ago'; };
function menuHtml() {
  let s = {};
  try { s = App.sync.status() || {}; } catch (e) { s = {}; }
  const n = Number(s.pending) || 0;
  if (App.sync.mode && App.sync.mode() === 'remote') {
    return '<span class="sy-dot warn"></span><span class="sy-mt"><b>No copy on this phone yet</b><small>So every screen waits for Google, which is slow. RuPeace keeps trying by itself; you can also do it now.</small></span>' +
      '<button type="button" class="btn small" data-sync-act="rebuild">Make a copy now</button>';
  }
  if (s.phoneOnly) {
    return '<span class="sy-dot warn"></span><span class="sy-mt"><b>Only on this phone</b><small>Your data isn’t in Google Drive yet (your Google storage was full). Home › Data only on phone says what to do.</small></span>';
  }
  if (s.save) {
    return '<span class="sy-dot bad"></span><span class="sy-mt"><b>Can’t save on this phone' + (n ? ' · ' + n + ' waiting' : '') + '</b><small>' + esc(saveWords(s.save)) + '</small></span>' +
      (s.online === false ? '' : '<button type="button" class="btn small" data-sync-act="retry"' + (s.syncing ? ' disabled' : '') + '>Sync now</button>');
  }
  const line = s.error ? 'Sync problem: ' + s.error : s.online === false ? 'Offline' + (n ? ' · ' + n + ' change' + (n > 1 ? 's' : '') + ' waiting on this phone' : ' · everything is saved on this phone')
    : s.syncing ? 'Syncing with Google…' : n ? n + ' change' + (n > 1 ? 's' : '') + ' waiting to go to Google' : 'Everything is on Google' + (s.lastSync ? ' · ' + ago(s.lastSync) : '');
  const fast = App.sync.mode && App.sync.mode() === 'local';
  return '<span class="sy-dot ' + (s.error ? 'bad' : s.online === false || n ? 'warn' : 'ok') + '"></span><span class="sy-mt"><b>' + esc(line) + '</b>' +
    '<small>' + (fast ? 'This phone has its own copy, so screens open at once. ' : '') + 'Changes are saved on this phone first, then shared with the Google Sheet in the background.</small></span>' +
    (s.online === false ? '' : '<button type="button" class="btn small" data-sync-act="retry"' + (s.syncing ? ' disabled' : '') + '>Sync now</button>');
}

/* the Account page: one short line under the name, and a round Sync now button (core/phone-settings.js) */
function lineHtml() {
  let s = {};
  try { s = App.sync.status() || {}; } catch (e) { s = {}; }
  const n = Number(s.pending) || 0;
  const t = s.phoneOnly ? 'Only on this phone' : App.sync.mode && App.sync.mode() === 'remote' ? 'No copy on this phone yet' : s.save ? 'Can’t save on this phone' + (n ? ' · ' + n + ' waiting' : '') : s.error ? 'Sync problem: ' + s.error : s.online === false ? 'Offline' + (n ? ' · ' + n + ' waiting' : '')
    : s.syncing ? 'Syncing…' : n ? n + ' change' + (n > 1 ? 's' : '') + ' waiting' : 'Synced' + (s.lastSync ? ' ' + ago(s.lastSync) : '');
  return '<i class="sy-dot ' + (s.error || s.save ? 'bad' : s.online === false || n || (App.sync.mode && App.sync.mode() === 'remote') ? 'warn' : 'ok') + '"></i>' + esc(t);
}
const busyNow = () => { try { return !!(App.sync.status() || {}).syncing; } catch (e) { return false; } };

/* ---------- conflicts ---------- */
const list = () => { if (!on() || typeof App.sync.conflicts !== 'function') return []; try { return App.sync.conflicts() || []; } catch (e) { return []; } };
const nNeed = n => n + ' change' + (n > 1 ? 's' : '') + ' need' + (n > 1 ? '' : 's') + ' you';
const whoElse = () => { const names = [...new Set(list().map(c => c.theirs_by_name).filter(Boolean))]; return names.length === 1 ? names[0] : names.length ? names.join(' and ') : 'someone else'; };
const cardHtml = n => '<div class="sy-need" role="region" aria-label="' + esc(nNeed(n)) + '"><span class="sy-need-ic">' + I.merge + '</span>' +
  '<span class="sy-need-t"><b>' + esc(nNeed(n)) + '</b><span>You and ' + esc(whoElse()) + ' changed the same thing while offline. Pick what to keep.</span></span>' +
  '<button type="button" class="btn primary sy-need-go" data-sync-sort>Sort them out</button></div>';

/* ---------- the copy can't be kept on this phone: on Home and Activity until saving works again ---------- */
const saveCardHtml = v => '<div class="sy-need sy-save" role="alert"><span class="sy-need-ic">' + I.warn + '</span>' +
  '<span class="sy-need-t"><b>Can’t save on this phone</b><span>' + esc(saveWords(v)) + '</span></span></div>';

/* ---------- changes Google refused 5 times and set aside (shown, not lost) ---------- */
const dropList = () => { if (!on() || typeof App.sync.dropped !== 'function') return []; try { return App.sync.dropped() || []; } catch (e) { return []; } };
const allHeld = () => { const ds = dropList(); return ds.length > 0 && ds.every(x => x.held); };
const nDrop = n => allHeld() ? (n > 1 ? n + ' entries' : '1 entry') + ' to check' : (n > 1 ? n + ' changes' : '1 change') + ' couldn’t be saved';
const dropCardHtml = n => '<button type="button" class="sy-need sy-drop" data-sync-dropped aria-label="' + esc(nDrop(n) + '. See them') + '"><span class="sy-need-ic">' + I.warn + '</span>' +
  '<span class="sy-need-t"><b>' + esc(nDrop(n)) + '</b><span>' + (allHeld() ? 'They may already be in RuPeace. Add each again, or let it go.' : 'Tap to see them. Put each back, or let it go.') + '</span></span></button>';
const INTRO = 'An earlier version of RuPeace set these aside when Google refused them. Put them back and they are saved again.';
const INTRO_HELD = 'RuPeace put back what an earlier version had set aside. These were held because they may already be in, perhaps added again by hand. Check each: add it again, or let it go.';
const ACT = { again: 'Add it again', retry: 'Try again' };
const dropAmount = d => {
  if (d.amount == null) return '';
  const back = d.amount < 0 && /^(expense|)$/.test(d.type || '');      // a refund: money back
  const sign = d.type === 'income' || back ? '+ ' : /^(expense|savings|loan|)$/.test(d.type || '') ? '− ' : '';
  return '<span class="sy-damt' + (sign === '+ ' ? ' in' : sign ? ' out' : '') + '">' + esc(sign + App.inr(Math.abs(d.amount))) + '</span>';
};
const dropCard = d => {
  const sub = d.kind === 'edit' && d.fields.length
    ? 'Edit · ' + d.fields.map(f => f.label.toLowerCase() + ' ' + f.from + ' → ' + f.to).join(', ')
    : d.kind === 'delete' ? 'Delete · ' + (d.sub || '') : [d.sub, d.date ? App.date(d.date) : ''].filter(Boolean).join(' · ');
  return '<article class="sy-card sy-dcard" data-did="' + esc(d.id) + '">' +
    '<div class="sy-dent"><span class="sy-dt"><b>' + esc(d.title) + '</b><span>' + esc(sub) + '</span></span>' + dropAmount(d) + '</div>' +
    '<div class="sy-dwhy">' + (d.held ? '' : 'Why: ') + esc(d.reason) + '</div>' +
    '<div class="sy-acts">' + (d.act ? '<button type="button" class="btn primary" data-drop="retry">' + esc(ACT[d.act]) + '</button>' : '') +
    '<button type="button" class="btn" data-drop="forget">Let it go</button></div>' +
    '<div class="sy-cerr" role="alert"></div></article>';
};
let dsheet = null;
const openDropped = () => {
  if (!on() || dsheet) return;
  const busy = new Set(), gone = new Set();
  const d = App.bsheet({
    title: allHeld() ? 'Entries to check' : 'Changes that couldn’t be saved', cls: 'sy-sheet',
    body: '<p class="sy-intro" data-intro>' + esc(allHeld() ? INTRO_HELD : INTRO) + '</p><div class="sy-cards" data-cards></div>' +
      '<div class="sy-done" data-done hidden><span class="sy-done-ic">' + I.check + '</span><b>All dealt with</b><span>Nothing is waiting on this phone.</span></div>' +
      '<div class="qa-err" role="alert" data-allerr></div>' +
      '<div class="sy-foot"><button type="button" class="btn" data-later>Later</button><button type="button" class="btn primary" data-all hidden>Put them all back</button></div>',
    onClose: () => { dsheet = null; },
  });
  const box = d.querySelector('[data-cards]'), intro = d.querySelector('[data-intro]'), doneEl = d.querySelector('[data-done]'), later = d.querySelector('[data-later]'), all = d.querySelector('[data-all]');
  const draw = () => {
    const ds = dropList().filter(x => !gone.has(String(x.id)));
    const ids = new Set(ds.map(x => String(x.id)));
    box.querySelectorAll('[data-did]').forEach(el => { if (!ids.has(el.dataset.did) && !busy.has(el.dataset.did) && !el.classList.contains('out')) el.remove(); });
    ds.forEach(x => { if (!box.querySelector('[data-did="' + CSS.escape(String(x.id)) + '"]')) box.insertAdjacentHTML('beforeend', dropCard(x)); });
    const left = box.querySelectorAll('[data-did]:not(.out)').length;
    intro.hidden = !left;
    doneEl.hidden = !!left || !!box.querySelector('.out');
    later.textContent = left ? 'Later' : 'Done';
    later.classList.toggle('primary', !left);
    all.hidden = !(typeof App.sync.retryAllDropped === 'function' && ds.filter(x => x.act && !x.held).length > 1);
  };
  all.onclick = async () => {
    all.disabled = true; all.classList.add('wait');
    const err = d.querySelector('[data-allerr]'); err.textContent = '';
    try { const r = await App.sync.retryAllDropped(); App.toast(r.sent ? 'Put back: ' + r.sent + (r.sent > 1 ? ' changes' : ' change') : 'Nothing to put back'); }
    catch (ex) { err.textContent = (ex && ex.message) || 'That did not work. Try again.'; }
    all.disabled = false; all.classList.remove('wait');
    box.innerHTML = ''; draw();
  };
  box.addEventListener('click', async e => {
    const b = e.target.closest('[data-drop]'); if (!b) return;
    const card = b.closest('[data-did]'), id = card.dataset.did;
    if (busy.has(id)) return;
    busy.add(id);
    card.querySelectorAll('[data-drop]').forEach(x => { x.disabled = true; });
    b.classList.add('wait');
    const err = card.querySelector('.sy-cerr'); err.textContent = '';
    try {
      if (b.dataset.drop === 'retry') await App.sync.retryDropped(id); else await App.sync.forgetDropped(id);
      gone.add(id);
      card.classList.add('out');
      const rm = () => { card.remove(); busy.delete(id); draw(); };
      card.addEventListener('animationend', rm, { once: true });
      setTimeout(() => { if (card.isConnected) rm(); }, 400);
    } catch (ex) {
      busy.delete(id);
      err.textContent = (ex && ex.message) || 'That did not work. Try again.';
      card.querySelectorAll('[data-drop]').forEach(x => { x.disabled = false; });
      b.classList.remove('wait');
    }
  });
  later.onclick = () => d.close2();
  dsheet = { sync: draw };
  draw();
};

/* ---------- painting the page (idempotent: safe to run after every redraw and every App.sync change) ---------- */
const marks = () => {
  if (!on() || typeof App.sync.isPending !== 'function') return;
  const main = document.getElementById('main'); if (!main) return;
  const pend = id => { try { return !!App.sync.isPending('entries', Number(id)); } catch (e) { return false; } };
  main.querySelectorAll('.ph-home [data-eid], .ph-ledger [data-eid]').forEach(r => {
    const p = pend(r.dataset.eid);
    if (r.classList.contains('sy-pend') !== p) {
      r.classList.toggle('sy-pend', p);
      const al = (r.getAttribute('aria-label') || '').replace(/, not synced yet$/, '');
      r.setAttribute('aria-label', al + (p ? ', not synced yet' : ''));
    }
  });
};
function paint() {
  if (!on()) return;
  subscribe();
  const st = chipState(), n = list().length, nd = dropList().length;
  // the status sits on the avatar: a turning ring while changes go up, a dot when offline or waiting, red on a
  // problem. It never takes a row of its own, so nothing on the screen moves. The avatar menu says more.
  let pend = 0;
  try { pend = Number((App.sync.status() || {}).pending) || 0; } catch (e) { pend = 0; }
  document.querySelectorAll('.ph-av').forEach(a => {
    const k = st ? st.k : '';
    if (a.dataset.sync !== k) a.dataset.sync = k;
    const cnt = st && (st.k === 'warn' || st.k === 'idle') && pend ? String(pend > 9 ? '9+' : pend) : st && st.k === 'bad' ? '!' : '';
    if (a.dataset.n !== cnt) a.dataset.n = cnt;
    a.setAttribute('aria-label', 'Menu: settings and theme' + (st ? '. ' + st.text : ''));
  });
  document.querySelectorAll('[data-sync-line]').forEach(l => { const html = lineHtml(); if (l.dataset.html !== html) { l.dataset.html = html; l.innerHTML = html; } });
  document.querySelectorAll('[data-sync-round]').forEach(b => { b.classList.toggle('busy', busyNow()); });
  const mr = document.querySelector('[data-sync-menu]');
  if (mr) { const html = menuHtml(); if (mr.dataset.html !== html) { mr.dataset.html = html; mr.innerHTML = html; } }
  let sv = null;
  try { sv = (App.sync.status() || {}).save || null; } catch (e) { sv = null; }
  document.querySelectorAll('[data-sync-card]').forEach(h => {
    const html = (sv ? saveCardHtml(sv) : '') + (n ? cardHtml(n) : '') + (nd ? dropCardHtml(nd) : '');
    if (h.dataset.html !== html) { h.dataset.html = html; h.innerHTML = html; }
    h.hidden = !sv && !n && !nd;
  });
  marks();
  if (sheet) sheet.sync();
  if (dsheet) dsheet.sync();
  lookPaint();
}

/* ---------- Need a look: saved rows that don't pass RuPeace's checks (google/server/rowcheck.js) ----------
   Saved before the checks, by an older version, or typed in Google Sheets. Never changed or deleted here: each is
   fixed on its own screen, or kept as it is (on every phone). Still counted in every total, as before. */
const look = { items: [], count: 0, at: 0, busy: false, logged: '' };
const lookLoad = force => {
  if (!on() || look.busy || (!force && Date.now() - look.at < 20000)) return Promise.resolve();
  if (App.sync.mode && App.sync.mode() === 'remote') return Promise.resolve();   // only on the phone's own copy, never a call to Google each time
  look.busy = true;
  return App.api.post('/api/look').then(r => {
    look.items = (r && r.items) || []; look.count = Number(r && r.count) || 0; look.at = Date.now();
    const sig = look.count + ':' + (Number(r && r.repaired) || 0);
    if ((look.count || (r && r.repaired)) && look.logged !== sig && App.applog) { look.logged = sig; App.applog.log('look', { count: look.count, repaired: Number(r && r.repaired) || 0 }); }
  }, () => { look.at = Date.now(); }).then(() => { look.busy = false; lookPaint(); if (lsheet) lsheet.sync(); });
};
const nLook = n => n === 1 ? '1 thing needs a look' : n + ' things need a look';
function lookPaint() {
  const hosts = document.querySelectorAll('[data-look-card]');
  if (!hosts.length) return;
  lookLoad(false);
  const n = look.count;
  const html = n ? '<button type="button" class="sy-need sy-drop" data-look-open aria-label="' + esc(nLook(n) + '. See them') + '"><span class="sy-need-ic">' + I.warn + '</span>' +
    '<span class="sy-need-t"><b>' + esc(nLook(n)) + '</b><span>Saved before RuPeace checked them. Fix each, or keep it as it is.</span></span></button>' : '';
  hosts.forEach(h => { if (h.dataset.html !== html) { h.dataset.html = html; h.innerHTML = html; } h.hidden = !n; });
}
const LOOK_GO = { recurring: '#/settings?s=recurring', planned_items: '#/settings?s=oneoffs', accounts: '#/settings?s=accounts',
  debit_cards: '#/settings?s=accounts', categories: '#/settings?s=categories', people: '#/settings?s=family', events: '#/events' };
const lookHref = x => x.table === 'loans' ? '#/settings?s=loan&id=' + x.id : /^loan_/.test(x.table) ? '#/settings?s=loan&id=' + x.loan_id :
  x.table === 'savings_places' ? '#/settings?s=place&id=' + x.id : x.table === 'savings_values' ? '#/settings?s=place&id=' + x.place_id :
  x.table === 'events' ? '#/events?id=' + x.id : LOOK_GO[x.table] || '#/home';
const LOOK_FIX = { account: 'Pick an account', category: 'Pick a category' };
const lookCard = x => {
  const sub = [x.what || App.label(x.type || ''), x.date ? App.date(x.date) : ''].filter(Boolean).join(' · ');
  return '<article class="sy-card sy-dcard" data-lk="' + esc(x.key) + '">' +
    '<div class="sy-dent"><span class="sy-dt"><b>' + esc(x.title) + '</b><span>' + esc(sub) + '</span></span>' + dropAmount(x) + '</div>' +
    '<div class="sy-dwhy">Why: ' + esc(x.why) + '</div>' +
    '<div class="sy-acts"><button type="button" class="btn primary" data-lk-fix>' + esc(x.table === 'entries' && LOOK_FIX[x.fix] || 'Open it') + '</button>' +
    '<button type="button" class="btn" data-lk-keep>Keep as it is</button></div><div class="sy-cerr" role="alert"></div></article>';
};
let lsheet = null;
const openLook = () => {
  if (!on() || lsheet) return;
  const d = App.bsheet({
    title: 'Need a look', cls: 'sy-sheet',
    body: '<p class="sy-intro">These were saved before RuPeace checked everything that comes in, perhaps by an older version or an edit in Google Sheets. Nothing was changed or deleted, and they still count in every total. Fix each, or keep it as it is.</p>' +
      '<div class="sy-cards" data-cards></div><p class="sy-intro" data-more hidden></p>' +
      '<div class="sy-done" data-done hidden><span class="sy-done-ic">' + I.check + '</span><b>All dealt with</b><span>Nothing needs a look.</span></div>' +
      '<div class="sy-foot"><button type="button" class="btn" data-later>Later</button></div>',
    onClose: () => { lsheet = null; },
  });
  const box = d.querySelector('[data-cards]'), more = d.querySelector('[data-more]'), doneEl = d.querySelector('[data-done]');
  const draw = () => {
    box.innerHTML = look.items.map(lookCard).join('');
    more.hidden = look.count <= look.items.length;
    more.textContent = 'And ' + (look.count - look.items.length) + ' more after these.';
    doneEl.hidden = !!look.count; d.querySelector('[data-later]').textContent = look.count ? 'Later' : 'Close';
  };
  lsheet = { sync: draw };
  draw();
  d.addEventListener('click', async e => {
    if (e.target.closest('[data-later]')) { d.close2 ? d.close2() : d.close(); return; }
    const card = e.target.closest('[data-lk]'); if (!card) return;
    const x = look.items.find(i => i.key === card.dataset.lk); if (!x) return;
    const err = card.querySelector('.sy-cerr'); err.textContent = '';
    if (e.target.closest('[data-lk-keep]')) {
      try { await App.api.post('/api/look/keep', { key: x.key }); card.remove(); await lookLoad(true); }
      catch (er) { err.textContent = (er && er.message) || 'Couldn’t keep it. Try again.'; }
      return;
    }
    if (!e.target.closest('[data-lk-fix]')) return;
    if (x.table === 'entries') {
      let en = null;
      try { en = ((await App.api.get('/api/ledger?' + App.qs({ from: x.date, to: x.date }))).entries || []).find(r => r.id === x.id); } catch (er) { en = null; }
      if (!en) { err.textContent = 'Couldn’t open it. Find it in Activity on ' + App.date(x.date) + '.'; return; }
      App.quickAdd({ entry: en, onSaved: () => lookLoad(true) });
      return;
    }
    d.close2 ? d.close2() : d.close();
    location.hash = lookHref(x);
  });
};
document.addEventListener('click', e => { if (e.target.closest('[data-look-open]')) openLook(); });

/* re-mark rows when a screen redraws part of itself */
let mo = null, moQueued = false;
const watchRows = () => {
  if (mo || !window.MutationObserver) return;
  const main = document.getElementById('main'); if (!main) return;
  mo = new MutationObserver(() => { if (moQueued) return; moQueued = true; requestAnimationFrame(() => { moQueued = false; marks(); }); });
  mo.observe(main, { childList: true, subtree: true });
};
let unsub = null, subscribedTo = null;
function subscribe() {
  if (!on() || subscribedTo === App.sync) return;
  if (unsub) { try { unsub(); } catch (e) { /* ignore */ } }
  subscribedTo = App.sync;
  try { unsub = App.sync.onChange(() => paint()) || null; } catch (e) { unsub = null; }
  watchRows();
}

/* ---------- the sort-out sheet ---------- */
const TBL = { category_id: 'categories', account_id: 'accounts', to_account_id: 'accounts', person_id: 'people', loan_id: 'loans', savings_id: 'savings', place_id: 'savings', owner_id: 'people', borrower_id: 'people' };
const fmt = (name, v) => {
  if (v == null || v === '') return '—';
  if (typeof v === 'number' && TBL[name]) return App.nameOf(TBL[name], v) || '#' + v;
  if (typeof v === 'number' && /amount|emi|value|target|balance|principal|limit/.test(name)) return App.inr(v);
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return App.date(v);
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (name === 'active') return Number(v) ? 'Active' : 'Inactive';
  return String(v);
};
const when = iso => {
  if (!iso) return '';
  const d = new Date(iso); if (isNaN(d)) return '';
  const hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  const day = App.ymd(d), t = App.ymd(new Date()), y = App.ymd(new Date(Date.now() - 864e5));
  return (day === t ? 'today' : day === y ? 'yesterday' : d.getDate() + ' ' + App.MN[d.getMonth()]) + ', ' + hm;
};
const REASON = { field: 'newer change', duplicate: 'looks like the same expense', deleted_theirs: 'bring it back', edited_theirs: 'keep their edit' };
const HEAD = {
  field: c => 'You and ' + c.theirs_by_name + ' both changed this',
  duplicate: c => 'You and ' + c.theirs_by_name + ' may have added the same thing',
  deleted_theirs: c => 'You changed this, ' + c.theirs_by_name + ' deleted it',
  edited_theirs: c => 'You deleted this, ' + c.theirs_by_name + ' changed it',
};
const choiceLabel = (c, k) => ({
  mine: 'Keep mine', theirs: c.kind === 'edited_theirs' ? 'Keep ' + c.theirs_by_name + '’s edit' : 'Keep ' + c.theirs_by_name + '’s',
  one: 'Keep one', both: 'Keep both', keep: 'Bring it back', delete: c.kind === 'deleted_theirs' ? 'Leave it deleted' : 'Delete it',
}[k] || App.label(k));
/* the reason in plain words; when it only repeats the button ("bring it back"), say what would be lost instead */
const LOST = { deleted_theirs: () => 'otherwise your change is lost', edited_theirs: c => 'otherwise ' + c.theirs_by_name + '’s change is lost' };
const why = (c, reason) => {
  const norm = s => String(s || '').toLowerCase().replace(/[’']s\b/g, '').replace(new RegExp('\\b' + String(c.theirs_by_name).toLowerCase().replace(/[^\w ]/g, '') + '\\b', 'g'), 'their').replace(/\btheir\b/g, '').replace(/\s+/g, ' ').trim();
  if (reason && norm(reason) !== norm(choiceLabel(c, c.suggestion))) return reason;
  return LOST[c.kind] ? LOST[c.kind](c) : reason;
};
const sideOf = (c, k) => (k === 'mine' || k === 'keep' ? 'mine' : k === 'theirs' ? 'theirs' : k === 'delete' ? (c.kind === 'deleted_theirs' ? 'theirs' : 'mine') : null);
const side = (c, who, whoName, at) => {
  const deleted = (who === 'mine' && c.kind === 'edited_theirs') || (who === 'theirs' && c.kind === 'deleted_theirs');
  const sug = sideOf(c, c.suggestion) === who;
  const fs = c.fields || [];
  return '<div class="sy-side' + (sug ? ' sug' : '') + '"><div class="sy-who"><b>' + esc(whoName) + '</b><span>' + esc(when(at)) + '</span></div>' +
    (deleted ? '<div class="sy-del">Deleted</div>'
      : fs.length ? fs.map(f => { const v = who === 'mine' ? f.mine : f.theirs; return '<div class="sy-f"><span>' + esc(f.label || App.label(f.name)) + '</span><b>' + esc(fmt(f.name, v)) + '</b></div>'; }).join('')
      : '<div class="sy-f"><b>' + esc(who === 'mine' ? 'Your version' : 'Their version') + '</b></div>') +
    (sug ? '<span class="sy-sugtag">Suggested</span>' : '') + '</div>';
};
const conflictCard = c => {
  c = Object.assign({}, c, { theirs_by_name: c.theirs_by_name || 'someone else' });
  const reason = c.reason || REASON[c.kind] || '';
  const choices = (c.choices && c.choices.length ? c.choices : ['mine', 'theirs']);
  return '<article class="sy-card" data-cid="' + esc(c.id) + '">' +
    '<div class="sy-hd"><b>' + esc(c.label || App.label(c.table)) + '</b><span>' + esc((HEAD[c.kind] || HEAD.field)(c)) + '</span></div>' +
    '<div class="sy-sides">' + side(c, 'mine', 'You', c.mine_at) + side(c, 'theirs', c.theirs_by_name, c.theirs_at) + '</div>' +
    (c.suggestion ? '<div class="sy-why">' + I.check + '<span>Suggested: <b>' + esc(choiceLabel(c, c.suggestion)) + '</b>' + (why(c, reason) ? ' — ' + esc(why(c, reason)) : '') + '</span></div>' : '') +
    '<div class="sy-acts">' + choices.map(k => '<button type="button" class="btn' + (k === c.suggestion ? ' primary' : '') + '" data-choice="' + esc(k) + '">' + esc(choiceLabel(c, k)) + '</button>').join('') + '</div>' +
    '<div class="sy-cerr" role="alert"></div></article>';
};

let sheet = null;
const openSheet = () => {
  if (!on()) return;
  if (sheet) return;
  const busy = new Set(), gone = new Set();
  const d = App.bsheet({
    title: 'Sort out changes', cls: 'sy-sheet',
    body: '<p class="sy-intro" data-intro></p><div class="sy-cards" data-cards></div>' +
      '<div class="sy-done" data-done hidden><span class="sy-done-ic">' + I.check + '</span><b>All sorted</b><span>Everything is in step with the shared sheet again.</span></div>' +
      '<div class="sy-foot"><button type="button" class="btn" data-later>Later</button></div>',
    onClose: () => { sheet = null; },
  });
  const box = d.querySelector('[data-cards]'), intro = d.querySelector('[data-intro]'), doneEl = d.querySelector('[data-done]'), later = d.querySelector('[data-later]');
  const draw = () => {
    const cs = list().filter(c => !gone.has(String(c.id)));
    const ids = new Set(cs.map(c => String(c.id)));
    box.querySelectorAll('[data-cid]').forEach(el => { if (!ids.has(el.dataset.cid) && !busy.has(el.dataset.cid) && !el.classList.contains('out')) el.remove(); });
    cs.forEach(c => { if (!box.querySelector('[data-cid="' + CSS.escape(String(c.id)) + '"]')) box.insertAdjacentHTML('beforeend', conflictCard(c)); });
    const left = box.querySelectorAll('[data-cid]:not(.out)').length;
    intro.textContent = left ? 'You were both offline and changed the same thing. For each one, pick what to keep. The suggestion is highlighted.' : '';
    intro.hidden = !left;
    doneEl.hidden = !!left || !!box.querySelector('.out');
    later.textContent = left ? 'Later' : 'Done';
    later.classList.toggle('primary', !left);
  };
  box.addEventListener('click', async e => {
    const b = e.target.closest('[data-choice]'); if (!b) return;
    const card = b.closest('[data-cid]'), id = card.dataset.cid;
    if (busy.has(id)) return;
    busy.add(id);
    card.querySelectorAll('[data-choice]').forEach(x => { x.disabled = true; });
    b.classList.add('wait');
    const err = card.querySelector('.sy-cerr'); err.textContent = '';
    const c = list().find(x => String(x.id) === id);
    try {
      await App.sync.resolve(c ? c.id : id, b.dataset.choice);
      gone.add(id);
      card.classList.add('out');
      const rm = () => { card.remove(); busy.delete(id); draw(); };
      card.addEventListener('animationend', rm, { once: true });
      setTimeout(() => { if (card.isConnected) rm(); }, 400);
    } catch (ex) {
      busy.delete(id);
      err.textContent = (ex && ex.message) || 'That did not work. Try again.';
      card.querySelectorAll('[data-choice]').forEach(x => { x.disabled = false; });
      b.classList.remove('wait');
    }
  });
  later.onclick = () => d.close2();
  sheet = { sync: draw };
  draw();
};

/* ---------- clicks: chip (retry / offline note) and "Sort them out" ---------- */
document.addEventListener('click', e => {
  if (!on()) return;
  if (e.target.closest('[data-sync-sort]')) return openSheet();
  if (e.target.closest('[data-sync-dropped]')) return openDropped();
  const c = e.target.closest('[data-sync-act]');
  if (!c) return;
  const act = c.dataset.syncAct;
  if (act === 'offline') return App.toast('Saved on this phone. It syncs by itself when you are back online.');
  if (act === 'rebuild' && App.sync.rebuild) { const m = document.querySelector('dialog[open].menu'); if (m && m.close2) m.close2(); return App.sync.rebuild(); }
  if (act === 'retry' && typeof App.sync.syncNow === 'function') {
    if (c.hasAttribute('data-sync-round') && App.sync.mode && App.sync.mode() === 'remote' && App.sync.rebuild) return App.sync.rebuild();
    c.disabled = true; c.classList.add('busy');
    Promise.resolve().then(() => App.sync.syncNow()).catch(ex => App.toast((ex && ex.message) || 'Still could not sync', true)).then(() => { c.disabled = false; paint(); });
  }
});

/* after every redraw, fill the hosts and mark rows (App.refresh is looked up at boot, so wrapping it here is enough) */
const realRefresh = App.refresh;
App.refresh = function () {
  const p = realRefresh.apply(this, arguments);
  Promise.resolve(p).then(paint, paint);
  return p;
};

/* For phone.js: empty strings when there is no App.sync, so the page is exactly as before. */
App.syncUI = {
  chipHost: () => '',                                                  // the status is on the avatar now
  menuRow: () => (on() ? '<div class="sy-menu" data-sync-menu>' + menuHtml() + '</div>' : ''),
  line: () => (on() ? '<span class="ac-line" data-sync-line>' + lineHtml() + '</span>' : ''),
  on,
  cardHost: () => (on() ? '<div class="sy-host" data-sync-card hidden></div><div class="sy-host" data-look-card hidden></div>' : ''),
  isPending: (table, id) => { if (!on() || typeof App.sync.isPending !== 'function') return false; try { return !!App.sync.isPending(table, Number(id)); } catch (e) { return false; } },
  paint,            // the engine may call this after it defines App.sync late
  open: openSheet,
  openDropped,
  openLook,
  lookAgain: () => lookLoad(true),
};
})();
