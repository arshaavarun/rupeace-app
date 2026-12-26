/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: the Loans page's top card (owner's pick, 24 Dec 2026): each loan is a paper boat sailing to a lighthouse, its last payment. How far it has
   come is how much of it is repaid, the same as the bar on its own card, which gets a tiny boat too. Yellow dots: still to repay.
   core/phone-scene.js draws the card; the switch is 'loanboats' in core/features.js.
     App.lighthouse.gone(loan)       0…1, how much of a loan is repaid
     App.lighthouse.fleet(loans, w)  [{id, p, x, y, s, front}]: where each boat is; the five with most left, the biggest in front
     App.lighthouse.bar(pct, cls)    a loan's own bar, with its boat */
(function () {
'use strict';
const App = window.App, S = App.scene, { num, clamp } = S;
const H = 98, MOST = 5, X0 = 34, SHORE = 71;                // SHORE: how far from the right side the boats land
const gone = L => { const all = num(L.kind === 'family' ? L.principal : L.released), left = num(L.outstanding); return L.status === 'closed' ? 1 : all > 0.5 ? clamp(1 - left / all, 0, 1) : 0; };
/* front water: the biggest and the fourth; the rest further out, smaller. Two that would lie on each other move apart. */
const LANE = [{ y: 71, s: 1, front: true }, { y: 55, s: .62 }, { y: 55, s: .62 }, { y: 71, s: .8, front: true }, { y: 55, s: .56 }];
const fleet = (loans, w) => {
  const x1 = Math.max(X0 + 60, w - SHORE), all = (loans || []).slice().sort((a, b) => num(b.outstanding) - num(a.outstanding)).slice(0, MOST).map((L, i) => { const p = gone(L); return Object.assign({ id: L.id, p, x: X0 + (x1 - X0) * p }, LANE[i]); });
  const row = all.slice().sort((a, b) => a.x - b.x), gap = (a, b) => (!!a.front === !!b.front ? 23 : 16) * (a.s + b.s);
  for (let i = 1; i < row.length; i++) for (let j = 0; j < i; j++) row[i].x = Math.max(row[i].x, row[j].x + gap(row[i], row[j]));
  if (row.length && row[row.length - 1].x > x1) { row[row.length - 1].x = x1; for (let i = row.length - 2; i >= 0; i--) for (let j = i + 1; j < row.length; j++) row[i].x = Math.min(row[i].x, row[j].x - gap(row[i], row[j])); }
  return all;
};
/* the last point is the very end of it: a card's width is seldom a round number, and the sea stopped a little short of the edge */
const wave = (w, y, amp, cls) => { let d = 'M0 ' + H; for (let i = 0, W = w + 188; i < W + 4; i += 4) { const x = Math.min(i, W); d += 'L' + x + ' ' + (y + amp * Math.sin(x / 188 * Math.PI * 2)).toFixed(1); } return S.svg(w + 188, H, '<path class="' + cls + '" d="' + d + 'V' + H + 'Z"/>'); };
const draw = (st, w, d, m) => {
  const boats = fleet(d.loans, w), o = w - 343, big = boats[0], a = w - 29, y = 50;
  const shore = '<path class="c-l2" d="M' + (268 + o) + ' ' + H + 'C' + (276 + o) + ' 58 ' + (300 + o) + ' 48 ' + w + ' 46V' + H + 'Z"/><path class="c-l1" d="M' + (286 + o) + ' ' + H + 'C' + (296 + o) + ' 66 ' + (316 + o) + ' 58 ' + w + ' 57V' + H + 'Z"/>' +
    '<g transform="translate(' + a + ' ' + y + ')"><path class="c-pap" d="M-6 0L-4-30H0V0Z"/><path class="c-fold" d="M0 0V-30H4L6 0Z"/><path class="c-sun" d="M-5-37H5V-30H-5Z"/><path class="c-pap" d="M0-44-7-37H0Z"/><path class="c-fold" d="M0-44 7-37H0Z"/></g>';
  const ship = b => S.layer('scn-p lh-b', '<div class="lh-r">' + S.svg(44, 30, S.BOAT, '-22 -26 44 30') + '</div>', 'transform:translate(' + b.x.toFixed(1) + 'px,' + b.y + 'px) scale(' + b.s + ')');
  st.innerHTML = S.layer('scn-l', S.svg(w, H, S.sun(w * .49, 48, 12))) + S.layer('scn-l lh-w1', wave(w, 53, 2, 'c-back')) + boats.filter(b => !b.front).map(ship).join('') +
    S.layer('scn-l lh-beam', '', 'left:' + (a - 185) + 'px;top:' + (y - 83.5) + 'px') +
    S.layer('scn-l', S.svg(w, H, shore)) + S.layer('scn-l lh-glow', '', 'left:' + (a - 23) + 'px;top:' + (y - 56.5) + 'px') + S.layer('scn-l lh-w2', wave(w, 68, 2.4, 'c-water')) +
    S.layer('scn-l', S.svg(w, H, big && big.p < .995 && num(d.left) > 0.5 && big.x + 50 < w - 67 ? S.dots('M' + (big.x + 26).toFixed(1) + ' 78H' + (w - 67)) : '')) + boats.filter(b => b.front).map(ship).join('');
  const els = [...st.querySelectorAll('.lh-b')], order = boats.filter(b => !b.front).concat(boats.filter(b => b.front));
  const spots = {}; boats.forEach(b => { spots[b.id] = b.x; });
  const { from: then, gone: ago } = S.change('loanboats', w + JSON.stringify(spots), spots, 2200, {});      // after a payment a boat sails on from where it was
  m.go(st.querySelector('.lh-w1'), [{ transform: 'translateX(-188px)' }, { transform: 'none' }], 14000);
  m.go(st.querySelector('.lh-w2'), [{ transform: 'none' }, { transform: 'translateX(-188px)' }], 9000);
  /* the light goes round: long and bright to each side, and a flash at the lamp as it passes over us */
  const turn = k => Math.cos(k * 2 * Math.PI);
  m.go(st.querySelector('.lh-beam'), S.frames(48, k => ({ transform: 'scaleX(' + turn(k).toFixed(3) + ')', opacity: (.25 + .75 * Math.abs(turn(k))).toFixed(3) })), 9000);
  m.go(st.querySelector('.lh-glow'), S.frames(48, k => { const f = 1 - Math.abs(turn(k)); return { transform: 'scale(' + (.8 + .5 * f * f).toFixed(3) + ')', opacity: (.6 + .4 * f).toFixed(3) }; }), 9000);
  order.forEach((b, i) => {
    const e = els[i], from = then[b.id], tr = x => 'translate(' + x.toFixed(1) + 'px,' + b.y + 'px) scale(' + b.s + ')';
    if (from !== undefined && Math.abs(from - b.x) > 1) m.play(e, [{ transform: tr(from) }, { transform: tr(b.x) }], 2200, {}, ago);
    m.go(e.firstChild, S.frames(60, k => { const r = k * 2 * Math.PI + i * 1.7; return { transform: 'translate(' + (3 * Math.sin(r)).toFixed(2) + 'px,' + (1.7 * Math.sin(r * 3)).toFixed(2) + 'px) rotate(' + (3.6 * Math.sin(r * 3 + 1.2) + 1.2 * Math.sin(r * 5)).toFixed(2) + 'deg)' }; }), 13000);
  });
};
S.add('loanboats', { h: H, draw });
/* d: {loans, left, monthly, pct, free, freeLabel, split}; free and freeLabel: App.loanFree (core/phone-ahead.js); split: the line under the total when friends and family lent some of it */
const card = d => S.card('loanboats', { label: 'Still to repay', big: App.money(d.left), note: d.split, data: d,
  foot: [['A month', App.money(d.monthly)], ['Of income', d.pct === null ? '—' : d.pct + '%'], [d.freeLabel || 'Loan-free', d.free ? App.esc(App.month(d.free)) : '—']] });
const bar = (pct, cls) => { const p = clamp(num(pct), 0, 100).toFixed(1); return '<div class="ph-bar lh-bar' + (cls ? ' ' + cls : '') + '"><i style="width:' + p + '%"></i><span style="left:' + p + '%" aria-hidden="true">' + S.svg(26, 18, S.BOAT, '-22 -26 44 30') + '</span></div>'; };
App.lighthouse = { gone, fleet, card, bar };
})();
