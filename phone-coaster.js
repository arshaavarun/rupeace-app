/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: the Next 12 months page's top card, a roller coaster (owner's pick, 24 Dec 2026). The track goes through bank and cash at the end of each
   month, up and down as it does; where money runs short the rails are red, on the ground. A little train rides the year, slower over the tops,
   quicker through the dips. The track runs off both sides of the card: the train leaves on the right and comes in again on the left, so
   there is no end to hang off and no cut. It took the place of the chart "Cash at each month end".
   core/phone-scene.js draws the card; the switch is 'aheadcoaster' in core/features.js.
     App.coaster.say(d, open)          {big, words, after, foot}: the heading and the three figures, in words that are true for any year
     App.coaster.track(ends, w)        the rails for these month ends on a card w px wide; two: room for two carriages
     App.coaster.ride(track, k)        how far along the rails the train is, k = 0…1 of a ride
     App.coaster.gone(months, open)    from which month money is short and stays short to the end of the year; -1: never, or from the very first month.
                                       There the train rolls into a dark tunnel under a red light and does not come out: nobody knows where it goes
                                       (owner's pick, 30 Dec 2026)
     App.coaster.stuck(months, open)   short in every month from this one on: the train cannot leave the station, its signal is red
     App.coaster.best(months, open)    the month with the most money, where a flag stands and the riders' hands go up; -1: some month is short, or the
                                       most is what there is now (nothing to climb to)
     App.coaster.times(track, w, px)   {end, ride, len}: how far the train goes, how long it rides, how long a round is; px: where the tunnel is, else 0
     App.coaster.card(d, open)         d: /api/projection; open: how many months a free family sees (Gold), else none */
(function () {
'use strict';
const App = window.App, S = App.scene, { num, clamp } = S;
const H = 122, GROUND = 94, HIGH = 27, LOW = 81, IN = 20, OUT = 48, GAP = 5.5, SIDE = 19, RIDE = .97, REAR = 28, SHARP = 95;   // IN, OUT: how far the rails run past the left and the right side, just enough to hide the train; GAP: between the two rails; RIDE: the share of a round it is on the track; REAR: how far behind the second carriage is; SHARP: the most the two may lean towards each other, in degrees

/* ---------- the words ---------- */
const mon = m => App.MN[Number(m.slice(5, 7)) - 1], neg = v => App.money(v);
const say = (d, open) => {
  const all = d.months, seen = open ? all.slice(0, open) : all, ends = seen.map(m => num(m.end)), last = seen[seen.length - 1], bad = [];
  ends.forEach((v, i) => { if (v < -0.5) bad.push(i); });
  const a = bad[0], z = bad[bad.length - 1], run = bad.length === z - a + 1, today = ['Today', neg(num(d.start))], amt = { big: neg(ends[ends.length - 1]), after: 'by ' + App.month(last.month) };
  if (open) {                                               // Gold: only what a free family sees; running short is always said
    const s = d.short && d.short.month, by = Math.round(-num(d.short && d.short.end));
    return Object.assign(s ? { big: 'Runs short in ' + App.month(s), words: true, after: by > 0 ? 'by ' + App.money(by) : '' } : amt, { foot: [today].concat(seen.map(m => ['End of ' + mon(m.month), neg(num(m.end)), num(m.end) < -0.5])) });
  }
  let hi = 0, lo = 0; ends.forEach((v, i) => { if (v > ends[hi]) hi = i; if (v < ends[lo]) lo = i; });
  const top = [today, ['Highest · ' + mon(seen[hi].month), neg(ends[hi])], ['Lowest · ' + mon(seen[lo].month), neg(ends[lo]), ends[lo] < -0.5]];
  if (!bad.length) return Object.assign(amt, { foot: top });
  if (run && z === ends.length - 1) return { words: true, big: a ? (bad.length === 1 ? 'Runs short in ' + App.month(last.month) : 'Money lasts till ' + App.month(seen[a - 1].month)) : 'Short from this month on', foot: [today, ['Short from', App.month(seen[a].month), true], ['Short by', App.money(-ends[a])]] };
  return { words: true, big: bad.length === 1 ? 'Short only in ' + App.month(seen[a].month) : run ? 'Short from ' + mon(seen[a].month) + ' to ' + mon(seen[z].month) : 'Short in ' + bad.length + ' months', foot: top };
};

/* ---------- the track ---------- */
const xAt = (i, n, w) => SIDE + i * (w - 2 * SIDE) / Math.max(1, n - 1);
/* heights: the most money at HIGH, almost none at LOW, short on the ground */
const heights = (ends, tall = 1) => { const most = Math.max(...ends, 1); return ends.map(v => (v < -0.5 ? GROUND : LOW - (LOW - HIGH) * ((1 - tall) / 2 + tall * clamp(v / most, 0, 1)))); };
const lay = (ends, w, tall) => {
  const n = ends.length, y = heights(ends, tall), h = (w - 2 * SIDE) / Math.max(1, n - 1), d = y.slice(1).map((v, i) => (v - y[i]) / h);
  const slope = y.map((_, i) => (i === 0 || i === n - 1 || d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])));   // through every month, never past one
  const f = X => {
    if (n < 2 || X <= SIDE) return y[0]; if (X >= w - SIDE) return y[n - 1];
    const i = Math.min(n - 2, Math.floor((X - SIDE) / h)), t = (X - SIDE) / h - i, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y[i] + (t3 - 2 * t2 + t) * h * slope[i] + (-2 * t3 + 3 * t2) * y[i + 1] + (t3 - t2) * h * slope[i + 1];
  };
  const soft = X => { let a = 0, b = 0; for (let k = -9; k <= 9; k++) { const g = Math.exp(-k * k / 22); a += g * f(X + k); b += g; } return a / b; };   // no kink sharper than a carriage can take
  const p = []; for (let X = -IN; X <= w + OUT; X += 1) p.push([X, soft(X)]);
  const low = p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [q[0] - (b[1] - a[1]) / L * GAP, q[1] + (b[0] - a[0]) / L * GAP]; });   // the second rail: the same distance away everywhere
  const L = [0], T = [0], top = Math.min(...p.map(q => q[1]));
  for (let i = 1; i < p.length; i++) { const s = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); L.push(L[i - 1] + s); T.push(T[i - 1] + s / Math.sqrt(1 + .075 * (p[i][1] - top))); }
  return { p, low, L, T, n, w };
};
/* up and down again and again: hills too sharp for two carriages are laid a little flatter, all of them alike. Still too sharp (one short month
   between good ones): as tall as ever, for one carriage */
