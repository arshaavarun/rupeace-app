/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: the drawing for the Bombs page's top card (core/phone-run.js): the runner, the bombs, coins, dust and smoke. A dark bomb is
   money going out (Danger), a gold one money coming in (Surprise). The runner has joints, so nothing here can be slid or turned whole
   like the other pictures: it is drawn afresh for every frame, on a canvas (m.paint in core/phone-scene.js).
   c is the canvas's pen, t the time in seconds, G the ground. Every figure is worked out from t alone: the same t, the same drawing.
     App.runArt.POSE, .mix(a, b, w), .stride(d)     the runner's poses; stride: running, d px along (its feet on the ground never slide)
     App.runArt.man(c, o)  .bomb(c, x, r, good, t, o)  .burst(c, x, r, t, o)  .poof  .dust  .sweat  .stars  .tick  .word
     App.runArt.rim(x, k)      where the water leaves his glass; .water  .wet  .puddle  .boom */
(function () {
'use strict';
const App = window.App, G = 112, PI = Math.PI;
const INK = '#07444a', WHITE = '#fff', FOLD = '#d3e9e6', GOLD = '#ffd98a', PALE = '#ffe7b0', EDGE = '#e3b45f', BROWN = '#7a5410', SHADE = '#052f35', DROP = '#bfe9f2', WATER = '#8fdcf0', FIRE = '#ff9d7a';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, w) => a + (b - a) * w, soft = v => { v = clamp(v); return v * v * (3 - 2 * v); }, out = v => 1 - (1 - clamp(v)) ** 3;
const spring = v => { v = clamp(v) - 1; return 1 + 2.7 * v ** 3 + 1.7 * v * v; };                       // a little past, then back
const rnd = i => { const v = Math.sin(i * 127.1 + 31.7) * 43758.5; return v - Math.floor(v); };         // the same number every time for the same i

/* ---------- the pen ---------- */
const kept = {}, shape = d => kept[d] || (kept[d] = new window.Path2D(d));
const fill = (c, d, col) => { c.fillStyle = col; c.fill(shape(d)); };
const pen = (c, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; };
const line = (c, d, col, w) => { pen(c, col, w); c.stroke(shape(d)); };
const bent = (c, p, col, w) => { pen(c, col, w); c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
const oval = (c, x, y, a, b, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(0, a), Math.max(0, b), 0, 0, 2 * PI); c.fill(); };
const dot = (c, x, y, r, col) => oval(c, x, y, r, r, col);
/* what fn draws, moved, sized, turned (degrees) and see-through */
const at = (c, x, y, sx, sy, turn, a, fn) => { if (!(a > .004)) return; c.save(); c.translate(x, y); c.scale(sx, sy); if (turn) c.rotate(turn * PI / 180); if (a < 1) c.globalAlpha *= a; fn(); c.restore(); };

/* ---------- the runner ---------- */
/* a pose, in his own px: lean (degrees), hh the hips' height, each foot (x, height), each arm (its angle from hanging down, and the bend) */
const pose = (lean, hh, f1x, f1y, f2x, f2y, a1, b1, a2, b2) => ({ lean, hh, f1x, f1y, f2x, f2y, a1, b1, a2, b2 });
const POSE = {
  stand: pose(0, 18, 3.5, 0, -3.5, 0, .22, .3, -.22, -.3), crouch: pose(16, 11.5, 4, 0, -5, 0, -1.3, .5, -1, .5), cheer: pose(0, 18.5, 4, 0, -4, 0, 1.95, .6, -1.95, -.6), 
  fear: pose(-9, 15.5, 5, 0, -5, 0, 1.05, 1.9, .75, 2.1), fly: pose(-28, 18, 12, 9, 7, 13, 1.9, .5, -2.3, -.2), sit: pose(-6, 6, 12, 0, 14, 1.5, -.7, .1, -.9, -.1),
};
const mix = (p, q, w) => { const o = {}; for (const k in p) o[k] = lerp(p[k], q[k], w); return o; };
const DUTY = .36, STEP = 18 / DUTY;                          // DUTY: the share of a step a foot is down; STEP: how far one full step takes him
const stride = d => {
  const leg = p => { p -= Math.floor(p); if (p < DUTY) return [9.5 - 18 * p / DUTY, 0]; const s = (p - DUTY) / (1 - DUTY); return [-8.5 + 18 * soft(s), 11 * Math.sin(PI * s ** .75)]; };
  const p = d / STEP, a = leg(p), b = leg(p + .5), k = Math.cos(2 * PI * (p - .06));
  return pose(12, 16.6 - 1.7 * Math.cos(4 * PI * (p - DUTY / 2)), a[0], a[1], b[0], b[1], .1 - 1.05 * k, 1.55, .1 + 1.05 * k, 1.55);
};
/* a knee: where two equal bones meet between the hip and the foot, bent forward */
const knee = (x0, y0, x1, y1, l) => {
  let dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || .01; const most = 2 * l - .05; if (d > most) { dx *= most / d; dy *= most / d; d = most; }
  const h = Math.sqrt(Math.max(0, l * l - d * d / 4)); return [x0 + dx / 2 + dy / d * h, y0 + dy / 2 - dx / d * h, x0 + dx, y0 + dy];
};
const eyes = (c, r) => { dot(c, -3, -1, r, INK); dot(c, 3, -1, r, INK); };
const shades = c => { fill(c, 'M-7-3.600H7V-2.400H-7ZM-6.200-3H-.600V-1.400Q-.700 1.300-3.400 1.300T-6.200-1.400ZM.600-3H6.200V-1.400Q6.200 1.300 3.400 1.300T.600-1.400Z', INK); line(c, 'M-4.900-1.500l1.300-1M1.900-1.500l1.300-1', '#8fdcf0', .9); };
const FACE = {
  calm: c => { eyes(c, 1.2); line(c, 'M-2 3.6q2 1.5 4 0', INK, 1.3); },
  glad: c => { line(c, 'M-4.500-1q1.500-2 3 0M1.500-1q1.500-2 3 0', INK, 1.3); fill(c, 'M-3 2.500q3 5 6 0Z', INK); },
  scared: c => { eyes(c, 1.7); oval(c, 0, 4.4, 1.6, 1.9, INK); },
  effort: c => line(c, 'M-4.500-2l3 1.200l-3 1.200M4.500-2l-3 1.200l3 1.200M-2.500 4h5', INK, 1.2),
  /* dark glasses, his mouth on a straw */
  sun: c => { shades(c); dot(c, 2.6, 4.4, 1.2, INK); },
  /* the same, smiling at the sun */
  bask: c => { shades(c); line(c, 'M-2.200 3.800q3 3.400 6.200-.200', INK, 1.5); },
  dizzy: c => line(c, 'M-4.500-2.500l3 3m0-3l-3 3M1.500-2.500l3 3m0-3l-3 3M-2 4.600q2-2 4 0', INK, 1.2),
};
/* his glass, in his hand at (0, 0): level 0…1 of water, tilt in degrees; the water stays level whichever way the glass leans */
const GLASS = 'M-5.600-9L-4.300 6.500H4.300L5.600-9Z';
const glass = (c, x, y, level, tilt) => at(c, x, y, 1, 1, 0, 1, () => {
  c.save(); c.rotate(tilt * PI / 180); at(c, 0, 0, 1, 1, 0, .3, () => fill(c, GLASS, WHITE));
  if (level > .02) { c.save(); c.clip(shape(GLASS)); c.rotate(-tilt * PI / 180); c.fillStyle = WATER; c.fillRect(-14, lerp(6.5, -7.5, level), 28, 30); c.fillStyle = WHITE; c.globalAlpha *= .8; c.fillRect(-14, lerp(6.5, -7.5, level), 28, 1.2); c.restore(); }
  line(c, GLASS, WHITE, 1.5); c.restore();
});
const HELD = [11, 9], RAISED = [12.5, -10.5], HOP = 21;          // the hand, from the shoulder: carrying it, splashing; HOP: how high he hops to pour it from above
const rim = (x, k) => [x + (RAISED[0] + 9.6) * k, G - (18 + 10.5 - RAISED[1] - 4.6 + HOP * .92) * k];
/* o.glass: {level, up 0…1 how far raised, tilt}: his near arm then holds the glass */
const man = (c, o) => {
  const P = o.p, k = o.k, lift = o.lift || 0, sq = o.sq || 0, a = o.a == null ? 1 : o.a, L = P.lean * PI / 180, hy = -P.hh, sx = Math.sin(L) * 13, sy = hy - Math.cos(L) * 13 + 2.5, hx = Math.sin(L) * 20.7, hz = hy - Math.cos(L) * 22;
  const leg = (x, y, col) => { const j = knee(0, hy, x, -y - 1.8, 9.7); bent(c, [0, hy, ...j, j[2] + 3, j[3] + (y > 1.5 ? .8 : 0)], col, 4.4); };
  const arm = (p, q, col) => { const x = sx + 8.2 * Math.sin(p), y = sy + 8.2 * Math.cos(p); bent(c, [sx, sy, x, y, x + 7.8 * Math.sin(p + q), y + 7.8 * Math.cos(p + q)], col, 3.9); };
  if (!o.sits) at(c, o.x, G + 1, 1, 1, 0, .5 * a * (1 - Math.min(.7, lift / 110)), () => oval(c, 0, 0, 11 * k * (1 - Math.min(.6, lift / 110)), 1.8, SHADE));
  at(c, o.x, G - lift, k * (1 + sq) * (o.dir || 1), k * (1 - sq), o.rot || 0, a, () => {
    const up = P.a1 > 1.5 && P.b1 < 1;                       // a raised arm goes behind the head: white on white would be lost
    arm(P.a2, P.b2, '#c3dedb'); leg(P.f2x, P.f2y, '#0a5a62'); leg(P.f1x, P.f1y, INK);
    at(c, 0, hy, 1, 1, P.lean, 1, () => { fill(c, 'M-5.500 2.500V-9Q-5.500-15 0-15V2.500Z', '#7fd0b9'); fill(c, 'M5.500 2.500V-9Q5.500-15 0-15V2.500Z', '#56b59c'); });
    const held = o.glass ? (() => {
      const w = o.glass.up || 0, g = o.glass.at, x = sx + (g ? g[0] : lerp(HELD[0], RAISED[0], w)), y = sy + (g ? g[1] : lerp(HELD[1], RAISED[1], w)) + (o.glass.bob || 0), dx = x - sx, dy = y - sy, l = Math.hypot(dx, dy) || .01, h = Math.sqrt(Math.max(0, 66 - l * l / 4));
      return () => { if (o.glass.straw != null) { const q = o.glass.straw, s = [x + 1.5, y + 3.5, x + 3, y - 14, lerp(x - 7, hx + 5.9, q), lerp(y - 9, hz + 5, q)]; bent(c, s, FIRE, 2); if (o.glass.flow > .02) { c.save(); c.setLineDash([5, 5]); c.lineDashOffset = -(o.glass.run || 0) * 32; c.globalAlpha *= o.glass.flow; bent(c, s, '#c9f1fb', 2); c.restore(); } }   // flow: water going up it; straw: 1 at his mouth, 0 standing in the glass
         glass(c, x + 2, y - 1, o.glass.level, o.glass.tilt || 0); bent(c, [sx, sy, sx + dx / 2 - dy / l * h, sy + dy / 2 + dx / l * h, x, y], WHITE, 3.9); };
    })() : null;
    if (up && !held) arm(P.a1, P.b1, WHITE);
    dot(c, hx, hz, 9, WHITE); if (o.soot) at(c, hx, hz, 1, 1, 0, o.soot, () => { dot(c, 0, 0, 9, '#8ba3a2'); dot(c, -5, -4, 3, '#6d8786'); dot(c, 5.5, 3, 2.4, '#6d8786'); }); at(c, hx + (o.fx == null ? 2.8 : o.fx), hz + (o.fy || 0), 1.12, 1.12, 0, 1, () => FACE[o.mood || 'calm'](c));
    if (held) held(); else if (!up) arm(P.a1, P.b1, WHITE);
  });
};

/* ---------- the bombs ---------- */
const spark = (c, x, y, col, t) => at(c, x, y, 1.05, 1.05, 0, 1, () => {
  const f = 1 + .22 * Math.sin(t * 31) + .13 * Math.sin(t * 53 + 1);
  at(c, 0, 0, 1, 1, 0, .3, () => dot(c, 0, 0, 11 * f, col));
  at(c, 0, 0, f, f, Math.floor(t * 15) * 47, 1, () => { fill(c, 'M0-9L2-3L8-5L4 0L9 4L3 3L1 9L-2 3L-8 5L-4 0L-9-4L-3-3Z', col); dot(c, 0, 0, 2.8, WHITE); });
  for (let i = 0; i < 4; i++) { const v = t * 1.9 + i / 4, u = v - Math.floor(v), q = Math.floor(v) * 7 + i, a = rnd(q) * 2 * PI, s = 12 + 12 * rnd(q + 3); dot(c, Math.cos(a) * s * u, Math.sin(a) * s * u + 14 * u * u, 1.9 * (1 - u), col); }
});
/* where the spark of a danger is */
const TILT = 14, tipOf = (x, r, fuse) => { const k = r / 30; return [x + 17 * k, G - (30 + 38 + (6 + 12 * fuse) * 1.05) * k]; };
/* o: s its size (0…1), fuse 0…1 = time left, calm 0…1: put out, wet and asleep, flare: a bigger spark (-1 almost none), out: no spark, look [x, y] where it looks, anger, shake, glow, wide (a wide smile), crack 0…1, sq, lift */
const bomb = (c, x, r, good, t, o = {}) => {
  const s = o.s == null ? 1 : o.s, k = r / 30 * s; if (k <= .01) return;
  const calm = o.calm || 0, fuse = o.fuse == null ? .5 : o.fuse, L = good ? 12 + 32 * fuse : 6 + 12 * fuse, glow = Math.max(0, 1 + .8 * (o.flare || 0)), sway = 3 * Math.sin(t * 2.3 + x), br = .018 * Math.sin(t * 3.1 + x) + (o.sq || 0), ink = good ? BROWN : WHITE, [lx, ly] = o.look || [0, 0], blink = (t + x * .37) % 3.4 < .11 ? .15 : 1, an = o.anger || 0;
  at(c, x, G + 1, 1, 1, 0, .5, () => oval(c, 0, 0, r * .8 * Math.min(1, s), 2, SHADE));
  at(c, x + (o.shake || 0) * Math.sin(t * 71) * 1.6, G - (o.lift || 0), k * (1 + br), k * (1 - br), 0, 1, () => {
    c.translate(0, -30);
    if (o.glow) at(c, 0, 0, 1, 1, 0, .22 * o.glow, () => dot(c, 0, 0, 38 + 5 * Math.sin(t * 9), GOLD));
    at(c, 0, 0, 1, 1, good ? 26 : TILT, 1, () => {
      const mx = 4 + sway * .5, ex = mx + 6 + sway, my = -36 - L * .6, ey = my - L * .5; pen(c, good ? WHITE : FOLD, 3.5); c.beginPath(); c.moveTo(0, -36); c.quadraticCurveTo(-3, -36 - L * .5, mx, my); c.quadraticCurveTo(2 * mx + 3, my - L * .1, ex, ey); c.stroke();
      if (!o.out && glow > .02) at(c, ex, ey, glow, glow, 0, 1, () => spark(c, 0, 0, good ? '#fff6dc' : FIRE, t + x));
      c.fillStyle = good ? EDGE : '#7fb0ac'; c.fillRect(-8, -37, 16, 10);
    });
    dot(c, 0, 0, 30, good ? PALE : '#17525a'); fill(c, 'M0-30A30 30 0 0 1 0 30Z', good ? GOLD : '#0a3239');
    if (calm) at(c, 0, 0, 1, 1, 0, calm, () => { dot(c, 0, 0, 30, '#a9d8e2'); fill(c, 'M0-30A30 30 0 0 1 0 30Z', '#74b3c4'); });
    at(c, 0, 0, 1, 1, 0, good ? .9 : .3, () => line(c, 'M-20-14q4-8 11-10', WHITE, 3));
    if (o.crack) { c.save(); c.beginPath(); c.rect(-31, -20, 62 * o.crack, 40); c.clip(); line(c, 'M-30 1L-20-3L-12 5L-3-3L5 5L13-3L21 4L30-1', '#a8761e', 2); c.restore(); }
    if (good) { line(c, 'M-14-3q4-5 8 0M5-3q4-5 8 0', ink, 2.6); if (o.wide) fill(c, 'M-8 6q7.500 12 15 0Z', ink); else line(c, 'M-8 7q7.500 8 15 0', ink, 2.6); return; }
    if (calm) at(c, 0, 0, 1, 1, 0, calm, () => line(c, 'M-14-2q4 4.500 8 0M5-2q4 4.500 8 0M-5 9q4.500 4 9 0', INK, 2.6));   // asleep
    if (calm < 1) at(c, 0, 0, 1, 1, 0, 1 - calm, () => {
    [-10, 9].forEach(q => oval(c, q + lx, ly - 1, 3.3, 3.3 * blink, ink));
    const bx = lx * .6, by = ly * .5; [[-17, -5], [16, 4]].forEach(q => bent(c, [q[0] + bx, by - 11 - an * 2, q[1] + bx, by - 6 + an * 1.5], ink, 2.6));
    if (an > .5) fill(c, 'M-9 14q8-9 16 0Z', ink); else line(c, 'M-7 12q6.500-6 13 0', ink, 2.6);
    });
  });
};
/* the water from his glass, t seconds after it leaves: from [x0, y0] over the spark at [x1, y1] of a bomb (x, r); much 0…1: how much there is */
const FLY = .4, FLOW = .34;
const water = (c, x0, y0, x1, y1, x, r, much, t) => {
  const n = Math.round(4 + 22 * much), end = FLY + FLOW * much; if (much < .04 || t < 0 || t > end + .7) return;
  const high = Math.max(5, y0 - y1 + 5), put = i => { const u = (t - FLOW * much * i / n) / FLY, a = x1 - r * .25 * Math.min(1, i / 5) + r * .5 * Math.sin(i * .75) * Math.min(1, i / 6), b = lerp(y1, G - r * 1.7, Math.min(1, i / 6)); return [u, lerp(x0, a, u), lerp(y0, b, u) - 4 * high * u * (1 - u) * (1 - .06 * rnd(i + 5)), a, b]; };
  let last = null; for (let i = 0; i < n; i++) {
    const [u, px, py, a, b] = put(i), w = (3.4 + 4.6 * much) * (.8 + .4 * rnd(i + 2));
    if (u > 0 && u < 1) { if (last) { bent(c, [last[0], last[1], px, py], WATER, w); } dot(c, px, py, w * .5, WATER); if (i % 5 === 2) dot(c, px - w * .12, py - w * .15, w * .16, WHITE); last = [px, py]; } else last = null;
    const v = (u - 1) * FLY; if (v > 0 && v < .42) [-1, 1].forEach(d => { const q = 26 + 46 * rnd(i * 3 + d), y = b - (34 + 50 * rnd(i + 7)) * v + 330 * v * v; if (y < G) at(c, 0, 0, 1, 1, 0, 1 - v / .42, () => dot(c, a + d * q * v, y, 1.8, i % 3 ? WATER : WHITE)); });
  }
};
/* water running down a bomb, and what is left on it: v 0…1 how far down */
const wet = (c, x, r, v, a) => at(c, x, G - r, r / 30, r / 30, 0, a, () => {
  c.save(); c.beginPath(); c.arc(0, 0, 30, 0, 2 * PI); c.clip(); const y = lerp(-34, 34, v);
  if (v < 1) { c.fillStyle = WATER; c.globalAlpha *= .75 * (1 - v * .6); c.beginPath(); c.moveTo(-32, -34); c.lineTo(32, -34); for (let q = 32; q >= -32; q -= 4) c.lineTo(q, y + 6 * Math.sin(q * .38 + 1) + 3 * Math.sin(q * .9)); c.fill(); }
  c.restore(); [[-19, 6, 9], [21, -6, 11], [13, 20, 5], [-9, 21, 5]].forEach(([q, s, l]) => { if (y > s) bent(c, [q, s, q, Math.min(y, s + l)], '#e6f8fc', 3.2); });
});
const puddle = (c, x, r, v, a) => { if (v > 0) at(c, x, G + .4, 1, 1, 0, a, () => { oval(c, 0, 0, r * 1.45 * v, 2 * v, WATER); oval(c, -r * .5 * v, -.5, r * .4 * v, .6 * v, WHITE); }); };
/* steam from a spark put out */
const steam = (c, x, y, t, s = 1) => { for (let i = 0; i < 5; i++) { const u = clamp((t - i * .09) / .75); if (u > 0 && u < 1) at(c, x + 5 * Math.sin(u * 5 + i * 1.7), y - 26 * u * s, 1, 1, 0, .75 * (1 - u), () => dot(c, 0, 0, (2.5 + 5 * u) * s, i % 2 ? WHITE : FOLD)); } };
/* it goes off: a flash, a star of fire, bits, dark smoke, a black mark on the ground */
const boom = (c, x, r, t, gone = 0) => {
  if (t < 0) return; const y = G - r; at(c, x, G + 1, 1, 1, 0, .8 * clamp(t / .1) * (1 - gone), () => oval(c, 0, 0, r * 1.5, 2.6, SHADE)); if (t > 1.6) return;
  c.save(); c.beginPath(); c.rect(-60, -60, 2000, G + 60); c.clip();
  for (let i = 0; i < 11; i++) { const u = clamp((t - .08 - .03 * (i % 4)) / (1 + .4 * rnd(i))), a = i / 11 * 2 * PI + .2, d = r * (.4 + 1.25 * out(u)) * (.7 + .5 * rnd(i + 3)); if (u > 0 && u < 1) at(c, x + Math.cos(a) * d * 1.15, y + Math.sin(a) * d * .75 - 22 * u, 1, 1, 0, .85 * (1 - u) ** 1.1, () => dot(c, 0, 0, r * (.62 - .2 * u) * (.7 + .5 * rnd(i + 8)), i % 3 ? '#2c5a60' : '#6f9695')); }
  const star = (size, col, turn) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 22; i++) { const a = i / 22 * 2 * PI + turn, d = size * (i % 2 ? .56 : .85 + .3 * rnd(i)); c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } c.fill(); }, q = spring(t / .2), f = 1 - clamp((t - .22) / .2);
  if (f > 0) { c.save(); c.globalAlpha *= f; star(r * 2.35 * q, FIRE, t); star(r * 1.65 * q, GOLD, -t); star(r * .95 * q, WHITE, t * 2); c.restore(); }
  for (let i = 0; i < 9; i++) { const a = -PI * (.08 + .84 * i / 8), v = 120 + 90 * rnd(i + 1), px = x + Math.cos(a) * v * t, py = y + Math.sin(a) * v * t + 210 * t * t; at(c, px, py, 1, 1, t * 500 * (i % 2 ? 1 : -1), 1 - clamp((t - .5) / .4), () => fill(c, 'M-4-3L4-2L2 4L-3 3Z', i % 3 ? '#0a3239' : FIRE)); }
  c.restore();
};
/* where a bomb's eyes turn/* where a bomb's eyes turn to see (mx, my) */
const look = (x, r, mx, my) => { const dx = mx - x, dy = my - (G - r), d = Math.hypot(dx, dy) || 1; return [4 * dx / d, 3 * dy / d]; };

