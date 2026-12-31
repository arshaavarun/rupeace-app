/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* The app's shared screen parts: the period shown on Home and Activity, the top bar, the + menus and the Ahead
   chooser, the add-type chooser, how often things are used, and one entry as a row. The screens themselves are in
   phone-home.js, phone-activity.js, phone-ahead.js and phone-add.js; they take these parts from App.ph. */
(function () {
'use strict';
const App = window.App;
const esc = App.esc;
const SVG = p => '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>';
const I = {
  left: SVG('<path d="m15 6-6 6 6 6"/>'), right: SVG('<path d="m9 6 6 6-6 6"/>'), plus: SVG('<path d="M12 5v14M5 12h14"/>'),
  clock: SVG('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'), down: SVG('<path d="m6 9 6 6 6-6"/>'),
};
const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TYPES = [['expense', 'Expense'], ['income', 'Income'], ['savings', 'Savings'], ['loan', 'Loan payment'], ['transfer', 'Transfer']];
const PARTS = [['emi', 'EMI'], ['pre_emi', 'Pre-EMI'], ['prepay', 'Prepayment'], ['charges', 'Charges']];
const typeLabel = t => (TYPES.find(x => x[0] === t) || [t, App.label(t)])[1];
const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } } };

/* ---------- the period shown on Home and Activity: one month, or a run of months (remembered for this session) ---------- */
const thisYm = () => App.today().slice(0, 7);
const period = () => {
  const r = App.range('phone'), f = (r.from || App.today()).slice(0, 7), t = (r.to || r.from || App.today()).slice(0, 7);
  return { from: f, to: t < f ? f : t };
};
const monthsIn = p => App.monthsBetween(p.from, p.to) + 1;
const isSingle = p => p.from === p.to;
const setPeriod = (f, t) => { if (t < f) { const x = f; f = t; t = x; } App.saveRange('phone', { from: f + '-01', to: App.monthEnd((t || f) + '-01') }); App.refresh(); };
const monthRange = () => { const p = period(); return { from: p.from + '-01', to: App.monthEnd(p.to + '-01') }; };
const setMonth = ym => setPeriod(ym, ym);
const shiftPeriod = dir => { const p = period(), n = monthsIn(p); setPeriod(App.addMonths(p.from, dir * n), App.addMonths(p.to, dir * n)); };
const shortM = ym => App.MN[Number(ym.slice(5, 7)) - 1];
const rangeName = p => {
  const y0 = p.from.slice(0, 4), y1 = p.to.slice(0, 4), ty = App.today().slice(0, 4);
  if (p.from.slice(5) === '01' && p.to.slice(5) === '12' && y0 === y1) return y0;
  if (y0 === y1) return shortM(p.from) + ' – ' + shortM(p.to) + (y0 !== ty ? ' ' + y0 : '');
  return shortM(p.from) + ' ’' + y0.slice(2) + ' – ' + shortM(p.to) + ' ’' + y1.slice(2);
};
/* a month 'YYYY-MM' or a period {from, to} */
const monthName = x => {
  if (x && typeof x === 'object') return isSingle(x) ? monthName(x.from) : rangeName(x);
  const [y, m] = x.split('-').map(Number); return FULL[m - 1] + (String(y) !== App.today().slice(0, 4) ? ' ' + y : '');
};
const curPeriod = () => { const p = period(); return isSingle(p) ? p.from : p; };
const TODAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/><circle cx="12" cy="15" r="1.6"/></svg>';
/* the period bar, shared (owner 2026-12-20: a loan's chart has "the same filter as Home, with the year"): earlier and later
   arrows round a label that opens the picker, and a back-to-now button when away from it. k names its click hooks:
   'm' on Home and Activity (data-mshift / data-mpick / data-mnow), 'y' on a loan's chart. prev/next false: that arrow is off */
