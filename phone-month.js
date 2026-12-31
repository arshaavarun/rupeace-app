/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: Home's This month card, a paper boat on water (owner's pick "J", 23 Dec 2026, and how it behaves).
   Water: the money left now, out of what came in this month. Dotted line: what is left in a usual month (x.usual, the share that normally goes out:
   core/phone-usual.js; owner, 30 Dec 2026), or Pending dues (bills, EMIs, savings) when those are more. White: yellow means still to pay.
   Boat: calm    this month costs no more than usual, and there is enough for what is due: it drifts from side to side on small waves
         rough   the water is below the line: tall, sharp, uneven waves with foam, lightning (core/phone-storm.js; from 85% spent it strikes the boat), and water bursting up at its bow each time it hits
                 one (core/phone-spray.js); the further below the line, the bigger both get
         red     more went out than came in: the water is gone and it lies on the bottom, in gusts of wind
         dry     nothing in and nothing out yet: no water, but nothing wrong either
         still   a month with no entries, or one yet to start: flat water, the boat drifting over its reflection in a light breeze (owner's pick "B", 24 Dec 2026)
   Sun: the date, from the 1st (left) to the last day (right).
   Every month has it (owner, 23 Dec 2026), by x.when:
         past    how the month ended: the sun is at its last day; dues never paid in it still count, with their line
         next    how it should go: the water is the income expected in it, the line its dues; the amount is what should be left
   The figures come from monthSum in core/phone-home.js: x: {income, spent, emiPaid, saved, now, due, toCome, end, when, rows}
   (rows: how many entries the month has, so one with only transfers is not said to have none).
     App.monthBoat.card(x, {day, last, days, month})   the card; month: its name, for a month other than this one
     App.monthBoat.start(card)                  sets it moving, gliding from where the water was last time
     App.monthBoat.how(x)                       what is in its "How it is worked out" sheet: three boxes, Left now, Pending dues, At month end
     App.monthBoat.opens(sheet)                 in the open sheet, lets each line with an arrow open
     App.monthBoat.scene(x, day, last)          the numbers behind the picture; .path(...) the boat's way over the waves
   All movement is slid by the phone's graphics part (Web Animations on transform), stops off screen, and is left out
   when the phone asks for less movement. Styles: .pbt-*, core/app.css. Tests: google/test/month_boat.js.
   Switch: 'monthboat' in core/features.js; off, the same figures on the plain card. */
(function () {
'use strict';
const App = window.App;
const SEA = 62, LOOP = 36000, EDGE = 34;                    // the sea's height in px (.pbt-sea), one round of everything in ms, how near the boat goes to the sides
const BASE = 22;                                            // the still water's height in a wave's drawing (.pbt-w top in core/app.css)
/* len, amp: a wave's length and height in px; ms: one wave passing; reps: how many waves before the pattern repeats
   (ms x reps fits LOOP a whole number of times); y(u): the water at u px along the pattern, down is more */
const TAU = Math.PI * 2;
const calmY = S => ({ ...S, reps: 1, y: u => S.amp * Math.sin(TAU * u / S.len) });
const roughY = S => ({ ...S, reps: 3, y: u => S.amp * (1 + .3 * Math.sin(TAU * u / S.len / 3)) * (Math.sin(TAU * u / S.len) + .2 * Math.cos(2 * TAU * u / S.len)) });   // sharp crests, flat troughs, no two alike
const CALM = { ...calmY({ len: 188, amp: 3.2, ms: 6000 }), back: calmY({ len: 240, amp: 3, ms: 9000 }) };
const FLAT = { len: 200, amp: 0, ms: 6000, reps: 1, y: () => 0 }; FLAT.back = FLAT;
const seaOf = (state, tough) => (state === 'still' ? FLAT : state !== 'rough' ? CALM : { ...roughY({ len: 116, amp: 8.5 + 4.5 * num(tough), ms: 2000 }), back: roughY({ len: 150, amp: 7 + 3.5 * num(tough), ms: 3000 }) });
const NEAR = .15;                                           // 85% of what came in is gone (owner, 30 Dec 2026)
const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
const afloat = st => st === 'calm' || st === 'rough' || st === 'still';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const scene = (x, day, last) => {
  const inn = num(x.income), left = num(x.now), due = Math.max(0, num(x.due), x.usual === undefined ? 0 : inn * (1 - clamp(num(x.usual), 0, 1))), wet = inn > 0.5 && left > 0.5;
  const full = x.idle ? 40 : SEA, state = x.idle ? 'still' : wet ? (due > 0.5 && left < due - 0.5 ? 'rough' : 'calm') : left < -0.5 ? 'red' : 'dry';
  let level = wet ? clamp(Math.round(left / inn * full), 3, full) : x.idle ? 30 : 0, line = wet && due > 0.5 ? clamp(Math.round(due / inn * full), 2, full + 6) : null;
  if (line !== null && state === 'rough' && line >= 13) level = Math.max(level, 9);      // room for the troughs, still well below the line
  if (line !== null && state === 'rough' && line - level < 4) line = level + 4;      // close to it: still seen to be on the right side of the line
  if (line !== null && state !== 'rough' && left >= due - 0.5 && level - line < 4) { line = Math.max(1, level - 4); level = Math.max(level, line + 4); }
  const tough = state === 'rough' ? clamp((due - left) / due, 0, 1) : 0;             // how far below the line: 0 just under it, 1 nothing left
  const hit = state === 'rough' && left <= inn * NEAR;                               // little of the month's money left: the lightning finds the boat
  return { state, level, line, tough, hit, at: last > 1 ? clamp((num(day) - 1) / (last - 1), 0, 1) : 0 };
};

/* where the boat is at time t (ms), on a card w px wide: x, y (down is more) and its tilt in degrees. y is the front wave's own height at x. */
const path = (state, w, t, tough) => {
  const S = seaOf(state, tough), room = Math.max(0, w / 2 - EDGE), r = TAU * t / LOOP, rough = state === 'rough';
  if (state === 'still') return { x: w / 2 - room * (.92 * Math.cos(r) + .08 * Math.cos(r * 3)), y: .6 * Math.sin(r * 7), tilt: 1.2 * Math.sin(r) + 1.2 * Math.sin(r * 5) + .5 * Math.sin(r * 8) };   // no waves, only the breeze (below): over to the right, then back, leaning a little with it
  const x = w / 2 + (rough ? Math.min(32, room) * Math.sin(r * 3) + Math.min(12, room) * Math.sin(r * 7) : room * Math.sin(r));
  const u = x + t / S.ms * S.len, slope = (S.y(u + 6) - S.y(u - 6)) / 12;         // as wide as its hull feels it
  return { x, y: S.y(u), tilt: Math.atan(slope) * 180 / Math.PI * (rough ? .85 : 1) + (rough ? 5 * Math.sin(r * 11) : 0) };
};

/* every time the boat drops into a trough its bow hits the next wave: [ms, x, y] of each hit in one round */
const hits = (w, tough) => {
  const S = seaOf('rough', tough), out = []; let a = path('rough', w, 0, tough).y, b = path('rough', w, 20, tough).y;
  for (let t = 40; t < LOOP - LIFE; t += 20) {
    const c = path('rough', w, t, tough).y;
    if (b >= a && b > c) { const x = path('rough', w, t, tough).x + 15; out.push([t, x, S.y(x + t / S.ms * S.len)]); }
    a = b; b = c;
  }
  return out;
};
/* the bursts of one round, in order: the bow's hits (big), and between two of them the wind tearing a little spray off a
   crest somewhere else on the card. at(ms): where the water is thrown from at that moment: the bow, or that crest as it goes by */
const splashes = (w, tough) => {
  const S = seaOf('rough', tough), h = hits(w, tough), out = [], sea = (x, t) => S.y(x + t / S.ms * S.len);
  h.forEach(([t], i) => {
    out.push({ t, big: true, at: ms => { const x = path('rough', w, ms, tough).x + 16; return [x, sea(x, ms)]; } });
    const m = t + Math.round(((i + 1 < h.length ? h[i + 1][0] : LOOP) - t) / 2), bx = path('rough', w, m, tough).x, tops = [];
    for (let cx = 30; cx < w - 30; cx++) { const y = sea(cx, m); if (Math.abs(cx - bx) > 46 && y < 0 && y <= sea(cx - 1, m) && y < sea(cx + 1, m)) tops.push([cx, y]); }
    if (tops.length) { const [cx, y] = tops[i % tops.length]; out.push({ t: m, big: false, at: ms => [cx - (ms - m) / S.ms * S.len, y] }); }
  });
  return out;
};
/* how high a burst may go: higher the further below the line, never up into the figures (the room above the highest the bow gets
   while the water is still being thrown up) */
const rise = (level, tough, h) => Math.min(30 + 38 * tough, Math.max(8, SEA + 22 - level + Math.min(...[0, 100, 200, 300, 380].map(ms => h.at(h.t + ms)[1]))));
const LIFE = 850;                                           // ms of the round left free after the last hit

/* foam on crest i: many small dabs, thick on the crest, thinning out down its back. It is part of the wave's own drawing, so it
   can never lag behind it. Two brightnesses, all dabs of one in one path */
const foamOn = (s, i, tough, y) => {
  const out = ['', ''], rnd = k => { const v = Math.sin(k * 91.7 + (i % s.reps) * 47.3) * 43758.5453; return v - Math.floor(v); }, top = s.len * (i + .75), many = 150 + 110 * tough;
  for (let k = 0; k < many; k++) {
    const u = rnd(k), back = k % 2, x = top + (back ? 4 + 46 * u * u : -17 + 25 * u), thick = back ? 3.4 * (1 - u) ** 2 + .8 : (3.4 + 2.6 * tough) * Math.sin(Math.PI * clamp(u, .06, .95));
    const rx = (back ? .35 + .95 * rnd(k + 300) * (1.2 - u) : .4 + 1.1 * rnd(k + 300) ** 2) * (.9 + .25 * tough), ry = rx * .7, cy = y(x) + .2 + thick * rnd(k + 600) ** 1.4;
    out[back && rnd(k + 900) > .3 ? 1 : 0] += 'M' + (x - rx).toFixed(1) + ' ' + cy.toFixed(1) + 'a' + rx.toFixed(1) + ' ' + ry.toFixed(1) + ' 0 1 0 ' + (rx * 2).toFixed(1) + ' 0a' + rx.toFixed(1) + ' ' + ry.toFixed(1) + ' 0 1 0 ' + (-rx * 2).toFixed(1) + ' 0Z';
  }
  return out;
};
const waves = (s, w, foam, tough) => {                      // a row of waves long enough for the card, one whole pattern spare to slide by
  const n = (Math.ceil(w / (s.len * s.reps)) + 1) * s.reps, W = n * s.len, y = x => BASE + s.y(x); let d = 'M0 110', a = '', b = '';
  for (let x = 0; x <= W; x += 3) d += 'L' + x + ' ' + y(x).toFixed(1);
  if (foam) for (let i = 0; i < n; i++) { const [p, q] = foamOn(s, i, tough, y); a += p; b += q; }
  return '<svg width="' + W + '" height="110" viewBox="0 0 ' + W + ' 110" aria-hidden="true"><path d="' + d + 'L' + W + ' ' + y(W).toFixed(1) + 'V110Z"/>' + (foam ? '<path class="pbt-foam thin" d="' + b + '"/><path class="pbt-foam" d="' + a + '"/>' : '') + '</svg>';
};

/* rock bottom: two gusts in every WIND ms, a strong one and a shorter one, each a few streaks and some dust along the bed.
   gust(n): streak n as [start, ms, y, size]; blow(n, w): its way across; dust(n, w): a grain's; shudder: the boat's */
const WIND = 7200, STREAKS = 7, GRAINS = 8;
const gust = n => [[0, 1700, 8, 1], [260, 1500, 30, .8], [520, 1650, 46, 1.05], [900, 1500, 18, .7], [3900, 1500, 24, .9], [4150, 1400, 5, .7], [4400, 1500, 42, .8]][n];
const blow = (n, w) => {
  const [t, ms, y, z] = gust(n), f = (u, o) => ({ transform: 'translate(' + (-110 + (w + 130) * u).toFixed(1) + 'px,' + (y + 4 * Math.sin(u * 5 + n)).toFixed(1) + 'px) scale(' + z + ')', opacity: o, offset: (t + ms * u) / WIND });
  return [{ ...f(0, 0), offset: 0 }, f(0.001, 0), f(.15, .6), f(.35, .75), f(.55, .75), f(.8, .5), f(1, 0), { ...f(1, 0), offset: 1 }];
};
const dust = (n, w) => {
  const t = (n < 5 ? 200 : 4100) + (n % 5) * 230, ms = 1100 + 90 * (n % 4), hop = 5 + 3 * (n % 3), f = (u, o) => ({ transform: 'translate(' + (-6 + (w + 12) * u).toFixed(1) + 'px,' + (59 - hop * Math.abs(Math.sin(u * Math.PI * 3 + n))).toFixed(1) + 'px)', opacity: o, offset: (t + ms * u) / WIND });
  return [{ ...f(0, 0), offset: 0 }, f(.001, 0), ...[.1, .2, .3, .4, .5, .6, .7, .8, .9].map(u => f(u, .55)), f(1, 0), { ...f(1, 0), offset: 1 }];
};
/* still water: a light breeze over the water and behind the boat, WISPS faint streaks each way in a round. It blows the way the boat is
   going (path): to the right in the first half of LOOP, back to the left in the second, and rests while the boat turns */
const WISPS = 4;
const breeze = (n, w) => {
  const [t, ms, y, z] = [[300, 5200, -42, .8], [1900, 5600, -27, .6], [8000, 5400, -36, .7], [10300, 5000, -24, .55]][n];
  const pass = (t0, way) => [[0, 0], [.001, 0], [.25, .34], [.5, .42], [.75, .3], [1, 0]].map(([u, o]) => ({
    transform: 'translate(' + (-110 + (w + 130) * (way > 0 ? u : 1 - u)).toFixed(1) + 'px,' + (y + 3 * Math.sin(u * 4 + n)).toFixed(1) + 'px) scale(' + way * z + ',' + z + ')', opacity: o, offset: (t0 + t + ms * u) / LOOP }));
  const there = pass(0, 1), back = pass(LOOP / 2, -1);
  return [{ ...there[0], offset: 0 }, ...there, ...back, { ...back[5], offset: 1 }];
};
const shudder = () => [[0, 0], [350, 0], [700, 8], [860, 5], [1010, 9], [1170, 5.5], [1330, 8.5], [1500, 5], [1700, 7], [2100, -1.5], [2450, .8], [2800, 0], [4200, 0], [4550, 6], [4710, 3.5], [4870, 6.5], [5040, 3.5], [5250, 5], [5650, -1], [6000, 0], [WIND, 0]]
  .map(([t, a]) => ({ transform: 'rotate(' + a + 'deg)', offset: t / WIND, easing: 'ease-in-out' }));
const GUST = '<b><svg width="110" height="22" viewBox="0 -16 110 22" fill="none" stroke="#fff" stroke-linecap="round" stroke-width="2"><path d="M22 0H88C101 0 102-14 91-14C84-14 83-6 89-6"/><path d="M2 5H62" opacity=".6"/></svg></b>';
/* the boat and its reflection: core/boat.js */

const inr = v => (v < 0 ? '− ' : '') + App.inr(Math.round(Math.abs(num(v))));
const small = v => (Math.abs(num(v)) >= 1e7 ? App.money(v) : inr(v));      // three beside each other: ₹1.25Cr from a crore up
const on = () => !App.features || App.features.on('monthboat');

/* this month with nothing on it at all: a new family, or the first morning of a month with nothing recurring (owner, 24 Dec 2026). Still water, and what to do
   first instead of three zeros; the switch is 'emptycards' (core/phone-empty.js) */
const fresh = x => x.when === 'now' && !x.rows && ![x.income, x.spent, x.emiPaid, x.saved, x.due, x.toCome].some(v => Math.abs(num(v)) > 0.5) && on() && (!App.features || App.features.on('emptycards'));
/* nothing has happened in it: a month without entries, or one yet to start */
const idle = x => fresh(x) || (x.when === 'past' || x.when === 'next') && ![x.income, x.spent, x.emiPaid, x.saved].some(v => Math.abs(num(v)) > 0.5) && (x.when === 'next' || !(num(x.due) > 0.5 || num(x.toCome) > 0.5));
/* a coming month as it should go: what is expected in counts as in */
const asPlanned = x => Object.assign({}, x, x.when === 'next' ? { income: num(x.income) + num(x.toCome), now: num(x.now) + num(x.toCome) } : {});
const card = (raw, t) => {
  const x = asPlanned(raw), none0 = fresh(raw); x.idle = idle(raw);
  const next = x.when === 'next', past = x.when === 'past', bare = next && x.idle && num(x.income) < 0.5, shown = bare ? num(x.due) : next ? num(x.end) : num(x.now);   // bare: no income known for it yet, so there is nothing to be left
  const top = past ? App.esc(t.month) + ' · month over' : next ? App.esc(t.month) + ' · yet to start' : 'This month · ' + App.plural(t.days, 'day') + ' left', word = x.idle && !x.rows && !(num(x.due) > 0.5 || num(x.income) > 0.5) ? (past ? 'no entries' : 'nothing planned yet') : past ? 'left' : bare ? 'to pay' : next ? 'should be left' : 'left now', none = next ? 'None yet' : x.idle ? 'None' : 'All paid';
  const s = scene(x, t.day, t.last), out = num(x.spent) + num(x.emiPaid) + num(x.saved), due = num(x.due) > 0.5, big = inr(shown);
  const sea = !on() ? '' : '<div class="pbt-sea" aria-hidden="true" style="margin-top:' + (App.topCard.TALL - SEA) + 'px"><div class="pbt-lv"><i class="pbt-sun"></i>' + (s.state === 'still' ? '<div class="pbt-wind"></div>' : '') + '<div class="pbt-w pbt-back"></div><div class="pbt-sail"><div class="pbt-boat"><div>' + App.boat.svg(44, 30) + '</div></div><div class="pbt-spray"></div></div><div class="pbt-w pbt-front"></div>' + (s.state === 'rough' ? '<div class="pbt-lit"></div>' : '') + (s.state === 'still' ? '<div class="pbt-sail pbt-mirror"><div>' + App.boat.mirror() + '</div></div>' : '') + '</div>' +
      (s.state === 'red' ? '<div class="pbt-wind"></div>' : s.state === 'rough' ? '<div class="pbt-storm"></div>' : '') + (s.line === null ? '' : '<div class="pbt-line" style="bottom:' + s.line + 'px"></div>') + '</div>';
  return App.topCard({
    cls: 'hm-safe pbt s-' + s.state + (on() ? '' : ' plain'),
    attrs: 'data-safe' + (none0 ? ' data-fresh' : '') + ' data-st="' + s.state + '" data-lv="' + s.level + '" data-tough="' + s.tough.toFixed(2) + '"' + (s.hit ? ' data-hit="1"' : '') + (none0 ? '' : ' role="button" tabindex="0"') + ' style="--lv:' + s.level + 'px;--at:' + s.at.toFixed(4) + '" ' +
    'aria-label="' + (none0 ? 'Nothing added yet for this month. Tap + to add your salary or first spend.' : (past || next ? App.esc(t.month) + ', ' + word : 'Left now') + ' ' + big + '. ' + (next ? 'Expected in ' : 'Money in ') + inr(x.income) + ', money out ' + inr(out) + ', ' + (due ? 'pending dues ' + inr(x.due) : none.toLowerCase()) + '. How it is worked out') + '"',
    label: top, right: none0 ? '' : 'How? ›', words: none0, big: none0 ? 'Nothing added yet' : big, after: none0 ? '' : word, pic: sea,
    line: none0 ? 'Tap + to add your salary or first spend. The water is your money left.' : '',
    foot: none0 ? null : [[next ? 'Expected in' : 'Money in', small(x.income)], ['Money out', small(out)], ['Pending dues', due ? small(x.due) : none, due]],
  });
};

let was = null, now = null, eye = null, move = null;        // was: {lv, st, x} as last shown; now: the card on screen; move: {from, to, at} the change being played
const TURN = 2400;                                         // ms a change takes to play out, rocking included
const calmPhone = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
const clock = () => Date.now() % LOOP;                      // everything runs on one clock: a card drawn again goes on where it was
/* where no word stands: right of the amount and its words, left of How? (a bolt takes about 14 px to each side), and under them */
const clear = (el, w) => {
  const af = el.querySelector('.tc-af'), how = el.querySelector('.lbl span + span');
  return { free: { from: af ? num(af.offsetLeft) + num(af.offsetWidth) + 18 : w * .6, to: Math.min(w - 34, how ? num(how.offsetLeft) - 12 : w) }, under: af ? num(af.offsetTop) + num(af.offsetHeight) + 2 : 80 };
};
/* the tip of the sail at t, as the boat rides and leans, from the still water */
const mast = (w, t, tough) => { const p = path('rough', w, t, tough), a = p.tilt * Math.PI / 180; return [p.x + 24 * Math.sin(a), p.y - 24 * Math.cos(a)]; };
const run = el => {
  const q = c => el.querySelector(c), w = el.clientWidth || 343, st = el.dataset.st, tough = clamp(num(el.dataset.tough), 0, 1), sea = seaOf(st, tough), rough = st === 'rough', boat = q('.pbt-boat'), still = calmPhone() || !boat.animate;
  if (App.topCard) App.topCard.fit(el);
  (el.pbtMoves || []).forEach(a => a.cancel()); el.pbtMoves = []; el.pbtSpray = null;
  q('.pbt-front').innerHTML = waves(sea, w, rough, tough); q('.pbt-back').innerHTML = waves(sea.back, w); q('.pbt-spray').innerHTML = '';
  if (!afloat(st)) { boat.style.transform = 'translateX(' + Math.round((was && was.x !== undefined ? was.x : w * .6)) + 'px)'; if (still) return; }
  else boat.style.transform = 'translateX(' + Math.round(w / 2) + 'px)';
  if (still) return;
  const t0 = clock(), go = (e, frames, ms) => { const a = e.animate(frames, { duration: ms, iterations: Infinity }); a.currentTime = t0 % ms; el.pbtMoves.push(a); return a; };
  go(q('.pbt-front'), [{ transform: 'none' }, { transform: 'translateX(-' + sea.len * sea.reps + 'px)' }], sea.ms * sea.reps);
  go(q('.pbt-back'), [{ transform: 'translateX(-' + sea.back.len * sea.back.reps + 'px)' }, { transform: 'none' }], sea.back.ms * sea.back.reps);
  if (st === 'red' && q('.pbt-wind')) {
    q('.pbt-wind').innerHTML = GUST.repeat(STREAKS) + '<i></i>'.repeat(GRAINS);
    q('.pbt-wind').querySelectorAll('b').forEach((e, n) => go(e, blow(n, w), WIND)); q('.pbt-wind').querySelectorAll('i').forEach((e, n) => go(e, dust(n, w), WIND));
    go(q('.pbt-boat > div'), shudder(), WIND);
  }
  if (st === 'still') {
    const m = q('.pbt-mirror > div');
    q('.pbt-wind').innerHTML = GUST.repeat(WISPS); q('.pbt-wind').querySelectorAll('b').forEach((e, n) => go(e, breeze(n, w), LOOP));
    go(m, Array.from({ length: 301 }, (_, i) => ({ transform: 'translateX(' + path(st, w, i * LOOP / 300).x.toFixed(1) + 'px)' })), LOOP);   // right under the boat, without its rocking
  }
  if (afloat(st)) el.pbtBoat = go(boat, Array.from({ length: 601 }, (_, i) => { const p = path(st, w, i * LOOP / 600, tough);
    return { transform: 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px) rotate(' + p.tilt.toFixed(1) + 'deg)' }; }), LOOP);
  const sky = q('.pbt-storm'); if (rough && App.storm && sky) { const up = num(q('.pbt-sea').offsetTop); sky.style.top = -up + 'px';      // the sky: from the card's top edge
    App.storm.draw({ sky, lit: q('.pbt-lit'), boat: q('.pbt-boat > div'), w, up: up + SEA - num(el.dataset.lv), tough, hit: el.dataset.hit === '1', LOOP, go, ...clear(el, w), mast: t => mast(w, t, tough), sea: (x, t) => sea.y(x + t / sea.ms * sea.len) }); }
  if (rough && App.spray) {
    const c = document.createElement('canvas'), lv = num(el.dataset.lv); q('.pbt-spray').appendChild(c);
    el.pbtSpray = App.spray.make(c, w, splashes(w, tough), h => rise(lv, tough, h), LOOP); spray(el);
  }
};
/* the spray keeps the boat's own time, so the two can never part; it stops with it: off screen, taken off the page, drawn again */
const spray = el => {
  const mine = el.pbtSpray, tick = () => { if (!el.isConnected || el.pbtSpray !== mine || el.pbtBoat.playState === 'paused') { mine.on = false; return; } mine.draw(num(el.pbtBoat.currentTime) % LOOP); window.requestAnimationFrame(tick); };
  if (mine && !mine.on) { mine.on = true; window.requestAnimationFrame(tick); }
};
const start = (el, tries) => {
  if (!el || !el.classList.contains('pbt') || el.classList.contains('plain')) return;
  if (!el.isConnected) {                                    // Home is drawn before it is put on the page: nothing can glide or be measured until then
    if ((tries || 0) < 600 && window.requestAnimationFrame) window.requestAnimationFrame(() => start(el, (tries || 0) + 1));
    return;
  }
  const to = { lv: Number(el.dataset.lv), st: el.dataset.st }, w = el.clientWidth || 343, t = Date.now(), same = (a, b) => a.lv === b.lv && a.st === b.st;
  if (was && !same(was, to)) move = { from: { lv: was.lv, st: was.st, x: afloat(was.st) ? path(was.st, w, clock()).x : was.x }, to, at: t };
  if (move && (!same(move.to, to) || t - move.at > TURN || calmPhone())) move = null;
  const from = move && move.from, gone = move ? t - move.at : 0;      // drawn again half way (a sync just after a spend): it goes on from there
  if (from) was = from;                                     // where the boat runs aground
  now = el; run(el);
  const x = afloat(to.st) ? path(to.st, w, clock()).x : was && was.x !== undefined ? was.x : undefined;
  if (from) {                                               // shown as it was, then let go
    el.classList.add('hold'); el.classList.remove('s-' + to.st); el.classList.add('s-' + from.st); el.style.setProperty('--lv', from.lv + 'px');
    void el.offsetWidth;
    el.classList.remove('hold', 's-' + from.st); el.classList.add('s-' + to.st); el.style.setProperty('--lv', to.lv + 'px');
    if (gone && el.getAnimations) el.getAnimations({ subtree: true }).forEach(a => { if (a.transitionProperty) a.currentTime = gone; });
    const drop = from.lv - to.lv, b = el.querySelector('.pbt-boat > div'), play = (e, f, ms) => { const a = e.animate(f, { duration: ms, easing: 'ease-in-out' }); a.currentTime = Math.min(gone, ms); };
    if (b.animate && from.x !== undefined && x !== undefined && Math.abs(from.x - x) > 1) el.querySelectorAll('.pbt-sail').forEach(e => play(e, [{ transform: 'translateX(' + (from.x - x).toFixed(1) + 'px)' }, { transform: 'none' }], 1800));   // it sails over, it does not hop
    if (b.animate && drop > 0 && afloat(to.st)) {              // a spend: it rocks as the water falls, more for a bigger one
      const d = clamp(5 + drop, 6, 20);
      play(b, [0, -1, .75, -.5, .3, -.12, 0].map(k => ({ transform: 'rotate(' + (k * d).toFixed(1) + 'deg)' })), 2200);
    }
  }
  was = { lv: to.lv, st: to.st, x };
  if (window.IntersectionObserver) {                        // off screen: nothing moves
    if (eye) eye.disconnect();
    eye = new IntersectionObserver(es => es.forEach(e => { (e.target.pbtMoves || []).forEach(a => (e.isIntersecting ? a.play() : a.pause())); if (e.isIntersecting && e.target.pbtSpray) spray(e.target); }));
    eye.observe(el);
  }
  wide = w;
};
let wide = 0;
window.addEventListener('resize', () => { if (now && now.isConnected && now.clientWidth && now.clientWidth !== wide) { wide = now.clientWidth; run(now); } });

/* How?: three shaded boxes (owner's pick "B2+B3", 23 Dec 2026): a picture, the name and the total on a stronger band, what it is
   made of below. A due that is paid moves from Pending dues up to Dues paid in the first box; each line shows only its
   name and total, and opens to what is in it: Dues paid to its kinds (owner's idea, "A, grouped"), each kind closed, with its own arrow. No budget and no legend for the picture (the owner's word). x: monthSum's (core/phone-home.js) */
const FLAG = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 21V4M6 5h11l-2.5 4L17 13H6"/></svg>';
const ARROW = '<svg class="pbh-a" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>', KINDS = ['Bills', 'Bombs', 'EMIs', 'Savings'];
const how = x => {
  const amt = v => (Math.round(v) < 0 ? '− ' : '') + inr(Math.round(Math.abs(v)));
  const val = (v, sign) => { const n = num(v), r = Math.round(n); return '<b' + (sign && r ? ' class="' + (r > 0 ? 'up">+ ' : 'dn">− ') + inr(Math.abs(r)) : '>' + amt(n)) + '</b>'; };   // sign: money that came in (+, green) or went out (−, red)
  const sum = l => l.reduce((a, d) => a + num(d.amount), 0), some = l => (l || []).filter(d => Math.round(num(d.amount)));
  const lines = l => l.map(d => '<div><span>' + App.esc(d.label) + '</span><span>' + amt(num(d.amount)) + '</span></div>').join('');
  /* a line: its name and amount, nothing else (owner: no small grey names); with something under it, a small arrow that opens it.
     Spent never opens: a whole month of categories would be far too long (owner, 23 Dec 2026) */
  const row = (name, v, sign, under) => under
    ? '<div class="pbh-p"><div class="pbh-r" data-pbh role="button" tabindex="0" aria-expanded="false"><span class="n">' + name + ARROW + '</span>' + val(v, sign) + '</div><div class="pbh-all">' + under + '</div></div>'
    : '<div class="pbh-r"><span class="n">' + name + '</span>' + val(v, sign) + '</div>';
  const box = (kind, pic, name, total, rows) => '<section class="pbh-b ' + kind + '"><div class="pbh-h' + (total.length > 11 ? ' long' : '') + '"><i>' + pic + '</i><h3>' + name + '</h3><b>' + total + '</b></div>' + (rows ? '<div class="pbh-in">' + rows + '</div>' : '') + '</section>';
  const kinds = o => KINDS.map(k => [k, some((o || {})[k])]).filter(k => k[1].length);
  const due = num(x.due) > 0.5, end = num(x.end), paid = kinds(x.paid), daily = x.daily === undefined ? x.spent : x.daily;
  const next = x.when === 'next', gone = num(x.spent) + num(x.emiPaid) + num(x.saved) > 0.5;
  const coming = Math.round(num(x.toCome)) ? row(next ? 'Income expected' : 'Income to confirm', x.toCome, true, lines(some(x.toComeList))) : '';
  return '<div class="pbh">' +
    box('now', App.ico('wallet'), x.when === 'past' ? 'Left' : next ? (gone ? 'Left so far' : 'Coming in') : 'Left now', amt(num(x.now) + (next ? num(x.toCome) : 0)), (next && !num(x.income) ? '' : row('Money in', x.income, true, lines(some(x.inList)))) + (next ? coming : '') + (next && !num(daily) ? '' : row('Spent', -num(daily), true)) +
      (paid.length ? row('Dues paid', -paid.reduce((a, k) => a + sum(k[1]), 0), true, paid.map(([k, l]) => row(k, sum(l), false, lines(l))).join('')) : '')) +
    box('due', App.ico('calendar'), 'Pending dues', due ? amt(num(x.due)) : next ? 'None yet' : idle(x) ? 'None' : 'All paid', due ? kinds(x.pend).map(([k, l]) => row(k, sum(l), false, lines(l))).join('') : '') +
    (x.when === 'past' && !due && !coming ? '' : box('end' + (Math.round(end) < 0 ? ' short' : ''), FLAG, x.when === 'past' ? 'Once settled' : 'At month end', amt(end), next ? '' : coming)) +   // a month that is over, all settled: the first box says it all
    '<p>For this to work well: add the money that comes in, and keep bills in <a href="#/settings?s=recurring">Recurring</a>.</p></div>';
};
/* in the open sheet: a tap (or Enter, Space) on a line with an arrow shows what is under it, another puts it back */
const opens = d => {
  const flip = e => {
    const b = e.target.closest('[data-pbh]'); if (!b) return;
    if (e.type === 'keydown') { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); }
    b.setAttribute('aria-expanded', String(b.parentNode.classList.toggle('open')));
  };
  d.addEventListener('click', flip); d.addEventListener('keydown', flip);
};
App.monthBoat = { fresh, scene, path, hits, splashes, rise, breeze, card, start, how, opens, seaOf, blow, dust, shudder, STREAKS, GRAINS, LOOP, WIND };
})();
