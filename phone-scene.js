/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: small moving pictures in a page's top card, in the paper boat's style (owner, 24 Dec 2026: "understood just by looking").
   This file is what they share: the card, the colours' names (.scn-* in core/app.css) and the moving. Each picture is its own file with its
   own switch in core/features.js; switched off, the page keeps its plain card:
     Worth           core/phone-scales.js       what is yours against what is owed
     Loans           core/phone-lighthouse.js   each loan a boat on its way to the lighthouse, its last day
     Savings         core/phone-piggy.js        one piggy that fills with this month's money
     Next 12 months  core/phone-coaster.js      a roller coaster through the month ends
     Bombs           core/phone-run.js          you run through the year: over a danger, into a surprise
     Recurring       core/phone-train.js        a train: a wagon for each payment of the month
   In all of them yellow dots mean money still to pay or to put in.
     App.scene.add(id, {h, draw(st, w, data, m)})   a picture: its height, and how it is drawn in a stage w px wide
     App.scene.on(id)                               is its switch on (and the file there)
     App.scene.card(id, {label, big, words, after, note, foot, data})   the top card; words: big is a sentence, not an amount
     App.scene.start(page)                          draws and moves the pictures on a page that is on screen
   m, for draw: {still, go(e, frames, ms), play(e, frames, ms, opts, gone), paint(canvas, w, h, fn)}. go: round and round, on the phone's own clock, so a card drawn again
   goes on where it was; play: once. still: the phone asks for less movement: draw it at rest.
   paint: fn(c, ms) draws every frame afresh on a canvas (c: its pen, ms: the phone's clock), for what cannot be slid or turned whole; at rest, once, ms null. */
(function () {
'use strict';
const App = window.App;
const defs = {}, data = {}; let S0;
const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const on = id => !!defs[id] && (!App.features || App.features.on(defs[id].sw || id));      // sw: a picture that goes with another switch
const add = (id, def) => { defs[id] = def; };

const footOf = o => o.foot.map(([k, v, due]) => '<div' + (due ? ' class="due"' : '') + '>' + k + '<b>' + v + '</b></div>').join('');
/* the words of a card that says one thing after another (sets: all it will say, each {label, big, after, foot}). They keep one size, and the picture
   stays where it is however long they are. turn(i): say sets[i]; nothing happens when it says it already */
const sized = n => (n > 12 ? ' xs' : n > 9 ? ' sm' : '');
const cur = big => String(big).replace(/^([−+]?)₹/, '$1<span class="cur">₹</span>');
const words = (el, st, sets) => {
  const part = s => el.querySelector(s), lbl = part('.lbl span'), big = part('.big'), af = part('.scn-af'), foot = part('.scn-foot'); if (!lbl || !big || !af || !foot) return () => {};
  const put = o => { lbl.innerHTML = o.label; big.innerHTML = cur(o.big); af.innerHTML = o.after; foot.innerHTML = footOf(o); };
  big.className = 'big' + sized(Math.max(...sets.map(o => o.big.length))); st.style.marginTop = '';
  const tall = sets.map(o => { put(o); return el.offsetHeight || 0; }), most = Math.max(...tall); let at = -1;
  return (i, soft) => { if (i === at || !sets[i]) return; at = i; put(sets[i]); st.style.marginTop = most - tall[i] + 'px'; if (soft) [lbl, big, af, ...(foot.children || [])].forEach(e => { if (e.animate) e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' }); }); };
};
/* every picture is as tall as Home's boat card makes it (owner, 24 Dec 2026). Each is drawn at its own height, h (cut: empty sky
   left out at the top), and shown smaller or bigger as a whole;
   its words stay 11px (--z in core/app.css) */
const TALL = 91, sky = id => defs[id].cut || 0, zoom = id => S0.TALL / (defs[id].h - sky(id));
const card = (id, o) => {
  data[id] = o.data;
  const foot = o.line ? '<p>' + o.line + '</p>' : footOf(o);
  return '<section class="ph-hero scn" data-scn="' + id + '"><div class="lbl"><span>' + o.label + '</span></div>' +
    '<div class="big' + (o.words ? (o.after ? ' w wa' : ' w') : sized(String(o.big).length)) + '">' + o.big + '</div>' + (o.after ? ' <span class="scn-af">' + o.after + '</span>' : '') +
    (o.note ? '<div class="scn-note">' + o.note + '</div>' : '') +
    '<div class="scn-st" aria-hidden="true" style="height:' + S0.TALL + 'px"></div><div class="scn-foot">' + foot + '</div></section>';
};

/* a change being shown (a payment, money put in): from what, and how many ms ago it began. A card drawn again half way (a sync comes in just
   after the page opens) goes on from there; one drawn again later finds nothing to show. first: what to come from the first time */
const seen = {};
const change = (id, key, state, life, first) => {
  const s = seen[id], t = Date.now();
  if (s && s.key === key) return t - s.at < life ? { from: s.from, gone: t - s.at } : { from: state, gone: 0 };
  seen[id] = { key, state, from: s ? s.state : first, at: t };
  return { from: seen[id].from, gone: 0 };
};
let live = [], eye = null;                                  // live: the cards on screen, {el, w, moves}
const quiet = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
const run = c => {
  const id = c.el.dataset.scn, st = c.el.querySelector('.scn-st'), full = c.el.clientWidth || 343, z = zoom(id), w = full / z;
  c.moves.forEach(a => a.cancel()); c.moves = []; c.w = full; st.innerHTML = '';
  st.style.width = w + 'px'; st.style.height = defs[id].h + 'px'; st.style.marginBottom = S0.TALL - defs[id].h + 'px'; st.style.transform = 'translateY(' + -sky(id) * z + 'px) scale(' + z + ')'; if (st.style.setProperty) st.style.setProperty('--z', z);
  const still = quiet() || !st.animate, keep = a => { c.moves.push(a); return a; };
  defs[id].draw(st, w, data[id], {
    still, el: c.el, z,
    go(e, frames, ms) { if (!e || still) return null; const a = keep(e.animate(frames, { duration: ms, iterations: Infinity })); a.currentTime = Date.now() % ms; return a; },
    paint(cv, cw, h, fn) { const a = paint(cv, cw, h, fn, still, z); return a && keep(a); },
    play(e, frames, ms, opts, gone) { if (!e || still) return null; const a = keep(e.animate(frames, Object.assign({ duration: ms, easing: 'ease-in-out' }, opts))); if (gone) a.currentTime = gone; return a; },
  });
};
/* a canvas drawn afresh for every frame the screen shows; starts, stops and goes on like the other movements */
const paint = (cv, w, h, fn, still, z = 1) => {
  const c = cv && cv.getContext && cv.getContext('2d'), raf = window.requestAnimationFrame; if (!c) return null;
  const q = clamp(num(window.devicePixelRatio) || 1, 1, 3) * z; c.rpZ = z; cv.width = Math.round(w * q); cv.height = Math.round(h * q); cv.style.width = w + 'px'; cv.style.height = h + 'px';
  try { c.rpFont = window.getComputedStyle(cv).fontFamily; } catch (e) { c.rpFont = ''; }
  const one = ms => { c.setTransform(q, 0, 0, q, 0, 0); c.clearRect(0, 0, w, h); c.save(); fn(c, ms); c.restore(); };
  if (still || !raf) { one(null); return null; }
  const a = { playState: 'running', play() { if (a.playState !== 'running') { a.playState = 'running'; next(); } }, pause() { a.playState = 'paused'; }, cancel() { a.playState = 'idle'; } };
  let asked = false; const next = () => { if (asked) return; asked = true; raf(() => { asked = false; if (a.playState !== 'running') return; if (!cv.isConnected) { a.playState = 'idle'; return; } one(Date.now()); next(); }); };
  one(Date.now()); next(); return a;
};
const start = page => {
  live.forEach(c => { if (!c.el.isConnected || page.contains(c.el)) c.moves.forEach(a => a.cancel()); });
  live = live.filter(c => c.el.isConnected && !page.contains(c.el));
  const mine = [...page.querySelectorAll('.scn[data-scn]')].filter(el => defs[el.dataset.scn] && el.querySelector('.scn-st')).map(el => ({ el, w: 0, moves: [] }));
  live.push(...mine);
  mine.forEach(run);
  if (!window.IntersectionObserver) return;
  if (eye) eye.disconnect();                                // off screen: nothing moves
  eye = new IntersectionObserver(es => es.forEach(e => { const c = live.find(x => x.el === e.target); if (c) c.moves.forEach(a => { if (a.playState !== 'finished') { if (e.isIntersecting) a.play(); else a.pause(); } }); }));
  live.forEach(c => eye.observe(c.el));
};
window.addEventListener('resize', () => live.forEach(c => { if (c.el.isConnected && c.el.clientWidth && c.el.clientWidth !== c.w) run(c); }));

/* ---------- pieces more than one picture uses (class names: colours in core/app.css) ---------- */
const svg = (w, h, inner, box) => '<svg width="' + w + '" height="' + h + '" viewBox="' + (box || '0 0 ' + w + ' ' + h) + '">' + inner + '</svg>';
const layer = (cls, html, style) => '<div class="' + cls + '"' + (style ? ' style="' + style + '"' : '') + '>' + html + '</div>';
const sun = (x, y, r) => '<circle class="c-sun" cx="' + x + '" cy="' + y + '" r="' + (r + 8) + '" opacity=".18"/><circle class="c-sun" cx="' + x + '" cy="' + y + '" r="' + r + '"/>';
const hill = (w, h, y) => { const p = v => (v / 343 * w).toFixed(0); return '<path class="c-back" d="M0 ' + h + 'V' + (y + 4) + 'C' + p(70) + ' ' + (y - 10) + ' ' + p(150) + ' ' + (y + 10) + ' ' + p(220) + ' ' + y + 'S' + p(310) + ' ' + (y - 8) + ' ' + w + ' ' + (y - 2) + 'V' + h + 'Z"/>'; };
const dots = (d, cls) => '<path class="' + (cls || 'l-dot') + '" d="' + d + '" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray=".1 6"/>';
const BOAT = '<path class="c-pap" d="M0-25-12-7H0ZM-21-8H0V3H-12Z"/><path class="c-fold" d="M0-25 12-7H0ZM0-8H21L12 3H0Z"/>';
/* frames(n, fn): n + 1 keyframes of fn(0…1), for a movement that is worked out rather than eased */
const frames = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
S0 = App.scene = { TALL, on, add, card, words, start, change, svg, layer, sun, hill, dots, frames, num, clamp, BOAT };
})();