const periodBar = o => {
  const off = b => b === false ? ' disabled' : '';
  return '<div class="ph-month' + (o.cls ? ' ' + o.cls : '') + '"><button type="button" class="ph-ib" data-' + o.k + 'shift="-1" aria-label="Earlier"' + off(o.prev) + '>' + I.left + '</button>' +
    '<button type="button" class="mb" data-' + o.k + 'pick aria-haspopup="dialog" aria-label="' + esc(o.aria) + '">' + o.label + '</button>' +
    '<button type="button" class="ph-ib" data-' + o.k + 'shift="1" aria-label="Later"' + off(o.next) + '>' + I.right + '</button>' +
    (o.atNow ? '' : '<button type="button" class="ph-today" data-' + o.k + 'now aria-label="' + esc(o.nowLabel) + '" title="' + esc(o.nowLabel) + '">' + TODAY + '</button>') + '</div>';
};
const monthBar = () => {
  const p = period(), single = isSingle(p), now = thisYm(), y = p.from.slice(0, 4);
  const label = single ? '<span class="mf">' + FULL[Number(p.from.slice(5, 7)) - 1] + '</span><span class="ms">' + shortM(p.from) + '</span>' + (y !== App.today().slice(0, 4) ? '<small>' + y + '</small>' : '') : esc(rangeName(p));
  return periodBar({ k: 'm', label, aria: (single ? monthName(p.from) : rangeName(p)) + ': pick a month or a period', atNow: single && p.from === now, nowLabel: 'Back to this month' });
};
const nowRow = () => '';

/* the picker, shared: quick picks, then one cell or a first and last cell for a range, in pages of cells.
   o: { cur: {from, to}, presets: [[label, from, to]], one: 'One month', page, pages: [first, last] (none: no end),
        pageLabel(page), cells(page) -> [[value, text]], now, future (grey cells after now), onPick(from, to) }.
   Values sort as text ('YYYY-MM' months, 'YYYY' years). */