const track = (raw, w) => {
  const ends = raw.map(num);
  for (let tall = 1; tall > .45; tall -= .1) { const t = lay(ends, w, tall); if (lean(t) <= SHARP) return Object.assign(t, { two: true }); }
  return Object.assign(lay(ends, w), { two: false });
};
const seek = (A, s) => { let a = 0, b = A.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (A[m] <= s) a = m; else b = m; } return [a, clamp((s - A[a]) / (A[b] - A[a] || 1), 0, 1)]; };
const on = (t, s) => { const [i, q] = seek(t.L, clamp(s, 0, t.L[t.L.length - 1])), a = t.p[i], b = t.p[i + 1]; return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]; };
const ride = (t, k) => { const [i, q] = seek(t.T, clamp(k, 0, 1) * t.T[t.T.length - 1]); return t.L[i] + (t.L[i + 1] - t.L[i]) * q; };
/* a carriage at s along the rails: where, and how it is tilted (its two wheels are 12 px apart) */
const seat = (t, s) => { const a = on(t, s - 6), b = on(t, s + 6); return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 - 1.3, tilt: Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI }; };
/* the most the two carriages lean towards each other anywhere, in a dip */
const lean = t => { let most = 0; for (let s = REAR; s < t.L[t.L.length - 1]; s += 4) most = Math.max(most, seat(t, s - REAR).tilt - seat(t, s).tilt); return most; };
const arms = tilt => { const q = clamp((tilt - 14) / 22, 0, 1); return q * q * (3 - 2 * q); };   // up on a steep way down

