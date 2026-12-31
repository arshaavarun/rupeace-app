/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: a page with nothing on it yet. The page's own moving card, resting: the lighthouse with no boats, the piggy waiting for its first coin, level
   scales, the runner in the sun with his glass, the train at its station (core/phone-train.js); Events gets a packed bag under a string of flags. One line says what to add; the + is where it
   always is. Same size as every other card (core/phone-scene.js); the switch is 'emptycards' in core/features.js.
     App.emptyCard(page)   'loans' | 'savings' | 'bombs' | 'events' | 'recurring' | 'worth': the card, or '' when it is switched off (the page then says it in words) */
(function () {
'use strict';
const App = window.App, S = App.scene, A = App.runArt;

/* ---------- the runner, resting (owner, 24 Dec 2026): dark glasses on, he takes a sip through his straw, lowers the glass with a little "ahh", leans
   back into the sun with his feet tapping while a breeze goes by, and takes the next sip. The glass never gets empty. One round is ROUND seconds ---------- */
const H = 128, G = A.G, K = 1.5, SEAT = 9, ROUND = 6;        // SEAT: how high the little mound is he sits on
const clip = u => Math.max(0, Math.min(1, u)), ease = u => { const q = clip(u); return q * q * (3 - 2 * q); }, mix = (a, b, u) => a + (b - a) * u, TAU = 2 * Math.PI;
const over = u => { const q = clip(u) - 1; return 1 + 2.9 * q * q * q + 1.9 * q * q; };                 // goes a little too far and settles
/* t seconds into a round: up 0…1 the glass at his mouth, sip drinking, back leaning into the sun, ahh the breath after it, wind the breeze on him, gone how far it is across */
const restAt = t => ({ up: ease((t - .1) / .5) * (1 - ease((t - 1.95) / .5)), sip: ease((t - .6) / .15) * (1 - ease((t - 1.75) / .2)), back: t < 1.9 ? 1 - ease(t / .55) : over((t - 1.95) / .85), ahh: clip((t - 2.25) / .9), wind: ease((t - 2.7) / .6) * (1 - ease((t - 4.7) / .9)), gone: (t - 2.5) / 2.9 });
const wisp = (c, x, y, z, a) => { if (a > .01) { c.save(); c.globalAlpha = a; c.translate(x, y); c.scale(z, z); A.line(c, 'M-34 0H18q8 0 8-6t-6-6q-5 0-5 4M-52 5H4', '#fff', 1.6); c.restore(); } };
const rest = (c, w, s) => {
  const t = s % ROUND, { up, sip, back, ahh, wind, gone } = restAt(t), p = Object.assign({}, A.POSE.sit), calm = 1 - up, breath = Math.sin(s * TAU / 3) * calm, gulp = Math.sin(s * TAU / .375) * sip, tap = q => Math.max(0, Math.sin(s * TAU / .75 + q)) * calm, x = w / 2 - 10;
  [[0, 0, 1, .55], [.14, 21, .75, .4]].forEach(([d, y, z, a]) => { const u = (gone - d) / .86; if (u > 0 && u < 1) wisp(c, mix(-40, w + 60, u), 60 + y + 3 * Math.sin(u * 5), z, a * Math.sin(Math.PI * u)); });
  [[-46, 7, 0], [-40, 10, .5], [-35, 6, 1], [44, 9, 1.8], [50, 6, 2.2]].forEach(([dx, h, k]) => { const b = 1.2 * Math.sin(s * TAU / 3 + k) + wind * (5 + 1.6 * Math.sin(s * TAU / .6 + k)), gx = w / 2 + dx, gy = G - (Math.abs(dx) > 42 ? 5 : 7.5); A.line(c, 'M' + gx + ' ' + gy + 'q0 ' + (-h * .6).toFixed(2) + ' ' + b.toFixed(2) + ' ' + (-h).toFixed(2), '#7fd0b9', 2); });
  p.lean = mix(-11, -21, back) + breath + .7 * gulp - .8 * wind; p.hh = 3.4 + .3 * breath; p.f1x = 17.5 - .6 * tap(0); p.f1y = 2.6 * tap(0); p.f2x = 16 + .4 * tap(Math.PI); p.f2y = 1.5 + 2.4 * tap(Math.PI);
  A.man(c, { x, sits: true, lift: SEAT, k: K, p, mood: up > .8 ? 'sun' : 'bask', a: 1, fx: mix(3.6, 2.8, up), fy: mix(-1.8, 0, up), glass: { straw: ease((up - .5) / .5), flow: sip, run: s, level: .74 + .02 * gulp, up: 0, tilt: 0, at: [mix(14.4, 13, up), mix(6.5, 2, up)] } });
  if (ahh > 0 && ahh < 1) { const out = ease(ahh * 1.8), hx = x - 7, hy = G - SEAT - 37; c.save(); c.globalAlpha = .9 * Math.min(1, 3 * (1 - ahh)); [-62, -36, -10].forEach(d => { const a = d * Math.PI / 180, r = 18 + 5 * out, l = 6 * Math.sin(Math.PI * Math.min(1, .15 + ahh * .85)); A.line(c, 'M' + (hx + r * Math.cos(a)).toFixed(2) + ' ' + (hy + r * Math.sin(a)).toFixed(2) + 'L' + (hx + (r + l) * Math.cos(a)).toFixed(2) + ' ' + (hy + (r + l) * Math.sin(a)).toFixed(2), '#ffe7b0', 2.2); }); c.restore(); }   // "ahh": three little lines by his face
};
S.add('bombrest', { h: H, cut: 22, sw: 'emptycards', draw(st, w, d, m) {
  st.innerHTML = S.layer('scn-l', S.svg(w, H, S.hill(w, G, 92) + '<path class="c-l2" d="M' + (w / 2 - 62) + ' ' + G + 'C' + (w / 2 - 38) + ' ' + (G - SEAT * 1.45) + ' ' + (w / 2 + 34) + ' ' + (G - SEAT * 1.45) + ' ' + (w / 2 + 62) + ' ' + G + 'Z"/><rect class="c-bed" x="0" y="' + G + '" width="' + w + '" height="' + (H - G) + '"/>')) + '<div class="scn-p be-sun" style="left:' + w * .74 + 'px;top:44px"><b></b><i></i></div><canvas class="run-cv" style="top:0"></canvas>';
  m.go(st.querySelector('.be-sun b'), S.frames(24, k => ({ transform: 'scale(' + (1 + .14 * Math.sin(k * 2 * Math.PI)).toFixed(3) + ')' })), 6000);   // warm and slow
  m.paint(st.querySelector('canvas'), w, H, (c, ms) => rest(c, w, ms == null ? 4 : ms / 1000 % 960));
} });

/* ---------- a packed bag, and flags in the breeze ---------- */
const B = 100, FLAGS = 9, LOOK = ['c-pap', 'c-l1', 'c-fold', 'c-l2'];
S.add('eventbag', { h: B, sw: 'emptycards', draw(st, w, d, m) {
  const x = w / 2, sag = u => 12 + 22 * 4 * u * (1 - u), at = i => (i + .5) / FLAGS;
  let rope = ''; for (let i = 0; i <= 40; i++) rope += (i ? 'L' : 'M') + (w * i / 40).toFixed(1) + ' ' + sag(i / 40).toFixed(1);
  st.innerHTML = S.layer('scn-l', S.svg(w, B, S.hill(w, B, 74) + '<path class="l-fold" d="' + rope + '" stroke-width="1.600" opacity=".8"/><rect class="c-bed" x="0" y="' + (B - 6) + '" width="' + w + '" height="6"/>' +
      '<g transform="translate(' + x + ' ' + (B - 6) + ')"><path class="l-pap" d="M-9-36V-41Q-9-44-6-44H6Q9-44 9-41V-36" stroke-width="3"/><path class="c-pap" d="M-25-36H0V0H-25Q-29 0-29-4V-32Q-29-36-25-36Z"/><path class="c-fold" d="M0-36H25Q29-36 29-32V-4Q29 0 25 0H0Z"/>' +
      '<path class="c-l2" d="M-19-36H-13V0H-19ZM13-36H19V0H13Z"/><circle class="c-l1" cx="0" cy="-18" r="6"/></g>')) +
    Array.from({ length: FLAGS }, (_, i) => S.layer('scn-p ev-flag', S.svg(18, 18, '<path class="' + LOOK[i % 4] + '" d="M1 0H17L9 16Z"/>'), 'left:' + (w * at(i)).toFixed(1) + 'px;top:' + sag(at(i)).toFixed(1) + 'px')).join('');
  st.querySelectorAll('.ev-flag').forEach((e, i) => m.go(e, S.frames(24, k => ({ transform: 'rotate(' + (6 * Math.sin(k * 2 * Math.PI + i * .8) + 2).toFixed(2) + 'deg)' })), 3600));
} });

const MORE = {
  loans: () => ['loanboats', 'Loans', 'No loans yet', 'Tap + to add a home, car, personal or gold loan, or money you borrowed.', { loans: [], left: 0 }],
  savings: () => ['savepiggy', 'Savings', 'No savings places yet', 'Tap + to add your mutual funds, PPF, EPF, NPS, FDs and so on.', { sum: { put: 0, target: 1, still: 1, fill: 0 }, month: 'none' }],
  bombs: () => ['bombrest', 'Bombs', 'No bombs yet', 'Tap + to add a big amount you know is coming: a bonus, a delivery, stamp duty.', {}],
  events: () => ['eventbag', 'Events', 'No events yet', 'Tap + to add a trip or a festival with a rough budget.', {}],
  recurring: () => ['trainrest', 'Recurring', 'No recurring payments yet', 'Tap + to add your rent, EMIs, SIPs and subscriptions.', {}],
  worth: () => ['worthscales', 'Family net worth', 'Nothing to weigh yet', 'Add your savings and loans under Ahead, the last button below.', { bank: 0, saved: 0, owed: 0 }],
};
App.emptyCard = page => {
  if (!Object.keys(MORE).includes(page) || (App.features && !App.features.on('emptycards'))) return '';
  const [id, label, big, line, data] = MORE[page]();
  return S.on(id) ? S.card(id, { label, big, words: true, line, data }) : '';
};
})();
