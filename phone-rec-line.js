/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: a line on the Recurring page, in plain words (owner's pick, 25 Dec 2026). Under the name: when it comes ("1st of every month"). Under the amount: "✓ Paid"
   in green once it is, its date in yellow while it is still to pay this month, else the next time. Its category, way of paying and account show when it is opened.
     App.recLine.when(r)                   'Second Tuesday of every month'
     App.recLine.state(r, entries, today)  {small, cls}; entries: this month's rows of Activity, or null when they are not known */
(function () {
'use strict';
const App = window.App;
const WDL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], NTHL = ['', 'First', 'Second', 'Third', 'Fourth', 'Last'];
const ord = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
const isM = m => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(m || ''));
const when = r => {
  const once = isM(r.start_month) && r.start_month === r.end_month, d = App.dayRule.parse(r.day);
  if (once) return 'Once, in ' + App.month(r.start_month);
  const day = d.k === 'day' ? ord(d.d) : d.k === 'end' ? 'Last day' : d.k === 'fwd' ? 'First working day' : d.k === 'lwd' ? 'Last working day' : NTHL[d.n] + ' ' + WDL[d.w];
  if (r.frequency === 'quarterly') return day + ', every 3 months';
  if (r.frequency === 'yearly') return isM(r.start_month) ? day + ' of ' + App.month(r.start_month).replace(/ \d{4}$/, '') + ', every year' : day + ', every year';
  return day + ' of every month';
};
const state = (r, entries, today) => {
  if (r.active === 0) return { small: '', cls: '' };
  const cur = today.slice(0, 7), known = Array.isArray(entries), mine = known ? entries.filter(e => e && e.source_ref === 'rec:' + r.id + ':' + cur) : [];
  if (mine.some(e => e.status === 'done')) return { small: '✓ ' + (r.type === 'income' ? 'Received' : r.type === 'transfer' ? 'Moved' : 'Paid'), cls: 'rl-ok' };
  if (mine.length) { const d = String(mine[0].date || '').slice(0, 10); return { small: d === today ? 'today' : (d < today ? 'was due ' : 'on ') + App.dm(d), cls: r.type === 'income' ? '' : 'rl-due' }; }
  let d = App.nextDue(r);                                            // no row this month though we know the month: taken out in Activity, so the time after
  if (d && known && d.slice(0, 7) === cur) d = App.nextDue(Object.assign({}, r, { start_month: App.addMonths(cur, r.frequency === 'quarterly' ? 3 : r.frequency === 'yearly' ? 12 : 1) }));
  if (!d) return { small: 'ended', cls: '' };
  const far = App.monthsBetween(cur, d.slice(0, 7)) >= 11, starts = isM(r.start_month) && r.start_month > cur;
  return { small: (starts ? 'from ' : 'next ') + (far ? App.month(d.slice(0, 7)) : App.dm(d)), cls: '' };
};
App.recLine = { when, state };
})();