/* ---------- the tunnel ---------- */
const gone = (months, open) => { if (open) return -1; let a = months.length; while (a > 0 && num(months[a - 1].end) < -0.5) a--; return a > 0 && a < months.length ? a : -1; };
const stuck = (months, open) => !open && months.length > 0 && months.every(m => num(m.end) < -0.5);
const best = (months, open) => { const e = months.map(m => num(m.end)); if (open || !e.length || e.some(v => v < -0.5)) return -1; const hi = e.indexOf(Math.max(...e)); return e[hi] - e[0] > e[hi] * .02 ? hi : -1; };
const mouth = (a, n, w) => (a < 0 ? 0 : Math.min(xAt(a, n, w) + 10, w - 20));        // px across: just after the rails reach the ground, never cut off by the card's side
const DARK = 1700, SOON = 4200;                             // ms: nothing comes out; and the ride there is never shorter than this
const times = (t, w, px) => {
  const len = 10000 * clamp(w / 343, 1, 1.8); if (!px) return { end: 1, ride: len * RIDE, len };
  const [i] = seek(t.p.map(q => q[0]), px + 20), s = Math.min(t.L[t.L.length - 1], t.L[i] + REAR), [k] = seek(t.L, s), end = t.T[k + 1] / t.T[t.T.length - 1], ride = Math.max(SOON, len * RIDE * end);
  return { end, ride, len: ride + DARK };
};
const half = (x, s, y0, low) => 'M' + (low ? x + ' ' + y0 + 'H' : '') + (x + s * 13) + (low ? '' : ' ' + y0) + 'V' + (GROUND - 13) + 'A13 13 0 0 ' + (s < 0 ? 1 : 0) + ' ' + x + ' ' + (GROUND - 26) + (low ? 'Z' : '');      // one half of the arch: filled (low), or its rim
const rim = (x, s) => '<path class="l-fold" d="' + half(x, s, GROUND + 6) + '" stroke-width="2.600"/>', hole = (x, s) => '<path class="rc-hole" d="' + half(x, s, GROUND + 7, true) + '"/>';
const slope = x => { const y = v => ' ' + (GROUND - v); return '<path class="rc-hill" d="M' + x + y(0) + 'V' + (GROUND - 34) + 'C' + (x - 8) + y(30) + ' ' + (x - 20) + y(18) + ' ' + (x - 30) + y(0) + 'Z"/>'; };
/* what stands in front of the train: the mountain from the middle of the arch on, and the dark it disappears in */
const front = (x, w) => {
  const y = v => ' ' + (GROUND - v), at = (...a) => a.map(([d, v]) => (x + d) + y(v)).join(' '), far = Math.max(w + 6, x + 150);
  return '<defs><linearGradient id="rcDark" x1="0" x2="1"><stop offset="0" class="rc-in" stop-opacity="0"/><stop offset=".7" class="rc-in"/></linearGradient></defs>' +
    '<path class="rc-hill" d="M' + x + y(-7) + 'V' + (GROUND - 34) + 'C' + at([14, 50], [26, 62], [48, 60]) + 'S' + at([86, 40], [112, 46]) + 'S' + (far - 10) + y(40) + ' ' + far + y(36) + 'V' + (GROUND + 7) + 'Z"/>' +
    '<path d="M' + at([48, 60]) + 'C' + at([62, 59], [72, 50], [84, 47]) + 'C' + at([70, 40], [62, 34], [58, 22]) + 'C' + at([50, 32], [54, 46], [48, 60]) + 'Z" opacity=".12"/>' +
    hole(x, 1) + '<rect x="' + (x - 11) + '" y="' + (GROUND - 24) + '" width="12" height="31" fill="url(#rcDark)"/>' + rim(x, 1);
};

