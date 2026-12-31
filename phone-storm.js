/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: lightning over the rough sea (Home's This month card, core/phone-month.js; owner, 30 Dec 2026: "we need to add thunder to it").
   Each strike of a round comes down at another place and lights the clouds and the water where it hits; every fourth is far away: only its light. The further
   below the line, the more often it strikes. When little of the month's money is left (hit) every second one goes into the boat's mast, and the boat jumps.
   The bolts stand behind the waves, the boat and the words, and take their way round the words; only a soft light falls on the water in front.
   Never more than two flashes in a second, for eyes that cannot take flashing; none at all when the phone asks for less movement. Everything runs on the boat's
   own clock, so where the mast is at each strike is known beforehand; only see-through and place change, so the phone's graphics part does it all.
     App.storm.plan(tough, LOOP, hit)   the strikes of one round: [{t, at, kind}]: when (ms), where (0 to 1 across), 'sea', 'far' or 'boat'
     App.storm.draw(o)                  o: sky, lit, boat   where the bolts go, where the light on the water goes, and the boat to jump
                                           w, up            the card's width; from its top edge to the still water, px
                                           tough, hit, LOOP, go(element, frames, ms)
                                           free, under      {from, to}: px across where no words stand; where the words end, px down
                                           mast(t), sea(x, t)   the mast's tip [x, y] and the water's height at x, from the still water, down is more
   Tests: google/test/storm.js */
(function () {
'use strict';
const App = window.App;
const LAST = 1100, OFF = 62, PLACES = [.88, .16, .68, .4, .3, .94, .08, .55];     // LAST: ms until a strike is dark again; OFF: px from the mast
const rnd = k => { const v = Math.sin(k * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const plan = (tough, LOOP, hit) => {
  const n = hit ? 8 : 5 + Math.round(3 * Math.max(0, Math.min(1, Number(tough) || 0))), gap = LOOP / n;
  return Array.from({ length: n }, (_, i) => ({ t: Math.round(gap * (i + .3 + .3 * rnd(i + n))), at: PLACES[i], kind: hit && i % 2 === 0 ? 'boat' : i % 4 === 3 ? 'far' : 'sea' }));
};
/* a jagged bolt through the points [x, y] given, with an arm or two; low: it comes out of the dark softly */
const bolt = (way, seed, low) => {
  const P = [way[0]]; let k = seed;
  for (let i = 1; i < way.length; i++) {
    const [ax, ay] = way[i - 1], [bx, by] = way[i], long = Math.hypot(bx - ax, by - ay) || 1, n = Math.max(2, Math.round(long / 19)), nx = -(by - ay) / long, ny = (bx - ax) / long;
    for (let j = 1; j <= n; j++) { const f = (j - (j < n ? .35 * rnd(++k) : 0)) / n, side = j < n ? (j % 2 ? -1 : 1) * (2.5 + 5 * rnd(++k)) : 0; P.push([ax + (bx - ax) * f + nx * side, ay + (by - ay) * f + ny * side]); }
  }
  const arms = [Math.floor(P.length * .4)].concat(P.length > 8 ? [Math.floor(P.length * .65)] : []).map((i, a) => { const [x, y] = P[i], s = (a + seed) % 2 ? -1 : 1; return [[x, y], [x + s * 9, y + 9 + 6 * rnd(k + a)], [x + s * 8, y + 19], [x + s * (15 + 7 * rnd(k + a + 5)), y + 27 + 5 * rnd(k + a + 9)]]; });
  const all = P.concat(...arms), x0 = Math.min(...all.map(p => p[0])) - 7, y0 = Math.min(...all.map(p => p[1])) - 1, W = Math.max(...all.map(p => p[0])) - x0 + 7, H = Math.max(...all.map(p => p[1])) - y0 + 7;
  const d = l => 'M' + l.map(p => (p[0] - x0).toFixed(1) + ' ' + (p[1] - y0).toFixed(1)).join('L'), line = (l, w, o) => '<path d="' + d(l) + '" stroke-width="' + w + '" opacity="' + o + '"/>';
  return '<svg' + (low ? ' class="low"' : '') + ' style="left:' + x0.toFixed(1) + 'px;top:' + y0.toFixed(1) + 'px" width="' + W.toFixed(1) + '" height="' + H.toFixed(1) + '" fill="none" stroke="#e6f1ff" stroke-linejoin="round" stroke-linecap="round">' +
    line(P, 10, .1) + line(P, 5, .2) + arms.map(a => line(a, 4, .12)).join('') + line(P, 1.9, 1) + arms.map(a => line(a, 1, .75)).join('') + '</svg>';
};
/* dark, a flash, a flicker, then a long soft fade; what is shared by several strikes moves to its next place while it is dark */
const BEAT = [[0, 0], [45, 1], [120, .3], [190, .85], [380, .4], [LAST, 0]];
const frames = (strikes, LOOP, place) => {
  const f = (offset, opacity, s) => Object.assign({ offset, opacity }, place ? { transform: place(s) } : {}), out = [f(0, 0, strikes[0])];
  strikes.forEach(s => BEAT.forEach(([ms, o]) => out.push(f((s.t + ms) / LOOP, o, s)))); out.push(f(1, 0, strikes[0])); return out;
};
const jump = (strikes, LOOP) => [{ offset: 0, transform: 'none' }].concat(...strikes.map(s => [[0, 0, 0], [90, -6, -13], [240, 1, 9], [420, -1, -5], [640, 0, 2], [820, 0, 0]].map(([ms, y, a]) => ({ offset: (s.t + ms) / LOOP, transform: 'translateY(' + y + 'px) rotate(' + a + 'deg)', easing: 'ease-out' }))), [{ offset: 1, transform: 'none' }]);
/* where a strike ends, and its way there from the clouds: round the words, never across them */
const aim = (s, o, was) => {
  const roomy = o.free.from <= o.free.to;
  if (s.kind === 'boat') {
    const [mx, my] = o.mast(s.t), x = mx, y = o.up + my, gate = o.free.from, top = roomy ? (o.free.from + o.free.to) / 2 : Math.min(o.w - 30, x + 60);
    return { x, y: o.up, way: !roomy ? [[top, o.under], [x, y]] : x > gate ? [[Math.max(top, x), -6], [x, y]] : [[top, -6], [gate + 2, o.under + 4], [x, y]], low: !roomy };
  }
  const bx = o.mast(s.t)[0], want = 26 + s.at * (o.w - 52), free = x => x >= 26 && x <= o.w - 26 && Math.abs(x - bx) > OFF - .01, gap = x => (was === undefined ? 999 : Math.min(60, Math.abs(x - was)));
  /* well beside the boat, for a near miss would look like a hit, and away from the strike before */
  const x = Math.round([want, bx - OFF, bx + OFF, 34, o.w - 34].filter(free).reduce((a, b) => (gap(b) > gap(a) + 15 ? b : a)));
  const y = o.up + o.sea(x, s.t), clear = roomy && x >= o.free.from && x <= o.free.to, over = x > o.free.to && roomy;
  return { x, y, way: [[x + (rnd(s.t) - .5) * 26, clear ? -6 : over ? 40 : o.under], [x, y + 8]], low: !clear };      // over: under How?, which stands higher than the amount
};
const strikes = o => { let was; return plan(o.tough, o.LOOP, o.hit).map(s => { Object.assign(s, aim(s, o, was)); if (s.kind !== 'far') was = s.x; return s; }); };
const draw = o => {
  const all = strikes(o), bolts = all.filter(s => s.kind !== 'far'), hits = all.filter(s => s.kind === 'boat');
  o.sky.innerHTML = '<i></i>' + bolts.map((s, i) => '<div>' + bolt(s.way, 7 + i * 13, s.low) + '</div>').join('');
  o.lit.innerHTML = '<i></i><b></b>';
  const near = s => 'translateX(' + s.x.toFixed(1) + 'px) scale(' + (s.kind === 'far' ? '.8,.6' : '1,1') + ')', on = s => 'translate(' + s.x.toFixed(1) + 'px,' + (s.y - o.up).toFixed(1) + 'px)';
  o.go(o.sky.children[0], frames(all, o.LOOP, near), o.LOOP); bolts.forEach((s, i) => o.go(o.sky.children[i + 1], frames([s], o.LOOP), o.LOOP));
  o.go(o.lit.children[0], frames(all, o.LOOP, on), o.LOOP); o.go(o.lit.children[1], frames(bolts, o.LOOP, on), o.LOOP);
  if (hits.length && o.boat) o.go(o.boat, jump(hits, o.LOOP), o.LOOP);
};
App.storm = { plan, strikes, bolt, frames, jump, draw, LAST };
})();
