/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* Pull down to sync, on every page: at the top of a page (no pop-up open) pull down and a wavy line is drawn from the left with the finger.
   Let go when it reaches the right side: this phone syncs with Google and the page is redrawn. What is seen, and how it went: core/top-sea.js.
   Here is only the finger. With no App.sync (no copy on this phone) it just redraws the page. */
(function () {
'use strict';
const App = window.App;
const PULL = 72;                                                // px pulled (after the drag is damped) for the whole line

/* where a pull may start: at the very top, nothing open over the page, not in something that scrolls on its own */
const blocked = t => window.scrollY > 0 || document.documentElement.classList.contains('sheet-lock') ||
  document.querySelector('dialog[open], .rp-lock') || (t && t.closest && t.closest('dialog, .rp-lock, input, textarea, select, [data-no-ptr]')) ||
  (() => { for (let e = t; e && e !== document.body; e = e.parentElement) if (e.scrollTop > 0) return true; return false; })();

let y0 = null, x0 = 0, d = 0;
document.addEventListener('touchstart', e => {
  if (App.sea.busy() || e.touches.length !== 1 || blocked(e.target)) { if (d) App.sea.back(); y0 = null; d = 0; return; }   // a second finger: not a pull
  y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; d = 0;
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (y0 === null) return;
  const dy = e.touches[0].clientY - y0, dx = e.touches[0].clientX - x0;
  if (d === 0 && (dy <= 4 || Math.abs(dx) > dy || window.scrollY > 0)) { if (dy < 0 || Math.abs(dx) > 8) y0 = null; return; }   // a scroll or a swipe, not a pull
  d = Math.max(.01, dy * 0.5);
  App.sea.pull(d / PULL);
}, { passive: true });
const end = ok => {
  if (y0 === null) return;
  const far = d; y0 = null; d = 0;
  if (!far) return;
  if (ok && far >= PULL) App.sea.sync(); else App.sea.back();
};
document.addEventListener('touchend', () => end(true), { passive: true });
document.addEventListener('touchcancel', () => end(false), { passive: true });
})();