/* ---------- a surprise going off ---------- */
const coin = (c, x, y, r, spin, a) => at(c, x, y, Math.max(.14, Math.abs(Math.cos(spin))), 1, 0, a, () => { dot(c, 0, 0, r, EDGE); dot(c, 0, 0, r * .8, GOLD); if (r > 4) { c.fillStyle = '#8a5f12'; c.font = '800 ' + (r * 1.25).toFixed(1) + 'px ' + (c.rpFont || 'sans-serif'); c.textAlign = 'center'; c.fillText('₹', 0, r * .45); } });
/* thrown up; they bounce once and lie there, or (home) fly to the runner. o: n, spread, up, r, home [x, y] */
const PULL = 330;
const coins = (c, x, r, t, o) => {
  for (let i = 0; i < o.n; i++) {
    const u = t - .02 * (i % 4); if (u < 0) continue;
    const vx = ((i + .5) / o.n * 2 - 1) * o.spread + 10 * (rnd(i) - .5), vy = o.up * (.72 + .4 * rnd(i + 9)), size = o.r * (.8 + .4 * rnd(i + 5)), y0 = G - r, floor = G - size, hit = Math.sqrt(vy * vy + 2 * PULL * (floor - y0)), land = (vy + hit) / PULL;
    let px = x + vx * u, py = y0 - vy * u + PULL * u * u / 2, spin = u * (7 + 5 * rnd(i + 2)) + i, q = size;
    if (u > land) { const v = hit * .34, w = u - land, end = 2 * v / PULL; px = x + vx * land + vx * .4 * Math.min(w, end); py = w < end ? floor - v * w + PULL * w * w / 2 : floor; if (w >= end) spin = 0; }
    if (o.home) { const h = clamp((t - .5 - .045 * i) / .34); if (h >= 1) continue; px = lerp(px, o.home[0], h * h); py = lerp(py, o.home[1], h * h); q = size * (1 - .5 * h * h); }
    coin(c, px, py, q, spin, 1);
  }
};
/* o: as for coins, and gone: when its shell fades (seconds) */
const burst = (c, x, r, t, o) => {
  if (t < 0) return; const u = clamp(t / .55), k = r / 30, bite = 1 + .16 * Math.sin(t * 18) * Math.exp(-t * 5), a = o.gone == null ? 1 : 1 - clamp((t - o.gone) / .35);
  c.save(); c.beginPath(); c.rect(-40, -60, 2000, G + 60); c.clip();                                        // nothing of it goes into the ground
  [-52, -26, 0, 26, 52].forEach(d => at(c, x, G - r * .8, 1.68 * k, 1.68 * k, d + t * 9, .26 * (1 - clamp((t - .25) / .9)), () => { const h = 68 * out(t / .35); c.fillStyle = PALE; c.beginPath(); c.moveTo(0, 0); c.lineTo(-6, -h); c.lineTo(6, -h); c.fill(); }));
  if (u < 1) at(c, 0, 0, 1, 1, 0, 1 - u, () => { pen(c, PALE, 5 * (1 - u) + .1); c.beginPath(); c.arc(x, G - r, r * (.6 + 2.3 * out(u)), 0, 2 * PI); c.stroke(); });
  if (t < .1) at(c, x, G - r, 1, 1, 0, 1 - t / .1, () => dot(c, 0, 0, r * 1.3, WHITE));
  at(c, x, G - r, k * bite, k / bite, 0, a, () => { fill(c, 'M-30 4L-20-2L-12 6L-3-2L5 6L13-2L21 5L30 0A30 28 0 0 1-30 4Z', GOLD); fill(c, 'M-30 4L-20-2L-12 6L-3-2L0 1V30A30 28 0 0 1-30 4Z', PALE); line(c, 'M-14 13q3.500-4 7 0M6 13q3.500-4 7 0M-6 20q5.500 5 11 0', BROWN, 2.4); });
  [['M-30 0A30 30 0 0 1-8-29L-6-6L-14 3Z', -46, 118, -300], ['M-8-29A30 30 0 0 1 18-24L10-4L-4-4Z', 8, 150, 260], ['M18-24A30 30 0 0 1 30-1L20 3L10-4Z', 52, 112, 340]].forEach(p => at(c, x + p[1] * t, G - r - p[2] * t + 190 * t * t, k, k, p[3] * t, 1 - clamp((t - .55) / .3), () => fill(c, p[0], GOLD)));
  c.restore(); coins(c, x, r, t, o);
};

