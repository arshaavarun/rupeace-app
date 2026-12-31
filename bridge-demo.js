/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — demo mode's switch (25 Dec 2026): Account › App owner › Demo mode, only on the app owner's own phone (the
   same check as Give Gold: App.gold.ownerMaybe). What demo mode is: demo-seal.js. Part of the link to Google, last.
   Turning it off opens the app at its lock, so only the phone's owner gets back to the real figures.
     App.demo {on, row(el)}   the row on the Account page (core/core.js calls it) */
(function () {
'use strict';
const D = window.RPDemo, B = window.App && App.br;
if (!D || !B) return;
const allowed = () => !!(App.features && App.features.on('demo'));
if (D.on && !allowed()) { D.stop(); return; }
const waitFor = (p, ms) => Promise.race([Promise.resolve(p).catch(() => {}), B.wait(ms)]);

function row(el) {
  if (!allowed() || !(D.on || (D.owner() && App.gold && App.gold.ownerMaybe()))) return;
  const html = '<button type="button" class="ph-row" role="switch" data-demo aria-checked="' + D.on + '"><span class="ic" style="--h:#3aaea3">' + App.ico('family') + '</span><span class="nm"><b>Demo mode</b><span>A made-up family, to show others</span></span>' +
    '<span class="pss-sw" style="width:auto;min-height:0;padding:0" aria-checked="' + D.on + '" aria-hidden="true"><i></i></span></button>';
  const mine = el.querySelector('[data-givegold]'), at = el.querySelector('.ac-out') || el.querySelector('.ac-del');
  if (el.querySelector('[data-demo]') || (!mine && !at)) return;
  if (mine) mine.insertAdjacentHTML('afterend', html);
  else at.insertAdjacentHTML('beforebegin', '<div class="ph-cap"><span>App owner</span></div><div class="ph-card ph-list">' + html + '</div>');
  el.querySelector('[data-demo]').onclick = turn;
}
let busy = false;
async function turn() {
  if (busy) return;
  busy = true;
  try {
    if (D.on) return D.stop();
    if (!(await App.confirm('RuPeace opens with a made-up family. Your own data stays as it is, hidden, until you turn this off here and unlock.', { title: 'Demo mode', okLabel: 'Turn on' }))) return;
    if (App.sync && App.sync.status && App.sync.status().pending) await waitFor(App.sync.syncNow(), 4000);   // it waits safely either way
    if (!D.start()) App.toast('Demo mode could not start on this phone.', true);
  } finally { busy = false; }
}
App.demo = { on: D.on, row };
if (!D.on) {
  if (D.why()) setTimeout(() => App.toast('Demo mode could not start on this phone.', true), 2500);
  return;
}

/* ---------- on: no lock to pass, and nothing that ends or shares the family ---------- */
B.appLock = () => Promise.resolve();
const not = t => async () => { App.toast(t, 'info'); };
App.signOut = not('To leave the demo, turn off Demo mode above.');
App.deleteMyData = async () => { throw new Error('Not in demo mode'); };
if (App.security) {
  App.security.changePin = async () => { App.toast('Not in demo mode', 'info'); return false; };
  App.security.askPin = async () => false;
  App.security.lockNow = () => Promise.resolve();
}
if (App.news) App.news.home = () => {};                              // What's new is for the real app
/* said once at each opening, so nobody adds real entries here by mistake: they are gone when the app closes */
App.whenUnlocked(() => setTimeout(() => App.toast('Demo mode'), 1800));
})();
