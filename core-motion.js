/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — motion: the tab bar's blob, the top bar that hides, the keyboard, rolling numbers, and how one screen
   changes to the next (App.motion, called by App.refresh in core.js). Loaded right after core.js. */
(function () {
'use strict';
const App = window.App;

/* ---------- motion: the bar's blob, screen changes, rolling numbers, bars that grow, rows that arrive ---------- */
const TAB_ORDER = ['home', 'ledger', 'worth', 'ahead'];
let lastTab = null, lastKey = null, lastDepth = 0, lastRange = null, lastSu = null;
/* the purple blob behind the tab you are on; it stretches as it slides */
App.navBlob = anim => {
  const nav = document.querySelector('.bnav'); if (!nav) return;
  let b = nav.querySelector('.bnav-blob');
  if (!b) { b = document.createElement('span'); b.className = 'bnav-blob'; b.setAttribute('aria-hidden', 'true'); nav.prepend(b); }
  const a = nav.querySelector('a[aria-current="page"]');
  if (!a || !a.offsetWidth) { b.style.opacity = '0'; return; }
  const r = a.getBoundingClientRect(), p = nav.getBoundingClientRect(), w = Math.min(66, r.width - 4);
  const x = r.left - p.left - nav.clientLeft + (r.width - w) / 2, from = parseFloat(b.dataset.x);
  b.style.width = w + 'px'; b.style.transform = 'translateX(' + x + 'px)'; b.style.opacity = '1'; b.dataset.x = x;
  if (anim && !isNaN(from) && Math.abs(from - x) > 1 && !App.reduced() && b.animate) {
    b.animate([{ transform: 'translateX(' + from + 'px) scaleX(1)' }, { transform: 'translateX(' + (from + x) / 2 + 'px) scaleX(1.45)', offset: 0.45 }, { transform: 'translateX(' + x + 'px)' }],
      { duration: 380, easing: 'cubic-bezier(.3,1.2,.45,1)' });
  }
};
let kbMax = window.innerHeight;
/* The keyboard: the app makes the screen shorter (android MainActivity), but a box inside a sheet or a long page stayed
   where it was, behind the keyboard. After the keyboard comes up, the box being typed in is brought into view. */
/* the top bar (month, account): stays at the top; hides while you scroll down, slides back on the first scroll up
   (approved #27, C) */
let topY = 0;
window.addEventListener('scroll', () => {
  const t = document.querySelector('.ph-top'), y = window.scrollY;
  if (t) { t.classList.toggle('sc', y > 8); if (y < 64) t.classList.remove('hid'); else if (y > topY + 6) t.classList.add('hid'); else if (y < topY - 6) t.classList.remove('hid'); }
  topY = y;
}, { passive: true });
window.addEventListener('hashchange', () => { const t = document.querySelector('.ph-top'); if (t) t.classList.remove('hid'); topY = 0; });
/* a page just put in place goes to its top, or back to where you were on it (core.js "where a page lands"); topY moves with it, so the
   top bar does not take this for scrolling down and hide */
let landing = null;                                           // stops a landing still waiting for its page to grow
App.land = y => {
  const to = y == null ? App.landY : y, go = () => { topY = to; window.scrollTo(0, to); };
  if (landing) landing();
  go();
  if (window.scrollY >= to - 1 || !window.ResizeObserver) return;
  // going back to a page whose last cards come in a moment later (Home): it is not tall enough yet, so it follows them down
  const ro = new ResizeObserver(() => { go(); if (window.scrollY >= to - 1) landing(); });
  const t = setTimeout(() => landing && landing(), 2500), ev = ['pointerdown', 'touchstart', 'wheel', 'keydown', 'hashchange'], stop = () => landing && landing();
  landing = () => { landing = null; ro.disconnect(); clearTimeout(t); ev.forEach(n => window.removeEventListener(n, stop, true)); };
  ev.forEach(n => window.addEventListener(n, stop, { capture: true, passive: true }));   // the person moved it: theirs to scroll
  ro.observe(document.getElementById('main'));
};
App.lastResize = 0;
/* A short buzz for a key press on the app's keypads (the phone app does it; elsewhere a tiny vibrate, if allowed) */
App.buzz = () => { try { const a = window.RuPeaceAndroid; if (a && a.tap) a.tap(); else if (navigator.vibrate) navigator.vibrate(8); } catch (e) { /* no buzz */ } };
const typingBox = el => !!(el && el.matches && el.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([inputmode=none]):not([readonly]), textarea, [contenteditable="true"]'));
/* the box being typed in stays in view above the keyboard (#28: it slid behind a form's Save bar or the bottom bar,
   which the old check did not count): the room left is the visible screen minus whatever sits on top of its bottom */
const scrollerOf = el => { for (let p = el.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowY; if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight + 1) return p; } return document.scrollingElement || document.documentElement; };
const reveal = () => {
  const a = document.activeElement; if (!typingBox(a)) return;
  const r = a.getBoundingClientRect(), vv = window.visualViewport, sheet = a.closest('dialog');
  let top = (vv ? vv.offsetTop : 0) + 60, bottom = (vv ? vv.offsetTop + vv.height : innerHeight) - 14;
  const head = sheet && sheet.querySelector('.bs-head'); if (head) top = Math.max(top, head.getBoundingClientRect().bottom + 8);
  const covers = sheet ? [...sheet.querySelectorAll('.qa-foot')] : [...document.querySelectorAll('.bnav, .ph-foot')];
  covers.forEach(c => { if (c.contains(a)) return; const cr = c.getBoundingClientRect(); if (cr.height && getComputedStyle(c).display !== 'none' && cr.top > top && cr.top < bottom + 14) bottom = Math.min(bottom, cr.top - 16); });
  const d = r.bottom > bottom ? r.bottom - bottom : r.top < top ? r.top - top : 0;
  if (!d) return;
  const sc = scrollerOf(a);
  if (sc === document.scrollingElement || sc === document.documentElement) window.scrollBy({ top: d, behavior: 'smooth' }); else sc.scrollBy({ top: d, behavior: 'smooth' });
};
document.addEventListener('focusin', e => { if (typingBox(e.target)) { setTimeout(reveal, 350); setTimeout(reveal, 800); } });
const viewportMoved = () => { App.lastResize = Date.now(); [80, 300, 650].forEach(t => setTimeout(reveal, t)); };
if (window.visualViewport) visualViewport.addEventListener('resize', viewportMoved);   // the keyboard coming up, on every phone
window.addEventListener('resize', () => {
  viewportMoved();                                                 // the keyboard slides in: look again once the screen has settled
  kbMax = Math.max(kbMax, window.innerHeight);
  document.documentElement.classList.toggle('kb', window.innerHeight < kbMax * 0.78);       // the keyboard is up
  App.navBlob(false);
});
document.addEventListener('touchstart', () => {}, { passive: true });                          // :active on touch

/* Numbers roll like a meter from the last value shown to the new one (from zeros the first time). Each digit is a
   column 0-9 that slides; after the roll the plain text goes back. */
const ROLL = '.ph-hero .big:not(.w), .ph-hero .trio b, .tc-foot b, .ph-sum .v, .hp-leg .val, .hm-pr .v';
const shown = new Map();
const roll = (el, from) => {
  if (App.isAway()) return;                                 // put away: no rolling digits behind ₹₹₹₹
  const to = el.textContent, nd = (to.match(/\d/g) || []).length;
  if (!nd || from === to) return;
  const od = String(from || '').replace(/\D/g, '');
  const texts = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) if (/\d/.test(w.currentNode.nodeValue)) texts.push(w.currentNode);
  let k = 0;
  const cols = [];
  texts.forEach(t => {
    const f = document.createDocumentFragment();
    for (const ch of t.nodeValue) {
      if (!/\d/.test(ch)) { f.append(ch); continue; }
      const j = od.length - (nd - k), start = j >= 0 ? Number(od[j]) : 0; k++;
      const s = document.createElement('span'); s.className = 'rl'; s.setAttribute('aria-hidden', 'true');
      s.innerHTML = '<span class="rl-s">' + ch + '</span><span class="rl-c" style="transform:translateY(-' + start * 10 + '%)">' + '0123456789'.split('').map(n => '<span>' + n + '</span>').join('') + '</span>';
      f.append(s); cols.push([s.lastChild, Number(ch), cols.length]);
    }
    t.replaceWith(f);
  });
  el.setAttribute('aria-label', to);
  requestAnimationFrame(() => requestAnimationFrame(() => cols.forEach(([c, d, i]) => {
    c.style.transitionDelay = Math.min(i, 8) * 35 + 'ms'; c.style.transform = 'translateY(-' + d * 10 + '%)';
  })));
  setTimeout(() => {                                   // back to plain text
    el.querySelectorAll('.rl').forEach(s => s.replaceWith(s.firstChild.textContent));
    el.normalize(); el.removeAttribute('aria-label');
  }, 1300);
};
/* A screen drawn again in place (a sync finished, a list changed) keeps what the person was typing and picking:
   the values of its boxes, the chips they pressed, and the box they were in. A screen that has just saved what was
   typed sets App.noKeep first, so it starts clean. */
const fieldKey = i => (i.dataset.f ? '[data-f="' + i.dataset.f + '"]' : i.dataset.plan ? '[data-plan="' + i.dataset.plan + '"]' : i.hasAttribute('data-drd') ? '[data-drd]'
  : i.id ? '#' + CSS.escape(i.id) : i.name ? '[name="' + i.name + '"]' : null);
const CHOICE = ['c', 'drk', 'drn', 'drw'];
const choiceKey = b => { for (const k of CHOICE) if (b.dataset[k] !== undefined) return '[data-' + k + '="' + CSS.escape(b.dataset[k]) + '"]' + (k === 'c' ? '[data-v="' + CSS.escape(b.dataset.v || '') + '"]' : ''); return null; };
const keepState = old => {
  const a = document.activeElement;
  return {
    vals: [...old.querySelectorAll('input:not([type=hidden]), textarea, select')].map(i => [fieldKey(i), i.value]).filter(x => x[0] && x[1] !== ''),
    picks: [...old.querySelectorAll('[aria-pressed="true"]')].map(choiceKey).filter(Boolean),
    focus: a && old.contains(a) && /^(INPUT|TEXTAREA)$/.test(a.tagName) ? fieldKey(a) : null,
  };
};
const putState = (el, st) => {
  st.picks.forEach(k => { const b = el.querySelector(k); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); });   // in order: a day rule's kind first
  st.vals.forEach(([k, v]) => { const i = el.querySelector(k); if (i && i.value !== v) { i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); } });
  if (st.focus) { const i = el.querySelector(st.focus); if (i) { i.focus({ preventScroll: true }); try { const n = i.value.length; i.setSelectionRange(n, n); } catch (e) { /* not a text box */ } } }
};
/* Setup, step to step (Back / Next): the old page slides out one way while the new one glides in from the other;
   the setup bar stays where it is, only its words and button move, and the step marker glides along the dots. */
