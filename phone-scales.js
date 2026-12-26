/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: Worth's top card, a pair of scales (owner's pick, 24 Dec 2026). Left pan: what is yours (bank and cash, savings); right pan, in yellow: what
   is owed. The more it leans to the left, the better. Core/phone-scene.js draws the card; the switch is 'worthscales' in core/features.js.
     App.scales.lean(own, owe)              how far it leans, in degrees: + to your side, − to what is owed, 0 level
     App.scales.card({bank, saved, owed})   the card */
(function () {
'use strict';
const App = window.App, S = App.scene, { num, clamp } = S;
const MOST = 11, ARM = 92, TOP = 25, H = 120;               // degrees it leans at most; half the beam; where the beam rests; the picture's height
const lean = (own, owe) => {
  const a = Math.max(0, num(own)), b = Math.max(0, num(owe)), t = a + b > 0.5 ? (a - b) / (a + b) : 0;
  return Math.abs(a - b) < 0.5 ? 0 : Math.sign(t) * clamp(MOST * Math.abs(t) ** .6, 1.5, MOST);
};
const ends = (a, c) => { const r = a * Math.PI / 180, x = ARM * Math.cos(r), y = ARM * Math.sin(r); return { l: [c - x, TOP + y], r: [c + x, TOP - y] }; };   // where the pans hang
/* one pan with its strings; blocks: [[amount, class]…], as tall as they are against the biggest of all */
const pan = (blocks, most, word, cls, wide, z = 1) => {
  const b = blocks.filter(k => k[0] > 0.5), bw = 22, x0 = -(b.length * bw + (b.length - 1) * 2) / 2;
  return '<path class="l-pap" opacity=".65" d="M0 0-' + wide + ' 38M0 0 ' + wide + ' 38"/>' +
    b.map(([v, k], i) => { const h = clamp(27 * v / most, 4, 27).toFixed(1); return '<rect class="' + k + '" x="' + (x0 + i * (bw + 2)) + '" y="' + (38 - h) + '" width="' + bw + '" height="' + h + '"/>'; }).join('') +
    '<path class="c-pap" d="M-' + (wide + 4) + ' 38H0V48H-' + (wide - 8) + 'Z"/><path class="c-fold" d="M0 38H' + (wide + 4) + 'L' + (wide - 8) + ' 48H0Z"/><text class="' + cls + '" x="0" y="' + (51.5 + 9 / z).toFixed(1) + '" text-anchor="middle">' + word + '</text>';
};
const draw = (st, w, d, m) => {
  const c = w / 2, bank = num(d.bank), saved = Math.max(0, num(d.saved)), owed = Math.max(0, num(d.owed)), over = Math.max(0, -bank), to = lean(Math.max(0, bank) + saved, owed + over);
  const most = Math.max(1, bank, saved, owed, over), box = '-46 0 92 64', at = a => ends(a, c), tr = p => 'translate(' + p[0].toFixed(2) + 'px,' + p[1].toFixed(2) + 'px)';
  st.innerHTML = S.layer('scn-l', S.svg(w, H, S.hill(w, H, 94) +
      '<path class="c-pap" d="M' + (c - 5) + ' ' + (H - 6) + 'L' + (c - 2) + ' ' + TOP + 'H' + c + 'V' + (H - 6) + 'Z"/><path class="c-fold" d="M' + (c + 5) + ' ' + (H - 6) + 'L' + (c + 2) + ' ' + TOP + 'H' + c + 'V' + (H - 6) + 'Z"/><path class="c-pap" d="M' + (c - 22) + ' ' + (H - 5) + 'H' + (c + 22) + 'L' + (c + 14) + ' ' + (H - 11) + 'H' + (c - 14) + 'Z"/>')) +
    S.layer('scn-p sc-beam', S.svg(200, 14, '<path class="l-pap" stroke-width="4" stroke-linecap="round" d="M8 7H192"/>'), 'left:' + c + 'px;top:' + TOP + 'px') +
    S.layer('scn-p sc-pl', S.svg(92, 64, pan([[bank, 'c-l1'], [saved, 'c-l2']], most, 'Yours', '', 30, m.z), box)) +
    S.layer('scn-p sc-pr', S.svg(92, 64, pan([[owed, 'c-dot'], [over, 'c-dot2']], most, 'Owed', 't-dot', 30, m.z), box)) +
    S.layer('scn-l', S.svg(w, H, '<circle class="c-sun" cx="' + c + '" cy="' + TOP + '" r="5"/>'));
  const q = k => st.querySelector(k), beam = q('.sc-beam'), pl = q('.sc-pl'), pr = q('.sc-pr'), pose = a => { const e = at(a); return ['rotate(' + (-a).toFixed(2) + 'deg)', tr(e.l), tr(e.r)]; };
  [beam, pl, pr].forEach((e, i) => { e.style.transform = pose(to)[i]; });
  const { from, gone } = S.change('worthscales', to.toFixed(2), to, 2400, 0);      // level the first time, then from how it leaned last
  /* swings to where it belongs, going a little past it, then sways gently for ever */
  const swing = k => to + (from - to) * Math.exp(-3.6 * k) * Math.cos(9 * k) * (1 - k * k * k), sway = k => to + .7 * Math.sin(k * 2 * Math.PI);
  [beam, pl, pr].forEach((e, i) => {
    if (Math.abs(from - to) > .3) m.play(e, S.frames(60, k => ({ transform: pose(swing(k))[i] })), 2400, { easing: 'linear' }, gone);
    m.play(e, S.frames(40, k => ({ transform: pose(sway(k))[i] })), 7000, { easing: 'linear', iterations: Infinity, delay: Math.abs(from - to) > .3 ? 2400 : 0 }, gone);
  });
};
S.add('worthscales', { h: H, draw });
const card = d => {
  const bank = num(d.bank), saved = num(d.saved), owed = num(d.owed), net = bank + saved - owed;
  return S.card('worthscales', { label: 'Family net worth', big: App.money(net), after: net > 0.5 ? 'is yours' : net < -0.5 ? 'more is owed' : '', data: d,
    foot: [['Bank &amp; cash', App.money(bank)], ['Savings', App.money(saved)], ['Owed', App.money(owed), owed > 0.5]] });
};
App.scales = { lean, ends, card, MOST };
})();
