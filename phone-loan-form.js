/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: the short forms for a new loan and for borrowed money (owner's picks, 25 Dec 2026), drawn the way of New recurring (core/phone-rec-form.js):
   what is typed is a line, what is picked is a round button.
     New loan        Name, Lender, Full principal, Rate per year, Tenure, EMI, the Prepay plan, and Already running? which opens to Principal pending and
                     As of (the date that figure is for); then two rows of rounds. A gold loan paid at the end asks its own: I pay each month, Due in, Payment day
     Borrowed money  From, Amount, Given back so far (the only line with an i); then Borrower · When · Came into and Giving back · Hope by, or, given back
                     monthly, Giving back · Each month · On day
   The rounds themselves, and how one opens after another: core/phone-rounds.js.
   They draw the fields of phone-settings.js F.loans() and F.borrow() another way, for a new one and to change one, and save the very same values.
   The switch is 'loanform' in core/features.js; off: the long forms with a line for each.
     App.loanForm.fields('loans' | 'borrow', list)   the fields, ready for editSheet, or the same list back when switched off
     App.loanForm.toSave(b)                          the row to send: a loan is already running only when a Principal pending was given */
(function () {
'use strict';
const App = window.App, esc = App.esc, K = App.recForm.kit, Rd = App.rounds;
const { MN, rnd, page, opt, line, never, loop, months, isM, mon } = K, { tint, dim, num, isD, blank } = Rd, ord = App.recForm.ord;
const on = () => !App.features || App.features.on('loanform');

/* ---------- what is worked out when nothing is picked (the same rules as google/server/loan-math.js) ---------- */
/** the first EMI's month: as picked; else the month after the start; never before interest only is over. '' = not known (stages, no end yet) */
const firstEmi = v => {
  const set = isM(v.emi_start) ? v.emi_start : '';
  if (v.repay === 'interest' && !isM(v.interest_until)) return '';     // interest only with no end: no EMI yet, whatever was picked
  if (!set && (!isD(v.start_date) || v.disbursal === 'stages')) return '';
  const a = set || App.addMonths(v.start_date.slice(0, 7), 1);
  if (v.repay !== 'interest') return a;
  const b = App.addMonths(v.interest_until, 1); return a > b ? a : b;
};
/** the month the principal is paid at the end: as picked, else the start and the tenure */
const dueIn = v => (isM(v.interest_until) ? v.interest_until : isD(v.start_date) ? App.addMonths(v.start_date.slice(0, 7), Math.max(0, Math.min(1200, Math.round(num(v.tenure_months)))) || 12) : '');
const dayOf = (v, or) => { const n = Math.round(num(v.emi_day)); return n >= 1 ? Math.min(31, n) : or; };

/* ---------- the faces ---------- */
const TEAL = 'var(--accent-fg)', KIND = { home: ['home', TEAL], car: ['car', TEAL], personal: ['wallet', TEAL], education: ['book', TEAL], gold: ['coin', '#e0b84f'], other: ['tag', TEAL] };
const spin = rnd(loop, 'tint', '--ic:' + TEAL);
const month = (m, none) => (isM(m) ? [page(m.slice(0, 4), MN[Number(m.slice(5)) - 1].toUpperCase()), mon(m)] : [rnd(never, 'rf-no'), none]);
const day = d => [page('DAY', String(d)), ord(d)];
const PAY = { emi: 'EMI', interest: 'Interest', bullet: 'Interest only' }, BACK = { whenever: 'Whenever', monthly: 'Monthly', by_date: 'By a date' };
/** each round: tip(v), face(v) → [round, name], and how it opens: 'panel', 'list' (the form's own) or 'date' (the calendar) */
const R = {
  kind: { tip: 'Kind', face: v => { const k = KIND[v.kind] || KIND.other; return [tint(k[0], k[1]), App.label(v.kind || 'other')]; } },
  borrower_id: { tip: 'Borrower', by: 'list', face: v => Rd.personFace(v.borrower_id) },
  start_date: { tip: f => (f.borrow ? 'When' : 'Started'), by: 'date', face: v => Rd.dayFace(v.start_date) },
  emi_start: { tip: 'First EMI', face: v => { const m = firstEmi(v); return m ? month(m) : [rnd(never, 'rf-no'), v.disbursal === 'stages' ? 'After release' : 'No date']; } },
  emi_day: { tip: (f, v) => (f.borrow ? 'On day' : v.repay === 'bullet' ? 'Payment day' : 'EMI day'), face: (v, f) => day(dayOf(v, f.borrow ? 1 : 5)) },
  repay: { tip: 'Paying', face: v => [spin, PAY[v.repay] || PAY.emi] },
  interest_until: { tip: (f, v) => (v.repay === 'bullet' ? 'Due in' : 'Until'), face: v => month(v.repay === 'bullet' ? dueIn(v) : v.interest_until, 'No end') },
  rate_type: { tip: 'Rate is', face: v => (v.rate_type ? [tint('percent', '#e0a24f'), v.rate_type === 'fixed' ? 'Fixed' : 'Floating'] : [dim('percent'), 'Pick one']) },
  disbursal: { tip: 'Released', face: v => [tint('bank', '#8b9cf0'), v.disbursal === 'stages' ? 'In stages' : 'In full'] },
  account_id: { tip: 'Came into', by: 'list', face: v => { const a = (App.opt.accounts || []).find(x => !blank(v.account_id) && String(x.id) === String(v.account_id)); return a ? [App.acctRound(a, 'tk-o'), K.acctName(a), a.name] : [rnd(App.ico('bank'), 'rf-no'), 'No account']; } },
  give_back: { tip: 'Giving back', face: v => [v.give_back === 'monthly' ? spin : v.give_back === 'by_date' ? tint('calendar', TEAL) : tint('gift', TEAL), BACK[v.give_back] || BACK.whenever] },
  pay_monthly: { tip: 'Each month', face: v => (num(v.pay_monthly) > 0 ? [tint('money', '#e0a24f'), App.inr(num(v.pay_monthly))] : [dim('money'), 'How much?']) },
  back_by: { tip: (f, v) => (v.give_back === 'by_date' ? 'Back by' : 'Hope by'), face: v => (v.give_back === 'by_date' && !isM(v.back_by) ? [dim('calendar'), 'Pick one'] : month(v.back_by, 'Any month')) },
};
/** still to be filled in before it can be saved */
const wants = (k, v) => (k === 'start_date' && !isD(v.start_date)) || (k === 'pay_monthly' && !(num(v.pay_monthly) > 0)) || (k === 'back_by' && v.give_back === 'by_date' && !isM(v.back_by));

/* ---------- the choices ---------- */
/** the first month that can be picked for k: no EMI in the release month, nothing given back before it was borrowed */
const least = (k, v) => (!isD(v.start_date) ? '' : k === 'emi_start' ? App.addMonths(v.start_date.slice(0, 7), 1) : v.start_date.slice(0, 7));
const MONTH = { emi_start: firstEmi, interest_until: v => (v.repay === 'bullet' ? dueIn(v) : v.interest_until), back_by: v => v.back_by };
const panel = (k, v, y, f) => {
  if (k === 'emi_day') { const d = dayOf(v, f && f.borrow ? 1 : 5); return '<div class="rf-g">' + Array.from({ length: 31 }, (_, i) => opt('data-rfv="' + (i + 1) + '"', i + 1, d === i + 1, 'd')).join('') + '</div>'; }
  if (MONTH[k]) return months(MONTH[k](v), y, least(k, v), k === 'interest_until' && v.repay === 'interest' ? 'No end yet' : k === 'back_by' && v.give_back !== 'by_date' ? 'Any month' : '');
  if (k === 'pay_monthly') return '<label class="lnf-amt"><span>₹</span><input type="text" inputmode="decimal" data-money data-fi="pay_monthly" autocomplete="off" placeholder="0" aria-label="Each month" value="' + esc(blank(v.pay_monthly) || !num(v.pay_monthly) ? '' : App.groupINR(v.pay_monthly)) + '"></label>';
  const list = (f && f.options ? f.options(v) : []).filter(o => o.value !== ''), cur = v[k] || (k === 'repay' ? 'emi' : k === 'disbursal' ? 'full' : k === 'give_back' ? 'whenever' : '');
  return line(k === 'kind' ? 3 : k === 'repay' || k === 'give_back' ? 1 : 2, list.map(o => opt('data-rfv="' + esc(o.value) + '"', esc(o.label), String(o.value) === String(cur))).join(''));
};

/* ---------- the rows ---------- */
const ROWS = {
  loans: [['kind', 'borrower_id', 'start_date', 'emi_start', 'due'], ['emi_day', 'repay', 'until', 'rate_type', 'disbursal']],
  borrow: [['borrower_id', 'start_date', 'account_id'], ['give_back', 'pay_monthly', 'emi_day', 'back_by']],
};
/** the rounds of each row for these values; 'until' and 'due' are the same field, at the end of the first row for a loan paid at the end */
const rowsFor = (what, v, shown) => ROWS[what].map(r => r.map(k => (k === 'due' ? (v.repay === 'bullet' ? 'interest_until' : '') : k === 'until' ? (v.repay === 'interest' ? 'interest_until' : '') : k)).filter(k => k && shown(k)));

/* ---------- one after another (core/phone-rounds.js) ---------- */
const CHAIN = { loans: ['kind', 'borrower_id', 'start_date', 'emi_start', 'emi_day', 'repay', 'interest_until', 'rate_type', 'disbursal'], borrow: ['borrower_id', 'start_date', 'account_id', 'give_back', 'pay_monthly', 'emi_day', 'back_by'] };
const cfg = what => ({ R, ctx: { borrow: what === 'borrow' }, rows: (v, shown) => rowsFor(what, v, shown), chain: CHAIN[what], panel, wants, num: ['emi_day'],
  month: (k, v) => MONTH[k] && (MONTH[k](v) || (isD(v.start_date) ? App.addMonths(v.start_date.slice(0, 7), 1) : '')),   // none yet: the year of the month after the start
  picked: (k, v) => {
    if (k === 'kind' && !v._rt && v.id == null) v.rate_type = v.kind === 'home' ? 'floating' : '';   // only a guess for a new home loan, till the person says
    if (k === 'rate_type') v._rt = 1;
  } });
const next = (what, k, v, seen, field) => Rd.next(cfg(what), k, v, seen, field);

/* ---------- Already running? ---------- */
const runs = v => !blank(v.track_from) || num(v.track_balance) > 0;
const runRow = (host, v, redraw) => {
  host.innerHTML = '<button type="button" class="lnf-run" aria-expanded="' + !!v._run + '"><span>Already running?</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>';
  host.firstChild.onclick = () => { v._run = !v._run; if (v._run && blank(v.track_from)) v.track_from = App.today(); redraw();
    const i = v._run && document.querySelector('dialog[open] #pss_track_from'), b = i && i.closest('.pss-f'); if (b && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', behavior: App.reduced() ? 'auto' : 'smooth' }); };
};
/** a loan runs already only when what is pending was given; the date alone (it fills itself in) means nothing. One kept with 0 pending stays as it is */
const toSave = b => {
  if (!on() || !('track_balance' in b)) return b;
  const o = Object.assign({}, b), had = o._had; delete o._had;
  if (blank(o.track_balance) || (!(num(o.track_balance) > 0) && !had)) { o.track_from = ''; o.track_balance = 0; }
  else if (blank(o.track_from)) throw new Error('As of is required');
  return o;
};

/* ---------- the fields ---------- */
const LINES = {
  loans: { name: { placeholder: 'What it is called' }, lender: {}, principal: { label: 'Full principal' }, rate: { label: 'Rate per year', unit: '%' }, tenure_months: {}, emi_amount: { label: 'EMI', placeholder: 'Worked out for you' }, pay_monthly: {} },
  borrow: { name: {}, principal: {}, given_before: { placeholder: '₹0', keepHint: true } },
};
const fields = (what, list) => {
  if (!on() || !Array.isArray(list) || !LINES[what]) return list;
  const plain = (f, o) => { const x = Object.assign({}, f, o); delete x.sec; if (!(o && o.keepHint)) delete x.hint; delete x.keepHint; return x; };
  const clear = k => v => { if (!num(v[k])) v[k] = ''; }, used = new Set(), take = k => { const l = list.filter(f => f.key === k); l.forEach(f => used.add(f)); return l; };
  const lines = Object.keys(LINES[what]).flatMap(k => take(k).map(f => plain(f, Object.assign({}, LINES[what][k], /^(emi_amount|pay_monthly|given_before)$/.test(k) ? { init: clear(k) } : null))));
  const tail = [];
  if (what === 'loans') {
    take('prepay_plan').concat(take('prepay_amount')).forEach(f => tail.push(plain(f, f.key === 'prepay_plan' ? { list: true } : null)));
    const [from] = take('track_from'), [bal] = take('track_balance'), fold = v => !v._run;
    if (from && bal) tail.push({ key: '_run', type: 'mount', init: v => { v._had = runs(v) ? 1 : 0; v._run = !!v._had; if (!v._had) v.track_balance = ''; }, mount: runRow },
      plain(bal, { label: 'Principal pending', placeholder: '₹0', quiet: fold, cls: 'lnf-in' }), plain(from, { label: 'As of', quiet: fold, cls: 'lnf-in' }), { key: '_had', quiet: true, type: 'check' });
  }
  const last = take('active').map(f => plain(f));
  const quiet = list.filter(f => !used.has(f)).map(f => plain(f, Object.assign({ quiet: true }, R[f.key] && R[f.key].by === 'list' ? Rd.listPick(f) : null, typeof f.label === 'function' ? { label: 'Month' } : null)));
  return lines.concat(tail, last, { key: '_rounds', type: 'mount', mount: (host, v, redraw) => Rd.mount(host, v, redraw, cfg(what), quiet) }, quiet);   // the rounds always at the bottom
};
App.loanForm = { kindPic: k => { const x = KIND[k] || KIND.other; return tint(x[0], x[1]); }, on, fields, toSave, firstEmi, dueIn, panel, rowsFor, wants, least, next, CHAIN };
})();
