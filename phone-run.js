/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: the Bombs page's top card (owner's idea and pick, 24 Dec 2026): you run through the year ahead. A dark, scowling bomb is a Danger,
   money going out: you carry a glass of water to it, and the water is your money. A gold, smiling one is a Surprise, money coming in: it
   bursts into coins for you. The bigger the amount the bigger the bomb. The next three are there. What happens is what the forecast says:
     money enough that month   a full glass: the spark goes out, the bomb is wet and asleep, you run on past it
     short                     only as much water as there is money (or none): the spark comes back and it blows up
     not known                 you stop and look
   One that blew up is behind him: he gets up and goes on. The words above and below are always about the bomb he is at. Then round again. Once, when a bomb was confirmed since you last looked: it goes up in smoke, or bursts into coins.
   core/phone-scene.js draws the card, core/phone-run-art.js the figures; the switch is 'bombrun' in core/features.js.
     App.run.list(items, d, today, open)   the bombs still to come, each with how long it is and whether there is money for it: ok true, false,
                                           or null (not known: past the forecast, or a free family's later month)
     App.run.say(list, d, open)            {label, big, after, foot}
     App.run.lay(list, w)                  where each stands on a card w px wide, and how big it is
     App.run.plan(laid, w)                 the run: parts one after the other, each {do, x0, x1, t0, t1, i, g0, g1 (the water in the glass, null: no glass)}
     App.run.news(done, today)             the bomb confirmed since the last look, or null; remembers which it has shown (their numbers, this phone only)
     App.run.card(list, d, open, went) */
(function () {
'use strict';
const App = window.App, S = App.scene, A = App.runArt, { num } = S, { clamp, lerp, soft, out, POSE, mix, stride } = A;
const H = 128, G = A.G, TOP = 34, SEEN = 3, K = 1.08, SPEED = 98 * K, START = -24, ROOM = 27, SOON = 31, POUR = .4, HIT = POUR + A.FLY, BLOW = 1.5;   // POUR, HIT, BLOW: seconds from stopping at a bomb to the water leaving the glass, reaching the spark, and the bang; TOP: how far above its place the canvas reaches; ROOM: half the way between two bombs' sides

/* ---------- what is coming ---------- */
const mIx = m => Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7)) - 1, dayIx = iso => Math.round(Date.parse(iso.slice(0, 10) + 'T00:00:00Z') / 864e5);
const lastOf = m => new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0)).getUTCDate();
/* items: {name, amount, good, month 'YYYY-MM', day (or 0), wait: it waits to be confirmed}. The forecast has every one from this month on; one still
   waiting from an earlier month is not in it (late), so it is taken off here. One of this month or before that does not wait was skipped: left out */
const list = (items, d, today, open) => {
  const cur = today.slice(0, 7), months = (d && d.months) || [], s = d && d.short && d.short.month;
  const enough = (m, x) => {
    if (x.good) return true; if (!d) return null;
    const at = m < cur ? 0 : months.findIndex(q => q.month === m), have = months[at]; if (!have) return null;
    if (!open || at < open) return num(have.end) - (m < cur ? num(x.amount) : 0) >= -.5;
    return !s || m < s ? true : m === s ? false : null;                                                 // Gold: running short is always said; after that, nothing is
  };
  /* how much is missing that month: what the glass lacks */
  const lacks = (m, x) => (open && m > cur && months.findIndex(q => q.month === m) >= open ? -num(d.short.end) : m < cur ? num(x.amount) - num(months[0].end) : -num((months.find(q => q.month === m) || {}).end));
  return items.filter(x => num(x.amount) > 0 && (x.month > cur || x.wait)).map(x => {
    const day = x.day > 0 ? Math.min(Number(x.day), lastOf(x.month)) : 0, date = x.month + '-' + String(day || 1).padStart(2, '0'), off = mIx(x.month) - mIx(cur), days = day ? dayIx(date) - dayIx(today) : off * 30.4;
    const ok = enough(x.month, x); return Object.assign({}, x, { amount: num(x.amount), day, date, off, days, ok, water: x.good || ok === null ? null : ok ? 1 : .6 * clamp(1 - lacks(x.month, x) / num(x.amount)) });
  }).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
};

