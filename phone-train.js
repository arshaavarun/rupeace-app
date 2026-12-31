/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: Recurring's moving card, a little train (owner's pick R2, 24 Dec 2026). A wagon for each payment of the month, with its money on. At the station
   an LED board says whose it is; what is paid comes off and gets a green tick, and the first one still to pay waits there with its money on, in yellow. All paid: the sign
   says so and the train rolls out empty. A long month starts at the last few that were paid: the wagons in front come in empty already.
   core/phone-scene.js draws the card, core/phone-event-art.js has the pens; the switch is 'rectrain' in core/features.js; off: the plain figures.
   Free for everyone. Only what goes out rides on it: not money in, not a move between own accounts, not a loan's one-time payment (that is a Bomb).
     App.recTrain.pays(rows, entries, today)   this month's payments in the order they stop: [{id, name, amt, date, paid}…]. Paid ones first
     App.recTrain.card({rows, entries, today, monthly, set})   the card, or '' (switched off, nothing going out, the month's entries not known)
   'trainrest' is the same station on an empty page (core/phone-empty.js) */
(function () {
'use strict';
const App = window.App, S = App.scene, K = App.eventArt && App.eventArt.kit, esc = App.esc;
if (!S || !K) return;
const { F, L, R, D, at, txt, clip, ease, mix, INK, WH, FOLD, L1, L2, SUN, TAU, PI } = K, YEL = '#ffd98a', GOLD = '#e3b45f', H = 91, G = 84;
const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);

/* ---------- the month ---------- */
const goesOut = r => !!r && r.type !== 'income' && r.type !== 'transfer' && !(App.loanBomb && App.loanBomb.is(r));
const REF = /^rec:(-?\d+):(\d{4}-\d{2})$/;                    // the row a recurring entry makes in Activity (google/server/ledger-due.js)
const byDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
const pays = (rows, entries, today) => {
  const cur = String(today).slice(0, 7), of = new Map((rows || []).map(r => [String(r.id), r])), out = [];
  (entries || []).forEach(e => {
    const k = REF.exec((e && e.source_ref) || ''); if (!k || k[2] !== cur || !goesOut(e) || !(num(e.amount) > 0)) return;
    const r = of.get(k[1]); if (r && !goesOut(r)) return;
    if (!r && e.status !== 'done') return;                      // its setup is gone: only what was really paid still counts
    out.push({ id: k[1], name: String((r && r.name) || e.description || 'Payment'), amt: num(e.amount), date: String(e.date || today).slice(0, 10), paid: e.status === 'done' });
  });
  return out.filter(p => p.paid).sort(byDate).concat(out.filter(p => !p.paid).sort(byDate));
};
/* the next time each one comes round, leaving out a day this month that is already paid or was skipped */
const coming = (rows, list, today) => {
  const cur = String(today).slice(0, 7), wait = new Set(list.filter(p => !p.paid).map(p => p.id));
  return (rows || []).filter(r => goesOut(r) && r.active !== 0 && num(r.amount) > 0).map(r => {
    let d = App.nextDue(r);
    if (d && d.slice(0, 7) === cur && !wait.has(String(r.id))) d = App.nextDue(Object.assign({}, r, { start_month: App.addMonths(cur, r.frequency === 'quarterly' ? 3 : r.frequency === 'yearly' ? 12 : 1) }));
    return d && { id: String(r.id), name: String(r.name || 'Payment'), amt: num(r.amount), date: d, paid: false };
  }).filter(Boolean).sort(byDate);
};
const when = (p, today) => (p.date === today ? 'today' : (p.date < today ? 'due ' : 'on ') + App.dm(p.date));
const shape = (list, today) => { const most = Math.max(...list.map(p => p.amt)); return list.map(p => { const a = App.money(p.amt), q = p.amt / most; return { name: p.name, paid: p.paid, n: q >= .5 ? 3 : q >= .2 ? 2 : 1, wait: a + ' ' + when(p, today), due: a + ' · ' + App.dm(p.date) }; }); };
const card = o => {
  if (!S.on('rectrain') || !o || !Array.isArray(o.entries)) return '';
  const list = pays(o.rows, o.entries, o.today), next = coming(o.rows, list, o.today), sum = q => list.filter(p => p.paid === q).reduce((t, p) => t + p.amt, 0);
  const ride = list.length ? list : next.slice(0, 3); if (!ride.length) return '';
  const left = sum(false), first = list.find(p => !p.paid) || next[0], late = !!first && first.date < o.today;
  const foot = [['Paid this month', App.money(sum(true))], ['Still to pay', App.money(left), left > 0]];
  if (first) foot.push([late ? 'Was due' : 'Next', first.date === o.today ? 'Today' : App.dm(first.date)]);
  return S.card('rectrain', { label: 'Recurring' + (num(o.set) ? ' · ' + num(o.set) + ' set up' : ''), big: App.money(o.monthly), after: 'a month', foot,
    data: { pays: shape(ride, o.today), month: App.month(String(o.today).slice(0, 7)), key: ride.map(p => p.id + (p.paid ? 'p' : 'w') + p.amt + p.date).join('|') } });
};

/* ---------- the timetable ---------- */
const GO = .75, STOP = 1.15, WAIT = 3.6, GAP = 32, ENG = 50, SHOW = 5;          // seconds between stops, at a stop, at the one still to pay; a wagon's length; how many stops at most
const plan = (w, list) => {
  const sx = w * .5, first = list.findIndex(p => !p.paid), last = first < 0 ? list.length - 1 : first, from = Math.max(0, last - SHOW + 1), legs = []; let t = 0, x = -30;
  const go = (to, s, how) => { legs.push({ t0: t, t1: t += s, x0: x, x1: to, how }); x = to; };
  for (let i = from; i <= last; i++) { go(sx + ENG + i * GAP, i > from ? GO : Math.min(3.4, 1.7 + from * .16), i > from ? 'both' : 'out'); legs.push({ t0: t, t1: t += i === first ? WAIT : STOP, x0: x, x1: x, i }); }
  const off = t; go(w + list.length * GAP + 90, 2.3, 'in'); return { legs, sx, first, last, from, off, T: t + .3 };
};
/* on opening the page the train starts from the beginning; drawn again while it is on screen (a sync comes in) it goes on */
let seen = null;
const clock = key => { const now = Date.now(); if (!seen || seen.key !== key || now - seen.last > 1500) seen = { key, at: now, last: now }; return ms => { seen.last = Date.now(); return Math.max(0, ms - seen.at) / 1000; }; };

/* ---------- the drawing ---------- */
const wheel = (c, x, y, r, turn) => { D(c, x, y, r, INK); D(c, x, y, r * .42, WH); at(c, x, y, 1, turn, 1, () => L(c, 'M0-' + (r * .7).toFixed(2) + 'V' + (r * .7).toFixed(2) + 'M-' + (r * .7).toFixed(2) + ' 0H' + (r * .7).toFixed(2), FOLD, .8)); };
const note = (c, x, y, k, a) => at(c, x, y, k, 0, a, () => { R(c, -9, -6.5, 18, 13, 2.5, YEL); D(c, 0, 0, 4.6, GOLD); txt(c, '₹', 0, 2.9, 8, INK, 800); });
const back = w => S.sun(w * .86, 18, 9) + S.hill(w, G, 62) + '<rect class="c-bed" x="0" y="' + G + '" width="' + w + '" height="' + (H - G) + '"/>';
const rails = (c, w) => { R(c, 0, G - 4, w, 2, 0, FOLD); c.save(); c.globalAlpha = .45; for (let i = 0; i < w / 11 + 1; i++) R(c, i * 11, G - 2, 5, 3, 0, FOLD); c.restore(); };
const posts = (c, sx) => { R(c, sx - 46, 24, 3, G - 28, 1, FOLD); R(c, sx + 43, 24, 3, G - 28, 1, FOLD); };
const wagon = (c, x, y, turn, empty) => at(c, x, y, 1, 0, 1, () => { R(c, 12, -8, 9, 2, 1, FOLD); F(c, 'M-13-15H13L11-5H-11Z', empty ? L1 : WH); F(c, 'M-13-15H13L12.400-12H-12.400Z', empty ? L2 : FOLD); wheel(c, -6.5, -3.4, 3.7, turn / 3.7); wheel(c, 6.5, -3.4, 3.7, turn / 3.7); });
const engine = (c, x, y, turn, t, speed) => {
  at(c, x, y, 1, 0, 1, () => { F(c, 'M-20-7V-32H-3V-21H18Q23-21 23-15V-7Z', WH); R(c, -23, -35.5, 23, 4.5, 1.5, L1); R(c, -15, -27, 8, 8, 1.5, INK); F(c, 'M9-21V-30H7V-33.500H18V-30H16V-21Z', FOLD); R(c, -20, -10, 43, 4, 0, FOLD); F(c, 'M22-8L30-1H20Z', WH); D(c, 22, -15, 2, SUN); [-12, 0, 13].forEach(q => wheel(c, q, -4.2, 4.6, turn / 4.6)); R(c, -13 + 2 * Math.cos(turn / 4.6), -5, 26, 1.6, .8, FOLD); });
  for (let i = 0; i < 5; i++) { const v = (t * .9 + i / 5) % 1; D(c, x + 12 - v * (10 + 26 * speed), y - 38 - v * 20, 2 + 4.5 * v, 'rgba(255,255,255,' + (.42 * (1 - v)).toFixed(3) + ')'); }
};
/* a long name is set smaller, down to 8.5, and only then ends in …; a long amount is set smaller */
const cut = {}, wide = (c, s, px, w) => { c.font = w + ' ' + px + 'px ' + (c.rpFont || 'sans-serif'); return c.measureText(s).width; };
const fit = (c, s, px, w, max) => { const k = (c.rpFont || '') + px + s; if (k in cut) return cut[k]; if (Object.keys(cut).length > 300) Object.keys(cut).forEach(q => delete cut[q]); const all = [...s]; let n = all.length; if (wide(c, s, px, w) > max) while (n > 1 && wide(c, all.slice(0, n).join('').trimEnd() + '…', px, w) > max) n--; return (cut[k] = n < all.length ? all.slice(0, n).join('').trimEnd() + '…' : s); };
const small = (c, s, px, w, max, least) => Math.max(least, Math.min(px, Math.floor(px * max / Math.max(1, wide(c, s, px, w)) * 20) / 20));
/* the sign is an LED board: lit letters on a dark panel, a fine grid over them so they read as dots. White; yellow when it is still to pay. The next one
   rolls up into its place (from: what it said, k: how far it is, 0 to 1). Paid: nothing moves or changes colour, a green tick lights up beside the amount */
const BW = 57, NIGHT = '#0c1a1b', LIT = '#eef6f2', GREEN = '#4be08d', PITCH = 1.5;
let grid = null;
const dots = c => { if (!grid) { let d = ''; for (let q = -BW + PITCH; q < BW; q += PITCH) d += 'M' + q.toFixed(2) + ' 2V28'; for (let q = 1 + PITCH; q < 28.5; q += PITCH) d += 'M' + (1 - BW) + ' ' + q.toFixed(2) + 'H' + (BW - 1); grid = d; } c.save(); c.globalAlpha *= .4; L(c, grid, NIGHT, .42); c.restore(); };
const ink = o => (o.yellow ? YEL : o.all ? GREEN : LIT), TICK = 'M-3.6 .2L-1.2 2.8L3.8-3';
const words = (c, o, top) => { if (top) { const px = small(c, o.top, 10.5, 700, 104, 8.5); return [fit(c, o.top, px, 700, 104), px]; } const q = wide(c, o.low, 9.5, 700), max = o.room ? 84 : 106; return [o.low, q > max ? Math.max(6, 9.5 * max / q) : 9.5]; };
const sign = (c, sx, o, from, k) => {
  F(c, 'M' + (sx - 62).toFixed(1) + ' 34L' + (sx - 56).toFixed(1) + ' 29H' + (sx + 56).toFixed(1) + 'L' + (sx + 62).toFixed(1) + ' 34Z', L1);
  R(c, sx - BW - 1.2, -.2, 2 * BW + 2.4, 30.4, 5.4, L2);
  at(c, sx, 0, 1, 0, 1, () => {
    R(c, -BW, 1, 2 * BW, 28, 4.4, NIGHT);
    const page = (q, off) => {
      const a = words(c, q, true), b = words(c, q, false); txt(c, a[0], 0, 13 + off, a[1], ink(q), 700); txt(c, b[0], 0, 24.8 + off, b[1], ink(q), 700);
      if (q.tick > 0) at(c, wide(c, b[0], b[1], 700) / 2 + 8, 21.4 + off, q.tick < 1 ? 1.35 * Math.sin(q.tick * PI * .735) : 1, 0, 1, () => L(c, TICK, GREEN, 2.1));   // it pops: a little too big, then right
    };
    const v = from ? ease(clip(k)) : 1; if (v >= 1) page(o, 0); else { c.save(); c.beginPath(); c.roundRect(-BW, 1.5, 2 * BW, 27, 0); c.clip(); page(from, -27 * v); if (v > 0) page(o, 27 * (1 - v)); c.restore(); }
    dots(c);
  });
};
const said = (p, tick) => (p.paid ? { top: p.name, low: p.due, room: true, tick } : { top: p.name, low: p.wait, yellow: true });
const ROLL = .55, POP = .3, PAID = .6;                            // seconds: for the next one to roll in; for the tick to light up; from the stop to that
const draw = (c, w, s, d, P) => {
  const list = d.pays, t = s % P.T, g = P.legs.find(q => t < q.t1) || P.legs[P.legs.length - 1], u = clip((t - g.t0) / (g.t1 - g.t0)), e = g.how === 'in' ? u * u * (1.6 - .6 * u) : g.how === 'out' ? 1 - (1 - u) ** 2.4 : ease(u);
  const x = mix(g.x0, g.x1, e), moving = g.i == null, speed = moving ? Math.sin(PI * u) : 0, y = G - 4, cur = P.legs.filter(q => q.i != null && q.t0 - ROLL <= t).pop(), now = cur ? cur.i : P.from - 1, since = cur ? t - cur.t0 : -9;
  rails(c, w); posts(c, P.sx);
  for (let i = list.length - 1; i >= 0; i--) {
    const px = x - ENG - i * GAP, p = list[i], here = i === now, off = p.paid && (i < now || i < P.from || (here && since > .25)); if (px < -30 || px > w + 30) continue;
    const jig = moving ? .5 * Math.sin(t * 22 + i * 2) * speed : 0, hop = here && !p.paid && since > 0 && !moving ? Math.max(0, Math.sin(since * 9)) * 2.2 * Math.exp(-(since % 1.3) * 2.2) : 0;
    if (!off) for (let q = 0; q < p.n; q++) note(c, px + (p.n > 1 ? (q % 2 ? 1.5 : -1) : 0), y - 17.5 - q * 5 + jig - hop, .98, 1);
    wagon(c, px, y + jig, x, off);
    if (here && p.paid && since > .25 && since < 1.05) for (let q = 0; q < p.n; q++) { const v = clip((since - .25 - q * .08) / .5); if (v < 1) note(c, px, mix(y - 17.5 - q * 5, 30, ease(v)), mix(.98, .55, v), 1 - Math.max(0, v - .7) / .3); }
  }
  engine(c, x, y + (moving ? .5 * Math.sin(t * 22) * speed : 0), x, t, speed);
  // the board rolls to the next one just before it stops there; the tick lights up as its money comes off; when all are paid, it rolls to that
  const over = P.first < 0 && t > P.off;
  if (over) sign(c, P.sx, { top: 'All paid ✓', low: d.month, all: true }, said(list[P.last], 1), (t - P.off) / ROLL);
  else sign(c, P.sx, said(list[Math.max(P.from, now)], cur ? clip((since - PAID) / POP) : 0), cur && now > P.from && since < 0 ? said(list[now - 1], 1) : null, (since + ROLL) / ROLL);
};
const LAYERS = w => S.layer('scn-l', S.svg(w, H, back(w))) + '<canvas style="position:absolute;left:0;top:0"></canvas>';
S.add('rectrain', { h: H, draw(st, w, d, m) {
  const P = plan(w, d.pays), at0 = m.still ? null : clock(d.key), stop = P.legs.filter(q => q.i != null).pop();
  st.innerHTML = LAYERS(w); m.paint(st.querySelector('canvas'), w, H, (c, ms) => draw(c, w, ms == null || !at0 ? stop.t0 + 1.1 : at0(ms), d, P));   // at rest: where it waits
} });
/* nothing on the page yet: the engine stands at the station with one empty wagon, puffing */
S.add('trainrest', { h: H, sw: 'emptycards', draw(st, w, d, m) {
  st.innerHTML = LAYERS(w); m.paint(st.querySelector('canvas'), w, H, (c, ms) => { const t = ms == null ? 1 : ms / 1000 % 960, y = G - 4, b = .5 * Math.sin(t * TAU / 1.6); rails(c, w); posts(c, w / 2); wagon(c, w / 2 - 33, y, 0, true); engine(c, w / 2 + 13, y + b * .5, 0, t * .5, 0); sign(c, w / 2, { top: 'Waiting', low: 'for its first payment' }); });
} });
App.recTrain = { pays, coming, card, plan };
})();
