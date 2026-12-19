/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* The Ahead items' lists and sheets in Settings: Loans (and borrowed money), Savings places, Recurring, Planned
   one-offs, Events and Bombs; and App.phAdd, the "new" sheets the + menus open. A new one opens only within the free
   limit (core/features.js, checked in openSetup and openBomb). */
(function () {
'use strict';
const App = window.App;
const esc = App.esc;
const { F, FREQ, HUB, I, LSTATUS, S, SAV_ICON, ST, TYPES, TYPE_GROUP, aheadRight, byOf, cap, dshort, editBtn,
  editSheet, hiddenBox, href, listCard, nextDue, openSetup, peopleOf, personName, pick, plural, plusBtn, qp,
  replaceTo, row, savKindLabel, settled, setup, tagOf, thisMonth, top, trail, typeLabel } = App.ps;

/* ---------- Loans: list, then a detail screen ---------- */
/* Borrowed money (#20): its own form; saved as a loan of kind 'family' with no rate, tenure or EMI */
const openBorrow = (L, o) => openSetup({ table: 'loans', what: 'borrowed money', title: L ? 'Money from ' + L.name : 'Borrowed money', row: L, fields: F.borrow(), name: x => 'the money from ' + x.name,
  params: { kind: 'family', rate: 0, tenure_months: 0 },
  defaults: () => ({ lender: 'family', start_date: App.today(), give_back: 'whenever', emi_day: 1, given_before: 0, borrower_id: (App.me() || {}).id || null }),
  delMessage: (L ? 'The money from ' + L.name : 'This') + ' is removed. If you have already given some back, it is hidden instead.',
  after: (row, isNew) => { if (o && o.after) o.after(row, isNew); return isNew ? 'Added under Friends and family' : 'Saved'; },
  afterDel: m => { if (m === 'Deleted' && /[?&]s=loan&/.test(location.hash + '&')) replaceTo('#/loans'); } });
App.openBorrow = openBorrow;
const openLoan = (L, o) => (L && L.kind === 'family' ? openBorrow(L, o) : openSetup({ table: 'loans', what: 'loan', row: L, fields: F.loans(), name: x => x.name,
  defaults: () => ({ kind: 'home', start_date: App.today(), emi_day: 5, emi_amount: 0, disbursal: 'full', prepay_plan: 'none', repay: 'emi' }),
  delMessage: (L ? L.name : 'This loan') + ' is removed with its stages and rate changes. If payments were already entered for it, it is hidden instead.',
  after: (row, isNew) => { if (isNew && !(o && o.stay)) setTimeout(() => { location.hash = href('loan', row.id); }, 0); return isNew ? 'Loan added' : 'Saved'; },
  afterDel: m => { if (m === 'Deleted' && /[?&]s=loan&/.test(location.hash + '&')) replaceTo('#/loans'); } }));
S.loans = async el => {
  const [d, st] = await settled([App.api.get('/api/loans'), App.api.get('/api/setup/loans')]);
  const rows = (st && st.rows) || [], info = {}; ((d && d.loans) || []).forEach(l => { info[l.id] = l; });
  const f = (d && d.family) || {};
  const r = L => { const x = info[L.id] || {}, s = String(x.status || ''); return row({ attrs: 'data-id="' + L.id + '"', ic: App.ico('bank'), hue: App.hue(L.name), title: L.name, off: L.active === 0,
    sub: (L.kind === 'family' ? ['Borrowed', App.label(L.lender || 'family'), 'no interest'] : [App.label(L.kind), L.lender, (x.rate_now || L.rate) ? (x.rate_now || L.rate) + '%' : '']).filter(Boolean).join(' · '),
    amt: App.money(x.outstanding || 0), small: x.next_due ? 'next ' + dshort(x.next_due.date) : esc(LSTATUS[s] || App.label(s)), smallCls: x.missed ? 'neg' : '' }); };
  const act = rows.filter(L => L.active !== 0), hid = rows.filter(L => L.active === 0);
  el.innerHTML = top('Loans', HUB, plusBtn('a loan')) +
    (act.length ? '<div class="ph-sum"><div><div class="k">Still to repay</div><div class="v">' + App.money(f.outstanding || 0) + '</div></div><div><div class="k">Monthly</div><div class="v">' + App.money(f.monthly || 0) + '</div></div><div><div class="k">Debt-free</div><div class="v">' + esc(f.debt_free ? App.month(f.debt_free) : '—') + '</div></div></div>' +
      listCard(act.map(r)) : '<div class="ph-card ph-empty">No loans yet. Tap + to add your home, car or personal loan. Payments are entered as type Loan.</div>') +
    hiddenBox(hid.map(r), 'loan');
  el.addEventListener('click', e => { if (e.target.closest('[data-new]')) return openLoan(null, { stay: !!qp('su') }); const b = e.target.closest('[data-id]'); if (b) location.hash = href('loan', b.dataset.id); });
};
const kindOf = (r, io, bullet) => (r.kind === 'pre_emi' && !r.plan_payment && r.released ? 'Release' : r.kind === 'emi' ? (bullet ? 'Principal + interest' : 'EMI')
  : io ? (r.plan_payment > (r.interest || 0) + 0.5 ? 'Payment' : 'Interest') : 'Pre-EMI');
/* a row added offline has a temporary id until it syncs: follow it to its real id (and fix the address) */
const realId = (table, s, id) => {
  const r = App.sync && App.sync.realId ? App.sync.realId(table, id) : id;
  if (String(r) !== String(id)) { try { history.replaceState(null, '', href(s, r)); trail[trail.length - 1] = location.hash; } catch (e) { /* ignore */ } }
  return r;
};
/* money borrowed from family or friends (#20): what is still owed, the plan, Pay back, and what was given back when */
const borrowPage = (el, L, s, sched) => {
  const owed = s.outstanding || 0, given = s.given_back || 0, pct = L.principal > 0 ? Math.min(100, Math.max(0, given / L.principal * 100)) : 0;
  const [pk, pv] = s.give_back === 'monthly' ? ['Each month', App.inr(L.pay_monthly || 0)] : L.back_by ? [s.give_back === 'by_date' ? 'Back by' : 'Hope by', App.month(L.back_by)] : ['Plan', 'Whenever'];
  const back = sched.filter(r => (r.paid || 0) + (r.prepaid || 0) > 0.5).reverse();
  el.innerHTML = top('From ' + L.name, '#/loans', editBtn) +
    '<section class="ph-hero"><div class="lbl"><span>' + (owed > 0.5 ? 'Still to give back' : 'All given back') + '</span><span>No interest' + (L.active === 0 ? ' · hidden' : '') + '</span></div>' +
      '<div class="big">' + App.money(owed) + '</div>' +
      '<div class="note">' + esc([App.label(L.lender || 'family'), L.borrower_id ? 'borrowed by ' + personName(L.borrower_id) : '', 'on ' + App.date(L.start_date), L.account_id ? 'came into ' + App.nameOf('accounts', L.account_id) : ''].filter(Boolean).join(' · ')) + (s.missed ? ' · ' + s.missed + ' missed' : '') + '</div>' +
      '<div class="trio"><div>Borrowed<b>' + App.money(L.principal || 0) + '</b></div><div>Given back<b>' + App.money(given) + '</b></div><div>' + pk + '<b>' + esc(pv) + '</b></div></div></section>' +
    '<div class="ph-card"><div class="ph-bar fam"><i style="width:' + pct.toFixed(1) + '%"></i></div><div class="ph-foot"><span>' + Math.round(pct) + '% given back' + (s.next_due ? ' · next ' + App.inr(s.next_due.amount) + ' by ' + esc(dshort(s.next_due.date)) : '') + '</span></div>' +
      (owed > 0.5 && L.active !== 0 ? '<button type="button" class="btn primary" data-payback style="width:100%;margin-top:12px;justify-content:center">Pay back</button>' : '') +
      (L.note ? '<p class="pss-note">' + esc(L.note) + '</p>' : '') + '</div>' +
    '<section>' + cap('Given back') + (back.length ? listCard(back.map(r => row({ ic: App.ico('check'), hue: 'var(--good)', title: App.inr((r.paid || 0) + (r.prepaid || 0)), sub: App.month(r.month), amt: '' }))) +
      (L.given_before ? '<p class="hint" style="margin:6px 2px 0">Plus ' + App.inr(L.given_before) + ' given back before RuPeace.</p>' : '')
      : '<div class="ph-card ph-empty" style="padding:18px 10px">' + (L.given_before ? App.inr(L.given_before) + ' given back before RuPeace; nothing since.' : 'Nothing given back yet. Tap Pay back when you give some.') + '</div>') + '</section>';
  el.addEventListener('click', e => {
    if (e.target.closest('[data-edit]')) return openBorrow(L);
    if (e.target.closest('[data-payback]')) return App.quickAdd({ preset: { type: 'loan', loan_id: L.id } });
  });
};
S.loan = async (el, id) => {
  id = realId('loans', 'loan', id);
  const [st, sch, stages, rates] = await settled([App.api.get('/api/setup/loans'), App.api.get('/api/loans/' + id + '/schedule'),
    App.api.get('/api/setup/loan_stages?' + App.qs({ loan_id: id })), App.api.get('/api/setup/loan_rates?' + App.qs({ loan_id: id }))]);
  const L = ((st && st.rows) || []).find(x => String(x.id) === String(id));
  if (!L) { el.innerHTML = top('Loan', '#/loans') + '<div class="ph-card ph-empty">This loan is not there any more.</div>'; return; }
  const s = (sch && sch.summary) || {}, sched = (sch && sch.rows) || [], stg = (stages && stages.rows) || [], rts = (rates && rates.rows) || [];
  if (L.kind === 'family') return borrowPage(el, L, s, sched);
  const nd = s.next_due, now = thisMonth();
  const stgSum = stg.reduce((a, r) => a + (Number(r.amount) || 0), 0), diff = Math.round((L.principal || 0) - stgSum);
  /* payment timeline grouped by year (this year open) */
  const years = []; sched.forEach(r => { const y = r.month.slice(0, 4); const g = years[years.length - 1]; if (g && g.y === y) g.rows.push(r); else years.push({ y, rows: [r] }); });
  const tl = r => {
    const mo = Number(r.month.slice(5, 7)), k = kindOf(r, s.repay !== 'emi', s.repay === 'bullet'), amt = r.plan_payment || r.due || 0;
    const title = k === 'Release' ? 'Release ' + App.money(r.released) : (amt ? k + ' ' + App.inr(amt) : k + ' · nothing due') + (r.plan_prepay ? ' + ' + App.money(r.plan_prepay) + ' prepay' : '');
    const sub = [r.paid ? 'Paid ' + App.inr(r.paid) : /^(missed|short|due|overdue)$/.test(r.status || '') ? 'Nothing paid yet' : '', r.prepaid ? 'prepaid ' + App.money(r.prepaid) : '', r.released && k !== 'Release' ? 'release ' + App.money(r.released) + (r.released_actual ? '' : ' planned') : '', r.interest ? 'interest ' + App.inr(r.interest) : '', Number(r.rate).toFixed(2) + '%'].filter(Boolean).join(' · ');
    const stt = r.status || '', [tt, tc] = ST[stt] || [stt, ''];
    const balv = r.actual_balance != null ? r.actual_balance : r.plan_balance;
    return '<div class="ph-row' + (r.current ? ' cur' : '') + '"><span class="ic pss-mo" style="--h:var(--accent)">' + App.MN[mo - 1] + '</span><span class="nm"><b>' + esc(title) + '</b><span>' + esc(sub) + '</span></span>' +
      '<span class="am"><span class="amt" style="font-size:14px">' + App.money(balv) + '</span>' + (stt ? tagOf(tt, tc) : '<small>owed</small>') + '</span></div>';
  };
  const yearBox = g => {
    const paid = g.rows.reduce((a, r) => a + (r.past || r.current ? r.paid + (r.prepaid || 0) : 0), 0), plan = g.rows.reduce((a, r) => a + (r.plan_payment || 0) + (r.plan_prepay || 0), 0);
    const open = g.y === now.slice(0, 4);
    return '<details class="pss-yr"' + (open ? ' open' : '') + '><summary><span>' + g.y + '<small>' + (g.y < now.slice(0, 4) ? 'paid ' + App.money(paid) : g.y === now.slice(0, 4) ? 'paid ' + App.money(paid) + ' of ' + App.money(plan) : 'plan ' + App.money(plan)) + '</small></span><span class="chev">›</span></summary>' +
      '<div class="ph-list">' + g.rows.map(tl).join('') + '</div></details>';
  };
  const stRow = r => row({ attrs: 'data-stage="' + r.id + '"', ic: r.released_date ? App.ico('check') : App.ico('crane'), hue: r.released_date ? 'var(--good)' : 'var(--accent)', title: r.label || 'Stage', sub: 'Due ' + App.date(r.due_date) + (r.released_date ? ' · released ' + App.date(r.released_date) : ''), amt: App.money(r.amount), tag: r.released_date ? tagOf('Released', 'good') : tagOf('Not yet', '') });
  const rtRow = r => row({ attrs: 'data-rate="' + r.id + '"', ic: App.ico('percent'), hue: 'var(--accent)', title: Number(r.rate).toFixed(2) + '% a year', sub: 'From ' + App.date(r.from_date) + (r.effect === 'emi' ? ' · new EMI' : '') + (r.note ? ' · ' + r.note : ''), amt: '' });
  el.innerHTML = top(L.name, '#/loans', editBtn) +
    '<section class="ph-hero"><div class="lbl"><span>' + (s.released ? 'Still to repay' : 'Nothing released yet') + '</span><span>' + esc(LSTATUS[s.status] || App.label(s.status || '')) + (L.active === 0 ? ' · hidden' : '') + '</span></div>' +
      '<div class="big">' + App.money(s.outstanding || 0) + '</div>' +
      '<div class="note">' + esc([App.label(L.kind), L.lender, personName(L.borrower_id)].filter(Boolean).join(' · ')) + (s.missed ? ' · ' + s.missed + ' missed' : '') + '</div>' +
      '<div class="trio"><div>' + (nd && nd.kind === 'pre_emi' ? (s.repay !== 'emi' ? 'Next payment' : 'Next pre-EMI') : s.repay === 'bullet' ? 'Principal + interest' : 'Next EMI') + '<b>' + (nd ? App.inr(Math.round(nd.amount)) : '—') + '</b>' + (nd ? '<span style="font-size:11px">' + esc(dshort(nd.date)) + '</span>' : '') + '</div>' +
      '<div>Loan-free<b>' + esc(s.loan_free ? App.month(s.loan_free) : s.repay !== 'emi' ? 'Not yet' : '—') + '</b></div><div>Rate now<b>' + (s.rate_now != null ? Number(s.rate_now).toFixed(2) + '%' : '—') + '</b></div></div></section>' +
    '<div class="ph-card"><div class="pss-facts ph-kv">' +
      '<div><div class="k">' + (s.repay === 'bullet' ? (s.pay_monthly ? 'You pay a month' : 'Interest a month') : s.repay === 'interest' && !s.emi_start ? 'Interest a month' : 'EMI') + '</div><div class="v">' + App.inr(s.repay === 'bullet' && s.pay_monthly ? s.pay_monthly : s.emi || 0) + '</div></div>' +
      '<div><div class="k">' + (s.repay === 'bullet' ? 'First payment' : 'From') + '</div><div class="v">' + esc(s.repay === 'bullet' ? App.month(s.first_due) : s.emi_start ? App.month(s.emi_start) : '—') + '</div></div>' +
      '<div><div class="k">Released</div><div class="v">' + App.money(s.released || 0) + '</div></div>' +
      '<div><div class="k">Of</div><div class="v">' + App.money(L.principal || 0) + '</div></div>' +
      '<div><div class="k">Interest on plan</div><div class="v">' + App.money(s.interest_plan || 0) + '</div></div>' +
      '<div><div class="k">Planned loan-free</div><div class="v">' + esc(s.loan_free_plan ? App.month(s.loan_free_plan) : '—') + '</div></div></div>' +
      (s.released > 0 ? '<div class="ph-bar"><i style="width:' + Math.min(100, Math.max(0, (s.principal_paid || 0) / s.released * 100)).toFixed(1) + '%"></i></div><div class="ph-foot"><span>' + Math.round((s.principal_paid || 0) / s.released * 100) + '% of what was released is repaid</span></div>' : '') +
      '<p class="pss-note">' + [s.repay === 'bullet' ? 'interest only; the principal left is paid in ' + App.month(s.bullet_end || s.interest_until) + (s.pay_monthly ? ' · you pay ' + App.inr(s.pay_monthly) + ' a month, the rest above the interest brings the principal down' : '')
        : s.repay === 'interest' ? (s.interest_until ? 'interest only until ' + App.month(s.interest_until) + ', then the full EMI' : 'interest only: the amount owed stays the same until you prepay') + (s.pay_monthly ? ' · you pay ' + App.inr(s.pay_monthly) + ' a month' : '') : '',
        s.repay === 'bullet' || (s.repay === 'interest' && !s.interest_until) ? '' : s.emi_calculated ? 'EMI worked out from the amount, rate and tenure' : 'EMI as you set it',
        s.prepay_plan && s.prepay_plan !== 'none' && s.prepay_amount ? 'planned prepayments save <b>' + App.lakh(s.interest_saved_by_plan || 0) + '</b> interest (without them: ' + esc(s.loan_free_no_prepay ? App.month(s.loan_free_no_prepay) : '—') + ')' : '',
        s.track_from ? 'tracked from ' + App.date(s.track_from) + ' (' + App.lakh(s.track_balance || 0) + ' owed then)' : ''].filter(Boolean).join(' · ').replace(/^./, c => c.toUpperCase()) + '.</p></div>' +
    (L.disbursal === 'stages' || stg.length ? '<section>' + cap('Release stages', '<button type="button" class="pss-pill" data-newstage>' + I.plus + 'Stage</button>') +
      (!stg.length ? '<div class="ph-card ph-empty">No stages yet. Add each payment the bank releases to the builder.</div>'
        : stg.length <= 4 ? listCard(stg.map(stRow))
        : '<details class="pss-hid pss-stg"><summary>' + plural(stg.length, 'stage') + ' · ' + stg.filter(r => r.released_date).length + ' released · next ' +
          esc((stg.find(r => !r.released_date) || {}).label || '—') + '</summary>' + listCard(stg.map(stRow)) + '</details>') +
      '<p class="hint" style="margin:6px 2px 0">Stages add up to <b>' + App.inr(stgSum) + '</b> of ' + App.inr(L.principal) + (diff ? ' · <span style="color:var(--bad)">' + (diff > 0 ? App.inr(diff) + ' not in any stage' : App.inr(-diff) + ' more than the loan') + '</span>' : ' ✓') + '</p></section>' : '') +
    '<section>' + cap('Rate changes', '<button type="button" class="pss-pill" data-newrate>' + I.plus + 'Rate</button>') +
      (rts.length ? listCard(rts.map(rtRow)) : '<div class="ph-card ph-empty" style="padding:18px 10px">No rate changes.<br>Add one when the bank changes the rate.</div>') + '</section>' +
    '<section>' + cap('Payment timeline', '<span style="font-weight:500">' + plural(sched.length, 'month') + '</span>') +
      (years.length ? '<div class="ph-card" style="padding-top:2px;padding-bottom:2px">' + years.map(yearBox).join('') + '</div>' : '<div class="ph-card ph-empty">No payments made to show yet.</div>') +
      '<p class="hint" style="margin:6px 2px 0">All future Balances are projected from today.</p></section>';
  const openStage = r => openSetup({ table: 'loan_stages', what: 'stage', row: r, fields: F.stages(), params: { loan_id: L.id }, defaults: () => ({ due_date: App.today() }), delMessage: 'This release stage is removed.', name: x => x.label || 'this stage' });
  const openRate = r => openSetup({ table: 'loan_rates', what: 'rate change', row: r && !r.effect ? Object.assign({}, r, { effect: 'months' }) : r, fields: F.rates(), params: { loan_id: L.id }, defaults: () => ({ from_date: App.today(), effect: 'months' }), delMessage: 'This rate change is removed.' });
  el.addEventListener('click', e => {
    if (e.target.closest('[data-edit]')) return openLoan(L);
    if (e.target.closest('[data-newstage]')) return openStage(null);
    if (e.target.closest('[data-newrate]')) return openRate(null);
    const a = e.target.closest('[data-stage]'); if (a) return openStage(stg.find(x => String(x.id) === a.dataset.stage));
    const b = e.target.closest('[data-rate]'); if (b) return openRate(rts.find(x => String(x.id) === b.dataset.rate));
  });
};

/* ---------- Savings places: list, then a detail screen ---------- */
const openPlace = (p, o) => openSetup({ table: 'savings_places', what: 'savings place', row: p, fields: F.places(), name: x => x.name,
  defaults: () => ({ kind: 'mutual_fund', opening_date: App.today() }),
  delMessage: (p ? p.name : 'This place') + ' is removed with its value updates. If savings entries already use it, it is hidden instead.',
  after: (row, isNew) => { if (isNew && !(o && o.stay)) setTimeout(() => { location.hash = href('place', row.id); }, 0); return isNew ? 'Savings place added' : 'Saved'; },
  afterDel: m => { if (m === 'Deleted' && /[?&]s=place&/.test(location.hash + '&')) replaceTo('#/savings'); } });
S.savings = async el => {
  const [d, st] = await settled([App.api.get('/api/savings'), App.api.get('/api/setup/savings_places')]);
  const rows = (st && st.rows) || [], info = {}; ((d && d.places) || []).forEach(p => { info[p.id] = p; });
  const T = (d && d.totals) || {};
  const r = p => { const x = info[p.id] || {}; return row({ attrs: 'data-id="' + p.id + '"', ic: SAV_ICON[p.kind] || App.ico('piggy'), hue: App.hue(p.name), title: p.name, off: p.active === 0,
    sub: [savKindLabel(p.kind), personName(p.owner_id), p.provider].filter(Boolean).join(' · '), amt: App.money(x.value_now || 0),
    small: x.gain ? (x.gain > 0 ? '+' : '') + App.money(x.gain) : p.monthly_target ? App.money(p.monthly_target) + '/mo' : '', smallCls: x.gain > 0 ? 'pos' : x.gain < 0 ? 'neg' : '' }); };
  const act = rows.filter(p => p.active !== 0), hid = rows.filter(p => p.active === 0);
  el.innerHTML = top('Savings places', HUB, plusBtn('a savings place')) +
    (act.length ? '<div class="ph-sum"><div><div class="k">Worth now</div><div class="v">' + App.money(T.value_now || 0) + '</div></div><div><div class="k">Put in</div><div class="v">' + App.money(T.put_in_total || 0) + '</div></div><div><div class="k">Target / mo</div><div class="v">' + App.money(T.monthly_target || 0) + '</div></div></div>' +
      listCard(act.map(r)) : '<div class="ph-card ph-empty">No savings places yet. Tap + to add your mutual funds, PPF, EPF, NPS, FDs and so on.</div>') +
    hiddenBox(hid.map(r), 'place');
  el.addEventListener('click', e => { if (e.target.closest('[data-new]')) return openPlace(null, { stay: !!qp('su') }); const b = e.target.closest('[data-id]'); if (b) location.hash = href('place', b.dataset.id); });
};
S.place = async (el, id) => {
  id = realId('savings_places', 'place', id);
  const [st, det, vals] = await settled([App.api.get('/api/setup/savings_places'), App.api.get('/api/savings/' + id), App.api.get('/api/setup/savings_values?' + App.qs({ place_id: id }))]);
  const P = ((st && st.rows) || []).find(x => String(x.id) === String(id));
  if (!P) { el.innerHTML = top('Savings place', '#/savings') + '<div class="ph-card ph-empty">This savings place is not there any more.</div>'; return; }
  const x = (det && det.place) || {}, hist = (det && det.rows) || [], vs = (vals && vals.rows) || [];
  const tgt = x.monthly_target > 0, pct = tgt ? Math.min(100, x.this_month / x.monthly_target * 100) : 0;
  const vRow = r => row({ attrs: 'data-val="' + r.id + '"', ic: App.ico('chart'), hue: 'var(--accent)', title: 'Worth ' + App.inr(r.value), sub: App.date(r.date) + (r.note ? ' · ' + r.note : '') });
  const groups = []; hist.forEach(h => { const y = String(h.date || '').slice(0, 4); const g = groups[groups.length - 1]; if (g && g.y === y) g.rows.push(h); else groups.push({ y, rows: [h] }); });
  const hRow = h => '<div class="ph-row" style="cursor:default"><span class="ic" style="--h:' + (h.value != null ? 'var(--accent)' : 'var(--good)') + '">' + (h.value != null ? App.ico('chart') : h.added ? App.ico('plus') : '•') + '</span>' +
    '<span class="nm"><b>' + esc(h.what || '') + (h.added ? ' ' + App.inr(h.added) : h.value != null ? ' · ' + App.inr(h.value) : '') + '</b><span>' + esc([App.date(h.date), h.detail, h.by].filter(Boolean).join(' · ')) + '</span></span>' +
    '<span class="am"><span class="amt" style="font-size:14px">' + App.money(h.worth != null ? h.worth : 0) + '</span><small>' + (h.status === 'pending' ? 'to confirm' : 'worth then') + '</small></span></div>';
  el.innerHTML = top(P.name, '#/savings', editBtn) +
    '<section class="ph-hero"><div class="lbl"><span>Worth now</span><span>' + esc(savKindLabel(P.kind)) + (P.active === 0 ? ' · hidden' : '') + '</span></div><div class="big">' + App.money(x.value_now || 0) + '</div>' +
      (x.value_as_of ? '<div class="note">Last updated on ' + esc(App.date(x.value_as_of)) + '</div>' : '') +
      '<div class="trio"><div>Put in<b>' + App.money(x.put_in_total || 0) + '</b></div><div>Gain<b>' + (x.gain ? (x.gain > 0 ? '+' : '') + App.money(x.gain) : '—') + '</b></div><div>This month<b>' + App.money(x.this_month || 0) + '</b></div></div></section>' +
    (tgt ? '<div class="ph-card"><div class="hd"><div><h3>Monthly target</h3><small>' + App.inr(x.this_month) + ' of ' + App.inr(x.monthly_target) + ' this month</small></div>' + tagOf(x.target_met ? 'Target met' : 'Below target', x.target_met ? 'good' : 'warn') + '</div><div class="ph-bar' + (x.target_met ? ' good' : '') + '" style="margin-top:0"><i style="width:' + pct.toFixed(1) + '%"></i></div></div>' : '') +
    '<div class="ph-card"><div class="pss-facts ph-kv"><div><div class="k">Owner</div><div class="v">' + esc(personName(P.owner_id) || '—') + '</div></div><div><div class="k">Provider</div><div class="v">' + esc(P.provider || '—') + '</div></div>' +
      '<div><div class="k">Opening value</div><div class="v">' + App.money(P.opening_value || 0) + '</div></div><div><div class="k">Matures</div><div class="v">' + esc(P.maturity_date ? App.date(P.maturity_date) : '—') + '</div></div></div></div>' +
    '<section>' + cap('Value updates', '<button type="button" class="pss-pill" data-newval>' + I.plus + 'Value</button>') +
      (vs.length ? listCard(vs.map(vRow)) : '<div class="ph-card ph-empty" style="padding:18px 10px">No value updates yet. Add one whenever applicable.</div>') + '</section>' +
    '<section>' + cap('History') + (hist.length ? '<div class="ph-card ph-list">' + groups.map(g => '<div class="ph-day"><span>' + esc(g.y) + '</span><span></span></div>' + g.rows.map(hRow).join('')).join('') + '</div>' : '<div class="ph-card ph-empty">Nothing put in yet. Savings entries tagged to this pool show up here.</div>') + '</section>';
  const openVal = r => openSetup({ table: 'savings_values', what: 'value update', row: r, fields: F.values(), params: { place_id: P.id }, defaults: () => ({ date: App.today() }), delMessage: 'This value update will be removed.' });
  el.addEventListener('click', e => {
    if (e.target.closest('[data-edit]')) return openPlace(P);
    if (e.target.closest('[data-newval]')) return openVal(null);
    const b = e.target.closest('[data-val]'); if (b) openVal(vs.find(v => String(v.id) === b.dataset.val));
  });
};

/* ---------- Recurring ---------- */
const openRecurring = (x, preset, o = {}) => openSetup({ table: 'recurring', what: preset && preset.type === 'income' ? 'income' : preset && preset.type === 'expense' ? 'bill' : 'recurring entry', row: x, fields: F.recurring(), name: y => y.name,
  title: o.title, head: o.note ? () => o.note : null,   // o: from a bank message (an autopay set up): its own title, a note on top, onSaved
  defaults: () => Object.assign({ type: 'expense', frequency: 'monthly', day: 1, start_month: thisMonth(), method: 'UPI', person_id: (App.me() || {}).id || null },
    preset && preset.type === 'income' ? { method: 'Bank transfer' } : {}, preset || {}),
  delMessage: (x ? x.name : '') + ' will be removed. Entries already in Activity stay as they are.',
  after: async saved => { const s = await App.api.post('/api/ledger/recurring/' + saved.id + '/sync', {}); if (o.onSaved) { try { o.onSaved(saved); } catch (e) { /* it is saved */ } }
    return s && (s.updated || s.removed) ? 'Saved · this month’s pending row ' + (s.removed ? 'removed' : 'updated') : 'Saved'; } });
S.recurring = async el => {
  const { rows } = await App.api.get('/api/setup/recurring');
  const fr = r => (FREQ.find(f => f[0] === r.frequency) || ['', 'Monthly'])[1];
  const r = x => { const nd = nextDue(x); return row({ attrs: 'data-id="' + x.id + '"', ic: App.iconFor(x.name || App.nameOf('categories', x.category_id), x.type), hue: App.hue(x.name), title: x.name, off: x.active === 0,
    sub: [fr(x) + (x.day ? ' · ' + App.dayRule.label(x.day).replace(/^on /, '') : ''), App.nameOf('categories', x.category_id), x.method, App.nameOf('accounts', x.account_id)].filter(Boolean).join(' · '),
    amt: (x.type === 'income' ? '+' : '') + App.inr(x.amount), amtCls: x.type === 'income' ? 'in' : x.type === 'savings' ? 'sav' : x.type === 'transfer' ? 'mv' : '',
    small: nd ? 'next ' + dshort(nd) : x.active === 0 ? '' : 'ended' }); };
  const only = qp('t');                                                // setup: income only, or what goes out (t=out)
  const fits = x => !only || (only === 'out' ? x.type !== 'income' : x.type === only);
  const act = rows.filter(x => x.active !== 0 && fits(x)), hid = rows.filter(x => x.active === 0 && fits(x));
  const monthly = act.filter(x => x.type !== 'income' && x.type !== 'transfer').reduce((s, x) => s + x.amount / (x.frequency === 'quarterly' ? 3 : x.frequency === 'yearly' ? 12 : 1), 0);
  el.innerHTML = top('Recurring', null, aheadRight(plusBtn('a recurring entry'))) +
    '<p class="pss-lead">Each one shows up in Activity on its day, under Dues, to confirm. Deleting it there skips it for that month only.</p>' +
    (act.length ? '<div class="ph-sum"><div><div class="k">Going out a month</div><div class="v">' + App.money(monthly) + '</div></div><div><div class="k">Set up</div><div class="v">' + act.length + '</div></div></div>' +
      TYPES.map(([t]) => { const g = act.filter(x => x.type === t); return g.length ? '<section>' + cap(esc(TYPE_GROUP[t])) + listCard(g.map(r)) + '</section>' : ''; }).join('')
      : '<div class="ph-card ph-empty">' + (only === 'income' ? 'No regular income yet.' : only ? 'No regular bills yet.' : 'No recurring setups yet. Tap + to add your rent, EMIs, SIPs and subscriptions.') + '</div>') +
    hiddenBox(hid.map(r), 'row');
  const open = x => openRecurring(x, only ? { type: only === 'out' ? 'expense' : only } : null);
  el.addEventListener('click', e => { if (e.target.closest('[data-new]')) return open(null); const b = e.target.closest('[data-id]'); if (b) open(rows.find(x => String(x.id) === b.dataset.id)); });
};

/* ---------- Planned one-offs ---------- */
const openPlanned = x => openSetup({ table: 'planned_items', what: 'planned one-off', row: x, fields: F.planned(), name: () => 'this planned one-off',
  defaults: () => ({ type: 'expense', month: thisMonth() }), delMessage: 'It is removed from Cash flow.' });
S.oneoffs = async el => { location.replace('#/bombs'); };
S.oneoffsOld = async el => {
  const { rows } = await App.api.get('/api/setup/planned_items');
  const cur = thisMonth();
  const r = x => { const cat = App.nameOf('categories', x.category_id); return row({ attrs: 'data-id="' + x.id + '"', ic: App.iconFor(cat || x.description, x.type), hue: App.hue(cat || x.description), title: x.description || cat || typeLabel(x.type),
    sub: [x.description && cat ? cat : '', typeLabel(x.type), personName(x.person_id), x.note].filter(Boolean).join(' · '),
    amt: (x.type === 'income' ? '+' : '') + App.inr(x.amount), amtCls: x.type === 'income' ? 'in' : x.type === 'savings' ? 'sav' : '' }); };
  const byMonth = list => { const g = []; list.forEach(x => { const l = g[g.length - 1]; if (l && l.m === x.month) l.rows.push(x); else g.push({ m: x.month, rows: [x] }); }); return g; };
  const ahead = rows.filter(x => x.month >= cur), past = rows.filter(x => x.month < cur);
  const monthBlock = g => '<div class="ph-day"><span>' + esc(App.month(g.m)) + '</span><span>' + App.money(g.rows.reduce((s, x) => s + (x.type === 'income' ? 0 : x.amount), 0)) + ' out</span></div>' + g.rows.map(r).join('');
  el.innerHTML = top('Planned one-offs', null, aheadRight(plusBtn('a planned one-off'))) +
    '<p class="pss-lead">Big one-time amounts you expect in a month: a hospital bill, school admission, a bonus. Cash flow adds each one to its month.</p>' +
    (ahead.length ? '<div class="ph-card ph-list">' + byMonth(ahead).map(monthBlock).join('') + '</div>' : '<div class="ph-card ph-empty">Nothing planned ahead. Example: Feb 2027 · Expense · Medical · Delivery · ₹3,00,000.</div>') +
    (past.length ? '<details class="pss-hid"><summary>Earlier months · ' + plural(past.length, 'item') + '</summary><div class="ph-card ph-list">' + byMonth(past).map(monthBlock).join('') + '</div></details>' : '');
  const open = openPlanned;
  el.addEventListener('click', e => { if (e.target.closest('[data-new]')) return open(null); const b = e.target.closest('[data-id]'); if (b) open(rows.find(x => String(x.id) === b.dataset.id)); });
};

/* ---------- Events: a rough budget for a trip or a festival (spends are linked to it when added) ---------- */
const EVENT_FIELDS = () => [
  { key: 'name', label: 'Name', type: 'text', required: true, placeholder: 'Goa trip, Diwali, a wedding…' },
  { key: 'start_date', label: 'From', type: 'date', required: true, half: true },
  { key: 'end_date', label: 'Until', type: 'date', half: true, placeholder: 'No end date', hint: 'Leave empty, if End Date is not planned yet.' },
  { key: 'budget', label: 'Budget', type: 'money', required: true, hint: 'An estimated amount against which you can compare the actual spends.' },
  // p98: who it is for; its spends take that person as Paid for (Family leaves Paid for as it is)
  { key: 'for_id', label: 'For', type: 'chips', ref: true, options: v => [{ value: '', label: 'Family', emoji: App.ico('home') }].concat(peopleOf('for_id')(v)),
    hint: 'Who the event is for? If an individual is picked only they can use it to track expenses, else pick family.' },
  // p99: shared with others (names only): each spend on it is split, and only our part is spending
  { key: 'shared', label: 'Shared trip', type: 'custom', html: v => tripHtml(v), click: tripClick },
  { key: 'note', label: 'Note', type: 'text' },
];
const tripOf = v => { try { const x = JSON.parse(v.shared || ''); return x && typeof x === 'object' ? Object.assign({ us: 1, p: [], done: [] }, x) : { us: 1, p: [], done: [] }; } catch (e) { return { us: 1, p: [], done: [] }; } };
const tripHtml = v => {
  const t = tripOf(v), on = !!t.on, ev = { shared: JSON.stringify(Object.assign({}, t, { on: true })) };
  const st = (k, n) => '<span class="trip-st"><button type="button" data-cu="shared" data-ta="-" data-tk="' + k + '" aria-label="One share less">−</button><b>' + n + '</b><button type="button" data-cu="shared" data-ta="+" data-tk="' + k + '" aria-label="One share more">+</button></span>';
  const row = (k, nm, sub, n) => '<div class="trip-r">' + App.trip.face(ev, k, 'trip-fc') + '<button type="button" class="nm" ' + (k === 'us' ? 'disabled' : 'data-cu="shared" data-ta="ren" data-tk="' + k + '"') + '>' + esc(nm) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</button>' + st(k, n) + '</div>';
  return '<button type="button" class="pss-sw" data-cu="shared" data-ta="sw" role="switch" aria-checked="' + on + '"><span>Shared trip<small>' + (on ? 'Split with others on it' : 'Going with friends or relatives? Split the spends') + '</small></span><i></i></button>' +
    (on ? '<div class="trip-ppl">' + row('us', 'Us', 'Your family', Number(t.us) || 1) + t.p.map(p => row(p.k, p.n, '', Number(p.s) || 1)).join('') +
      '<button type="button" class="trip-add" data-cu="shared" data-ta="add">+ Add someone</button></div>' +
      '<div class="hint">Each spend is split by shares (a bigger family can have 2), and only your share counts as your spending. Names only: they need no app. Tap a name to change or remove it.</div>' : '');
};
const tripClick = async (b, v) => {
  const t = tripOf(v), a = b.dataset.ta, k = b.dataset.tk, put = () => { v.shared = JSON.stringify(t); };
  const ask = async (title, value) => { const r = await App.form({ title, fields: [{ name: 'name', label: 'Name', value: value || '', hint: value ? 'Clear the name to take them off the trip.' : 'A person or a whole family, e.g. Friend’s family' }], submit: value ? 'Save' : 'Add' }); return r ? String(r.name || '').trim() : null; };
  if (a === 'sw' && t.on && v.id && !(await App.confirm('Spends already split on it stay as they are (only your share counts). The Settle up card hides until you turn it on again.', { title: 'Stop sharing ' + ((v.name || '').trim() || 'this trip') + '?', okLabel: 'Stop sharing', cancelLabel: 'Keep it' }))) return;
  if (a === 'sw') { t.on = !t.on; if (t.on && !t.p.length) { const n = await ask('Who else is coming?'); if (n) t.p.push({ k: 'p' + Date.now().toString(36), n, s: 1 }); else t.on = false; } return put(); }
  if (a === 'add') { const n = await ask('Who else is coming?'); if (n) t.p.push({ k: 'p' + Date.now().toString(36), n, s: 1 }); return put(); }
  if (a === '+' || a === '-') {
    const d = a === '+' ? 1 : -1;
    if (k === 'us') t.us = Math.min(9, Math.max(1, (Number(t.us) || 1) + d)); else t.p.forEach(p => { if (p.k === k) p.s = Math.min(9, Math.max(1, (Number(p.s) || 1) + d)); });
    return put();
  }
  if (a === 'ren') {
    const p = t.p.find(x => x.k === k); if (!p) return;
    const n = await ask('Name', p.n); if (n === null) return;
    if (!n && v.id && await App.trip.uses(Object.assign({}, v, { shared: JSON.stringify(Object.assign({}, t, { on: true })) }), k).catch(() => false)) {
      await App.confirm(p.n + ' paid or shares spends on this trip, or has a settle-up. Change those spends first (or give their part to someone else), then take them off.', { title: p.n + ' is in this trip’s spends', okLabel: 'OK', cancelLabel: 'Close' });
      return;
    }
    if (n) p.n = n; else if (await App.confirm(p.n + ' comes off the trip. New spends are split without them.', { title: 'Take ' + p.n + ' off?', okLabel: 'Take off', danger: true })) t.p = t.p.filter(x => x.k !== k);
    if (!t.p.length) t.on = false;
    return put();
  }
};
/* p98: For changed on an event that already has spends: once, all of them or only new ones */
const evForSpends = async (ev, was) => {
  const now = Number(ev.for_id) || null; if (now === (Number(was) || null)) return '';
  let es; try { es = (await App.api.get('/api/ledger?' + App.qs({ from: App.addMonths(String(ev.start_date).slice(0, 7), -3) + '-01', to: ev.end_date && ev.end_date > App.today() ? ev.end_date : App.today() }))).entries || []; } catch (e) { return ''; }
  const mine = es.filter(e => e.event_id === ev.id && e.type === 'expense' && (Number(e.for_id) || null) !== now);
  if (!mine.length) return '';
  const who = now ? ((App.opt.people || []).find(p => p.id === now) || {}).name || 'them' : 'Family';
  const n = mine.length, all = n === 1 ? 'Yes, that one' : n === 2 ? 'Yes, both' : 'Yes, all ' + n;
  const ok = await App.confirm((n === 1 ? '1 spend is' : n + ' spends are') + ' already linked to ' + ev.name + '. Set Paid for to ' + who + ' on ' + (n === 1 ? 'it' : 'them') + ' too?',
    { title: ev.name + ' is now for ' + who, okLabel: all, cancelLabel: 'Only new ones' });
  if (!ok) return '';
  for (const e of mine) { try { await App.api.put('/api/ledger/' + e.id, { for_id: now }); } catch (x) { /* the rest still change */ } }
  if (App.refresh) App.refresh();
  return 'Saved · ' + n + ' spend' + (n === 1 ? '' : 's') + ' now for ' + who;
};
const openEvent = x => openSetup({ table: 'events', what: 'event', row: x, fields: EVENT_FIELDS(), name: r => r.name,
  defaults: () => ({}), delMessage: 'Its spends stay in Activity; they are just not linked to it any more.',   // no From for you: an event made today for March took its whole budget from this month
  after: async (saved, isNew) => {
    App.events = null;
    if (!isNew && saved && x && (saved.shared || '') !== (x.shared || '') && App.trip.of(saved)) {   // p99: people or shares changed: the split spends follow
      const tj = s => { try { const o = JSON.parse(s || '{}'); return JSON.stringify([o.us, (o.p || []).map(p => [p.k, p.s, p.n])]); } catch (e) { return ''; } };
      if (tj(saved.shared) !== tj(x.shared)) { try { await App.trip.resync(saved); } catch (e) { /* the spends keep their parts */ } }
    }
    if (!isNew && saved && x) { const m = await evForSpends(saved, x.for_id); if (m) return m; }   // p98: For changed: its spends too?
    const r = App.qaResume;                                           // came from the entry screen's "+ New event": back to it, linked
    if (isNew && r && saved && saved.id && App.quickAdd) { App.qaResume = null; setTimeout(() => App.quickAdd({ preset: Object.assign({}, r.preset, { event_id: saved.id }), amount: r.amount, desc: r.desc }), 350); }
    else if (isNew && saved && saved.start_date <= App.today() && App.evPrompts) setTimeout(() => App.evPrompts(), 600);   // p100: on from today: should new spends go on it?
  } });

/* ---------- Bombs: one exact amount on a date, money in (a bonus) or out (a delivery). On the day it waits on Home to
   be confirmed, and the amount can be changed then. Stored in planned_items (month + day). ---------- */
const BOMB_FIELDS = () => [
  { key: 'type', label: 'Money', type: 'chips', required: true, options: () => [{ value: 'expense', label: 'Going out' }, { value: 'income', label: 'Coming in' }], onPick: v => {
    const c = (App.opt.categories || []).find(x => x.id === v.category_id); if (c && c.type !== v.type) v.category_id = null;
  } },
  { key: 'description', label: 'What it is', type: 'text', required: true, placeholder: 'Bonus, delivery, stamp duty…' },
  { key: 'amount', label: 'Amount', type: 'money', required: true },
  { key: 'when', label: 'On', type: 'date', required: true },
  F.catField(),
  { key: 'person_id', label: v => (v.type === 'income' ? 'Got by' : 'Paid by'), type: 'chips', ref: true, options: byOf('person_id') },
  { key: 'note', label: 'Note', type: 'text' },
];
const openBomb = x => {
  const isNew = !x, isBomb = !x || x.type === 'income' || x.type === 'expense';
  if (isNew && App.features.stop('planned_items')) return null;     // past the free limit (core/features.js)
  const row = x ? Object.assign({}, x, { when: x.month + '-' + String(Math.max(1, x.day || 1)).padStart(2, '0') }) : null;
  const toRow = b => { const o = Object.assign({}, b); if (o.when) { o.month = o.when.slice(0, 7); o.day = Number(o.when.slice(8, 10)); } delete o.when; return o; };
  return editSheet({
    title: isNew ? 'New bomb' : 'Edit bomb', isNew, fields: isBomb ? BOMB_FIELDS() : F.planned(),
    values: isNew ? { type: 'expense', when: App.today() } : row,
    save: async b => { if (isNew) await setup.add('planned_items', toRow(b)); else await setup.put('planned_items', x.id, toRow(b)); App.bombs = null; return isNew ? 'Added' : 'Saved'; },
    del: isNew ? null : { title: 'Delete ' + (x.description || 'this bomb') + '?', message: 'It is taken out of the months ahead, and its row to confirm goes too.', run: async () => { const m = await setup.del('planned_items', x.id); App.bombs = null; return m; } },
  });
};

/* ---------- the + menus (core/phone.js) and other screens open these ---------- */
const pickOne = (kind, key, label, empty) => ({ key, label, type: 'chips', ref: true, required: true, empty, options: v => pick(kind, v[key]).map(x => ({ value: x.id, label: x.name })) });
const onlyOne = kind => { const l = pick(kind); return l.length === 1 ? l[0].id : null; };
App.phAdd = {
  loan: o => openLoan(null, o),
  borrow: o => openBorrow(null, o),
  rate: id => openSetup({ table: 'loan_rates', what: 'rate change', fields: [pickOne('loans', 'loan_id', 'Loan', 'Add a Loan Name.')].concat(F.rates()),
    defaults: () => ({ from_date: App.today(), effect: 'months', loan_id: id || onlyOne('loans') }) }),
  place: o => openPlace(null, o),
  value: id => openSetup({ table: 'savings_values', what: 'value update', fields: [pickOne('savings', 'place_id', 'Savings place', 'Add a savings place first.')].concat(F.values()),
    defaults: () => ({ date: App.today(), place_id: id || onlyOne('savings') }) }),
  recurring: (preset, o) => openRecurring(null, preset || null, o),
  planned: x => openBomb(x || null),
  bomb: x => openBomb(x || null),
  event: x => openEvent(x || null),
};


App.ps.openRecurring = openRecurring;   // the accounts review (phone-settings.js)
})();