/* ---------- the words ---------- */
const when = x => {
  if (x.off < 0 || (x.day && x.days < 0)) return 'to confirm';
  if (!x.day) return x.off === 0 ? 'this month' : x.off === 1 ? 'next month' : 'in ' + x.off + ' months';
  if (x.days <= SOON) return x.days === 0 ? 'today' : x.days === 1 ? 'tomorrow' : 'in ' + x.days + ' days';
  const n = Math.max(1, Math.round(x.days / 30.4)); return 'in ' + n + (n === 1 ? ' month' : ' months');
};
const kind = good => (good ? 'Surprise' : 'Danger'), top = (good, name, amount) => ({ label: kind(good) + ' · ' + App.esc(name), big: (good ? '+' : '') + App.money(Math.round(amount)) });
const say = (l, d, open) => {
  const x = l[0], date = ['Date', x.day ? App.dm(x.date) : App.month(x.month)], o = Object.assign(top(x.good, x.name, x.amount), { after: when(x), foot: [date] });
  if (!d) return o;
  const cur = d.months && d.months[0] && d.months[0].month, late = !!cur && x.month < cur, at = !d.months ? -1 : late ? 0 : d.months.findIndex(m => m.month === x.month), m = d.months && d.months[at], amt = Math.round(x.amount), short = -Math.round(num(d.short && d.short.end));
  if (m && (!open || at < open)) {
    const end = Math.round(num(m.end)) + (late ? (x.good ? amt : -amt) : 0);
    o.foot.push(['Bank by then', App.money(x.good ? end - amt : end + amt)], x.good ? ['With it', App.money(end)] : x.ok === false ? ['Short by', App.money(-end), true] : ['Left after', App.money(end)]);
  } else { o.foot.push(['Bank today', App.money(Math.round(num(d.start)))]); if (x.ok === false && short > 0) o.foot.push(['Short by', App.money(short), true]); }
  return o;
};

/* ---------- where they stand ---------- */
const lay = (l, w) => {
  const a = l.slice(0, SEEN), n = a.length, most = Math.max(...a.map(x => x.amount), 1), big = 24;
  let r = a.map(x => Math.max(12, big * Math.sqrt(x.amount / most)));
  const LEFT = 60, RIGHT = 14 + r[n - 1] * .5, spare = w - LEFT - RIGHT - 2 * ROOM * (n - 1), wide = 2 * r.reduce((s, v) => s + v, 0);
  if (wide > spare) r = r.map(v => v * Math.max(.35, spare / wide));                                    // a small phone: all of them a little smaller
  const gap = Math.max(0, spare - 2 * r.reduce((s, v) => s + v, 0)) / (n + 1); let x = LEFT;
  return a.map((b, i) => { x += Math.min(gap, 90) + (n === 1 ? Math.max(0, gap - 90) / 2 : 0) + r[i]; const o = Object.assign({}, b, { x, r: r[i], fuse: clamp(.05 + .8 * clamp(b.days / 365) ** .8, .05, .85) }); x += r[i] + 2 * ROOM; return o; });
};

