/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — the Gold look (owner's picks, Dec 2026: docs/gold/decisions.md). Only the look: the turning coin, the curtain
   over one card, the black card sheet and the gold +. Who sees it is core/gold.js, where it goes core/gold-locks.js.
   Switch: 'goldlook'. Every movement stands still when the phone's animations are off.
     App.goldLook.coin(px, back, both)  the 3D coin, one turn in 4 s. back: '' ₹ on both sides, 'me' one person, 'fam' the family;
                                  both: that picture in front too, where a plan is offered or had (owner, 31 Dec 2026)
     App.goldLook.change(from, to)  today's plan's coin, three arrows, the new plan's coin ('me', 'fam')
     App.goldLook.curtain(card, after, line1, line2, topic)   the card's body after its heading goes under a gold curtain. The
                                  card keeps its size; every digit under it is really gone (•), not only blurred
     App.goldLook.btn(text, topic, cls) a metal button; a tap on anything with data-gld opens the Gold sheet for that topic
     App.goldLook.sheet(html, cls)      the black sheet; App.goldLook.card({who, plan, right, gift}) the black card on it
     App.goldLook.plus(on, topic)       the + in the bottom bar, gold with a slow shine */
(function () {
'use strict';
const App = window.App, esc = App.esc;
const F = 'var(--font)';
const CSS = `
.gld-metal{background:linear-gradient(115deg,#7a5a14 0%,#e9c45a 18%,#fff3c4 32%,#d9a93c 48%,#8f6a1c 62%,#f2d27a 80%,#fff0b0 100%);color:#3b2905}
.gld-text{background:linear-gradient(100deg,#f7e3a0 0%,#fff8dc 30%,#e8bd52 55%,#fbe7a6 80%,#d6a640 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
.gc3{display:inline-block;flex:none;position:relative;perspective:500px;width:var(--s);height:var(--s)}
.gc3:before{content:"";position:absolute;inset:-45%;border-radius:50%;background:radial-gradient(circle,rgba(246,215,122,.42) 0%,rgba(232,186,72,.22) 38%,transparent 68%);pointer-events:none}
.gc3.tiny:before{display:none}
.gc3 .sp{position:absolute;inset:0;transform-style:preserve-3d;animation:gcspin 4s linear infinite}
.gc3 .fc,.gc3 .ed{position:absolute;inset:0;border-radius:50%}
.gc3 .fc{display:grid;place-items:center;backface-visibility:hidden;-webkit-backface-visibility:hidden;background:radial-gradient(circle at 32% 28%,#fff6cf 0%,#f3d276 28%,#c8942c 62%,#8a6215 100%)}
.gc3 .fc b{font:900 calc(var(--s)*.5)/1 system-ui;color:#5a3d06;text-shadow:0 1px 0 rgba(255,246,200,.8)}
.gc3 .fc svg{width:auto;height:56%;filter:drop-shadow(0 1px 0 rgba(255,246,200,.8));fill:#5a3d06;stroke:none}
.gc3 .ed{background:linear-gradient(180deg,#a87a22,#e2b552 50%,#94691a)}
.gc3 .rim{position:absolute;top:0;bottom:0;left:50%;border-radius:999px;transform:rotateY(90deg);background:linear-gradient(180deg,#9a6e1c 0%,#f3d27a 30%,#fff0b8 48%,#e0b04a 62%,#8a6215 100%)}
@keyframes gcspin{from{transform:rotateY(0)}to{transform:rotateY(360deg)}}
.gld-btn{flex:none;border:0;border-radius:999px;padding:9px 13px;font:800 13px/1 ${F};box-shadow:0 3px 10px rgba(232,186,72,.35),0 0 0 1px rgba(255,245,200,.6) inset;cursor:pointer}
.gld-btn:active{transform:scale(.96)}
.gld-card{position:relative;overflow:hidden}
.gld-wrap{position:relative}
.gld-in{filter:blur(3px);opacity:.6;pointer-events:none;user-select:none}
.gld-ov{position:absolute;inset:-6px -16px -14px;display:flex;align-items:center;justify-content:center;gap:12px;padding:0 16px;cursor:pointer;border:0;text-align:left;background:none;width:calc(100% + 32px);font:inherit}
.gld-ov:before{content:"";position:absolute;inset:-16px 0 -60px;background:linear-gradient(180deg,rgba(21,18,10,0) 0,rgba(21,18,10,.55) 30px,rgba(21,18,10,.88) 62px,rgba(22,19,11,.96));-webkit-mask:linear-gradient(180deg,transparent 0,#000 46px);mask:linear-gradient(180deg,transparent 0,#000 46px)}
.gld-ov:after{content:"";position:absolute;inset:0;background:radial-gradient(70% 90% at 50% 60%,rgba(246,215,122,.20),transparent 70%)}
.gld-wrap.low .gld-ov:before{inset:-6px 0 -60px;background:rgba(21,18,10,.95);-webkit-mask:linear-gradient(180deg,transparent 0,#000 12px);mask:linear-gradient(180deg,transparent 0,#000 12px)} .gld-wrap.low .gld-in{opacity:0}
.gld-ov>*{position:relative;z-index:1}
.gld-ov .t{flex:1;min-width:0}
.gld-ov .t b{display:block;font:800 15.5px/1.25 ${F}}
.gld-ov .t small{display:block;margin-top:2px;color:#c8bfa6;font-size:12.5px;line-height:1.35}
.gld-veil{position:absolute;top:0;bottom:0;right:-3px;overflow:hidden;border:0;padding:0;cursor:pointer;background:linear-gradient(90deg,rgba(18,17,13,.55),rgba(18,17,13,.82));-webkit-mask:linear-gradient(90deg,transparent 0,#000 40px);mask:linear-gradient(90deg,transparent 0,#000 40px);backdrop-filter:blur(7px) saturate(.6);-webkit-backdrop-filter:blur(7px) saturate(.6);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;font:800 13.5px/1.25 ${F}}
.gld-veil:before{content:"";position:absolute;width:170px;height:170px;border-radius:50%;background:radial-gradient(circle,rgba(246,215,122,.22),transparent 65%)}
.gld-veil>*{position:relative}
.gld-all{position:relative;overflow:hidden}
.gld-more{backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);position:absolute;left:-30px;right:-30px;bottom:-30px;border:0;cursor:pointer;background:linear-gradient(180deg,rgba(21,18,10,0) 0,rgba(21,18,10,.8) 46px,rgba(21,18,10,.95) 110px);display:flex;flex-direction:column;align-items:center;padding:58px 50px 50px;text-align:center;font:inherit;-webkit-mask:linear-gradient(180deg,transparent 0,#000 46px);mask:linear-gradient(180deg,transparent 0,#000 46px)}
.gld-more:before{content:"";position:absolute;inset:0;background:radial-gradient(80% 60% at 50% 20%,rgba(246,215,122,.22),transparent 70%)}
.gld-more>*{position:relative}
.gld-more em{font:700 11px/1 ${F};letter-spacing:.24em;color:#d9b75c;margin:14px 0 8px;padding-left:.24em}
.gld-more strong{font:800 22px/1.2 ${F};margin-bottom:6px}
.gld-more p{margin:0 0 16px;color:#c8bfa6;font-size:14px;line-height:1.45}
.gld-big{display:block;width:100%;border:0;border-radius:16px;height:50px;padding:0 10px;font:800 15px/1.15 ${F};text-align:center;cursor:pointer;box-shadow:0 8px 24px rgba(232,186,72,.3)}
.gld-big:active{transform:scale(.985)} .gld-big:disabled{opacity:.6}
.gld-row{display:flex;align-items:center;gap:12px;width:100%;min-height:54px;padding:11px 14px 11px 16px;border-radius:18px;border:1px solid rgba(246,215,122,.5);background:linear-gradient(125deg,#1e1c17,#0d0d0c 55%,#1c1a14);text-align:left;font:inherit;cursor:pointer;color:#efe6cc}
.gld-row .t{flex:1;min-width:0} .gld-row .t b{display:block;font:800 15.5px/1.2 ${F}} .gld-row .t small{display:block;color:#c8bfa6;font-size:12.5px;line-height:1.35;margin-top:2px}
.bnav .bnav-add.gld-plus:not(.x){color:#3b2905;background:radial-gradient(circle at 32% 28%,#fff6cf 0%,#f3d276 28%,#c8942c 62%,#8a6215 100%);box-shadow:0 0 0 2px rgba(255,245,200,.7) inset,0 0 0 5px var(--page),0 6px 20px rgba(232,186,72,.45);overflow:hidden}
.bnav .bnav-add.gld-plus svg{position:relative;z-index:1}
.bnav .bnav-add.gld-plus:not(.x):before{content:"";position:absolute;top:-25%;bottom:-25%;width:38%;left:-45%;transform:skewX(-22deg);background:linear-gradient(90deg,transparent,rgba(255,252,235,.9),transparent);animation:gshine 4s linear infinite}
.bnav .bnav-add.gld-plus{position:relative}
@keyframes gshine{0%{left:-45%}100%{left:110%}}
.ap-i{position:relative} .ap-i .gc3{position:absolute;right:-5px;bottom:-5px}
dialog.bsheet.gld-s{--surface:#0c0c0c;--muted:#b9b099;--ink:#efe6cc;background:linear-gradient(180deg,#151515,#0c0c0c);color:#efe6cc;border-color:rgba(246,215,122,.5);box-shadow:0 -20px 50px -20px rgba(0,0,0,.6),0 80px 0 0 #0c0c0c}
.gld-s .bs-grab{background:#3a3a3a} .gld-s .bs-head h2{font-size:min(18px,4.9vw);background:linear-gradient(100deg,#f7e3a0 0%,#fff8dc 30%,#e8bd52 55%,#fbe7a6 80%,#d6a640 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
dialog.bsheet.gld-s .hi-i .i-mk{color:#d8bd72} :is(dialog.bsheet.gld-s,.pss-givegold) .hi-i[aria-expanded="true"] .i-mk{color:#2b1e04} :is(dialog.bsheet.gld-s,.pss-givegold) .hi-i[aria-expanded="true"] .i-mk .r{fill:#f0cd6b;stroke:#f0cd6b}
dialog.bsheet.gld-s:not(.qa3) .bs-body>.qa-foot .btn{border:0;font-weight:800;font-size:min(15px,4.1vw);white-space:nowrap} .gld-s .qa-foot .gld-metal{color:#3b2905;box-shadow:0 6px 18px rgba(232,186,72,.28)} .gld-s .qa-foot .gld-line{background:none;color:#e6dcc0;font-weight:700;box-shadow:0 0 0 1px #3a3528 inset} .gld-s .qa-foot .btn:disabled{opacity:.6} .gld-s .qa-err{color:#ff9d9d;text-align:center}
.gld-bc{position:relative;height:178px;flex:none;border-radius:18px;padding:16px 18px;overflow:hidden;background:linear-gradient(125deg,#1e1c17 0%,#0d0d0c 45%,#1c1a14 100%);box-shadow:0 4px 12px rgba(0,0,0,.5),0 0 0 1px rgba(246,215,122,.55) inset;box-sizing:border-box}
.gld-bc.dim{opacity:.55}
.gld-bc:before{content:"";position:absolute;inset:0;background:linear-gradient(115deg,transparent 35%,rgba(255,236,170,.16) 48%,transparent 60%)}
.gld-bc>i{position:absolute;border-radius:50%;border:1px solid rgba(246,215,122,.16);right:-30px;bottom:-40px;width:170px;height:170px} .gld-bc>i+i{right:-10px;bottom:-20px;width:120px;height:120px}
.gld-bc .r1{display:flex;align-items:center;justify-content:space-between;position:relative} .gld-bc .r1 .gld-text{font:900 15px/1 ${F};letter-spacing:.2em}
.gld-bc .tag{margin-left:auto;margin-right:12px;font:800 10.5px/1 ${F};letter-spacing:.16em;padding:5px 7px 5px 9px;border-radius:999px}
.gld-bc .chip{width:40px;height:30px;border-radius:6px;margin:22px 0 18px;opacity:.9;position:relative}
.gld-bc .who{position:relative;font:600 13px/1 ui-monospace,monospace;letter-spacing:.18em;color:#cdbb85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gld-bc .r2{position:relative;display:flex;justify-content:space-between;margin-top:10px;font:700 11px/1 ${F};letter-spacing:.14em;color:#8f8366}
.gld-p{text-align:center;text-wrap:balance;color:#b9b099;font-size:min(14.5px,3.7vw);line-height:1.45;margin:0} .gld-p.lit{color:#e6dcc0;font-size:15px}
.gld-small{text-align:center;color:#9a907a;font-size:13px;line-height:1.4;margin:-10px 0 0}
.gld-ticks{padding:0;margin:-5px 0;list-style:none} .gld-ticks li{display:flex;align-items:center;gap:10px;padding:5px 0;color:#e6dcc0;font-size:min(14.5px,3.8vw);line-height:1.35} .gld-ticks li:before{content:"✓";color:#e9c45a;font-weight:900}
.gld-plans{display:flex;gap:8px} .gld-plans button{flex:1;border:0;text-align:left;border-radius:14px;padding:11px 12px;cursor:pointer;background:none;color:#e9dcb5;box-shadow:0 0 0 1px #3a3528 inset;font:inherit}
.gld-plans b{display:block;font:800 14px/1.25 ${F}} .gld-plans span{display:block;margin-top:2px;font-size:12.5px;color:#9a907a}
.gld-plans button[aria-pressed="true"]{box-shadow:0 0 0 1.5px #e9c45a inset;background:rgba(246,215,122,.08);color:#f6e3a6} .gld-plans button[aria-pressed="true"] span{color:#cdb77a}
.gld-link{align-self:center;border:0;background:none;font:600 13.5px/1.2 ${F};color:#d9cfb3;padding:6px 10px;margin:-6px 0;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.gld-foot{text-align:center;color:#a79d84;font-size:min(12.5px,3.4vw);margin:-4px 0 0}
.gld-mid{display:flex;justify-content:center;align-items:center;gap:20px;margin:2px 0 0} .gld-mid>.gc3:first-child{opacity:.75}
.gld-to{display:flex;gap:3px} .gld-to svg{display:block;fill:none;stroke:#f0cd6b;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;opacity:.28;animation:gldto 1.6s ease-in-out infinite} .gld-to svg:nth-child(2){animation-delay:.26s} .gld-to svg:nth-child(3){animation-delay:.52s}
@keyframes gldto{0%,55%,100%{opacity:.28}27%{opacity:1}}
 .gld-s .bs-body:has(>.gld-mid){margin-top:-30px!important;padding-top:34px}   /* room above the coin for its glow: the body cuts what sticks out */
.gld-qs{padding:0;margin:0;list-style:none} .gld-qs li{display:flex;gap:12px;align-items:flex-start;padding:10px 0;border-top:1px solid #26231c;color:#e6dcc0;font-size:15px;line-height:1.4} .gld-qs li:first-child{border-top:0;padding-top:0} .gld-qs li:last-child{padding-bottom:0}
.gld-qs i{flex:none;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:rgba(246,215,122,.1);box-shadow:0 0 0 1px rgba(246,215,122,.35) inset;color:#f3d27a;font:800 14px/1 ${F}} .gld-qs span{padding-top:4px}
.ac-act i.gld-c{background:none;box-shadow:none;border:0;display:grid;place-items:center;overflow:visible}
.ac-act .gld-text{font-weight:800} [data-theme="light"] .ac-act .gld-text{background:none;color:#8a5d12}
@media (max-width:379px){.gld-row.fix{flex-wrap:wrap;gap:10px 12px;padding:12px 14px} .gld-row.fix .t b{font-size:14px;letter-spacing:-.01em} .gld-row.fix .t *{text-wrap:balance} .gld-row.fix .gld-btn{width:100%;text-align:center;padding:12px}}
@media (max-width:359px){dialog.bsheet.gld-s:not(.qa3) .bs-body>.qa-foot .btn{padding:0 9px} .gld-bc .r1 .gld-text{font-size:13px;letter-spacing:.16em}}
@media (max-height:700px){.gld-bc{height:150px} .gld-bc .chip{margin:12px 0 12px}}
@media (prefers-reduced-motion:reduce){.gld-to svg{animation:none!important;opacity:1}.gc3 .sp,.bnav .bnav-add.gld-plus:before{animation:none!important}.bnav .bnav-add.gld-plus:before{display:none}}
`;
const on = () => !App.features || App.features.on('goldlook');
if (!document.getElementById('gld-css')) { const s = document.createElement('style'); s.id = 'gld-css'; s.textContent = CSS; document.head.appendChild(s); }

const BACK = {
  me: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7.4" r="4.3"/><path d="M3.4 21.4c0-5 3.9-8.4 8.6-8.4s8.6 3.4 8.6 8.4z"/></svg>',
  fam: '<svg viewBox="0 0 32 24" aria-hidden="true"><circle cx="8.6" cy="6" r="3.8"/><path d="M1.4 21c0-4.8 3.2-8 7.2-8s7.2 3.2 7.2 8z"/><circle cx="23.4" cy="6" r="3.8"/><path d="M16.2 21c0-4.8 3.2-8 7.2-8s7.2 3.2 7.2 8z"/><g style="stroke:#e9c664;stroke-width:1.4"><circle cx="16" cy="12.6" r="3.1"/><path d="M10.2 23.7c0-3.8 2.6-6.3 5.8-6.3s5.8 2.5 5.8 6.3z"/></g></svg>',
};
const coin = (s, back, both) => {   // both: the plan's picture on both sides, for a coin that says which plan (change)
  const T = Math.max(2, s * 0.075), N = s < 24 ? 4 : Math.max(6, Math.round(T * 3)), z = v => 'transform:translateZ(' + v.toFixed(2) + 'px)', ru = '<b>₹</b>';
  let e = ''; for (let i = 0; i <= N; i++) e += '<span class="ed" style="' + z(-T / 2 + T * i / N) + '"></span>';
  return '<span class="gc3' + (s < 24 ? ' tiny' : '') + '" style="--s:' + s + 'px" aria-hidden="true"><span class="sp">' + e +
    '<span class="rim" style="width:' + T.toFixed(2) + 'px;margin-left:-' + (T / 2).toFixed(2) + 'px"></span>' +
    '<span class="fc" style="' + z(T / 2) + '">' + (both && BACK[back] || ru) + '</span><span class="fc" style="transform:rotateY(180deg) translateZ(' + (T / 2).toFixed(2) + 'px)">' + (BACK[back] || ru) + '</span></span></span>';
};
/* one plan becoming another (owner, 31 Dec 2026: "B, two coins"): today's coin smaller and dimmer, three arrows lighting up one after another, the new coin big */
const ARROW = '<svg width="9" height="16" viewBox="0 0 9 16"><path d="M1.5 1.5 7.5 8l-6 6.5"/></svg>';
const change = (from, to) => '<div class="gld-mid" aria-hidden="true">' + coin(40, from, true) + '<span class="gld-to">' + ARROW.repeat(3) + '</span>' + coin(52, to, true) + '</div>';
const btn = (text, topic, cls) => '<button type="button" class="' + (cls || 'gld-btn') + ' gld-metal" data-gld="' + esc(topic || '') + '">' + esc(text) + '</button>';

/* every digit out: text, chart labels, tooltips and what a screen reader would say */
const mask = el => {
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) if (/\d/.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(/\d/g, '•');
  el.querySelectorAll('[aria-label],[title]').forEach(x => { x.removeAttribute('aria-label'); x.removeAttribute('title'); });
};
/** hides what is in el for good, also what is drawn into it later (charts) */
const hide = el => {
  el.classList.add('gld-in'); el.setAttribute('aria-hidden', 'true'); el.inert = true; mask(el);
  new MutationObserver(() => mask(el)).observe(el, { childList: true, subtree: true, characterData: true });
};
const curtain = (card, after, l1, l2, topic) => {
  if (!on() || !card || card.classList.contains('gld-card')) return;
  const wrap = document.createElement('div'), inn = document.createElement('div');
  wrap.className = 'gld-wrap';
  let x = after ? after.nextSibling : card.firstChild;
  while (x) { const nx = x.nextSibling; inn.appendChild(x); x = nx; }
  hide(inn); wrap.appendChild(inn);
  wrap.insertAdjacentHTML('beforeend', '<div class="gld-ov" role="button" tabindex="0" data-gld="' + esc(topic || '') + '" aria-label="' + esc(l1 + '. ' + l2 + ' Try free') + '">' + coin(38) +
    '<span class="t"><b class="gld-text">' + esc(l1) + '</b><small>' + esc(l2) + '</small></span><span class="gld-btn gld-metal">Try free</span></div>');
  card.appendChild(wrap); card.classList.add('gld-card');
  requestAnimationFrame(() => { if (wrap.offsetHeight && wrap.offsetHeight < 120) wrap.classList.add('low'); });   // no room to fade: its first line would lie in the fade
};

const card = o => '<div class="gld-bc' + (o.dim ? ' dim' : '') + '"><i></i><i></i><div class="r1"><span class="gld-text">RUPEACE GOLD</span>' + (o.gift ? '<span class="tag gld-metal">GIFT</span>' : '') + coin(30, /family/i.test(o.plan) ? 'fam' : /one/i.test(o.plan) ? 'me' : '', true) + '</div>' +
  '<div class="chip gld-metal"></div><div class="who">' + esc(String(o.who || '').toUpperCase()) + '</div><div class="r2"><span>' + esc(String(o.plan || '').toUpperCase()) + '</span><span>' + esc(String(o.right || '').toUpperCase()) + '</span></div></div>';
const sheet = (title, html, o) => App.bsheet(Object.assign({ title, cls: 'gld-s', focus: false, body: html }, o));

const plus = (is, topic) => {
  const b = document.querySelector('[data-bnav-add]'); if (!b) return;
  const g = !!is && on(); b.classList.toggle('gld-plus', g);
  if (g) b.dataset.gldplus = topic || ''; else delete b.dataset.gldplus;
};

/* a tap on anything gold opens the Gold sheet, and nothing under it (a whole card may be a link) */
const open = e => { const t = e.target.closest && e.target.closest('[data-gld]'); if (!t) return false; e.preventDefault(); e.stopPropagation(); if (App.gold && App.gold.offer) App.gold.offer(t.dataset.gld); return true; };
document.addEventListener('click', open, true);
document.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') open(e); }, true);

App.goldLook = { on, coin, change, btn, hide, mask, curtain, card, sheet, plus };
})();