/* ---------- the station, and the flag on the best month ---------- */
const STOP = 146, ROOF = 46, SIGN = [212, 52], TRY = 2400;   // STOP: where the train stands; TRY: ms from one try to leave to the next
const tug = ms => (ms < 700 ? 5 * (q => q * q * (3 - 2 * q))(ms / 700) : ms < 2000 ? 5 * Math.exp(-(ms - 700) / 210) * Math.cos((ms - 700) / 105) : 0);      // a little forward, and it rolls back
const station = () => {
  const a = 40, b = 176, W = (b - a + 8) / 12, y = ROOF, [x, v] = SIGN;
  return '<rect class="c-fold" x="' + a + '" y="' + (GROUND - 7) + '" width="' + (b - a) + '" height="8" rx="2" opacity=".55"/><path class="l-fold" d="' + [a + 12, (a + b) / 2, b - 12].map(q => 'M' + q + ' ' + (GROUND - 7) + 'V' + y).join('') + '" stroke-width="2.400"/><path class="c-pap" d="M' + (a - 4) + ' ' + y + 'L' + (a + 12) + ' ' + (y - 14) + 'H' + (b - 12) + 'L' + (b + 4) + ' ' + y + 'Z"/>' +
    Array.from({ length: 12 }, (_, i) => '<path class="' + (i % 2 ? 'c-pap' : 'c-l1') + '" d="M' + (a - 4 + i * W) + ' ' + y + 'h' + W + 'v2a' + W / 2 + ' ' + W / 2 + ' 0 0 1-' + W + ' 0Z"/>').join('') +
    '<path class="l-fold" d="M' + x + ' ' + GROUND + 'V' + (v + 5) + '" stroke-width="2"/><rect class="rc-hole l-fold" x="' + (x - 5) + '" y="' + (v - 6) + '" width="10" height="12" rx="3.500" stroke-width="1"/>';
};
const lamp = (x, y) => '<div class="scn-p rc-lamp" style="left:' + x + 'px;top:' + y + 'px"><i></i><b></b></div>';
const POLE = 24, FLAG = 18, near = (x, X) => { const e = q => { q = clamp(q, 0, 1); return q * q * (3 - 2 * q); }; return e((x - X + 85) / 35) * (1 - e((x - X - 35) / 35)); };      // near: hands up from a little before the flag to a little after
const wave = (c, ms) => { const t = (ms || 0) / 105, y = q => 4 + 2 * q / FLAG * Math.sin(q / 3.6 - t); c.fillStyle = '#7fd0b9'; c.beginPath(); for (let i = 0; i <= FLAG; i++) c.lineTo(FLAG + 1 - i, y(i)); for (let i = FLAG; i >= 0; i--) c.lineTo(FLAG + 1 - i, y(i) + 11); c.closePath(); c.fill(); };

