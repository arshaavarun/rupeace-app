/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* Home: your money now (a card for each account), this month's spending as a pie, safe to spend, spending vs plan,
   the Next 12 months card; for a run of months, where the money went. */
(function () {
'use strict';
const App = window.App;
const esc = App.esc;
const { DOW, SY, aheadCard, amtText, curPeriod, entryRow, isSingle, loadUsage, monthBar,
  monthName, monthRange, monthsIn, noSetup, nowRow, period, rangeName, setMonth, shortM, subLine, tagsFor, topBar,
  typeLabel, wire } = App.ph;

/* ---------- Home: your money now. Each account and card as a small bank card, four a page, slide for more. A card
   shows its balance (a credit card: what is due, and by when or how much of the limit is used), no last entry
   (owner, 26 Dec 2026); tapping one
   opens Activity with only that account's entries. Cash first, then bank accounts, wallets and credit cards, each A–Z. ---------- */
const KIND_WORD = { bank: 'Bank', card: 'Card', cash: 'Cash', wallet: 'Wallet' };
const BANK_HUES = ['#2f6db0', '#5b4bb7', '#3d5fc4', '#7a4fb8', '#2a7fa8'];   // banks: blues and purples (red is for cards, green for cash)
const walletCard = (bal, bills) => {
  const accts = (bal || []).filter(a => a.active !== 0 || Math.abs(a.balance) > 0.5);
  if (!accts.length) return '';
  const az = (x, y) => x.name.localeCompare(y.name, 'en', { sensitivity: 'base' });
  const RANK = { cash: 0, bank: 1, wallet: 2, card: 3 };             // cash, then banks, then wallets, then credit cards; each A–Z
  const order = accts.slice().sort((x, y) => ((RANK[x.kind] ?? 2.5) - (RANK[y.kind] ?? 2.5)) || az(x, y));
  const cash = accts.filter(a => a.kind !== 'card').reduce((t, a) => t + a.balance, 0);
  const due = accts.filter(a => a.kind === 'card' && a.balance < 0).reduce((t, a) => t - a.balance, 0);
  const today = App.today();
  const billOf = {}; (bills || []).filter(b => b.left > 0.5).forEach(b => { billOf[b.account_id] = b; });   // a card's bill still to pay
  const card = a => {
    const isCard = a.kind === 'card', hue = isCard ? '#c0504f' : a.kind === 'cash' ? '#2f8f6b' : a.kind === 'wallet' ? '#2b8a9a' : BANK_HUES[[...a.name].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % BANK_HUES.length];
    const lk = App.cardLook ? App.cardLook(a) : null;                 // the bank's / card's own look (#16)
    const owe = isCard && a.balance < 0 ? -a.balance : 0;
    const val = isCard ? (owe ? App.inr(owe) + ' due' : a.balance > 0.5 ? App.inr(a.balance) + ' credit' : 'Nothing due') : App.inr(a.balance);
    const used = isCard && a.credit_limit > 0 ? Math.round(owe / a.credit_limit * 100) : null;
    const bill = isCard ? billOf[a.id] : null, late = bill && bill.due < today;
    const foot = bill ? (late ? App.inr(bill.left) + ' late since ' + App.dm(bill.due) : 'Pay ' + (Math.abs(bill.left - owe) > 1 ? App.inr(bill.left) + ' ' : '') + 'by ' + App.dm(bill.due))
      : used !== null ? used + '% of ' + App.money(a.credit_limit) + ' used' : '';
    const top = lk && lk.bankShort ? lk.bankShort : (KIND_WORD[a.kind] || 'Account') + (a.last4 ? ' ••' + a.last4 : '');
    const nm = lk && lk.card ? lk.card + (a.last4 ? ' ••' + a.last4 : '') : a.name + (lk && lk.bankShort && isCard && a.last4 ? ' ••' + a.last4 : '');
    return '<button type="button" class="wl-card' + (a.kind === 'wallet' ? ' wal' : a.kind === 'cash' ? ' csh' : a.kind === 'bank' ? ' bnk' : '') + (lk ? ' lk' : '') + (lk && lk.light ? ' lt' : '') + (lk && lk.edge ? ' edge' : '') + '" data-wacct="' + a.id + '" style="--c:' + hue + ';' + (lk ? App.cardStyle(lk) : '') + '" aria-label="' + esc(a.name + ', ' + val) + '">' +
      '<span class="k">' + esc(top) + '</span>' + (lk && lk.net ? '<i class="nw">' + esc(lk.net) + '</i>' : isCard ? '<span class="chip" aria-hidden="true"></span>' : '') +   // the chip is for cards only; cash, banks and wallets are drawn by their class
      '<b class="' + (a.balance < -0.5 && !isCard ? 'neg' : '') + '">' + esc(val) + '</b><span class="n">' + esc(nm) + '</span>' + (foot ? '<span class="f' + (late ? ' late' : '') + '">' + esc(foot) + '</span>' : '') + '</button>';
  };
  const pages = [];
  for (let i = 0; i < order.length; i += 4) pages.push(order.slice(i, i + 4));
  return '<section class="hm-wallet"><div class="ph-cap"><span>Your money now</span><span>' + App.money(cash) + ' in bank and cash' + (due ? ' · ' + App.money(due) + ' due' : '') + '</span></div>' +
    '<div class="wl-pages" data-wpages>' + pages.map(pg => '<div class="wl-page">' + pg.map(card).join('') + '</div>').join('') + '</div>' +
    (pages.length > 1 ? '<div class="wl-dots" aria-hidden="true">' + pages.map((_, i) => '<i' + (i ? '' : ' class="on"') + '></i>').join('') + '</div>' : '') + '</section>';
};
const wireWallet = el => {
  const box = el.querySelector('[data-wpages]'); if (!box) return;
  const dots = [...el.querySelectorAll('.wl-dots i')];
  box.addEventListener('scroll', () => { const k = Math.round(box.scrollLeft / Math.max(1, box.clientWidth)); dots.forEach((d, i) => d.classList.toggle('on', i === k)); }, { passive: true });
  box.addEventListener('click', e => { const c = e.target.closest('[data-wacct]'); if (!c) return; App.showAccountEntries(c.dataset.wacct); });
};

/* ---------- Home pie: this month's spending by category, by who spent it, or by who it was for ---------- */
const PIE_VIEWS = [['cat', 'Category'], ['by', 'Paid by'], ['for', 'Paid for'], ['plan', 'vs budget']];   // Category first and the default; vs budget last
/* the picked view lasts while Home is on screen; going back to Home shows it again, any other way in starts at Category
   (not kept on the phone) */
const onHome = () => /^#\/(home)?$|^$/.test(location.hash);
let pieView = 'cat', pieLast = 'cat', wasHome = onHome();
window.addEventListener('hashchange', () => {
  const home = onHome();
  if (!home && wasHome) { pieLast = pieView; pieView = 'cat'; } else if (home && !wasHome && App.landBack) pieView = pieLast;
  wasHome = home;
});
const pieGroups = (ents, view) => {
  const g = new Map();
  ents.forEach(e => {
    const key = view === 'cat' ? (e.category || 'No category') : view === 'by' ? (e.person || 'Not set') : (e.for_person || 'Family');
    const x = g.get(key) || { label: key, value: 0, rows: [] };
    x.value += e.amount; x.rows.push(e); g.set(key, x);
  });
  let sl = [...g.values()].filter(x => x.value > 0.5).sort((a, b) => b.value - a.value);   // refunds (p94) can leave a category at nothing or less
  if (sl.length > 7) { const rest = sl.slice(6); sl = sl.slice(0, 6).concat([{ label: 'Other', other: true, value: rest.reduce((s, x) => s + x.value, 0), rows: rest.flatMap(x => x.rows) }]); }
  return sl;
};
/* Two rings (owner 2026-12-22): last month on the left, this month on the right, each name in the middle in its ring's
   colour with last month's amount on the left and this month's on the right (▲ more / ▼ less than last month). Only for
   one month with spending last month, and not for vs budget; else the one ring below. A name keeps its colour in both. */
const cmpCard = (cur, prev, ym, pm) => {
  const key = e => (pieView === 'cat' ? (e.category || 'No category') : pieView === 'by' ? (e.person || 'Not set') : (e.for_person || 'Family'));
  const sums = ents => { const m = new Map(); ents.forEach(e => m.set(key(e), (m.get(key(e)) || 0) + e.amount)); return m; };
  const a = sums(cur), b = sums(prev), v = (m, k) => m.get(k) || 0;
  const all = [...new Set([...a.keys(), ...b.keys()])].filter(k => v(a, k) > 0.5 || v(b, k) > 0.5)   // refunds can leave a name at nothing in both
    .sort((x, y) => Math.max(v(a, y), v(b, y)) - Math.max(v(a, x), v(b, x)));
  // seven lines at most: past that the six biggest in either month, and the rest of both together as Other; listed by this month
  const rest = new Set(all.length > 7 ? all.slice(6) : []);
  const keys = all.filter(k => !rest.has(k)).sort((x, y) => (v(a, y) - v(a, x)) || (v(b, y) - v(b, x)));
  const grp = (ents, ym) => { const m = shortM(ym), g = new Map(keys.map(k => [k, { label: k, value: 0, rows: [], m }])), o = { label: 'Other', other: true, value: 0, rows: [], m };
    ents.forEach(e => { const x = g.get(key(e)) || (rest.has(key(e)) ? o : null); if (x) { x.value += e.amount; x.rows.push(e); } });
    return [...g.values()].concat(rest.size ? [o] : []); };
  const A = grp(cur, ym), B = grp(prev, pm), ta = A.reduce((t, s) => t + Math.max(0, s.value), 0), tb = B.reduce((t, s) => t + Math.max(0, s.value), 0);
  const col = i => (A[i].other ? 'var(--muted)' : (App.PAL || [])[[0, 1, 2, 3, 4, 6, 7][i % 7]] || 'var(--accent)');
  const R = 46, SW = 16, C = 2 * Math.PI * R;
  const ring = (L, T, who, mid) => { let off = 0; const n = L.filter(s => s.value > 0.5).length;
    const arcs = L.map((s, i) => { if (s.value <= 0.5 || !T) return ''; const len = s.value / T * C;
      const g = '<circle class="seg" cx="60" cy="60" r="' + R + '" fill="none" stroke="' + col(i) + '" stroke-width="' + SW + '" stroke-dasharray="' + Math.max(0.01, len - (n > 1 ? 2 : 0)).toFixed(2) + ' ' + C.toFixed(2) +
        '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 60 60)" data-' + who + '="' + i + '"><title>' + esc(s.label) + ': ' + App.inr(s.value) + '</title></circle>'; off += len; return g; }).join('');
    return '<svg viewBox="0 0 120 120" role="img" aria-label="' + esc(mid) + '"><circle cx="60" cy="60" r="' + R + '" fill="none" stroke="var(--grid-soft)" stroke-width="' + SW + '"/>' + arcs + '</svg>'; };
  const curM = ym === App.today().slice(0, 7), d = Number(App.today().slice(8));
  const col2 = (L, T, who, m, sub, now) => '<div class="hc-col' + (now ? ' now' : '') + '"><div class="hp-donut">' + ring(L, T, who, 'Spending in ' + monthName(m)) +
    '<div class="hp-mid"><b>' + App.money(T) + '</b><span>' + (now && curM ? 'so far' : 'spent') + '</span></div></div><div class="hc-cap"><b>' + esc(monthName(m).split(' ')[0]) + '</b><span>' + sub + '</span></div></div>';
  const arrow = (x, y) => (Math.abs(x - y) < 1 ? '' : '<i class="' + (x > y ? 'up' : 'dn') + '" aria-hidden="true">' + (x > y ? '▲' : '▼') + '</i>');
  const html = '<div class="hc-two">' + col2(B, tb, 'pkp', pm, 'whole month', false) + col2(A, ta, 'pk', ym, curM ? (d > 1 ? '1–' : '') + d + ' ' + shortM(ym) : 'whole month', true) + '</div>' +
    '<ul class="hp-leg hc-leg">' + A.map((s, i) => '<li><button type="button" data-pk="' + i + '" style="--c:' + col(i) + '" aria-label="' + esc(s.label + ': ' + App.inr(s.value) + ' in ' + monthName(ym) + ', ' + App.inr(B[i].value) + ' in ' + monthName(pm) + '. Show entries') + '">' +
      '<span class="pv">' + App.money(B[i].value) + '</span><span class="nm">' + esc(s.label) + '</span><span class="val">' + arrow(s.value, B[i].value) + App.money(s.value) + '</span></button></li>').join('') + '</ul>';
  return { html, sl: A, prev: B };
};
const pieCard = (ents, ym, prevEnts) => {
  const spent = ents.filter(e => e.type === 'expense' && e.status === 'done');
  const pm = typeof ym === 'string' ? App.addMonths(ym, -1) : null, before = pm && prevEnts ? prevEnts.filter(e => e.type === 'expense' && e.status === 'done') : [];
  if (pieView !== 'plan' && pm && before.some(e => e.amount > 0.5)) {
    const c = cmpCard(spent, before, ym, pm);
    const seg2 = '<div class="tseg hp-seg" role="radiogroup" aria-label="Group spending by">' + PIE_VIEWS.map(([k, l]) => '<button type="button" role="radio" data-pview="' + k + '" aria-checked="' + (pieView === k) + '">' + l + '</button>').join('') + '</div>';
    return { html: '<article class="ph-card hp-card hp-cmp" data-pie><div class="hd"><div><h3>Spending: ' + esc(monthName(pm).split(' ')[0]) + ' vs ' + esc(monthName(ym).split(' ')[0]) + '</h3></div></div>' + seg2 + c.html + '</article>', sl: c.sl, prev: c.prev, pm };
  }
  const sl = pieGroups(spent, pieView), total = sl.reduce((s, x) => s + x.value, 0);
  const col = (s, i) => (s.other ? 'var(--muted)' : (App.PAL || [])[[0, 1, 2, 3, 4, 6, 7][i % 7]] || 'var(--accent)');   // PAL[5] is a second purple: skipped
  const R = 46, SW = 16, C = 2 * Math.PI * R, GAP = sl.length > 1 ? 2 : 0;
  let off = 0;
  const arcs = sl.map((s, i) => {
    const len = s.value / total * C;
    const a = '<circle class="seg" cx="60" cy="60" r="' + R + '" fill="none" stroke="' + col(s, i) + '" stroke-width="' + SW + '" stroke-dasharray="' + Math.max(0.01, len - GAP).toFixed(2) + ' ' + C.toFixed(2) +
      '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 60 60)" style="--d:' + (i * 60) + 'ms" data-pk="' + i + '"><title>' + esc(s.label) + ': ' + App.inr(s.value) + '</title></circle>';
    off += len;
    return a;
  }).join('');
  const seg = '<div class="tseg hp-seg" role="radiogroup" aria-label="Group spending by">' + PIE_VIEWS.map(([k, l]) => '<button type="button" role="radio" data-pview="' + k + '" aria-checked="' + (pieView === k) + '">' + l + '</button>').join('') + '</div>';
  const body = pieView === 'plan' ? planView(ents, ym) : !total ? '<div class="hp-empty"><span class="pc-ring"></span><span>No spending in ' + esc(monthName(ym)) + ' yet.</span></div>'
    : '<div class="hp-body"><div class="hp-donut"><svg viewBox="0 0 120 120" role="img" aria-label="' + esc('Spending in ' + monthName(ym) + ' by ' + PIE_VIEWS.find(v => v[0] === pieView)[1].toLowerCase()) + '">' +
      '<circle cx="60" cy="60" r="' + R + '" fill="none" stroke="var(--grid-soft)" stroke-width="' + SW + '"/>' + arcs + '</svg>' +
      '<div class="hp-mid"><b>' + App.money(total) + '</b><span>spent</span></div></div>' +
      '<ul class="hp-leg">' + sl.map((s, i) => '<li><button type="button" data-pk="' + i + '" aria-label="' + esc(s.label + ', ' + App.inr(s.value) + ', ' + Math.round(s.value / total * 100) + '%. Show entries') + '">' +
        '<span class="dot" style="background:' + col(s, i) + '"></span><span class="lbl">' + esc(s.label) + '</span><span class="val">' + App.money(s.value) + '</span><span class="pct">' + Math.round(s.value / total * 100) + '%</span></button></li>').join('') + '</ul></div>';
  return { html: '<article class="ph-card hp-card" data-pie><div class="hd"><div><h3>Spending in ' + esc(monthName(ym)) + '</h3></div></div>' + seg + body + '</article>', sl };
};
/* the entries under a slice (#15, A): the date on the left, the note (or the shop from a bank text) as the name, who and
   which account below. What was tapped is left out: under a category no category, under a person no person. */
const sliceRow = (e, view) => {
  const note = String(e.description || '').trim(), acct = e.account || e.method || '', sub = [];
  let name;
  if (view === 'cat') {
    name = note || acct || typeLabel(e.type);
    if (e.person) sub.push(e.person);
    if (note && acct) sub.push(acct);
  } else {
    name = e.category || note || typeLabel(e.type);
    if (note && e.category && note.toLowerCase() !== e.category.toLowerCase()) sub.push(note);
    if (view !== 'by' && e.person) sub.push(e.person);
    if (acct) sub.push(acct);
  }
  const [y, m, dd] = e.date.split('-').map(Number), pend = e.status === 'pending';
  return App.row({ cls: 'sl-row' + (pend ? ' pending' : ''), attrs: 'role="button" tabindex="0" data-eid="' + e.id + '" aria-label="' + esc(App.dm(e.date) + ', ' + name + ', ' + App.inr(e.amount)) + '"',
    lead: '<span class="ic sl-d"><b>' + dd + '</b><small>' + DOW[new Date(y, m - 1, dd).getDay()] + '</small></span>', source: e.source, name, more: tagsFor(e),
    sub: view === 'for' ? { t: sub.join(' · ') } : subLine(e, sub), amt: amtText(e), amtCls: Number(e.amount) < 0 ? 'in' : '', under: pend ? '<span class="badge">To confirm</span>' : '' });
};
const showSlice = (s, ym, view = 'cat') => {
  const rows = s.rows.slice().sort((a, b) => b.date.localeCompare(a.date) || App.idAge(b) - App.idAge(a));
  const by = new Map(); rows.forEach(e => { const k = e.person || 'Not set'; by.set(k, (by.get(k) || 0) + e.amount); });
  const chips = (view !== 'by' && by.size > 1 ? [...by].sort((a, b) => b[1] - a[1]).map(([p, v]) => '<span><b>' + esc(p) + '</b> ' + App.money(v) + '</span>') : [])
    .concat(['<span>' + rows.length + ' entr' + (rows.length === 1 ? 'y' : 'ies') + (rows.length > 1 ? ' · avg ' + App.money(s.value / rows.length) : '') + '</span>']);
  const d = App.bsheet({ title: s.label + (s.m ? ' · ' + s.m : '') + ' · ' + App.inr(s.value), cls: 'menu', focus: false,
    body: '<div class="sl-strip">' + chips.join('') + '</div><div class="ph-list">' + rows.map(e => sliceRow(e, view)).join('') + '</div>' });
  d.addEventListener('click', e => { const r = e.target.closest('[data-eid]'); if (r) { const en = s.rows.find(x => String(x.id) === r.dataset.eid); d.close2(); if (en) App.quickAdd({ entry: en }); } });
};

/* Home for a period of several months: where the money went */
const nmOf = ym => (ym && typeof ym === 'object' ? monthsIn(ym) : 1);
const wirePie = (el, ents, pie, ym) => {
  const host = el.querySelector('[data-pie]'); if (!host) return;
  host.addEventListener('click', e => {
    const v = e.target.closest('[data-pview]');
    if (v) { if (v.dataset.pview !== pieView) { pieView = v.dataset.pview; App.refresh(); } return; }
    const pk = e.target.closest('[data-plk]'); if (pk) { const r = planRows(ents, nmOf(ym))[Number(pk.dataset.plk)]; if (r) showSlice({ label: r.name, value: r.spent, rows: r.rows }, ym, 'cat'); return; }
    const kp = e.target.closest('[data-pkp]'); if (kp && pie.prev && pie.prev[Number(kp.dataset.pkp)]) { const s = pie.prev[Number(kp.dataset.pkp)]; if (s.rows.length) showSlice(s, pie.pm, s.other ? 'other' : pieView); return; }
    const k = e.target.closest('[data-pk]'); if (k && pie.prev && pie.sl[Number(k.dataset.pk)] && !pie.sl[Number(k.dataset.pk)].rows.length) { const s = pie.prev[Number(k.dataset.pk)]; if (s && s.rows.length) showSlice(s, pie.pm, s.other ? 'other' : pieView); return; }
    if (k && pie.sl[Number(k.dataset.pk)]) showSlice(pie.sl[Number(k.dataset.pk)], ym, pie.sl[Number(k.dataset.pk)].other ? 'other' : pieView);
  });
};
const barsCard = (P, done) => {
  const n = monthsIn(P), months = [];
  for (let k = 0; k < n; k++) months.push(App.addMonths(P.from, k));
  const by = {};
  months.forEach(m => { by[m] = { in: 0, out: 0 }; });
  done.forEach(e => { const b = by[e.date.slice(0, 7)]; if (!b) return; if (e.type === 'income') b.in += e.amount; else if (e.type === 'expense') b.out += e.amount; });
  const max = Math.max(1, ...months.map(m => Math.max(by[m].in, by[m].out)));
  const avg = months.reduce((s, m) => s + by[m].out, 0) / n;
  const hi = months.reduce((a, m) => (by[m].out > by[a].out ? m : a), months[0]);
  return '<article class="ph-card pb-card"><div class="hd"><div><h3>Month by month</h3></div>' +
    '<div class="pb-leg"><span><i class="out"></i>Spent</span><span><i class="in"></i>Money in</span></div></div>' +
    '<div class="pb-chart" style="--n:' + n + '">' +
      (avg > 0 ? '<div class="pb-avg" style="bottom:calc(' + (avg / max * 100).toFixed(1) + '% * .82 + 22px)"><span>avg ' + App.money(avg) + '</span></div>' : '') +
      months.map(m => '<button type="button" class="pb-col' + (m === hi && by[m].out > 0 ? ' hi' : '') + '" data-pm="' + m + '" aria-label="' + esc(monthName(m) + ': spent ' + App.inr(by[m].out) + ', money in ' + App.inr(by[m].in)) + '">' +
        '<span class="pb-bars"><i class="in" style="height:' + (by[m].in / max * 100).toFixed(1) + '%"></i><i class="out" style="height:' + (by[m].out / max * 100).toFixed(1) + '%"></i></span>' +
        (m === hi && by[m].out > 0 ? '<span class="pb-v">' + App.money(by[m].out) + '</span>' : '') +
        '<span class="pb-l">' + (n > 9 ? shortM(m).charAt(0) : shortM(m)) + '</span></button>').join('') + '</div></article>';
};
async function homePeriod(el, P) {
  const data = await App.api.get('/api/ledger?' + App.qs(monthRange()));
  const t = data.totals, ents = data.entries, done = ents.filter(e => e.status === 'done'), n = monthsIn(P);
  const pie = pieCard(ents, P);
  const big = done.filter(e => e.type === 'expense').sort((a, b) => b.amount - a.amount).slice(0, 5);
  el.className = 'ph ph-home';
  el.innerHTML = topBar(monthBar()) +
    '<section class="ph-hero"><div class="lbl"><span>Spent in ' + esc(rangeName(P)) + '</span><span>' + n + ' months</span></div>' +
      '<div class="big">' + App.inr(t.expense) + '</div><div class="note">' + App.inr(t.expense / n) + ' a month on average</div>' +
      '<div class="trio"><div>Money in<b>' + App.money(t.income) + '</b></div><div>Saved<b>' + App.money(t.savings) + '</b></div><div>Loans paid<b>' + App.money(t.loan) + '</b></div></div></section><div data-close-off></div>' +
    barsCard(P, done) + pie.html +
    '<section><div class="ph-cap"><span>Biggest spends</span><a href="#/ledger">See all</a></div>' +
      (big.length ? '<div class="ph-list">' + big.map(e => entryRow(e)).join('') + '</div>' : '<div class="ph-empty">Nothing spent in ' + esc(rangeName(P)) + '.</div>') + '</section>';
  wire(el, ents);
  wirePie(el, ents, pie, P);
  if (App.closeOff) App.closeOff.home(el, null);
  el.querySelector('.pb-chart').addEventListener('click', e => { const b = e.target.closest('[data-pm]'); if (b) setMonth(b.dataset.pm); });
}

/* ================= Home ================= */
/* Safe to spend: what this month can still take after everything already due. Money in (what came in plus income rows
   still to confirm, e.g. a recurring salary; never an income plan, so it stays on the safe side) minus what was spent, bills still to confirm, EMIs and
   savings still due (the plan or the waiting rows, whichever is more) and planned one-offs not spent yet. */
const tally = ents => {
  const z = () => ({ income: 0, expense: 0, savings: 0, loan: 0, transfer: 0 });
  const d = z(), p = z();
  ents.forEach(e => { if (d[e.type] !== undefined) (e.status === 'done' ? d : p)[e.type] += e.amount; });
  return { d, p };
};
/* Home's first card (#24 follow-up, picked P2 + P1's sheet): this month's money, kept simple.
   Left now = money in − what went out so far (spent, EMIs paid, savings put in): only what really happened.
   At month end = left now + income still to confirm − what is still to come this month:
     bills: rows to confirm from Recurring;
     Bombs: their rows to confirm, plus the ones planned this month with no row yet, less what was spent in their category;
     EMIs: each loan's next payment if it falls this month (or is late), or its row to confirm when bigger;
     savings: each savings place's monthly target less what went into that place this month, or its rows to confirm.
   Each loan and savings place is checked on its own, so a SIP never stands in for a chit's target.
   Once paid, a due is no longer in Spent: it moves up to Dues paid, under the same kind (owner, 2026-12-23). A bill or Bomb is a
   due by its row's source_ref ('rec:…' / 'one:…'), which a payment added by hand or read from a text gets too when it matches one.
   x.pend, x.paid: {Bills, Bombs, EMIs, Savings}, each a list of {label, amount}.
   Together these are Pending dues. Left out (owner, 2026-12-23): card bills (what was bought is in Spent already) and
   dues still unpaid from earlier months. Events add nothing of their own: what is spent on them is in Spent. */
const monthSum = (ents, ones, loans, places, ym, skipped) => {
  const done = ents.filter(e => e.status === 'done'), pend = ents.filter(e => e.status !== 'done');
  const sum = (l, f) => l.reduce((a, e) => a + (f ? f(e) : e.amount), 0);
  const of = (l, t) => l.filter(e => e.type === t);
  const monthEnd = App.monthEnd(ym + '-01');
  // bills still to come
  const hasRow = new Set(ents.filter(e => /^one:/.test(e.source_ref || '')).map(e => e.source_ref).concat(skipped || []));   // a row, or its row deleted: "not this month"
  const spentCat = {}; of(done, 'expense').forEach(e => { if (e.category_id) spentCat[e.category_id] = (spentCat[e.category_id] || 0) + e.amount; });
  const bombs = ones.filter(o => o.type === 'expense' && !hasRow.has('one:' + o.id))
    .map(o => {                                       // what was spent in its category counts once, Bomb by Bomb
      const use = o.category_id ? Math.min(o.amount, spentCat[o.category_id] || 0) : 0;
      if (use) spentCat[o.category_id] -= use;
      return { label: o.description || App.nameOf('categories', o.category_id) || 'Planned one-off', amount: o.amount - use };
    })
    .filter(o => o.amount > 0.5);
  const list = l => { const m = new Map(); l.forEach(o => { const k = String(o.label || '').trim(); m.set(k, (m.get(k) || 0) + o.amount); }); return [...m].map(([label, amount]) => ({ label, amount })); };   // the same name twice: one line
  const label = e => e.description || e.category || 'Bill';
  const isBomb = e => e.source === 'oneoff' || /^one:/.test(e.source_ref || ''), billRows = of(pend, 'expense').filter(e => !isBomb(e)), bombRows = of(pend, 'expense').filter(isBomb);
  // EMIs still to come: per loan, from its Recurring rows still waiting (owner, 2026-12-20: like Due, only from Recurring)
  const loanDue = [];
  ((loans && loans.loans) || []).forEach(l => {
    const v = sum(of(pend, 'loan').filter(e => e.loan_id === l.id)); if (v > 0.5) loanDue.push({ label: l.name, amount: v });
  });
  const knownLoan = new Set(((loans && loans.loans) || []).map(l => l.id)), knownPlace = new Set(((places && places.rows) || []).filter(p => p.active !== 0).map(p => p.id));   // one not in the lists still counts, by its own name
  of(pend, 'loan').filter(e => !knownLoan.has(e.loan_id)).forEach(e => loanDue.push({ label: e.loan || e.description || 'Loan payment', amount: e.amount }));
  // savings still to put in: per place
  const savDue = [];
  ((places && places.rows) || []).filter(p => p.active !== 0).forEach(p => {
    const left = Math.max(0, (p.monthly_target || 0) - sum(of(done, 'savings').filter(e => e.savings_id === p.id)));
    const rows = sum(of(pend, 'savings').filter(e => e.savings_id === p.id));
    const v = Math.max(left, rows); if (v > 0.5) savDue.push({ label: p.name, amount: v });
  });
  of(pend, 'savings').filter(e => !knownPlace.has(e.savings_id)).forEach(e => savDue.push({ label: e.savings || e.description || 'Savings', amount: e.amount }));
  const paidRow = e => /^(rec|one):/.test(e.source_ref || ''), duesPaid = of(done, 'expense').filter(paidRow);
  const sp0 = sum(of(done, 'expense'));                              // refunds (p94) that outweigh the spending count as money in
  const x = {
    income: sum(of(done, 'income')) + Math.max(0, -sp0), spent: Math.max(0, sp0), emiPaid: sum(of(done, 'loan')), saved: sum(of(done, 'savings')),
    inList: list(of(done, 'income').map(e => ({ label: e.description || e.category || 'Money in', amount: e.amount }))),
    toCome: sum(of(pend, 'income')), toComeList: list(of(pend, 'income').map(e => ({ label: e.description || e.category || 'Income', amount: e.amount }))),
    bills: sum(billRows), bombs: sum(bombRows) + sum(bombs), emis: sum(loanDue), savings: sum(savDue),
    pend: { Bills: list(billRows.map(e => ({ label: label(e), amount: e.amount }))), Bombs: list(bombRows.map(e => ({ label: label(e), amount: e.amount })).concat(bombs)), EMIs: list(loanDue), Savings: list(savDue) },
    paid: { Bills: list(duesPaid.filter(e => !isBomb(e)).map(e => ({ label: label(e), amount: e.amount }))), Bombs: list(duesPaid.filter(isBomb).map(e => ({ label: label(e), amount: e.amount }))),
      EMIs: list(of(done, 'loan').map(e => ({ label: e.loan || e.description || 'Loan payment', amount: e.amount }))), Savings: list(of(done, 'savings').map(e => ({ label: e.savings || e.description || 'Savings', amount: e.amount }))) },
  };
  x.daily = x.spent - sum(duesPaid);                                 // Spent in How?: the everyday spending, without the dues
  x.now = x.income - x.spent - x.emiPaid - x.saved;
  x.due = x.bills + x.bombs + x.emis + x.savings;
  x.end = x.now + x.toCome - x.due;
  return x;
};
const showSafe = x => {
  if (App.guide) App.guide.mark('safe');
  const d = App.bsheet({ title: 'How it is worked out', cls: 'menu', focus: false, body: App.monthBoat.how(x) });
  App.monthBoat.opens(d);
  d.addEventListener('click', e => { if (e.target.closest('a[href]')) d.close2(); });   // Recurring: the page opens, the sheet goes
};


/* spending vs plan: each expense category's spending against its monthly plan */
const planRows = (ents, nm) => {
  const spent = {};
  ents.forEach(e => { if (e.type === 'expense' && e.status === 'done') { const k = e.category_id || 0; spent[k] = (spent[k] || 0) + e.amount; } });
  return (App.opt.categories || []).filter(c => c.type === 'expense' && (c.active !== 0 || spent[c.id]))
    .map(c => ({ id: c.id, name: c.name, plan: (c.budget || 0) * (nm || 1), spent: spent[c.id] || 0, rows: ents.filter(e => e.type === 'expense' && e.status === 'done' && e.category_id === c.id) }))
    .filter(r => r.plan > 0 || r.spent > 0)
    .sort((a, b) => (b.plan > 0) - (a.plan > 0) || Math.max(b.spent / (b.plan || 1), 0) - Math.max(a.spent / (a.plan || 1), 0) || b.spent - a.spent);
};
const planView = (ents, ym) => {
  const rows = planRows(ents, nmOf(ym));
  if (!rows.length) return '<div class="hp-empty"><span class="pc-ring"></span><span>Nothing spent in ' + esc(monthName(ym)) + ' yet, and no monthly budgets. Set them in Settings → Categories.</span></div>';
  const tp = rows.reduce((s, r) => s + r.plan, 0), ts = rows.reduce((s, r) => s + r.spent, 0);
  return '<div class="hm-plan">' + (tp ? '<div class="hm-plantot"><span>' + App.inr(ts) + ' of ' + App.inr(tp) + ' planned</span><span class="' + (ts > tp ? 'neg' : '') + '">' + (ts > tp ? App.inr(ts - tp) + ' over' : App.inr(tp - ts) + ' left') + '</span></div>' : '') +
    rows.slice(0, 7).map((r, k) => {
      const over = r.plan > 0 && r.spent > r.plan + 0.5, pct = r.plan ? Math.min(100, r.spent / r.plan * 100) : 100;
      return '<button type="button" class="hm-pr' + (over ? ' over' : '') + '" data-plk="' + k + '" aria-label="' + esc(r.name + ': ' + App.inr(r.spent) + (r.plan ? ' of ' + App.inr(r.plan) : '') + '. Show entries') + '">' +
        '<span class="t"><span class="n">' + esc(r.name) + '</span><span class="v">' + App.inr(r.spent) + (r.plan ? '<small> / ' + App.money(r.plan) + '</small>' : '<small> · no budget</small>') + '</span></span>' +
        '<span class="ph-bar' + (r.plan ? '' : ' none') + '"><i style="width:' + pct.toFixed(1) + '%"></i></span></button>';
    }).join('') + (rows.length > 7 ? '<a class="ph-more" href="#/settings?s=categories">All ' + rows.length + ' categories</a>' : '') + '</div>';
};

/* the family step: you are already in it after the setup code, so it counts once someone else is added, or once
   you said it is just you (kept on this phone) */
App.familyDone = () => { let solo = false; try { solo = localStorage.getItem('rp.familySolo') === '1'; } catch (e) { /* ignore */ }
  return (App.opt.people || []).filter(p => p.active !== 0).length > 1 || solo; };

App.phonePage('home', {
  title: 'Home',
  async render(el) {
    if (App.setupActive && App.setupActive()) { setTimeout(() => App.swap('#/welcome'), 0); return; }   // setup is not finished
    const P0 = period();
    if (!noSetup() && !isSingle(P0)) return homePeriod(el, P0);
    const ym = P0.from, cur = isSingle(P0) && ym === App.today().slice(0, 7);
    el.className = 'ph ph-home';
    const base = ym < App.today().slice(0, 7) ? ym : App.today().slice(0, 7);      // a usual month: from the full ones before it (core/phone-usual.js)
    const [data, loans, ones, ahead, places, before, later] = await Promise.all([
      App.api.get('/api/ledger?' + App.qs(monthRange())),
      cur ? App.api.get('/api/loans').catch(() => null) : null,
      cur ? App.api.get('/api/setup/planned_items').catch(() => null) : null,
      cur ? App.api.get('/api/projection').catch(() => null) : null,
      ym >= App.today().slice(0, 7) ? App.api.get('/api/setup/savings_places').catch(() => null) : null,
      App.api.get('/api/ledger?' + App.qs({ from: App.usual.from(base) + '-01', to: App.monthEnd(App.addMonths(ym, -1) + '-01') })).catch(() => null),   // the months before: the last one for the two rings, all for a usual month
      ym > App.today().slice(0, 7) ? App.api.get('/api/ledger/ahead?' + App.qs(monthRange())).catch(() => null) : null,   // a coming month: what will be due in it
    ]);
    const last = before && { entries: before.entries.filter(e => String(e.date).slice(0, 7) === App.addMonths(ym, -1)) };
    const ents = data.entries, done = ents.filter(e => e.status === 'done');
    const days = Number(App.monthEnd(ym + '-01').slice(8)) - Number(App.today().slice(8)) + 1;
    const monthEnd = App.monthEnd(ym + '-01');
    const x = monthSum(ents.concat((later && later.entries) || []), ((ones && ones.rows) || []).filter(o => o.month === ym && o.type !== 'income'), loans, places, ym, data.skipped);
    x.when = cur ? 'now' : ym < App.today().slice(0, 7) ? 'past' : 'next'; x.rows = ents.length; x.usual = App.usual.share(before && before.entries, base);
    const pie = pieCard(ents, ym, last && last.entries);
    const lastDay = Number(monthEnd.slice(8));             // the boat, on every month (owner, 2026-12-23; core/phone-month.js)
    const none = App.monthBoat.fresh(x);                    // nothing yet: only what has something to say (owner, 2026-12-24)
    const hero = App.monthBoat.card(x, { day: cur ? Number(App.today().slice(8)) : x.when === 'past' ? lastDay : 1, last: lastDay, days, month: monthName(ym) });
    el.innerHTML = topBar(monthBar(ym)) + nowRow(ym) + hero + (App.storeTop ? App.storeTop() : '') + (SY() ? SY().cardHost() : '') + (cur ? '<div data-sms-strip></div>' : '') + '<div data-close-off></div>' + (cur ? '<div data-ev-home></div>' : '') + walletCard(data.balances, cur ? data.bills : null) +
      (cur && !(none && ahead && ahead.months && ahead.months.every(m => !(m.lines || []).length)) ? aheadCard(ahead) : '') +   // no Coming up on Home any more (#28): Activity shows the Dues on top
      (none && !((last && last.entries) || []).some(e => e.type === 'expense' && e.status === 'done') ? '' : pie.html) +                                                        // no quick categories and no Recent list on Home any more (Activity has them)
      (done.length || none ? '' : '<div class="ph-empty">Nothing added yet for this month.<br>Tap + to add one.</div>');
    wire(el, ents);
    const hs = el.querySelector('[data-safe]');
    if (hs) { App.monthBoat.start(hs); if (!none) hs.onclick = () => showSafe(x); if (!none) hs.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showSafe(x); } }; }
    wirePie(el, ents, pie, ym);
    wireWallet(el);
    if (App.closeOff) App.closeOff.home(el, cur ? data : null);         // on every month: it waits until it is done (owner, 2027-01-01)
    if (App.news) App.news.home();                                     // p105: What's new first, before any other window
    if (cur && App.evHome) App.evHome(el);                             // p100: events on now or ended, and their questions (core/phone-events.js)
    if (App.sms) App.sms.home(el);
    if (App.permCheck) setTimeout(() => App.news ? App.news.after(App.permCheck) : App.permCheck(), 1500);          // after an update: explain a new permission, then Android asks                                    // Bank messages: the From messages strip (core/phone-sms.js)              // the month-start welcome and close-off strip (core/phone-close.js)
    if (data.made) App.toast(data.made + ' recurring row' + (data.made > 1 ? 's' : '') + ' added to confirm');
    loadUsage();
    if (App.guide) App.guide.home(el, ents);
  },
});

})();
