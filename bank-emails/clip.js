/* RuPeace bank emails: the short clips on the setup page that show what to tap on Google's pages, one for each step (owner's wish,
   28 Dec 2026), and in RuPeace the way to the RuPeace folder in the Gmail app ('g'). Each says first what it is about, then shows Google's pages, tap by tap: 1 Allow RuPeace, 2 Google's switch, 3 Connect Gmail.
   Drawn from the owner's pictures of those pages (the tick boxes of step 1: from step 3's page): if Google changes them, redraw them here.
   No video file, no sound, nothing loaded. Part of gmail/ (README.md).
     RPGmailClip(step) -> the clip, ready to be put on the page. It scales itself to the width it gets; with animations turned off
     on the phone it is a still picture of the tap that matters most. */
(function (root) {
'use strict';
const LABEL = 'On Google’s page: tap Google Apps Script API, turn the switch on, then come back here';      // step 2
const CSS = `
.clip .stage { position: relative; width: 352px; height: 196px; border-radius: 18px; overflow: hidden; background: var(--card); --t: 8s; }
.clip * { animation-duration: var(--t); animation-iteration-count: infinite; animation-timing-function: cubic-bezier(.4,0,.2,1); animation-fill-mode: both; }
.clip .bar { position: absolute; inset: 0 0 auto; height: 28px; background: #1d1d1f; display: grid; place-items: center; z-index: 3; }
.clip .bar b { height: 18px; padding: 0 14px; border-radius: 9px; background: #3f3f43; color: #d6d8da; font: 500 10.5px/18px var(--font); }
.clip .view { position: absolute; inset: 28px 0 0; overflow: hidden; background: #fff; animation-name: c-vw; }
.clip .g { position: absolute; left: 0; top: 0; width: 981px; height: 470px; transform-origin: 0 0; background: #fff; color: #1f1f1f; font: 400 18px/1 Roboto, Arial, sans-serif; }
.clip .g > * { position: absolute; }
.clip .q { left: 275px; top: 7px; width: 552px; height: 46px; background: #eff3fa; border-radius: 4px; }
.clip .d { border-radius: 50%; background: #c4c7c5; }
.clip .ln { left: 0; right: 0; top: 111px; height: 1px; background: #dadce0; }
.clip .p { height: 7px; border-radius: 4px; background: #e3e5e8; }
.clip .band { left: 0; right: 0; top: 112px; height: 61px; background: #eff3fa; }
.clip .sw { left: 902px; top: 132px; width: 33px; height: 20px; border-radius: 10px; box-shadow: inset 0 0 0 1.6px #747775; background: #e1e3e1; animation-name: c-sw; }
.clip .sw i { position: absolute; left: 5px; top: 5px; width: 10px; height: 10px; border-radius: 50%; background: #747775; animation-name: c-kn; }
.clip .off { animation-name: c-off; } .clip .on { animation-name: c-on; }
.clip .p1 { animation-name: c-p1; } .clip .p2 { animation-name: c-p2; }
.clip .tip { position: absolute; left: 0; top: 0; width: 30px; height: 30px; margin: -15px 0 0 -15px; border-radius: 50%; background: rgba(15,143,132,.42); box-shadow: inset 0 0 0 2px #0f8f84, 0 2px 8px rgba(0,0,0,.18); z-index: 4; animation-name: c-tip; }
.clip .rip { position: absolute; width: 30px; height: 30px; margin: -15px 0 0 -15px; border-radius: 50%; box-shadow: 0 0 0 2px #0f8f84; z-index: 4; opacity: 0; }
.clip .r1 { left: 112px; top: 118px; animation-name: c-r1; } .clip .r2 { left: 271px; top: 113px; animation-name: c-r2; }
.clip .top { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; gap: 12px; background: var(--card); color: var(--ink); font: 700 14.5px/1.3 var(--font); z-index: 5; animation-name: c-top; }
.clip .top i { width: 36px; height: 36px; border-radius: 11px; display: grid; place-items: center; font: 700 15px/1 var(--font); color: var(--step); background: color-mix(in srgb, var(--step) 18%, transparent); }
@keyframes c-vw { 0%, 11.2% { opacity: 0; } 11.25%, 100% { opacity: 1; } }
@keyframes c-p1 { 0%, 18.75% { transform: scale(.3588); opacity: 1; } 26.25%, 36.88% { transform: translate(0,-131px) scale(1.3); opacity: 1; } 40% { transform: translate(0,-131px) scale(1.3); opacity: 0; } 41.25%, 97.5% { transform: scale(.3588); opacity: 0; } 98.75%, 100% { transform: scale(.3588); opacity: 1; } }
@keyframes c-p2 { 0%, 36.75% { transform: scale(.3588); opacity: 0; } 40%, 45% { transform: scale(.3588); opacity: 1; } 53.75%, 70% { transform: translate(-923.3px,-99.6px) scale(1.3); opacity: 1; } 78.75%, 100% { transform: scale(.3588); opacity: 1; } }
@keyframes c-tip { 0%, 21.25% { transform: translate(230px,215px); opacity: 0; } 23.12% { opacity: 1; } 28.75%, 30.63% { transform: translate(112px,118px); opacity: 1; } 31.87% { transform: translate(112px,118px) scale(.78); } 33.75% { transform: translate(112px,118px); opacity: 1; } 36.88% { transform: translate(112px,118px); opacity: 0; } 48.75% { transform: translate(190px,215px); opacity: 0; } 50.62% { opacity: 1; } 56.88%, 58.75% { transform: translate(271px,113px); opacity: 1; } 60% { transform: translate(271px,113px) scale(.78); } 61.88% { transform: translate(271px,113px); opacity: 1; } 67.5%, 100% { transform: translate(290px,170px); opacity: 0; } }
@keyframes c-r1 { 0%, 31.75% { transform: scale(.8); opacity: 0; } 32.12% { opacity: .8; } 38.12%, 100% { transform: scale(2); opacity: 0; } }
@keyframes c-r2 { 0%, 59.88% { transform: scale(.8); opacity: 0; } 60.25% { opacity: .8; } 66.25%, 100% { transform: scale(2); opacity: 0; } }
@keyframes c-sw { 0%, 60% { background: #e1e3e1; box-shadow: inset 0 0 0 1.6px #747775; } 62.5%, 100% { background: #0b57d0; box-shadow: inset 0 0 0 1.6px #0b57d0; } }
@keyframes c-kn { 0%, 60% { transform: none; background: #747775; } 62.5%, 100% { transform: translateX(13px) scale(1.4); background: #fff; } }
@keyframes c-off { 0%, 60% { opacity: 1; } 61.88%, 100% { opacity: 0; } }
@keyframes c-on { 0%, 60% { opacity: 0; } 61.88%, 100% { opacity: 1; } }
@keyframes c-top { 0%, 11.25% { opacity: 1; } 14.37%, 96.25% { opacity: 0; } 100% { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .clip * { animation: none; } .clip .p1, .clip .tip, .clip .top, .clip .off { opacity: 0; } .clip .p2 { transform: translate(-923.3px,-99.6px) scale(1.3); } .clip .sw { background: #0b57d0; } .clip .sw i { background: #fff; transform: translateX(13px) scale(1.4); } }`;
const HTML = `<div class="stage"><div class="view">
<div class="g p1"><b class="d" style="left:28px;top:22px;width:16px;height:16px"></b><span style="left:68px;top:20px;font-size:22px">Apps Script</span><b class="q"></b><b class="d" style="left:930px;top:14px;width:32px;height:32px"></b><span style="left:25px;top:77px">Settings</span><b class="ln"></b><span style="left:25px;top:139px;font-size:13px;font-weight:500">Google Apps Script API</span><span style="left:25px;top:160px;font-size:13px;color:#5f6368">Off</span></div>
<div class="g p2"><b class="d" style="left:28px;top:22px;width:16px;height:16px"></b><span style="left:68px;top:20px;font-size:22px">Apps Script</span><b class="q"></b><b class="d" style="left:930px;top:14px;width:32px;height:32px"></b><span style="left:20px;top:77px">←</span><span style="left:49px;top:77px">Google Apps Script API</span><b class="ln"></b><b class="band"></b><span class="off" style="left:67px;top:138px;font-size:14px;font-weight:500">Off</span><span class="on" style="left:67px;top:138px;font-size:14px;font-weight:500">On</span><b class="sw"><i></i></b><b class="p" style="left:67px;top:187px;width:824px"></b><b class="p" style="left:67px;top:203px;width:180px"></b><b class="p" style="left:85px;top:233px;width:262px"></b><b class="p" style="left:85px;top:249px;width:202px"></b><b class="p" style="left:85px;top:265px;width:356px"></b><b class="p" style="left:85px;top:281px;width:780px"></b><b class="p" style="left:85px;top:297px;width:384px"></b></div>
</div><div class="bar"><b>script.google.com</b></div><b class="rip r1"></b><b class="rip r2"></b><b class="tip"></b><div class="top"><i>2</i>Google’s switch</div></div>`;
/* ---------- steps 1 and 3: Google's pages one after another, with a tap on each ---------- */
const bar = t => `<div class="bar"><b>${t}</b></div>`, AC = 'accounts.google.com', SC = 'script.google.com';
const line = (x, y, w) => `<b class="l" style="left:${x}px;top:${y}px;width:${w}px"></b>`, tick = (k, x, y) => `<b class="k" style="left:${x}px;top:${y}px"><b class="${k}">✓</b></b>`;
const words = (t, x, y, c) => `<span class="${c || ''}" style="left:${x}px;top:${y}px">${t}</span>`;
const warn = t => bar(AC) + words('Google hasn’t verified<br>this app', 22, 42, 'h') + line(22, 108, 280) + line(22, 121, 215) + words(t, 22, 156, 'a') + '<span class="safe">Back to safety</span>';
const ends = '<span class="o" style="left:22px">Cancel</span><span class="o" style="right:22px">Continue</span>';
/* the Gmail app: its search bar with the menu, and emails below */
const inbox = (name, y) => '<div class="sr"><i></i><i></i><i></i></div>' + words('Search in mail', 56, 21, 'q2') + (name ? words(name, 16, 54, 'm') : '') + [0, 1, 2].map(i => `<b class="av" style="top:${y + i * 44}px"></b>` + line(56, y + 5 + i * 44, 150 - i * 22) + line(56, y + 18 + i * 44, 230 - i * 14)).join('');
/* a page: [seconds it stays, what it shows, taps, scroll: from and to second, how far]; a tap: [second on that page, x, y, what appears with it] */
const FILMS = {
  1: { title: 'Allow RuPeace', label: 'On Google’s page: tap Continue, not Back to safety; tick both boxes, then tap Continue', still: 0, pages: [
    [2.9, warn('Continue'), [[1.7, 92, 166]]],
    [4.4, bar(AC) + words('Select what it can access', 22, 42, 'm') + line(22, 86, 230) + tick('k1', 313, 81) + line(22, 118, 205) + tick('k2', 313, 113) + ends, [[1, 320, 88, 'k1'], [2.2, 320, 120, 'k2'], [3.4, 312, 166]]]] },
  3: { title: 'Connect Gmail', label: 'On Google’s pages: tap Review permissions, then Advanced, then Go to RuPeace bank emails; tick Select all, then tap Continue', still: 2, pages: [
    [2.2, bar(SC) + `<div class="lt"><div class="cd">${words('RuPeace bank emails <em>(Unverified)</em>', 16, 14)}${line(16, 48, 180)}${line(16, 62, 120)}${words('CANCEL', 22, 104, 'c')}<span class="r">REVIEW PERMISSIONS</span></div></div>`, [[1.4, 279, 160]]],
    [2.2, warn('Advanced'), [[1.4, 96, 166]]],
    [2.6, bar(AC) + `<div class="red">${line(22, 18, 230)}${line(22, 32, 170)}<u>Go to RuPeace bank emails (unsafe)</u></div><span class="safe">Back to safety</span>`, [[1.6, 274, 107]]],
    [3.6, bar(AC) + tick('k1', 22, 42) + words('Select all', 46, 41, 'm') + [230, 205, 220, 190].map((w, i) => line(22, 76 + i * 18, w) + tick('k1', 313, 71 + i * 18)).join('') + ends, [[1.1, 30, 50, 'k1'], [2.5, 312, 166]]]] },
  g: { label: 'In the Gmail app: tap the menu at the top left, scroll down, then tap RuPeace', still: 1, pages: [
    [2.4, inbox('', 58), [[1.5, 32, 28]]],
    [4.4, inbox('', 58) + '<div class="dim"></div><div class="dr"><div class="mv">' + words('Gmail', 20, 14, 'h') + [96, 120, 84, 110, 72, 104, 90].map((w, i) => `<b class="ic" style="top:${54 + i * 32}px"></b>` + line(54, 59 + i * 32, w)).join('') + '<b class="ic tg" style="top:278px"></b>' + words('RuPeace', 54, 276, 'm') + '<b class="ic" style="top:310px"></b>' + line(54, 315, 88) + '</div></div>', [[3.3, 130, 124]], [1, 2, 160]],
    [2.6, inbox('RuPeace', 78), []]] } };
const FCSS = `
.clip .f { background: var(--gp); color: var(--gi); --gp: #fff; --gi: #1f1f1f; --gl: #e3e5e8; --gb: #0b57d0; --gt: #fff; --go: #747775; --gr: #b3261e; --gm: #d98f8a; box-shadow: inset 0 0 0 1px var(--border); }
@media (prefers-color-scheme: dark) { .clip .f { --gp: #0e0e0e; --gi: #e3e3e3; --gl: #3a3c3f; --gb: #a8c7fa; --gt: #062e6f; --go: #8e918f; --gr: #8c1d18; --gm: #b3524c; } }
.clip .f .s { position: absolute; inset: 0; background: var(--gp); font: 400 11px/1.4 Roboto, Arial, sans-serif; opacity: 0; }
.clip .f .s span, .clip .f .l, .clip .f .k, .clip .f .k b, .clip .f u, .clip .f .cd, .clip .f .red, .clip .f .lt { position: absolute; white-space: nowrap; }
.clip .f .l { height: 6px; border-radius: 3px; background: var(--gl); }
.clip .f .h { font-size: 20px; line-height: 1.25; } .clip .f .m { font-size: 12.5px; } .clip .f .a { font-size: 12.5px; font-weight: 500; color: var(--gb); }
.clip .f .safe { right: 20px; top: 148px; width: 112px; height: 32px; border-radius: 16px; background: var(--gb); color: var(--gt); font-size: 12px; font-weight: 500; line-height: 32px; text-align: center; }
.clip .f .o { top: 152px; width: 146px; height: 28px; border-radius: 14px; box-shadow: inset 0 0 0 1px var(--go); color: var(--gb); line-height: 28px; text-align: center; }
.clip .f .k { width: 15px; height: 15px; border-radius: 3px; box-shadow: inset 0 0 0 1.5px var(--go); } .clip .f .k b { inset: 0; border-radius: 3px; background: var(--gb); color: var(--gt); font: 700 11px/15px Roboto, Arial, sans-serif; text-align: center; opacity: 0; }
.clip .f .red { left: 18px; right: 18px; top: 44px; height: 90px; border-radius: 9px; background: var(--gr); color: #fff; } .clip .f .red .l { background: var(--gm); } .clip .f u { left: 22px; top: 54px; font-size: 12px; font-weight: 500; }
.clip .f .lt { inset: 28px 0 0; background: #f4f4f4; } .clip .f .cd { left: 66px; top: 14px; width: 220px; height: 140px; background: #fff; color: #1f1f1f; box-shadow: 0 1px 4px rgba(0,0,0,.35); } .clip .f .cd .l { background: #e3e5e8; } .clip .f em { font-style: normal; color: #d93025; }
.clip .f .c { font-size: 9px; font-weight: 500; color: #1a73e8; } .clip .f .r { right: 14px; top: 97px; width: 122px; height: 26px; background: #4285f4; color: #fff; font-size: 9px; font-weight: 500; line-height: 26px; text-align: center; }
:root[data-theme="light"] .clip .f { --gp: #fff; --gi: #1f1f1f; --gl: #e3e5e8; } :root[data-theme="dark"] .clip .f { --gp: #0e0e0e; --gi: #e3e3e3; --gl: #3a3c3f; }
.clip .f .sr { position: absolute; left: 12px; right: 12px; top: 10px; height: 36px; border-radius: 18px; background: color-mix(in srgb, var(--gl) 60%, var(--gp)); } .clip .f .sr i { position: relative; display: block; left: 13px; top: 11px; width: 15px; height: 2px; margin-bottom: 4px; border-radius: 1px; background: var(--gi); }
.clip .f .q2 { font-size: 12.5px; opacity: .7; } .clip .f .av { position: absolute; left: 16px; width: 28px; height: 28px; border-radius: 50%; background: var(--gl); }
.clip .f .s { border-radius: 18px; overflow: hidden; } .clip .f .dim { position: absolute; inset: 0; border-radius: 18px; background: rgba(0,0,0,.45); } .clip .f .dr { position: absolute; inset: 0 auto 0 0; width: 236px; border-radius: 18px 0 0 18px; overflow: hidden; background: var(--gp); } .clip .f .mv { position: absolute; inset: 0; } .clip .f .dr .h { font-size: 17px; }
.clip .f .ic { position: absolute; left: 20px; width: 17px; height: 17px; border-radius: 5px; background: var(--gl); } .clip .f .tg { background: var(--step); }
.clip .f .tip, .clip .f .rip { opacity: 0; } .clip .f .tip { box-shadow: inset 0 0 0 2px var(--step), 0 2px 8px rgba(0,0,0,.18); }
.clip .f::after { content: ""; position: absolute; inset: 0; border-radius: 18px; box-shadow: inset 0 0 0 1px var(--border); z-index: 4; }`;
const TITLE = .9;                                                        // the title is gone within a second; a clip without one stands under a pop-up's own title
function film(step, f) {
  const intro = f.title ? TITLE : 0, all = intro + f.pages.reduce((n, p) => n + p[0], 0), at = s => (s / all * 100).toFixed(2) + '%', kf = (n, list) => `@keyframes c${step}-${n} { ${list.map(([s, c]) => s.map(at).join(', ') + ' { ' + c + ' }').join(' ')} }\n`;
  let t = intro, html = '', dots = '', css = FCSS.replace(/\.f\b/g, '.f' + step), still = '', roof = '';
  f.pages.forEach(([long, page, taps, roll], i) => {
    const end = t + long, last = i === f.pages.length - 1;
    css += kf('s' + i, [...(i ? [[[0, t - .15], 'opacity: 0;'], [[t + .1], 'opacity: 1;']] : [[[0], 'opacity: 1;']]), ...(last ? (intro ? [[[all], 'opacity: 1;']] : [[[all - .3], 'opacity: 1;'], [[all], 'opacity: 0;']]) : i || intro ? [[[end], 'opacity: 1;'], [[end + .15, all], 'opacity: 0;']] : [[[end], 'opacity: 1;'], [[end + .15, all - .4], 'opacity: 0;'], [[all - .3, all], 'opacity: 1;']])]) + `.clip .f${step} .s${i} { animation-name: c${step}-s${i}; }\n`;
    html += `<div class="s s${i}">${page}</div>`;
    if (roll) {                                                          // the page moves up under a finger
      const [a, b, far] = roll, up = `translateY(-${far}px)`;
      css += kf('mv', [[[0, t + a], 'transform: none;'], [[t + b, all], `transform: ${up};`]]) + kf('fg', [[[0, t + a - .5], 'transform: none; opacity: 0;'], [[t + a - .2, t + a], 'transform: none; opacity: 1;'], [[t + b], 'transform: translateY(-110px); opacity: 1;'], [[t + b + .3, all], 'transform: translateY(-110px); opacity: 0;']]) + `.clip .f${step} .mv { animation-name: c${step}-mv; } .clip .f${step} .fg { animation-name: c${step}-fg; }\n`;
      dots += '<b class="tip fg" style="left:150px;top:160px"></b>'; roof = `.clip .f${step} .mv { transform: ${up}; } `;
    }
    taps.forEach(([s, x, y, shows], j) => {
      const n = i + '' + j, hit = t + s;
      css += kf('t' + n, [[[0, hit - .75], 'transform: translate(26px,34px); opacity: 0;'], [[hit - .6], 'opacity: 1;'], [[hit - .15], 'transform: none; opacity: 1;'], [[hit], 'transform: scale(.78); opacity: 1;'], [[hit + .15], 'transform: none; opacity: 1;'], [[hit + .4, all], 'transform: none; opacity: 0;']]) +
        kf('r' + n, [[[0, hit], 'transform: scale(.8); opacity: 0;'], [[hit + .03], 'opacity: .8;'], [[hit + .5, all], 'transform: scale(2); opacity: 0;']]) + `.clip .f${step} .t${n} { animation-name: c${step}-t${n}; } .clip .f${step} .r${n} { animation-name: c${step}-r${n}; }\n`;
      if (shows) css += kf(shows, [[[0, hit], 'opacity: 0;'], [[hit + .15, all], 'opacity: 1;']]) + `.clip .f${step} .s${i} .${shows} { animation-name: c${step}-${shows}; }\n`;
      dots += `<b class="rip r${n}" style="left:${x}px;top:${y}px"></b><b class="tip t${n}" style="left:${x}px;top:${y}px"></b>`;
      if (i === f.still) still += `.clip .f${step} .t${n}, `;
    });
    t = end;
  });
  css += (intro ? kf('top', [[[0, TITLE], 'opacity: 1;'], [[TITLE + .25, all - .3], 'opacity: 0;'], [[all], 'opacity: 1;']]) + `.clip .f${step} .top { animation-name: c${step}-top; }` : '') + `
@media (prefers-reduced-motion: reduce) { .clip .f${step} * { animation: none; } .clip .f${step} .top { opacity: 0; } ${still}.clip .f${step} .s${f.still} { opacity: 1; } ${roof}}`;
  return { label: f.label, css, html: `<div class="stage f${step}" style="--t:${all.toFixed(2)}s">${html}${dots}${f.title ? `<div class="top"><i>${step}</i>${f.title}</div>` : ''}</div>` };
}
root.RPGmailClip = function (step) {
  const clip = step === 2 ? { label: LABEL, html: HTML, css: '' } : film(step, FILMS[step]);
  const d = root.document, el = d.createElement('div');
  if (!d.getElementById('clip-css')) { const c = d.createElement('style'); c.id = 'clip-css'; c.textContent = CSS; d.head.appendChild(c); }
  if (clip.css && !d.getElementById('clip-css' + step)) { const c = d.createElement('style'); c.id = 'clip-css' + step; c.textContent = clip.css; d.head.appendChild(c); }
  el.className = 'clip'; el.setAttribute('role', 'img'); el.setAttribute('aria-label', clip.label); el.innerHTML = clip.html;
  const fit = () => { if (el.clientWidth) el.firstElementChild.style.zoom = el.clientWidth / 352; };      // drawn 352 wide
  if (root.ResizeObserver) new root.ResizeObserver(fit).observe(el); else root.requestAnimationFrame(fit);
  return el;
};
})(window);
