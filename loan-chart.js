/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: a chart on each loan's own page (owner's pick, 2026-12-20: "clean lines"; the Loans list stays crisp, without it).
   Always on (owner: no switch; it may become part of Gold later, but not as an on/off).
   What is left to repay, month by month: the plan as it was set up (dashed grey), the real balance from what was paid
   (solid) and what to expect from here (dotted). Months where something happened are rings on the line: red missed,
   amber paid short, green paid extra or prepaid; touching the chart names them, with how far behind or ahead of the plan.
   Under it, one line on being early or late (the only place the loan-free date and months gained are said).
   The interest figures are in the Repayment card's "Paid and left" table (owner, 2026-12-20: each figure once), drawn
   here from the engine's paid_left (google/server/loans.js): the bank's plan, paid so far, left to pay, in all, saved.
     App.loanChart.card(summary)       the chart's card for the loan page (phone-ahead-setup.js S.loan), chart box empty
     App.loanChart.table(summary)      the "Paid and left" table: loan, interest and total per row
     App.loanChart.draw(el, schedule)  after the page is drawn: draw the chart from GET /api/loans/:id/schedule
   Above the chart, the same period bar as Home with years (owner 2026-12-20): earlier / later a year at a time, the
   year opens the same picker (This year, Last year, Next 5 years, Whole loan, one year or from – to). It starts on
   this year (the loan's first or last year when this one is outside it) and is kept per loan for the session. A part
   of the loan zooms the scale to its own figures; the table and the loan-free line stay the whole loan.
*/
(function () {
'use strict';
const App = window.App;
const esc = App.esc;
const RED = 'var(--bad)', AMBER = '#e0a24f', GREEN = 'var(--good)';
const est = v => '\u2248 ' + App.money(v);   // short past a lakh (₹30.15L), so a big loan's figure fits its box


/* "Paid and left": rows of [loan, interest, total]. The bank's plan is shaded red, the interest column amber; interest
   figures are estimates (≈). Saved = the plan's total - in all; when that is below zero (missed EMIs, nothing extra) the
   row says "Costs more" in red instead. Fees and closing charges paid (p.charges) are in Paid so far's interest column and
   so in In all (audit CT-1), said under the table. */
const table = L => {
  const p = L.paid_left; if (!p) return '';
  const ch = Number(p.charges) || 0, paid = [p.paid[0], p.paid[1] + ch];
  const all = [paid[0] + p.left[0], paid[1] + p.left[1]];
  const gap = (p.plan[0] + p.plan[1]) - (all[0] + all[1]);
  const tol = Math.max(100, p.plan[1] * 0.005);   // the bank bills by the day: a few rupees either way is "on plan"
  const m = v => App.money(Math.round(v));
  const row = (k, cells, cls) => '<div class="lp-r' + (cls ? ' ' + cls : '') + '"><span>' + k + '</span>' + cells.map(c => '<b>' + c + '</b>').join('') + '</div>';
  const e = v => Math.round(v) ? est(v) : m(0);   // nothing is exact: ₹0, not ≈ ₹0
  const three = (r, approx) => [m(r[0]), approx ? e(r[1]) : m(r[1]), approx ? e(r[0] + r[1]) : m(r[0] + r[1])];
  return '<div class="lc-pl" role="table" aria-label="Paid and left">' +
    row('', ['Loan', 'Interest', 'Total'], 'h') +
    row('Bank\u2019s plan', three(p.plan, true), 'bk') +
    row('Paid so far', three(paid, true), 'sp') +
    row('Left to pay', three(p.left, true)) +
    row('In all', three(all, true), 'sp t') +
    (gap > tol ? row('Saved', ['\u2014', est(gap), est(gap)], 'sv')
      : gap < -tol ? row('Costs more', ['\u2014', est(-gap), est(-gap)], 'cm')
      : row('Saved', ['\u2014', '\u2014', '\u2014'])) +
    '</div>' + (ch > 0.5 ? '<p class="hint lc-ch">Interest paid includes ' + esc(App.inr(Math.round(ch))) + ' in fees and charges.</p>' : '');
};

/* the rings: what happened in each month that is already paid (and this month's prepayment or unpaid EMI) */
const dotsOf = rows => {
  const out = [], at = r => r.actual_balance != null ? r.actual_balance : null;
  rows.forEach(r => {
    const y = at(r); if (y === null) return;
    const done = !r.projected, extra = r.paid - r.due;
    if (r.prepaid > 0.5 && (done || r.current)) out.push({ x: r.month, y, color: GREEN, rank: 0, label: 'Prepaid ' + App.inr(Math.round(r.prepaid)) });
    if (done && r.status === 'early' && extra > Math.max(10, r.due * 0.03)) out.push({ x: r.month, y, color: GREEN, rank: 0, label: App.inr(Math.round(extra)) + (r.kind === 'pre_emi' ? ' more than the interest' : ' more than the EMI') });
    if (done && r.status === 'short') out.push({ x: r.month, y, color: AMBER, rank: 1, label: 'Paid ' + App.inr(Math.round(r.paid)) + ' of ' + App.inr(Math.round(r.due)) });
    if (done && r.status === 'missed') out.push({ x: r.month, y, color: RED, rank: 2, label: 'EMI missed' });
    if (r.current && r.status === 'overdue') out.push({ x: r.month, y, color: RED, rank: 2, label: 'This month\u2019s EMI not paid yet' });
  });
  return out.sort((a, b) => a.rank - b.rank);   // red drawn last, on top
};

/* the years shown: {from, to} as 'YYYY', or both '' for the whole loan; per loan, for this session */
const shown = new Map();
const thisY = () => App.today().slice(0, 4);
const addY = (y, k) => String(Number(y) + k);
const spanOf = sch => { const r = sch.rows || []; return r.length ? [r[0].month.slice(0, 4), r[r.length - 1].month.slice(0, 4)] : [thisY(), thisY()]; };
const clampY = (y, s) => (y < s[0] ? s[0] : y > s[1] ? s[1] : y);
const curOf = sch => { const s = spanOf(sch), y = clampY(thisY(), s); return shown.get((sch.summary || {}).id) || { from: y, to: y }; };

const bar = (box, sch) => {
  const s = spanOf(sch), p = curOf(sch), all = !p.from, ty = clampY(thisY(), s);
  const label = all ? 'Whole loan' : p.from === p.to ? p.from : p.from + ' \u2013 ' + p.to;
  box.closest('.lc-card').querySelector('[data-lc-bar]').innerHTML = App.ph.periodBar({ k: 'y', cls: 'lc-yb', label: esc(label), aria: label + ': pick a year or years',
    prev: !all && p.from > s[0], next: !all && p.to < s[1], atNow: p.from === ty && p.to === ty, nowLabel: 'Back to this year' });
};
const show = (box, sch, from, to) => { shown.set((sch.summary || {}).id, { from, to }); bar(box, sch); drawChart(box, sch); };
const shift = (box, sch, dir) => {
  const s = spanOf(sch), p = curOf(sch); if (!p.from) return;
  const n = Number(p.to) - Number(p.from) + 1;   // a run of years moves by its own length and keeps it at the ends
  let f = Number(p.from) + dir * n, t = Number(p.to) + dir * n;
  if (f < Number(s[0])) { t += Number(s[0]) - f; f = Number(s[0]); }
  if (t > Number(s[1])) { f -= t - Number(s[1]); t = Number(s[1]); }
  show(box, sch, clampY(String(f), s), clampY(String(t), s));
};
const pick = (box, sch) => {
  const s = spanOf(sch), p = curOf(sch), ty = thisY(), ly = addY(ty, -1), yrs = [];
  for (let y = Number(s[0]); y <= Number(s[1]); y++) yrs.push(String(y));
  const inS = y => y >= s[0] && y <= s[1], last = Math.ceil(yrs.length / 12) - 1;
  const presets = [];
  if (inS(ty)) presets.push(['This year', ty, ty]);
  if (inS(ly)) presets.push(['Last year', ly, ly]);
  const n5 = [clampY(ty, s), clampY(addY(ty, 4), s)];
  if (ty <= s[1] && n5[0] !== n5[1]) presets.push(['Next 5 years', n5[0], n5[1]]);
  presets.push(['Whole loan', '', '']);
  const pg = y => Math.max(0, Math.min(last, Math.floor((Number(y) - Number(s[0])) / 12)));
  App.ph.pickSheet({ cur: p, now: ty, one: 'One year', page: pg(p.to || ty), pages: [0, last], presets,
    pageLabel: k => { const g = yrs.slice(k * 12, k * 12 + 12); return g[0] === g[g.length - 1] ? g[0] : g[0] + ' \u2013 ' + g[g.length - 1]; },
    cells: k => yrs.slice(k * 12, k * 12 + 12).map(y => [y, y]), startHint: 'Select the first year.', endHint: 'Select the last year.',
    onPick: (f, t) => show(box, sch, f, t) });
};

const drawChart = (box, sch) => {
  const p = curOf(sch), S = sch.summary || {}, pf = S.loan_free_plan, nf = S.loan_free;
  const rows = (sch.rows || []).filter(r => !p.from || (r.month.slice(0, 4) >= p.from && r.month.slice(0, 4) <= p.to));
  const plan = rows.filter(r => !pf || r.month <= pf).map(r => ({ x: r.month, y: Math.round(r.plan_balance) }));
  const act = rows.filter(r => !r.projected && r.actual_balance != null).map(r => ({ x: r.month, y: Math.round(r.actual_balance) }));
  const exp = rows.filter(r => r.projected && r.actual_balance != null && (!nf || r.month <= nf)).map(r => ({ x: r.month, y: Math.round(r.actual_balance) }));
  if (act.length && exp.length && exp[0].x !== act[act.length - 1].x) exp.unshift(act[act.length - 1]);
  const series = [{ label: 'Planned', tip: 'Left to repay, as planned', color: 'var(--muted)', fill: false, dash: 'dash', points: plan }];
  if (act.length) series.push({ label: 'Actual', tip: 'Left to repay, now', color: 'var(--accent)', fill: false, points: act });
  /* a year with no paid month yet (2027 of a loan started in 2026) still shows where the payments take it (owner 2026-12-21) */
  const started = (sch.rows || []).some(r => !r.projected && r.actual_balance != null);   // the whole loan, not just the years shown
  if (started && (exp.length > 1 || (exp.length && act.length))) series.push({ label: 'Expected', tip: 'Left to repay, expected', color: 'var(--accent)', fill: false, dash: 'dot', points: exp });
  const dots = act.length ? dotsOf(rows) : [];
  /* the popup's last line: how far the real (or expected) balance is from the plan that month */
  const P = new Map(plan.map(p => [App.mIx(p.x), p.y])), you = new Map(exp.concat(act).map(p => [App.mIx(p.x), p.y]));
  const tipNote = i => {
    if (!you.has(i)) return '';
    const d = you.get(i) - (P.get(i) || 0);
    return Math.abs(d) < 500 ? 'On plan' : App.money(Math.abs(d)) + (d > 0 ? ' behind plan' : ' ahead of plan');
  };
  App.chart(box.querySelector('[data-lc-chart]'), { height: 160, compact: true, side: true, straight: true, fit: !!p.from, series, dots, tipNote });
  const has = c => dots.some(d => d.color === c);
  box.querySelector('[data-lc-key]').innerHTML =
    '<span><i class="ln dash"></i>Planned</span>' + (act.length ? '<span><i class="ln"></i>Actual</span>' : '') + (series.some(x => x.label === 'Expected') ? '<span><i class="ln dot"></i>Expected</span>' : '') +
    (has(GREEN) ? '<span><i class="rg" style="border-color:' + GREEN + '"></i>Paid extra</span>' : '') +
    (has(AMBER) ? '<span><i class="rg" style="border-color:' + AMBER + '"></i>Paid short</span>' : '') +
    (has(RED) ? '<span><i class="rg" style="border-color:' + RED + '"></i>Missed</span>' : '');
  const diff = pf && nf ? App.mIx(pf) - App.mIx(nf) : 0, mo = n => App.plural(n, 'month');
  /* same loan-free month but ahead of (or behind) the plan in money: a gold loan's month cannot move (owner 2026-12-21) */
  const lastPaid = (sch.rows || []).filter(r => !r.projected && r.actual_balance != null).pop();
  const gap = lastPaid ? Math.round(lastPaid.actual_balance - (lastPaid.plan_balance || 0)) : 0;
  const onPlan = Math.abs(gap) < 500 ? 'On plan' : App.money(Math.abs(gap)) + (gap > 0 ? ' behind plan' : ' ahead of plan');
  box.querySelector('[data-lc-sum]').innerHTML = !started ? 'Not started yet' + (diff && nf ? ' \u00b7 loan-free ' + esc(App.month(nf)) + ' (bank\u2019s plan ' + esc(App.month(pf)) + ')' : pf || nf ? ' \u00b7 planned loan-free ' + esc(App.month(pf || nf)) : '')
    : diff > 0 ? 'Loan-free <b class="good">' + esc(App.month(nf)) + '</b>, ' + mo(diff) + ' before the plan (' + esc(App.month(pf)) + ')'
    : diff < 0 ? 'Loan-free <b class="bad">' + esc(App.month(nf)) + '</b>, ' + mo(-diff) + ' after the plan (' + esc(App.month(pf)) + ')'
    : nf ? esc(onPlan) + ' \u00b7 loan-free ' + esc(App.month(nf)) : esc(onPlan) + (S.repay === 'interest' ? ' \u00b7 interest only, no end month yet' : '');   // no loan-free month: still say where it stands
};

/* its heading with the year bar on the same line (owner 2026-12-20) */
const card = L => '<div class="ph-card ph-stat lc-card"><div class="hd lc-hd"><h3>Balance</h3><div class="lc-bar" data-lc-bar></div></div><div class="lc"><div class="chart" data-lc-chart></div><div class="lc-key" data-lc-key></div><div class="lc-sum" data-lc-sum></div></div></div>';

/* the page may not be on screen yet when this runs (it slides in): draw once the box has its width, or the chart is squashed */
const draw = (el, sch) => {
  const box = el.querySelector('.lc-card .lc'); if (!box || !sch) return;
  box.__sch = sch;
  if (!box.__wired) {
    box.__wired = true;
    box.closest('.lc-card').addEventListener('click', e => {   // the year bar sits in the card's heading, outside the chart box
      const t = e.target, s = box.__sch;
      const sh = t.closest('[data-yshift]'); if (sh) return shift(box, s, Number(sh.dataset.yshift));
      if (t.closest('[data-ypick]')) return pick(box, s);
      if (t.closest('[data-ynow]')) { const y = clampY(thisY(), spanOf(s)); return show(box, s, y, y); }
    });
  }
  bar(box, sch);
  if (box.clientWidth) return drawChart(box, sch);
  const ro = new ResizeObserver(() => { if (box.clientWidth) { ro.disconnect(); drawChart(box, sch); } });
  ro.observe(box);
};

App.loanChart = { card, draw, table };
})();
