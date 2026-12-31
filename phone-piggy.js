/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: the Savings page's top card, one piggy (owner's pick, 24 Dec 2026). It fills with this month's money, whatever places it goes to, and
   starts empty again on the 1st. A dotted coin waits over it while there is still money to put in; once more has gone in, by anyone in
   the family, a real coin drops in the next time the page is opened. All in: it is full and smiles. Nobody's places are named or
   compared: it is the same for one place or twenty. core/phone-scene.js draws the card; the switch is 'savepiggy' in core/features.js.
     App.piggy.sum(places)          {put, target, still, fill}: this month's money. Too much in one place never covers for another
     App.piggy.seen(month, fill)    how full it was when last shown on this phone, and remembers this one (no amounts are kept)
     App.piggy.card({places, value, month, note}) */
(function () {
'use strict';
const App = window.App, S = App.scene, { num, clamp } = S;
const H = 124, Z = 1.95, FALL = 500;                        // the picture's height, the piggy's size, ms a coin falls
const sum = places => {
  let put = 0, target = 0, still = 0;
  (places || []).forEach(p => { const t = Math.max(0, num(p.monthly_target)), v = Math.max(0, num(p.this_month)); put += v; target += t; if (t - v > 0.5) still += t - v; });
  /* nobody has set a monthly amount: anything put in fills it */
  return { put, target, still, fill: target > 0.5 ? (still > 0.5 ? clamp((target - still) / target, 0, .97) : 1) : put > 0.5 ? 1 : 0 };
};
const seen = (month, fill) => { const s = App.jget('ff.pig', null), was = s && s.m === month ? clamp(num(s.f), 0, 1) : 0; App.jset('ff.pig', { m: month, f: Math.round(fill * 1000) / 1000 }); return was; };
const BODY = 'M1-43C-20-43-29-31-29-22S-20-3 1-3C21-3 29-12 29-22S21-43 1-43Z', top = f => -4 - 38.5 * f;   // top(f): where the gold stands when it is f full
let wavy = ''; for (let x = -64; x <= 64; x += 2) wavy += 'L' + x + ' ' + (1.6 * Math.sin(x / 32 * Math.PI * 2)).toFixed(2);
const box = (inner, cls, org) => '<div class="scn-p ' + cls + '"' + (org ? ' style="transform-origin:' + org + '"' : '') + '>' + S.svg(80 * Z, 60 * Z, inner, '-40 -56 80 60') + '</div>';
const draw = (st, w, d, m) => {
  const s = d.sum, ch = S.change('savepiggy', d.month + s.fill.toFixed(3), s.fill, 4200, 0), gone = ch.gone;
  const was = m.still ? s.fill : Math.min(gone ? ch.from : seen(d.month, s.fill), s.fill), more = s.fill - was > .004, happy = s.fill >= 1, px = w / 2, py = 112, slot = py - 41.3 * Z;
  if (m.still) seen(d.month, s.fill);
  const face = (eye, mouth) => '<path class="l-bed" d="' + eye + '" fill="none" stroke-width="1.700" stroke-linecap="round"/><path class="l-bed" d="' + mouth + '" fill="none" stroke-width="1.400" stroke-linecap="round"/>', calm = 'M-22.500-15.500Q-20-13.500-17.500-15.500';
  const glad = face('M-20.500-28.500Q-18-32-15.500-28.500', 'M-23-16.500Q-19.500-11.500-15.500-16'), plain = '<circle class="c-bed" cx="-18" cy="-29" r="2.100"/><circle class="c-white" cx="-18.700" cy="-29.700" r=".65"/><path class="l-bed" d="' + calm + '" fill="none" stroke-width="1.400" stroke-linecap="round"/>';
  st.innerHTML = S.layer('scn-l', S.svg(w, H, S.sun(px + 124 > w - 26 ? w - 40 : px + 124, 30, 11) + S.hill(w, H, 94))) +
    '<div class="scn-l pg-coins" style="height:' + slot.toFixed(1) + 'px"><i class="pg-wait" style="left:' + (px + 6) + 'px">' + S.svg(24, 24, S.dots('M3 12A9 9 0 1 1 21 12A9 9 0 1 1 3 12') + '<text class="t-dot" x="12" y="15.500" text-anchor="middle" style="font-size:9px">₹</text>') + '</i>' +
      '<i class="pg-coin" style="left:' + (px + 6) + 'px">' + S.svg(24, 24, '<circle class="c-dot" cx="12" cy="12" r="9.500"/><path class="c-sun" d="M12 2.500A9.500 9.500 0 0 0 12 21.500Z"/><circle class="l-gold" cx="12" cy="12" r="7" fill="none"/><text class="t-bed" x="12" y="15.700" text-anchor="middle" style="font-size:10.500px">₹</text>') + '</i></div>' +
    '<div class="scn-l"><b class="pg-sh" style="left:' + px + 'px;top:' + (py - 3) + 'px"></b></div>' +
    '<div class="pg" style="left:' + px + 'px;top:' + py + 'px"><div class="pg-sq">' +
      box('<path class="l-fold" d="M28-23q7-1 5-7q-3-3-5 1q-1 4 5 3" stroke-width="2" fill="none" stroke-linecap="round"/>', 'pg-tail', '85% 60%') +
      box('<clipPath id="pgB"><path d="' + BODY + '"/></clipPath><clipPath id="pgL"><rect x="-31" y="-50" width="32" height="50"/></clipPath><path class="c-fold" d="M-17-9H-8V-1Q-8 0-9 0H-15Q-16 0-16-1ZM9-9H18L17-1Q17 0 16 0H10Q9 0 9-1Z"/>' +
        '<g clip-path="url(#pgB)"><rect class="c-pap" x="-31" y="-45" width="32" height="44"/><rect class="c-fold" x="1" y="-45" width="31" height="44"/><g class="pg-lv">' +
          '<path class="c-dot pg-wv" d="M-64 60V0' + wavy + 'V60Z"/><g clip-path="url(#pgL)"><path class="c-sun pg-wv" d="M-64 60V0' + wavy + 'V60Z"/></g></g></g>' +
        '<path class="c-fold" d="M-21-36Q-26-43-24-48Q-15-47-9-41Z"/><path class="c-l1" d="M-19-38Q-22-42-21.500-45Q-16-44-12.500-41Z" opacity=".7"/>' +
        '<rect class="c-fold" x="-37" y="-29" width="12" height="14" rx="5"/><ellipse class="c-l2" cx="-33" cy="-22" rx="1.200" ry="1.900"/><ellipse class="c-l2" cx="-29" cy="-22" rx="1.200" ry="1.900"/>' +
        '<ellipse class="c-red" cx="-13" cy="-21.500" rx="2.800" ry="1.700" opacity=".55"/><rect class="c-bed" x="-4" y="-41.300" width="14" height="2.500" rx="1.250"/>', 'pg-body') +
      box(plain, 'pg-open') + box(face('M-20-28.500H-16', calm), 'pg-shut') + box(glad, 'pg-glad') + '</div></div>' +
    (happy && more ? '<div class="scn-l">' + '<b class="pg-spark"></b>'.repeat(10) + '</div>' : '');
  const q = k => st.querySelector(k), all = k => [...st.querySelectorAll(k)], show = (e, on) => { e.style.opacity = on ? 1 : 0; };
  const lv = f => 'translateY(' + (f < .004 ? 4 : f > .996 ? -50 : top(f)).toFixed(2) + 'px)', left = s.still > 0.5 && s.fill < 1, lies = f => { q('.pg-lv').style.transform = lv(f); };
  lies(s.fill); show(q('.pg-wait'), left); show(q('.pg-coin'), false); show(q('.pg-shut'), false); show(q('.pg-glad'), happy); show(q('.pg-open'), !happy);
  /* always: it breathes, wags its tail and blinks now and then, and the waiting coin bobs */
  m.go(q('.pg'), S.frames(24, k => ({ transform: 'scale(' + (1 - .005 * Math.sin(k * 2 * Math.PI)).toFixed(4) + ',' + (1 + .009 * Math.sin(k * 2 * Math.PI)).toFixed(4) + ')' })), 2900);
  m.go(q('.pg-tail'), S.frames(24, k => ({ transform: 'rotate(' + ((happy ? 12 : 5) * Math.sin(k * 2 * Math.PI)).toFixed(1) + 'deg)' })), happy ? 700 : 1400);
  if (!happy) [['.pg-open', 1, 0], ['.pg-shut', 0, 1]].forEach(([k, a, b]) => m.go(q(k), [{ opacity: a, offset: 0 }, { opacity: a, offset: .47 }, { opacity: b, offset: .4701 }, { opacity: b, offset: .5 }, { opacity: a, offset: .5001 }, { opacity: a, offset: 1 }], 4300));
  if (left) m.go(q('.pg-wait svg'), [{ transform: 'translateY(-1.600px)' }, { transform: 'translateY(1.600px)' }, { transform: 'translateY(-1.600px)' }], 2400);
  if (!more || m.still) return;
  /* money has gone in: the coin drops, the piggy wobbles, the gold rises; all in: it hops and smiles */
  const play = (e, f, ms, o) => m.play(e, f, ms, o, gone), D = 700, L = D + FALL, once = { fill: 'backwards' }, hop = k => (k < .55 ? 13 * Math.sin(Math.PI * k / .55) : 5 * Math.sin(Math.PI * (k - .55) / .45));
  play(q('.pg-coin'), [{ transform: 'translateY(8px)', opacity: 1 }, { transform: 'translateY(' + (slot + 14).toFixed(1) + 'px)', opacity: 1 }], FALL, { delay: D, easing: 'cubic-bezier(.5,0,.9,.6)' });
  play(q('.pg-wait'), [{ opacity: 1 }, { opacity: 1, offset: D / (L + 1200) }, { opacity: 0, offset: D / (L + 1200) + .001 }, { opacity: 0, offset: .8 }, { opacity: left ? 1 : 0 }], L + 1200, { easing: 'linear' });
  play(q('.pg-sq'), S.frames(40, k => { const e = Math.exp(-4.5 * k) * Math.sin(17 * k); return { transform: 'scale(' + (1 + .055 * e).toFixed(4) + ',' + (1 - .075 * e).toFixed(4) + ')' }; }), 1100, { delay: L, easing: 'linear' });
  play(q('.pg-lv'), [{ transform: lv(was) }, { transform: lv(s.fill) }], 1000, Object.assign({ delay: L }, once));
  all('.pg-wv').forEach(e => play(e, [{ transform: 'translateX(-32px)' }, { transform: 'none' }], 3000, Object.assign({ delay: L - 200, easing: 'cubic-bezier(.2,.5,.4,1)' }, once)));
  if (!happy) return;
  const F = L + 900;
  play(q('.pg-sq'), S.frames(30, k => ({ transform: 'translateY(' + (-hop(k)).toFixed(2) + 'px)' })), 900, { delay: F, easing: 'linear' });
  play(q('.pg-sh'), S.frames(30, k => ({ transform: 'scaleX(' + (1 - hop(k) / 40).toFixed(3) + ')' })), 900, { delay: F, easing: 'linear' });
  [['.pg-open', 1, 0], ['.pg-glad', 0, 1]].forEach(([k, a, b]) => play(q(k), [{ opacity: a }, { opacity: a, offset: .99 }, { opacity: b }], F, { easing: 'linear' }));
  all('.pg-spark').forEach((e, i) => { const a = -Math.PI * (.05 + .1 * i), at = r => 'translate(' + (px + Math.cos(a) * r * 1.15).toFixed(1) + 'px,' + (68 + Math.sin(a) * r * .72).toFixed(1) + 'px)';
    play(e, [{ transform: at(60) + ' scale(1)', opacity: 1 }, { transform: at(96) + ' scale(0)', opacity: 1 }], 1100, { delay: F, easing: 'ease-out' }); });
};
S.add('savepiggy', { h: H, draw });
const card = d => {
  const s = sum(d.places);
  return S.card('savepiggy', { label: 'Worth now', big: App.money(d.value), note: d.note, data: { sum: s, month: d.month },
    foot: [['Put in this month', App.money(s.put)], ['Still to put in', s.target > 0.5 ? App.money(s.still) : 'No target', s.still > 0.5], ['Places', d.places.length]] });
};
App.piggy = { sum, seen, card };
})();
