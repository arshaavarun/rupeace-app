/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* The message at the top of the screen, everywhere in the app (owner's pick, 31 Dec 2026: "the boat animation should carry the message throughout
   the app"). The paper boat (core/boat.js) sails in along a wavy line, pulls a flag open with the words, and leaves with it. Teal: done. Red: it
   went wrong. Grey-blue: only to know. Several at once come one after the other on the same boat; a tap or a push upwards sends it away.
   Only the flag and the boat take the finger (.ts-h), and only while there are words: beside them the page's own buttons work at once.
   A sync somebody asks for has it too. Pull a page down and the line is drawn from the left with the finger; let go when it is all there and the
   boat comes; when the sync is done the flag opens with how it went. Sailed past before that? Then only the water stays, a bright wave running
   along it, and the boat comes back with the news: it never waits on the spot.
     App.toast(words, look)   look: nothing for done, true for went wrong, 'info' for only to know
     App.fail(error)          an error's own words
     App.sea.pull(part)       0…1: how much of the line is drawn (core/ptr.js)
     App.sea.back()           let go too early: the line goes back
     App.sea.sync()           sync now, and say how it went (pull down, Account › Sync now, "Try again")
     App.sea.words(res, err, status, online)   how it went, in words: {t, u, k}
     App.sea.plan(from, speed, W, quick)       how the boat gets from where it is to where it stands: {T, at(x)}
     App.sea.stay(n, k)       ms a flag with n letters stays open
   It stands over an open pop-up, never over the PIN screen. With animations off on the phone the flag is just there, open. */
(function () {
'use strict';
const App = window.App;
const WL = 99, NS = 'http://www.w3.org/2000/svg';                    // the water line, in a strip 109 high whose first 38 lie under the phone's own bar
const cl = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a))), io = x => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const PAD = 16, STAND = 44, ROPE = 37, OPEN = 90;                    // the boat stands 44 from the right; the ropes end 37 behind it; nearer than OPEN there is no room left to open a flag
const speed = W => W / 2.9;                                          // px a second

const words = (res, err, st, online) => {
  const n = Number((st || {}).pending) || 0, no = u => ({ t: 'Couldn’t sync', u, k: 'bad' });
  if (!err && (!res || res.ok !== false)) return { t: n ? n + (n > 1 ? ' changes' : ' change') + ' still to go' : 'Synced', u: '', k: 'ok' };
  if ((res && res.offline) || online === false) return no('No connection. Will try again.');
  if (res && res.signin) return no('Sign in again to carry on');
  return no(String((err && err.message) || (st && st.error) || 'Will try again shortly'));
};
const stay = (n, k) => Math.min(7500, 1250 + Math.max(0, n - 8) * 45) + (k === 'ok' ? 0 : 1200);
/* from B0 at speed v, slowing down to a stop; a little speed is left at the end, which pulls the flag tight */
const plan = (B0, v, W, quick) => {
  const B1 = W - STAND, D = B1 - B0, T = Math.max(.8, Math.min(1.5, D / (quick ? 330 : 230))), a = (v === undefined ? 1.24 * D / T : v) * T, b = .14 * D;
  return { B1, T, at: x => B0 + a * (x - 2 * x * x + x * x * x) + D * (3 * x * x - 2 * x * x * x) + b * (x * x * x - x * x) };
};

