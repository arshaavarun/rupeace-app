/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — the look of the app 2.x sign-in (the teal hero card), the PIN pad and making this phone's PIN.
   Part of the link to Google, after bridge.js; bridge-lock.js and bridge-signin.js draw with it. */
(function () {
'use strict';
const B = window.App && App.br;
if (!B) return;                                // not in the app: bridge.js showed the download page
const { LKEY } = B;

/* ================= the new way: sign in with Google, a family file in Drive, a PIN and fingerprint =================
   First time on a phone: Continue with Google -> Google's OK for a RuPeace file in Drive -> the family file this
   account already has (a reinstall), or an invite left for this account ("Join X?"), or Start a new family / Join with
   a family code -> a PIN for this phone ->
   fingerprint or face, if the phone has it. After that, opening the app asks for the fingerprint (or the PIN), and
   again when it comes back after a few minutes away.
   Look ("hero card"): a teal hero on top (under the status bar too) with the RuPeace mark or the step's picture, and
   a calm card below with the words and the buttons. One frame for every step: the hero grows or shrinks and the card's
   content slides, so the steps feel like one flow. */
const G_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.8z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9h-4v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.4 14.4a7.2 7.2 0 0 1 0-4.7V6.6h-4a12 12 0 0 0 0 10.8l4-3z"/><path fill="#EA4335" d="M12 4.8c1.7 0 3.3.6 4.5 1.8l3.4-3.4A12 12 0 0 0 1.4 6.6l4 3.1C6.3 6.9 8.9 4.8 12 4.8z"/></svg>';
const SVG = p => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
const HICON = {
  rupee: '<span class="hx-r">₹</span>',
  family: SVG('<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.4"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M14.5 15.5A4 4 0 0 1 21 19"/>'),
  key: SVG('<circle cx="8" cy="15" r="4"/><path d="m11 12 8-8M16 7l2 2M14 9l2 2"/>'),
  lock: SVG('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  fp: SVG('<path d="M12 11v3a8 8 0 0 1-1.5 4.7M8.5 12a3.5 3.5 0 0 1 7 0v2a12 12 0 0 1-.7 4M5.6 15a7 7 0 0 1-.1-3 6.5 6.5 0 0 1 13 0v1.5M7 5.5A9 9 0 0 1 17 5.5M18.5 18a14 14 0 0 0 .5-3"/>'),
  drive: SVG('<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2h7.5A2.5 2.5 0 0 1 21 9.5v8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/><circle cx="11.5" cy="13" r="2.6"/><path d="m13.4 14.9 2.1 2.1"/>'),   // looking in a folder (no Drive logo)
  bolt: SVG('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'),
  plus: SVG('<path d="M12 5v14M5 12h14"/>'),
  phone: SVG('<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>'),
  again: SVG('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 5v6h-6"/>'),
  coin: SVG('<circle cx="12" cy="12" r="9"/><path d="M9 8h6M9 11h6M13 8c2 0 2 6-4 6l5 4"/>'),
};
/* a short reason with its picture, and a choice drawn as a card (layout 3) */
const feat = (ic, title, line) => '<div class="hx-feat"><i>' + HICON[ic] + '</i><div><b>' + title + '</b><span>' + line + '</span></div></div>';
const choice = (attr, ic, title, line, main) => '<button type="button" class="hx-opt' + (main ? ' main' : '') + '" ' + attr + '><i>' + HICON[ic] + '</i><span class="hx-ot"><b>' + title + '</b><span>' + line + '</span></span><span class="hx-go" aria-hidden="true">›</span></button>';
/* a step's title; hint: what it is for, behind the (i) beside it (core.js App.hintBtn), as on every form */
const head = (title, hint, mid) => '<div class="hx-hd hi-f' + (mid ? ' mid' : '') + '"><p class="hx-t">' + title + '</p>' + (hint ? App.hintBtn(title) + '<div class="hint hi-src">' + hint + '</div>' : '') + '</div>';
/* the buttons, as in every pop-up: the main one on the right with the room that is left, the other only as wide as its words */
const foot = (main, other) => '<div class="hx-foot">' + (other || '') + main + '</div>';
const HERO_CSS = '<style id="rpHeroCss">' +
  '.hx{position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:var(--surface);color:var(--ink);font-family:var(--font,inherit);overflow:hidden auto}.hx::backdrop{background:transparent;backdrop-filter:none;-webkit-backdrop-filter:none}.hx:focus{outline:none}' +
  '.hx-hero{position:relative;flex:0 1 auto;min-height:136px;height:50%;background:radial-gradient(120% 90% at 18% 0%,#2dd4bf 0%,#0f9488 46%,#0b5f58 100%);overflow:hidden;transition:height .5s cubic-bezier(.3,1.15,.45,1)}' +
  // full: the phone's fingerprint prompt covers the lower half, so the logo, the app name, the family and the hint all sit high
  '.hx[data-h="full"] .hx-hero{height:62%}.hx[data-h="full"] .hx-coin{top:27%}.hx[data-h="full"] .hx-name.on{opacity:1}.hx[data-h="full"] .hx-name{top:43%;font-size:24px}' +
  '.hx-hsub{position:absolute;left:24px;right:24px;top:calc(43% + 38px);text-align:center;color:rgba(255,255,255,.92);font-size:15px;font-weight:600;line-height:1.45;white-space:pre-line;opacity:0;transition:opacity .3s}.hx-hsub.on{opacity:1}' +
  '.hx[data-h="tall"] .hx-hero{height:58%}.hx[data-h="mid"] .hx-hero{height:46%}.hx[data-h="low"] .hx-hero{height:36%}.hx[data-h="short"] .hx-hero{height:30%}' +
  '.hx-feats{display:flex;flex-direction:column;gap:12px;margin-top:4px}.hx-feat{display:flex;gap:12px;align-items:center}' +
  '.hx-feat i{flex:none;width:40px;height:40px;border-radius:13px;background:var(--pick-bg);color:var(--accent-fg);display:grid;place-items:center}.hx-feat i svg{width:21px;height:21px}' +
  '.hx-feat b{display:block;font-size:14.5px;font-weight:650}.hx-feat span{display:block;font-size:12.5px;color:var(--muted)}' +
  '.hx-opt{display:flex;align-items:center;gap:12px;width:100%;padding:14px;border-radius:18px;border:1.5px solid var(--chip-line);background:var(--surface-2);color:var(--ink);font:inherit;text-align:left;cursor:pointer;transition:transform .2s cubic-bezier(.3,1.4,.45,1),border-color .2s}' +
  '.hx-opt:active{transform:scale(.98)}.hx-opt.main{border-color:var(--accent);background:var(--pick-bg)}' +
  '.hx-opt i{flex:none;width:44px;height:44px;border-radius:14px;background:var(--pick-bg);color:var(--accent-fg);display:grid;place-items:center}.hx-opt.main i{background:var(--accent);color:#fff}.hx-opt i svg{width:22px;height:22px}' +
  '.hx-ot{flex:1;min-width:0}.hx-ot b{display:block;font-size:15.5px;font-weight:700}.hx-ot span{display:block;font-size:12.5px;color:var(--muted);margin-top:2px}.hx-go{color:var(--muted);font-size:22px}' +
  '.hx-blob{position:absolute;border-radius:50%;background:rgba(255,255,255,.12);transition:transform 1.2s cubic-bezier(.3,1.1,.45,1)}' +
  '.hx-b1{width:220px;height:220px;left:-70px;top:-90px}.hx-b2{width:130px;height:130px;right:-40px;top:30%}.hx-b3{width:90px;height:90px;left:30%;bottom:-40px;background:rgba(255,255,255,.08)}' +
  '.hx[data-h="short"] .hx-b2{transform:translate(-20px,-30px) scale(.8)}.hx[data-h="tall"] .hx-b1{transform:translate(10px,20px) scale(1.1)}' +
  '.hx-coin{position:absolute;left:50%;top:48%;transform:translate(-50%,-50%);width:84px;height:84px;border-radius:26px;background:rgba(255,255,255,.18);' +
  'backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);box-shadow:0 14px 34px rgba(0,0,0,.25),inset 0 0 0 1px rgba(255,255,255,.22);display:grid;place-items:center;color:#fff;transition:top .5s cubic-bezier(.3,1.15,.45,1),transform .45s cubic-bezier(.3,1.4,.45,1)}' +
  '.hx-coin svg{width:38px;height:38px}.hx-r{font:800 40px/1 var(--font,inherit)}' +
  '.hx-coin.swap{animation:hx-pop .45s cubic-bezier(.3,1.5,.45,1)}@keyframes hx-pop{0%{transform:translate(-50%,-50%) scale(.6);opacity:.2}}' +
  '.hx-name{position:absolute;left:0;right:0;top:72%;text-align:center;color:#fff;font-weight:750;font-size:19px;letter-spacing:-.01em;opacity:0;transition:opacity .3s}' +
  '.hx[data-h="tall"] .hx-name.on{opacity:1}' +
  '.hx-sheet{position:relative;flex:1 0 auto;margin-top:-26px;border-radius:26px 26px 0 0;background:var(--surface);padding:24px 22px calc(14px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:12px}' +
  '.hx-in{display:flex;flex-direction:column;gap:12px;flex:1;animation:hx-up .42s cubic-bezier(.3,1.2,.45,1)}@keyframes hx-up{from{opacity:0;transform:translateY(16px)}}' +
  '.hx-t em{font-style:normal;color:var(--accent-fg)}.hx-t{font-size:23px;font-weight:750;letter-spacing:-.02em;line-height:1.2;margin:0}.hx-s{color:var(--muted);font-size:14.5px;line-height:1.5;margin:0}' +
  '.hx-c{text-align:center}.hx-sp{flex:1;min-height:2px}.hx-hd{display:flex;align-items:center}.hx-hd.mid{justify-content:center}.hx-hd.mid+.hx-pins{margin-top:10px}.hx form{display:flex;flex-direction:column;gap:12px;flex:1;padding:0;margin:0}' +
  // the house rules' buttons: 50 tall, 16 round, letters of 15, 10 apart; and a line: its name on the left, what is typed on the right
  '.hx-foot{display:flex;gap:10px}.hx-foot .hx-btn{flex:1;width:auto;padding:0 12px}.hx-foot .hx-out{flex:none;padding:0 18px}@media (max-width:359px){.hx-foot .hx-btn{font-size:14px;padding:0 8px}.hx-foot .hx-out{padding:0 12px}}' +
  '.hx-line{display:flex;align-items:center;gap:10px;min-height:50px;font-size:14px;font-weight:500;color:var(--muted)}.hx-line label{flex:1 1 auto}.hx-line input{flex:0 1 62%;min-width:0;height:44px;border:1px solid color-mix(in srgb,var(--muted) 55%,transparent);border-radius:12px;background:var(--surface-2);color:var(--ink);font:650 15px/1.2 var(--font,inherit);text-align:right;padding:4px 10px;box-shadow:none;text-overflow:ellipsis}' +
  '.hx-line input::placeholder{color:var(--muted);font-weight:500}.hx-line input:focus{outline:none;background:var(--surface-2);border-color:var(--accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 20%,transparent)}' +   // the same line as in every form (core/phone-settings.js, .pss-row), but its box always shows: it is the one thing to do on the page (owner, 30 Dec 2026)
  '.hx-btn{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:50px;border-radius:16px;border:0;font:700 15px/1 var(--font,inherit);cursor:pointer;transition:transform .2s cubic-bezier(.3,1.4,.45,1),opacity .2s}' +
  '.hx-btn:active{transform:scale(.97)}.hx-btn:disabled{opacity:.55}' +
  '.hx-pri{background:var(--accent,#0f9488);color:#fff}.hx-out{background:transparent;color:var(--ink);border:1.5px solid var(--chip-line)}' +
  '.hx-g{background:#fff;color:#1f1f1f;border:1px solid #dadce0;box-shadow:0 1px 2px rgba(0,0,0,.08)}' +
  '.hx-link{align-self:center;border:1px solid var(--chip-line);border-radius:16px;background:none;color:var(--ink);font:600 15px/1 var(--font,inherit);min-height:50px;padding:0 18px;cursor:pointer}' +
  '.hx-step i{background:var(--accent);color:#fff;font:800 15px/1 var(--font,inherit)}' +
  '.hx-note{color:var(--muted);font-size:12px;text-align:center;line-height:1.45;margin:0}' +
  '.hx-s b{color:var(--ink)}.hx-who{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:50px;font-size:14.5px}.hx-who small{flex:none;color:var(--muted);font-size:14.5px;font-weight:500}.hx-who b{font-weight:650;text-align:right;overflow-wrap:anywhere}' +
  '.hx-err{min-height:18px;color:var(--bad);font-size:13.5px;text-align:center;margin:0}.hx-err.info{color:var(--muted)}' +
  '.hx-pins{display:flex;justify-content:center;gap:14px;margin:4px 0 6px}.hx-pins i{width:13px;height:13px;border-radius:50%;border:2px solid var(--chip-line);transition:background .15s,transform .2s cubic-bezier(.3,1.6,.45,1)}' +
  '.hx-pins i.on{background:var(--accent);border-color:var(--accent);transform:scale(1.15)}' +
  '.hx-keys{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.hx-keys button{height:58px;border-radius:18px;border:0;background:var(--surface-3);color:var(--ink);font:600 23px/1 var(--font,inherit);cursor:pointer;transition:transform .15s,background .15s}' +
  '.hx-keys button:active{transform:scale(.92);background:var(--pick-bg)}.hx-keys .k0{grid-column:2}.hx-keys .kx{font-size:16px;color:var(--muted)}.hx-keys .kx.on{background:var(--accent);color:var(--on-btn,#fff)}' +
  '.hx-shake{animation:hx-shake .38s}@keyframes hx-shake{20%,60%{transform:translateX(-9px)}40%,80%{transform:translateX(9px)}}' +
  '.hx-fp{width:84px;height:84px;margin:6px auto 2px;border-radius:50%;display:grid;place-items:center;color:var(--accent-fg);position:relative;background:var(--pick-bg);border:0;cursor:pointer}' +
  '.hx-fp svg{width:42px;height:42px}.hx-fp::before,.hx-fp::after{content:"";position:absolute;inset:0;border-radius:50%;border:2px solid var(--accent-fg);opacity:0;animation:hx-ring 2.4s ease-out 3}.hx-fp::after{animation-delay:1.2s}' +
  '@keyframes hx-ring{0%{transform:scale(.85);opacity:.6}100%{transform:scale(1.7);opacity:0}}' +
  // the steps while a phone joins its family (bridge-signin.js): each ticks off as it is done
  '.hx-steps{list-style:none;margin:4px 0 0;padding:0;display:flex;flex-direction:column}' +
  '.hx-steps li{display:flex;align-items:center;gap:14px;padding:11px 2px;font-size:15px;color:var(--muted);transition:color .25s}' +
  '.hx-steps li i{width:26px;height:26px;border-radius:50%;flex:none;display:grid;place-items:center;border:2px solid var(--grid);font-style:normal;font-size:14px;font-weight:700;transition:background .25s,border-color .25s}' +
  '.hx-steps li.ok{color:var(--ink)}.hx-steps li.ok i{background:var(--accent);border-color:var(--accent);color:var(--on-accent,#06201d)}.hx-steps li.new i{animation:hx-pop .3s ease}' +
  '.hx-steps li.now{color:var(--ink);font-weight:600}.hx-steps li.now i{border-top-color:var(--accent);animation:ff-spin .8s linear infinite}' +
  '.hx-steps li.bad{color:var(--ink)}.hx-steps li.bad i{border-color:var(--bad,#e5675c);color:var(--bad,#e5675c)}' +
  '.hx-steps small{display:block;font-weight:400;color:var(--muted);font-size:12.5px;margin-top:2px;overflow-wrap:anywhere}' +
  '@keyframes hx-pop{0%{transform:scale(.6)}70%{transform:scale(1.12)}100%{transform:none}}' +
  '.hx-spin{width:22px;height:22px;border-radius:50%;border:2.5px solid var(--grid);border-top-color:var(--accent);animation:ff-spin .8s linear infinite;margin:4px auto}' +
  '@media (prefers-reduced-motion:reduce){.hx *{animation:none !important;transition:none !important}}' +
  '</style>';
const lockGet = () => { try { return JSON.parse(localStorage.getItem(LKEY) || 'null'); } catch (e) { return null; } };
const lockSet = v => { try { if (v) localStorage.setItem(LKEY, JSON.stringify(v)); else localStorage.removeItem(LKEY); } catch (e) { /* ignore */ } };
/* The phone PIN is kept only as a slow hash (PBKDF2-SHA-256, PIN_ITERS rounds, its own random salt), so someone who
   copies the app's storage has to spend that work on every PIN they try (review #13, 2026-12-19). A lock saved before
   that (no 'it': one quick SHA-256) still opens, and is saved the slow way the first time its PIN is typed right. */
const PIN_ITERS = 300000;
const hex = buf => Array.from(new Uint8Array(buf)).map(x => x.toString(16).padStart(2, '0')).join('');
async function pinHash(pin, salt, it) {
  const enc = new TextEncoder();
  if (!it) return hex(await crypto.subtle.digest('SHA-256', enc.encode(salt + ':' + pin)));   // a lock from before 2026-12-19
  const key = await crypto.subtle.importKey('raw', enc.encode(String(pin)), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: it }, key, 256));
}
/* a new PIN's salt, hash and rounds, to put into the lock */
const pinNew = async pin => { const salt = uid() + uid(); return { salt, hash: await pinHash(pin, salt, PIN_ITERS), it: PIN_ITERS }; };
/* is pin this lock's PIN? an old quick-hash lock is moved to the slow hash on the first right PIN */
async function pinOk(pin, st) {
  if (!st || (await pinHash(pin, st.salt, st.it)) !== st.hash) return false;
  if (st.it !== PIN_ITERS) { const s = lockGet(); if (s && s.hash === st.hash) { Object.assign(s, await pinNew(pin)); lockSet(s); } }
  return true;
}
const firstName = s => String(s || '').trim().split(/\s+/)[0] || '';
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const esc = s => App.esc(s);
const dark = () => document.documentElement.getAttribute('data-theme') === 'dark';
/* the phone's own bars: on the sign-in screens teal on top (the hero) and the card's colour at the bottom; afterwards
   the app's page colour. An app without separate colours (2.0) gets the card colour on both, never a teal strip under the card. */
const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const bars = hero => {
  const A = window.RuPeaceAndroid; if (!A) return;
  const page = dark() ? '#0e1012' : '#f5f8f8', card = cssVar('--surface') || (dark() ? '#16191c' : '#ffffff');
  try {
    if (hero && A.setBarColors) A.setBarColors('#0f9488', false, card, !dark());
    else if (A.setBars) A.setBars(dark(), hero ? card : page);
  } catch (e) { /* an older app */ }
};

/** The hero-card frame. box.show({hero: 'tall'|'mid'|'short', icon, name, body}) draws a step; box.close() takes it away. */
function heroBox(label, unlock) {
  if (!document.getElementById('rpHeroCss')) document.head.insertAdjacentHTML('beforeend', HERO_CSS);
  // a modal <dialog>: the phone draws it above every sheet already open (a sheet left open when the app was put away,
  // or one a notification opened), and those sheets cannot be touched until it goes
  const box = document.createElement('dialog');
  box.className = 'hx'; box.setAttribute('aria-label', label);
  box.addEventListener('cancel', e => e.preventDefault());
  box.addEventListener('input', () => { const e = box.querySelector('.hx-err'); if (e && !e.classList.contains('info')) box.err(''); });   // typed or pasted again: what was wrong is answered
  box.innerHTML = '<div class="hx-hero"><span class="hx-blob hx-b1"></span><span class="hx-blob hx-b2"></span><span class="hx-blob hx-b3"></span>' +
    '<div class="hx-coin"></div><div class="hx-name"></div><div class="hx-hsub"></div></div><div class="hx-sheet"></div>';
  document.body.appendChild(box);
  try { HTMLDialogElement.prototype.showModal.call(box); } catch (e) { box.setAttribute('open', ''); }
  let icon = null;
  box.show = ({ hero, icon: ic, name, body, hsub }) => {
    box.dataset.h = hero || 'mid';
    const coin = box.querySelector('.hx-coin');
    if (ic !== icon) { icon = ic; coin.innerHTML = HICON[ic] || ''; coin.classList.remove('swap'); void coin.offsetWidth; coin.classList.add('swap'); }
    const nm = box.querySelector('.hx-name'); nm.textContent = name || ''; nm.classList.toggle('on', !!name);
    const hs = box.querySelector('.hx-hsub'); hs.textContent = hsub || ''; hs.classList.toggle('on', !!hsub);
    box.querySelector('.hx-sheet').innerHTML = '<div class="hx-in">' + body + '</div>';
    return box.querySelector('.hx-in');
  };
  box.err = (m, info) => { const e = box.querySelector('.hx-err'); if (e) { e.textContent = m || ''; e.classList.toggle('info', !!info); } };
  /* unlocked, the app is still opening: say so where "Touch the sensor" was */
  box.wait = m => { const h = box.querySelector('.hx-hsub'); if (h.classList.contains('on')) h.textContent = m; };
  box.busy = on => box.querySelectorAll('.hx-sheet button,.hx-sheet input').forEach(x => { x.disabled = on; });
  // the fade's end removes it, and a timer does if the fade never runs: a page not being drawn (the app sent to the
  // background as the PIN is confirmed, a hidden browser tab) holds animations at their start, which left the PIN pad
  // on screen, still taking taps, until the page was drawn again (the pretend phone's walk, 22 Dec 2026)
  box.close = () => {
    bars(false);
    const gone = () => { if (box.isConnected) box.remove(); };
    box.style.pointerEvents = 'none';
    box.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(1.02)' }], { duration: 220, easing: 'ease-in' }).onfinish = gone;
    setTimeout(gone, 400);
  };
  if (!(unlock && B.openBox && B.openBox(box))) bars(true);                           // it is the opening screen, going on (bridge-open.js)
  return box;
}

/** A PIN pad: resolves the digits typed (4 to 6), or null when "Back" (back: label) is tapped. err: why it is asked
    again (a wrong PIN, two that didn't match), shown on it from the start. */
const keyBuzz = () => { try { const a = window.RuPeaceAndroid; if (a && a.tap) a.tap(); } catch (e) { /* no buzz */ } };
function pinPad(box, { title, sub, hint, icon, extra, back, err }) {
  return new Promise(resolve => {
    let v = '';
    const inn = box.show({ hero: 'short', icon: icon || 'lock', body:
      head(title, hint, true) + (sub ? '<p class="hx-s hx-c">' + sub + '</p>' : '') +
      '<div class="hx-pins" aria-hidden="true">' + '<i></i>'.repeat(6) + '</div><p class="hx-err" role="alert"></p><div class="hx-sp"></div>' +
      '<div class="hx-keys">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => '<button type="button" data-d="' + d + '">' + d + '</button>').join('') +
      '<button type="button" class="kx" data-del aria-label="Delete">⌫</button><button type="button" data-d="0">0</button><button type="button" class="kx" data-ok>OK</button></div>' + (extra || '') +
      (back ? '<button class="hx-link" type="button" data-pinback>' + back + '</button>' : '') });
    const bk = inn.querySelector('[data-pinback]'); if (bk) bk.onclick = () => resolve(null);
    const dots = [...inn.querySelectorAll('.hx-pins i')];
    const okay = inn.querySelector('[data-ok]');                     // the main button, on the right; filled once there is a PIN to take
    const draw = () => { dots.forEach((d, i) => d.classList.toggle('on', i < v.length)); if (okay) okay.classList.toggle('on', v.length >= 4); };
    if (typeof err === 'string' && err) box.err(err);
    inn.querySelector('.hx-keys').addEventListener('pointerdown', e => { if (e.target.closest('button')) keyBuzz(); });
    inn.querySelector('.hx-keys').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.d !== undefined && v.length < 6) { v += b.dataset.d; box.err(''); }   // typing again: what was wrong is answered
      if (b.hasAttribute('data-del')) v = v.slice(0, -1);
      draw();
      if (b.hasAttribute('data-ok') || v.length === 6) { if (v.length >= 4) resolve(v); else box.err('A PIN is 4 to 6 digits.'); }
    });
    box.pinReset = msg => { v = ''; draw(); box.err(msg || ''); const p = inn.querySelector('.hx-pins'); p.classList.remove('hx-shake'); void p.offsetWidth; p.classList.add('hx-shake'); };
  });
}

