/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: the water that bursts up when a wave hits the paper boat (Home's This month card, core/phone-month.js; the
   owner's pick "Big crash", 23 Dec 2026: only if it is extremely smooth).
   How it stays smooth: a drop's whole flight is one sum (thrown up, slowed by the air, blown back by the wind, pulled
   down), worked out once per burst. A frame only asks "where is each drop at this moment" and draws them all in a few
   strokes: nothing is made or thrown away while it moves, and a late frame never makes a drop jump off its way.
     App.spray.burst(seed, hit, rise)    the drops of one burst: {n, d, puffs, sheet}; hit: {t, big, at(ms) -> [x, y]}
     App.spray.at(d, i, s, out)          where drop i is, s seconds after it was thrown: out = [x, y, speed x, speed y]
     App.spray.make(canvas, w, hits, rise)  -> {draw(t), LOOP, thin()}: draws the moment t (ms) of the round
   Tests: google/test/spray.js. Sizes in px, x to the right, y down from the still water. */
(function () {
'use strict';
const App = window.App;
const G = 150, WIND = -26, STRIDE = 8, UP = 92, DOWN = 26, LAST = 1900;      // pull and wind; numbers kept per drop; the canvas above and below the still water; ms until a burst is over
const SEAS = 41;                                                              // the height the speeds below are made for
const roll = seed => { let s = (Math.abs(Math.floor(seed)) * 7919 + 13) % 2147483647 || 1; return (a, b) => { s = (s * 16807) % 2147483647; return a + (b - a) * (s / 2147483647); }; };

/* d: [thrown at (s after the hit), x, y, speed x, speed y, thickness, brightness, life in s] for each drop */
const burst = (seed, hit, high) => {
  const R = roll(seed + 1), rise = Math.max(4, Number(high) || 0), k = Math.sqrt(rise / SEAS), big = hit.big, n = big ? Math.round(130 + 230 * Math.min(1.35, rise / SEAS)) : 16, d = new Float32Array(n * STRIDE), puffs = [], sheet = [];
  for (let i = 0; i < n; i++) {
    let late, a, v, r, dx = 0, dy = 0;
    if (!big) { late = R(0, .3); a = R(100, 150); v = R(16, 44); r = R(.35, .7); }                          // the wind tears a little off a crest
    else if (i % 3) { late = R(0, 1) * R(0, .3); a = R(50, 134); v = (62 + 62 * Math.sin(Math.PI * (a - 50) / 84)) * (1 - .55 * R(0, 1) * R(0, 1)) * k; r = R(0, 1) < .12 ? R(1.3, 1.9) : R(.5, 1.15); }     // the wall of water, breaking up
    else { late = R(0, .38); a = 92 + R(-1, 1) * R(12, 46); v = (20 + 98 * R(0, 1) ** 1.6) * k; r = R(.5, 1.1); }          // fine drops
    const [x, y] = hit.at(hit.t + late * 1000), rad = a * Math.PI / 180;
    dx = R(-6, 5); dy = R(-1, 3);
    d.set([late, x + dx, y + dy, Math.cos(rad) * v * (big ? .72 : 1) - 7, -Math.sin(rad) * v, r, R(.55, 1), big ? R(.75, 1.45) : R(.4, .8)], i * STRIDE);
  }
  if (big) {
    const [x, y] = hit.at(hit.t);
    for (let i = 0; i < 7; i++) puffs.push([R(0, .35), x + R(-8, 9), y - R(2, 9), R(-22, 6), -R(16, 58) * k, R(5, 9), R(.12, .24), R(.6, 1.1)]);
    for (let i = 0; i < 9; i++) { const a = (48 + 88 * i / 8) * Math.PI / 180, v = (58 + 40 * Math.sin(Math.PI * i / 8)) * R(.86, 1.1) * k; sheet.push([x, y, Math.cos(a) * v * .72 - 7, -Math.sin(a) * v]); }
  }
  return { n, d, puffs, sheet };
};
const at = (d, i, s, out) => {                               // thrown into still air it would fly for ever; the finer the drop, the sooner the air stops it
  const o = i * STRIDE, k = .75 / (d[o + 5] + .5), e = Math.exp(-k * s), f = (1 - e) / k, fall = G / k;
  out[0] = d[o + 1] + WIND * s + (d[o + 3] - WIND) * f; out[1] = d[o + 2] + fall * s + (d[o + 4] - fall) * f;
  out[2] = WIND + (d[o + 3] - WIND) * e; out[3] = fall + (d[o + 4] - fall) * e;
  return out;
};

const WIDE = [.8, 1.25, 2], SHADES = 4;                      // strokes a frame: every drop goes to the nearest thickness and brightness
const make = (canvas, w, hits, rise, LOOP) => {
  const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1)), g = canvas.getContext('2d'), H = UP + DOWN;
  canvas.width = Math.round(w * dpr); canvas.height = H * dpr; canvas.style.width = w + 'px'; canvas.style.height = H + 'px'; canvas.style.top = -UP + 'px';
  const ready = new Map(),                                  // each burst once worked out: the round comes back to it
     out = new Float32Array(4), bins = Array.from({ length: WIDE.length * SHADES }, () => ({ n: 0, p: new Float32Array(4 * 900) }));
  const puff = document.createElement('canvas'); puff.width = puff.height = 32;
  { const q = puff.getContext('2d'), c = q.createRadialGradient(16, 16, 0, 16, 16, 16); c.addColorStop(0, 'rgba(236,248,249,1)'); c.addColorStop(1, 'rgba(236,248,249,0)'); q.fillStyle = c; q.fillRect(0, 0, 32, 32); }
  let blank = false, step = 1, cost = 0, seen = 0;
  const now = () => (window.performance ? window.performance.now() : 0);
  const draw = t => {
    const t0 = now(); let any = false;
    for (let h = 0; h < hits.length; h++) {
      const age = ((t - hits[h].t) % LOOP + LOOP) % LOOP;
      if (age > LAST) continue;
      if (!any) { any = true; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, H); g.translate(0, UP); }
      let b = ready.get(h); if (!b) { b = burst(h, hits[h], rise(hits[h])); ready.set(h, b); }
      const s = age / 1000;
      if (b.sheet.length && s < .42) {                       // the wall of water itself, thinning as it goes up
        const f = 1 - s / .42, P = b.sheet, X = i => P[i][0] + P[i][2] * s, Y = i => P[i][1] + P[i][3] * s + G / 2 * s * s;
        for (const [z, o] of [[.55, .5], [.82, .24]]) {
          const px = i => P[i][0] + (X(i) - P[i][0]) * z, py = i => P[i][1] + (Y(i) - P[i][1]) * z;
          g.globalAlpha = o * f; g.fillStyle = '#ecf8f9'; g.beginPath(); g.moveTo(P[0][0] + 8, P[0][1] + 5); g.lineTo(px(0), py(0));
          for (let i = 1; i < P.length - 1; i++) g.quadraticCurveTo(px(i), py(i), (px(i) + px(i + 1)) / 2, (py(i) + py(i + 1)) / 2);
          g.lineTo(px(P.length - 1), py(P.length - 1)); g.lineTo(P[0][0] - 9, P[0][1] + 5); g.fill();
        }
      }
      for (const [late, x, y, vx, vy, r, a, life] of b.puffs) { const u = (s - late) / life; if (u <= 0 || u >= 1) continue; const q = u * life, z = r * (1 + 1.4 * u); g.globalAlpha = a * Math.sin(Math.PI * (.15 + .85 * u)); g.drawImage(puff, x + vx * q - z, y + vy * q + 30 * q * q - z, z * 2, z * 2); }
      const d = b.d;
      for (let i = 0; i < b.n; i += step) {
        const o = i * STRIDE, q = s - d[o], life = d[o + 7]; if (q <= 0 || q >= life) continue;
        at(d, i, q, out); if (out[1] > DOWN) continue;
        const u = q / life, shade = d[o + 6] * (u > .55 ? (1 - u) / .45 : 1), r = d[o + 5], bin = bins[(r < 1 ? 0 : r < 1.4 ? 1 : 2) * SHADES + Math.min(SHADES - 1, Math.floor(shade * SHADES))];
        if (bin.n >= 900) continue;
        const m = bin.n++ * 4, tail = .02; bin.p[m] = out[0] - out[2] * tail; bin.p[m + 1] = out[1] - out[3] * tail; bin.p[m + 2] = out[0] + .01; bin.p[m + 3] = out[1];
      }
    }
    if (!any) { if (!blank) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); blank = true; } return false; }
    blank = false; g.strokeStyle = '#ecf8f9'; g.lineCap = 'round';
    for (let i = 0; i < bins.length; i++) { const { n, p } = bins[i]; if (!n) continue; g.globalAlpha = (i % SHADES + .6) / SHADES; g.lineWidth = WIDE[Math.floor(i / SHADES)] * 1.05; g.beginPath(); for (let m = 0; m < n * 4; m += 4) { g.moveTo(p[m], p[m + 1]); g.lineTo(p[m + 2], p[m + 3]); } g.stroke(); bins[i].n = 0; }
    g.globalAlpha = 1;
    cost += now() - t0; if (++seen === 45) { if (cost / seen > 4 && step < 4) step++; cost = seen = 0; }      // a phone that needs too long for this gets fewer drops, not slower ones
    return true;
  };
  return { draw, thin: () => step };
};
App.spray = { burst, at, make, STRIDE, UP, DOWN, LAST };
})();