/* ---------- where it stands: over everything, also an open pop-up; the PIN screen hides it, as it hides the page ---------- */
let box = null;
/* .hx: the PIN and fingerprint screen, and signing in; #rpSplash: the opening (owner, 1 Jan 2027: a message sailed over the fingerprint screen) */
const locked = () => !!document.querySelector('.rp-lock, .hx, #rpSplash:not(.out)'), still = () => !!(App.reduced && App.reduced());
const host = () => {
  if (!box || !box.isConnected) {
    box = document.createElement('div'); box.className = 'ts'; box.setAttribute('popover', 'manual'); box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); box.setAttribute('data-no-ptr', ''); document.body.append(box);
    if (window.MutationObserver) new MutationObserver(() => { if (locked()) try { if (box.matches(':popover-open')) box.hidePopover(); } catch (e) { /* no top layer: the PIN screen stands above it */ } }).observe(document.body, { childList: true });
  }
  try { if (box.matches(':popover-open')) box.hidePopover(); if (!locked()) box.showPopover(); } catch (e) { /* no top layer: it stands over the page all the same */ }   // shown again each time, so it is above a sheet opened since
  return box;
};
/* a tap, or a finger that pushes it up, sends it away; let go half way, it comes back down */
const flick = (el, hit, gone) => {
  let y = null, d = 0;
  hit.addEventListener('pointerdown', e => { y = e.clientY; d = 0; try { hit.setPointerCapture(e.pointerId); } catch (x) { /* it follows as far as the finger is on it */ } });
  hit.addEventListener('pointermove', e => { if (y === null) return; d = e.clientY - y; el.style.translate = '0 ' + Math.min(0, d) + 'px'; });
  hit.addEventListener('pointerup', () => { if (y === null) return; y = null; if (d < -18 || Math.abs(d) < 6) return gone(); el.style.translate = ''; });
  hit.addEventListener('pointercancel', () => { y = null; el.style.translate = ''; });
};

let s = null, job = null, q = [];                                    // s: what is on screen; job: the sync that runs; q: what is still to be said
const DEFS = '<linearGradient id="tsf" gradientUnits="userSpaceOnUse" x1="0" x2="157.08" y1="0" y2="0" spreadMethod="repeat">' + Array.from({ length: 17 }, (_, i) => { const v = .72 * Math.cos(i / 8 * Math.PI) + .28 * Math.cos(i / 4 * Math.PI + 1); return '<stop offset="' + i / 16 + '" stop-color="' + (v > 0 ? '#fff' : '#001a18') + '" stop-opacity="' + (Math.abs(v) * (v > 0 ? .12 : .27)).toFixed(3) + '"/>'; }).join('') + '</linearGradient>' +
  '<linearGradient id="tsg" gradientUnits="userSpaceOnUse" y1="0" y2="0"><stop offset="0" class="ts-hi" stop-opacity="0"/><stop offset=".5" class="ts-hi"/><stop offset="1" class="ts-hi" stop-opacity="0"/></linearGradient><clipPath id="tsc"><rect y="0" height="109"/></clipPath><clipPath id="tsw"><path/></clipPath>';
const mk = (n, a, p) => { const o = document.createElementNS(NS, n); for (const k in a) o.setAttribute(k, a[k]); p.appendChild(o); return o; };
const make = () => {
  kill();
  const el = document.createElement('div'), W = window.innerWidth; el.className = 'ts-n';
  el.innerHTML = '<i class="ts-f"></i><svg width="' + W + '" height="109" viewBox="0 0 ' + W + ' 109" aria-hidden="true"><defs>' + DEFS + '</defs><g clip-path="url(#tsw)"><g class="fl"></g><g class="tx" clip-path="url(#tsc)"></g><g class="en"></g><g class="bt">' + App.boat.parts('page') + '</g></g><path class="sea"/><path class="glo"/></svg><b class="ts-h"></b><span class="ts-sr"></span>';
  host().append(el);
  const z = {}; ['.ts-f', '.sea', '#tsw path', '.glo', '.fl', '.tx', '.en', '.bt', 'defs', 'svg', '#tsf', '#tsg', '#tsc rect', '.ts-h', '.ts-sr'].forEach(k => { z[k] = el.querySelector(k); });
  const me = s = { el, z, W, mode: 'pull', f: 0, t0: 0, raf: 0, m0: 0, more: 0, mt: 0, red: 0, still: still() };
  flick(el, z['.ts-h'], () => {
    if (me.mode !== 'news' && me.mode !== 'rest') { el.style.translate = ''; return; }
    if (me.still) return over(me);
    me.mode = 'gone'; const a = el.animate && el.animate([{ translate: el.style.translate || '0 0' }, { translate: '0 -140px' }], { duration: 170, easing: 'ease-in', fill: 'both' });
    setTimeout(() => { if (s !== me) return; el.style.translate = ''; draw(me, { B: -99, sa: job || q.length ? 1 : 0 }); if (a) a.cancel(); over(me); }, 170);
  });
  return s;
};
const kill = () => { if (!s) return; const o = s; s = null; cancelAnimationFrame(o.raf); clearTimeout(o.t); o.el.remove(); };