/** A new PIN typed twice: `first` is the first pad ({title, sub, back}), then "Once more" (sub2) on the next one, whose
    "Change the PIN" goes back to the first. Two that don't match: said on the first pad, after the shake (ms). Resolves
    the PIN, or null when the first pad's back is tapped. Making a PIN (pinSetup) and Change PIN (bridge-lock.js). */
async function pinTwice(box, first, sub2, ms) {
  let again = '';                                                    // why it asks again, kept on the next pad
  for (;;) {
    const a = await pinPad(box, Object.assign({}, first, { err: again })); again = '';
    if (a === null) return null;
    const b = await pinPad(box, { title: 'Once more', hint: sub2, back: 'Change the PIN' });
    if (b === null) continue;                                        // back: type a different PIN
    if (a === b) return a;
    again = "The two PINs didn't match. Let's start again.";
    box.pinReset(again);
    await B.wait(ms);
  }
}

/* fingerprint or face on this phone: 'ready' (fingerprint or face), 'device' (the phone's own screen lock), '' (none) */
const bioKind = () => (RPDrive.features && RPDrive.features.biometric) || '';
const bioAvailable = () => { const b = bioKind(); return b === 'ready' || b === 'device'; };
/* the phone's prompt to turn fingerprint unlock on: resolves {ok, cancelled, error} */
const bioEnrol = () => RPDrive.native('biometric', { title: 'Turn on fingerprint unlock', subtitle: 'Touch the sensor or look at the phone' });