/* ---------- the run ---------- */
/* parts, one after the other: run, pour, bang, cheer, stay. i: the bomb it is about */
const path = (x, k, parts) => { let t = 0; return parts.map(q => { const s = Object.assign({}, q, { x0: x, t0: t, x1: q.to == null ? x : q.to }); s.d = q.d || Math.max(.02, Math.abs(s.x1 - x) / (SPEED * k / K)); x = s.x1; t += s.d; s.t1 = t; return s; }); };
const near = (b, k = K) => b.x - b.r - 17 * k;                // where he stops to pour
/* the glass: full when he comes; empty after a bomb, it fills up again as he runs (money comes in), to what there is for the next. None when no danger is ahead */
const fillUp = p => {
  let have = null; p.forEach((s, i) => {
    const next = p.slice(i).find(q => q.do === 'pour' || q.do === 'bang'); if (have === null && next) have = next.water;
    s.g0 = have; if (s.do === 'pour' || s.do === 'bang') have = 0; else if (next && s.do === 'run') have = next.water; s.g1 = have;
  }); return p;
};
const plan = (laid, w) => {
  const p = []; let x = START; const run = (to, i) => { if (to > x + .5) { p.push({ do: 'run', i, to, soot: (p[p.length - 1] || {}).soot }); x = to; } };
  for (let i = 0; i < laid.length; i++) {
    const b = laid[i];
    const end = i === laid.length - 1;
    if (b.good) { run(b.x - b.r - 17, i); p.push({ do: 'cheer', i, high: 13, d: 1.86 }); continue; }
    const stop = b.ok === null ? Math.max(x, b.x - b.r - 22) : near(b); run(stop, i);
    if (b.ok) { p.push({ do: 'pour', i, water: 1, d: 1.95 }); continue; }
    if (b.ok === null) p.push({ do: 'stay', i, pose: 'stand', mood: 'calm', d: 1.6, fade: end ? .22 : 0 });      // not known: he only waits and looks
    else { x = Math.max(14, stop - 46); p.push({ do: 'bang', i, water: b.water, to: x, d: BLOW + .7 }, { do: 'stay', i, pose: 'sit', mood: 'dizzy', soot: 1, d: end ? 1.9 : 1.2, fade: end ? .2 : 0 }); if (!end) p.push({ do: 'stay', i, pose: 'stand', mood: 'calm', soot: 1, d: .4 }); }
    if (end) return fillUp(path(START, K, p.concat({ do: 'gone', i, d: .45 })));
  }
  p.push({ do: 'run', i: laid.length - 1, to: w + 26 }, { do: 'gone', i: laid.length - 1, d: .45 });
  return fillUp(path(START, K, p));
};
/* the bomb he is at, t seconds into the run */
const whom = (p, t) => (p.find(q => t < q.t1) || p[p.length - 1]).i;
const total = p => p[p.length - 1].t1;
const keys = (u, l) => { for (let i = 1; i < l.length; i++) if (u <= l[i][0]) return mix(POSE[l[i - 1][1]], POSE[l[i][1]], soft((u - l[i - 1][0]) / (l[i][0] - l[i - 1][0]))); return POSE[l[l.length - 1][1]]; };
/* the glass goes back a little, he hops, and it goes up and over; down: when it is lowered again */
const swing = (o, s, e, down) => { const up = soft((e - .24) / .2) * (1 - soft((e - down) / .22)), back = Math.sin(Math.PI * clamp(e / .3)); o.p = Object.assign({}, POSE.stand); o.p.hh += 1.2 * up; o.p.lean = -5 * back + 5 * up; const hop = clamp((e - .22) / .74); o.lift = A.HOP * o.k * Math.sin(Math.PI * hop) ** .7; o.sq = .06 * back * (hop > 0 ? 0 : 1); if (hop > 0 && hop < 1) { const q = Math.sin(Math.PI * hop); o.p.f1x += 3 * q; o.p.f1y = 5 * q; o.p.f2x -= 3 * q; o.p.f2y = 2 * q; } o.glass = { up, tilt: -16 * back + 100 * up, level: s.g0 * (1 - clamp((e - POUR + .04) / (A.FLOW * .9))) }; };
const DO = {
  run(o, s, u, e, k) { o.p = stride((o.x - s.x0) / k); if (s.soot) o.soot = 1 - clamp(u * 1.6); },
  /* he swings the glass up, the water goes over the bomb, he is glad */
  pour(o, s, u, e) {
    swing(o, s, e, 1.15); const g = soft((e - HIT - .3) / .16) * (1 - soft((e - s.d + .22) / .2)); o.p = mix(o.p, POSE.cheer, g * .8); o.lift += 9 * Math.sin(Math.PI * clamp((e - HIT - .34) / .4)); o.mood = e < .2 ? 'calm' : e < HIT + .1 ? 'effort' : 'glad';
  },
  /* not enough water: he looks at his glass, and it goes off */
  bang(o, s, u, e) {
    if (e < BLOW) { o.x = s.x0; swing(o, s, e, HIT + .1); o.mood = e < .2 ? 'calm' : e < HIT + .1 ? 'effort' : 'scared'; if (e > HIT + .2) { o.p = mix(o.p, POSE.fear, .5 * soft((e - HIT - .2) / .15)); o.x += .6 * Math.sin(e * 60); } return; }
    const v = clamp((e - BLOW) / .55), z = e - BLOW - .55; o.mood = 'dizzy'; o.glass = null; o.soot = clamp((e - BLOW) / .12); o.x = lerp(s.x0, s.x1, .4 * out(v) + .6 * v); o.lift = 4 * v * (1 - v) * 28; o.p = keys(v, [[0, 'stand'], [.2, 'fly'], [.8, 'fly'], [1, 'sit']]); o.rot = -14 * Math.sin(Math.PI * v); if (v >= 1) o.sq = .07 * Math.exp(-z * 7) * Math.cos(z * 22);
  },
  cheer(o, s, u, e) { const v = e % .62 / .62, a = v < .2 ? 0 : (v - .2) / .8; o.mood = 'glad'; o.lift = 4 * a * (1 - a) * s.high; o.p = mix(POSE.crouch, POSE.cheer, soft(v < .2 ? 1 - v / .2 * .55 : .45 + (v - .2) * 4)); o.sq = v < .2 ? .06 * Math.sin(Math.PI * v / .2) : -.04 * Math.sin(Math.PI * a); o.fx = lerp(2.8, 1, soft(e / .2)); },
  stay(o, s, u, e, k, t) { o.p = Object.assign({}, POSE[s.pose]); o.p.hh += .35 * Math.sin(t * 4); o.mood = s.mood; if (s.soot) { o.soot = s.soot; o.glass = null; } },
  gone(o) { o.a = 0; },
};
/* the runner t seconds into the run: {x, lift, p (his pose), mood, a …}. Each part begins in the pose the last one ended in */
const raw = (p, i, t, k) => { const s = p[i], u = clamp((t - s.t0) / s.d), o = { x: lerp(s.x0, s.x1, u), lift: 0, k, mood: 'calm', p: POSE.stand, a: 1, glass: s.g0 == null ? null : { level: lerp(s.g0, s.g1, u), bob: s.do === 'run' ? .8 * Math.sin(t * 24) : 0 } }; DO[s.do](o, s, u, t - s.t0, k, t); if (s.fade) o.a = 1 - soft((u - (1 - s.fade)) / s.fade); return o; };
const pose = (p, t, k = K) => { let i = p.findIndex(q => t < q.t1); if (i < 0) i = p.length - 1; const o = raw(p, i, t, k), e = t - p[i].t0; if (i && e < .12) o.p = mix(pose(p, p[i].t0 - 1e-6, k).p, o.p, soft(e / .12)); return o; };