/* how far down the water stands: it sinks there, unless there is no water yet */
const low = (o, more) => { o.m0 = o.m === undefined || o.still || o.sa === 0 ? more : o.m; o.mt = now(); o.more = more; };
/* the flag's words: one line, or as few as it takes, as even as they go; smaller on a small phone. A long message gets a taller flag and the water
   goes down for it; only why a sync failed is cut, for there the line is drawn already */
const lay = (o, say) => {
  const { z, W } = o, most = W - STAND - ROPE - 8 - 2 * PAD, size = (x, px) => { const e = mk('text', { style: 'font-size:' + px + 'px' }, z.svg); e.textContent = x; const w = e.getComputedTextLength(); e.remove(); return w; };
  const wrap = (text, px, k) => {                                      // k lines at most, null when it does not go
    const ws = []; String(text).split(/\s+/).filter(Boolean).forEach(w => { while (w.length > 1 && size(w, px) > most) { let n = w.length - 1; while (n > 1 && size(w.slice(0, n), px) > most) n--; ws.push(w.slice(0, n)); w = w.slice(n); } ws.push(w); });
    const wide = ws.map(w => size(w, px)), gap = px * .29, fill = max => { const L = [[]]; let at = 0; ws.forEach((w, i) => { if (at && at + gap + wide[i] > max) { L.push([]); at = 0; } L[L.length - 1].push(w); at += (at ? gap : 0) + wide[i]; }); return L; };
    const n = fill(most).length; if (n > k) return null; let lo = Math.max(...wide), hi = most; if (fill(lo).length <= n) hi = lo; while (hi - lo > 1) { const m = (lo + hi) / 2; if (fill(m).length <= n) hi = m; else lo = m; } return fill(hi).map(l => l.join(' '));
  };
  let L, H;
  if (say.u) { let u = say.u, l = wrap(u, 12.5, 2); while (!l) { u = u.replace(/\s*\S+…?$/, '') + '…'; l = u === '…' ? [''] : wrap(u, 12.5, 2); }
    H = l.length > 1 ? 58 : 46; L = [[say.t, 15, l.length > 1 ? 19.2 : 20.5]].concat(l.map((x, i) => [x, 12.5, (l.length > 1 ? 35 : 36.5) + i * 14.5, 'sm'])); }
  else { const one = wrap(say.t, 15, 1) || wrap(say.t, 14, 1), two = !one && wrap(say.t, 14, 2), l = one || two || wrap(say.t, 13, 99); H = one ? 34 : two ? 46 : 58 + 15.5 * Math.max(0, l.length - 3); const b0 = H / 2 + 4.7 - (l.length - 1) * 7.75; L = l.map((x, i) => [x, one ? (size(x, 15) > most ? 14 : 15) : two ? 14 : 13, one ? 22.4 : two ? 19.6 + 18 * i : b0 + 15.5 * i]); }
  z['.tx'].innerHTML = ''; (o.lines || []).forEach(([p]) => p.remove());
  o.w = Math.min(most + 2 * PAD, Math.ceil(Math.max(...L.map(l => size(l[0], l[1])))) + 2 * PAD); o.H = H; o.x0 = W - STAND - ROPE - o.w;
  low(o, Math.max(0, H - 58)); const tall = 109 + Math.max(o.more, o.m0); z.svg.setAttribute('height', tall); z.svg.setAttribute('viewBox', '0 0 ' + W + ' ' + tall); z['#tsc rect'].setAttribute('height', tall);
  o.lines = L.map((l, i) => { const p = mk('path', { id: 'tsl' + i }, z.defs), x = mk('text', { style: 'font-size:' + l[1] + 'px', class: l[3] || '' }, z['.tx']); mk('textPath', { href: '#tsl' + i }, x).textContent = l[0]; return [p, l[2]]; });
  o.say = say; z['.ts-h'].style.left = o.x0 - 8 + 'px'; o.read = stay((say.t + say.u).length, say.k); z['.ts-sr'].textContent = [say.t, say.u].filter(Boolean).join('. ');
};

