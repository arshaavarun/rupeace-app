/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace's paper boat, one drawing for the whole app (owner, 31 Dec 2026): Home's This month card, the Loans page (its card and each loan's
   bar), the helper's boat to play with, and the message at the top after a sync (core/top-sea.js). Change it here, once.
   Everyone has the white paper boat. With Gold it is gold paper with folds and light on its edges (the owner's pick, "D2"); both are in every
   picture and the page's class 'gold-boat' says which one shows (app.css), so a plan that starts or ends needs nothing drawn again.
     App.boat.parts(place)      the boat, for inside an svg with the box App.boat.BOX. place 'page': on the page's own background, not on a card
     App.boat.svg(w, h, place)  the whole picture
     App.boat.mirror()          upside down, for its reflection: it ends at the water line
     App.boat.gold(yes)         show the gold one (core/gold.js, when the plan is known) */
(function () {
'use strict';
const App = window.App, doc = window.document, root = doc && doc.documentElement;
const BOX = '-22 -26 44 30';
const paper = (l, r) => '<g class="bt-p"><path class="c-pap" d="M0-25-12-7H0ZM-21-8H0' + l + '"/><path class="c-fold" d="M0-25 12-7H0ZM0-8H21' + r + '"/></g>';
const FOLDS = '<path class="bt-l" d="M-20.4-7.75H20.4M0-24.3V-8.2"/>';
/* its four sides, and the shade where the sail goes in behind the hull. k: 'c' on a card, 'p' on the page */
const gilt = (k, l, r) => { const f = n => 'fill="url(#gb-' + k + n + ')"'; return '<g class="bt-g bt-g' + k + '"><path ' + f('a') + ' d="M0-25-12-7H0Z"/><path ' + f('b') + ' d="M0-25 12-7H0Z"/><path ' + f('s') + ' d="M-8-13H8L12-7H-12Z"/><path ' + f('c') + ' d="M-21-8H0' + l + '"/><path ' + f('d') + ' d="M0-8H21' + r + '"/>' + FOLDS + '</g>'; };
const whole = ['V3H-12Z', 'L12 3H0Z'], cut = ['V0H-15Z', 'L15 0H0Z'];
const parts = place => paper(...whole) + gilt(place === 'page' ? 'p' : 'c', ...whole);
const svg = (w, h, place) => '<svg width="' + w + '" height="' + h + '" viewBox="' + BOX + '" aria-hidden="true">' + parts(place) + '</svg>';
const mirror = () => '<svg width="44" height="30" viewBox="-22 -1 44 30" aria-hidden="true"><g transform="scale(1 -1)">' + paper(...cut) + gilt('c', ...cut) + '</g></svg>';

/* the gold's colours stand once in the page; app.css has them (--gb-*), deeper on a light page so the boat stays easy to see */
const inks = () => {
  if (doc.getElementById('gb-inks') || !doc.body) return;
  const g = (id, a, b) => '<linearGradient id="gb-' + id + '" gradientUnits="userSpaceOnUse" x1="' + a[0] + '" y1="' + a[1] + '" x2="' + a[2] + '" y2="' + a[3] + '">' + b + '</linearGradient>', AT = { a: [-2, -25, -8, -7], b: [0, -25, 8, -7], c: [-20, -8, -4, 3], d: [2, -8, 16, 3] };
  const stop = (o, v, op) => '<stop offset="' + o + '" style="stop-color:var(--gb-' + v + ')' + (op === undefined ? '' : ';stop-opacity:' + op) + '"/>';
  const d = doc.createElement('div'); d.id = 'gb-inks'; d.setAttribute('aria-hidden', 'true');
  d.innerHTML = '<svg width="0" height="0"><defs>' + ['c', 'p'].map(k => Object.keys(AT).map(n => g(k + n, AT[n], stop(0, k + n + 1) + stop(1, k + n + 2))).join('') + g(k + 's', [0, -13, 0, -8], stop(0, k + 's', 0) + stop(1, k + 's', .3))).join('') + '</defs></svg>';
  doc.body.append(d);
};
const gold = yes => { if (!root || !root.classList) return; if (yes) inks(); root.classList.toggle('gold-boat', !!yes); };
App.boat = { BOX, parts, svg, mirror, gold };
/* as it was at the last opening, before the plan is read: never white first and gold a moment later */
let last = false; try { last = localStorage.getItem('rp.goldlook') === '1'; } catch (e) { /* the white one */ }
gold(last);
})();