const suOf = h => { const m = h.match(/[?&]su=([^&]+)/); return m ? m[1] : null; };
function setupSwap(main, old, el, dir, fromK, toK, tabs) {        // tabs: a whole tab changes (nothing stays put)
  const r = old.getBoundingClientRect(), E = 'cubic-bezier(.3,1.15,.45,1)', EIN = 'cubic-bezier(.5,0,.75,.4)';
  Object.assign(old.style, { position: 'fixed', top: r.top + 'px', left: r.left + 'px', width: r.width + 'px', margin: '0', pointerEvents: 'none', zIndex: '1' });
  if (!tabs) old.querySelectorAll('.ph-top, .su-bar, .su-foot').forEach(n => { n.style.visibility = 'hidden'; });      // the new bar sits in the same place
  main.appendChild(el);
  App.land();
  const gone = () => { if (old.parentNode) old.remove(); };
  const a = old.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(' + (-dir * 56) + 'px) scale(.985)' }], { duration: 230, easing: EIN, fill: 'forwards' });
  a.onfinish = gone; setTimeout(gone, 500);
  const slide = (n, delay, dx, dur) => n.animate([{ opacity: 0, transform: 'translateX(' + dx + 'px)' }, { opacity: 1, transform: 'none' }], { duration: dur || 480, delay, easing: E, fill: 'backwards' });
  const t = el.querySelector('.ph-title'); if (t) slide(t, 40, dir * 26, 420);
  [...el.children].filter(n => tabs || !n.matches('.ph-top, .su-bar, .su-foot')).forEach((n, i) => slide(n, (tabs ? 40 : 110) + Math.min(i, 6) * 40, dir * 80));
  const bar = el.querySelector('.su-bar');
  if (bar) {
    ['.su-two'].forEach((s, i) => { const n = bar.querySelector(s); if (n) slide(n, 60 + i * 45, dir * 30, 440); });
    const head = bar.querySelector('.su-head span');
    if (head) head.animate([{ opacity: 0, transform: 'translateY(' + (dir * 7) + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: E });
    const cur = bar.querySelector('.su-cur');
    if (cur && fromK >= 0) { cur.style.transition = 'none'; cur.style.setProperty('--k', fromK); void cur.offsetWidth; cur.style.transition = ''; cur.style.setProperty('--k', toK); }
  }
}
/* Account (the photo, top right) and the Settings under it are a side panel: it slides in from the right over the
   screen you were on, and slides back out to the right when you leave. */
const inPanel = (name, h) => name === 'account' || (name === 'settings' && !/[?&]su=/.test(h) && !/[?&]s=(loan|place|loans|savings|oneoffs|recurring)(&|$)/.test(h));
function panelSwap(main, old, el, opening) {
  const r = old.getBoundingClientRect(), E = 'cubic-bezier(.32,.72,0,1)';
  Object.assign(old.style, { position: 'fixed', top: r.top + 'px', left: r.left + 'px', width: r.width + 'px', margin: '0', pointerEvents: 'none', zIndex: opening ? '1' : '3' });
  if (!opening) Object.assign(old.style, { background: 'var(--page)', minHeight: '100vh', boxShadow: '-12px 0 32px rgba(0,0,0,.18)' });
  main.appendChild(el);
  App.land();
  const gone = () => { if (old.parentNode) old.remove(); };
  if (opening) {
    Object.assign(el.style, { position: 'relative', zIndex: '2', background: 'var(--page)', minHeight: '100vh', boxShadow: '-12px 0 32px rgba(0,0,0,.18)' });
    const a = el.animate([{ transform: 'translateX(100%)' }, { transform: 'none' }], { duration: 380, easing: E });
    old.animate([{ opacity: 1, transform: 'none' }, { opacity: .5, transform: 'translateX(-18%)' }], { duration: 380, easing: E, fill: 'forwards' });
    a.onfinish = () => { gone(); if (el.style.position === 'fixed') return;   // already left again: it is sliding out itself
      ['position', 'zIndex', 'background', 'minHeight', 'boxShadow'].forEach(k => { el.style[k] = ''; }); };
    setTimeout(a.onfinish, 700);
  } else {
    const a = old.animate([{ transform: 'none' }, { transform: 'translateX(100%)' }], { duration: 320, easing: E, fill: 'forwards' });
    el.animate([{ opacity: .5, transform: 'translateX(-18%)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: E });
    a.onfinish = gone; setTimeout(gone, 700);
  }
}
/* inside the panel, a stack: opening an option slides the whole page out to the left as the next comes in from the
   right; Back slides it the other way. Account 0, Settings 1, a Settings page 2, a page under that 3. */
const panelDepth = (name, h) => name === 'account' ? 0 : 1 + (h.split('?')[1] || '').split('&').filter(Boolean).length;
function stackSwap(main, old, el, dir) {
  const r = old.getBoundingClientRect(), E = 'cubic-bezier(.32,.72,0,1)';
  Object.assign(old.style, { position: 'fixed', top: r.top + 'px', left: r.left + 'px', width: r.width + 'px', margin: '0', pointerEvents: 'none' });
  main.appendChild(el);
  App.land();
  const gone = () => { if (old.parentNode) old.remove(); };
  const a = old.animate([{ transform: 'none' }, { transform: 'translateX(' + (-dir * 100) + '%)' }], { duration: 340, easing: E, fill: 'forwards' });
  el.animate([{ transform: 'translateX(' + (dir * 100) + '%)' }, { transform: 'none' }], { duration: 340, easing: E });
  a.onfinish = gone; setTimeout(gone, 700);
}
let lastPanel = false, lastPanelDepth = 0;
/* el (the new screen) goes into main, with motion fitting what changed */
const depthOf = (name, h) => (/[?&]s=/.test(h) ? 2 : 0) + (/^(ahead|welcome|loans|savings|plan|events|bombs)$/.test(name) ? 1 : 0) + (name === 'events' && /[?&]id=/.test(h) ? 1 : 0);   // an event's own page is one step in from Events
function motion(main, el, name, tab) {
  const su = suOf(location.hash), key = (location.hash.split('&')[0] || '#/home') + (su ? '|' + su : ''), depth = depthOf(name, location.hash);
  // moved on before the last slide finished: the page still sliding out goes now, and the newest one is the one being left
  while (main.children.length > 1) main.firstElementChild.remove();
  const range = JSON.stringify(App.range('phone')), old = main.firstElementChild;
  const quiet = App.reduced(), same = key === lastKey;
  const swap = same && range !== lastRange;
  const month = swap && old && lastRange && App.monthSwap && App.monthSwap.on() ? App.monthSwap.take(old) : null;   // another month: the page stays (core/month-swap.js)
  const oldBars = same && !swap && old ? [...old.querySelectorAll('.ph-bar i')].map(i => i.style.width) : null;
  const oldIds = same && !swap && old ? new Set([...old.querySelectorAll('[data-eid]')].map(r => r.dataset.eid)) : null;
  const kept = same && !swap && old && !App.noKeep ? keepState(old) : null;
  App.noKeep = false;
  const order = (App.SETUP || []).map(x => x.id), fromK = order.indexOf(lastSu), toK = order.indexOf(su);
  const stepping = !quiet && !same && old && fromK >= 0 && toK >= 0 && fromK !== toK;
  const ti = TAB_ORDER.indexOf(tab), tj = TAB_ORDER.indexOf(lastTab);
  const panel = inPanel(name, location.hash), paneling = !quiet && !same && old && lastKey !== null && panel !== lastPanel;
  const pDepth = panel ? panelDepth(name, location.hash) : 0;
  const stacking = !paneling && panel && lastPanel && !quiet && !same && old && lastKey !== null;
  const stackDir = Math.sign(pDepth - lastPanelDepth) || 1;
  lastPanel = panel; lastPanelDepth = pDepth;
  const tabbing = !stacking && !paneling && !stepping && !quiet && !same && old && lastKey !== null && ti >= 0 && tj >= 0 && ti !== tj;
  if (paneling) panelSwap(main, old, el, panel);
  else if (stacking) stackSwap(main, old, el, stackDir);
  else if (stepping) setupSwap(main, old, el, Math.sign(toK - fromK), fromK, toK);
  else if (tabbing) setupSwap(main, old, el, Math.sign(ti - tj), -1, -1, true);          // tabs slide like setup steps
  else { main.replaceChildren(el); if (!same) App.land(); else if (swap && name === 'ledger') App.land(0); }   // a refresh stays where it is; another month's entries start at the top
  if (App.onScreen) { try { App.onScreen(el); } catch (e) { console.error(e); } }
  if (kept && (kept.vals.length || kept.picks.length)) { try { putState(el, kept); } catch (e) { console.error(e); } }
  if (!quiet) {
    let cls = '';
    if (!same && !stepping && !tabbing && !paneling && !stacking) {
      const dir = lastKey === null ? 0 : tab !== lastTab ? Math.sign(TAB_ORDER.indexOf(tab) - TAB_ORDER.indexOf(lastTab)) : Math.sign(depth - lastDepth) || 1;
      el.style.setProperty('--pg-x', dir * 22 + 'px'); el.style.setProperty('--pg-y', dir ? '0px' : '10px');
      cls = 'pg-in';
    } else if (swap && !month) {
      const a = JSON.parse(lastRange || 'null'), b = JSON.parse(range);
      el.style.setProperty('--pg-x', (a && b.from < a.from ? -1 : 1) * 28 + 'px');
      cls = 'pg-swap';
    }
    if (cls) { el.classList.add(cls); setTimeout(() => el.classList.remove(cls), 1000); }
    if (oldBars) {
      const nb = [...el.querySelectorAll('.ph-bar i')];
      if (nb.length === oldBars.length && nb[0] && nb[0].animate) nb.forEach((b, i) => { if (oldBars[i] && b.style.width && oldBars[i] !== b.style.width) b.animate([{ width: oldBars[i] }, { width: b.style.width }], { duration: 650, easing: 'cubic-bezier(.3,1.25,.45,1)' }); });
    }
    if (oldIds && oldIds.size) {
      const now = [...el.querySelectorAll('[data-eid]')], ids = new Set(now.map(r => r.dataset.eid));
      const renamed = [...oldIds].some(id => Number(id) < 0 && !ids.has(id));          // a new entry got its id from Google: not new
      now.forEach(r => { const id = r.dataset.eid; if (!oldIds.has(id) && (Number(id) < 0 || !renamed)) r.classList.add('row-new'); });
    }
  }
  const page = key + '|';
  el.querySelectorAll(ROLL).forEach((n, i) => {
    const k = page + i, prev = shown.get(k), txt = n.textContent;
    shown.set(k, txt);
    if (!quiet) roll(n, prev);
  });
  if (month) { const a = JSON.parse(lastRange), b = JSON.parse(range); try { App.monthSwap.play(el, month, (b.from || '9') < (a.from || '9') ? -1 : 1); } catch (e) { console.error(e); } }   // the new month is on screen already, whatever happens here
  lastKey = key; lastTab = tab; lastDepth = depth; lastRange = range; lastSu = su;
}

/* ---------- a drawer: a box slides open under what is above it, its rows dropping in one after another; closing folds
   it back up. First made for the Due box (#28 A, phone-activity.js); the Notifications page uses it too (its sections
   and the whole list under the main switch). parts: the rows that drop in. gap: the parent's gap the box closes up
   (default: the parent's row gap). Resolves when done; a closed box is left folded for the caller to take out. No
   motion when the phone asks for less. */
App.drawer = (box, opening, o) => new Promise(done => {
  o = o || {};
  if (!box || !box.animate || App.reduced()) return done(null);
  const wrap = document.createElement('div'); box.before(wrap); wrap.appendChild(box);
  const gap = o.gap != null ? o.gap : parseFloat(getComputedStyle(wrap.parentNode).rowGap) || 0, h = wrap.offsetHeight;
  const parts = (o.parts || []).filter(Boolean);
  const shut = { height: '0px', marginBottom: -gap + 'px' }, full = { height: h + 'px', marginBottom: '0px' };
  wrap.style.overflow = 'hidden';
  let last;
  if (opening) {
    const T = 380, E = 'cubic-bezier(.2,.8,.2,1)';
    last = wrap.animate([shut, full], { duration: T, easing: E });
    box.animate([{ transform: 'translateY(-14px) scale(.97)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: T - 60, easing: E });
    parts.forEach((r, i) => r.animate([{ transform: 'translateY(-8px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, delay: 90 + i * 60, easing: E, fill: 'backwards' }));
  } else {
    const T = 300, E = 'cubic-bezier(.4,0,.8,.4)';
    last = wrap.animate([full, shut], { duration: T, easing: E, fill: 'forwards' });
    box.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-10px) scale(.97)', opacity: 0 }], { duration: T - 40, easing: E, fill: 'forwards' });
  }
  last.onfinish = last.oncancel = () => { if (opening && wrap.isConnected) { wrap.before(box); wrap.remove(); } done(wrap); };
});

/* for the router in core.js */
App.motion = motion;
App.roll = roll;
App.lastTab = () => lastTab;
})();
