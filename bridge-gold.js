/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — the unlock screen with Gold (owner, 24 Dec 2026: the gold opening jumped to the old teal unlock screen and
   back). It is the opening screen itself (google/client/splash.html, .rpsp.gold): the same black and gold, the same coin
   still turning. The coin only slides up, for the fingerprint prompt or the PIN keys below it.
   Only the unlock screen. Whoever has no Gold, and anything missing here, gets the teal one (bridge-hero.js).
   Part of the link to Google, after bridge-hero.js.
     B.goldBox(box)   dresses a new hero box in gold; false = left as it was */
(function () {
'use strict';
const B = window.App && App.br;
if (!B) return;                                // not in the app: bridge.js showed the download page
const NIGHT = '#0b0b0a';
const CSS = `
.hx.gold{--surface:${NIGHT};--surface-2:#15130e;--surface-3:#1b1811;--ink:#f3ecd8;--ink-2:#d9cfb3;--muted:#b9ae8f;--accent:#e9c45a;--accent-fg:#e9c45a;--pick-bg:rgba(246,215,122,.12);--chip-line:#4a4230;--grid:#3a3528;--bad:#ff9d9d;background:${NIGHT}}
.hx.gold>.rpsp{position:absolute;z-index:0;transition:none}
.hx.gold .hx-hero{background:none} .hx.gold .hx-hero>*{display:none}
.hx.gold .hx-sheet{background:none;z-index:1}
.hx.gold .rs-all{transition:transform .55s cubic-bezier(.3,.9,.35,1)}
.hx.gold .rs-tag{white-space:pre-line;text-align:center;line-height:1.5;transition:opacity .25s}
.hx.gold .rs-bar{opacity:0;transition:opacity .25s} .hx.gold.wait .rs-bar{opacity:1}
.hx.gold[data-h="full"] .rs-all,.hx.gold[data-h="tall"] .rs-all{transform:translateY(-22vh)}
.hx.gold[data-h="short"] .rs-all{transform:translateY(-31vh) scale(.62)}
.hx.gold[data-h="short"] .rs-tag,.hx.gold[data-h="short"] .rs-bar{opacity:0}
.hx.gold .hx-keys button{box-shadow:0 0 0 1px rgba(246,215,122,.10) inset}
`;
const wanted = () => { try { return localStorage.getItem('rp.goldlook') === '1' && !(window.App.goldLook && !App.goldLook.on()); } catch (e) { return false; } };

B.goldBox = box => {
  const from = document.getElementById('rpSplash');
  if (!from || !from.querySelector('.rs-all') || !wanted()) return false;
  if (!document.getElementById('rpGoldCss')) { const s = document.createElement('style'); s.id = 'rpGoldCss'; s.textContent = CSS; document.head.appendChild(s); }
  const up = !from.classList.contains('out') && from.classList.contains('gold');   // opening: carry on from what is on screen
  const pic = from.cloneNode(true);
  pic.removeAttribute('id'); pic.removeAttribute('role'); pic.removeAttribute('aria-live'); pic.removeAttribute('aria-label'); pic.setAttribute('aria-hidden', 'true');
  pic.querySelectorAll('style,script').forEach(x => x.remove());
  pic.classList.remove('out', 'teal'); pic.classList.add('gold');
  box.classList.add('gold'); box.insertBefore(pic, box.firstChild);
  const tag = pic.querySelector('[data-tag]');
  try {                                        // every movement goes on from the same moment: the coin does not jump
    const a = up ? from.getAnimations({ subtree: true }) : [], b = pic.getAnimations({ subtree: true });
    b.forEach((x, i) => { if (a.length === b.length) x.currentTime = a[i].currentTime; else if (x.effect.getTiming().iterations !== Infinity) x.finish(); });
  } catch (e) { /* the coin starts from its face */ }
  const A = window.RuPeaceAndroid;
  try { if (A && A.setBarColors) A.setBarColors(NIGHT, false, NIGHT, false); else if (A && A.setBars) A.setBars(true, NIGHT); } catch (e) { /* an older app */ }
  /* every step draws as before; its words go under the coin instead of on the teal */
  const show = box.show;
  box.show = o => {
    if (up && !box.dataset.h) void pic.offsetWidth;                // the first step slides up from where the opening screen has it
    const inner = show(o);
    box.classList.remove('wait'); tag.textContent = o.hsub || o.name || '';
    return inner;
  };
  box.wait = m => { if (box.dataset.h !== 'short') { tag.textContent = m; box.classList.add('wait'); } };   // the PIN pad just stays
  return true;
};
})();
