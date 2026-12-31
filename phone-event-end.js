/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: how an event's picture ends once the event is closed (owner, 24 Dec 2026). It is evening, and one of three things has happened:
     left   money is left over: a happy end, and what is left hops out as gold coins that stay in a small pile
     even   all of it is spent, not more: a calm end, no coins and no bill
     over   overspent: a long bill rolls out to the ground (in the hospital never: he goes home well whatever it cost, only the flowers droop)
   Plays each time the event is opened, then goes on gently. The same figures give the same drawing, as in core/phone-event-art.js.
     App.eventEnd[kind] = [background(w), draw(c, w, t, e, how, lv)]    e seconds since it was opened, lv 0…1 the money left */
(function () {
'use strict';
const App = window.App, A = App.runArt, E = App.eventArt;
if (!E || !E.kit) return;
const { F, L, R, D, at, P, sho, headOf, reach, guy, folk, kid, box, hat, loon, BUN, BCOL, STARS, rnd, fr, P2, clip, ease, mix, back, shore, brolly, juice, crab, road, flag, van, lamp, HORSE, mandap2, bloom, ROBO, INK, WH, FOLD, L1, L2, SUN, GOLD, EDGE, COR, WAT, TAU, PI } = E.kit, G = E.G, H = E.H;

/* ---------- what they share ---------- */
/* the sun goes down where it stood, then the moon (at mx) and the stars are there */
const night = (c, w, t, e, sx, sy, r, mx = sx) => { const u = ease(e / 1.3), m = ease((e - .7) / 1.1);
  if (u < 1) { D(c, sx, sy + 34 * u, r + 8, 'rgba(255,231,176,' + (.18 * (1 - u)).toFixed(3) + ')'); at(c, sx, sy + 34 * u, 1, 0, 1 - u, () => D(c, 0, 0, r, SUN)); }
  STARS.forEach(([p, y, q], i) => D(c, p / 343 * w, y, q, 'rgba(255,255,255,' + (m * (.35 + .25 * Math.sin(t * 2 + i))).toFixed(3) + ')'));
  at(c, mx, sy + 8 * (1 - m), r / 9, -.35, m, () => F(c, 'M2-9A9 9 0 1 0 9 4A7.500 7.500 0 0 1 2-9Z', SUN)); };
/* the money left: coins hop out of (fx, fy) and pile up on the ground at (x, y); more of them when more is left */
const PILE = [0, 15, -15, 0, 15, -15, 0, 15, -15, 0], many = lv => 4 + Math.round(6 * clip(lv));
const coins = (c, x, y, k, t, e, lv, fx, fy, t0 = 1.2) => { for (let i = 0; i < many(lv); i++) { const u = clip((e - t0 - i * .15) / .55), tx = x + PILE[i] * k, ty = y - (Math.floor(i / 3) * 4.6 + 2.3) * k; if (u <= 0) continue;
    if (u < 1) { const px = mix(fx, tx, u), py = mix(fy, ty, u) - 4 * 26 * u * (1 - u), s = Math.max(.12, Math.abs(Math.cos(u * 9 + i))); at(c, px, py, k, 0, Math.min(1, u * 6), () => { c.save(); c.scale(s, 1); D(c, 0, 0, 6.4, EDGE); D(c, 0, 0, 5.1, GOLD); c.restore(); }); }
    else { R(c, tx - 7 * k, ty - 2.3 * k, 14 * k, 4.6 * k, 1.6 * k, EDGE); R(c, tx - 7 * k, ty - 2.3 * k, 14 * k, 3.3 * k, 1.5 * k, GOLD); } }
  const v = fr(t / 2.6), q = Math.floor(t / 2.6), a = Math.sin(PI * clip(v / .3)); if (e > t0 + 2.4 && v < .3) at(c, x + PILE[q % 3] * k + 4 * k, y - 13 * k, k * a, 0, 1, () => F(c, 'M0-6Q.8-.8 6 0Q.8.8 0 6Q-.8.8-6 0Q-.8-.8 0-6Z', WH)); };
/* overspent: the bill, held at (x, y), rolls out down to the ground g and along it for `run`, to the right (dir 1) or left */
const bill = (c, x, y, g, t, e, dir, run, t0 = 1) => { const u = ease((e - t0) / 1.7), fall = g - y, all = u * (fall + run), v = Math.min(fall, all), h = Math.max(0, all - fall), sw = 1.5 * Math.sin(t * 1.8) * (v < fall ? 1 : .5); if (u <= 0) return;
  const X = q => x + sw * Math.sin(PI * q / fall), roll = mix(5.5, 3.2, u);
  if (h > 0) { let d = 'M' + P2(x, g - 2); for (let i = 1; i <= 16; i++) { const q = h * i / 16; d += 'L' + P2(x + dir * q, g - 2 - 2.6 * Math.abs(Math.sin(q * .13)) * Math.min(1, q / 8)); } L(c, d, '#b9d6d2', 5.4); L(c, d, WH, 3.6); }
  let s = 'M' + P2(X(0) - 6.5, y); for (let i = 1; i <= 6; i++) s += 'L' + P2(X(v * i / 6) - 6.5, y + v * i / 6); for (let i = 6; i >= 0; i--) s += 'L' + P2(X(v * i / 6) + 6.5, y + v * i / 6); F(c, s + 'Z', WH);
  for (let q = 4.5; q < v - 3; q += 4.6) { const i = Math.round(q / 4.6), sum = i % 5 === 0; L(c, 'M' + P2(X(q) - 4.2, y + q) + 'h' + P2(sum ? 3 : 2.4 + 2 * rnd(i)) + 'M' + P2(X(q) + 2, y + q) + 'h2.400', sum ? COR : '#8fb5b0', sum ? 1.9 : 1.3); }
  const rx = h > 0 ? x + dir * h : X(v), ry = h > 0 ? g - roll : y + v; D(c, rx, ry, roll, '#b9d6d2'); D(c, rx, ry, roll - 1.1, WH); D(c, rx, ry, roll * .3, '#8fb5b0'); };
/* he is glad: arms up, hopping at first and then hardly */
const glad = (c, x, y, k, t, e, o) => { const h = mix(5.5, .8, ease((e - 3) / 2.5)) * Math.abs(Math.sin(t * 5)), s = .22 * Math.sin(t * 5); guy(c, x, y - h, k, P('cheer', { a1: 1.5 + s, b1: 1, a2: -1.5 + s, b2: -1, lean: 2 * Math.sin(t * 2.5) }), 'glad', Object.assign({ sits: false }, o)); };
/* he is content: stands, breathes, and waves now and then */
const calm = (c, x, y, k, t, o) => { const v = fr(t / 4.4), w = Math.sin(PI * clip(v / .42)), b = Math.sin(t * 1.9); guy(c, x, y, k, P('stand', { lean: .8 * b, a1: mix(.22, 1.55, ease(w * 1.6)) + .22 * w * Math.sin(t * 10), b1: mix(.3, 1, ease(w * 1.6)) }), 'glad', Object.assign({ sits: false }, o)); };
/* he sits with the bill in his hand and cannot believe it */
const shock = (c, x, y, g, k, t, e, run, dir = 1, o = {}) => { const p = P('sit', Object.assign({ lean: -7 + 1.2 * Math.sin(t * 2) - 5 * Math.sin(PI * clip((e - 1) / .8)), a2: -.9, b2: -.1 }, o.p)), s = sho(p), hx = 12, hy = -5; reach(p, hx, hy); const X = x + (s[0] + hx) * k, Y = y + (s[1] + hy) * k; bill(c, X + 2, Y - 2, g, t, e, dir, run); guy(c, x, y, k, p, e > 1.2 ? 'scared' : 'calm', { fy: e > 1.2 ? 1 : 0 }); if (e > 1.6) E.kit.at(c, 0, 0, 1, 0, .9, () => { const h = headOf(p), v = fr(t * .7), q = 1 - v; D(c, x + (h[0] - 8) * k, y + (h[1] - 3 + 12 * v * v) * k, 1.7 * q, 'rgba(191,233,242,' + q.toFixed(2) + ')'); }); return [X, Y]; };
const fall = (c, t, e, x0, x1, y1, cols, n = 12) => { const a = ease((e - 1) / .8); for (let i = 0; i < n; i++) { const v = fr(t * (.16 + .07 * rnd(i)) + rnd(i + 40)), x = mix(x0, x1, rnd(i + 9)) + 7 * Math.sin(t * 1.6 + i); at(c, x, mix(2, y1, v), 1, t * 1.7 + i, a * Math.sin(PI * v), () => { c.fillStyle = cols[i % cols.length]; c.beginPath(); c.ellipse(0, 0, 2.7, 1.5, 0, 0, TAU); c.fill(); }); } };
const bed = '<rect class="c-bed" x="0" y="' + G + '" width="', low = w => bed + w + '" height="7"/>';

/* ---------- vacation: packed and ready to go home ---------- */
const suitcase = (c, x, y) => at(c, x, y, 1, 0, 1, () => { L(c, 'M-6-22V-27H6V-22', FOLD, 2.4); R(c, -17, -22, 34, 22, 4, COR); R(c, -11, -22, 4, 22, 0, '#ffc3ab'); R(c, 7, -22, 4, 22, 0, '#ffc3ab'); R(c, -2.5, -14, 5, 5, 1.5, WH); });
const vacation = (c, w, t, e, how, lv) => { const x = w * .34, y = 80; night(c, w, t, e, w * .87, 17, 9); shore(c, w, t); at(c, x - 62, 77, .94, -.13 + .014 * Math.sin(t * 1.4), 1, () => brolly(c, t));
  suitcase(c, x + (how === 'over' ? -31 : 31), y + 2); const sx = x + (how === 'over' ? -31 : 31); L(c, 'M' + P2(sx + 1, y - 24) + 'L' + P2(sx + 6, y - 45), WH, 2); juice(c, sx, y - 29.5, .9, how === 'left' ? Math.max(.06, lv) : 0, 0, null);
  if (how === 'over') { crab(c, x + 71 + 3 * Math.sin(t * .9), y + 7, t, ease((e - 2) / .6)); shock(c, x + 5, y + 3, y + 7, 1.2, t, e, 40); } else if (how === 'left') { coins(c, x + 78, y + 8, 1, t, e, lv, sx, y - 42); glad(c, x - 6, y + 3, 1.16, t, e); } else calm(c, x - 6, y + 3, 1.16, t); };

/* ---------- road trip: there at last, the van parked at the flag ---------- */
const roadtrip = (c, w, t, e, how, lv) => { const vx = w - 78; night(c, w, t, e, w * .8, 16, 9); road(c, w); flag(c, w - 26, G, t); for (let i = 1; i < 5; i++) R(c, mix(44, w - 26, i / 5) - 1.5, G - 9, 3, 9, 1.5, WH);
  van(c, vx, G, 1, how === 'left' ? Math.max(.05, lv) : 0, 0, t, false);
  if (how === 'over') shock(c, vx - 84, G, G + 4, 1.12, t, e, 70, -1); else if (how === 'left') { coins(c, vx - 112, G, 1, t, e, lv, vx - 10, G - 34); glad(c, vx - 66, G, 1.12, t, e); } else calm(c, vx - 66, G, 1.12, t); };

/* ---------- festival: money left lights up the sky ---------- */
const rocket = (c, x, y, t, i, a) => { const v = fr(t / 2.3 + i * .37), up = clip(v / .28), b = clip((v - .28) / .5), col = [GOLD, COR, WAT][i % 3]; if (v < .28) L(c, 'M' + P2(x, mix(G - 20, y, ease(up))) + 'v7', 'rgba(255,231,176,' + (.8 * a).toFixed(2) + ')', 1.8); else if (b < 1) for (let q = 0; q < 12; q++) { const f = q / 12 * TAU, d = 21 * (1 - (1 - b) ** 3) * (q % 2 ? 1 : .62), g = 6 * b * b; at(c, x + d * Math.cos(f), y + d * Math.sin(f) + g, 1, 0, a * (1 - b * b), () => { L(c, 'M0 0l' + P2(-4 * (1 - b) * Math.cos(f), -4 * (1 - b) * Math.sin(f)), col, 2.2); }); } };
const festival = (c, w, t, e, how, lv) => { const big = w > 250;
  if (how === 'over') { lamp(c, w, t, 0, 60, 0, { lit: i => (i < 3 ? (big ? -1 : 0) : i === 3 ? .62 + .3 * Math.sin(t * 9) * Math.sin(t * 3.7) : 0) }); shock(c, w * .19, G, G + 3, 1.12, t, e, big ? 42 : 20); return; }
  if (how === 'left') { const a = ease((e - .6) / .8); rocket(c, w * .73, 12, t, 0, a); rocket(c, w * .9, 24, t, 1, a); rocket(c, w * .24, 30, t, 2, a); rocket(c, w * .82, -14, t, 3, a); }
  lamp(c, w, t, how === 'left' ? Math.max(.03, lv) : 0, how === 'left' ? 0 : 60, 0, { lit: () => 1, quiet: true }); if (how === 'left') coins(c, w - 28, G, .92, t, e, lv, w / 2, G - 30); };

/* ---------- wedding: at the mandap; overspent, the horse has found the bill ---------- */
const wedding = (c, w, t, e, how, lv) => { night(c, w, t, e, w * .56, 14, 8, w * .4); mandap2(c, w - 34, t);
  if (how === 'over') { const x = w - 146, sit = A.spring(clip(e / .7) * 1.4), chew = Math.sin(t * 9) > 0 ? 1 : 0; HORSE(c, x, t, { still: 1, sit, mood: e > 1.3 ? 'scared' : 'calm', hold: (nx, ny) => bill(c, nx + 1, ny - 1 + 1.2 * chew, 3, t, e, 1, Math.max(8, w - 22 - x - nx - 28)) }); return; }
  const walk = ease(e / 1.4), x = mix(w - 160, w - 112, walk), go = walk < 1 ? Math.sin(PI * clip(e / 1.4)) : 0; if (how === 'left') fall(c, t, e, w * .36, w - 8, G - 6, [COR, GOLD, '#ffc3ab', WH], 16); HORSE(c, x, t, { ph: x / 26.9, still: 1 - go, mood: 'glad' }); if (how === 'left') coins(c, w - 184, G, 1, t, e, lv, w - 120, G - 40, 1.5); };

/* ---------- birthday or party: what is left of the balloons is for the birthday kid ---------- */
const bunch = (c, hx, hy, n, t, k) => { const pos = i => { const s = BUN[i], few = 1 - clip((n - 1) / 5); return [hx + (s[0] * (1 - .55 * few) + 2 * Math.sin(t * 1.5 + i * 1.7)) * k, hy + (-20 + mix(s[1] * .7, -14 - (i % 3) * 4, few) + 1.2 * Math.sin(t * 2.1 + i)) * k]; }; for (let i = 0; i < n; i++) { const [x, y] = pos(i); L(c, 'M' + P2(hx, hy) + 'Q' + P2(mix(hx, x, .3), hy - 12 * k, x, y + 13 * k), 'rgba(255,255,255,.6)', .9); } for (let i = n - 1; i >= 0; i--) { const [x, y] = pos(i); loon(c, x, y, 13.2 * k, BCOL[i], BUN[i][0] * .008 + .06 * Math.sin(t * 1.5 + i)); } };
const cake = (c, x, y, t) => at(c, x, y, 1, 0, 1, () => { R(c, -15, -3, 30, 3, 1.5, FOLD); R(c, -12, -14, 24, 11, 2, COR); F(c, 'M-12-14H12V-10Q9-6 6-10Q3-6 0-10Q-3-6-6-10Q-9-6-12-10Z', WH); for (const q of [-6, 0, 6]) { L(c, 'M' + q + '-15V-20', WAT, 2); E.kit.F(c, 'M' + q + ' ' + P2(-26 - .6 * Math.sin(t * 9 + q)) + 'q3 4 0 5q-3-1 0-5Z', SUN); } });
const birthday = (c, w, t, e, how, lv) => { const kx = w - 62, mx = w - 118; night(c, w, t, e, w * .6, 17, 8, w * .42); if (how !== 'over' || e < 2) box(c, w - 34, 17, L1, WH, how !== 'over'); box(c, w - 16, 11, COR, SUN, true);
  if (how === 'over') { [[-20, COR], [-31, SUN], [26, L1], [-44, WAT]].forEach(([q, col], i) => at(c, mx + q, G - 1, 1, i, 1, () => F(c, 'M-4 0Q-1-4 3-2Q5 1 0 2Z', col))); shock(c, mx - 22, G, G + 3, 1.05, t, e, 56, -1); const go = clip((e - 2) / 1), kx2 = mix(kx + 8, mx + 40, ease(go)), st = go > 0 && go < 1 ? Math.sin(t * 13) : 0;   // the kid gives him the present instead
    const p = P('stand', { hh: 14.5, lean: 5, f1x: 4 + 3 * st, f2x: -4 - 3 * st }), q = sho(p); reach(p, 12, 3); reach(p, 11, 5, true); at(c, kx2 - (q[0] + 15) * .84, G + (q[1] + 5) * .84 - .8 * Math.abs(Math.sin(t * 3)), 1, 0, 1, () => { R(c, -8, -8, 14, 12, 1.5, L1); R(c, -2.5, -8, 3, 12, 0, WH); L(c, 'M-1-8q-5-6-6-1q2 2 6 1q5-6 6-1q-2 2-6 1', WH, 1.4); }); kid(c, kx2, t, 'glad', { jump: 0, p });
    const v = fr(t * .4); at(c, mx + 14 + 3 * Math.sin(v * 6), G - 40 - 18 * v, .8, 0, ease((e - 3.2) / .5) * Math.sin(PI * v) * .9, () => F(c, 'M0 3C-7-2-4-7 0-3.500C4-7 7-2 0 3Z', COR)); return; }
  if (how === 'even') { fall(c, t, e, w * .4, w - 6, G - 4, [COR, GOLD, WAT, L1], 12); calm(c, mx - 24, G, 1.05, t); { const h = headOf(P('stand')); hat(c, mx - 24 + h[0] - 1, G + (h[1] - 7) * 1.05, .88, -.1); } R(c, mx + 2, G - 13, 30, 13, 2, L2); cake(c, mx + 17, G - 13, t); kid(c, kx + 6, t, 'glad', { jump: mix(1, .35, ease((e - 3) / 2)) }); return; }
  const fly = ease(e / 1.1), sx = mix(mix(42, mx, 1 - lv), mx, fly), near = fly * fly * fly, mk = mix(.78, 1.05, near), sy = G - 5 * (1 - fly), u = ease((e - 1.1) / .7), n = Math.max(1, Math.round(lv * 12)), hop = u * mix(1, .4, ease((e - 4) / 2.5)) * Math.abs(Math.sin(t * 4.2)), mp = u < 1 ? P('stand', { lean: 6 * (1 - u) + 2 }) : null;
  fall(c, t, e, w * .4, w - 6, G - 4, [COR, GOLD, WAT, L1], 12); coins(c, mx - 48, G, 1, t, e, lv, mx + 20, G - 44, 2.1);
  const kp = P('stand', { hh: 14.5 + hop, lean: 2 * Math.sin(t * 1.7), f1x: 4, f2x: -4, a1: 2.35 + .1 * Math.sin(t * 3), b1: .2, a2: -2.1 - .3 * Math.sin(t * 8), b2: -.4 }), q = sho(kp), kh = [kx - (q[0] + 8.2 * Math.sin(kp.a1) + 7.8 * Math.sin(kp.a1 + kp.b1)) * .84, G - 5 * hop + (q[1] + 8.2 * Math.cos(kp.a1) + 7.8 * Math.cos(kp.a1 + kp.b1)) * .84];
  let hx = kh[0], hy = kh[1]; if (mp) { const s = sho(mp), a = 13, b = -7; reach(mp, a, b); hx = mix(sx + (s[0] + a) * mk, kh[0], u); hy = mix(sy + (s[1] + b) * mk, kh[1], u); guy(c, sx, sy, mk, mp, 'glad', { sits: false }); const h = headOf(mp); hat(c, sx + (h[0] - 1) * mk, sy + (h[1] - 7) * mk, .84 * mk, mp.lean * PI / 180 - .1); } else { const h = mix(4, .8, ease((e - 4) / 2)) * Math.abs(Math.sin(t * 5)), p = P('cheer', { a1: 1.5 + .35 * Math.sin(t * 11), b1: .9, a2: 1.2 - .35 * Math.sin(t * 11), b2: 1 }); guy(c, mx, G - h, 1.05, p, 'glad', { sits: false }); const f = headOf(p); hat(c, mx + f[0] - 1, G - h + (f[1] - 7) * 1.05, .88, -.1); }
  bunch(c, hx, hy, n, t, mix(.68, .84, near)); folk(c, kx, G - 5 * hop, .84, kp, { shirt: ['#ffb59a', COR], arm: '#e8795a', hair: 'tuft', hat: true, head: 1.12, dir: -1, mood: 'glad' }); };

/* ---------- home work: the wall is done, all of it ---------- */
const pail = (c, x, y, lv, t, flip) => at(c, x, y, 1, 0, 1, () => { if (flip) { c.translate(0, -31); c.scale(1, -1); } const s = 'M-17-31L-13 0H13L17-31Z'; c.globalAlpha *= .3; F(c, s, WH); c.globalAlpha /= .3; if (lv > .01) { c.save(); c.clip(new window.Path2D(s)); c.fillStyle = COR; c.beginPath(); c.moveTo(-20, 2); for (let q = -20; q <= 20; q += 4) c.lineTo(q, -29 * lv - .8 + .7 * Math.sin(q * .4 + t * 4)); c.lineTo(20, 2); c.fill(); c.restore(); } L(c, s, WH, 2); L(c, 'M-17-31H17', WH, 3); if (!flip) L(c, 'M-17-31Q0-54 17-31', FOLD, 1.5); });
const home = (c, w, t, e, how, lv) => { const a = 78, b = w - 22, u = ease(e / 1.1); R(c, a, 3, b - a, G - 3, 3, '#f3f8f7'); c.save(); c.beginPath(); c.roundRect(a, 3, b - a, G - 3, 3); c.clip(); c.fillStyle = COR; c.fillRect(a, 3, mix((b - a) * .55, b - a, u), G); const v = fr((e - 1.2) / 5) * 5 / 1.1; if (e > 1.2 && v < 1) { const x = mix(a - 50, b + 20, v); F(c, 'M' + P2(x, 90) + 'L' + P2(x + 34, 0) + 'h16L' + P2(x + 16, 90) + 'Z', 'rgba(255,255,255,.28)'); } c.restore();
  at(c, b - 34, 34, 1, 0, 1, () => { R(c, -17, -17, 34, 34, 2, L1); R(c, -14, -14, 28, 28, 1, INK); at(c, 5, -4, .62, -.35, 1, () => F(c, 'M2-9A9 9 0 1 0 9 4A7.500 7.500 0 0 1 2-9Z', SUN)); D(c, -7, -8, .9, WH); D(c, -5, 7, .7, WH); R(c, -1, -14, 2, 28, 0, L1); R(c, -14, -1, 28, 2, 0, L1); R(c, -19, 16, 38, 3.5, 1, FOLD); });
  if (how === 'over') { pail(c, 116, G, 0, t, true); shock(c, 114, G - 30, G + 3, 1.1, t, e, Math.min(74, w - 185), 1, { p: { hh: 4, f1x: 13, f1y: -13 + Math.sin(t * 2.4), f2x: 10, f2y: -12 - Math.sin(t * 2.4) } }); return; }
  pail(c, 38, G, how === 'left' ? Math.max(.08, lv) : 0, t); if (how === 'left') { coins(c, 176, G, 1, t, e, lv, 40, G - 34); glad(c, 122, G, 1.12, t, e); } else calm(c, 122, G, 1.12, t); };

/* ---------- hospital or treatment: he is well and goes home, whatever it cost ---------- */
const hospital = (c, w, t, e, how, lv) => { const bx = w * .05, wx = w * .3, vx = w * .85, u = clip(e / 1.7), off = -34 * (1 - ease(u)), st = u < 1 ? Math.sin(e * 9) * Math.sin(PI * u) : 0, br = Math.sin(t * 1.7);
  at(c, wx, 3, .9, 0, 1, () => { R(c, -30, 0, 60, 42, 3, WH); R(c, -27, 3, 54, 36, 2, '#bfe9f2'); c.save(); c.beginPath(); c.roundRect(-27, 3, 54, 36, 2); c.clip(); D(c, 10, 14, 13 + .8 * br, 'rgba(255,231,176,.45)'); D(c, 10, 14, 8, SUN); F(c, 'M-30 34Q-12 24 4 32T32 30V42H-30Z', L2); c.restore(); R(c, -1, 3, 2, 36, 0, WH); F(c, 'M-34-2H-18Q-20 20-28 44H-34Z', FOLD); F(c, 'M34-2H18Q20 20 28 44H34Z', FOLD); });
  const bl = Math.min(118, w * .36); R(c, bx - 8, G - 40, 5, 40, 2, FOLD); R(c, bx + bl, G - 32, 5, 32, 2, FOLD); R(c, bx - 4, G - 15, bl + 6, 5, 2, FOLD); R(c, bx, G - 23, bl, 9, 4, WH); R(c, bx + 3, G - 31, 26, 9, 4.5, '#dcefec'); F(c, 'M' + P2(bx + 34, G - 14) + 'V' + P2(G - 24) + 'q0-3 3-3H' + P2(bx + bl - 3) + 'q3 0 3 3V' + P2(G - 14) + 'Z', '#bfe9f2'); R(c, bx + 34, G - 27, 9, 13, 2, WH);
  const vb = G - 22, dr = how === 'over' ? 1 : how === 'even' ? .25 : 0; R(c, vx - 34, vb, 64, 5, 2, WH); R(c, vx - 28, G - 17, 4, 17, 1, FOLD); R(c, vx + 20, G - 17, 4, 17, 1, FOLD); const fx = vx + 13; bloom(c, fx - 2, vb - 22, 25, -.55, dr, COR, t, 0); bloom(c, fx + 2, vb - 22, 25, .55, dr, SUN, t, 1); bloom(c, fx, vb - 22, 31, .03, dr * .8, WH, t, 2);
  const v = 'M-9-26Q-6-20-11-13Q-14-3-8 0H8Q14-3 11-13Q6-20 9-26Z', q = how === 'left' ? Math.max(.08, lv) : 0; at(c, fx, vb, 1, 0, 1, () => { c.globalAlpha *= .32; F(c, v, WH); c.globalAlpha /= .32; if (q) { c.save(); c.clip(new window.Path2D(v)); c.fillStyle = WAT; c.fillRect(-15, -23 * q, 30, 24); c.fillStyle = WH; c.fillRect(-15, -23 * q, 30, 1.2); c.restore(); } L(c, v, WH, 1.7); }); if (how === 'left') coins(c, vx - 17, vb, .62, t, e, lv, fx, vb - 24, 1.8);
  const k = 1.12, hx = w * .62 + off, sx = hx - 31, mx = (hx + sx) / 2, my = G - 21 * k + .5 * br, ph = P('stand', { hh: 17.5 + .25 * br, f1x: 3.5 + 6 * st, f1y: 3 * Math.max(0, st), f2x: -3.5 - 6 * st, f2y: 3 * Math.max(0, -st), a1: u < 1 ? .3 : mix(.3, 1.6, ease(Math.sin(PI * clip(fr(t / 5) / .5)) * 1.6)) + .25 * Math.sin(t * 9) * Math.sin(PI * clip(fr(t / 5) / .5)), b1: .75 }), ps = P('stand', { hh: 17 + .2 * br, f1x: 3.5 - 6 * st, f1y: 3 * Math.max(0, -st), f2x: -3.5 + 6 * st, f2y: 3 * Math.max(0, st), a2: -.25, b2: -.2 }), a = sho(ph), b = sho(ps);
  reach(ph, (mx - hx) / k - a[0], (my - G) / k - a[1], true); reach(ps, (mx - sx) / k - b[0], (my - G) / k - b[1]); folk(c, sx, G, k, ps, { shirt: ['#ffb59a', COR], arm: '#e8795a', hair: 'long', mood: 'glad' }); folk(c, hx, G, k, ph, { shirt: [L1, L2], arm: '#3d927f', mood: 'glad' });
  for (let i = 0; i < 2; i++) { const f = fr(t * .3 + i / 2); at(c, mx + 3 * Math.sin(f * 6), my - 30 - 22 * f, .8, 0, ease((e - 1.6) / .5) * Math.sin(PI * f) * .9, () => F(c, 'M0 3C-7-2-4-7 0-3.500C4-7 7-2 0 3Z', COR)); } };

/* ---------- something else: the robot has made it to the flag ---------- */
const other = (c, w, t, e, how, lv) => { const x = w - 80; night(c, w, t, e, w * .62, 14, 8, w * .46); flag(c, w - 24, G, t); if (how === 'over') { ROBO(c, x, t, 0, Math.max(.001, e), 0, 0); const s = clip((e - .1) / .7) * .2; bill(c, x - 1 + 26 * s, G - 31, G + 3, t, e, -1, 74, 1.1); return; }
  const d = how === 'left' ? mix(.9, .3, ease((e - 3.5) / 2.5)) : 0; ROBO(c, x - (d ? 3 * Math.sin(t * 2.6) : 0), t, how === 'left' ? Math.max(.18, lv) : 0, 0, t * 1.1, d); if (how === 'left') { fall(c, t, e, w * .45, w - 6, G - 4, [COR, GOLD, WAT, L1], 10); coins(c, x - 62, G, 1, t, e, lv, x, G - 36); } };

App.eventEnd = { vacation: [low, vacation], roadtrip: [back, roadtrip], festival: [back, festival], wedding: [back, wedding], birthday: [back, birthday], home: [low, home], hospital: [low, hospital], other: [back, other] };
})();