/* an open pop-up that reaches up to the boat: covered in its own colour, as the page's top is; a short one leaves it on the dimmed page */
const under = o => {
  if (o.ua !== undefined && now() - o.ua < 200) return; o.ua = now();
  const d = [...document.querySelectorAll('dialog[open]')].pop(), c = d && d.getBoundingClientRect().top < 71 ? getComputedStyle(d).backgroundColor : '', n = (c.match(/[\d.]+/g) || []).map(Number), solid = n.length > 2 && (n.length < 4 || n[3] > .9);
  o.sheet = !!d; o.band = !d || solid; o.el.style.setProperty('--bg', solid ? c : 'var(--page)'); o.el.classList.toggle('over', !!d && (!solid || n[0] * .3 + n[1] * .59 + n[2] * .11 < 128));
};
/* one picture. B: where the boat is; f: how much of the line is drawn; a: header covered; ph: the wind's clock; hx: the bright wave;
   red: 0…1 bad news; shut: 0…1 the flag rolled in again; tt: seconds since it went tight; left: the flag's loose end */
const mix = (p, q, t) => 'rgb(' + [0, 1, 2].map(i => Math.round(p[i] + (q[i] - p[i]) * t)).join() + ')';
const draw = (o, { B = -99, f = 1, a = 0, sa = 1, ph = 0, hx = -999, red = 0, shut = 0, tt = 9, left = null }) => {
  const { el, z, W } = o, m = o.m = o.m0 + (o.more - o.m0) * io(cl(now() - o.mt, 0, 300)), wl = WL + m, k = (o.say || {}).k, boat = B > -60,
    /* the water stands in front of the boat, and swells where it is: what is under the line is hidden (#tsw), so the hull comes and goes behind the waves */
    swell = x => (boat ? .9 * Math.sin((x + ph * 34) / 9) * Math.exp(-Math.pow((x - B) / 62, 2)) : 0), sea = x => wl + 1.1 * Math.sin((x + ph * 26) / 4.4) + swell(x) - 7 * Math.exp(-Math.pow((x - hx) / 24, 2));
  o.sa = f > 0 ? sa : 0; el.style.height = 109 + m + 'px'; under(o); z['.ts-f'].style.opacity = o.band ? a : 0; el.classList.toggle('on', a > .5 && (o.mode === 'news' || o.mode === 'rest'));
  const set = (k, v) => el.style.setProperty(k, v); set('--cl', k === 'bad' ? '#b9486a' : k === 'info' ? '#5a7480' : '#0f9488'); set('--cd', k === 'bad' ? '#8c2f4d' : k === 'info' ? '#435964' : '#0a6d65'); set('--sea', mix([19, 160, 148], [192, 74, 107], red));
  const end = f >= 1 ? W + 4 : f * W; let d = '';
  for (let x = -4; x < end; x += 2) d += (d ? 'L' : 'M') + x + ' ' + sea(x).toFixed(2); d += (d ? 'L' : 'M') + end.toFixed(1) + ' ' + sea(end).toFixed(2);
  z['.sea'].setAttribute('d', f > 0 ? d : ''); z['.sea'].style.opacity = sa; z['#tsw path'].setAttribute('d', d + 'L' + (W + 200) + ' ' + sea(end).toFixed(2) + 'V-300H-200V' + sea(-4).toFixed(2) + 'Z');
  z['.glo'].setAttribute('d', hx > -90 && hx < W + 90 ? d : ''); z['.glo'].style.opacity = sa; z['#tsg'].setAttribute('x1', hx - 62); z['#tsg'].setAttribute('x2', hx + 62);
  z['.bt'].style.opacity = boat ? 1 : 0;
  const by = wl + .5 + Math.sin(ph * 2.1), tilt = -9 * red + 2.6 * Math.sin(ph * 1.7 + .6) - (tt < 2 ? 4.5 * Math.sin(tt * 9) * Math.exp(-tt * 4) : 0);
  z['.bt'].setAttribute('transform', 'translate(' + B.toFixed(2) + ' ' + by.toFixed(2) + ') rotate(' + tilt.toFixed(2) + ') scale(1.12)');
  if (!o.lines || left === null) { z['.fl'].innerHTML = z['.en'].innerHTML = ''; z['#tsc rect'].setAttribute('width', 0); return; }
  const { w, H, x0 } = o, Rs = W - STAND - ROPE, R = shut ? B - ROPE : Math.min(B - ROPE, Rs), top = wl - 11 - H, vis = shut ? w * (1 - shut) : Math.max(0, R - left), L = R - vis, full = vis > w - .5, rest = Math.max(0, 1 - vis / w);
  /* one wave for the cloth, its folds and the letters, and one ripple down the flag when it goes tight */
  const wave = x => { const X = Rs - x, q = (X - tt * 330) / 20; return cl(R - x, 0, 46) * ((1.7 + 1.1 * X / 260) * Math.sin(X / 25 - ph * 4.6) - (tt < 1.2 ? 3.6 * Math.exp(-tt * 1.3) * Math.exp(-q * q) : 0)); }, y = (x, b) => (top + b + wave(x)).toFixed(2);
  let u = 'M' + R + ' ' + top; for (let x = R; x > L; x -= 4) u += 'L' + x.toFixed(2) + ' ' + y(x, 0); u += 'L' + L.toFixed(2) + ' ' + y(L, 0); for (let x = L; x < R; x += 4) u += 'L' + x.toFixed(2) + ' ' + y(x, H); u += 'L' + R.toFixed(2) + ' ' + (top + H) + 'Z';
  const bar = (x, y0, wd, c) => '<rect x="' + x.toFixed(2) + '" y="' + (Number(y0) - 2).toFixed(2) + '" width="' + wd.toFixed(2) + '" height="' + (H + 4) + '" rx="' + Math.min(1.7, wd / 2).toFixed(2) + '" fill="' + c + '"/>', rw = full ? 0 : 9 * Math.sqrt(rest);
  z['#tsf'].setAttribute('gradientTransform', 'translate(' + (Rs - (ph * 115) % 157.08).toFixed(2) + ' 0)');
  z['.fl'].innerHTML = '<path fill="none" stroke="var(--pl)" stroke-width="1.6" d="M' + (B - 19) + ' ' + (by - 7) + 'L' + R + ' ' + (top + 3) + 'M' + (B - 19) + ' ' + (by - 7) + 'L' + R + ' ' + (top + H - 3) + '"/>' + (vis > .5 ? '<path fill="var(--cl)" d="' + u + '"/><path fill="url(#tsf)" d="' + u + '"/>' : '');
  const rx = shut ? Math.min(L, R - rw) : R - rw;
  z['.en'].innerHTML = (rw > .3 ? bar(rx, shut ? y(L, 0) : top, rw + .5, 'var(--cd)') : '') + bar(R - 2, top, 3.4, 'var(--pl)') + bar(Math.min(L, R - rw) - 1.5, y(L, 0), 3.4, 'var(--pl)');
  const c = z['#tsc rect'], cx = shut ? rx + rw : L; c.setAttribute('x', cx); c.setAttribute('width', Math.max(0, (shut ? R : R - rw) - cx));
  z['.tx'].style.opacity = o.from === undefined || o.still ? 1 : cl(now() - o.said, 60, 260);   // new words on the same flag come in softly
  const tx = shut ? R - w : x0; o.lines.forEach(([p, b]) => { let q = ''; for (let X = PAD; X <= w - PAD + 6; X += 3) q += (q ? 'L' : 'M') + (tx + X).toFixed(2) + ' ' + y(tx + X, b); p.setAttribute('d', q); });
};

