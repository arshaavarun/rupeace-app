/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* Loans and Savings (status only), and the Next 12 months (GET /api/projection) with its card on Home. */
(function () {
'use strict';
const App = window.App;
const esc = App.esc;
const { FULL, I, topBar, statStrip, statBar, timeLeft, givenPct } = App.ph;
const pic = id => !!App.scene && App.scene.on(id);               // the top card's picture (core/phone-scene.js), else the plain card
const loanBar = pct => (pic('loanboats') ? App.lighthouse.bar(pct) : statBar(pct));

/* ================= Loans (status only) ================= */
/* when every loan is over: the last month any of them ends, money from family and friends included (the month it is hoped to
   be given back by). One with no end to go by (whenever possible, interest only, a hoped month gone by) means no Loan-free
   month: then when the banks are done, if all of theirs end; else none. Loans page and Settings > Loans */
App.loanFree = list => {
  const cur = App.today().slice(0, 7), open = (list || []).filter(l => l.active !== 0 && l.status !== 'closed');
  const end = l => { const m = String(l.loan_free || l.loan_free_plan || (l.kind === 'family' ? l.back_by : '') || '').slice(0, 7); return m >= cur ? m : ''; };
  const last = l => (l.length && l.every(end) ? l.map(end).sort().pop() : null);
  const banks = open.filter(l => l.kind !== 'family'), all = last(open), b = all ? null : last(banks);
  return { label: b ? 'Banks done' : 'Loan-free', month: all || b };
};
const monthLabel = ym => (ym ? App.month(ym) : '—');
App.phonePage('loans', {
  title: 'Loans',
  async render(el) {
    const back = App.addMonths(App.today().slice(0, 7), -3);
    const [d, pj, past] = await Promise.all([App.api.get('/api/loans'), App.api.get('/api/projection?months=1').catch(() => null),
      App.api.get('/api/ledger?' + App.qs({ from: back + '-01', to: App.monthEnd(App.addMonths(App.today().slice(0, 7), -1)) })).catch(() => null)]);
    const f = d.family || {}, all = (d.loans || []).filter(l => l.active !== 0);
    const fam = all.filter(l => l.kind === 'family' && l.status !== 'closed'), loans = all.filter(l => l.kind !== 'family');
    /* top card (owner 2026-12-20): Of income = the month's loan payments against a normal month's income (next month in the
       Next 12 months forecast: salary and other regular income, no one-off planned income; none there: the best of the last 3
       full months), and loan-free = the last month any
       loan ends, a loan not started included */
    const open = loans.filter(l => l.active !== 0 && l.status !== 'closed');
    const nm = pj && pj.months && pj.months.find(m => !m.first);
    const byMonth = {}; ((past && past.entries) || []).filter(e => e.type === 'income' && e.status !== 'pending').forEach(e => { const m = e.date.slice(0, 7); byMonth[m] = (byMonth[m] || 0) + (Number(e.amount) || 0); });
    const income = (nm ? nm.lines.filter(l => l.group === 'in' && l.note !== 'planned').reduce((a, l) => a + l.amount, 0) : 0)
      || Math.max(0, ...Object.values(byMonth));   // no regular income in the forecast (no recurring salary yet): the best of the last 3 full months
    const emiPct = income > 0.5 && f.monthly > 0.5 ? Math.round(f.monthly / income * 100) : null;
    const free = App.loanFree(all);
    const lc = App.loanClose ? App.loanClose.list(all) : { ask: '', fold: '', hide: new Set() };   // core/phone-loan-close.js
    el.className = 'ph ph-loans';
    el.innerHTML = topBar('<div class="ph-title">Loans</div>') +
      (loans.length || fam.length ? (pic('loanboats') ? App.lighthouse.card({ loans: loans.concat(fam), left: f.outstanding, monthly: f.monthly, pct: emiPct, free: free.month, freeLabel: free.label, split: fam.length && loans.length ? 'Banks ' + App.money(f.banks || 0) + ' · Friends and family ' + App.money(f.borrowed || 0) : '' }) :
        '<section class="ph-hero"><div class="lbl"><span>Still to repay</span></div><div class="big">' + App.money(f.outstanding) + '</div>' +
        '<div class="note">' + (fam.length ? 'Banks ' + App.money(f.banks || 0) + ' · Friends and family ' + App.money(f.borrowed || 0)
          : f.next ? 'Next: ' + App.inr(Math.round(f.next.amount)) + ' on ' + App.date(f.next.date) + ' · ' + esc(f.next.loan || '') : 'No payment due') + '</div>' +
        '<div class="trio"><div>Monthly<b>' + App.money(f.monthly) + '</b></div><div>Of income<b>' + (emiPct === null ? '—' : emiPct + '%') + '</b></div><div>' + free.label + '<b>' + esc(free.month ? App.month(free.month) : '—') + '</b></div></div></section>') +
        (fam.length && loans.length ? '<div class="ph-sec">Banks</div>' : '') +
        lc.ask + loans.filter(l => !lc.hide.has(l.id)).map(loanCard).join('') +
        (fam.length ? '<div class="ph-sec">Friends and family</div>' + fam.map(borrowCard).join('') : '') + lc.fold
        : (App.emptyCard && App.emptyCard('loans')) || '<div class="ph-card ph-empty">No loans yet. Tap + to add your home, car, personal or gold loan, or money borrowed from family or friends.</div>');
    el.onclick = e => {
      if (App.loanClose && App.loanClose.listClick(e, all)) return;
      const pb = e.target.closest('[data-payback]');
      if (pb) { e.preventDefault(); return App.quickAdd({ preset: { type: 'loan', loan_id: Number(pb.dataset.payback) } }); }
      const c = e.target.closest('[data-borrow]');
      if (c && App.openBorrow) App.api.get('/api/setup/loans').then(r => { const L = ((r && r.rows) || []).find(x => String(x.id) === c.dataset.borrow); if (L) App.openBorrow(L); });
    };
  },
  after(el) { if (App.scene) App.scene.start(el); },
});
/* one bank loan on the list: left, the next EMI and the time left, and how much of it is repaid */
const loanCard = L => {
  const st = String(L.status || ''), nd = L.next_due, pre = nd && nd.kind === 'pre_emi';
  const pct = L.released > 0 ? Math.min(100, Math.max(0, (1 - L.outstanding / L.released) * 100)) : 0;
  const tag = L.missed ? '<span class="ph-tag bad">' + L.missed + ' missed</span>' : st && st !== 'EMI' ? '<span class="ph-tag' + (st === 'closed' ? ' good' : '') + '">' + esc(App.label(st)) + '</span>' : '';
  /* time to the last EMI, as the loan is expected to run (planned prepayments count, as in the top card's Loan-free) */
  const left = st === 'closed' ? 'Closed' : L.repay === 'interest' && !L.loan_free ? 'Interest only'
    : L.loan_free ? timeLeft(App.mIx(L.loan_free) - App.mIx(App.today())) : L.tenure_months ? timeLeft(Number(L.tenure_months)) : '—';
  return '<a class="ph-card ph-tap ph-stat" href="#/settings?s=loan&id=' + L.id + '"><div class="hd"><div><h3>' + esc(L.name) + '</h3><small>' + esc([App.label(L.kind), L.lender, L.rate_now ? L.rate_now + '%' : ''].filter(Boolean).join(' · ')) + '</small></div>' + tag + '</div>' +
    statStrip([['Left', App.money(L.outstanding)],
      [(pre ? (L.repay !== 'emi' ? 'Interest' : 'Pre-EMI') : L.repay === 'bullet' ? 'Final' : 'EMI') + (nd ? ' · ' + App.dm(nd.date) : ''), App.inr(Math.round((pre || L.repay === 'bullet') && nd ? nd.amount : L.emi || 0))],
      ['Time left', left]]) +
    (L.released > 0 ? loanBar(pct) : '') + '</a>';
};
/* money borrowed from family or friends (#20): what is still owed, what was borrowed, and Pay back */
const borrowCard = L => {
  const given = L.given_back || 0, pct = givenPct(given, L.principal);
  const plan = L.give_back === 'monthly' ? App.inr(L.emi || 0) + ' a month' : L.back_by ? 'back by ' + App.month(L.back_by) : 'whenever possible';
  return '<div class="ph-card ph-tap ph-fam ph-stat" role="button" tabindex="0" data-borrow="' + L.id + '"><div class="hd"><div><h3>From ' + esc(L.name) + '</h3><small>' + esc((L.start_date ? 'Since ' + App.date(L.start_date) + ' · ' : '') + plan) + '</small></div>' +
    (L.missed ? '<span class="ph-tag bad">' + L.missed + ' missed</span>' : '<span class="ph-tag fam">No interest</span>') + '</div>' +
    statStrip([['Still to give back', App.money(L.outstanding)], ['Borrowed', App.money(L.principal)], ['Given back', App.money(given)]]) +
    loanBar(pct) + '<div class="ph-foot"><span>' + (L.missed ? 'No interest' : given > 0.5 ? Math.round(pct) + '% given back' : 'Nothing given back yet') + '</span>' +
    '<button type="button" class="ph-pb" data-payback="' + L.id + '">Pay back</button></div></div>';
};
Object.assign(App.ph, { loanCard, borrowCard });                 // the setup step's list has the same cards (core/phone-ahead-setup.js)

/* ================= Savings (status only) ================= */
/* one savings place on the list. ents: this month's entries, for one still to be paid into: "₹25,000 due 15 Dec" until its day
   passes, then "to go" (#28) */
const placeCard = (p, ents) => {
  const today = App.today(), tgt = p.monthly_target > 0, pct = tgt ? Math.min(100, p.this_month / p.monthly_target * 100) : 0;
  const due = tgt && !p.target_met ? ents.filter(e => e.type === 'savings' && e.status === 'pending' && e.savings_id === p.id && e.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0] : null;
  const tag = tgt ? (p.target_met ? '<span class="ph-tag good">Target met</span>' : '<span class="ph-tag ' + (due ? '' : 'warn') + '">' + App.money(Math.max(0, p.monthly_target - p.this_month)) + (due ? ' due ' + App.dm(due.date) : ' to go') + '</span>') : '';
  return '<a class="ph-card ph-tap ph-stat" href="#/settings?s=place&id=' + p.id + '"><div class="hd"><div><h3>' + esc(p.name) + '</h3><small>' + esc([p.kind_label, p.owner, p.provider].filter(Boolean).join(' · ')) + '</small></div>' + tag + '</div>' +
    statStrip([['Put in', App.money(p.put_in_total)], ['Gain', p.gain ? (p.gain > 0 ? '+' : '−') + App.money(Math.abs(p.gain)) : '—', p.gain > 0 ? 'pos' : p.gain < 0 ? 'neg' : ''], ['Worth now', App.money(p.value_now)]]) +
    (tgt ? statBar(pct, p.target_met ? 'good' : '') : '') + '</a>';
};
App.ph.placeCard = placeCard;                                        // the setup step's list has the same cards, as for loans
App.phonePage('savings', {
  title: 'Savings',
  async render(el) {
    const [d, lg] = await Promise.all([App.api.get('/api/savings'), App.api.get('/api/ledger?' + App.qs({ from: App.today().slice(0, 7) + '-01', to: App.monthEnd(App.today()) })).catch(() => null)]);
    const T = d.totals || {}, places = (d.places || []).filter(p => p.active !== 0), today = App.today();
    const mat = App.savOut ? await App.savOut.matured(places) : { html: '', ids: new Set() };   // core/phone-savings-out.js
    el.className = 'ph ph-savings';
    el.onclick = e => { if (App.savOut) App.savOut.maturedClick(e, places); };
    const grew = T.gain ? (T.gain > 0 ? 'Up ' : 'Down ') + App.money(Math.abs(T.gain)) + ' on what went in' + (T.gain_pct ? ' (' + Math.abs(Math.round(T.gain_pct * 10) / 10) + '%)' : '') + (App.savOut ? App.savOut.yearly(T.xirr_pct) : '') : '';
    el.innerHTML = topBar('<div class="ph-title">Savings</div>') +
      (places.length ? (pic('savepiggy') ? App.piggy.card({ places, value: T.value_now, month: today.slice(0, 7), note: grew }) : '<section class="ph-hero"><div class="lbl"><span>Worth now</span></div><div class="big">' + App.money(T.value_now) + '</div>' +
        '<div class="note">' + (grew || App.money(T.put_in_total) + ' put in so far') + '</div>' +
        '<div class="trio"><div>This month<b>' + App.money(T.this_month) + '</b></div><div>Target<b>' + App.money(T.monthly_target) + '</b></div><div>Places<b>' + places.length + '</b></div></div></section>') +
        (d.unlinked && d.unlinked.count ? '<div class="ph-pend" style="cursor:default">' + I.clock + '<span class="sp">' + d.unlinked.count + ' savings entr' + (d.unlinked.count > 1 ? 'ies have' : 'y has') + ' no place picked (' + App.inr(d.unlinked.amount) + ')</span></div>' : '') +
        mat.html +
        places.filter(p => !mat.ids.has(p.id)).map(p => placeCard(p, (lg && lg.entries) || [])).join('')
        : (App.emptyCard && App.emptyCard('savings')) || '<div class="ph-card ph-empty">No savings places yet. Tap + to add your mutual funds, PPF, EPF, NPS, FDs and so on.</div>');
  },
  after(el) { if (App.scene) App.scene.start(el); },
});

/* ================= Next 12 months (read-only projection, GET /api/projection) ================= */
/* a forecast, made from averages: shown in whole rupees (amounts people entered keep their paise everywhere else) */
const est = v => App.inr(App.whole(v));
const monthWord = (m, first) => (first ? 'Rest of ' + FULL[Number(m.slice(5, 7)) - 1] : App.month(m));
const verdictOf = d => (d.short ? 'Money runs short in ' + App.month(d.short.month) + ' (' + est(-d.short.end) + ')'
  : "You're fine through " + App.month(d.through));
const lowestOf = d => {
  const lo = d.lowest; if (!lo) return '';
  const goal = (lo.events || []).find(e => e.kind === 'goal');
  return lo.end < 0 ? 'Lowest: ' + App.month(lo.month) + ' · short by ' + est(-lo.end)
    : (lo.status === 'tight' ? 'Tightest: ' : 'Lowest: ') + App.month(lo.month) + ' · ' + est(lo.end) + ' left' + (goal ? ' after ' + goal.label : '');
};
/* Home: one card, a sentence and a small line of cash at each month end */
const aheadCard = full => {
  if (!full || !full.months || full.months.length < 2) return '';
  const d = (App.goldLocks && App.goldLocks.cut(full)) || full;
  const ends = d.months.map(m => m.end), lo = Math.min(0, ...ends), hi = Math.max(1, ...ends);
  const W = 300, H = 48, X = i => (i / (ends.length - 1) * W).toFixed(1), Y = v => (H - 5 - (v - lo) / ((hi - lo) || 1) * (H - 10)).toFixed(1);
  let k = 0; ends.forEach((v, i) => { if (v < ends[k]) k = i; });
  const bad = !!d.short;
  return '<a class="ph-card hm-ahead" href="#/ahead" aria-label="Next 12 months: ' + esc(verdictOf(d)) + '. Open the month by month view">' +
    '<div class="hd"><div><h3>Next 12 months</h3></div><span class="go" aria-hidden="true">›</span></div>' +
    '<div class="hm-verdict' + (bad ? ' neg' : '') + '">' + esc(verdictOf(d)) + '</div>' +
    '<svg class="hm-spark" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' +
      (lo < 0 ? '<line x1="0" x2="' + W + '" y1="' + Y(0) + '" y2="' + Y(0) + '" class="zero"/>' : '') +
      '<polyline points="' + ends.map((v, i) => X(i) + ',' + Y(v)).join(' ') + '"/>' +
      '<circle cx="' + X(k) + '" cy="' + Y(ends[k]) + '" r="4" class="' + (ends[k] < 0 ? 'bad' : 'low') + '"/></svg>' +
    '<div class="hm-low">' + esc(lowestOf(d)) + '</div></a>';
};

let aheadData = null;
/* a month's pop-up (owner's pick, 2026-12-25): one line for each kind, nothing to open, one sentence at the top. What each kind
   is made of is not listed: it is an estimate, not a bill */
const KIND = [['Money in', l => l.group === 'in'], ['Day-to-day spending', l => l.group === 'spend'], ['Bills', l => l.group === 'bills'], ['EMIs', l => l.group === 'loans'],
  ['Savings', l => l.group === 'savings'], ['Bombs', l => l.group === 'goals' && l.note !== 'event budget'], ['Events', l => l.group === 'goals' && l.note === 'event budget']];
const monthBody = m => {
  const line = (label, amt, cls) => '<div class="ph-row am-line' + (cls ? ' ' + cls : '') + '"><span class="nm"><b>' + label + '</b></span><span class="am"><span class="amt' + (!cls && amt > 0 ? ' in' : '') + '">' +
    (cls ? est(amt) : (amt > 0 ? '+' : '−') + est(Math.abs(amt))) + '</span></span></div>';
  const kinds = KIND.map(([name, is]) => [name, (m.lines || []).filter(is).reduce((a, l) => a + (Number(l.amount) || 0), 0)]).filter(k => Math.abs(k[1]) > 0.5);
  return '<div class="am-say"><span>Projections based on the current setup in RuPeace</span>' +
    (m.status === 'short' ? '<span class="ph-tag bad">Short</span>' : m.status === 'tight' ? '<span class="ph-tag warn">Tight</span>' : '') + '</div>' +
    '<div class="ph-list">' + line(m.first ? 'Today' : 'Start of month', m.start, 'edge') + kinds.map(k => line(k[0], k[1])).join('') + line('End of month', m.end, 'edge tot') + '</div>';
};
const showMonth = m => App.bsheet({ title: monthWord(m.month, m.first), cls: 'menu', focus: false, body: monthBody(m) });
App.phonePage('ahead', {
  title: 'Next 12 months',
  async render(el) {
    const full = await App.api.get('/api/projection'), cut = App.goldLocks ? App.goldLocks.cut(full) : null;   // Gold: the later months without their figures
    const d = aheadData = cut || full;
    if (App.guide) App.guide.mark('ahead');
    const last = cut ? d.months.find(m => m.month === d.through) : d.months[d.months.length - 1];
    el.className = 'ph ph-ahead';
    el.innerHTML = '<div class="ph-top"><a class="ah-back" href="#/home" aria-label="Back to Home">' + I.left + '<span>Next 12 months</span></a>' + App.avatar() + '</div>' +
      (App.guide ? App.guide.tip('ahead', 'Worked out from everything already in the app. Tap a month to see where its number comes from.') : '') +
      (pic('aheadcoaster') ? App.coaster.card(d, cut ? App.goldLocks.FREE_MONTHS : 0) :
      '<section class="ph-hero"><div class="lbl"><span>Bank and cash at the end of ' + esc(App.month(last.month)) + '</span></div>' +
      '<div class="big' + (last.end < 0 ? ' neg' : '') + '">' + App.money(last.end) + '</div>' +
      '<div class="note" style="margin:0">From ' + est(d.start) + ' today · ' + esc(verdictOf(d)) + '</div></section>' +
      '<article class="ph-card"><div class="hd"><div><h3>Cash at each month end</h3><small>' + ((d.past || []).length ? 'Last ' + (d.past.length === 1 ? 'month' : d.past.length + ' months') + ', then the next 12 · Dots mark planned expenses and loans ending' : 'Marked: planned expenses and loans ending') + '</small></div></div><div class="chart ph-chart ah-chart" data-chart></div></article>') +
      '<section><div class="ph-cap"><span>Month by month</span></div><div class="ph-card ph-list ph-months">' + d.months.map((m, k) => {
        const [y, mo] = m.month.split('-').map(Number);
        const ev = m.events.map(e => e.kind === 'goal' ? e.label + ' ' + est(e.amount) : e.label + ' · +' + est(e.amount) + ' a month after').join(' · ');
        return '<button type="button" class="ph-row" data-am="' + k + '"><span class="ic" style="--h:var(--accent)">' + App.MN[mo - 1] + '<br>' + String(y).slice(2) + '</span>' +
          '<span class="nm"><b>' + esc(monthWord(m.month, m.first)) + '</b><span>' + esc(ev || 'In ' + est(m.in) + ' · out ' + est(m.out)) + '</span></span>' +
          '<span class="am"><span class="amt' + (m.end < 0 ? ' neg' : '') + '">' + est(m.end) + '</span>' + (m.status !== 'ok' ? '<span class="ph-tag ' + (m.status === 'short' ? 'bad' : 'warn') + '">' + (m.status === 'short' ? 'Short' : 'Tight') + '</span>' : '') + '</span></button>';
      }).join('') + '</div></section>' +
      '<div class="hint pl-src">Worked out from:' + '<ul class="bl"><li>Balances today, card dues taken off</li><li>Recurring income and bills</li><li>Loans</li><li>Savings targets</li><li>Planned expenses</li><li>Your spending per day since you began (up to 3 months)</li></ul>' +
        /* money that came in only once (a bonus): said here, never repeated in the months ahead */
        (d.basis && (d.basis.once || []).length ? '<p>Not repeated, came in once: ' + esc(d.basis.once.map(o => o.label + ' ' + est(o.amount)).join(', ')) + '</p>' : '') + '</div>';
    el.addEventListener('click', e => { const b = e.target.closest('[data-am]'); if (b) showMonth(d.months[Number(b.dataset.am)]); });
  },
  after(el) {
    if (App.scene) App.scene.start(el);
    const host = el.querySelector('[data-chart]'), d = aheadData;
    if (!host || !d) return;
    const marks = [];
    d.months.forEach(m => m.events.forEach(e => marks.push({ x: m.month, label: e.kind === 'goal' ? e.label : e.label })));
    const past = d.past || [];   // the last 3 month ends as they really were (none from before the family started)
    App.chart(host, { height: 230, compact: true, series: [{ label: 'Estimate', color: 'var(--accent)', points: past.map(m => ({ x: m.month, y: m.end })).concat(d.months.map(m => ({ x: m.month, y: m.end }))) }],
      split: past.length ? { x: d.months[0].month, before: 'Actual', after: 'Estimate →', pastColor: 'var(--muted)' } : null,
      marks, refs: d.months.some(m => m.end < 0) || past.some(m => m.end < 0) ? [{ y: 0, label: '' }] : [] });
    if (App.goldLocks) App.goldLocks.chart(host, d);
  },
});
App.phonePage('plan', { title: 'Next 12 months', render(el) { App.swap('#/ahead'); el.innerHTML = ''; } });   // old links

App.ph.monthBody = monthBody;   // a month's pop-up (google/test/month_popup.js)
App.ph.aheadCard = aheadCard;   // the card on Home (phone-home.js)
})();