/* ---------- drawing it ---------- */
const puffs = (c, p, t) => p.forEach(s => {
  const e = t - s.t0;
 
  if (s.do === 'bang') A.dust(c, s.x1, e - BLOW - .55, 1.2);
});
const year = (c, laid, p, t) => {
  const T = total(p), m = pose(p, t), my = G - m.lift, now = whom(p, t), back = t > T - .4 ? A.spring((t - T + .4) / .4) : 1;
  const over = [], bang = p.find(q => q.do === 'bang' && t >= q.t0 && t < q.t1), z = bang ? t - bang.t0 - BLOW : -1; if (z >= 0 && z < .35) c.translate(2.4 * (1 - z / .35) * Math.sin(z * 90), 1.6 * (1 - z / .35) * Math.cos(z * 75));   // the bang shakes the card
  laid.forEach((b, i) => {
    const mine = p.filter(q => q.i === i), first = mine.find(q => q.do !== 'run'), o = { fuse: b.fuse, look: A.look(b.x, b.r, m.x, my - 32) }, e = first ? t - first.t0 : -9;
    if (b.good && first) {
      if (e >= .12 && t < T - .4) return A.burst(c, b.x, b.r, e - .12, { n: 12, spread: 48, up: 170, r: 5, home: [m.x, my - 26], gone: .9 });
      if (t >= T - .4) o.s = back; else Object.assign(o, { wide: e > -.35, glow: clamp((e + .4) / .4), shake: e > -.2 ? 1 : 0, crack: clamp((e + .05) / .17), s: 1 + .14 * clamp((e + .1) / .2) });
    } else if (first && first.do === 'pour') {
      const q = e - HIT, last = soft((t - T + .4) / .4), h = clamp(e / .3); if (q < .1) Object.assign(o, { anger: h, shake: .6 * h });
      if (q >= 0) { const a = 1 - last; Object.assign(o, { calm: soft((q - .12) / .35) * a, flare: -1.3 * clamp(q / .12) * a, sq: .08 * Math.exp(-q * 6) * Math.cos(q * 24) }); A.puddle(c, b.x, b.r, out((q - .15) / .6), a); over.push(() => A.wet(c, b.x, b.r, clamp((q - .02) / .55), a), () => A.steam(c, ...A.tipOf(b.x, b.r, b.fuse), q - .05)); }
      over.push(() => A.water(c, ...A.rim(first.x0, K), ...A.tipOf(b.x, b.r, b.fuse), b.x, b.r, 1, e - POUR));
    } else if (first && first.do === 'bang') {
      const q = e - HIT, h = e - BLOW, some = b.water >= .05, back2 = clamp((t - T + .4) / .4);
      if (h >= 0) { A.boom(c, b.x, b.r, h, back2); if (t < T - .4) return; o.s = back; }
      else { Object.assign(o, { anger: clamp(e / .3), shake: clamp(e / .3) * .6 + clamp((h + .5) / .4), s: 1 + .2 * soft((h + .35) / .35), flare: q < 0 || !some ? 0 : -.75 * Math.sin(Math.PI * clamp(q / .4)) }); if (h > -.45) o.flare = 1.1 * soft((h + .45) / .4);
        if (some) { if (q > 0) over.push(() => A.wet(c, b.x, b.r, .28 * clamp(q / .2) + .1 * clamp(q / .6), 1 - clamp((h + .3) / .2)), () => A.steam(c, ...A.tipOf(b.x, b.r, b.fuse), q - .05, .7)); over.push(() => A.water(c, ...A.rim(first.x0, K), ...A.tipOf(b.x, b.r, b.fuse), b.x, b.r, b.water * .7, e - POUR)); } }
    }
    A.bomb(c, b.x, b.r, b.good, t, o);
  });
  puffs(c, p, t); if (m.a > 0) A.man(c, m); over.forEach(f => f());
  const s = p.find(q => t < q.t1) || p[p.length - 1];
  if (m.a > .5 && m.mood === 'dizzy' && !m.lift) A.stars(c, m.x, my - 42, t);
  if (s.do === 'bang' && m.mood === 'scared') A.sweat(c, m.x - 3, my - 56, t);
  laid.forEach((b, i) => A.word(c, b.x, App.MN[Number(b.month.slice(5, 7)) - 1], i === now));
};
/* once: what was confirmed goes off */
const BIG = 1.3;
const wentPath = (good, w) => good ? path(-26, BIG, [{ do: 'run', to: w / 2 - 60 }, { do: 'stay', pose: 'stand', mood: 'glad', d: .75 }, { do: 'cheer', high: 17, d: 3.1 }, { do: 'run', to: w + 30 }])
  : (() => { const n = near({ x: w / 2 + 5, r: 19 }, BIG); return fillUp(path(-26, BIG, [{ do: 'run', to: n }, { do: 'pour', water: 1, d: 1.35 }, { do: 'stay', pose: 'stand', mood: 'glad', d: .3 }, { do: 'cheer', high: 15, d: 1.86 }, { do: 'run', to: w + 30 }])); })();
