/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* core/phone-budgets.js — auto budgets (p107; approved: budget v5). A module: feature id 'autobudget' in core/features.js
   (on/off, Gold), engine side google/server/budgets.js (BUDGETS_FEATURE_). A spending category's budget follows the
   family's average over a range of whole months (last month, last quarter, 6 months, last year: the default), or stays as
   typed. The family's way is picked on Categories (the Auto budgets row); each category can have its own in its sheet.
   Used by core/phone-settings.js (Categories) only through App.budgets; with the feature off it falls back to typed budgets:
     App.budgets.on()                       is the feature on for this family
     App.budgets.load()                     GET /api/budgets, or null (off, or an engine before budgets)
     App.budgets.row(B)                     the Auto budgets row (data-budhow): "Last year's average"
     App.budgets.openHow(B, done)           the family's way (sheet): on or off, the range, and what the budgets add up to
     App.budgets.open(c, B, {done, edit, saveOwn})  one category's sheet; edit(b): rename/hide/delete; saveOwn(amt): its typed amount */
(function () {
'use strict';
const App = window.App, esc = App.esc;
const CSS = '' +
  '.bud-row { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 54px; padding: 12px 16px; border: 1px solid var(--glass-border); border-radius: 18px; background: var(--glass); color: var(--ink); font: inherit; text-align: left; cursor: pointer; }' +
  '.bud-row b { flex: 1; font-size: 15.5px; font-weight: 600; white-space: nowrap; }' +
  '.bud-row span { font-size: 14.5px; color: var(--muted); white-space: nowrap; }' +
  '.bud-row i { font-style: normal; font-size: 18px; line-height: 1; color: var(--muted); }' +
  '@media (max-width: 350px) { .bud-row { gap: 6px; } .bud-row b { font-size: 15px; } .bud-row span { font-size: 12.5px; letter-spacing: -.02em; } }' +
  '.bud-sheet .bs-body { display: flex; flex-direction: column; gap: 14px; }' +
  '.bud-spent { padding: 12px 14px; border-radius: 14px; background: var(--surface-3); }' +
  '.bud-spent .t { display: flex; justify-content: space-between; gap: 8px; font-size: 13.5px; color: var(--muted); }' +
  '.bud-spent .t b { color: var(--ink); }' +
  '.bud-spent .t .neg { color: var(--bad); }' +
  '.bud-spent .bar { height: 6px; border-radius: 9px; background: var(--grid); margin-top: 8px; overflow: hidden; }' +
  '.bud-spent .bar i { display: block; height: 100%; border-radius: 9px; background: var(--accent); }' +
  '.bud-spent .bar.over i { background: var(--bad); }' +
  '.bud-sw { padding: 0; width: 100%; }' +
  '.bud-sw > span { font-size: 15.5px; font-weight: 700; }' +
  '.bud-sw small { display: block; font-size: 13px; font-weight: 400; color: var(--muted); margin-top: 1px; }' +
  '.bud-gold { display: flex; align-items: center; gap: 12px; cursor: pointer; }' +
  '.bud-gold .t { flex: 1; min-width: 0; } .bud-gold b { display: flex; align-items: center; gap: 8px; font-size: 15.5px; font-weight: 700; } .bud-gold small { display: block; font-size: 13px; color: var(--muted); margin-top: 1px; }' +
  '.bud-amt .v { display: flex; align-items: baseline; gap: 8px; }' +
  '.bud-amt .v b { font-size: 28px; letter-spacing: -.01em; }' +
  '.bud-amt .v span { color: var(--muted); font-size: 14px; }' +
  '.bud-pills { display: flex; align-items: center; gap: 5px; margin-top: 8px; flex-wrap: wrap; }' +
  '.bud-pills > span { font-size: 12.5px; color: var(--muted); margin-right: 3px; }' +
  '.bud-pill { padding: 4px 10px; border-radius: 999px; border: 1px solid var(--chip-line); background: none; color: var(--muted); font: 600 12px var(--font); cursor: pointer; }' +
  '.bud-pill[aria-pressed="true"] { background: var(--accent); border-color: var(--accent); color: #fff; }' +
  '.bud-pill:disabled { opacity: .4; cursor: default; }' +
  '.bud-wait { margin: 0; font-size: 13.5px; color: var(--muted); line-height: 1.45; }' +
  '.bud-box { display: flex; align-items: center; gap: 6px; padding: 10px 16px; border-radius: 16px; border: 1.5px solid var(--accent); }' +
  '.bud-box .cur { font-size: 24px; font-weight: 700; }' +
  '.bud-box input { flex: 1; min-width: 0; border: 0; background: none; outline: none; color: var(--ink); font: 700 26px var(--font); padding: 0; }' +
  '.bud-box .per { color: var(--muted); font-size: 14px; }' +
  '.bud-fills { display: flex; gap: 8px; flex-wrap: wrap; margin-top: -4px; }' +
  '.bud-fills button { display: flex; flex-direction: column; align-items: flex-start; gap: 1px; padding: 7px 11px; border-radius: 12px; border: 1px solid var(--chip-line); background: none; color: var(--ink); font: inherit; cursor: pointer; }' +
  '.bud-fills small { font-size: 11.5px; color: var(--muted); }' +
  '.bud-fills b { font-size: 14px; }' +
  '.bud-tip { font-size: 12.5px; color: var(--muted); margin-top: -8px; }' +
  '.bud-chart { border-top: 1px solid var(--grid); padding-top: 12px; }' +
  '.bud-chart .cap { font-size: 12.5px; color: var(--muted); font-weight: 600; }' +
  '.bud-chart .bars { position: relative; display: flex; align-items: flex-end; gap: 4px; margin-top: 10px; }' +
  '.bud-chart .avg { position: absolute; right: 0; border-top: 1.5px dashed var(--accent); }' +
  '.bud-chart .col { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 4px; }' +
  '.bud-chart .col.dim { opacity: .35; }' +
  '.bud-chart .col i { display: block; width: 100%; border-radius: 4px 4px 2px 2px; background: color-mix(in srgb, var(--accent) 38%, transparent); }' +
  '.bud-chart .col i.hi { background: color-mix(in srgb, #e0a23a 70%, transparent); }' +
  '.bud-chart .col small { font-size: 9.5px; color: var(--muted); line-height: 12px; }' +
  '.bud-chart .key { display: flex; flex-wrap: wrap; gap: 4px 14px; margin-top: 6px; font-size: 11.5px; color: var(--muted); }' +
  '.bud-chart .key .ln { display: inline-block; width: 14px; border-top: 1.5px dashed var(--accent); vertical-align: 3px; margin-right: 5px; }' +
  '.bud-chart .key .sq { display: inline-block; width: 9px; height: 9px; border-radius: 2px; background: #e0a23a; vertical-align: -1px; margin-right: 5px; }' +
  '.bud-more { align-self: center; border: 0; background: none; color: var(--muted); font: 600 13px var(--font); padding: 4px 8px; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }' +
  '.bud-how .bs-body { display: flex; flex-direction: column; gap: 20px; }' +
  '.bud-how .bud-sw > span { font-size: 16.5px; font-weight: 650; }' +
  '.bud-seg { display: flex; padding: 4px; border-radius: 14px; background: var(--surface-3); }' +
  '.bud-seg button { flex: 1; min-height: 44px; padding: 0 2px; border: 0; border-radius: 11px; background: none; color: var(--muted); font: 600 14px var(--font); white-space: nowrap; cursor: pointer; }' +
  '.bud-seg button[aria-pressed="true"] { background: var(--accent); color: #fff; }' +
  '.bud-seg button:disabled { opacity: .4; cursor: default; }' +
  '.bud-tot { text-align: center; padding: 4px 0; }' +
  '.bud-tot b { display: block; font-size: 38px; font-weight: 750; letter-spacing: -.02em; line-height: 1.1; font-variant-numeric: tabular-nums; }' +
  '.bud-tot span { display: block; margin-top: 5px; font-size: 14.5px; color: var(--muted); line-height: 1.45; }';
if (!document.getElementById('bud-css')) { const st = document.createElement('style'); st.id = 'bud-css'; st.textContent = CSS; document.head.appendChild(st); }

const BUD_R = [['1m', 'Last month', '1 mo'], ['q', 'Last quarter', 'Qtr'], ['6m', 'Last 6 months', '6 mo'], ['12m', 'Last year', '1 yr']];
const budSpan = l => { const [a, b] = String(l || '').split('|'); if (!b) return App.month(a);
  return a.slice(0, 4) === b.slice(0, 4) ? App.MN[Number(a.slice(5, 7)) - 1] + ' – ' + App.month(b) : App.month(a) + ' – ' + App.month(b); };
const budLoad = () => App.api.get('/api/budgets').then(B => (B && B.cats ? B : null)).catch(() => null);
/** the row on Categories that opens the family's way */
const budRow = B => (B.locked && App.goldLook ? '<div class="gld-row" role="button" tabindex="0" data-gld="autobudget">' + App.goldLook.coin(30) + '<span class="t"><b class="gld-text">Auto budgets</b><small>Set from what you spend</small></span><span class="gld-btn gld-metal">Try free</span></div>' : B.locked ? '' :
  '<button type="button" class="bud-row" data-budhow><b>Auto budgets</b><span>' + ({ '1m': 'Last month’s spending', q: 'Last quarter’s average', '6m': 'Last 6 months’ average', '12m': 'Last year’s average' }[B.r] || 'Off') + '</span><i aria-hidden="true">›</i></button>');
/** the family's way: on (follow last month / quarter / 6 months / year) or off (every budget as typed), and what the budgets
    then add up to (B.total, worked out by the engine) */
const openBudHow = (B, done) => {
  const st = { on: B.r !== 'own', r: B.r === 'own' ? '12m' : B.r };
  const way = () => (st.on ? st.r : 'own');
  const any = Object.values(B.cats)[0], has = r => B.have < B.min || !any || any.avg[r] != null || r === B.r;   // a range with no whole month of data yet can't be picked
  const body = () => '<button type="button" class="pss-sw bud-sw" role="switch" data-bh="sw" aria-checked="' + st.on + '"><span>Set budgets for me</span><i></i></button>' +
    (st.on ? '<div class="bud-seg">' + [['1m', 'Month'], ['q', 'Quarter'], ['6m', '6 months'], ['12m', 'Year']].map(([r, t]) => '<button type="button" data-bh="r" data-r="' + r + '" aria-pressed="' + (st.r === r) + '"' + (has(r) ? '' : ' disabled') + '>' + t + '</button>').join('') + '</div>' : '') +
    '<div class="bud-tot" aria-live="polite">' + (st.on && B.have < B.min ? '<span>Auto budgets start once the family has 2 whole months of spending.</span>'
      : '<b>' + App.inr(Math.round((B.total || {})[way()] || 0)) + '</b><span>total budget a month</span>') + '</div>' +
    '<div class="qa-foot"><button type="button" class="btn" data-bs-close>Cancel</button><button type="button" class="btn primary" data-bh="save">Save</button></div>';
  const d = App.bsheet({ title: 'Auto budgets', cls: 'qa bud-how', focus: false, body: body() });
  const inner = d.querySelector('.bs-body');
  d.addEventListener('click', async e => {
    const b = e.target.closest('[data-bh]'); if (!b) return;
    const act = b.dataset.bh;
    if (act === 'save') {
      if (way() === B.r) return d.close2();
      b.disabled = true;
      try { await App.api.put('/api/settings/budgets', { value: { r: way() } }); await App.loadOptions(); } catch (ex) { b.disabled = false; return App.fail(ex); }
      d.close2(); App.toast('Saved'); if (done) done();
      return;
    }
    if (act === 'sw') st.on = !st.on; else st.r = b.dataset.r;
    inner.innerHTML = body();
    const f = inner.querySelector(act === 'sw' ? '[data-bh="sw"]' : '[data-r="' + st.r + '"]'); if (f) f.focus({ preventScroll: true });
  });
};
/** one spending category: spent this month, Auto budget (and its range) or its own amount, and 12 months of spending */
const openBudget = (c, B, { done, edit, saveOwn } = {}) => {
  const b = (B && B.cats[c.id]) || { m: 'own', r: '12m', own: Number(c.budget) || 0, ok: false, avg: {}, months: [], now: 0 };
  const st = { m: b.m, r: b.r, amt: b.own > 0 ? b.own : '' };
  const start = { m: b.m, r: b.r };
  const autoAmt = () => (b.ok ? b.avg[st.r] || 0 : 0);
  const now = () => (st.m === 'auto' ? autoAmt() : App.amt(st.amt) || 0);
  const spentBox = () => { const lim = now(), left = lim - b.now;
    return '<div class="bud-spent"><div class="t"><span><b>' + App.inr(Math.round(b.now)) + '</b> spent this month</span><span' + (lim && left < 0 ? ' class="neg"' : '') + '>' + (lim ? (left < 0 ? App.inr(Math.round(-left)) + ' over' : App.inr(Math.round(left)) + ' left') : 'No budget') + '</span></div>' +
      '<div class="bar' + (lim && left < 0 ? ' over' : '') + '"><i style="width:' + (lim ? Math.min(100, b.now / lim * 100) : 0).toFixed(1) + '%"></i></div></div>'; };
  const chart = () => {
    const ms = b.months || [], have = B ? B.have : 0;
    if (!ms.some(v => v > 0)) return '';
    const curI = App.mIx(B.cur);
    const used = i => { const back = 12 - i; if (back > have) return false; if (st.m !== 'auto') return true;
      if (st.r === '1m') return back === 1; if (st.r === '6m') return back <= 6; if (st.r === '12m') return true;
      const qs = curI - (curI % 12) % 3, m = curI - back; return m >= qs - 3 && m <= qs - 1; };
    const on = ms.map((v, i) => used(i)), n = on.filter(Boolean).length, avg = n ? ms.reduce((s, v, i) => s + (on[i] ? v : 0), 0) / n : 0;
    const mx = Math.max(avg, ...ms, 1), H = 60;
    const hi = ms.map((v, i) => on[i] && avg > 0 && v > avg * 1.08);
    const first = on.indexOf(true);
    const mon = i => App.MN[((curI - 12 + i) % 12 + 12) % 12];
    const hiNames = ms.map((v, i) => (hi[i] ? mon(i) : '')).filter(Boolean);
    return '<div class="bud-chart"><div class="cap">Spent each month · ' + (st.m === 'auto' ? (n === 12 ? 'all 12 months used' : 'the ' + (n === 1 ? 'month' : n + ' months') + ' used are bright') : esc(budSpan(B.labels['12m']))) + '</div>' +
      '<div class="bars" style="height:' + (H + 16) + 'px">' + (avg > 0 && first >= 0 ? '<div class="avg" style="left:' + (first / 12 * 100).toFixed(2) + '%;bottom:' + (avg / mx * H + 16).toFixed(1) + 'px"></div>' : '') +
      ms.map((v, i) => '<div class="col' + (on[i] ? '' : ' dim') + '"><i class="' + (hi[i] ? 'hi' : '') + '" style="height:' + Math.max(v > 0 ? 2 : 0, Math.max(0, v) / mx * H).toFixed(1) + 'px"></i><small>' + mon(i).charAt(0) + '</small></div>').join('') + '</div>' +
      (avg > 0 ? '<div class="key"><span><i class="ln"></i>average ' + App.inr(Math.round(avg)) + '</span>' + (hiNames.length ? '<span><i class="sq"></i>well above it (' + esc(hiNames.join(', ')) + ')</span>' : '') + '</div>' : '') + '</div>';
  };
  const body = () => {
    const sw = B && B.locked ? (App.goldLook ? '<div class="bud-gold" role="button" tabindex="0" data-gld="autobudget"><span class="t"><b>Auto budget ' + App.goldLook.coin(19) + '</b><small>Follows what you spend, with Gold</small></span><span class="gld-btn gld-metal">Try free</span></div>' : '')
      : '<button type="button" class="pss-sw bud-sw" role="switch" data-bact="sw" aria-checked="' + (st.m === 'auto') + '"><span>Auto budget<small>' + (st.m === 'auto' ? 'Follows what you actually spend' : 'Off · turn on to follow spending again') + '</small></span><i></i></button>';
    let mid;
    if (st.m === 'auto') {
      mid = b.ok ? '<div class="bud-amt"><div class="v"><b>' + App.inr(autoAmt()) + '</b><span>a month</span></div>' +
          '<div class="bud-pills"><span>Average of</span>' + BUD_R.map(([r, , sh]) => '<button type="button" class="bud-pill" data-bact="r" data-r="' + r + '" aria-pressed="' + (st.r === r) + '"' + (b.avg[r] == null ? ' disabled' : '') + '>' + sh + '</button>').join('') + '</div></div>'
        : '<p class="bud-wait">Auto budgets start once the family has 2 whole months of spending. Until then, turn Auto budget off to type one.</p>';
    } else {
      const fills = [['1m', 'Last month'], ['6m', 'Last 6 months'], ['12m', 'Last year']].filter(([r]) => b.avg[r] > 0);
      mid = '<label class="bud-box"><span class="cur">₹</span><input type="text" inputmode="decimal" data-money data-bamt autocomplete="off" placeholder="0" value="' + esc(st.amt === '' ? '' : App.groupINR(st.amt)) + '"><span class="per">a month</span></label>' +
        (fills.length ? '<div class="bud-fills">' + fills.map(([r, t]) => '<button type="button" data-bact="fill" data-v="' + b.avg[r] + '"><small>' + t + '</small><b>' + App.inr(b.avg[r]) + '</b></button>').join('') + '</div><div class="bud-tip">Tap one to use it</div>' : '');
    }
    return spentBox() + sw + mid + chart() +
      '<button type="button" class="bud-more" data-bact="edit">Rename, hide or delete</button>' +
      '<div class="qa-foot"><button type="button" class="btn" data-bs-close>Cancel</button><button type="button" class="btn primary" data-bact="save">Save</button></div>';
  };
  const d = App.bsheet({ title: c.name, cls: 'qa bud-sheet', focus: false, body: body() });
  const inner = d.querySelector('.bs-body');
  const redraw = () => { const y = inner.scrollTop; inner.innerHTML = body(); inner.scrollTop = y; };
  d.addEventListener('input', e => { if (e.target.matches('[data-bamt]')) { st.amt = e.target.value; const sb = d.querySelector('.bud-spent'); if (sb) sb.outerHTML = spentBox(); } });
  d.addEventListener('click', async e => {
    const a = e.target.closest('[data-bact]'); if (!a) return;
    const act = a.dataset.bact;
    if (act === 'sw') { st.m = st.m === 'auto' ? 'own' : 'auto'; if (st.m === 'own' && st.amt === '' && autoAmt()) st.amt = autoAmt(); return redraw(); }
    if (act === 'r') { st.r = a.dataset.r; return redraw(); }
    if (act === 'fill') { st.amt = Number(a.dataset.v); return redraw(); }
    if (act === 'edit') { d.close2(); if (edit) edit(b); return; }
    if (act === 'save') {
      a.disabled = true;
      try {
        const amt = App.amt(st.amt) || 0;
        if (st.m === 'own' && amt !== (Number(b.own) || 0) && saveOwn) await saveOwn(amt);
        if (st.m !== start.m || (st.m === 'auto' && st.r !== start.r)) await App.api.put('/api/settings/bud.' + c.id, { value: { m: st.m, r: st.m === 'auto' && (st.r !== B.r || b.ownR) ? st.r : '' } });
        await App.loadOptions();
      } catch (ex) { a.disabled = false; return App.fail(ex); }
      d.close2(); App.toast('Saved'); if (done) done();
    }
  });
};

const on = () => !!(App.features && App.features.on('autobudget'));
App.budgets = { on, load: () => (on() ? budLoad() : Promise.resolve(null)), row: budRow, openHow: openBudHow, open: openBudget };
})();
