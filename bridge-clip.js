/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — the short clip on "You're invited" that shows what to tap on Google's pages before the family file opens (owner's wish and OK, 30 Dec 2026).
   It says first what it is about, then three taps: Allow access, the family file, Insert. Drawn from the owner's pictures of those pages; if Google
   changes them, redraw them here and in the words of bridge-signin.js. No video file, no sound, nothing loaded. With animations off on the phone it is
   a still picture of the last tap. Part of the link to Google, before bridge-signin.js, which shows the words instead when there is no clip.
     App.br.pickClip() -> the clip, ready to be put on the page (it scales itself to the width it gets), or null (switch 'pickclip', core/features.js) */
(function () {
'use strict';
const B = window.App && App.br;
if (!B) return;                                // not in the app: bridge.js showed the download page

B.pickClip = function () {
  if (App.features && !App.features.on('pickclip')) return null;
  const ALL = 8, pc = s => +(s / ALL * 100).toFixed(2) + '%';
  const kf = (n, l) => '@keyframes pk-' + n + '{' + l.map(([s, c]) => s.map(pc).join(',') + '{' + c + '}').join('') + '}.pk .pk-' + n + '{animation-name:pk-' + n + '}';
  const tap = (n, hit, from) => kf('t' + n, [[[0, hit - .8], 'transform:translate(' + from + ');opacity:0'], [[hit - .6], 'opacity:1'], [[hit - .15], 'transform:none;opacity:1'], [[hit], 'transform:scale(.78);opacity:1'], [[hit + .15], 'transform:none;opacity:1'], [[hit + .4, ALL], 'transform:none;opacity:0']]) +
    kf('r' + n, [[[0, hit], 'transform:scale(.8);opacity:0'], [[hit + .03], 'opacity:.8'], [[hit + .5, ALL], 'transform:scale(2);opacity:0']]);
  const A = 2.6, F = 4.5, I = 6.3;                                       // the three taps, in seconds
  const css = '.pk{position:relative}.pk .pk-st{position:relative;width:352px;height:204px;border-radius:18px;overflow:hidden;background:var(--surface-2);color:#1f1f1f;font:400 12px/1.3 Roboto,Arial,sans-serif}' +
    '.pk .pk-st *{animation-duration:' + ALL + 's;animation-iteration-count:infinite;animation-timing-function:cubic-bezier(.4,0,.2,1);animation-fill-mode:both}' +
    '.pk .pk-st b,.pk .pk-st span,.pk .pk-st div{position:absolute;white-space:nowrap}.pk .pk-bar{inset:0 0 auto;height:24px;background:#000;z-index:2}.pk .pk-x{font-size:17px;line-height:24px;right:14px;color:#fff}' +
    '.pk .pk-pa{inset:24px 0 0;background:#fff}.pk .pk-pb{inset:24px 0 0;background:#eff3fa}.pk .pk-l{height:6px;border-radius:3px;background:#e3e5e8}' +
    '.pk .pk-bt{top:128px;width:154px;height:34px;border-radius:17px;box-shadow:inset 0 0 0 1px #747775;color:#0b57d0;font-weight:500;line-height:34px;text-align:center}' +
    '.pk .pk-fl{left:16px;top:36px;width:156px;height:94px;border-radius:12px;background:#fff;overflow:hidden}.pk .pk-sel{inset:0;background:#c2e7ff}.pk .pk-th{left:5px;right:5px;top:5px;height:58px;border-radius:8px;background:#fff}' +
    '.pk .pk-th i{position:absolute;left:10px;right:22px;height:1px;background:#d5d8dc}.pk .pk-th u{position:absolute;top:9px;width:1px;height:33px;background:#d5d8dc}' +
    '.pk .pk-sh{left:12px;top:71px;width:15px;height:15px;border-radius:3px;background:#0f9d58}.pk .pk-sh::before,.pk .pk-sh::after{content:"";position:absolute;background:#fff}.pk .pk-sh::before{left:3px;right:3px;top:6px;height:1.6px}.pk .pk-sh::after{top:3px;bottom:3px;left:6.7px;width:1.6px}' +
    '.pk .pk-nm{left:36px;top:70px;font-size:12.5px;font-weight:500}.pk .pk-low{left:0;right:0;bottom:0;height:42px;background:#d3e3fd;color:#0842a0;font-size:12.5px;font-weight:500}.pk .pk-low span{left:42px;top:13px}.pk .pk-low .pk-x{left:16px;right:auto;top:9px;color:#0842a0}' +
    '.pk .pk-ins{right:12px;top:5px;width:84px;height:32px;border-radius:16px;background:#0b57d0;color:#fff;line-height:32px;text-align:center}' +
    '.pk .pk-tip,.pk .pk-rip{width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;opacity:0;z-index:4}.pk .pk-tip{background:rgba(15,143,132,.5);box-shadow:inset 0 0 0 2px #0f8f84,0 0 0 2px #fff,0 2px 8px rgba(0,0,0,.3)}.pk .pk-rip{box-shadow:0 0 0 2px #0f8f84,0 0 0 3.5px #fff}' +
    '.pk .pk-top{inset:0;display:flex;align-items:center;justify-content:center;gap:12px;background:var(--surface-2);color:var(--ink);font:700 15px/1.3 var(--font,inherit);z-index:5}.pk .pk-top i{width:36px;height:36px;border-radius:11px;display:grid;place-items:center;background:var(--pick-bg);color:var(--accent-fg)}.pk .pk-top svg{width:20px;height:20px}' +
    '.pk::after{content:"";position:absolute;inset:0;border-radius:18px;box-shadow:inset 0 0 0 1px var(--chip-line);pointer-events:none}' +
    kf('top', [[[0, .95], 'opacity:1'], [[1.2, ALL - .3], 'opacity:0'], [[ALL], 'opacity:1']]) +
    kf('bar', [[[0, .9], 'opacity:0'], [[.95, ALL], 'opacity:1']]) + kf('pa', [[[0, .9], 'opacity:0'], [[.95, ALL], 'opacity:1']]) + kf('pb', [[[0, 3.2], 'opacity:0'], [[3.45, ALL], 'opacity:1']]) + kf('sel', [[[0, F], 'opacity:0'], [[F + .15, ALL], 'opacity:1']]) + kf('low', [[[0, F + .1], 'transform:translateY(42px)'], [[F + .45, ALL], 'transform:none']]) +
    tap('a', A, '-30px,40px') + tap('f', F, '30px,44px') + tap('i', I, '-46px,-20px') +
    '@media (prefers-reduced-motion:reduce){.pk .pk-st *{animation:none}.pk .pk-top{opacity:0}.pk .pk-ti{opacity:1}}';
  const dot = (n, x, y) => '<b class="pk-rip pk-r' + n + '" style="left:' + x + 'px;top:' + y + 'px"></b><b class="pk-tip pk-t' + n + '" style="left:' + x + 'px;top:' + y + 'px"></b>';
  const line = (x, y, w) => '<b class="pk-l" style="left:' + x + 'px;top:' + y + 'px;width:' + w + 'px"></b>';
  const d = document, el = d.createElement('div');
  if (!d.getElementById('pk-css')) { const s = d.createElement('style'); s.id = 'pk-css'; s.textContent = css; d.head.appendChild(s); }
  el.className = 'pk'; el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'On Google\u2019s pages: tap Allow access, tap the family file, then tap Insert');
  el.innerHTML = '<div class="pk-st"><div class="pk-pa"><span style="left:16px;top:16px;font-size:18px;line-height:1.3">RuPeace wants to access<br>your Google Account</span>' + line(16, 80, 262) + line(16, 94, 206) +
    '<span class="pk-bt" style="left:16px">Cancel</span><span class="pk-bt" style="right:16px">Allow access</span></div>' +
    '<div class="pk-pb"><span style="left:16px;top:10px;font-size:14px">Grant access to files</span><div class="pk-fl"><b class="pk-sel"></b><b class="pk-th">' + [9, 17, 25, 33, 41].map(y => '<i style="top:' + y + 'px"></i>').join('') + [10, 44, 78, 124].map(x => '<u style="left:' + x + 'px"></u>').join('') + '</b><b class="pk-sh"></b><span class="pk-nm">RuPeace \u00b7 Family</span></div>' +
    '<div class="pk-low"><span class="pk-x">\u00d7</span><span>1 selected</span><b class="pk-ins">Insert</b></div></div><div class="pk-bar"><span class="pk-x">\u00d7</span></div>' +
    dot('a', 262, 169) + dot('f', 94, 100) + dot('i', 298, 183) +
    '<div class="pk-top"><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5h8l4 4v13H6z"/><path d="M9 12h6M9 16h6"/></svg></i>Pick your family\u2019s file</div></div>';
  const fit = () => { if (el.clientWidth) el.firstElementChild.style.zoom = el.clientWidth / 352; };
  if (window.ResizeObserver) new ResizeObserver(fit).observe(el); else requestAnimationFrame(fit);
  return el;
};
})();