const went = (c, x, w, p, t) => {
  const m = pose(p, t, BIG), b = w / 2 + (x.good ? 24 : 5); let after = () => {};
  if (x.good) {
    const at = p[2].t0, v = clamp((t - at + .75) / .75);
    if (t < at) A.bomb(c, b, 22, true, t, { fuse: .5 * (1 - v), wide: v > 0, glow: v, shake: v > .3 ? v : 0, crack: clamp((v - .4) / .6), s: 1 + .16 * v * v, lift: 2.5 * Math.abs(Math.sin(t * 8)) * v }); else A.burst(c, b, 22, t - at, { n: 20, spread: 96 * Math.min(1, w / 343), up: 208, r: 6.6 });
  } else {
    const e = t - p[1].t0, q = e - HIT, at = p[2].t0 + .1, h = clamp(e / .3), v = clamp((t - at + .25) / .25), gone = 1 - clamp((t - at) / .15), tip = A.tipOf(b, 19, .3);
    if (q > 0) A.puddle(c, b, 19, out((q - .15) / .6), 1 - clamp((t - p[4].t0) / .5));
    if (t < at) A.bomb(c, b, 19, false, t, Object.assign({ fuse: .3, look: A.look(b, 19, m.x, G - 36) }, q < 0 ? { anger: h, shake: .6 * h } : { flare: -1.3 * clamp(q / .12), calm: soft((q - .12) / .35), sq: .08 * Math.exp(-q * 6) * Math.cos(q * 24), s: 1 - .1 * v }));
    after = () => { if (q > 0 && gone > 0) A.wet(c, b, 19, clamp((q - .02) / .55), gone); A.steam(c, ...tip, q - .05); A.water(c, ...A.rim(p[1].x0, BIG), ...tip, b, 19, 1, e - POUR); A.poof(c, b, 21, t - at); if (t > at + .3) A.tick(c, b, A.spring((t - at - .3) / .35)); };
  }
  puffs(c, p, t); A.man(c, m); after(); const name = x.name.length > 22 ? x.name.slice(0, 21).trim() + '…' : x.name, off = t > (x.good ? p[2].t0 : p[2].t0 + .4);
  A.word(c, b, name + (off ? (name ? ' · ' : '') + (x.good ? 'yours' : 'paid') : ''), true);   // its own name: the words above are already about the next one
};

