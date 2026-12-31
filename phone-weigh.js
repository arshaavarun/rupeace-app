/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: the close-off's pair of scales (owner's pick, 25 Dec 2026, previews/look-and-get-it/closeoff-scales.mp4). Left pan: what RuPeace says; right pan:
   what the bank app, statement or pocket says, filling up as it is typed. The heavier side hangs lower, a pink piece on it is the difference; level with a
   tick when they match. The lean says which side has more, not by how much: a small difference still shows. Used by core/phone-close.js; the switch is
   'closescales' in core/features.js (off: the plain line).
     App.weigh.html(o)            the scales; o: {who: 'Bank app', left: 'the amount in words'}
     App.weigh.start(el, r)       brings them to life: {type(t, over), rest(line)}; r: RuPeace's amount; over: how much more the other side has (− less)
     App.weigh.lean(r, t, over)   degrees: + RuPeace's side is lower, − the other, 0 level */
(function () {
'use strict';
const App = window.App, esc = App.esc;
const num = v => { const n = Number(v); return isFinite(n) ? n : 0; }, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const MOST = 14, LEAST = 6, C = 78, TOP = 12, ARM = 52, FLOOR = 32, FULL = 18;      // degrees at most and at least; the beam's middle; half the beam; the pan's floor; a full block

const lean = (r, t, over) => { const d = num(over); return Math.abs(d) < 0.005 ? 0 : -Math.sign(d) * clamp(MOST * Math.sqrt(Math.abs(d) / Math.max(Math.abs(num(r)), Math.abs(num(t)), Math.abs(d))), LEAST, MOST); };
const tall = (v, most) => (num(v) > 0 ? clamp(FULL * Math.pow(num(v) / Math.max(num(v), num(most)), 0.6), 2.5, FULL) : 0);
/* one step of a real pair of scales: a spring that goes a little past and settles. s: {a: the lean, v: its speed} */
const step = (s, to, dt) => { const n = 4, h = clamp(num(dt), 0, 0.05) / n; for (let i = 0; i < n; i++) { s.v += (110 * (to - s.a) - 8.5 * s.v) * h; s.a += s.v * h; } return s; };
const ends = a => { const k = -a * Math.PI / 180, x = ARM * Math.cos(k), y = ARM * Math.sin(k); return [[C - x, TOP - y], [C + x, TOP + y]]; };

const pan = side => '<g data-pan="' + side + '"><path class="wg-str" d="M0 0L-17 32M0 0L17 32"/><rect class="wg-' + side + '" x="-11" y="32" width="22" height="0" rx="1.5"/><rect class="wg-gap" x="-11" y="26" width="22" height="5" rx="1.5" opacity="0"/>' +
  '<path class="wg-p1" d="M-20 32H0V41H-13Z"/><path class="wg-p2" d="M0 32H20L13 41H0Z"/></g>';
const html = o => '<div class="wg"><div class="wg-g"><div><small>RuPeace</small><b data-l>' + esc(o.left) + '</b></div>' +
  '<svg viewBox="0 0 156 80" aria-hidden="true"><path class="wg-p1" d="M74 74L76.4 12H78V74Z"/><path class="wg-p2" d="M82 74L79.6 12H78V74Z"/><path class="wg-p1" d="M59 78H97L90 72H66Z"/><path class="wg-beam" data-beam d="M26 12H130"/>' + pan('l') + pan('r') +
  '<circle class="wg-p1" cx="78" cy="12" r="5"/><g data-ok opacity="0"><circle class="wg-ok" cx="78" cy="12" r="11"/><path class="wg-tick" d="M73.4 12.3l3.2 3.3l6-6.6"/></g></svg>' +
  '<div><small>' + esc(o.who) + '</small><b data-say role="status" class="nil">—</b></div></div></div>';

/* a long one gets smaller letters, so it never runs into the scales and its sign stays with it */
const fit = b => { b.style.fontSize = ''; const w = b.clientWidth, full = b.scrollWidth; if (w > 0 && full > w) b.style.fontSize = Math.max(7.5, Math.floor(parseFloat(getComputedStyle(b).fontSize) * w / full * 10) / 10) + 'px'; };

const start = (el, r) => {
  const q = k => el.querySelector(k), P = ['l', 'r'].map(s => { const g = q('[data-pan="' + s + '"]'); return { g, block: g.querySelector('.wg-' + s), gap: g.querySelector('.wg-gap') }; });
  const beam = q('[data-beam]'), okEl = q('[data-ok]'), say = q('[data-say]');
  r = num(r);
  let t = 0, over = -r, rested = false, on = false, last = 0;
  const tops = () => { const most = Math.max(r, t); return [tall(r, most), tall(t, most)]; };
  const s = { a: lean(r, 0, -r), v: 0, h: tops(), gap: 0, ok: 0 };
  const goal = () => { const to = lean(r, t, over), same = to === 0; return { to, h: tops(), gap: rested && !same ? 1 : 0, ok: rested && same ? 1 : 0 }; };
  const paint = () => {
    const e = ends(s.a), sway = clamp(s.v * 0.06, -7, 7), heavy = over > 0 ? 1 : 0;
    beam.setAttribute('transform', 'rotate(' + (-s.a).toFixed(2) + ' 78 12)');
    P.forEach((p, i) => { const h = Math.max(0, s.h[i]);
      p.g.setAttribute('transform', 'translate(' + e[i][0].toFixed(2) + ' ' + e[i][1].toFixed(2) + ') rotate(' + sway.toFixed(2) + ')');
      p.block.setAttribute('y', (FLOOR - h).toFixed(2)); p.block.setAttribute('height', h.toFixed(2));
      p.gap.setAttribute('y', (FLOOR - Math.max(h, 5) - 1).toFixed(2)); p.gap.setAttribute('opacity', (i === heavy ? s.gap : 0).toFixed(2)); });
    okEl.setAttribute('opacity', s.ok.toFixed(2)); okEl.setAttribute('transform', 'translate(78 12) scale(' + (0.45 + 0.55 * s.ok).toFixed(3) + ') translate(-78 -12)');
  };
  const land = () => { const g = goal(); s.a = g.to; s.v = 0; s.h = g.h; s.gap = g.gap; s.ok = g.ok; paint(); };
  /* draws only while something moves, and never for a page that has gone */
  const tick = now => {
    if (!el.isConnected) { on = false; return; }
    const dt = last ? (now - last) / 1000 : 1 / 60, g = goal(), k = c => 1 - Math.exp(-Math.min(dt, 0.05) * c); last = now;
    step(s, g.to, dt); s.h = s.h.map((h, i) => h + (g.h[i] - h) * k(11)); s.gap += (g.gap - s.gap) * k(12); s.ok += (g.ok - s.ok) * k(12);
    if (Math.abs(s.v) < 0.05 && Math.abs(g.to - s.a) < 0.02 && s.h.every((h, i) => Math.abs(g.h[i] - h) < 0.05) && Math.abs(g.gap - s.gap) < 0.01 && Math.abs(g.ok - s.ok) < 0.01) { on = false; return land(); }
    paint(); requestAnimationFrame(tick);
  };
  const go = () => { if (App.reduced && App.reduced()) return land(); if (!on) { on = true; last = 0; requestAnimationFrame(tick); } };
  paint(); fit(q('[data-l]'));
  return {
    /* a digit went in or out: the pans follow, the difference waits for the pause */
    type(v, more) { t = Math.max(0, num(v)); over = num(more); rested = false; say.textContent = '—'; say.className = 'nil'; fit(say); go(); },
    /* the typing paused: on the other side only the plus or minus, or that they match (owner, 2026-12-25; the amount itself is in big letters above), and its pink piece or the tick */
    rest(line) { rested = true; const same = lean(r, t, over) === 0; say.textContent = line; say.className = (same ? 'ok' : 'df'); fit(say); go(); },
  };
};
App.weigh = { html, start, lean, tall, step, ends, MOST, LEAST };
})();