const pickSheet = o => {
  const p = o.cur;
  let page = o.page, mode = p.from === p.to ? 'one' : 'range', start = null;
  const paged = !o.pages || o.pages[0] < o.pages[1];
  const d = App.bsheet({ title: o.title || 'Show', cls: 'menu mpk', focus: false, body:
    (o.presets.length ? '<div class="mpk-quick">' + o.presets.map((x, k) => '<button type="button" class="pchip" data-pp="' + k + '" aria-pressed="' + (p.from === x[1] && p.to === x[2]) + '">' + x[0] + '</button>').join('') + '</div>' : '') +
    '<div class="tseg" role="radiogroup" aria-label="Pick"><button type="button" role="radio" data-pm-mode="one">' + o.one + '</button><button type="button" role="radio" data-pm-mode="range">From – to</button></div>' +
    (paged ? '<div class="mpk-year"><button type="button" class="ph-ib" data-py="-1" aria-label="Earlier">' + I.left + '</button><b data-yl></b><button type="button" class="ph-ib" data-py="1" aria-label="Later">' + I.right + '</button></div>' : '') +
    '<div class="mpk-grid" data-grid></div><p class="mpk-hint" data-hint></p>' });
  const draw = () => {
    d.querySelectorAll('[data-pm-mode]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.pmMode === mode)));
    if (paged) {
      d.querySelector('[data-yl]').textContent = o.pageLabel(page);
      if (o.pages) d.querySelectorAll('[data-py]').forEach(b => { const n = page + Number(b.dataset.py); b.disabled = n < o.pages[0] || n > o.pages[1]; });
    }
    const sel = v => (start ? v === start : v >= p.from && v <= p.to);
    d.querySelector('[data-grid]').innerHTML = o.cells(page).map(([v, t]) =>
      '<button type="button" data-ym="' + v + '" class="' + [sel(v) ? 'sel' : '', v === o.now ? 'now' : '', o.future && v > o.now ? 'future' : '', !start && sel(v) && v === p.from ? 'first' : '', !start && sel(v) && v === p.to ? 'last' : ''].join(' ') + '">' + t + '</button>').join('');
    d.querySelector('[data-hint]').textContent = mode === 'one' ? '' : start ? o.endHint : o.startHint;
  };
  d.addEventListener('click', e => {
    const q = e.target.closest('[data-pp]'); if (q) { const x = o.presets[Number(q.dataset.pp)]; d.close2(); return o.onPick(x[1], x[2]); }
    const md = e.target.closest('[data-pm-mode]'); if (md) { mode = md.dataset.pmMode; start = null; return draw(); }
    const yy = e.target.closest('[data-py]'); if (yy) { page += Number(yy.dataset.py); return draw(); }
    const b = e.target.closest('[data-ym]'); if (!b) return;
    const v = b.dataset.ym;
    if (mode === 'one') { d.close2(); return o.onPick(v, v); }
    if (!start) { start = v; return draw(); }
    d.close2(); return v < start ? o.onPick(v, start) : o.onPick(start, v);
  });
  draw();
  return d;
};
/* Home and Activity: months */
const openPicker = () => {
  const p = period(), now = thisYm(), add = (ym, k) => App.addMonths(ym, k);
  return pickSheet({ cur: p, now, future: true, one: 'One month', page: Number(p.to.slice(0, 4)), pageLabel: y => y,
    startHint: 'Select the start month.', endHint: 'Select the end month.',
    presets: [['This month', now, now], ['Last month', add(now, -1), add(now, -1)], ['Last 3 months', add(now, -2), now],
      ['Last 6 months', add(now, -5), now], ['This year', now.slice(0, 4) + '-01', now], ['Last 12 months', add(now, -11), now]],
    cells: y => App.MN.map((m, k) => [y + '-' + String(k + 1).padStart(2, '0'), m]), onPick: setPeriod });
};

/* offline mode (google/client/sync-ui.js): hosts it fills; '' when there is no App.sync (laptop), so nothing changes there */
const SY = () => (App.syncUI && App.sync ? App.syncUI : null);
const topBar = left => '<div class="ph-top">' + left + App.avatar() + (SY() ? SY().chipHost() : '') + '</div>';
const noSetup = () => !App.people().length || !App.accounts().length;
/* the + on Loans, Savings and Cash flow: a short menu of what can be added there */
const addMenu = (title, items) => {
  const d = App.bsheet({ title, cls: 'menu', focus: false, dock: true,
    body: items.map((x, k) => '<button type="button" class="mn-row mn-btn" data-mi="' + k + '"><span class="mn-ic">' + x.icon + '</span><span class="mn-t"><b>' + esc(x.label) + '</b><small>' + esc(x.sub) + '</small></span><span class="mn-go">›</span></button>').join('') });
  d.addEventListener('click', e => { const b = e.target.closest('[data-mi]'); if (b) { d.close2(); items[Number(b.dataset.mi)].run(); } });
  return d;
};
const ADD = () => App.phAdd || {};
const needSetup = () => { if (!(App.setupActive ? App.setupActive() : noSetup())) return false; location.hash = '#/welcome'; return true; };
/* Loans / Savings: their own things; opened on one loan or place, for that one (no “new”) */
const isFamilyLoan = id => !!id && ((App.opt && App.opt.loans) || []).some(l => String(l.id) === String(id) && l.kind === 'family');
const loanMenu = id => {
  const pay = () => { if (!needSetup()) App.quickAdd({ preset: id ? { type: 'loan', loan_id: id } : { type: 'loan' } }); };
  if (isFamilyLoan(id)) return pay();                                   // money borrowed from family or friends: just Pay back
  return addMenu(id ? 'This loan' : 'Loans', [                          // a payment and a rate change only for a loan that is there (core/phone-have.js)
    id || App.have.loans().length ? { icon: App.ico('money'), label: 'Record a payment', sub: 'An EMI, interest or principal pre-paid', run: pay } : null,
    id ? null : { icon: App.ico('family'), label: 'Borrowed money', sub: 'From family/friends: no interest, no EMIs', run: () => ADD().borrow && ADD().borrow() },
    id ? null : { icon: App.ico('bank'), label: 'New loan', sub: 'Home, car, personal, gold: amount, rate, tenure, type or EMI', run: () => ADD().loan && ADD().loan() },
    id || App.have.bankLoans().length ? { icon: App.ico('percent'), label: 'Rate change', sub: 'New interest rate & effective date from the bank', run: () => ADD().rate && ADD().rate(id) } : null,
  ].filter(Boolean));
};
const newPlace = () => ADD().place && ADD().place();
const savingsMenu = id => (!id && !App.have.places().length ? newPlace() : addMenu(id ? 'This savings place' : 'Savings', [   // none yet: one thing to add, so it opens by itself
  { icon: App.ico('money'), label: 'Add money', sub: 'Investments into SIP, PPF, FD, etc', run: () => { if (!needSetup()) App.quickAdd({ preset: id ? { type: 'savings', savings_id: id } : { type: 'savings' } }); } },
  id ? null : { icon: App.ico('piggy'), label: 'New place', sub: 'Mutual funds, PPF, EPF, NPS, FD, etc', run: newPlace },
  { icon: App.ico('chart'), label: 'Update value', sub: 'Update portfolio values/standings.', run: () => ADD().value && ADD().value(id) },
].filter(Boolean)));
const worthMenu = () => addMenu('Worth', [
  App.have.loans().length && { icon: App.ico('money'), label: 'Loan payment', sub: 'An EMI, interest or principal pre-paid', run: () => { if (!needSetup()) App.quickAdd({ preset: { type: 'loan' } }); } },
  App.have.places().length && { icon: App.ico('piggy'), label: 'Money into savings', sub: 'Investments into SIP, PPF, FD, etc', run: () => { if (!needSetup()) App.quickAdd({ preset: { type: 'savings' } }); } },
  { icon: App.ico('bank'), label: 'New loan', sub: 'Home, car, personal, gold: amount, rate, tenure, type or EMI', run: () => ADD().loan && ADD().loan() },
  { icon: App.ico('trend'), label: 'New savings place', sub: 'Mutual funds, PPF, EPF, NPS, FD, etc', run: newPlace },
  App.have.places().length && { icon: App.ico('chart'), label: 'Update a value', sub: 'Update portfolio values/standings.', run: () => ADD().value && ADD().value() },
].filter(Boolean));
/* Ahead (the last button in the bar): a small chooser above the bar, one tile for each Ahead feature that is on
   (core/features.js): Loans · Savings · Recurring / Events · Bombs */
const aheadPick = async () => {
  const open = document.querySelector('dialog.ahead-pick' + App.OPEN.slice(6)); if (open) { open.close2(); return; }
  const other = document.querySelector('dialog.docked' + App.OPEN.slice(6));   // the + menu (or another) is up: it goes first, never two stacked
  if (other) { other.close2(); await new Promise(r => setTimeout(r, 200)); }
  const tiles = App.features.ahead();
  const tile = (id, t) => '<button type="button" class="ap-t" data-go="' + t.go + '"><span class="ap-i" style="--h:' + t.hue + '">' + App.ico(t.icon) + '</span><b>' + t.title + '</b><span class="ap-s" data-aps="' + id + '">…</span></button>';
  App.markTab('ahead', true);                                          // Ahead lights up while its chooser is open
  const d = App.bsheet({ title: 'Ahead', cls: 'menu ahead-pick', focus: false, dock: true, onClose: () => App.markTab(null, true), body: '<div class="ap-row" data-ap>' +
    tiles.map(x => tile(x[0], x[1])).join('') + '</div>' });
  d.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) { location.hash = b.dataset.go; d.close2(); } });
  try {
    const cur = App.today().slice(0, 7);
    const [ln, sv, pl, rc, ev] = await Promise.all([App.api.get('/api/loans'), App.api.get('/api/savings'), App.api.get('/api/setup/planned_items').catch(() => ({ rows: [] })), App.api.get('/api/setup/recurring').catch(() => ({ rows: [] })), App.api.get('/api/events').catch(() => ({ events: [] }))]);
    const loans = (ln.loans || []).filter(l => l.active !== 0 && l.status !== 'closed'), places = (sv.places || []).filter(p => p.active !== 0);
    const LB = App.loanBomb, lbs = (rc.rows || []).filter(r => LB && LB.is(r) && r.start_month >= cur).map(r => ({ month: r.start_month, day: Number(String(LB.when(r)).slice(8)), description: r.name }));   // core/loan-bomb.js
    const ones = (pl.rows || []).filter(o => o.month >= cur).concat(lbs).sort((a, b) => (a.month + String(a.day || 1).padStart(2, '0') < b.month + String(b.day || 1).padStart(2, '0') ? -1 : 1));
    const evs = (ev.events || []).filter(e => e.state !== 'done'), evNow = evs.find(e => e.def && e.state === 'on') || evs.find(e => e.state === 'on') || evs[0];   // p100: my default, else one on now
    const dm = o => (o.day ? App.dm(o.month.slice(0, 7) + '-' + o.day) : shortM(o.month));
    const recs = (rc.rows || []).filter(r => r.active !== 0 && !(LB && LB.is(r)));
    const nxt = App.nextDue ? recs.map(r => ({ r, d: App.nextDue(r) })).filter(x => x.d).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0))[0] : null;
    // two clean lines under each title (#28: "2 · ₹6.08L / left" broke in odd places)
    const subs = { loans: loans.length ? [App.money((ln.family && ln.family.outstanding) || 0) + ' left', App.plural(loans.length, 'loan')] : ['None yet'],
      savings: places.length ? [App.money((sv.totals && sv.totals.value_now) || 0), App.plural(places.length, 'place')] : ['None yet'],
      recurring: nxt ? ['Next: ' + nxt.r.name, App.dm(nxt.d)] : recs.length ? [recs.length + ' set'] : ['None yet'],
      events: evNow ? [evNow.name, evNow.over > 0.5 ? App.money(evNow.over) + ' over' : App.money(evNow.left) + ' left'] : ['None yet'],
      bombs: ones.length ? [ones[0].description || 'Next', dm(ones[0])] : ['None yet'] };
    if (App.goldLocks) App.goldLocks.tiles(d);
    d.querySelectorAll('[data-aps]').forEach(s => { s.innerHTML = (subs[s.dataset.aps] || ['']).map(x => '<span>' + esc(x) + '</span>').join(''); });
  } catch (e) { d.querySelectorAll('.ap-s').forEach(s => { s.textContent = ''; }); }
};
document.addEventListener('click', e => { if (e.target.closest('[data-ahead]')) { e.preventDefault(); aheadPick(); } });
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('[data-ahead]')) { e.preventDefault(); aheadPick(); } });
/* the + in the middle of the bottom bar offers only what the page you are on needs (#10): one thing opens straight away,
   a few are a short list; pages with nothing of their own (Home, Activity, Setup…) add an entry */
