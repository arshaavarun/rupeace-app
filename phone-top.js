/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* The top card of every section: Home, Worth, Loans, Savings, Next 12 months, Recurring, Bombs, Events and their empty pages (owner, 30 Dec 2026:
   "one change automatically reflects everywhere else"). Its parts, sizes, spacing and colours are made here and in .tc in core/app.css, nowhere else;
   a page brings only its words and its picture. Every card is equally tall:
     label · big number with a few words beside it · a line under it, if any · the picture · the dark band with the figures
   The picture's room is TALL. A line under the number takes its height from the picture, so the card never grows.
     App.topCard({
       cls, attrs     more classes; the card's own attributes, ready to print
       label, right   the small line on top, and what stands at its right end
       big            the amount, or with words: true a sentence
       after          the few words beside it
       note           a line under the number
       pic            the picture's markup (it asks App.topCard.TALL for its height)
       foot           the figures: [[name, value, still to pay?]]    or line: a sentence instead
     })
     .settle(card, picture)   once it is on screen: makes the words fit, gives back the height the picture has
   Used by core/phone-scene.js and core/phone-month.js. Tests: google/test/top_card.js. */
(function () {
'use strict';
const App = window.App;
const TALL = 91, LOW = 48, SIDE = 18, num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);      // LOW: a picture is never smaller than this; SIDE: the room kept at the card's sides
const sized = n => (n > 12 ? ' xs' : n > 9 ? ' sm' : '');                               // a long number: smaller letters on a line just as tall
const foot = list => list.map(([k, v, due]) => '<div' + (due ? ' class="due"' : '') + '>' + k + '<b>' + v + '</b></div>').join('');
const card = o => '<section class="ph-hero tc' + (o.cls ? ' ' + o.cls : '') + '"' + (o.attrs ? ' ' + o.attrs : '') + '><div class="lbl"><span>' + o.label + '</span>' + (o.right ? '<span>' + o.right + '</span>' : '') + '</div>' +
  '<div class="big' + (o.words ? (o.after ? ' w wa' : ' w') : sized(String(o.big).length)) + '">' + o.big + '</div>' + (o.after ? ' <span class="tc-af">' + o.after + '</span>' : '') +
  (o.note ? '<div class="tc-note">' + o.note + '</div>' : '') + (o.pic || '') +
  '<div class="tc-foot">' + (o.line ? '<p>' + o.line + '</p>' : foot(o.foot)) + '</div></section>';
/* words that do not fit beside the number make the number smaller, one size at a time, before they go to a line of their own; three long figures that
   do not fit beside each other get smaller letters, on lines just as tall */
const fit = el => {
  const ft = el.querySelector('.tc-foot'), end = ft && ft.lastElementChild; if (end && ft.classList && ft.children.length > 1 && num(end.offsetLeft) + num(end.offsetWidth) > num(ft.clientWidth) - SIDE) ft.classList.add('sm');
  const big = el.querySelector('.big'), af = el.querySelector('.tc-af'); if (!big || !af || !big.classList || big.classList.contains('w')) return;
  const two = () => af.offsetHeight > 0 && af.offsetTop >= big.offsetTop + big.offsetHeight - 4;
  if (two() && !/\b(sm|xs)\b/.test(big.className)) big.classList.add('sm'); if (two()) { big.classList.remove('sm'); big.classList.add('xs'); }
};
const settle = (el, pic) => {
  fit(el); const big = el.querySelector('.big'), x = big && pic ? num(pic.offsetTop) - num(big.offsetTop) - num(big.offsetHeight) : 0;      // x: what stands between the number and the picture
  return Math.max(LOW, TALL - (x > 3 ? Math.round(x) : 0));
};
App.topCard = Object.assign(card, { TALL, LOW, sized, foot, fit, settle });
})();
