/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: what a usual month is for this family (owner's idea, 30 Dec 2026): the share of the money that comes in that normally goes out again. Home's
   dotted line stands there (core/phone-month.js): past it, the month is costing more than usual and the sea gets rough, however much is left.
     App.usual.share(entries, month)   0 to 1: the average of the three full months before month ('2026-12'), from their ledger rows
     App.usual.from(month)             the first of those months, to know what to ask for
   Money in and out are what Home's card says: out is what was spent, EMIs paid and savings put in; waiting rows and transfers are not counted.
   A month counts when money came in and it was kept from its first week on: the month a family joins in is only half there. No such month: START.
   Never above START, so a family that always spends nearly all of it is still warned in time; never under LEAST, so the first tea is no storm.
   Tests: google/test/usual_line.js */
(function () {
'use strict';
const App = window.App;
const MONTHS = 3, WEEK = 7, START = .75, LEAST = .1;          // START: about what homes in the biggest cities spend, a starting point only
const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
const back = (ym, n) => { const [y, m] = String(ym).split('-').map(Number), k = y * 12 + m - 1 - n; return Math.floor(k / 12) + '-' + String(k % 12 + 1).padStart(2, '0'); };
const month = rows => {
  const sum = t => rows.reduce((a, e) => a + (e.type === t ? num(e.amount) : 0), 0), spent = sum('expense'), inn = sum('income') + Math.max(0, -spent);      // refunds beyond the spending came in, as on the card
  return inn > .5 && rows.some(e => Number(String(e.date).slice(8, 10)) <= WEEK) ? Math.min(1, Math.max(0, (Math.max(0, spent) + sum('loan') + sum('savings')) / inn)) : null;
};
const share = (entries, ym) => {
  const got = []; for (let n = 1; n <= MONTHS; n++) { const m = back(ym, n), s = month((entries || []).filter(e => e && e.status === 'done' && String(e.date).slice(0, 7) === m)); if (s !== null) got.push(s); }
  return got.length ? Math.min(START, Math.max(LEAST, got.reduce((a, b) => a + b, 0) / got.length)) : START;
};
App.usual = { share, from: ym => back(ym, MONTHS), START, LEAST };
})();
