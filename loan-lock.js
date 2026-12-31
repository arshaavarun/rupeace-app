/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* Setups a loan makes are the loan's (owner, 2026-12-21, approved preview "locked", option B). Feature 'loanlock'.
   A loan's Recurring rows (type loan, a loan_id) opened anywhere but the loan's own screen (Recurring, the account
   close-off list) show a short read-only card (amount, day, months, from where, who pays) and one button, Open <loan>,
   which opens the loan with that payment highlighted. On the loan's screen they open to change or delete,
   without what makes them the loan's: the type, the loan and the part (owner, 31 Dec 2026: "A loan EMI can never become an income, so lock there").
   The same goes for any setup another place makes for itself (a loan's Bomb, a savings place's), when there is one.
   The rows they put in Activity are payments, not setups: they open as before. Off: everything opens as before. */
(function () {
'use strict';
const App = window.App;
const esc = App.esc;
const on = () => !!(App.features && App.features.on('loanlock'));
const loanName = id => App.nameOf('loans', id) || 'the loan';
const href = (loanId, hl) => '#/settings?s=loan&id=' + loanId + (hl ? '&hl=' + hl : '');

/** Is this Recurring row a loan's, and opened away from its loan? o.origin: opened from the loan's own screen */
const recLocked = (rec, o) => on() && !!rec && rec.type === 'loan' && !!rec.loan_id && !(o && o.origin);

/** the form of an entry a loan made (its EMI, its interest, its one-time Bomb): what makes it the loan's is not shown, and is saved again as it was.
 *  Any other entry: every field, as before */
const MADE = ['type', 'loan_id', 'loan_part'];
const fields = (rec, list) => (rec && rec.type === 'loan' && rec.loan_id ? list.map(f => (MADE.includes(f.key) ? Object.assign({}, f, { quiet: true }) : f)) : list);

/* the card (option B): what it is, and how to change it */
function card(rec) {
  const ln = loanName(rec.loan_id), once = !!rec.start_month && rec.start_month === rec.end_month;
  const n = rec.start_month && rec.end_month ? App.mIx(rec.end_month) - App.mIx(rec.start_month) + 1 : 0;
  const emi = (rec.loan_part || 'emi') === 'emi' && !once;
  const months = once ? App.month(rec.start_month) : rec.start_month ? App.month(rec.start_month) + (rec.end_month ? ' – ' + App.month(rec.end_month) : ' on') + (n > 1 ? ' · ' + App.plural(n, emi ? 'EMI' : 'payment') : '') : '';
  const day = App.dayRule.label(rec.day).replace(/^on /, '').replace(/^day /, 'Day ').replace(/^the /, 'The ');
  const kv = (k, v) => v ? '<div class="ll-kv"><span>' + esc(k) + '</span><b>' + esc(v) + '</b></div>' : '';
  const d = App.bsheet({ title: rec.name || 'Loan payment', cls: 'll-sheet',
    hint: 'To change the amount, day or account: open the loan and tap this payment. It stops by itself when the loan is closed.', body:
    '<div class="ll-note">' + App.ico('lock') + '<span>Made by <b>' + esc(ln) + '</b>. It follows the loan, so it can’t be changed here.</span></div>' +
    kv('Amount', App.inr(rec.amount)) +
    (once ? kv('When', (/^\d+$/.test(String(rec.day)) ? App.dm(rec.start_month + '-' + String(rec.day).padStart(2, '0')) + ' ' + rec.start_month.slice(0, 4) : App.month(rec.start_month)) + ', once')   // one payment: its date
      : kv('When', day + ', every month') + kv('Months', months)) +
    kv('From', [App.nameOf('accounts', rec.account_id), rec.method].filter(Boolean).join(' · ')) +
    kv('Paid by', App.nameOf('people', rec.person_id)) +
    '<div class="qa-foot"><button type="button" class="btn primary" data-llgo>Open ' + esc(ln) + '</button></div>' });
  d.querySelector('[data-llgo]').onclick = () => { d.close2(); setTimeout(() => { location.hash = href(rec.loan_id, 'rec' + rec.id); }, 120); };
  return d;
}

/* the loan's screen, opened with &hl=rec<id>: that payment brought into view and lit up for a moment */
function highlight(el) {
  const hl = new URLSearchParams(location.hash.split('?')[1] || '').get('hl');
  const m = /^rec(-?\d+)$/.exec(hl || ''), t = m && el.querySelector('[data-lprec="' + m[1] + '"]');
  if (!t) return;
  App.rename(location.hash.replace(/&hl=[^&]*/, ''));     // once: Back and a refresh show the page plain
  // glide it to the middle first; the highlight plays once it is there (scrollend, or at once when nothing had to move)
  let done = false;
  const play = () => { if (done) return; done = true; t.classList.add('ll-hl'); setTimeout(() => t.classList.remove('ll-hl'), 2700); };
  setTimeout(() => {
    const r = t.getBoundingClientRect(), mid = (r.top + r.bottom) / 2, vh = window.innerHeight;
    if (Math.abs(mid - vh / 2) < vh * 0.2) return play();                    // already about in the middle
    window.addEventListener('scrollend', play, { once: true });
    setTimeout(play, 900);                                                    // a phone with no scrollend
    t.scrollIntoView({ block: 'center', behavior: App.reduced() ? 'auto' : 'smooth' });
  }, 200);
}

/** the lock on the corner of a row's icon, drawn like the SMS mark (.src-m, owner 2026-12-21: option A) */
const mark = () => '<i class="src-m" title="Made by its loan">' + App.ico('lock') + '</i>';

App.loanLock = { on, recLocked, fields, card, highlight, mark };
})();