/** Sets this phone's PIN, then offers fingerprint / face. */
async function pinSetup(box) {
  const a = await pinTwice(box, { title: 'Create a PIN', hint: '4 to 6 digits, for this phone only. Handy when fingerprint isn’t.' }, 'Type the same PIN again.', 1100);
  lockSet(Object.assign(await pinNew(a), { bio: false, fails: 0 }));
  const bio = bioKind();
  if (bioAvailable()) {
    const yes = await new Promise(resolve => {
      const inn = box.show({ hero: 'tall', icon: 'fp', body:
        head('Open with a touch', bio === 'ready' ? 'Use your fingerprint or face. Your PIN stays as a backup.' : 'Use your phone’s own screen lock. Your PIN stays as a backup.') +
        '<div class="hx-feats">' + feat('bolt', 'Opens in a second', 'No typing every time') + feat('lock', 'Stays on this phone', 'RuPeace never sees your fingerprint') + '</div>' +
        '<p class="hx-err" role="alert"></p><div class="hx-sp"></div>' +
        foot('<button class="hx-btn hx-pri" type="button" data-y>Turn on fingerprint</button>', '<button class="hx-btn hx-out" type="button" data-n>Maybe later</button>') });
      inn.querySelector('[data-y]').onclick = async () => {
        const r = await bioEnrol();
        if (r.ok) resolve(true); else if (!r.cancelled) box.err(r.error || 'That didn’t work. Try again, or choose Maybe later.');
      };
      inn.querySelector('[data-n]').onclick = () => resolve(false);
    });
    const st = lockGet(); st.bio = yes; lockSet(st);
  }
}

/* the phone's bars follow the app's light / dark look (Settings → Look, or the phone's own setting) */
if (typeof App.applyTheme === 'function') {
  const applyTheme = App.applyTheme;
  const up = () => { const e = document.getElementById('rpSplash'); return !!e && !e.classList.contains('out'); };   // looked at here: this runs before bridge-open.js has loaded
  const free = () => !document.querySelector('.hx') && !up();                          // the opening is always dark: its end colours the bars
  App.applyTheme = () => { applyTheme(); if (free()) setTimeout(() => bars(false), 0); };
  setTimeout(() => { if (free()) bars(false); }, 0);
}

Object.assign(B, { G_ICON, HICON, head, foot, feat, choice, esc, firstName, uid, heroBox, pinPad, pinTwice, pinSetup, bioKind, bioAvailable, bioEnrol, lockGet, lockSet, pinHash, pinNew, pinOk, bars });
})();
