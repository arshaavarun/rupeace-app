/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — the opening, after its first moment (google/client/splash.html): one logo from the tap to Home (owner, 30 Dec 2026).
   The unlock screen borrows the opening screen itself, so the logo and its water simply go on; unlocked, the water rises to the
   top and the full logo opens into Home's first card: the ₹ becomes the ₹ of the amount, and Home comes up round it.
   Rules (owner): the water never empties, and nothing happens for its own sake: with nothing to load it takes half a second.
   Not on Home (a notification, a setup step, something already open), or with less movement: it simply fades.
   Part of the link to Google, after bridge-hero.js. Without the opening screen on the page the lock is the teal one there.
     B.openBox(box)      dresses an unlock box in it; false = left as it was
     B.landSplash()      the app is ready: fill up and go to Home. Resolves once it has gone
     B.opening()         it is on screen; B.opened() resolves once it is not
     B.hurry()           something waits to be opened (a tapped notification): no landing, just fade
     B.under(fn)         fn runs once the app is ready, before the opening goes: the page it opens is there when it fades */
(function () {
'use strict';
const B = window.App && App.br;
if (!B) return;                                // not in the app: bridge.js showed the download page
const FULL = -8, HIGH = 6, POUR = 560;         // the water's top edge in the logo, px from its top: full, and nearly (still loading); ms it takes at least
const HOME = 960;                              // ms from logo to Home
const LOOK = 8000;                             // ms the opening waits at most for new bank emails, once Home is drawn
const both = 'cubic-bezier(.45,0,.15,1)', soft = 'cubic-bezier(.2,0,0,1)', slow = 'ease-in-out';
const CSS = `
.hx.op{background:none;--surface:#0e1012;--surface-2:#1a1d20;--surface-3:#1f2327;--ink:#eef2f2;--ink-2:#c6cfd1;--muted:#8c959c;--accent:#0f9488;--accent-fg:#5eead4;--on-btn:#fff;--pick-bg:rgba(20,184,166,.16);--chip-line:rgba(255,255,255,.18);--grid:rgba(255,255,255,.1);--bad:#f08aa3}
.hx.op.gold{--surface:#0b0b0a;--surface-2:#15130e;--surface-3:#1b1811;--ink:#f3ecd8;--ink-2:#d9cfb3;--muted:#b9ae8f;--accent:#e9c45a;--accent-fg:#e9c45a;--on-btn:#1b1406;--pick-bg:rgba(246,215,122,.12);--chip-line:#4a4230;--grid:#3a3528;--bad:#ff9d9d}
.hx.op>.rpsp{position:absolute;z-index:0}
.hx.op .hx-hero{background:none} .hx.op .hx-hero>*{display:none}
.hx.op .hx-sheet{background:none;z-index:1}
.hx.op.gold .hx-keys button{box-shadow:0 0 0 1px rgba(246,215,122,.10) inset}
`;
const el = () => { const e = document.getElementById('rpSplash'); return e && e.querySelector('.ro-logo') ? e : null; };
const q = (e, s) => e.querySelector(s), later = ms => new Promise(r => setTimeout(r, ms));
const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
const goldNow = () => { try { return localStorage.getItem('rp.goldlook') === '1' && !(App.goldLook && !App.goldLook.on()); } catch (e) { return false; } };
const waves = (e, on) => e.querySelectorAll('.ro-lv svg').forEach(s => s.getAnimations && s.getAnimations().forEach(a => (on ? a.play() : a.pause())));
let made = [], poured = 0, quick = false, ending = null, again = null;   // movements begun here; when it was unlocked (0: not); hurry; the end under way; words asked for meanwhile
const play = (n, frames, ms, more) => { if (!n || !n.animate) return null; const a = n.animate(frames, Object.assign({ duration: ms, easing: slow, fill: 'both' }, more)); made.push(a); return a; };

B.opening = () => { const e = document.getElementById('rpSplash'); return !!e && !e.classList.contains('out'); };
B.opened = () => new Promise(done => { const look = () => (B.opening() ? setTimeout(look, 60) : done()); look(); });
B.hurry = () => { if (B.opening()) quick = true; };
let below = [];
B.under = fn => { below.push(fn); };

/** put away: back on the page (not in the lock's box), everything as it was at first, and still */
function rest(e, box) {
  e.classList.add('cut', 'out');
  if (box) { document.body.insertBefore(e, document.body.firstChild); box.remove(); }
  made.forEach(a => { try { a.cancel(); } catch (x) { /* gone with its card */ } }); made = []; poured = 0; quick = false;
  const all = q(e, '.ro-all'), logo = q(e, '.ro-logo'), r = q(e, '.ro-r');
  if (logo.parentNode !== all) all.insertBefore(logo, q(e, '.ro-name'));
  if (r.parentNode !== logo) logo.appendChild(r);
  logo.removeAttribute('style'); r.removeAttribute('style'); q(e, '.ro-tag').textContent = ''; e.removeAttribute('data-at'); e.removeAttribute('data-go'); e.removeAttribute('data-full'); waves(e, false);
}
/** on screen (again) at once, its water standing half high: it was put away before */
function wake(e) { if (!e.classList.contains('out')) return; e.classList.add('cut'); e.classList.remove('out'); waves(e, true); void e.offsetWidth; }

/** the water goes on up from wherever it is */
const level = e => { try { return new DOMMatrixReadOnly(getComputedStyle(q(e, '.ro-lv')).transform).f; } catch (x) { return 56.4; } };
function rise(e, to, ms, easing) {
  const lv = q(e, '.ro-lv'), from = level(e); if (from <= to || calm()) return;       // never down
  const old = lv.getAnimations ? lv.getAnimations() : [];
  play(lv, [{ transform: 'translateY(' + from + 'px)' }, { transform: 'translateY(' + to + 'px)' }], ms, { easing }); old.forEach(a => a.cancel());
}
/** unlocked: its edge lights up and the water comes in; it slows down near the top for as long as there is something to load */
function pour(e) {
  if (poured) return; poured = Date.now(); e.dataset.full = '1';          // the page's own first rise does not begin any more
  if (calm()) return;
  play(q(e, '.ro-lit'), [{ opacity: 0 }, { opacity: 1, offset: .3 }, { opacity: 1, offset: .48 }, { opacity: 0 }], 880);
  rise(e, HIGH, 2600, 'cubic-bezier(.25,.35,.3,1)');
}
async function full(e) {
  pour(e); if (calm()) return;
  const ms = Math.max(280, POUR - (Date.now() - poured)); rise(e, FULL, ms, 'ease-in-out'); await later(ms - 40);
}

/** Home's first card, if that is what is there (or will be, within ms) */
async function homeCard(ms) {
  for (const end = Date.now() + ms; ;) {
    if (quick || (el() && el().dataset.go) || document.visibilityState === 'hidden' || (location.hash.replace(/^#\/?/, '').split('?')[0] || 'home') !== 'home' || (App.setupActive && App.setupActive()) ||
      document.querySelector('dialog[open]:not(.hx):not([data-closing]), .gx')) return null;
    const c = document.querySelector('#main .hm-safe'), r = c && c.getBoundingClientRect();
    if (r && r.width > 0) return r.top >= 0 && r.bottom <= innerHeight && window.scrollY < 4 ? c : null;
    if (Date.now() >= end) return null;
    await later(30);
  }
}
/** Home is drawn, but is what it waits for there too (new bank emails: App.sms.settled)? The water stands nearly full until it is, so
 *  nothing jumps in a moment after Home came up (owner, 30 Dec 2026). No internet says so at once; a slow answer comes in later. */
async function ready(card) {
  const s = card && App.sms && App.sms.settled; if (!s) return card;
  let done = false; Promise.resolve(s()).then(() => { done = true; }, () => { done = true; });
  await later(0);
  for (const end = Date.now() + LOOK; !done && Date.now() < end && await homeCard(0);) await later(50);
  return homeCard(0);                            // it may have been drawn anew, or something else has the screen by now
}
/* where the amount's own ₹ stands */
function rupee(card) {
  const big = q(card, '.big'), w = big && document.createTreeWalker(big, NodeFilter.SHOW_TEXT); if (!w) return null;
  while (w.nextNode()) { const i = w.currentNode.nodeValue.indexOf('₹'); if (i < 0) continue; const r = document.createRange(); r.setStart(w.currentNode, i); r.setEnd(w.currentNode, i + 1); const b = r.getBoundingClientRect(); return b.width ? { x: b.left + b.width / 2, y: b.top + b.height / 2, h: parseFloat(getComputedStyle(w.currentNode.parentNode).fontSize) * .727, right: b.right, big } : null; }
  return null;
}
async function land(e, card) {
  const all = q(e, '.ro-all'), logo = q(e, '.ro-logo'), r = q(e, '.ro-r'), L = logo.getBoundingClientRect(), S = r.getBoundingClientRect(), C = card.getBoundingClientRect(), cs = getComputedStyle(card), to = rupee(card);
  const px = (x, y, w, h, rad) => ({ left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', borderRadius: rad }), box = e.closest('.hx');
  /* the logo becomes the card */
  e.appendChild(logo); e.appendChild(r);
  play(logo, [px(L.left, L.top, L.width, L.height, L.width * .3 + 'px'), px(C.left, C.top, C.width, C.height, cs.borderTopLeftRadius)], HOME * .86, { easing: both });
  play(logo, [{ opacity: 1 }, { opacity: 0 }], HOME * .18, { delay: HOME * .74 });
  q(e, '.ro-card').style.background = cs.backgroundColor;
  play(q(e, '.ro-card'), [{ opacity: 0 }, { opacity: 1 }], HOME * .62); play(q(e, '.ro-fill'), [{ opacity: 1 }, { opacity: 0 }], 240); play(q(e, '.ro-rim'), [{ opacity: 1 }, { opacity: 0 }], HOME * .7);
  /* its ₹ goes to the amount */
  Object.assign(r.style, { left: '0', top: '0', margin: '0', transformOrigin: '0 0' }); const w0 = r.offsetWidth, h0 = r.offsetHeight, k = S.height / h0, at = (x, y, z) => ({ transform: 'translate(' + (x - w0 * z / 2) + 'px,' + (y - h0 * z / 2) + 'px) scale(' + z + ')' }), mid = [S.left + S.width / 2, S.top + S.height / 2];
  play(r, [at(mid[0], mid[1], k), to ? at(to.x, to.y, to.h / h0) : at(mid[0], mid[1], k)], HOME * .86, { easing: both });
  play(r, [{ opacity: 1 }, { opacity: 0 }], to ? HOME * .16 : HOME * .3, { delay: to ? HOME * .78 : 0 });
  if (e.classList.contains('gold')) play(r, [{ filter: 'saturate(1) brightness(1)' }, { filter: 'saturate(0) brightness(1.5)' }], HOME * .8);
  /* the dark goes, and Home comes up round the card */
  play(q(e, '.ro-name'), [{ opacity: getComputedStyle(q(e, '.ro-name')).opacity }, { opacity: 0 }], HOME * .22); play(all, [{ opacity: 1 }, { opacity: 0 }], HOME * .5); play(q(e, '.ro-bg'), [{ opacity: 1 }, { opacity: 0 }], HOME * .5);
  const in_ = (n, from, ms, delay, easing) => { if (n && n.animate) n.animate([from, {}], { duration: ms, delay, easing: easing || slow, fill: 'backwards' }); };   // Home's own: they end by themselves, as the page has them
  if (card.animate) card.animate([{ opacity: 0 }, { opacity: 0 }], { duration: HOME * .74 });
  const page = [...card.parentElement.children].filter(n => n !== card && n.getBoundingClientRect().height && n.getBoundingClientRect().top < innerHeight); let i = 0;
  page.forEach(n => { const top = n.matches('.ph-top'), d = HOME * .42 + (top ? 0 : i++ * 55); in_(n, { opacity: 0 }, 480, d); in_(n, { transform: 'translateY(' + (top ? -12 : 26) + 'px)' }, 620, d, soft); });
  document.querySelectorAll('.bnav').forEach(n => in_(n, { translate: '0 110px' }, 620, HOME * .5, soft));
  const t = HOME * .7; in_(q(card, '.pbt-lv'), { transform: 'translateY(88px)' }, 1300, t, soft); in_(q(card, '.pbt-line'), { opacity: 0 }, 500, t + 700);
  if (to) { const b = to.big.getBoundingClientRect(); if (to.big.animate) to.big.animate([{ clipPath: 'inset(-20% ' + Math.max(0, b.right - to.right - 1) + 'px -20% -4px)' }, { clipPath: 'inset(-20% 0px -20% -4px)' }], { duration: 420, delay: t, easing: slow, fill: 'backwards' }); }
  card.querySelectorAll('.lbl, .tc-af').forEach(n => in_(n, { opacity: 0 }, 420, t + 60)); card.querySelectorAll('.tc-foot > *').forEach((n, j) => in_(n, { opacity: 0 }, 420, t + 140 + j * 70));
  setTimeout(() => B.bars(false), HOME * .3);
  await later(HOME + 20);
}
async function fade(e, box) { B.bars(false); play(box || e, [{ opacity: 1 }, { opacity: 0 }], 220, { easing: 'ease-in' }); await later(230); }

/** the way out (on its way already: that one goes on, and nothing brings the opening back after it). ms: how long Home may still take to be drawn. now: a question comes next, or something else needs the screen */
function end(ms, now) {
  const e = el(); if (!e || e.classList.contains('out')) return Promise.resolve();
  if (!ending) ending = (async () => {
    const box = e.closest('.hx');
    const first = below; below = [];             // a question comes next: they wait until it is over (App.whenUnlocked runs them then)
    if (!now) first.forEach(f => { try { if (typeof f() === 'function') quick = true; } catch (x) { console.error(x); } });
    try {
      if (box) { box.style.pointerEvents = 'none'; }
      if (!now) pour(e);
      const card = now ? null : await ready(await homeCard(ms));
      if (!now) await full(e);
      if (card && card.isConnected && !calm()) await land(e, card); else await fade(e, box);
    } catch (x) { console.error(x); B.bars(false); }
    rest(e, box); ending = null;
    if (again) { const t = again.t; again = null; B.sayOpening(e, t); }
  })();
  return ending;
}
B.landSplash = () => { again = null; const b = B.release(); if (b && !b.fade) { b.close(); return Promise.resolve(); } return end(1200); };   // the plain teal lock: it closes, as ever
/** away at once: a question comes next */
B.fadeOpening = () => { again = null; return end(0, true); };

B.openBox = box => {
  const e = el(); if (!e || ending) return false;
  if (!document.getElementById('rpOpenCss')) { const s = document.createElement('style'); s.id = 'rpOpenCss'; s.textContent = CSS; document.head.appendChild(s); }
  const going = !e.classList.contains('out'), gold = goldNow(), night = gold ? '#0b0b0a' : '#0e1012';   // going: opening the app, it is on screen already
  e.classList.toggle('gold', gold); e.classList.toggle('teal', !gold); box.classList.add('op'); box.classList.toggle('gold', gold);
  box.insertBefore(e, box.firstChild); wake(e);
  const A = window.RuPeaceAndroid;
  try { if (A && A.setBarColors) A.setBarColors(night, false, night, false); else if (A && A.setBars) A.setBars(true, night); } catch (x) { /* an older app */ }
  const show = box.show; let first = true;
  box.show = o => {                            // every step draws as before; only the logo moves out of its way
    const inner = show(o);
    if (first && going) void e.offsetWidth;    // the first step: it goes up from where the opening has it. Back after a while: it is simply there
    if (first && !going) e.classList.add('cut'); else e.classList.remove('cut');
    e.dataset.at = o.hero === 'short' ? 'pin' : 'up'; void e.offsetWidth;
    if (first && going && o.hero === 'short' && !calm()) q(box, '.hx-sheet').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 420, easing: slow, fill: 'backwards' });   // the PIN keys once the logo has gone past their title
    first = false;
    return inner;
  };
  box.wait = () => {};                         // the rising water says it
  box.pour = () => { box.busy(true); e.classList.remove('cut'); play(q(box, '.hx-sheet'), [{ opacity: 1 }, { opacity: 0 }], 200); pour(e); };
  box.close = () => (poured ? end(0) : end(0, true));      // unlocked, back where the person was; too many wrong PINs: just away
  box.fade = () => end(0, true);
  box.hand = () => {                           // the opening goes on without the lock (the first copy from Google, with its words)
    e.classList.remove('cut'); document.body.insertBefore(e, document.body.firstChild); box.remove(); e.dataset.at = 'up';
  };
  return true;
};
/** showSplash's part: on screen with these words (none: only the logo) */
B.sayOpening = (e, text) => { if (ending) { again = { t: text }; return; } wake(e); e.classList.remove('cut'); const t = q(e, '[data-tag]'); if (t) t.textContent = text || ''; };
})();
