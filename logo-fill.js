/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* The RuPeace logo tile that fills with water as something loads (owner's pick, 2026-12-19). First used by the Update
   sheet (core/phone-update.js); any screen that shows progress uses the same piece (styles: .lfw and .lf-* in core/app.css; not .lf, the Events chips' own class).
   Empty, the logo shows inverted (pale tile, teal ₹); where the water has reached, the app icon's own colours come back;
   full, a ✓ when asked. Two waves, a fainter one behind, drift opposite ways; the water line glides to each new value.
     App.logoFill.html()         the 64px tile, empty
     App.logoFill.set(el, pct)   move the water line to pct (0..100); el: the .lfw tile or anything inside it
     App.logoFill.done(el, yes)  show or hide the ✓
   Switch: 'logofill' in core/features.js; off, the tile stays still in the logo's own colours (no water, no waves). */
(function () {
'use strict';
const App = window.App;
const tileOf = el => (el && el.closest ? el.closest('.lfw') || el.querySelector('.lfw') : null);
/* the water line, px from the tile's top: 70 hides even the back wave, -9 covers the tile past both waves' troughs */
const on = () => !App.features || App.features.on('logofill');
const level = pct => (79 * (1 - Math.max(0, Math.min(100, Number(pct) || 0)) / 100) - 9).toFixed(1) + 'px';
App.logoFill = {
  html: () => '<div class="lfw' + (on() ? '' : ' lf-still') + '" aria-hidden="true"' + (on() ? '' : ' style="--lv:-9px"') + '><div class="lf-tile"><span class="lf-inv"></span>' +
    '<div class="lf-water lf-back"><span class="lf-org"></span></div><div class="lf-water lf-front"><span class="lf-org"></span></div></div>' +
    '<em class="lf-ok">✓</em></div>',
  set: (el, pct) => { const t = tileOf(el); if (t && !t.classList.contains('lf-still')) t.style.setProperty('--lv', level(pct)); },
  done: (el, yes) => { const t = tileOf(el); if (t) t.classList.toggle('ok', !!yes); },
};
})();