/* ---------- the drawing ---------- */
const line = a => 'M' + a.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L');
const man = (q, cls) => '<path class="' + cls + '" d="M' + (q - 2.8) + '-6V-10.500Q' + q + '-14 ' + (q + 2.8) + '-10.500V-6Z"/><circle class="c-white" cx="' + q + '" cy="-13.800" r="2.600"/>';
const arm = (q, cls, up) => '<path class="' + cls + '" d="M' + (q - 1.6) + '-11.500L' + (up ? q - 3.6 : q - 2.5) + (up ? '-17.500' : '-8.500') + 'M' + (q + 1.6) + '-11.500L' + (up ? q + 3.6 : q + 2.8) + (up ? '-17.500' : '-9') + '" stroke-width="1.500" stroke-linecap="round"/>';
const both = (fn, a) => fn(-4.2, a + 'l1') + fn(3.4, a + 'fold');
const back = '<path class="c-sun" d="M-10-3V-9.500Q-10-11-8.500-11H-8Q-7-11-6.800-10L-6.300-8H1V-3Z"/>';
const carBox = (inner, cls) => '<div class="' + cls + '">' + S.svg(30, 22, inner, '-13 -21 30 22') + '</div>';
const car = front => '<div class="scn-p rc-car">' + carBox((front ? '' : '<path class="l-bed" d="M10-4.200H17" stroke-width="1.800"/>') + both(man, 'c-') + back + '<path class="c-dot" d="' + (front ? 'M1-8H5.500L7-9.500Q12-8 13-4.500Q13.200-3 12-3H1Z' : 'M1-8H8.500Q10-8 10-6.500V-3H1Z') + '"/><path class="l-gold" d="M-9.500-4.600H' + (front ? 12 : 9.5) + '" style="stroke-width:1.300"/>' +
  [-6, 6].map(q => '<circle class="c-bed" cx="' + q + '" cy="-1.700" r="2.200"/><circle class="c-white" cx="' + q + '" cy="-1.700" r=".8"/>').join(''), 'rc-body') + carBox(both((q, c) => arm(q, c, false), 'l-'), 'rc-dn') + carBox(both((q, c) => arm(q, c, true), 'l-'), 'rc-up') + '</div>';
