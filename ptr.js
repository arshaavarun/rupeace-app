/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* Pull down to sync, on every page: at the top of a page (no pop-up open) pull down and a round sync button drops in,
   turning as you pull. Let go past the line: it spins while this phone syncs with Google and the page is redrawn, then
   slides away, and a small note with the same symbol says how it went: a green tick ("Synced") or a red cross and why
   (the app keeps trying on its own). With no App.sync (no copy on this phone) it just redraws the page. */
(function () {
'use strict';
const App = window.App;
const PULL = 72, MAX = 118;                                     // px pulled (after the drag is damped) to sync / at most
const SYNC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M20 11a8 8 0 0 0-14.7-4.3M4 5v4h4"/><path d="M4 13a8 8 0 0 0 14.7 4.3M20 19v-4h-4"/></svg>';
const TICK = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
const CROSS = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg>';

let ball = null, note = null, noteT = 0;
const make = () => {
  if (ball) return;
  ball = document.createElement('div'); ball.className = 'ptr'; ball.setAttribute('aria-hidden', 'true');
  ball.innerHTML = '<svg class="ring" viewBox="0 0 38 38"><circle cx="19" cy="19" r="16"/></svg><span class="i">' + SYNC + '</span>';
  note = document.createElement('div'); note.className = 'ptr-note'; note.setAttribute('role', 'status'); note.setAttribute('aria-live', 'polite');
  document.body.append(ball, note);
};

/* where a pull may start: at the very top, nothing open over the page, not in something that scrolls on its own */
const blocked = t => window.scrollY > 0 || document.documentElement.classList.contains('sheet-lock') ||
  document.querySelector('dialog[open], .rp-lock') || (t && t.closest && t.closest('dialog, .rp-lock, input, textarea, select, [data-no-ptr]')) ||
  (() => { for (let e = t; e && e !== document.body; e = e.parentElement) if (e.scrollTop > 0) return true; return false; })();

let y0 = null, x0 = 0, d = 0, busy = false, armed = false;
const place = px => {
  ball.style.transition = 'none';
  ball.style.transform = 'translate(-50%,' + Math.round(px * 0.75 - 24) + 'px)';
  ball.style.opacity = Math.min(1, px / 40);
  ball.querySelector('.i').style.transform = 'rotate(' + Math.round(px / PULL * 300) + 'deg)';
  ball.classList.toggle('armed', px >= PULL);
};
const away = () => { ball.style.transition = ''; ball.style.transform = ''; ball.style.opacity = ''; ball.classList.remove('armed', 'spin'); };

document.addEventListener('touchstart', e => {
  if (busy || e.touches.length !== 1 || blocked(e.target)) { y0 = null; return; }
  y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; d = 0; armed = false;
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (y0 === null) return;
  const dy = e.touches[0].clientY - y0, dx = e.touches[0].clientX - x0;
  if (d === 0 && (dy <= 4 || Math.abs(dx) > dy || window.scrollY > 0)) { if (dy < 0 || Math.abs(dx) > 8) y0 = null; return; }   // a scroll or a swipe, not a pull
  make();
  d = Math.min(MAX, dy * 0.5);
  armed = d >= PULL;
  place(d);
}, { passive: true });
const end = () => {
  if (y0 === null) return;
  y0 = null;
  if (!ball || !d) return;
  if (!armed) { away(); return; }
  run();
};
document.addEventListener('touchend', end, { passive: true });
document.addEventListener('touchcancel', () => { y0 = null; if (ball && !busy) away(); }, { passive: true });

function say(ok, title, sub) {
  clearTimeout(noteT);
  note.innerHTML = '<span class="b">' + SYNC + '<i class="' + (ok ? 'ok' : 'no') + '">' + (ok ? TICK : CROSS) + '</i></span><span><b>' + App.esc(title) + '</b>' +
    (sub ? '<small>' + App.esc(sub) + '</small>' : '') + '</span>';
  note.classList.add('show');
  noteT = setTimeout(() => note.classList.remove('show'), ok ? 2200 : 3800);
}

async function run() {
  busy = true;
  make();
  ball.style.transition = '';
  ball.style.transform = 'translate(-50%, 56px)'; ball.style.opacity = 1;
  ball.classList.remove('armed'); ball.classList.add('spin');
  const t0 = Date.now();
  let res = { ok: true }, err = null;
  try {
    if (App.sync && typeof App.sync.syncNow === 'function') res = (await App.sync.syncNow()) || { ok: true };
    await App.refresh();
  } catch (e) { err = e; }
  if (Date.now() - t0 < 600) await new Promise(r => setTimeout(r, 600 - (Date.now() - t0)));   // long enough to see it spin
  away();
  let st = {};
  try { st = (App.sync && App.sync.status && App.sync.status()) || {}; } catch (e) { st = {}; }
  const n = Number(st.pending) || 0;
  if (!err && res.ok !== false) say(true, 'Synced', !App.sync ? 'Up to date' : n ? n + ' change' + (n > 1 ? 's' : '') + ' still to go' : 'Everything is on Google');
  else if (res.offline || navigator.onLine === false) say(false, 'Couldn’t sync', 'No connection · will try again');
  else if (res.signin) say(false, 'Couldn’t sync', 'Sign in again to carry on');
  else say(false, 'Couldn’t sync', String((err && err.message) || st.error || 'Will try again shortly').slice(0, 80));
  busy = false;
}
App.pullSync = run;            // for a test
})();