/* ---------- the time in between ---------- */
const now = () => performance.now();
const loop = () => { const o = s; if (!o) return; o.raf = requestAnimationFrame(() => { if (s !== o) return; step(o, now()); if (s === o) loop(); }); };
const glow = (o, t) => { const k = (t - 200) / 1050; return k < 0 ? -999 : -70 + (o.W + 140) * (k % 1); };
const step = (o, n) => {
  const ph = (n - (o.go || n)) / 1000, t = n - o.t0;
  if (o.mode === 'back') { const f = o.f * (1 - cl(t, 0, 200)); if (f <= 0) return kill(); return draw(o, { f }); }
  if (o.mode === 'sail') {                                             // let go: here it comes
    const B = -46 + speed(o.W) * t / 1000;
    if (q.length && o.W - STAND - B >= OPEN) { news(o, B, speed(o.W)); return step(o, n); }
    if (B > o.W + 40) { o.mode = 'wait'; o.t0 = n; return step(o, n); }
    return draw(o, { B, a: Math.min(cl(t, 0, 180), 1 - cl(B, o.W + 10, o.W + 40)), ph });
  }
  if (o.mode === 'wait') { if (q.length) { news(o, -40); return step(o, n); } return draw(o, { ph, hx: glow(o, t) }); }
  if (o.mode === 'news') {
    const { p, B0, R0 } = o, stop = p.T * 1000, x = cl(t, 0, stop), tt = (t - stop) / 1000, shown = n - o.said;
    if (!o.end && tt > 0 && q.length && shown > Math.min(o.read, stay(0, o.say.k))) { const was = o.x0; o.red = o.say.k === 'bad' ? 1 : 0; lay(o, q.shift()); o.from = was; o.said = n; return step(o, n); }   // the next one, on the same boat
    if (!o.end && tt > 0 && shown > o.read) o.end = n;
    const E = o.end || 1e15, shut = io(cl(n, E, E + 420)), g = Math.pow(cl(n, E + 380, E + 980), 2.2), a = Math.min(o.a0 + cl(t, 0, 180), 1 - cl(n, E + 900, E + 1080));
    if (n >= E + 1080) return over(o);
    const B = p.at(x) + (tt > 0 ? 6 * Math.sin(tt * 9) * Math.exp(-tt * 4) : 0) + 120 * g;
    /* its loose end stays where the flag will end; opened late, it runs back to there; new words: it moves to where those end */
    const left = o.from === undefined ? o.x0 + Math.max(0, R0 - o.x0) * Math.pow(1 - cl(x, 0, .8), 2) : o.x0 + (o.from - o.x0) * (1 - io(cl(shown, 0, 300)));
    return draw(o, { B, a, sa: job ? 1 : Math.min(o.line + cl(t, 0, 160), 1 - cl(n, E + 900, E + 1080)), ph, red: (o.red + ((o.say.k === 'bad' ? 1 : 0) - o.red) * io(cl(shown, 0, 480))) * (job ? 1 - cl(n, E + 600, E + 1080) : 1), shut, tt: tt > 0 ? tt : 9, left });
  }
};
const news = (o, B0, v) => {
  const n = now(); o.mode = 'news'; o.t0 = n; o.end = 0; o.from = undefined; o.a0 = v === undefined ? 0 : 1; o.go = o.go || n; lay(o, q.shift()); o.B0 = B0; o.R0 = B0 - ROPE; o.p = plan(B0, v, o.W, true); o.said = n + o.p.T * 1000;
  host();                                                              // above a sheet opened meanwhile
  if (!o.still) return;
  o.mode = 'rest'; draw(o, { B: o.p.B1, a: 1, red: o.say.k === 'bad' ? 1 : 0, left: o.x0 }); o.t = setTimeout(() => { if (s === o) over(o); }, o.read + 900);
};
/* a flag is gone: the next words, or the water while a sync goes on, or nothing */
const over = o => {
  clearTimeout(o.t); o.line = job ? 1 : 0;
  if (!q.length && !job) return kill();
  low(o, 0); o.red = 0;
  if (o.still) { if (q.length) news(o, -40); else { o.mode = 'wait'; draw(o, {}); } return; }
  o.mode = 'wait'; o.t0 = now();
};
/* something to say: on the boat that is there, or a new one */
let held = [], look = 0;                                             // said while RuPeace is locked or still opening: they wait, the newest three, and come once it is open
const later = m => { held = held.filter(x => x.t !== m.t || x.u !== m.u).concat(m).slice(-3); if (!look) look = setTimeout(open, 250); };
const open = () => { look = 0; if (locked()) { look = setTimeout(open, 250); return; } const h = held; held = []; h.forEach(say); };
const say = m => {
  if (locked()) return later(m);
  if (q.some(x => x.t === m.t && x.u === m.u) || s && !s.end && s.say && s.say.t === m.t && s.say.u === m.u && (s.mode === 'news' || s.mode === 'rest')) { if (s) s.said = Math.max(s.said || 0, now()); return; }   // the same words again: they stay, never twice
  q.push(m); if (q.length > 3) q.shift();
  if (s && (s.mode === 'pull' || s.mode === 'back')) kill();
  if (!s) { const o = make(); o.line = 0; o.mode = 'wait'; o.t0 = now(); if (o.still) return news(o, -40); news(o, -40); loop(); return; }
  if (s.still && s.mode === 'wait') news(s, -40);
  else if (s.still && s.mode === 'rest') { const o = s; clearTimeout(o.t); o.t = setTimeout(() => { if (s === o) over(o); }, 900); }
};
App.toast = (msg, look) => { const t = String(msg == null ? '' : msg).trim(); if (t) say({ t, u: '', k: look === 'info' ? 'info' : look ? 'bad' : 'ok' }); };
App.fail = e => App.toast(e && e.message ? e.message : String(e), true);

