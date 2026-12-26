/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* A loan is paid through Recurring (owner, 2026-12-20): Due shows a loan's payments only from its Recurring rows, and the
   loan's chart follows the Recurring EMI amount.
   - After the loan form (its button reads Next) comes the EMI payment page: the Recurring form filled in from the loan,
     showing only the amount, who pays, how, from which account and the day. A loan paid in two parts (interest until the
     EMIs start, then the EMI) gets one page for each.
   - After a change to the loan (an edit, a rate change, a stage, a delete of either) the same page shows the new figures
     to save, or Keep old. Nothing is asked when the loan's figures did not move.
   - The loan page shows which Recurring rows pay it (App.loanPay.card).
   The figures come from the engine: /api/loans/<id>/schedule gives pay_plan (each line with its Recurring row filled in,
   preset) and recs (the loan's Recurring rows). */
(function () {
'use strict';
const App = window.App;
const esc = App.esc;
const SHOWN = ['amount', 'person_id', 'method', 'account_id', 'day'];
const num = x => Number(String(x == null ? '' : x).replace(/[^\d.]/g, '')) || 0;
const now = () => App.today().slice(0, 7);
const plan = id => App.api.get('/api/loans/' + id + '/schedule').catch(() => null);
const ends = p => (p.end_month === p.start_month ? App.month(p.start_month) : p.end_month ? App.month(p.start_month) + ' – ' + App.month(p.end_month) : 'From ' + App.month(p.start_month));
const count = p => (p.end_month ? App.mIx(p.end_month) - App.mIx(p.start_month) + 1 : 0);
const fam = p => /^Pay back /.test(p.name);
const what = p => (fam(p) || p.last ? 'payment' : p.loan_part === 'pre_emi' ? 'interest' : 'EMI');   // last: a gold loan's principal + interest
const day = d => App.dayRule.label(d);                          // 'on day 5', 'on the first working day'
const dayOnly = d => day(d).replace(/^on (day )?/, '');            // '5', 'the first working day'

/* the box on top of the page: what the loan works out to, and what changes if the amount typed is different */
const box = (p, v, top, lines) => {
  const typed = num(v.amount), gap = Math.round(typed - p.amount);
  const n = count(p), w = what(p);
  const say = typed && Math.abs(gap) >= 1
    ? '<b>' + App.inr(Math.abs(gap)) + (gap > 0 ? ' more' : ' less') + ' than worked out.</b> The loan chart uses your amount.'
    : fam(p) ? '' : 'Bank’s ' + w + ' different? Change the amount.';
  return '<div class="lp-box"><div class="k">' + esc(top) + '</div>' +
    (lines || ('<div class="a">' + (p.loan_part === 'pre_emi' ? 'Interest ' : p.last ? 'Principal + interest ' : '') + App.inr(p.amount) + ' ' + esc(day(p.day)) + '</div>' +
      '<div class="s">' + esc(ends(p)) + (n ? ' · ' + App.plural(n, w === 'EMI' ? 'EMI' : 'payment') : '') +
      (p.thenEmi ? ' · until EMIs start' : '') + '</div>')) +
    (say ? '<div class="n">' + say + '</div>' : '') + '</div>';
};
/* what moves on a Recurring row: old → new */
const moves = (rec, p, started) => {
  const out = [];
  if (Math.abs(num(rec.amount) - p.amount) >= 1) out.push([what(p) === 'EMI' ? 'EMI' : 'Amount', App.inr(rec.amount), App.inr(p.amount)]);
  if (Number(rec.day) !== Number(p.day)) out.push(['Day', dayOnly(rec.day), dayOnly(p.day)]);
  if (!started && rec.start_month !== p.start_month) out.push(['Starts', App.month(rec.start_month), App.month(p.start_month)]);
  if ((rec.end_month || '') !== (p.end_month || '')) out.push(['Ends', rec.end_month ? App.month(rec.end_month) : '', p.end_month ? App.month(p.end_month) : 'no end']);
  return out;
};
const sameLine = (a, b) => a && b && Math.abs(a.amount - b.amount) < 1 && Number(a.day) === Number(b.day) && a.start_month === b.start_month && (a.end_month || '') === (b.end_month || '');

/* After the loan was added or changed: the pages to go through, one after another. before: the schedule as it was
   (a promise, or null for a new loan) */
async function check(loanId, before, isNew) {
  const [b, a] = await Promise.all([before || null, plan(loanId)]);
  if (!a || !a.loan || a.loan.active === 0) return;
  const P = (a.pay_plan || []).map(p => Object.assign({}, p, { thenEmi: p.loan_part === 'pre_emi' && (a.pay_plan || []).some(q => q.loan_part === 'emi' && !q.last && q.start_month > p.start_month) })), old = (b && b.pay_plan) || [];
  const recs = (a.recs || []).filter(r => r.active !== 0).sort((x, y) => (x.start_month < y.start_month ? -1 : x.start_month > y.start_month ? 1 : x.id - y.id));
  const nth = (list, p, i) => list.filter(q => (q.loan_part || 'emi') === p.loan_part)[P.slice(0, i).filter(q => q.loan_part === p.loan_part).length] || null;
  const steps = [], used = new Set();
  P.forEach((p, i) => {
    const rec = nth(recs, p, i);
    if (rec) used.add(rec.id);
    if (!rec) return steps.push({ p });
    const started = rec.start_month <= now();
    if (isNew) return steps.push({ p, rec, started, fresh: true });       // made for it already (a loan from before): check it
    if (sameLine(nth(old, p, i), p) && b) return;                        // the loan's figures did not move
    if (moves(rec, p, started).length) steps.push({ p, rec, started });
  });
  /* a Recurring row with no line left in the plan (the interest before the EMIs once they start, money from family now
     given back whenever, a loan paid off): it stops */
  const stop = isNew ? [] : recs.filter(r => !used.has(r.id));
  for (const r of stop) {
    const k = App.mIx(now()) - 1, last = Math.floor(k / 12) + '-' + String(k % 12 + 1).padStart(2, '0');
    try { await App.api.put('/api/setup/recurring/' + r.id, r.start_month < now() ? { end_month: last } : { active: 0 }); } catch (e) { /* it shows as it was */ }
  }
  run(steps, 0, isNew);
}
function run(steps, i, isNew) {
  if (i >= steps.length) return;
  const s = steps[i], p = s.p, rec = s.rec, next = () => setTimeout(() => run(steps, i + 1, isNew), 380);
  const change = rec && !s.fresh;
  const top = change ? 'Loan changed' : steps.length > 1 || isNew ? 'Step ' + (i + 2) + ' of ' + (steps.length + 1) : 'From the loan';
  const fixed = rec ? { end_month: p.end_month || '', start_month: s.started ? rec.start_month : p.start_month } : null;
  const row = rec ? Object.assign({}, rec, { amount: p.amount, day: p.day }, fixed) : null;
  const lines = change ? moves(rec, p, s.started).map(m => '<div class="a sm"><span>' + esc(m[0]) + '</span> ' + (m[1] ? '<s>' + esc(m[1]) + '</s> → ' : '') + esc(m[2]) + '</div>').join('') +
    '<div class="s">From your next ' + esc(what(p) === 'EMI' ? 'EMI' : 'payment') + '.</div>' : null;
  const preset = rec ? null : Object.assign({}, p.preset, { person_id: p.preset.person_id || (App.me() || {}).id || null });   // no borrower on the loan: you
  App.openRecurring(row, preset, {
    title: p.name, only: SHOWN, noDel: true,
    head: v => box(p, v, top, lines),
    saveLabel: change || i === steps.length - 1 ? 'Save' : 'Next',
    alt: change ? { label: 'Keep old', run: next } : null,
    prep: b => Object.assign({}, rec ? fixed : preset, b),
    onSaved: next, origin: true,
  });
}

/* the loan page: the Recurring rows that pay it, or a row to set them up */
function card(sch, L) {
  const recs = ((sch && sch.recs) || []).filter(r => r.active !== 0).sort((x, y) => (x.start_month < y.start_month ? -1 : x.start_month > y.start_month ? 1 : 0)), P = (sch && sch.pay_plan) || [];
  const shut = sch && sch.summary && sch.summary.closed_on ? sch.summary.closed_on.slice(0, 7) : '';   // closed (core/phone-loan-close.js): stopped
  if (!recs.length && (!P.length || L.active === 0 || shut)) return '';
  const what0 = L.repay && L.repay !== 'emi' ? 'monthly' : 'EMI';   // interest only (a gold loan): not an EMI
  const rows = recs.length ? recs.map(r => App.ps.row({ attrs: 'data-lprec="' + r.id + '"', ic: App.ico('repeat'), hue: App.hue(r.name), title: r.name,
    sub: shut ? 'Stopped after ' + App.month(r.end_month && r.end_month < shut ? r.end_month : shut).replace(/ \d{4}$/, '') : [App.loanBomb && App.loanBomb.is(r) ? 'Bomb · ' + App.loanBomb.date(r) : r.start_month && r.start_month === r.end_month ? 'Once · ' + App.month(r.start_month) : /^\d+$/.test(dayOnly(r.day)) ? 'Day ' + dayOnly(r.day) : dayOnly(r.day).replace(/^the ./, c => c.slice(4).toUpperCase()), App.nameOf('accounts', r.account_id) || r.method].filter(Boolean).join(' · '),
    amt: shut ? '<s>' + App.inr(r.amount) + '</s>' : App.inr(r.amount) }))
    : [App.ps.row({ attrs: 'data-lpset', ic: App.ico('plus'), hue: 'var(--accent)', title: 'Set up the ' + what0 + ' payment', sub: 'Who pays it, and from where', amt: '' })];
  return '<section>' + App.ps.cap(what0 === 'EMI' ? 'EMI payment' : recs.length > 1 ? 'Payments' : 'Monthly payment', '<span style="font-weight:500">' + (shut ? 'Stopped' : recs.some(r => App.loanBomb && App.loanBomb.is(r)) ? (recs.every(r => App.loanBomb.is(r)) ? 'Bomb' : 'Recurring · Bomb') : 'Recurring') + '</span>') + App.ps.listCard(rows) + '</section>';
}
function click(e, sch, L) {
  const a = e.target.closest('[data-lprec]');
  if (a) { const r = ((sch && sch.recs) || []).find(x => String(x.id) === a.dataset.lprec); if (r) App.openRecurring(r, null, { origin: true }); return true; }   // the loan's own screen: open to change (core/loan-lock.js)
  if (e.target.closest('[data-lpset]')) { check(L.id, null, false); return true; }
  return false;
}

App.loanPay = { plan, check, card, click };
})();
