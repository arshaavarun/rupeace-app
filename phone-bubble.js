/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: the button speaks up (owner's pick F, 30 Dec 2026, and how it moves). The helper (core/phone-helper.js) points at a real button with it, in a few words.
   The button is a vessel full of teal. The water leaves it, bottom first, into a bubble that says what to do ("Tap Ahead"). On a tap the bubble pours back in as
   real water (core/water-tank.js), with a little shake, and then the button does its own job.
     App.bubble.show(el, words, o)   o: r (the button's corner), pad (px round it), fx (where the water leaves it, 0 to 1 across), down (the bubble is under the button),
                                     over (the water stands in front of what is in the button: a photo), quick (no draining: it was already up), tapped() once it is tapped,
                                     away() with it, everything but the button goes soft (owner's pick A, 30 Dec 2026); a tap there only closes: away() is told
     App.bubble.hide()               it pours back by itself; the button does nothing
     App.bubble.drop()               gone at once
     App.bubble.el()                 the button it is on now, or null · soft(): the rest of the screen is soft now
   Without away() it never blocks anything: taps beside it go to the app as always. It moves with its button (a sheet sliding, a page scrolling), and goes when the button does.
   Less movement asked for on the phone: it only shows and goes. Styles: .wb-*, core/app.css. Tests: google/test/bubble.js. */
(function () {
'use strict';
const App = window.App;
const H = 44, GAP = 18, TAIL = 10, IN = 680, FULL = 240, OUT = 860, T0 = 140, LAND = 205, LIFT = 420, ACT = 720, PLAIN = 420, NP = 26, NS = 'http://www.w3.org/2000/svg';
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lp = (a, b, k) => a + (b - a) * k, sg = (k, a, b) => cl((k - a) / (b - a)), ss = k => k * k * (3 - 2 * k), R = v => v.toFixed(2);
const mk = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); p.append(e); return e; };

/* ---------- shapes ---------- */
const rr = (l, t, w, h, r) => { r = Math.max(0, Math.min(r, w / 2, h / 2)); const a = 'A' + R(r) + ' ' + R(r) + ' 0 0 1 ';
  return 'M' + R(l + r) + ' ' + R(t) + 'H' + R(l + w - r) + a + R(l + w) + ' ' + R(t + r) + 'V' + R(t + h - r) + a + R(l + w - r) + ' ' + R(t + h) + 'H' + R(l + r) + a + R(l) + ' ' + R(t + h - r) + 'V' + R(t + r) + a + R(l + r) + ' ' + R(t) + 'Z'; };
/* what hangs from the bubble once the water has left the button: its tail, a round tip */
const tail = (x, y0, y1, n, fl) => { const len = y1 - y0; if (len < .5) return ''; const f = Math.min(13, len * .85), a = Math.max(.9, n), b = Math.max(.8, n * .74);
  return 'M' + R(x - fl) + ' ' + R(y0 - 2) + 'C' + R(x - fl * .45) + ' ' + R(y0) + ' ' + R(x - a) + ' ' + R(y0 + f * .5) + ' ' + R(x - a) + ' ' + R(y0 + f) + 'L' + R(x - b) + ' ' + R(y1 - b) + 'Q' + R(x - b) + ' ' + R(y1) + ' ' + R(x) + ' ' + R(y1) +
    'Q' + R(x + b) + ' ' + R(y1) + ' ' + R(x + b) + ' ' + R(y1 - b) + 'L' + R(x + a) + ' ' + R(y0 + f) + 'C' + R(x + a) + ' ' + R(y0 + f * .5) + ' ' + R(x + fl * .45) + ' ' + R(y0) + ' ' + R(x + fl) + ' ' + R(y0 - 2) + 'Z'; };
/* between the button and the bubble while the water goes up */
const neck = (x, y, m, n, yt, a) => { const d = y - yt; return d < .5 ? '' : 'M' + R(x - m) + ' ' + R(y) + 'C' + R(x - m * .4) + ' ' + R(y) + ' ' + R(x - n) + ' ' + R(y - d * .24) + ' ' + R(x - n) + ' ' + R(y - d * .5) + 'C' + R(x - n) + ' ' + R(y - d * .8) + ' ' + R(x - a * .5) + ' ' + R(yt + 3) + ' ' + R(x - a) + ' ' + R(yt - 1) +
  'H' + R(x + a) + 'C' + R(x + a * .5) + ' ' + R(yt + 3) + ' ' + R(x + n) + ' ' + R(y - d * .8) + ' ' + R(x + n) + ' ' + R(y - d * .5) + 'C' + R(x + n) + ' ' + R(y - d * .24) + ' ' + R(x + m * .4) + ' ' + R(y) + ' ' + R(x + m) + ' ' + R(y) + 'Z'; };

/* ---------- one bubble at a time. s.w, s.h: the button's size; everything is drawn from the button's own corner, so it only has to be moved with it ---------- */
let on = null, uid = 0, host = null;
const words = (s, l, r, hh, wk, dy) => { s.ws.forEach(o => { o.e.style.opacity = R(ss(sg(Math.min(o.a - l, r - o.b), 4, 20)) * ss(1 - sg(wk, .06, .42)) * sg(hh, 30, 42)); }); s.txt.style.transform = 'translateY(' + R(dy * (s.dn ? -1 : 1)) + 'px)'; };
const tint = (s, q) => { s.el.style.color = q > 0 ? 'color-mix(in srgb,#fff ' + Math.round(100 * q * s.a) + '%,' + s.c0 + ')' : ''; };
/* k 0 to 1: the water goes up into the bubble. idle: ms it has stood there since */
const rise = (s, k, idle) => {
  const { cx, w: bw0, h: bh, W, fx } = s, edge = s.dn ? bh : 0, Y = edge - GAP - H / 2, half = bw0 / 2;
  const up = 1 - Math.pow(1 - sg(k, .03, .46), 2.4), yc = lp(edge + 9, Y, up) - (idle ? 1.2 * Math.sin(idle / 1500 * Math.PI) : 0), hh = lp(12, H, ss(sg(k, .1, .52))), wk = 1 - ss(sg(k, .3, .93)) * .6 - sg(k, .3, .93) * .4, sq = 1 + .045 * Math.sin(sg(k, .9, 1) * Math.PI);
  const x0 = lp(cx, cl(cx, fx - W / 2 + 20, fx + W / 2 - 20), ss(sg(k, .6, 1))), bw = hh / 2, l = lp(fx - W / 2, cx - bw, wk), r = lp(fx + W / 2, cx + bw, wk), w = (r - l) * sq, y0 = yc + hh / 2;
  s.bub.setAttribute('d', rr((l + r) / 2 - w / 2, yc - hh / 2, w, hh, H));
  const m = lp(6, Math.min(19, half * .6), ss(sg(k, .02, .25))) * (1 - .8 * ss(sg(k, .5, .86))), n = lp(5.5, 3, ss(sg(k, .2, .86))), jn = ss(sg(w / hh, 1, 1.5)), a = lp(bw * .93, 9, jn), yj = lp(yc + hh * .18, y0, jn);
  s.str.setAttribute('d', k < .86 ? neck(x0, edge + 1, Math.max(m, n + 1), n, yj, a) : tail(x0, y0, lp(edge + 1, y0 + TAIL, ss(sg(k, .86, .99))), lp(3, .9, sg(k, .86, 1)), 9));
  /* what is left in the button hangs from the opening: the bottom goes first, the sides after it, the last of it under the neck */
  const p = sg(k, .07, .86) * .6 + ss(sg(k, .07, .86)) * .4, P = []; let d = '';
  if (p < 1) { const st = Math.max(2, bw0 / 70), q1 = 1 - p, fl = Math.sin(Math.PI * p);
    for (let x = 0; x <= bw0 + .01; x += st) { const q = Math.abs(x - cx), c = Math.exp(-Math.pow(q / (Math.min(half, 70) * .78), 2)), g = cl(lp(Math.pow(q1, 1.55), q1 * 1.16, c)), y = bh * g + fl * (p > .05 ? 1.4 * Math.cos(q * .17 + k * 22) : 0); P.push(R(x) + ' ' + R(s.dn ? bh - y : y + (p < .001 ? 2 : 0))); }
    const e = s.dn ? bh + 1 : -1; d = 'M' + P.join('L') + 'L' + R(bw0) + ' ' + R(e) + 'L0 ' + R(e) + 'Z'; }
  s.wat.setAttribute('d', d); s.inn.setAttribute('d', ''); words(s, l, r, hh, wk, yc - Y); tint(s, s.dn ? 1 - sg(p, .2, .6) : 1 - sg(p, .12, .5));
};
/* o ms after a tap: the bubble draws itself together and runs in, and what goes out of it comes in at the opening */
const fill = (s, o) => {
  const { cx, h: bh, W, fx } = s, edge = s.dn ? bh : 0, Y = edge - GAP - H / 2, go = o <= T0, F = s.bath.frames, f = F[go ? 0 : Math.min(F.length - 1, Math.floor((o - T0) / App.tank.STEP))], p = f.p, th = f.th, L = Math.min(s.bath.L * .75, 60), m = sg(o, 0, T0);
  const l = fx - W / 2, r = fx + W / 2, A = [], B = [];
  if (p < 1) for (let i = 0; i <= NP; i++) { const z = 1 - Math.pow(1 - i / NP, 2), q = lp(p, 1, z), wd = s.wid(q) * th, yd = edge - (q - p) * L;
    if (go) { const e = cl(m * 1.25 - z * .25), x = ss(cl(m * 1.12 - z * .12)), c = Math.sqrt(Math.max(0, 1 - Math.pow(2 * z - 1, 2))) * H / 2, y = lp(Y + H / 2 - z * H, yd, e * e * (1.6 - .6 * e)); A.push([lp(l + H / 2 - c, cx - wd, x), y]); B.push([lp(r - H / 2 + c, cx + wd, x), y]); }
    else { A.push([cx - wd, yd]); B.push([cx + wd, yd]); } }
  let d = ''; if (A.length) { const P = A.concat(B.reverse()); P.forEach((q, i) => { const n = P[(i + 1) % P.length]; d += (i ? 'Q' + R(q[0]) + ' ' + R(q[1]) + ' ' : 'M') + R((q[0] + n[0]) / 2) + ' ' + R((q[1] + n[1]) / 2); }); d += 'Z'; }
  s.bub.setAttribute('d', d); s.str.setAttribute('d', '');
  /* the first bit under the opening, so the water never looks cut off at the edge */
  const { w0, w1, hn } = f; s.inn.setAttribute('d', !go && p < 1 ? 'M' + R(cx - w0) + ' ' + R(edge - 1) + 'H' + R(cx + w0) + 'C' + R(cx + w0) + ' ' + R(edge + hn * .4) + ' ' + R(cx + w1) + ' ' + R(edge + hn * .6) + ' ' + R(cx + w1) + ' ' + R(edge + hn) + 'H' + R(cx - w1) +
    'C' + R(cx - w1) + ' ' + R(edge + hn * .6) + ' ' + R(cx - w0) + ' ' + R(edge + hn * .4) + ' ' + R(cx - w0) + ' ' + R(edge - 1) + 'Z' : '');
  s.wat.setAttribute('d', go ? '' : f.d);
  words(s, lp(l, cx - 10, ss(m)), lp(r, cx + 10, ss(m)), H, Math.max(.06, m * 1.7), 0); tint(s, ss(sg(o, T0 + 230, T0 + 390)));
};

const drop = () => { const s = on; if (!s) return; on = null; cancelAnimationFrame(s.raf); s.box.remove(); s.un.remove(); if (s.veil) s.veil.remove(); if (s.el.isConnected) s.el.style.cssText = s.css; if (host && host.matches(':popover-open')) try { host.hidePopover(); } catch (e) { /* gone already */ } };
/* everything goes soft but the button: the soft layer has a hole of the button's own shape, and moves with it */
const hole = (s, v) => { const x = v.left - s.pad, y = v.top - s.pad, key = [x, y, innerWidth, innerHeight].join(); if (s.cut === key) return; s.cut = key;
  s.veil.style.clipPath = 'path(evenodd,"M0 0H' + innerWidth + 'V' + innerHeight + 'H0Z' + rr(x, y, s.w, s.h, s.r) + '")'; };
const clear = s => { if (!s.veil || s.lifted) return; s.lifted = true; s.veil.style.opacity = '0'; s.veil.style.pointerEvents = 'none'; };
const place = s => { const v = s.el.getBoundingClientRect(), seen = v.width > 0 && v.bottom > 0 && v.top < innerHeight; s.box.style.visibility = seen ? '' : 'hidden'; if (s.veil) { s.veil.style.visibility = seen ? '' : 'hidden'; hole(s, v); } s.box.style.transform = 'translate(' + R(v.left - s.pad) + 'px,' + R(v.top - s.pad) + 'px)'; return v.width > 0; };
const act = s => { if (s.acted || !s.does) return; s.acted = true; if (!s.el.isConnected) return; s.pass = true; try { s.el.click(); } finally { s.pass = false; } if (s.o.tapped) s.o.tapped(); };
const tick = now => {
  const s = on; if (!s) return; s.raf = requestAnimationFrame(tick);
  if (!s.el.isConnected || !place(s)) { act(s); return drop(); }       // the button is gone: so is what it said
  if (s.t0 === null) s.t0 = now - (s.o.quick ? FULL + IN : 0);
  if (s.o0 === null) { const t = now - s.t0; s.a = s.solid ? 1 : ss(sg(t, 0, 150)); s.wat.style.opacity = s.ring.style.opacity = s.a; rise(s, sg(t, FULL, FULL + IN), Math.max(0, t - FULL - IN)); return; }
  if (s.o0 < 0) { s.o0 = now; s.how = s.bath && s.bath.frames && now - s.t0 > FULL + IN ? 'bath' : 'plain'; s.k0 = sg(now - s.t0, FULL, FULL + IN); if (s.how === 'bath') shake(s); }
  const o = now - s.o0, bath = s.how === 'bath', len = bath ? OUT : PLAIN;
  if (o >= (bath ? LIFT : 0)) clear(s);
  if (o >= (bath ? ACT : PLAIN)) act(s);
  if (on !== s) return;                                                 // its own tap put something else up
  if (o <= len) { if (bath) fill(s, o); else rise(s, s.k0 * (1 - ss(o / PLAIN)), 0); return; }
  s.bub.setAttribute('d', ''); s.str.setAttribute('d', ''); s.inn.setAttribute('d', ''); s.wat.setAttribute('d', rr(-2, -2, s.w + 4, s.h + 4, 3)); tint(s, 1);
  const z = 1 - sg(o, len + 120, len + 310); s.un.style.opacity = z; tint(s, z); if (z <= 0) drop();
};
/* the water hits the button: it gives a little */
const shake = s => { if (!s.el.animate) return; const hit = LAND / OUT;
  s.el.animate([[0, 0, 0], [hit, 0, 0], [hit + .07, 0, 2.8], [hit + .16, 0, -1.2], [hit + .27, -1.8, -.4], [hit + .38, 1.8, 0], [hit + .49, -1.2, 0], [hit + .6, .6, 0], [1, 0, 0]].map(x => ({ translate: x[1] + 'px ' + x[2] + 'px', offset: x[0] })), { duration: OUT, easing: 'ease-in-out' });
  s.ring.animate([{ opacity: 1 }, { opacity: 0 }], { duration: OUT, fill: 'both' }); };

const hostOf = () => { if (!host || !host.isConnected) { host = document.createElement('div'); host.className = 'wb'; host.setAttribute('role', 'status'); host.setAttribute('popover', 'manual'); document.body.append(host); }
  if (host.showPopover) try { if (host.matches(':popover-open')) host.hidePopover(); host.showPopover(); } catch (e) { /* no top layer: it stands over the page all the same */ } return host; };   // shown again each time, so it is above a sheet opened since
const show = (el, say, o) => {
  o = o || {}; drop(); if (!el || !el.isConnected || !say) return false;
  const v = el.getBoundingClientRect(), pad = o.pad || 0, w = Math.round(v.width + 2 * pad), h = Math.round(v.height + 2 * pad); if (v.width < 16 || v.height < 16) return false;
  const css = el.style.cssText, cs = getComputedStyle(el), solid = el.matches('.btn.primary'), dn = !!o.down, r = Math.min(o.r || 20, w / 2, h / 2), cx = Math.round(w * (o.fx || .5)), hst = hostOf();
  const veil = o.away ? document.createElement('div') : null; if (veil) { veil.className = 'wb-v'; hst.append(veil); }
  const box = document.createElement('div'); box.className = 'wb-b'; hst.append(box);
  const id = 'wb' + (++uid), ov = mk('svg', { class: 'wb-o', 'aria-hidden': 'true' }, box), cp = mk('clipPath', { id: id + 'o' }, ov);
  mk('rect', dn ? { x: -2000, y: h - .5, width: 4000, height: 2000 } : { x: -2000, y: -2000, width: 4000, height: 2000.5 }, cp);   // outside only: what is inside the button is drawn behind its own words
  const g = mk('g', dn ? { transform: 'translate(0,' + 2 * h + ') scale(1,-1)' } : {}, mk('g', { 'clip-path': 'url(#' + id + 'o)' }, ov)), bub = mk('path', {}, g), str = mk('path', {}, g);
  const txt = document.createElement('div'); txt.className = 'wb-w'; say.split(' ').forEach((x, i, a) => { const e = document.createElement('span'); e.textContent = x + (i < a.length - 1 ? ' ' : ''); txt.append(e); }); box.append(txt);
  const W = Math.ceil(txt.offsetWidth) + 36, x0 = v.left - pad, fx = cl(x0 + cx, W / 2 + 12, Math.max(W / 2 + 12, innerWidth - W / 2 - 12)) - x0, left = fx - W / 2 + 18;
  txt.style.left = left + 'px'; txt.style.top = (dn ? h + GAP + H / 2 : -GAP - H / 2) - 11 + 'px';
  const ws = [...txt.children].map(e => ({ e, a: left + e.offsetLeft, b: left + e.offsetLeft + e.offsetWidth - 4 }));
  if (cs.position === 'static') el.style.position = 'relative'; el.style.isolation = 'isolate'; el.style.transition = 'none'; if (solid) el.style.background = 'transparent';
  const bl = parseFloat(cs.borderLeftWidth) || 0, bt = parseFloat(cs.borderTopWidth) || 0, un = mk('svg', { class: 'wb-u' + (o.over ? ' over' : ''), viewBox: '0 0 ' + w + ' ' + h, 'aria-hidden': 'true' }, el);
  un.style.cssText = 'left:' + (-pad - bl) + 'px!important;top:' + (-pad - bt) + 'px!important;width:' + w + 'px!important;height:' + h + 'px!important'; el.prepend(un);
  mk('path', { d: rr(0, 0, w, h, r) }, mk('clipPath', { id: id + 'u' }, un)); const gi = mk('g', { 'clip-path': 'url(#' + id + 'u)' }, un), wat = mk('path', { class: 'wb-f', 'fill-rule': 'evenodd' }, gi), inn = mk('path', { class: 'wb-f' }, gi);
  if (dn) inn.setAttribute('transform', 'translate(0,' + 2 * h + ') scale(1,-1)');
  const ring = mk('path', { class: 'wb-r', d: rr(1, 1, w - 2, h - 2, r - 1) }, un), q = { w, h, r, cx, up: dn };
  const s = on = { el, o, veil, cut: '', lifted: false, css, c0: cs.color, solid, dn, pad, w, h, r, cx, W, fx, box, txt, ws, un, bub, str, wat, inn, ring, bath: null, wid: App.tank && App.tank.widthAt(App.tank.open(q)), a: 1, t0: null, o0: null, acted: false, does: true, pass: false, raf: 0 };
  s.still = !!(App.reduced && App.reduced());
  place(s); rise(s, s.still || o.quick ? 1 : 0, 0);
  if (s.still) { box.classList.add('still'); const follow = () => { if (on !== s) return; if (!el.isConnected || !place(s)) return drop(); s.raf = requestAnimationFrame(follow); }; s.raf = requestAnimationFrame(follow); return true; }
  s.raf = requestAnimationFrame(tick);
  if (App.tank) App.tank.bake(q).then(b => { s.bath = b; }).catch(() => {});   // not ready, or this phone cannot: the water goes back the plain way
  return true;
};
const hide = () => { const s = on; if (!s) return; if (s.still) return drop(); if (s.o0 !== null) return; s.does = false; s.o0 = -1; clear(s); };
/* the tap on the button itself waits for the water; any other goes straight to the app, or, while the rest is soft, only closes it */
window.addEventListener('click', e => { const s = on; if (!s || s.pass) return;
  if (!s.el.contains(e.target)) { if (!s.veil || s.lifted || e.isTrusted === false) return; e.preventDefault(); e.stopImmediatePropagation(); if (s.o0 === null) { hide(); s.o.away(); } return; }
  if (s.still || s.o0 !== null && !s.does) { if (s.o.tapped) s.o.tapped(); drop(); return; }       // no movement, or it was going away anyway: the tap goes through as it is
  e.preventDefault(); e.stopImmediatePropagation(); if (s.o0 === null) s.o0 = -1; }, true);

App.bubble = { show, hide, drop, soft: () => !!on && !!on.veil && !on.lifted, el: () => (on ? on.el : null), going: () => !!on && on.o0 !== null };
})();
