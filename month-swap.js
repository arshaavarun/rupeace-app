/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: another month on the same page (owner, 1 Jan 2027: "The page should stay and the way the data changes needs to be done different";
   his pick "B, top to bottom"). Home and Activity stand still when the month or period is changed, and only what is in them changes:
     the month's name    swaps inside its own box
     amounts             roll (App.roll, core/core-motion.js); the boat card changes by itself (core/phone-month.js), its sun glides to the date
     Activity's bar      its parts slide to their new length
     cards and entries   the old ones fade where they stand, then the new ones come, from the top of the screen down
     a card the other month does not have goes first; what stands under it glides up
   App.motion (core/core-motion.js) calls it, only for another month on the page that is open: every real change of page moves as before.
     App.monthSwap.on()                      switch 'monthswap' in core/features.js; off, or the phone asks for less movement: no part in it
     App.monthSwap.take(old)                 the page as it is now, before it is taken away
     App.monthSwap.play(el, snap, dir)       el: the new page, in its place; dir: -1 to an earlier month, 1 to a later one
   For tests: match, wait, cut, bars. Tests: google/test/month_swap.js. Nothing here reads or changes any figure. */
(function () {
'use strict';
const App = window.App;
const E = 'cubic-bezier(.3,.7,.3,1)', OUT = 130, IN = 240, DOWN = 240, GLIDE = 420, HOLD = 700;   // ms: old out, new in, from the top of the screen to its end, a card moving, waiting for a card that fills itself
const on = () => (!App.features || App.features.on('monthswap')) && !App.reduced() && !!Element.prototype.animate;
const HELD = ['data-close-off', 'data-store-top', 'data-sms-strip', 'data-ev-home'];   // these fill themselves a moment after the page is drawn

/* how long something waits, by where it stands on a screen high px tall */
const wait = (top, high) => Math.round(Math.max(0, Math.min(1, (top - 60) / Math.max(1, high - 80))) * DOWN);
/* a part's name: the same part of both months has the same one. taken: how many of a name there were already */
const nameOf = n => (n.hasAttribute('data-pie') ? 'pie' : HELD.find(a => n.hasAttribute(a)) || [...n.classList].find(c => !/^(s-|hold$|pbt$)/.test(c)) || n.tagName);
const match = names => { const c = {}; return names.map(k => { c[k] = (c[k] || 0) + 1; return k + '|' + c[k]; }); };
/* of rows [{top, bottom}] the ones on the screen: [first, last], or null */
const cut = (rows, high) => { let a = -1, b = -1; rows.forEach((r, i) => { if (r.bottom > 0 && r.top < high && r.bottom > r.top) { if (a < 0) a = i; b = i; } }); return a < 0 ? null : [a, b]; };
/* the money bar's parts: {sp, sv, ln} widths, before and now; a part one month does not have starts at nothing */
const bars = (was, now) => Object.keys(now).filter(k => Math.abs((was[k] || 0) - now[k]) > 0.5).map(k => [k, was[k] || 0, now[k]]);

const box = n => { const r = n.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, width: r.width, height: r.height }; };
let high = 800;                                              // the screen's height, read once as a change begins
const seen = r => r.height > 0 && r.bottom > 0 && r.top < high;
/* the rows of a list, measured down to the bottom of the screen */
const rowsOf = n => { const l = []; for (const x of n.children) { const r = box(x); l.push(r); if (r.top >= high) break; } return l; };
const say = n => (n ? n.dataset.msw || n.getAttribute('aria-label') || n.textContent : '');   // an amount still rolling, a name still swapping: what it is on its way to
const fade = (n, ms, delay, from) => n.animate([Object.assign({ opacity: 0 }, from || {}), { opacity: 1, transform: 'none' }], { duration: ms, delay, easing: 'ease-out', fill: 'backwards' });
const partsOf = page => { const l = [...page.children].filter(n => !n.hasAttribute('data-msw-old')); return match(l.map(nameOf)).map((k, i) => [k, l[i]]); };
const barOf = n => { const o = {}; n.querySelectorAll('.mb-b i').forEach(i => { o[i.className] = i.getBoundingClientRect().width; }); return o; };
const NAME = '.ph-month .mb', nameIn = page => { const mb = page.querySelector(NAME); return mb && ([...mb.querySelectorAll('.mf, .ms')].find(n => n.offsetWidth) || mb); };   // the full or the short name, whichever the bar shows

const take = old => {
  high = innerHeight;
  const all = q => [...old.querySelectorAll(q)], sun = old.querySelector('.pbt-sun'), mb = old.querySelector(NAME);
  return {
    parts: new Map(partsOf(old).map(([k, n]) => [k, { n, r: box(n), html: n.innerHTML }]).filter(x => x[1].r.height)),
    name: say(nameIn(old)), y: scrollY, year: (old.querySelector(NAME + ' small') || {}).textContent || '', wide: mb ? mb.offsetWidth : 0, back: !!old.querySelector('.ph-today'),
    words: all('.ph-hero .lbl span, .ph-hero .tc-af, .ph-hero .tc-foot b').map(say), sun: sun ? box(sun).left : null,
    accts: new Map(all('[data-wacct]').map(n => [n.dataset.wacct, say(n.querySelector('b'))])),
    sums: all('.mb-t b').map(say), key: new Map(all('.mb-k span').map(n => [n.className, n.textContent])), bar: barOf(old),
  };
};

/* the month's name: the old one goes, the new one comes from the side it lies on; its box grows or shrinks to it */
const rename = (el, s, dir, n, w) => {
  const mb = el.querySelector(NAME); if (!mb || !n) return;
  const to = n.textContent, year = mb.querySelector('small'), td = el.querySelector('.ph-today');
  if (to !== s.name) {
    const inn = document.createElement('span'), out = document.createElement('span');
    inn.style.display = 'inline-block'; while (n.firstChild) inn.append(n.firstChild);
    out.textContent = s.name; out.setAttribute('aria-hidden', 'true'); out.style.cssText = 'position:absolute;left:0;top:0;white-space:nowrap;pointer-events:none';
    const pos = n === mb ? '' : n.style.position; if (n !== mb) n.style.position = 'relative'; else out.style.cssText += ';left:14px;top:50%;translate:0 -50%';
    n.dataset.msw = to; n.append(inn, out);
    inn.animate([{ opacity: 0, transform: 'translateX(' + dir * 12 + 'px)' }, { opacity: 1, transform: 'none' }], { duration: IN, delay: 115, easing: E, fill: 'backwards' });
    out.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(' + -dir * 12 + 'px)' }], { duration: 115, easing: 'ease-in', fill: 'both' });
    setTimeout(() => { out.remove(); inn.replaceWith(...inn.childNodes); n.style.position = pos; delete n.dataset.msw; }, 115 + IN + 40);
  }
  if (year && year.textContent !== s.year) fade(year, 260, 80);
  if (s.wide && Math.abs(w - s.wide) > 1) mb.animate([{ width: s.wide + 'px', minWidth: 0, overflow: 'hidden' }, { width: w + 'px', minWidth: 0, overflow: 'hidden' }], { duration: 300, easing: E });
  if (td && !s.back) fade(td, 260, 120, { transform: 'scale(.6)' });
};

/* an old part, laid over its own place on the new page, fading; of a long list only the rows on screen, one after another */
const ghost = (el, base, o, late) => {
  const g = o.n, list = g.matches('.ph-list'), rows = list ? [...g.children] : [g];
  g.setAttribute('data-msw-old', ''); g.setAttribute('aria-hidden', 'true'); g.inert = true;
  if (list && o.rows) { const [a, b] = o.rows.on; rows.forEach((x, i) => { if (i < a || i > b) x.remove(); }); rows.splice(b + 1); rows.splice(0, a); g.style.paddingTop = Math.max(0, o.rows.tops[a] - o.r.top) + 'px'; rows[0].style.marginTop = '0'; }
  Object.assign(g.style, { position: 'absolute', left: o.r.left - base.left + 'px', top: o.r.top - base.top + 'px', width: o.r.width + 'px', height: o.r.height + 'px', boxSizing: 'border-box', margin: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: 1, background: 'none', borderColor: 'transparent', boxShadow: 'none', animation: 'none' });
  if (list && o.rows) g.style.height = Math.min(o.r.height, o.rows.end - o.r.top) + 'px';
  el.append(g);
  let end = 0;
  rows.forEach((x, i) => { const d = !late ? 0 : list && o.rows ? wait(o.rows.tops[o.rows.on[0] + i], high) : wait(o.r.top, high); end = Math.max(end, d); x.animate([{ opacity: 1 }, { opacity: 0 }], { duration: OUT, delay: d, easing: 'ease-in', fill: 'both' }); });
  setTimeout(() => g.remove(), end + OUT + 30);
};
const glide = (n, dy, delay, more) => (Math.abs(dy) > 1 ? n.animate([{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }], Object.assign({ duration: GLIDE, delay, easing: E, fill: 'backwards' }, more)) : null);
/* do something that moves the page's parts, and let them glide there */
const settle = (el, fn) => { const l = [...el.children].filter(n => !n.hasAttribute('data-msw-old')).map(n => [n, box(n)]); fn(); l.forEach(([n, r]) => { if (!n.isConnected || !r.height) return; const now = box(n); if (now.height && (seen(r) || seen(now))) glide(n, r.top - now.top, 0, { composite: 'add' }); }); };   // on top of a glide still going on

/* a card that fills itself a moment later: a picture of the last one keeps its place till then. It never comes: the picture goes, the rest closes up */
const hold = (el, n, o) => {
  const g = o.n.cloneNode(true), t0 = Date.now(), attr = HELD.find(a => g.hasAttribute(a));
  if (attr) g.removeAttribute(attr);
  g.setAttribute('aria-hidden', 'true'); g.setAttribute('data-msw-hold', ''); g.inert = true; Object.assign(g.style, { display: 'flex', flexDirection: 'column', gap: '12px', pointerEvents: 'none' });
  n.after(g); n.style.display = 'none';                      // never both of them
  const h = { g, n, move: null };
  const look = () => {
    if (!g.isConnected) { n.style.display = ''; return; }
    if (!n.textContent.trim() && Date.now() - t0 < HOLD) return;
    clearInterval(tick);
    const at = h.move ? h.move.currentTime : null;
    settle(el, () => { g.remove(); n.style.display = ''; });
    if (at !== null && at < GLIDE + h.delay && n.offsetHeight) { const a = glide(n, h.dy, h.delay); if (a) a.currentTime = at; }
  };
  const tick = setInterval(look, 16);
  h.look = look;
  return h;
};

const play = (el, s, dir) => {
  const held = [], now = partsOf(el), names = new Set(now.map(x => x[0])), pos = el.style.position;
  el.style.position = 'relative';
  s.parts.forEach((o, k) => {                                // before anything moves: which of its rows are on screen
    if (!o.n.matches('.ph-list')) return;
    const l = o.kids || []; const c = cut(l, high); if (c) o.rows = { on: c, tops: l.map(r => r.top), end: l[c[1]].bottom }; else o.none = true;
  });
  now.forEach(([k, n]) => { const o = s.parts.get(k); if (o && HELD.some(a => n.hasAttribute(a)) && !n.textContent.trim() && o.n.textContent.trim()) { const h = hold(el, n, o); h.o = o; held.push(h); o.held = true; } });
  const gone = [...s.parts].filter(([k, o]) => !names.has(k) && !o.held && seen(o.r)), late = gone.length ? 90 : 0;

  /* where everything stands, all of it measured once, before anything is changed: each look after a change makes the phone lay the page out again */
  const spots = now.map(([k, n]) => [k, n, box(n)]), was = held.map(h => box(h.g).top), base = box(el), mb = el.querySelector(NAME), nm = nameIn(el), wide = mb ? mb.offsetWidth : 0, y = scrollY;
  const sun = el.querySelector('.pbt-sun'), sunAt = sun ? box(sun).left : 0, barNow = barOf(el), rows = new Map(spots.filter(x => x[1].matches('.ph-list') && seen(x[2])).map(x => [x[1], rowsOf(x[1])]));
  const jump = Math.abs(s.y - y) > 1;                        // it was scrolled down and starts at its top now: nothing to glide from

  rename(el, s, dir, nm, wide);
  [...el.querySelectorAll('.ph-hero .lbl span, .ph-hero .tc-af, .ph-hero .tc-foot b')].forEach((n, i) => { if (s.words[i] !== undefined && s.words[i] !== say(n) && !(n.matches('.tc-foot b') && /\d/.test(say(n)))) fade(n, 320, 0); });
  if (sun && s.sun !== null) { const d = s.sun - sunAt; if (Math.abs(d) > 1) sun.animate([{ transform: 'translateX(' + d + 'px)' }, { transform: 'none' }], { duration: 1300, easing: E, composite: 'add' }); }
  el.querySelectorAll('[data-wacct]').forEach(n => { const b = n.querySelector('b'), was = s.accts.get(n.dataset.wacct); if (b && was !== undefined) App.roll(b, was); });

  held.forEach((h, i) => { h.dy = h.o.r.top - was[i]; h.delay = late; h.move = jump ? null : glide(h.g, h.dy, late); });
  spots.forEach(([k, n, r]) => {
    if (n.matches('.ph-top') || !r.height) return;
    const o = s.parts.get(k);
    if (!o) { if (seen(r)) fade(n, 300, 120 + wait(r.top, high)); return; }
    if (o.held) return;
    if (!jump && (seen(r) || seen(o.r))) glide(n, o.r.top - r.top, late);
    if (jump && !seen(o.r) && seen(r) && !n.matches('.ph-list')) { fade(n, IN, wait(r.top, high)); return; }
    if (n.matches('.hm-wallet') || o.html === n.innerHTML || (n.matches('.pbt') && o.n.matches('.pbt'))) return;
    if (n.matches('.mb-bar') && o.n.matches('.mb-bar') && !n.matches('.flt') && !o.n.matches('.flt')) {
      [...n.querySelectorAll('.mb-t b')].forEach((b, i) => { if (s.sums[i] !== undefined) App.roll(b, s.sums[i]); });
      n.querySelectorAll('.mb-k span').forEach(x => { if (s.key.get(x.className) !== x.textContent) fade(x.querySelector('b') || x, 300, 60); });
      bars(s.bar, barNow).forEach(([c, a, b]) => { const i = [...n.querySelectorAll('.mb-b i')].find(x => x.className === c); if (i) i.animate([{ width: a + 'px', flex: 'none' }, { width: b + 'px', flex: 'none' }], { duration: 700, easing: E }); });
      return;
    }
    if (seen(o.r) && !o.none) ghost(el, base, o, true);
    if (!seen(r)) return;
    (rows.has(n) ? rows.get(n).map((q, i) => [n.children[i], q]) : [[n, r]]).filter(x => seen(x[1])).forEach(([x, q]) => (x === n ? [...n.children] : [x]).forEach(y => fade(y, IN, 125 + wait(q.top, high), { transform: 'translateY(5px)' })));
  });
  gone.forEach(([, o]) => { if (!o.none) ghost(el, base, o, false); });
  held.forEach(h => h.look());
  setTimeout(() => { el.style.position = pos; }, 900);
};
/* a list's rows are measured while they still stand on the page */
const takeAll = old => { const s = take(old); s.parts.forEach(o => { if (o.n.matches('.ph-list')) o.kids = rowsOf(o.n); }); return s; };

App.monthSwap = { on, take: takeAll, play, match, wait, cut, bars };
})();