const draw = (st, w, d, m) => {
  const n = d.months.length, t = track(d.months.map(x => x.end), w), bad = t.p.map(q => q[1] > GROUND - 7), parts = [], px = Math.round(mouth(gone(d.months, d.open), n, w)), go = times(t, w, px), wait = stuck(d.months, d.open), top = best(d.months, d.open), fx = top < 0 ? 0 : xAt(top, n, w), fy = top < 0 ? 0 : t.p[Math.round(fx + IN)][1];
  t.p.forEach((_, i) => { const c = parts[parts.length - 1]; if (c && c.bad === bad[i]) c.to = i; else parts.push({ bad: bad[i], from: c ? i - 1 : i, to: i }); });
  let ties = '', D = 0; t.p.forEach((q, i) => { if (t.L[i] >= D) { D += 7; ties += line([q, t.low[i]]); } });
  const post = i => { const X = xAt(i, n, w), y = t.low[Math.round(X + IN)][1]; return y < GROUND - 2 ? '<path class="l-fold" d="M' + X.toFixed(1) + ' ' + y.toFixed(1) + 'V' + GROUND + '" stroke-width="1.600" opacity=".5"/>' : ''; };
  st.innerHTML = S.layer('scn-l', S.svg(w, H, S.hill(w, GROUND, 80) + d.months.map((_, i) => post(i)).join('') + (px ? slope(px) : '') + '<rect class="c-bed" x="0" y="' + GROUND + '" width="' + w + '" height="' + (H - GROUND) + '"/>' + (px ? hole(px, -1) + rim(px, -1) : '') + (wait ? station() : '') + (fx ? '<path class="l-pap" d="M' + fx.toFixed(1) + ' ' + (fy + 2).toFixed(1) + 'V' + (fy - POLE).toFixed(1) + '" stroke-width="2" stroke-linecap="round"/>' : '') + '<path class="l-fold" d="' + ties + '" stroke-width="1.100" opacity=".75"/>' +
      parts.map(c => '<path class="' + (c.bad ? 'l-red' : 'l-pap') + '" d="' + line(t.p.slice(c.from, c.to + 1)) + line(t.low.slice(c.from, c.to + 1)) + '" fill="none" stroke-width="2" stroke-linejoin="round"/>').join(''))) +
    (fx ? '<canvas class="scn-p rc-flag" style="left:' + (fx - FLAG - 1).toFixed(1) + 'px;top:' + (fy - POLE - 3).toFixed(1) + 'px"></canvas>' : '') + (t.two ? car(false) : '') + car(true) + (wait ? lamp(...SIGN) : '') + (px ? S.layer('scn-l', S.svg(w, H, front(px, w))) + lamp(px, GROUND - 32) : '') + '<div class="scn-l">' + d.months.map((x, i) => '<span class="rc-m' + (num(x.end) < -0.5 ? ' bad' : '') + '" style="left:' + xAt(i, n, w).toFixed(1) + 'px">' + mon(x.month)[0] + '</span>').join('') + '</div>';
  const cars = [...st.querySelectorAll('.rc-car')], pose = s => { const q = seat(t, s); return 'translate(' + q.x.toFixed(2) + 'px,' + q.y.toFixed(2) + 'px) rotate(' + q.tilt.toFixed(2) + 'deg)'; }, len = wait ? TRY : go.len;
  const share = go.ride / len, stand = t.L[seek(t.p.map(q => q[0]), STOP)[0]], at = k => (wait ? stand + tug(k * TRY) : ride(t, Math.min(1, k / share) * go.end)), N = wait ? 120 : 360, here = seek(t.p.map(q => q[0]), wait ? STOP : px ? Math.min(SIDE + REAR + 14, px - 16) : SIDE + REAR + 14);   // standing still: in the station, at this month
  cars.forEach(c => {
    const off = c === cars[cars.length - 1] ? 0 : -REAR, up = c.querySelector('.rc-up'), dn = c.querySelector('.rc-dn');
    c.style.transform = pose(t.L[here[0]] + off); up.style.opacity = 0;
    m.go(c, S.frames(N, k => ({ transform: pose(at(k) + off) })), len);
    const hands = k => { const q = seat(t, at(k) + off); return Math.max(arms(q.tilt), fx ? near(q.x, fx) : 0); };
    m.go(up, S.frames(N, k => ({ opacity: hands(k).toFixed(2) })), len);
    m.go(dn, S.frames(N, k => ({ opacity: (1 - hands(k)).toFixed(2) })), len);
  });
  /* the light over the tunnel blinks once the train comes near, until it is gone */
  if (px) m.go(st.querySelector('.rc-lamp i'), S.frames(N, k => { const ms = k * len - (len - 3600); return { opacity: (.35 + (ms > 0 ? .65 * (.5 - .5 * Math.cos(ms / 3600 * 6 * Math.PI)) : 0)).toFixed(2) }; }), len);
  if (wait) m.go(st.querySelector('.rc-lamp i'), S.frames(24, k => ({ opacity: (.78 - .22 * Math.cos(k * 2 * Math.PI)).toFixed(2) })), len);
  if (fx && m.paint) m.paint(st.querySelector('.rc-flag'), FLAG + 2, 22, wave);
  /* the month it is passing is the brightest */
  const when = i => { const [a] = seek(t.p.map(q => q[0]), xAt(i, n, w)), total = t.T[t.T.length - 1]; return Math.min(1, t.T[a] / total / go.end) * share; };
  st.querySelectorAll('.rc-m').forEach((e, i) => { if (e.classList.contains('bad')) return; const c = when(i); m.go(e, [{ opacity: .62, offset: 0 }, { opacity: .62, offset: Math.max(.001, c - .035) }, { opacity: 1, offset: c }, { opacity: .62, offset: Math.min(.999, c + .035) }, { opacity: .62, offset: 1 }], len); });
  if (d.open && App.goldLocks) App.goldLocks.chart(st, d, Math.round(xAt(d.open - 1 + .25, n, w)));   // the curtain over the months a free family does not see
};
S.add('aheadcoaster', { h: H, draw });
const card = (d, open) => S.card('aheadcoaster', Object.assign({ label: 'Next 12 months', data: { months: d.months, open } }, say(d, open)));
App.coaster = { say, gone, stuck, best, near, tug, TRY, mouth, times, track, heights, ride, seat, lean, arms, card, GROUND, GAP, SHARP, H };
})();