/* ---------- the small things ---------- */
const dust = (c, x, t, s = 1, dir = 0) => { if (t < 0 || t > .5) return; const u = t / .5; [-1, -.4, .5, 1].forEach((d, i) => at(c, x + (d * 13 + dir * 14) * out(u) * s, G - 2 - (3 + 5 * (i % 2)) * out(u) * s, 1, 1, 0, .65 * (1 - u), () => dot(c, 0, 0, (2 + 3.5 * u) * s, FOLD))); };
const poof = (c, x, r, t) => {                               // a danger that is over: a puff of smoke, no more
  if (t < 0 || t > .9) return; const u = t / .9; at(c, x, G - r - 10 * u, 1, 1, 0, .85 * (1 - u) ** 1.6, () => dot(c, 0, 0, r * (1.05 - .25 * u), WHITE));
  for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * PI + .3, d = r * (.5 + 1.1 * out(u)) * (.75 + .4 * rnd(i)); at(c, x + Math.cos(a) * d, G - r + Math.sin(a) * d * .8 - 16 * u, 1, 1, 0, .9 * (1 - u) ** 1.2, () => dot(c, 0, 0, r * (.55 - .3 * u) * (.7 + .5 * rnd(i + 4)), i % 2 ? WHITE : FOLD)); }
};
const sweat = (c, x, y, t) => [0, 1].forEach(i => { const v = t * 1.5 + i * .5, u = v - Math.floor(v); at(c, x + (i ? 1 : -1) * (6 + 9 * u), y - 10 * Math.sin(PI * u * .8) + 10 * u, .9 * (1 - u * .4), .9 * (1 - u * .4), 0, 1 - u * u, () => fill(c, 'M0-4q4 6 0 8q-4-2 0-8Z', DROP)); });
const stars = (c, x, y, t) => [0, 1, 2].forEach(i => { const q = t * 4 + i * 2.1; dot(c, x + 13 * Math.cos(q), y + 3.5 * Math.sin(q), 1.9, GOLD); });
const tick = (c, x, s) => at(c, x, 92, s, s, 0, 1, () => { dot(c, 0, 0, 15, GOLD); line(c, 'M-6.500 .5L-2 5L7-5', INK, 3.6); });
const word = (c, x, s, hot) => { c.save(); c.globalAlpha *= hot ? 1 : .8; c.fillStyle = hot ? GOLD : WHITE; c.font = '600 ' + (11 / (c.rpZ || 1)).toFixed(2) + 'px ' + (c.rpFont || 'sans-serif'); c.textAlign = 'center'; c.fillText(s, x, Math.min(G + 14, G + 1 + 11 / (c.rpZ || 1))); c.restore(); };

App.runArt = { G, line, POSE, STEP, mix, stride, knee, look, clamp, lerp, soft, out, spring, man, bomb, burst, coins, dust, poof, sweat, stars, tick, word, rim, tipOf, water, wet, puddle, steam, boom, FLY, FLOW, HOP };
})();