document.addEventListener('click', e => {
  if (!e.target.closest('[data-bnav-add]')) return;
  const open = document.querySelector('dialog.docked' + App.OPEN.slice(6));            // the + is a ✕ now: close
  if (open) { open.close2(); return; }
  const gp = e.target.closest('[data-gldplus]'); if (gp) return App.gold.offer(gp.dataset.gldplus);   // the free ones are used up: the Gold sheet (core/gold-locks.js)
  if (!App.opt || (App.setupActive ? App.setupActive() : noSetup())) { location.hash = '#/welcome'; return; }
  const h = location.hash, p = h.replace(/^#\/?/, '').split('?')[0];
  const s = p === 'settings' ? (h.match(/[?&]s=([a-z_]+)/) || [])[1] : null, id = Number((h.match(/[?&]id=(-?\d+)/) || [])[1]) || null;   // below 0: added on this phone, not synced yet
  const own = document.querySelector('main [data-pageplus], [data-pageplus]');      // the page's own add (hidden)
  if (p === 'worth') worthMenu();
  else if (p === 'loans' || s === 'loans') loanMenu();
  else if (s === 'loan' && App.have.loan(id)) loanMenu(id);      // a closed one takes nothing more: the usual tiles
  else if (p === 'savings' || s === 'savings') savingsMenu();
  else if (s === 'place' && App.have.place(id)) savingsMenu(id);
  else if (own) own.click();
  else if (p === 'planned' || p === 'bombs') { if (ADD().bomb) ADD().bomb(); }
  else if (p === 'events') { if (ADD().event) ADD().event(); }
  else addPick();
});

/* + on Home and Activity: "What are you adding?" above the bar, in Ahead's tiles (#6, preview p90 B): Expense, Refund
   (p94) and Income on top, Savings, Loan and Transfer below, each with a few words on what it is. With no savings place or
   loan yet, their tile leads to adding the first one; Transfer waits for a second account (core/phone-have.js). */
const TYPE_WORD = { expense: 'expense', income: 'income', savings: 'savings', loan: 'loan payment', transfer: 'transfer' };
const addPick = async () => {
  const has = { savings: App.have.places().length > 0, loan: App.have.loans().length > 0 }, sub = (t, k, words) => (has[t] ? words : App.have.ever(k) ? 'Add new' : 'Add your first');
  const tile = (t, ic, hue, title, sub) => '<button type="button" class="ap-t" data-addtype="' + t + '" aria-label="' + esc(title + ': ' + sub) + '"><span class="ap-i" style="--h:' + hue + '">' + App.ico(ic) + '</span><b>' + title + '</b><span class="ap-s"><span>' + sub + '</span></span></button>';
  const d = App.bsheet({ title: 'What are you adding?', cls: 'menu add-pick', focus: false, dock: true, body:
    '<div class="ap-row">' + tile('expense', 'down', '#dd7272', 'Expense', 'Money spent') + tile('refund', 'back', '#36b3a8', 'Refund', 'Money back') + tile('income', 'up', '#3fb58a', 'Income', 'Money in') +
    tile('savings', 'piggy', '#4e9fd1', 'Savings', sub('savings', 'savings', 'SIP, PPF, FD')) + tile('loan', 'bank', '#e0a24f', 'Loan', sub('loan', 'loans', 'EMI, interest')) + (App.have.transfer() ? tile('transfer', 'repeat', '#9a7fd8', 'Transfer', 'Bank to bank') : '') + '</div>' });
  const go = preset => { d.close2(); setTimeout(() => App.quickAdd(preset.type === 'refund' ? { refund: true } : { preset }), 140); };
  d.addEventListener('click', e => { const t = e.target.closest('[data-addtype]'); if (!t) return;
    const k = t.dataset.addtype; if (has[k] === false) { d.close2(); setTimeout(k === 'loan' ? () => loanMenu() : newPlace, 200); return; }
    return go({ type: k }); });
};


const setupCard = '<div class="ph-card ph-empty">Set up your family and accounts first.<br><a class="btn primary" href="#/welcome">Start setup</a></div>';
/* a date n days after iso (n < 0: before) */
const addDays = (iso, n) => App.ymd(new Date(new Date(iso + 'T00:00:00').getTime() + n * 864e5));

/* ---------- usage: which categories / methods / accounts get used most (orders the chips) ---------- */
let usage = null, usageP = null;
const blankUsage = () => ({ cat: {}, catMe: {}, meth: {}, lastMeth: {}, lastAcct: {}, forCat: {}, methCat: {}, acctMeth: {}, notes: {} });
/* how things are usually paid is remembered per person (this phone's person), not for the whole family */
const mine = e => { const m = App.me(); return !m || !e.person_id || Number(e.person_id) === Number(m.id); };
const count = (u, e) => {
  if (e.category_id) u.cat[e.category_id] = (u.cat[e.category_id] || 0) + 1;
  if (!mine(e)) return;
  if (e.category_id) u.catMe[e.category_id] = (u.catMe[e.category_id] || 0) + 1;   // this phone's person's own picks
  if (e.method) { const k = e.type + '|' + e.method; u.meth[k] = (u.meth[k] || 0) + 1; u.lastMeth[e.type] = e.method; }
  if (e.method && e.account_id) { u.lastAcct[e.method] = e.account_id; const m = u.acctMeth[e.method] = u.acctMeth[e.method] || {}; m[e.account_id] = (m[e.account_id] || 0) + 1; }   // UPI mostly from HDFC
  if (e.method && e.category_id) u.methCat[e.category_id] = e.method;   // how this category is usually paid
  if (e.type === 'expense' && e.category_id && e.status !== 'pending' && Number(e.amount) > 0) {   // who the last 4 were for (0 = Family)
    const l = u.forCat[e.category_id] = u.forCat[e.category_id] || []; l.push(Number(e.for_id) || 0); if (l.length > 4) l.shift();
  }
};
App.catCounts = () => { if (!usage) loadUsage(); return usage; };   // the counts (cat: the family's, catMe: this phone's person's), null until loaded
App.catUsage = () => loadUsage();   // the same, once loaded (a promise)
App.catUse = () => { const u = App.catCounts(); return !u ? {} : App.catTops && App.catTops.on() ? u.catMe : u.cat; };   // setup forms list the most used first (core/phone-cattop.js)
const loadUsage = () => {
  if (usage) return Promise.resolve(usage);
  if (!usageP) {
    const to = App.today(), from = App.addMonths(to.slice(0, 7), -2) + '-01';   // the last 3 months order the categories
    usageP = App.api.get('/api/ledger?' + App.qs({ from, to })).then(d => {
      const u = blankUsage();
      d.entries.slice().reverse().forEach(e => count(u, e));   // oldest first, so "last" ends on the newest
      usage = u; return u;
    }).catch(() => { usage = blankUsage(); return usage; });
  }
  return usageP;
};

/* ---------- one entry as a row ---------- */
/* a refund (p94): a spend with a minus amount. It keeps its category's icon, wears a REFUND tag like the SMS one, and
   shows the money that came back in green */
const isRefund = e => e.type === 'expense' && Number(e.amount) < 0;
/* where an entry came from, as a small mark: core/phone-source.js (feature 'srcmark'); none without it */
/* the name and its tags on one line (b.nm-t): an event's pill shortens with … before the name does, never vanishes */
const tagsFor = e => (isRefund(e) ? (/"k":"o"/.test(e.split || '') ? '<em class="smtag rftag" title="The others’ part of a shared-trip spend: not your spending">SHARED</em>' : '<em class="smtag rftag" title="Money back on a purchase">REFUND</em>') : '') +
  (e.event && e.type === 'expense' ? '<em class="smtag evtag" title="Part of an event">' + App.ico('paperplane') + '<i class="et">' + esc(e.event) + '</i></em>' : '');   // p97
const amtText = e => (e.type === 'income' || Number(e.amount) < 0 ? '+' : '') + App.inr(Math.abs(e.amount));   // a minus amount: a refund, or money taken out of savings
const entryName = e => e.category || e.description || typeLabel(e.type);
/* who paid, how, and from which bank sit under the amount at a fixed spot (#29), so a long note never pushes them around:
   the person's photo or initial, the way of paying as its picture, the bank in words on its colour; all 22px high */
const entryTags = e => {
  const acc = id => (App.opt.accounts || []).find(a => a.id === id), t = [];
  if (e.person_id) t.push(App.face(e.person_id, 'et-f'));
  if (e.type !== 'transfer' && e.method && e.method !== 'Cash') t.push('<span class="et-pw" title="' + esc(e.method) + '">' + App.payTag(e.method) + '</span>');
  const tag = (id, nm) => { const a = acc(id); return a ? App.acctTag(a) : nm ? '<span class="et-b">' + esc(String(nm).split(' ')[0]) + '</span>' : ''; };
  if (e.type === 'transfer') t.push(tag(e.account_id, e.account) + '<i class="et-to" aria-hidden="true">→</i>' + tag(e.to_account_id, e.to_account));
  else if (e.account_id || e.account) t.push(tag(e.account_id, e.account));
  else if (e.method === 'Cash') t.push(App.cashTag());
  return t.length ? '<span class="et">' + t.join('') + '</span>' : '';
};
/* who a spend was for, as a picture at the start of its note line (#3): their face, or a house for the whole family.
   Every spend has one; other kinds of entry have no "for". */
const forMark = e => (e.type !== 'expense' ? '' : Number(e.for_id) ? App.face(e.for_id, 'et-fm')
  : '<span class="et-fm fam" title="For the family">' + App.familyIco() + '</span>');
const subLine = (e, sub, dc) => forMark(e) + (sub.length ? '<span class="t">' + esc(sub.join(' · ')) + '</span>' : '') + (dc ? '<span class="dc4" title="Debit card">••' + esc(dc) + '</span>' : '');   // the line under the name, for App.row. dc (p104): the debit card's last 4, never cut off
const entryRow = (e, { confirm = false, due = false } = {}) => {
  const name = entryName(e), sub = [];
  if (due) sub.push('due ' + App.dm(e.date));
  if (e.type === 'loan' && e.loan) sub.push(e.loan);
  else if (e.type === 'savings' && e.savings) sub.push(e.savings);
  if (e.category && e.description && e.description.toLowerCase() !== e.category.toLowerCase()) sub.push(e.description);
  if (e.type === 'expense' && /"by":"(?!us")/.test(e.split || '')) { const sp = App.trip.spec(e); if (sp && sp.n) sub.push(sp.n + ' paid ' + App.inr(sp.t)); }
  else if (e.type === 'expense' && /"py":/.test(e.split || '')) { const sp = App.trip.spec(e); if (sp && sp.n) sub.push('With ' + sp.n + ' · ' + App.inr(sp.t) + ' in all'); }   // several paid, us too: this is what we paid   // p99: someone on a shared trip paid; this is our share
  const dc = e.card || (e.card_id && ((App.opt.debit_cards || []).find(c => c.id === e.card_id) || {}).last4);   // p104: the debit card it was paid with
  const aria = [e.type === 'expense' ? 'for ' + (e.for_person || 'the family') : '', e.person, e.method, dc ? 'card ending ' + dc : '', e.type === 'transfer' ? (e.account || '?') + ' to ' + (e.to_account || '?') : e.account].filter(Boolean).join(', ');
  const cls = e.type === 'income' || Number(e.amount) < 0 ? 'in' : e.type === 'transfer' ? 'mv' : e.type === 'savings' ? 'sav' : '';
  const pend = e.status === 'pending', unsynced = !!(SY() && SY().isPending('entries', e.id));
  return App.row({ cls: (pend ? 'pending' : '') + (unsynced ? ' sy-pend' : ''),
    attrs: 'role="button" tabindex="0" data-eid="' + e.id + '" aria-label="' + esc(name + (isRefund(e) ? ', refund ' : Number(e.amount) < 0 ? ', taken out ' : ', ') + App.inr(Math.abs(e.amount)) + (aria ? ', ' + aria : '') + (pend ? ', to confirm' : '') + (unsynced ? ', not synced yet' : '')) + '"',
    hue: App.hue(name), pic: App.iconFor(name, e.type), source: e.source, name, more: tagsFor(e), sub: subLine(e, sub, dc), amt: amtText(e), amtCls: cls,
    under: pend ? (confirm ? '<button type="button" class="ph-confirm" data-confirm="' + e.id + '">Confirm</button>' : '<span class="badge">To confirm</span>') : entryTags(e) });
};
const dayLabel = iso => { const [y, m, d] = iso.split('-').map(Number); const dt = new Date(y, m - 1, d); return (iso === App.today() ? 'Today' : DOW[dt.getDay()]) + ', ' + App.dm(iso); };