/* ---------- the card ---------- */
let show = { key: '', at: 0, seen: 0 };                      // the same card drawn again (a sync comes in): it goes on where it was; opened again: from the start
const draw = (st, w, d, m) => {
  st.innerHTML = S.layer('scn-l', S.svg(w, H, S.hill(w, G, 92) + '<rect class="c-bed" x="0" y="' + G + '" width="' + w + '" height="' + (H - G) + '"/>')) + '<canvas class="run-cv" style="top:-' + TOP + 'px"></canvas>';
  const laid = lay(d.list, w), p = laid.length ? plan(laid, w) : null, g = d.went ? wentPath(d.went.good, w) : null, key = JSON.stringify([d.list.map(x => [x.month, x.day, x.amount, x.good, x.ok]), d.went]), now = Date.now();
  const turn = d.say ? S.words(m.el, st, d.say) : () => {}, off = d.went ? 1 : 0; let first = true;   // d.say: the words, for what went off first, then for each bomb he meets
  show = { key, at: show.key === key && now - show.seen < 2000 ? show.at : now, seen: now };
  m.paint(st.querySelector('canvas'), w, H + TOP, (c, ms) => {
    c.translate(0, TOP); let t = 0;
    if (ms == null) { turn(p ? off : 0); if (p) { laid.forEach(b => { A.bomb(c, b.x, b.r, b.good, .5, { fuse: b.fuse }); A.word(c, b.x, App.MN[Number(b.month.slice(5, 7)) - 1], b === laid[0]); }); A.man(c, { x: 32, k: K, p: POSE.stand, mood: 'calm' }); } else went(c, d.went, w, g, total(g) * .8); return; }   // less movement asked for
    t = Math.max(0, (ms - show.at) / 1000); show.seen = ms;
    if (g && (t < total(g) || !p)) { turn(0, !first); first = false; return went(c, d.went, w, g, t % (total(g) + 1.2)); }
    t = (t - (g ? total(g) : 0)) % total(p); turn(off + whom(p, t), !first); first = false; year(c, laid, p, t);
  });
};
S.add('bombrun', { h: H, cut: 22, draw });

/* ---------- what went off since the last look ---------- */
let told = null;                                             // being shown now: the page drawn again in the middle of it still has it
/* done: Activity's rows by ref ('one:<id>'). A Bomb not synced yet has a number below 0 that will change: it waits till it has its own */
const news = (done, today) => {
  const was = App.jget('ff.run', null), now = Date.now(), all = [...done].filter(([k, e]) => /^one:\d+$/.test(k) && e && e.status === 'done').map(([k, e]) => [Number(k.slice(4)), e]), old = Array.isArray(was) ? was : null;
  App.jset('ff.run', [...new Set((old || []).concat(all.map(a => a[0])))].slice(-200));
  const fresh = old ? all.filter(([i, e]) => !old.includes(i) && dayIx(today) - dayIx(String(e.date)) <= 35).map(a => a[1]) : [], e = fresh.sort((a, b) => (a.date < b.date ? 1 : -1))[0];   // the first look ever: nothing is new
  if (e) told = { at: now, what: { good: e.type === 'income', name: String(e.description || ''), amount: num(e.amount), month: String(e.date).slice(0, 7), date: String(e.date).slice(0, 10) } };
  return told && now - told.at < 7000 ? told.what : null;
};
const card = (l, d, open, gone) => {
  if (!l.length && !gone) return '';
  const sets = l.slice(0, SEEN).map(x => say([x], d, open));
  if (gone) sets.unshift(Object.assign(top(gone.good, gone.name || 'Bomb', gone.amount), { after: gone.good ? 'came in' : 'paid', foot: [['Date', App.dm(gone.date)]].concat(d ? [['Bank today', App.money(Math.round(num(d.start)))]] : []) }));
  return S.card('bombrun', Object.assign({}, sets[0], { data: { list: l, went: gone || null, say: sets } }));
};
App.run = { list, say, lay, plan, pose, whom, news, card, total, wentPath, H, SEEN };
})();