/* words are showing: they stay, and the finger draws nothing */
const pull = f => { if (job || (s && s.mode !== 'pull' && s.mode !== 'back')) return; if (!s || s.mode !== 'pull') make(); s.f = Math.max(0, Math.min(1, f)); draw(s, { f: s.f }); };
const back = () => { if (!s || s.mode !== 'pull') return; if (s.still) return kill(); s.mode = 'back'; s.t0 = now(); loop(); };
const sync = () => {
  if (job) return job;
  const o = s && s.mode !== 'back' ? s : make();                       // a message is showing: it stays, and the sync goes on behind it
  job = (async () => {
    let res = { ok: true }, err = null, st = {};
    try { if (App.sync && typeof App.sync.syncNow === 'function') res = (await App.sync.syncNow()) || res; await App.refresh(); } catch (e) { err = e || new Error('Will try again shortly'); }
    try { st = (App.sync && App.sync.status && App.sync.status()) || {}; } catch (e) { st = {}; }
    const w = words(res, err, st, navigator.onLine); job = null; say(w); return w;
  })();
  if (o.mode === 'pull') { o.go = o.t0 = now(); o.f = o.line = 1; if (o.still) { o.mode = 'wait'; draw(o, {}); } else { o.mode = 'sail'; draw(o, {}); loop(); } }
  return job;
};
App.sea = { pull, back, sync, words, plan, stay, busy: () => !!job };
})();