/* shared clicks on Home and Ledger: month, add, open a row, confirm */
const wire = (el, entries) => {
  const byId = id => entries.find(x => String(x.id) === String(id));
  el.addEventListener('click', async e => {
    const t = e.target;
    const ms = t.closest('[data-mshift]'); if (ms) return shiftPeriod(Number(ms.dataset.mshift));
    if (t.closest('[data-mpick]')) return openPicker();
    if (t.closest('[data-mnow]')) return setMonth(App.today().slice(0, 7));
    if (t.closest('[data-add]')) return App.quickAdd();
    const cf = t.closest('[data-confirm]');
    if (cf) {
      cf.disabled = true;
      try { await App.api.post('/api/ledger/' + cf.dataset.confirm + '/confirm', {}); App.toast('Confirmed'); App.refresh(); }
      catch (ex) { App.fail(ex); cf.disabled = false; }
      return;
    }
    const row = t.closest('[data-eid]'); if (row) { const en = byId(row.dataset.eid); if (en) App.quickAdd({ entry: en }); }
  });
  el.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-eid]')) { e.preventDefault(); e.target.click(); } });
};


/* stat-strip cards (Loans, Savings and inside each loan / savings place; owner pick 2026-12-20): figures three to a row, a thin bar under */
const statStrip = cells => '<div class="st">' + cells.map(([k, v, c]) => '<div><div class="k">' + App.esc(k) + '</div><div class="v' + (c ? ' ' + c : '') + '">' + App.esc(v) + '</div></div>').join('') + '</div>';
const statBar = (pct, cls) => '<div class="ph-bar' + (cls ? ' ' + cls : '') + '"><i style="width:' + Math.max(0, Math.min(100, Number(pct) || 0)).toFixed(1) + '%"></i></div>';
/* how much of a family loan is given back, 0–100 (0 when nothing was borrowed) */
const givenPct = (given, principal) => (principal > 0 ? Math.min(100, Math.max(0, (given || 0) / principal * 100)) : 0);
/* time left on a loan: 'This month' · '8 months' · '1 yr 11 mo' · '4 yrs'; 10 years or more in whole years ('16 yrs'),
   so it fits a third of a 360px phone */
