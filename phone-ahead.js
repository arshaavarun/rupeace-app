/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* Loans and Savings (status only), and the Next 12 months (GET /api/projection) with its card on Home. */
(function () {
'use strict';
const App = window.App;
const esc = App.esc;
const { FULL, I, topBar } = App.ph;

/* ================= Loans (status only) ================= */
const monthLabel = ym => (ym ? App.month(ym) : '—');
App.phonePage('loans', {
  title: 'Loans',
  async render(el) {
    const d = await App.api.get('/api/loans');
    const f = d.family || {}, all = (d.loans || []).filter(l => l.active !== 0);
    const fam = all.filter(l => l.kind === 'family' && l.status !== 'closed'), loans = all.filter(l => l.kind !== 'family');
    el.className = 'ph ph-loans';
    el.innerHTML = topBar('<div class="ph-title">Loans</div>') +
      (loans.length || fam.length ? '<section class="ph-hero"><div class="lbl"><span>Still to repay</span></div><div class="big">' + App.money(f.outstanding) + '</div>' +
        '<div class="note">' + (fam.length ? 'Banks ' + App.money(f.banks || 0) + ' · Friends and family ' + App.money(f.borrowed || 0)
          : f.next ? 'Next: ' + App.inr(Math.round(f.next.amount)) + ' on ' + App.date(f.next.date) + ' · ' + esc(f.next.loan || '') : 'No payment due') + '</div>' +
        '<div class="trio"><div>Monthly<b>' + App.money(f.monthly) + '</b></div><div>Debt-free<b>' + esc(f.debt_free ? App.month(f.debt_free) : '—') + '</b></div><div>Prepay saves<b>' + (f.interest_saved > 0.5 ? App.money(f.interest_saved) : '—') + '</b></div></div></section>' +
        (fam.length && loans.length ? '<div class="ph-sec">Banks</div>' : '') +
        loans.map(L => {
          const st = String(L.status || ''), tag = st === 'EMI' ? 'good' : st === 'closed' ? 'good' : L.missed ? 'bad' : '';
          const paidPct = L.released > 0 ? Math.min(100, Math.max(0, (1 - L.outstanding / L.released) * 100)) : 0;
          return '<a class="ph-card ph-tap" href="#/settings?s=loan&id=' + L.id + '"><div class="hd"><div><h3>' + esc(L.name) + '</h3><small>' + esc([App.label(L.kind), L.lender, L.rate_now ? L.rate_now + '% a year' : ''].filter(Boolean).join(' · ')) + '</small></div>' +
            '<span class="ph-tag ' + tag + '">' + esc(App.label(st) || '—') + '</span></div>' +
            '<div class="ph-kv"><div><div class="k">Outstanding</div><div class="v">' + App.money(L.outstanding) + '</div></div>' +
            '<div><div class="k">' + (L.next_due && L.next_due.kind === 'pre_emi' ? (L.repay === 'interest' ? 'Interest' : 'Pre-EMI') : 'EMI') + '</div><div class="v">' + App.inr(Math.round(L.next_due && L.next_due.kind === 'pre_emi' ? L.next_due.amount : L.emi)) + '</div></div>' +
            '<div><div class="k">Next due</div><div class="v">' + (L.next_due ? esc(App.date(L.next_due.date)) : '—') + '</div></div>' +
            '<div><div class="k">Loan-free</div><div class="v">' + esc(L.repay === 'interest' && !L.loan_free ? 'Interest only' : monthLabel(L.loan_free_plan || L.loan_free)) + '</div></div></div>' +
            (L.released > 0 ? '<div class="ph-bar" title="Repaid"><i style="width:' + paidPct.toFixed(1) + '%"></i></div><div class="ph-foot"><span>' + Math.round(paidPct) + '% of ' + App.money(L.released) + ' repaid</span>' +
              (L.missed ? '<span class="ph-tag bad">' + L.missed + ' missed</span>' : '') + '</div>'
              : '<div class="ph-foot" style="margin-top:10px"><span>Nothing released yet' + (L.principal ? ' · ' + App.money(L.principal) + ' sanctioned' : '') + '</span></div>') +
            '</a>';
        }).join('') +
        (fam.length ? '<div class="ph-sec">Friends and family</div>' + fam.map(borrowCard).join('') : '')
        : '<div class="ph-card ph-empty">No loans yet. Tap + to add your home, car, personal or gold loan, or money borrowed from family or friends.</div>');
    el.onclick = e => {
      const pb = e.target.closest('[data-payback]');
      if (pb) { e.preventDefault(); return App.quickAdd({ preset: { type: 'loan', loan_id: Number(pb.dataset.payback) } }); }
      const c = e.target.closest('[data-borrow]');
      if (c && App.openBorrow) App.api.get('/api/setup/loans').then(r => { const L = ((r && r.rows) || []).find(x => String(x.id) === c.dataset.borrow); if (L) App.openBorrow(L); });
    };
  },
});
/* money borrowed from family or friends (#20): what is still owed, what was borrowed, and Pay back */
const borrowCard = L => {
  const given = L.given_back || 0, pct = L.principal > 0 ? Math.min(100, Math.max(0, given / L.principal * 100)) : 0;
  const plan = L.give_back === 'monthly' ? App.inr(L.emi || 0) + ' a month' : L.back_by ? 'back by ' + App.month(L.back_by) : 'whenever possible';
  return '<div class="ph-card ph-tap ph-fam" role="button" tabindex="0" data-borrow="' + L.id + '"><div class="hd"><div><h3>From ' + esc(L.name) + '</h3><small>' + esc((L.start_date ? 'Since ' + App.date(L.start_date) + ' · ' : '') + plan) + '</small></div>' +
    '<span class="ph-tag fam">No interest</span></div>' +
    '<div class="ph-kv"><div><div class="k">Still to give back</div><div class="v">' + App.money(L.outstanding) + '</div></div><div><div class="k">Borrowed</div><div class="v">' + App.money(L.principal) + '</div></div></div>' +
    '<div class="ph-bar fam"><i style="width:' + pct.toFixed(1) + '%"></i></div><div class="ph-foot"><span>' + (given > 0.5 ? App.inr(given) + ' given back' : 'Nothing given back yet') + (L.missed ? ' · <b class="neg">' + L.missed + ' missed</b>' : '') + '</span>' +
    '<button type="button" class="ph-pb" data-payback="' + L.id + '">Pay back</button></div></div>';
};

/* ================= Savings (status only) ================= */
App.phonePage('savings', {
  title: 'Savings',
  async render(el) {
    const [d, lg] = await Promise.all([App.api.get('/api/savings'), App.api.get('/api/ledger?' + App.qs({ from: App.today().slice(0, 7) + '-01', to: App.monthEnd(App.today()) })).catch(() => null)]);
    const T = d.totals || {}, places = (d.places || []).filter(p => p.active !== 0), today = App.today();
    /* a place still to be paid into this month: "₹25,000 due 15 Dec" until its day passes, then "Below target" (#28) */
    const dueOf = p => ((lg && lg.entries) || []).filter(e => e.type === 'savings' && e.status === 'pending' && e.savings_id === p.id && e.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
    el.className = 'ph ph-savings';
    el.innerHTML = topBar('<div class="ph-title">Savings</div>') +
      (places.length ? '<section class="ph-hero"><div class="lbl"><span>Worth now</span></div><div class="big">' + App.money(T.value_now) + '</div>' +
        '<div class="note">' + (T.gain ? (T.gain > 0 ? 'Up ' : 'Down ') + App.money(Math.abs(T.gain)) + ' on what went in' + (T.gain_pct ? ' (' + Math.round(T.gain_pct * 10) / 10 + '%)' : '') : App.money(T.put_in_total) + ' put in so far') + '</div>' +
        '<div class="trio"><div>This month<b>' + App.money(T.this_month) + '</b></div><div>Target<b>' + App.money(T.monthly_target) + '</b></div><div>Places<b>' + places.length + '</b></div></div></section>' +
        (d.unlinked && d.unlinked.count ? '<div class="ph-pend" style="cursor:default">' + I.clock + '<span class="sp">' + d.unlinked.count + ' savings entr' + (d.unlinked.count > 1 ? 'ies have' : 'y has') + ' no place picked (' + App.inr(d.unlinked.amount) + ')</span></div>' : '') +
        places.map(p => {
          const tgt = p.monthly_target > 0, pct = tgt ? Math.min(100, p.this_month / p.monthly_target * 100) : 0, due = tgt && !p.target_met ? dueOf(p) : null;
          return '<a class="ph-card ph-tap" href="#/settings?s=place&id=' + p.id + '"><div class="hd"><div><h3>' + esc(p.name) + '</h3><small>' + esc([p.kind_label, p.owner, p.provider].filter(Boolean).join(' · ')) + '</small></div>' +
            (tgt ? '<span class="ph-tag ' + (p.target_met ? 'good' : due ? '' : 'warn') + '">' + (p.target_met ? 'Target met' : due ? App.money(Math.max(0, p.monthly_target - p.this_month)) + ' due ' + Number(due.date.slice(8)) + ' ' + App.MN[Number(due.date.slice(5, 7)) - 1].slice(0, 3) : 'Below target') + '</span>' : '') + '</div>' +
            '<div class="ph-kv"><div><div class="k">Worth now</div><div class="v">' + App.money(p.value_now) + '</div></div>' +
            '<div><div class="k">Gain</div><div class="v ' + (p.gain > 0 ? 'pos' : p.gain < 0 ? 'neg' : '') + '">' + (p.gain ? App.money(p.gain) : '—') + '</div></div>' +
            '<div><div class="k">Put in</div><div class="v">' + App.money(p.put_in_total) + '</div></div>' +
            '<div><div class="k">Last added</div><div class="v">' + (p.last_added ? esc(App.date(p.last_added)) : '—') + '</div></div></div>' +
            (tgt ? '<div class="ph-bar' + (p.target_met ? ' good' : '') + '"><i style="width:' + pct.toFixed(1) + '%"></i></div><div class="ph-foot"><span>' + App.inr(p.this_month) + ' of ' + App.inr(p.monthly_target) + ' this month</span></div>' : '') +
            (p.value_as_of || p.maturity_date ? '<div class="ph-foot" style="margin-top:6px"><span>' + (p.value_as_of ? 'Value checked ' + esc(App.date(p.value_as_of)) : '') + '</span>' + (p.maturity_date ? '<span>Matures ' + esc(App.date(p.maturity_date)) + '</span>' : '') + '</div>' : '') +
            '</a>';
        }).join('')
        : '<div class="ph-card ph-empty">No savings places yet. Tap + to add your mutual funds, PPF, EPF, NPS, FDs and so on.</div>');
  },
});

/* ================= Next 12 months (read-only projection, GET /api/projection) ================= */
/* a forecast, made from averages: shown in whole rupees (amounts people entered keep their paise everywhere else) */
const est = v => App.inr(Math.round(Number(v) || 0));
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
const aheadCard = d => {
  if (!d || !d.months || d.months.length < 2) return '';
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
const GROUP_ORDER = ['in', 'spend', 'bills', 'loans', 'savings', 'goals'];
const showMonth = m => {
  const rows = m.lines.slice().sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group));
  const line = (label, note, amt, cls) => '<div class="ph-row am-line' + (cls ? ' ' + cls : '') + '"><span class="nm"><b>' + esc(label) + '</b>' + (note ? '<span>' + esc(note) + '</span>' : '') + '</span>' +
    '<span class="am"><span class="amt' + (amt > 0 && cls !== 'edge' ? ' in' : '') + '">' + (cls === 'edge' ? est(amt) : (amt > 0 ? '+' : '−') + est(Math.abs(amt)).replace('−', '')) + '</span></span></div>';
  App.bsheet({ title: monthWord(m.month, m.first), cls: 'menu', focus: false, body:
    (m.status !== 'ok' ? '<div><span class="ph-tag ' + (m.status === 'short' ? 'bad' : 'warn') + '">' + (m.status === 'short' ? 'Short' : 'Tight') + '</span></div>' : '') +
    '<div class="ph-list">' + line(m.first ? 'Today' : 'Start of month', '', m.start, 'edge') +
    rows.map(l => line(l.label, l.note + (l.parts ? ': ' + l.parts.map(p => p.label + ' ' + est(p.amount)).join(', ') : ''), l.amount)).join('') +
    line('End of month', '', m.end, 'edge tot') + '</div>' +
    '<div class="hint">Worked out from what is already in the app:' + '<ul class="bl"><li>Balances today</li><li>Recurring income and bills</li><li>Loans</li><li>Savings targets</li><li>Planned expenses</li><li>Your spending over the last 3 months</li></ul>' + 'Nothing to edit here.</div>' });
};
App.phonePage('ahead', {
  title: 'Next 12 months',
  async render(el) {
    const d = aheadData = await App.api.get('/api/projection');
    if (App.guide) App.guide.mark('ahead');
    const last = d.months[d.months.length - 1];
    el.className = 'ph ph-ahead';
    el.innerHTML = '<div class="ph-top"><a class="ah-back" href="#/home" aria-label="Back to Home">' + I.left + '<span>Next 12 months</span></a>' + App.avatar() + '</div>' +
      (App.guide ? App.guide.tip('ahead', 'Worked out from everything already in the app. Tap a month to see where its number comes from.') : '') +
      '<section class="ph-hero"><div class="lbl"><span>Bank and cash at the end of ' + esc(App.month(last.month)) + '</span></div>' +
      '<div class="big' + (last.end < 0 ? ' neg' : '') + '">' + App.money(Math.round(last.end)) + '</div>' +
      '<div class="note" style="margin:0">From ' + est(d.start) + ' today · ' + esc(verdictOf(d)) + '</div></section>' +
      '<article class="ph-card"><div class="hd"><div><h3>Cash at each month end</h3><small>' + ((d.past || []).length ? 'Last ' + (d.past.length === 1 ? 'month' : d.past.length + ' months') + ', then the next 12 · Dots mark planned expenses and loans ending' : 'Marked: planned expenses and loans ending') + '</small></div></div><div class="chart ph-chart ah-chart" data-chart></div></article>' +
      '<section><div class="ph-cap"><span>Month by month</span></div><div class="ph-card ph-list ph-months">' + d.months.map((m, k) => {
        const [y, mo] = m.month.split('-').map(Number);
        const ev = m.events.map(e => e.kind === 'goal' ? e.label + ' ' + est(e.amount) : e.label + ' · +' + est(e.amount) + ' a month after').join(' · ');
        return '<button type="button" class="ph-row" data-am="' + k + '"><span class="ic" style="--h:var(--accent)">' + App.MN[mo - 1] + '<br>' + String(y).slice(2) + '</span>' +
          '<span class="nm"><b>' + esc(monthWord(m.month, m.first)) + '</b><span>' + esc(ev || 'In ' + est(m.in) + ' · out ' + est(m.out)) + '</span></span>' +
          '<span class="am"><span class="amt' + (m.end < 0 ? ' neg' : '') + '">' + est(m.end) + '</span>' + (m.status !== 'ok' ? '<span class="ph-tag ' + (m.status === 'short' ? 'bad' : 'warn') + '">' + (m.status === 'short' ? 'Short' : 'Tight') + '</span>' : '') + '</span></button>';
      }).join('') + '</div></section>' +
      '<div class="hint pl-src">Worked out from:' + '<ul class="bl"><li>Balances today</li><li>Recurring income and bills</li><li>Loans</li><li>Savings targets</li><li>Planned expenses</li><li>Your spending over the last 3 months</li></ul>' + '</div>';
    el.addEventListener('click', e => { const b = e.target.closest('[data-am]'); if (b) showMonth(d.months[Number(b.dataset.am)]); });
  },
  after(el) {
    const host = el.querySelector('[data-chart]'), d = aheadData;
    if (!host || !d) return;
    const marks = [];
    d.months.forEach(m => m.events.forEach(e => marks.push({ x: m.month, label: e.kind === 'goal' ? e.label : e.label })));
    const past = d.past || [];   // the last 3 month ends as they really were (none from before the family started)
    App.chart(host, { height: 230, compact: true, series: [{ label: 'Estimate', color: 'var(--accent)', points: past.map(m => ({ x: m.month, y: m.end })).concat(d.months.map(m => ({ x: m.month, y: m.end }))) }],
      split: past.length ? { x: d.months[0].month, before: 'Actual', after: 'Estimate →', pastColor: 'var(--muted)' } : null,
      marks, refs: d.months.some(m => m.end < 0) || past.some(m => m.end < 0) ? [{ y: 0, label: '' }] : [] });
  },
});
App.phonePage('plan', { title: 'Next 12 months', render(el) { location.replace('#/ahead'); el.innerHTML = ''; } });   // old links

App.ph.aheadCard = aheadCard;   // the card on Home (phone-home.js)
})();
