/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: the Next 12 months page's top card, a roller coaster (owner's pick, 24 Dec 2026). The track goes through bank and cash at the end of each
   month, up and down as it does; where money runs short the rails are red, on the ground. A little train rides the year, slower over the tops,
   quicker through the dips. The track runs off both sides of the card: the train leaves on the right and comes in again on the left, so
   there is no end to hang off and no cut. It took the place of the chart "Cash at each month end".
   core/phone-scene.js draws the card; the switch is 'aheadcoaster' in core/features.js.
     App.coaster.say(d, open)          {big, words, after, foot}: the heading and the three figures, in words that are true for any year
     App.coaster.track(ends, w)        the rails for these month ends on a card w px wide; two: room for two carriages
     App.coaster.ride(track, k)        how far along the rails the train is, k = 0…1 of a ride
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
  const n = d.months.length, t = track(d.months.map(x => x.end), w), bad = t.p.map(q => q[1] > GROUND - 7), parts = [];
  t.p.forEach((_, i) => { const c = parts[parts.length - 1]; if (c && c.bad === bad[i]) c.to = i; else parts.push({ bad: bad[i], from: c ? i - 1 : i, to: i }); });
  let ties = '', D = 0; t.p.forEach((q, i) => { if (t.L[i] >= D) { D += 7; ties += line([q, t.low[i]]); } });
  const post = i => { const X = xAt(i, n, w), y = t.low[Math.round(X + IN)][1]; return y < GROUND - 2 ? '<path class="l-fold" d="M' + X.toFixed(1) + ' ' + y.toFixed(1) + 'V' + GROUND + '" stroke-width="1.600" opacity=".5"/>' : ''; };
  st.innerHTML = S.layer('scn-l', S.svg(w, H, S.hill(w, GROUND, 80) + d.months.map((_, i) => post(i)).join('') + '<rect class="c-bed" x="0" y="' + GROUND + '" width="' + w + '" height="' + (H - GROUND) + '"/><path class="l-fold" d="' + ties + '" stroke-width="1.100" opacity=".75"/>' +
      parts.map(c => '<path class="' + (c.bad ? 'l-red' : 'l-pap') + '" d="' + line(t.p.slice(c.from, c.to + 1)) + line(t.low.slice(c.from, c.to + 1)) + '" fill="none" stroke-width="2" stroke-linejoin="round"/>').join(''))) +
    (t.two ? car(false) : '') + car(true) + '<div class="scn-l">' + d.months.map((x, i) => '<span class="rc-m' + (num(x.end) < -0.5 ? ' bad' : '') + '" style="left:' + xAt(i, n, w).toFixed(1) + 'px">' + mon(x.month)[0] + '</span>').join('') + '</div>';
  const cars = [...st.querySelectorAll('.rc-car')], pose = s => { const q = seat(t, s); return 'translate(' + q.x.toFixed(2) + 'px,' + q.y.toFixed(2) + 'px) rotate(' + q.tilt.toFixed(2) + 'deg)'; }, len = 10000 * clamp(w / 343, 1, 1.8);
  const at = k => ride(t, k / RIDE), N = 360, here = seek(t.p.map(q => q[0]), SIDE + REAR + 14);   // standing still: in the station, at this month
  cars.forEach(c => {
    const off = c === cars[cars.length - 1] ? 0 : -REAR, up = c.querySelector('.rc-up'), dn = c.querySelector('.rc-dn');
    c.style.transform = pose(t.L[here[0]] + off); up.style.opacity = 0;
    m.go(c, S.frames(N, k => ({ transform: pose(at(k) + off) })), len);
    m.go(up, S.frames(N, k => ({ opacity: arms(seat(t, at(k) + off).tilt).toFixed(2) })), len);
    m.go(dn, S.frames(N, k => ({ opacity: (1 - arms(seat(t, at(k) + off).tilt)).toFixed(2) })), len);
  });
  /* the month it is passing is the brightest */
  const when = i => { const [a] = seek(t.p.map(q => q[0]), xAt(i, n, w)), total = t.T[t.T.length - 1]; return t.T[a] / total * RIDE; };
  st.querySelectorAll('.rc-m').forEach((e, i) => { if (e.classList.contains('bad')) return; const c = when(i); m.go(e, [{ opacity: .62, offset: 0 }, { opacity: .62, offset: Math.max(.001, c - .035) }, { opacity: 1, offset: c }, { opacity: .62, offset: Math.min(.999, c + .035) }, { opacity: .62, offset: 1 }], len); });
  if (d.open && App.goldLocks) App.goldLocks.chart(st, d, Math.round(xAt(d.open - 1 + .25, n, w)));   // the curtain over the months a free family does not see
};
S.add('aheadcoaster', { h: H, draw });
const card = (d, open) => S.card('aheadcoaster', Object.assign({ label: 'Next 12 months', data: { months: d.months, open } }, say(d, open)));
App.coaster = { say, track, heights, ride, seat, lean, arms, card, GROUND, GAP, SHARP, H };
})();
