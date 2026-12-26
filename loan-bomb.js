/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* A loan's one-time payment shows as a Bomb (owner, 2026-12-21, approved preview "gold-bomb"). Feature 'loanbomb'.
   A gold loan's last payment (principal + interest, once) is still the loan's own Recurring row underneath, made and kept
   by the loan (ledger-due.js): its amount follows the loan, it goes when the loan is closed or deleted and comes back
   when the loan is reopened, and the months ahead count it once, as the loan's payment. Only where it shows changes:
   - Recurring: not listed, and not in "Going out a month" (it never was).
   - Bombs: listed with the other Bombs on its month, with a lock; it opens as the loan's locked card (core/loan-lock.js),
     whose Open <loan> goes to the loan. Once its payment is confirmed it leaves the list, like any Bomb.
   - The loan's screen: "Bomb · 1 Dec 2027" in its Payments card, where it is changed as before.
   Off: it shows in Recurring as "Once · Dec 2027", as before. */
(function () {
'use strict';
const App = window.App;
const on = () => !!(App.features && App.features.on('loanbomb'));
/** Is this Recurring row a loan's one-time payment, shown as a Bomb? */
const is = r => on() && !!r && r.type === 'loan' && !!r.loan_id && r.active !== 0 && !!r.start_month && r.start_month === r.end_month;
const dayNum = r => { const d = String(r.day == null ? '' : r.day); return /^\d+$/.test(d) ? Number(d) : 0; };
/** its date, for the list's order: the month and its day (1 when the day is a rule like "last working day") */
const when = r => r.start_month + '-' + String(Math.max(1, dayNum(r))).padStart(2, '0');
/** '1 Dec 2027', or 'Dec 2027' when its day is a rule */
const date = r => (dayNum(r) ? App.dm(when(r)) + ' ' + r.start_month.slice(0, 4) : App.month(r.start_month));
/** the ref of its row in Activity (ledger-due.js makeRecurring_) */
const ref = r => 'rec:' + r.id + ':' + r.start_month;

App.loanBomb = { on, is, when, date, ref };
})();
