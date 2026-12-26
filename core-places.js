/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* Going back: the one list of the pages you came through (loaded after core.js, before the screens).
   Before 23 Dec 2026 there were two such lists (here and in phone-settings.js) and a page above written in by hand, and
   they drifted apart: Recurring sent you up to Account, Account sent you back to Recurring, for ever. Now every way back
   (a page's ‹, the phone's Back, a page that moves you on) uses this list, and going back only ever makes it shorter, so
   it always ends at Home.
     App.goBack(parent)  the page you came from, with where you were on it; parent when there is none (a link, a refresh)
     App.goUp(h)         that page: gone back to when you came through it, else put in this one's place
     App.swap(h)         h takes this page's place (an old link, a deleted loan), so Back never lands here again
     App.rename(h)       the same page under a new address (a row that got its real id); nothing is drawn again
     App.BACK            the ‹ buttons
     App.landY, App.landBack   where the page now opening lands, and whether it is being gone back to (core-motion.js)
   A page opens at its top. A tab or an Ahead tile is a fresh start: what came before it is forgotten.
   Each place carries its number in the browser's own history (history.state.rp), so going back lands exactly there. */
(function () {
'use strict';
const App = window.App;
App.BACK = '[data-back], .ah-back, [data-acc-back], [data-evback], [data-sxcancel]';
const norm = h => String(h || '').replace(/^#?\/?$/, '#/home'), here = () => norm(location.hash);
const stampOf = () => { const s = history.state; return s && typeof s.rp === 'number' ? s.rp : null; };
const stamp = (n, h) => { try { history.replaceState({ rp: n }, '', h || location.href); } catch (e) { /* an older browser */ } };
const MAX = 60, WAIT = 500;
let n0 = stampOf(), backAt = 0, fresh = false, swapTo = null, going = 0;
if (n0 == null) stamp(n0 = 0);
let places = [{ h: here(), y: 0, n: n0 }];
const top = () => places[places.length - 1], prev = () => places[places.length - 2];
const lastOf = h => { for (let k = places.length - 2; k >= 0; k--) if (places[k].h === h) return k; return -1; };
App.landY = 0; App.landBack = false;
try { history.scrollRestoration = 'manual'; } catch (e) { /* an older browser */ }

document.addEventListener('click', e => {
  if (!e.target.closest) return;
  if (e.target.closest(App.BACK)) backAt = Date.now();
  const t = e.target.closest('.bnav a[href], .ahead-pick [data-go]');
  if (t) fresh = norm(t.getAttribute('href') || t.dataset.go) !== here();
}, true);
// a link to the page you are on takes the number off it without a hashchange: put it back
window.addEventListener('popstate', () => { if (stampOf() == null && here() === top().h) stamp(top().n); });

window.addEventListener('hashchange', () => {
  const h = here(), st = stampOf(), cur = top(), swapped = swapTo === h, asked = Date.now() - backAt < 1000;
  cur.y = window.scrollY;                                          // the page being left is still on screen
  clearTimeout(going); going = 0; swapTo = null; backAt = 0;
  let at = -1;
  if (st != null) at = places.findIndex(p => p.n === st);           // gone back (or forward) in the browser's history
  else if (!fresh && !swapped && asked) at = lastOf(h);             // a ‹ that is a link to its page
  if (at >= 0) {
    places.length = at + 1;
    if (st == null) { top().n = cur.n + 1; stamp(top().n); }
  } else if (swapped) { places[places.length - 1] = { h, y: 0, n: cur.n }; stamp(cur.n); }
  else {
    const n = st != null ? st : cur.n + 1;
    if (fresh) places = []; else if (st != null) places = places.filter(p => p.n < st);
    places.push({ h, y: 0, n }); if (places.length > MAX) places.shift();
    if (st == null) stamp(n);
  }
  top().h = h;
  App.landBack = at >= 0; App.landY = at >= 0 ? top().y : 0;
  fresh = false;
});

const put = h => { swapTo = h; location.replace(h); };
/* back to places[k] through the browser's history; when that goes nowhere, the page is put here instead, so a Back
   never does nothing */
const goTo = k => {
  if (going) return;
  const p = places[k];
  going = setTimeout(() => { going = 0; places.splice(k, places.length - k - 1); put(p.h); }, WAIT);
  history.go(p.n - top().n);
};
App.goUp = h => { h = norm(h); if (h === here()) return; const k = lastOf(h); if (k >= 0) goTo(k); else put(h); };
App.goBack = parent => { const p = prev(); if (p && p.h !== here()) goTo(places.length - 2); else App.goUp(parent || '#/home'); };
App.swap = h => { h = norm(h); if (h === here()) return; if (prev() && prev().h === h) goTo(places.length - 2); else put(h); };
App.rename = h => { stamp(top().n, h); top().h = here(); };
App.places = () => places.map(p => p.h);
})();