const timeLeft = n => (n <= 0 ? 'This month' : n < 12 ? App.plural(n, 'month') : n >= 120 ? Math.round(n / 12) + ' yrs'
  : Math.floor(n / 12) + (n < 24 ? ' yr' : ' yrs') + (n % 12 ? ' ' + (n % 12) + ' mo' : ''));
/* the catch-all category of a type: Misc (or Sundry) for spends, Other income for money in; null if the family has none.
   One rule for the category tiles (App.catMisc, feature 'cattop') and the bank-text fallbacks (phone-sms*.js). */
App.catFallback = t => (App.opt.categories || []).find(c => c.type === t && c.active !== 0 && (t === 'income' ? /other income/i : /\bmisc|sundry/i).test(c.name)) || null;

/* for the screens in the other phone-*.js files */
App.ph = { statStrip, statBar, timeLeft, givenPct, DOW, FULL, I, PARTS, SY, TYPES, TYPE_WORD, addDays, amtText, blankUsage, count, curPeriod, dayLabel,
  entryName, entryRow, entryTags, forMark, isRefund, isSingle, loadUsage, monthBar, monthName, monthRange, monthsIn, noSetup, nowRow,
  openPicker, period, periodBar, pickSheet, rangeName, setMonth, setupCard, shiftPeriod, shortM, store, subLine, tagsFor, topBar,
  typeLabel, usageNow: () => usage, wire };
})();
