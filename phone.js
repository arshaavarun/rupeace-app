/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* Phone screens (under 760px wide): Home, Ledger (day feed), Loans, Savings, Cash flow, and the quick-add sheet.
   Registered with App.phonePage(); core.js uses them instead of the desktop pages when App.isPhone().
   Same /api routes as the desktop pages, all through App.api. Read-only except the ledger (add / edit / delete / confirm). */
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
const mIx = ym => Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1;
const thisYm = () => App.today().slice(0, 7);
const period = () => {
  const r = App.range('phone'), f = (r.from || App.today()).slice(0, 7), t = (r.to || r.from || App.today()).slice(0, 7);
  return { from: f, to: t < f ? f : t };
};
const monthsIn = p => mIx(p.to) - mIx(p.from) + 1;
const isSingle = p => p.from === p.to;
const setPeriod = (f, t) => { if (t < f) { const x = f; f = t; t = x; } App.saveRange('phone', { from: f + '-01', to: App.monthEnd((t || f) + '-01') }); App.refresh(); };
const monthOf = () => period().from;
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
const CHEV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>';
const TODAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/><circle cx="12" cy="15" r="1.6"/></svg>';
const monthBar = () => {
  const p = period(), single = isSingle(p), now = thisYm(), y = p.from.slice(0, 4);
  const label = single ? '<span class="mf">' + FULL[Number(p.from.slice(5, 7)) - 1] + '</span><span class="ms">' + App.MN[Number(p.from.slice(5, 7)) - 1].slice(0, 3) + '</span>' + (y !== App.today().slice(0, 4) ? '<small>' + y + '</small>' : '') : esc(rangeName(p));
  const atNow = single && p.from === now;
  return '<div class="ph-month"><button type="button" class="ph-ib" data-mshift="-1" aria-label="Earlier">' + I.left + '</button>' +
    '<button type="button" class="mb" data-mpick aria-haspopup="dialog" aria-label="' + esc((single ? monthName(p.from) : rangeName(p)) + ': pick a month or a period') + '">' + label + CHEV + '</button>' +
    '<button type="button" class="ph-ib" data-mshift="1" aria-label="Later">' + I.right + '</button>' +
    (atNow ? '' : '<button type="button" class="ph-today" data-mnow aria-label="Back to this month" title="Back to this month">' + TODAY + '</button>') + '</div>';
};
const nowRow = () => '';

/* the picker: quick periods, or tap a month (one month, or a first and last month for a range) */
const openPicker = () => {
  const p = period(), now = thisYm(), add = (ym, k) => App.addMonths(ym, k);
  const presets = [['This month', now, now], ['Last month', add(now, -1), add(now, -1)], ['Last 3 months', add(now, -2), now],
    ['Last 6 months', add(now, -5), now], ['This year', now.slice(0, 4) + '-01', now], ['Last 12 months', add(now, -11), now]];
  let year = Number(p.to.slice(0, 4)), mode = isSingle(p) ? 'one' : 'range', start = null;
  const d = App.bsheet({ title: 'Show', cls: 'menu mpk', focus: false, body:
    '<div class="mpk-quick">' + presets.map((x, k) => '<button type="button" class="pchip" data-pp="' + k + '" aria-pressed="' + (p.from === x[1] && p.to === x[2]) + '">' + x[0] + '</button>').join('') + '</div>' +
    '<div class="tseg" role="radiogroup" aria-label="Pick"><button type="button" role="radio" data-pm-mode="one">One month</button><button type="button" role="radio" data-pm-mode="range">From – to</button></div>' +
    '<div class="mpk-year"><button type="button" class="ph-ib" data-py="-1" aria-label="Previous year">' + I.left + '</button><b data-yl></b><button type="button" class="ph-ib" data-py="1" aria-label="Next year">' + I.right + '</button></div>' +
    '<div class="mpk-grid" data-grid></div><p class="mpk-hint" data-hint></p>' });
  const draw = () => {
    d.querySelectorAll('[data-pm-mode]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.pmMode === mode)));
    d.querySelector('[data-yl]').textContent = year;
    const sel = ym => (start ? ym === start : mIx(ym) >= mIx(p.from) && mIx(ym) <= mIx(p.to));
    d.querySelector('[data-grid]').innerHTML = App.MN.map((m, k) => {
      const ym = year + '-' + String(k + 1).padStart(2, '0');
      return '<button type="button" data-ym="' + ym + '" class="' + [sel(ym) ? 'sel' : '', ym === now ? 'now' : '', ym > now ? 'future' : '', !start && sel(ym) && ym === p.from ? 'first' : '', !start && sel(ym) && ym === p.to ? 'last' : ''].join(' ') + '">' + m + '</button>';
    }).join('');
    d.querySelector('[data-hint]').textContent = mode === 'one' ? 'Tap a month to open it.' : start ? 'Now tap the last month.' : 'Tap the first month, then the last.';
  };
  d.addEventListener('click', e => {
    const q = e.target.closest('[data-pp]'); if (q) { const x = presets[Number(q.dataset.pp)]; d.close2(); return setPeriod(x[1], x[2]); }
    const md = e.target.closest('[data-pm-mode]'); if (md) { mode = md.dataset.pmMode; start = null; return draw(); }
    const yy = e.target.closest('[data-py]'); if (yy) { year += Number(yy.dataset.py); return draw(); }
    const b = e.target.closest('[data-ym]'); if (!b) return;
    const ym = b.dataset.ym;
    if (mode === 'one') { d.close2(); return setPeriod(ym, ym); }
    if (!start) { start = ym; return draw(); }
    d.close2(); setPeriod(start, ym);
  });
  draw();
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
  return addMenu(id ? 'This loan' : 'Loans', [
    { icon: App.ico('money'), label: 'Record a payment', sub: 'An EMI, interest, or money given back', run: pay },
    id ? null : { icon: App.ico('family'), label: 'Borrowed money', sub: 'From family or a friend: no interest, no EMIs', run: () => ADD().borrow && ADD().borrow() },
    id ? null : { icon: App.ico('bank'), label: 'New loan', sub: 'Home, car, personal, gold: amount, rate, tenure, interest only or EMI', run: () => ADD().loan && ADD().loan() },
    { icon: App.ico('percent'), label: 'Rate change', sub: 'The bank changed the interest rate from a date', run: () => ADD().rate && ADD().rate(id) },
  ].filter(Boolean));
};
const savingsMenu = id => addMenu(id ? 'This savings place' : 'Savings', [
  { icon: App.ico('money'), label: 'Add money', sub: 'Money you put into a SIP, PPF, FD and so on', run: () => { if (!needSetup()) App.quickAdd({ preset: id ? { type: 'savings', savings_id: id } : { type: 'savings' } }); } },
  id ? null : { icon: App.ico('piggy'), label: 'New place', sub: 'A mutual fund, PPF, EPF, NPS, FD, gold…', run: () => ADD().place && ADD().place() },
  { icon: App.ico('chart'), label: 'Update value', sub: 'What it is worth now, from its statement', run: () => ADD().value && ADD().value(id) },
].filter(Boolean));
const worthMenu = () => addMenu('Worth', [
  { icon: App.ico('money'), label: 'Loan payment', sub: 'An EMI, interest, a prepayment or charges you paid', run: () => { if (!needSetup()) App.quickAdd({ preset: { type: 'loan' } }); } },
  { icon: App.ico('piggy'), label: 'Money into savings', sub: 'A SIP, PPF, FD or anything you put away', run: () => { if (!needSetup()) App.quickAdd({ preset: { type: 'savings' } }); } },
  { icon: App.ico('bank'), label: 'New loan', sub: 'Home, car, personal, gold: interest only or EMI', run: () => ADD().loan && ADD().loan() },
  { icon: App.ico('trend'), label: 'New savings place', sub: 'A mutual fund, PPF, EPF, NPS, FD, gold…', run: () => ADD().place && ADD().place() },
  { icon: App.ico('chart'), label: 'Update a value', sub: 'What a savings place is worth now', run: () => ADD().value && ADD().value() },
]);
/* Ahead (the last button in the bar): a small chooser above the bar, Loans · Savings · Recurring / Planned · One-offs */
const AHEAD_ICO = { events: 'paperplane', bombs: 'bomb' };
const aheadPick = async () => {
  const open = document.querySelector('dialog.ahead-pick' + App.OPEN.slice(6)); if (open) { open.close2(); return; }
  const other = document.querySelector('dialog.docked' + App.OPEN.slice(6));   // the + menu (or another) is up: it goes first, never two stacked
  if (other) { other.close2(); await new Promise(r => setTimeout(r, 200)); }
  const tile = (go, ic, hue, title, sub) => '<button type="button" class="ap-t" data-go="' + go + '"><span class="ap-i" style="--h:' + hue + '">' + App.ico(ic) + '</span><b>' + title + '</b><span class="ap-s">' + sub + '</span></button>';
  App.markTab('ahead', true);                                          // Ahead lights up while its chooser is open
  const d = App.bsheet({ title: 'Ahead', cls: 'menu ahead-pick', focus: false, dock: true, onClose: () => App.markTab(null, true), body: '<div class="ap-row" data-ap>' +
    tile('#/loans', 'bank', '#dd7272', 'Loans', '…') + tile('#/savings', 'piggy', '#3fb58a', 'Savings', '…') + tile('#/settings?s=recurring', 'repeat', '#9a7fd8', 'Recurring', '…') +
    tile('#/events', AHEAD_ICO.events, '#e0a24f', 'Events', '…') + tile('#/bombs', AHEAD_ICO.bombs, '#3aaea3', 'Bombs', '…') + '</div>' });
  d.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) { location.hash = b.dataset.go; d.close2(); } });
  if (App.guide && App.guide.first) App.guide.first('ahead');           // the first time: what each of the five is
  try {
    const cur = App.today().slice(0, 7);
    const [ln, sv, pl, rc, ev] = await Promise.all([App.api.get('/api/loans'), App.api.get('/api/savings'), App.api.get('/api/setup/planned_items').catch(() => ({ rows: [] })), App.api.get('/api/setup/recurring').catch(() => ({ rows: [] })), App.api.get('/api/events').catch(() => ({ events: [] }))]);
    const loans = (ln.loans || []).filter(l => l.active !== 0 && l.status !== 'closed'), places = (sv.places || []).filter(p => p.active !== 0);
    const ones = (pl.rows || []).filter(o => o.month >= cur).sort((a, b) => (a.month + String(a.day || 1).padStart(2, '0') < b.month + String(b.day || 1).padStart(2, '0') ? -1 : 1));
    const evs = (ev.events || []).filter(e => e.state !== 'done'), evNow = evs[0];
    const dm = o => (o.day ? Number(o.day) + ' ' : '') + App.MN[Number(o.month.slice(5, 7)) - 1].slice(0, 3);
    const recs = (rc.rows || []).filter(r => r.active !== 0);
    const nxt = App.nextDue ? recs.map(r => ({ r, d: App.nextDue(r) })).filter(x => x.d).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0))[0] : null;
    const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
    const dmy = d => Number(d.slice(8, 10)) + ' ' + App.MN[Number(d.slice(5, 7)) - 1].slice(0, 3);
    // two clean lines under each title (#28: "2 · ₹6.08L / left" broke in odd places)
    const subs = [loans.length ? [App.money((ln.family && ln.family.outstanding) || 0) + ' left', plural(loans.length, 'loan')] : ['None yet'],
      places.length ? [App.money((sv.totals && sv.totals.value_now) || 0), plural(places.length, 'place')] : ['None yet'],
      nxt ? ['Next: ' + nxt.r.name, dmy(nxt.d)] : recs.length ? [recs.length + ' set'] : ['None yet'],
      evNow ? [evNow.name, evNow.over > 0.5 ? App.money(evNow.over) + ' over' : App.money(evNow.left) + ' left'] : ['None yet'],
      ones.length ? [ones[0].description || 'Next', dm(ones[0])] : ['None yet']];
    d.querySelectorAll('.ap-s').forEach((s, i) => { s.innerHTML = subs[i].map(x => '<span>' + esc(x) + '</span>').join(''); });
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
  if (!App.opt || (App.setupActive ? App.setupActive() : noSetup())) { location.hash = '#/welcome'; return; }
  const h = location.hash, p = h.replace(/^#\/?/, '').split('?')[0];
  const s = p === 'settings' ? (h.match(/[?&]s=([a-z_]+)/) || [])[1] : null, id = Number((h.match(/[?&]id=(\d+)/) || [])[1]) || null;
  const own = document.querySelector('main [data-pageplus], [data-pageplus]');      // the page's own add (hidden)
  if (p === 'worth') worthMenu();
  else if (p === 'loans' || s === 'loans') loanMenu();
  else if (s === 'loan' && id) loanMenu(id);
  else if (p === 'savings' || s === 'savings') savingsMenu();
  else if (s === 'place' && id) savingsMenu(id);
  else if (own) own.click();
  else if (p === 'planned' || p === 'bombs') { if (ADD().bomb) ADD().bomb(); }
  else if (p === 'events') { if (ADD().event) ADD().event(); }
  else addPick();
});

/* + on Home and Activity: "What are you adding?" above the bar, in Ahead's tiles (#6, preview p90 B): Expense, Refund
   (p94) and Income on top, Savings, Loan and Transfer below, each with a few words on what it is. */
const TYPE_WORD = { expense: 'expense', income: 'income', savings: 'savings', loan: 'loan payment', transfer: 'transfer' };
const addPick = async () => {
  const tile = (t, ic, hue, title, sub) => '<button type="button" class="ap-t" data-addtype="' + t + '" aria-label="' + esc(title + ': ' + sub) + '"><span class="ap-i" style="--h:' + hue + '">' + App.ico(ic) + '</span><b>' + title + '</b><span class="ap-s"><span>' + sub + '</span></span></button>';
  const d = App.bsheet({ title: 'What are you adding?', cls: 'menu add-pick', focus: false, dock: true, body:
    '<div class="ap-row">' + tile('expense', 'down', '#dd7272', 'Expense', 'Money spent') + tile('refund', 'back', '#36b3a8', 'Refund', 'Money back') + tile('income', 'up', '#3fb58a', 'Income', 'Money in') + '</div>' +
    '<div class="ap-row ad-2">' + tile('savings', 'piggy', '#4e9fd1', 'Savings', 'SIP, PPF, FD') + tile('loan', 'bank', '#e0a24f', 'Loan', 'EMI, interest') + tile('transfer', 'repeat', '#9a7fd8', 'Transfer', 'Bank to bank') + '</div>' });
  const go = preset => { d.close2(); setTimeout(() => App.quickAdd(preset.type === 'refund' ? { refund: true } : { preset }), 140); };
  if (App.guide && App.guide.first) App.guide.first('add');             // the first time: what each kind of entry is
  d.addEventListener('click', e => { const t = e.target.closest('[data-addtype]'); if (t) return go({ type: t.dataset.addtype }); });
};

/* ---------- Home: your money now. Each account and card as a small bank card, four a page, slide for more. A card
   shows its balance (a credit card: what is due and how much of the limit is used) and its last entry; tapping one
   opens Activity with only that account's entries. Cash first, then bank accounts, wallets and credit cards, each A–Z. ---------- */
App.showAccountEntries = id => { ledgerF = FL0(); ledgerF.acct = [Number(id)]; ledgerFCard = true; if (/^#\/ledger/.test(location.hash)) App.refresh(); else location.hash = '#/ledger'; };   // a wallet card: Activity filtered to it
document.addEventListener('click', e => { const l = e.target.closest('a[href="#/ledger"]'); if (l && ledgerFCard) { ledgerF = FL0(); ledgerFCard = false; if (/^#\/ledger/.test(location.hash)) setTimeout(() => App.refresh(), 0); } }, true);   // the Activity tab after a wallet card: everything   // the Activity tab: everything   // also from the month close-off
const KIND_WORD = { bank: 'Bank', card: 'Card', cash: 'Cash', wallet: 'Wallet' };
const BANK_HUES = ['#2f6db0', '#5b4bb7', '#3d5fc4', '#7a4fb8', '#2a7fa8'];   // banks: blues and purples (red is for cards, green for cash)
const walletCard = (bal, ents, bills) => {
  const accts = (bal || []).filter(a => a.active !== 0 || Math.abs(a.balance) > 0.5);
  if (!accts.length) return '';
  const last = {};
  ents.filter(e => e.status === 'done').forEach(e => { [e.account_id, e.to_account_id].forEach(id => { if (id && (!last[id] || e.date > last[id].date || (e.date === last[id].date && e.id > last[id].id))) last[id] = e; }); });
  const az = (x, y) => x.name.localeCompare(y.name, 'en', { sensitivity: 'base' });
  const RANK = { cash: 0, bank: 1, wallet: 2, card: 3 };             // cash, then banks, then wallets, then credit cards; each A–Z
  const order = accts.slice().sort((x, y) => ((RANK[x.kind] ?? 2.5) - (RANK[y.kind] ?? 2.5)) || az(x, y));
  const cash = accts.filter(a => a.kind !== 'card').reduce((t, a) => t + a.balance, 0);
  const due = accts.filter(a => a.kind === 'card' && a.balance < 0).reduce((t, a) => t - a.balance, 0);
  const today = App.today(), yest = addDays(today, -1);
  const when = d => (d === today ? 'today' : d === yest ? 'yesterday' : dayLabel(d).replace(/^\w+, /, ''));
  const billOf = {}; (bills || []).filter(b => b.left > 0.5).forEach(b => { billOf[b.account_id] = b; });   // a card's bill still to pay
  const dm = d => Number(d.slice(8)) + ' ' + App.MN[Number(d.slice(5, 7)) - 1].slice(0, 3);
  const card = a => {
    const isCard = a.kind === 'card', hue = isCard ? '#c0504f' : a.kind === 'cash' ? '#2f8f6b' : a.kind === 'wallet' ? '#2b8a9a' : BANK_HUES[[...a.name].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % BANK_HUES.length];
    const lk = App.cardLook ? App.cardLook(a) : null;                 // the bank's / card's own look (#16)
    const owe = isCard && a.balance < 0 ? -a.balance : 0;
    const val = isCard ? (owe ? App.inr(owe) + ' due' : a.balance > 0.5 ? App.inr(a.balance) + ' credit' : 'Nothing due') : App.inr(a.balance);
    const l = last[a.id], used = isCard && a.credit_limit > 0 ? Math.round(owe / a.credit_limit * 100) : null;
    const bill = isCard ? billOf[a.id] : null, late = bill && bill.due < today;
    const foot = bill ? (late ? App.inr(bill.left) + ' late since ' + dm(bill.due) : 'Pay ' + (Math.abs(bill.left - owe) > 1 ? App.inr(bill.left) + ' ' : '') + 'by ' + dm(bill.due))
      : used !== null ? used + '% of ' + App.money(a.credit_limit) + ' used' : l ? (isRefund(l) ? '+' + App.inr(-l.amount) : App.inr(l.amount)) + ((l.category || l.description) ? ' ' + (l.category || l.description) : '') + (isRefund(l) ? ' refund' : '') + ', ' + when(l.date) : 'Nothing yet' + (App.MN[Number(String(curPeriod()).slice(5, 7)) - 1] ? ' in ' + App.MN[Number(String(curPeriod()).slice(5, 7)) - 1].slice(0, 3) : '');
    const top = lk && lk.bankShort ? lk.bankShort : (KIND_WORD[a.kind] || 'Account') + (a.last4 ? ' ••' + a.last4 : '');
    const nm = lk && lk.card ? lk.card + (a.last4 ? ' ••' + a.last4 : '') : a.name + (lk && lk.bankShort && isCard && a.last4 ? ' ••' + a.last4 : '');
    return '<button type="button" class="wl-card' + (lk ? ' lk' : '') + (lk && lk.light ? ' lt' : '') + (lk && lk.edge ? ' edge' : '') + '" data-wacct="' + a.id + '" style="--c:' + hue + ';' + (lk ? App.cardStyle(lk) : '') + '" aria-label="' + esc(a.name + ', ' + val) + '">' +
      '<span class="k">' + esc(top) + '</span>' + (lk && lk.net ? '<i class="nw">' + esc(lk.net) + '</i>' : a.kind === 'cash' ? '' : isCard ? '<span class="chip" aria-hidden="true"></span>'
        : '<span class="kico">' + App.ico(a.kind === 'wallet' ? 'wallet' : 'bank') + '</span>') +   // the chip is for cards only; a bank account or wallet gets a plain outline icon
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
let pieView = store.get('rp.pieView3') || 'cat';
if (!PIE_VIEWS.some(v => v[0] === pieView)) pieView = 'cat';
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
const pieCard = (ents, ym) => {
  const spent = ents.filter(e => e.type === 'expense' && e.status === 'done');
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
  return { html: '<article class="ph-card hp-card" data-pie><div class="hd"><div><h3>Spending in ' + esc(monthName(ym)) + '</h3><small>Tap one to see its entries</small></div></div>' + seg + body + '</article>', sl };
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
  return '<div class="ph-row sl-row' + (pend ? ' pending' : '') + '" role="button" tabindex="0" data-eid="' + e.id + '" aria-label="' + esc(dd + ' ' + App.MN[m - 1] + ', ' + name + ', ' + App.inr(e.amount)) + '">' +
    '<span class="sl-d"><b>' + dd + '</b><small>' + DOW[new Date(y, m - 1, dd).getDay()] + '</small></span>' +
    '<span class="nm"><b>' + esc(name) + tagsFor(e) + '</b>' + (view === 'for' && !sub.length ? '' : view === 'for' ? '<span>' + esc(sub.join(' · ')) + '</span>' : subLine(e, sub)) + '</span>' +
    '<span class="am"><span class="amt' + (isRefund(e) ? ' in' : '') + '">' + amtText(e) + '</span>' + (pend ? '<span class="badge">To confirm</span>' : '') + '</span></div>';
};
const showSlice = (s, ym, view = 'cat') => {
  const rows = s.rows.slice().sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  const by = new Map(); rows.forEach(e => { const k = e.person || 'Not set'; by.set(k, (by.get(k) || 0) + e.amount); });
  const chips = (view !== 'by' && by.size > 1 ? [...by].sort((a, b) => b[1] - a[1]).map(([p, v]) => '<span><b>' + esc(p) + '</b> ' + App.money(v) + '</span>') : [])
    .concat(['<span>' + rows.length + ' entr' + (rows.length === 1 ? 'y' : 'ies') + (rows.length > 1 ? ' · avg ' + App.money(s.value / rows.length) : '') + '</span>']);
  const d = App.bsheet({ title: s.label + ' · ' + App.inr(s.value), cls: 'menu', focus: false,
    body: '<div class="sl-strip">' + chips.join('') + '</div><div class="ph-list">' + rows.map(e => sliceRow(e, view)).join('') + '</div>' });
  d.addEventListener('click', e => { const r = e.target.closest('[data-eid]'); if (r) { const en = s.rows.find(x => String(x.id) === r.dataset.eid); d.close2(); if (en) App.quickAdd({ entry: en }); } });
};
const setupCard = '<div class="ph-card ph-empty">Set up your family and accounts first.<br><a class="btn primary" href="#/welcome">Start setup</a></div>';

/* ---------- usage: which categories / methods / accounts get used most (orders the chips) ---------- */
let usage = null, usageP = null;
const blankUsage = () => ({ cat: {}, meth: {}, lastMeth: {}, lastAcct: {}, forCat: {}, methCat: {}, acctMeth: {}, notes: {} });
/* how things are usually paid is remembered per person (this phone's person), not for the whole family */
const mine = e => { const m = App.me(); return !m || !e.person_id || Number(e.person_id) === Number(m.id); };
const count = (u, e) => {
  if (e.category_id) u.cat[e.category_id] = (u.cat[e.category_id] || 0) + 1;
  if (!mine(e)) return;
  if (e.method) { const k = e.type + '|' + e.method; u.meth[k] = (u.meth[k] || 0) + 1; u.lastMeth[e.type] = e.method; }
  if (e.method && e.account_id) { u.lastAcct[e.method] = e.account_id; const m = u.acctMeth[e.method] = u.acctMeth[e.method] || {}; m[e.account_id] = (m[e.account_id] || 0) + 1; }   // UPI mostly from HDFC
  if (e.method && e.category_id) u.methCat[e.category_id] = e.method;   // how this category is usually paid
  if (e.type === 'expense' && e.category_id && e.status !== 'pending' && Number(e.amount) > 0) {   // who the last 4 were for (0 = Family)
    const l = u.forCat[e.category_id] = u.forCat[e.category_id] || []; l.push(Number(e.for_id) || 0); if (l.length > 4) l.shift();
  }
};
App.catUse = () => { if (!usage) loadUsage(); return usage ? usage.cat : {}; };   // how often each category was used (setup forms list the most used first)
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
const tagsFor = e => (isRefund(e) ? (/"k":"o"/.test(e.split || '') ? '<em class="smtag rftag" title="The others’ part of a shared-trip spend: not your spending">SHARED</em>' : '<em class="smtag rftag" title="Money back on a purchase">REFUND</em>') : '') + (e.source === 'sms' ? '<em class="smtag" title="From a bank text">SMS</em>' : '') +
  (e.event && e.type === 'expense' ? '<em class="smtag evtag" title="Part of an event">' + App.ico('paperplane') + esc(e.event) + '</em>' : '');   // p97
const amtText = e => (e.type === 'income' || isRefund(e) ? '+' : '') + App.inr(Math.abs(e.amount));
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
  : '<span class="et-fm fam" title="For the family">' + App.ico('home') + '</span>');
const subLine = (e, sub) => { const m = forMark(e); return m || sub.length ? '<span class="nm-s">' + m + (sub.length ? '<span class="t">' + esc(sub.join(' · ')) + '</span>' : '') + '</span>' : ''; };
const entryRow = (e, { confirm = false, due = false } = {}) => {
  const name = entryName(e), sub = [];
  if (due) sub.push('due ' + Number(e.date.slice(8)) + ' ' + App.MN[Number(e.date.slice(5, 7)) - 1]);
  if (e.type === 'loan' && e.loan) sub.push(e.loan);
  else if (e.type === 'savings' && e.savings) sub.push(e.savings);
  if (e.category && e.description && e.description.toLowerCase() !== e.category.toLowerCase()) sub.push(e.description);
  if (e.type === 'expense' && /"by":"(?!us")/.test(e.split || '')) { const sp = App.trip.spec(e); if (sp && sp.n) sub.push(sp.n + ' paid ' + App.inr(sp.t)); }   // p99: someone on a shared trip paid; this is our share
  const aria = [e.type === 'expense' ? 'for ' + (e.for_person || 'the family') : '', e.person, e.method, e.type === 'transfer' ? (e.account || '?') + ' to ' + (e.to_account || '?') : e.account].filter(Boolean).join(', ');
  const cls = e.type === 'income' || isRefund(e) ? 'in' : e.type === 'transfer' ? 'mv' : e.type === 'savings' ? 'sav' : '';
  const pend = e.status === 'pending', unsynced = !!(SY() && SY().isPending('entries', e.id));
  return '<div class="ph-row' + (pend ? ' pending' : '') + (unsynced ? ' sy-pend' : '') + '" role="button" tabindex="0" data-eid="' + e.id + '" aria-label="' + esc(name + (isRefund(e) ? ', refund ' : ', ') + App.inr(Math.abs(e.amount)) + (aria ? ', ' + aria : '') + (pend ? ', to confirm' : '') + (unsynced ? ', not synced yet' : '')) + '">' +
    '<span class="ic" style="--h:' + App.hue(name) + '">' + App.iconFor(name, e.type) + '</span>' +
    '<span class="nm"><b>' + esc(name) + tagsFor(e) + '</b>' + subLine(e, sub) + '</span>' +
    '<span class="am"><span class="amt ' + cls + '">' + amtText(e) + '</span>' +
    (pend ? (confirm ? '<button type="button" class="ph-confirm" data-confirm="' + e.id + '">Confirm</button>' : '<span class="badge">To confirm</span>') : entryTags(e)) + '</span></div>';
};
const dayLabel = iso => { const [y, m, d] = iso.split('-').map(Number); const dt = new Date(y, m - 1, d); return (iso === App.today() ? 'Today' : DOW[dt.getDay()]) + ', ' + d + ' ' + App.MN[m - 1]; };

/* shared clicks on Home and Ledger: month, add, open a row, confirm */
const wire = (el, entries) => {
  const byId = id => entries.find(x => String(x.id) === String(id));
  el.addEventListener('click', async e => {
    const t = e.target;
    const ms = t.closest('[data-mshift]'); if (ms) return shiftPeriod(Number(ms.dataset.mshift));
    if (t.closest('[data-mpick]')) return openPicker();
    if (t.closest('[data-mnow]')) return setMonth(App.today().slice(0, 7));
    if (t.closest('[data-add]')) return App.quickAdd();
    const qc = t.closest('[data-qcat]'); if (qc) return App.quickAdd({ preset: { type: 'expense', category_id: Number(qc.dataset.qcat) } });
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

/* Home for a period of several months: where the money went */
const nmOf = ym => (ym && typeof ym === 'object' ? monthsIn(ym) : 1);
const wirePie = (el, ents, pie, ym) => {
  const host = el.querySelector('[data-pie]'); if (!host) return;
  host.addEventListener('click', e => {
    const v = e.target.closest('[data-pview]');
    if (v) { if (v.dataset.pview !== pieView) { pieView = v.dataset.pview; store.set('rp.pieView3', pieView); App.refresh(); } return; }
    const pk = e.target.closest('[data-plk]'); if (pk) { const r = planRows(ents, nmOf(ym))[Number(pk.dataset.plk)]; if (r) showSlice({ label: r.name, value: r.spent, rows: r.rows }, ym, 'cat'); return; }
    const k = e.target.closest('[data-pk]'); if (k && pie.sl[Number(k.dataset.pk)]) showSlice(pie.sl[Number(k.dataset.pk)], ym, pie.sl[Number(k.dataset.pk)].other ? 'other' : pieView);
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
  return '<article class="ph-card pb-card"><div class="hd"><div><h3>Month by month</h3><small>Tap a month to open it</small></div>' +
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
      '<div class="trio"><div>Money in<b>' + App.money(t.income) + '</b></div><div>Saved<b>' + App.money(t.savings) + '</b></div><div>Loans paid<b>' + App.money(t.loan) + '</b></div></div></section>' +
    barsCard(P, done) + pie.html +
    '<section><div class="ph-cap"><span>Biggest spends</span><a href="#/ledger">See all</a></div>' +
      (big.length ? '<div class="ph-list">' + big.map(e => entryRow(e)).join('') + '</div>' : '<div class="ph-empty">Nothing spent in ' + esc(rangeName(P)) + '.</div>') + '</section>';
  wire(el, ents);
  wirePie(el, ents, pie, P);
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
     bills: rows to confirm (repeats, Bombs) plus Bombs planned this month with no row yet;
     EMIs: each loan's next payment if it falls this month (or is late), or its row to confirm when bigger;
     savings: each savings place's monthly target less what went into that place this month, or its rows to confirm.
   Each loan and savings place is checked on its own, so a SIP never stands in for a chit's target.
   Events add nothing of their own: what is spent on them is in Spent. */
const names = (list, max) => { const u = []; list.forEach(n => { n = String(n || '').trim(); if (n && u.indexOf(n) < 0) u.push(n); }); return u.slice(0, max || 3).join(', ') + (u.length > (max || 3) ? '…' : ''); };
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
  const billRows = of(pend, 'expense');
  // EMIs still to come: per loan
  const loanDue = [];
  ((loans && loans.loans) || []).filter(l => l.active !== 0 && l.status !== 'closed').forEach(l => {
    const nd = l.next_due && l.next_due.date && l.next_due.date <= monthEnd ? l.next_due.amount : 0;
    const rows = sum(of(pend, 'loan').filter(e => e.loan_id === l.id));
    const v = Math.max(nd, rows); if (v > 0.5) loanDue.push({ label: l.name, amount: v });
  });
  of(pend, 'loan').filter(e => !e.loan_id).forEach(e => loanDue.push({ label: e.description || 'Loan payment', amount: e.amount }));
  // savings still to put in: per place
  const savDue = [];
  ((places && places.rows) || []).filter(p => p.active !== 0).forEach(p => {
    const left = Math.max(0, (p.monthly_target || 0) - sum(of(done, 'savings').filter(e => e.savings_id === p.id)));
    const rows = sum(of(pend, 'savings').filter(e => e.savings_id === p.id));
    const v = Math.max(left, rows); if (v > 0.5) savDue.push({ label: p.name, amount: v });
  });
  of(pend, 'savings').filter(e => !e.savings_id).forEach(e => savDue.push({ label: e.description || 'Savings', amount: e.amount }));
  const sp0 = sum(of(done, 'expense'));                              // refunds (p94) that outweigh the spending count as money in
  const x = {
    income: sum(of(done, 'income')) + Math.max(0, -sp0), spent: Math.max(0, sp0), emiPaid: sum(of(done, 'loan')), saved: sum(of(done, 'savings')),
    inNames: names(of(done, 'income').map(e => e.description || e.category)), spentNames: names(of(done, 'expense').map(e => e.category || e.description)),
    emiNames: names(of(done, 'loan').map(e => e.loan || e.description)), savedNames: names(of(done, 'savings').map(e => e.savings || e.description)),
    toCome: sum(of(pend, 'income')), toComeNames: names(of(pend, 'income').map(e => e.description || e.category)),
    bills: sum(billRows) + sum(bombs), billNames: names(billRows.map(e => e.description || e.category).concat(bombs.map(b => b.label))),
    emis: sum(loanDue), emiDueNames: names(loanDue.map(l => l.label)),
    savings: sum(savDue), savDueNames: names(savDue.map(l => l.label)),
  };
  x.now = x.income - x.spent - x.emiPaid - x.saved;
  x.due = x.bills + x.emis + x.savings;
  x.end = x.now + x.toCome - x.due;
  return x;
};
const showSafe = (x, days) => {
  if (App.guide) App.guide.mark('safe');
  const line = (k, v, sign, sub, cls) => {
    const sg = v < 0 ? '− ' : sign || '', tint = cls || Math.abs(v) < 0.005 ? '' : sg[0] === '+' ? ' up' : sg[0] === '−' ? ' down' : '';   // money in green, money out red; totals keep their own colour
    return '<div class="ph-row hm-why' + (cls ? ' ' + cls : '') + '"><span class="nm"><b>' + k + '</b>' + (sub ? '<span>' + esc(sub) + '</span>' : '') + '</span><span class="am"><span class="amt' + tint + '">' + sg + App.inr(Math.round(Math.abs(v))) + '</span></span></div>';
  };
  const sec = t => '<div class="hm-sec">' + t + '</div>';
  App.bsheet({ title: 'How it is worked out', cls: 'menu', focus: false, body:
    '<div class="ph-list">' + sec('So far this month') +
    line('Money in', x.income, x.income > 0.004 ? '+ ' : '', x.inNames) +
    line('Spent', x.spent, '− ', x.spentNames) +
    (x.emiPaid ? line('EMIs paid', x.emiPaid, '− ', x.emiNames) : '') +
    (x.saved ? line('Savings put in', x.saved, '− ', x.savedNames) : '') +
    line('Left now', x.now, '', '', 'tot') +
    sec('Still to come this month') +
    (x.toCome ? line('Income to confirm', x.toCome, '+ ', x.toComeNames) : '') +
    (x.bills ? line('Bills not paid yet', x.bills, '− ', x.billNames) : '') +
    (x.emis ? line('EMIs not paid yet', x.emis, '− ', x.emiDueNames) : '') +
    (x.savings ? line('Savings not put in yet', x.savings, '− ', x.savDueNames) : '') +
    (x.toCome || x.due ? '' : line('Nothing else due', 0, '', '', '')) +
    line('At month end', x.end, '', x.end > 0 ? App.inr(Math.round(x.end / days)) + ' a day for the ' + days + ' day' + (days > 1 ? 's' : '') + ' left' : 'More is due than is left this month', 'tot pj') + '</div>' +
    '<p class="hint">Targets: each savings place’s monthly target (Ahead › Savings). Bills and EMIs come from repeats, Bombs and loans.</p>' });
};

/* coming up: rows to confirm dated up to a week ahead (late ones first), plus loan payments due with no row yet */
const addDays = (iso, n) => App.ymd(new Date(new Date(iso + 'T00:00:00').getTime() + n * 864e5));

/* the other person's latest entries (last 2 days) */
const tsOf = s => { const t = String(s || ''); if (!t) return 0; return Date.parse(t.replace(' ', 'T') + (/[zZ]$|[+-]\d\d:?\d\d$/.test(t) ? '' : 'Z')) || 0; };
const ago = ms => { const m = Math.max(1, Math.round((Date.now() - ms) / 60000)); return m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + 'h ago' : Math.round(m / 1440) + 'd ago'; };
const feedCard = ents => {
  const me = App.me(); if (!me) return '';
  const since = Date.now() - 2 * 864e5;
  const rows = ents.filter(e => e.person_id && e.person_id !== me.id && e.source !== 'recurring' && tsOf(e.created_at) > since)
    .sort((a, b) => tsOf(b.created_at) - tsOf(a.created_at)).slice(0, 3);
  if (!rows.length) return '';
  return '<div class="hm-feed">' + rows.map(e => '<div class="hm-fd" role="button" tabindex="0" data-eid="' + e.id + '"><span class="av" style="--h:' + App.hue(e.person) + '">' + esc(String(e.person || '?').charAt(0).toUpperCase()) + App.photoOf(e.person_id) + '</span>' +
    '<span class="tx"><b>' + esc(e.person) + '</b> added ' + App.inr(e.amount) + ' ' + esc(entryName(e)) + '</span><span class="tm">' + ago(tsOf(e.created_at)) + '</span></div>').join('') + '</div>';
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
  if (!rows.length) return '<div class="hp-empty"><span class="pc-ring"></span><span>No spending in ' + esc(monthName(ym)) + ' yet, and no monthly budgets. Set them in Settings → Categories.</span></div>';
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
    if (App.setupActive && App.setupActive()) { setTimeout(() => location.replace('#/welcome'), 0); return; }   // setup is not finished
    const P0 = period();
    if (!noSetup() && !isSingle(P0)) return homePeriod(el, P0);
    const ym = P0.from, cur = isSingle(P0) && ym === App.today().slice(0, 7);
    el.className = 'ph ph-home';
    const [data, plan, loans, ones, ahead, places] = await Promise.all([
      App.api.get('/api/ledger?' + App.qs(monthRange())),
      cur ? App.api.get('/api/plan').catch(() => null) : null,
      cur ? App.api.get('/api/loans').catch(() => null) : null,
      cur ? App.api.get('/api/setup/planned_items').catch(() => null) : null,
      cur ? App.api.get('/api/projection').catch(() => null) : null,
      cur ? App.api.get('/api/setup/savings_places').catch(() => null) : null,
    ]);
    const t = data.totals, ents = data.entries, done = ents.filter(e => e.status === 'done');
    const P = cur && plan ? (plan.months || []).find(m => m.when === 'now') : null;
    const days = Number(App.monthEnd(ym + '-01').slice(8)) - Number(App.today().slice(8)) + 1;
    const monthEnd = App.monthEnd(ym + '-01');
    const x = cur ? monthSum(ents, ((ones && ones.rows) || []).filter(o => o.month === ym && o.type !== 'income'), loans, places, ym, data.skipped) : null;
    const pie = pieCard(ents, ym);
    const sgn = v => (v < 0 ? '− ' : '') + App.inr(Math.round(Math.abs(v)));
    const hero = cur
      ? '<section class="ph-hero hm-safe" data-safe role="button" tabindex="0" aria-label="Left now ' + sgn(x.now) + ', at month end ' + sgn(x.end) + '. How it is worked out"><div class="lbl"><span>This month · ' + days + ' day' + (days > 1 ? 's' : '') + ' left</span><span>How? ›</span></div>' +
        '<div class="hm-two"><div' + (x.now < 0 ? ' class="neg"' : '') + '><span>Left now</span><b' + (x.now < 0 ? ' class="neg"' : '') + '>' + sgn(x.now) + '</b><small>in − out so far</small></div>' +
        '<div class="on' + (x.end < 0 ? ' neg' : '') + '"><span>At month end</span><b' + (x.end < 0 ? ' class="neg"' : '') + '>' + sgn(x.end) + '</b><small>' + (x.due || x.toCome ? (x.due ? 'after ' + App.inr(Math.round(x.due)) + ' still due' : 'with ' + App.inr(Math.round(x.toCome)) + ' to come') : 'nothing else due') + '</small></div></div>' +
        (P && P.spending_plan > 0 ? '<div class="ph-bar hm-bar' + (x.spent > P.spending_plan ? ' over' : '') + '"><i style="width:' + Math.min(100, x.spent / P.spending_plan * 100).toFixed(1) + '%"></i></div><div class="hm-sub"><span>Spent ' + App.inr(x.spent) + '</span><span>Budget ' + App.inr(P.spending_plan) + '</span></div>' : '') + '</section>'
      : '<section class="ph-hero" aria-label="' + esc(monthName(ym)) + '"><div class="lbl"><span>Left in ' + esc(monthName(ym)) + '</span></div>' +
        '<div class="big' + (t.net < 0 ? ' neg' : '') + '">' + App.inr(t.net) + '</div>' +
        '<div class="note">' + (t.savings ? 'After ' + App.inr(t.savings) + ' put into savings' : 'Money in minus spending and loan payments') + '</div>' +
        '<div class="trio"><div>In<b>' + App.money(t.income) + '</b></div><div>Out<b>' + App.money(t.expense) + '</b></div><div>Loan<b>' + App.money(t.loan) + '</b></div></div></section>';
    el.innerHTML = topBar(monthBar(ym)) + nowRow(ym) + hero + (cur ? '<div data-sms-strip></div><div data-close-off></div>' : '') + walletCard(data.balances, ents, cur ? data.bills : null) +
      (cur ? aheadCard(ahead) : '') + (SY() ? SY().cardHost() : '') +   // no Coming up on Home any more (#28): Activity shows the Dues on top
      pie.html +                                                        // no quick categories and no Recent list on Home any more (Activity has them)
      (done.length ? '' : '<div class="ph-empty">Nothing added in ' + esc(monthName(ym)) + ' yet. Tap + to add the first one.</div>');
    wire(el, ents);
    const hs = el.querySelector('[data-safe]');
    if (hs) { hs.onclick = () => showSafe(x, days); hs.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showSafe(x, days); } }; }
    wirePie(el, ents, pie, ym);
    wireWallet(el);
    if (cur && App.closeOff) App.closeOff.home(el, data);
    if (App.sms) App.sms.home(el);
    if (App.permCheck) setTimeout(() => App.permCheck(), 1500);          // after an update: explain a new permission, then Android asks                                    // Bank messages: the From messages strip (core/phone-sms.js)              // the month-start welcome and close-off strip (core/phone-close.js)
    if (data.made) App.toast(data.made + ' recurring row' + (data.made > 1 ? 's' : '') + ' added to confirm');
    loadUsage();
    if (App.guide) App.guide.home(el, ents);
  },
});

/* ================= Ledger: entries grouped by day ================= */
let ledgerDuesOff = false;
/* Dues chip (#28 A): the Due box slides open under the chips like a drawer, its rows dropping in one after another;
   closing folds it back up and the chip gives a small bounce. No motion when the phone asks for less. */
let duesBusy = false;
const duesMotion = (opening, done) => {
  const box = document.querySelector('#main .ld-dues'), chip = document.querySelector('#main [data-ldues]');
  if (!box || !chip || !box.animate || App.reduced()) return done && done();
  const wrap = document.createElement('div'); box.before(wrap); wrap.appendChild(box);
  const gap = parseFloat(getComputedStyle(wrap.parentNode).rowGap) || 0, h = wrap.offsetHeight;
  const parts = [box.querySelector('.hd'), ...box.querySelectorAll('.ph-row')].filter(Boolean);
  const shut = { height: '0px', marginBottom: -gap + 'px' }, full = { height: h + 'px', marginBottom: '0px' };
  wrap.style.overflow = 'hidden';
  parts.forEach(r => r.classList.remove('row-new'));
  let last;
  if (opening) {
    const T = 380, E = 'cubic-bezier(.2,.8,.2,1)';
    last = wrap.animate([shut, full], { duration: T, easing: E });
    box.animate([{ transform: 'translateY(-14px) scale(.97)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: T - 60, easing: E });
    parts.forEach((r, i) => r.animate([{ transform: 'translateY(-8px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, delay: 90 + i * 60, easing: E, fill: 'backwards' }));
  } else {
    const T = 300, E = 'cubic-bezier(.4,0,.8,.4)';
    wrap.animate([full, shut], { duration: T, easing: E, fill: 'forwards' });
    box.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-10px) scale(.97)', opacity: 0 }], { duration: T - 40, easing: E, fill: 'forwards' });
    last = chip.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 240, delay: T - 40, easing: 'ease-out' });
  }
  last.onfinish = last.oncancel = () => { if (opening && wrap.isConnected) { wrap.before(box); wrap.remove(); } if (done) done(); };
};
const duesToggle = () => {
  if (duesBusy) return;
  duesBusy = true;
  const free = () => { duesBusy = false; };
  if (ledgerDuesOff) { ledgerDuesOff = false; App.refresh().then(() => duesMotion(true, free), free); }
  else duesMotion(false, () => { ledgerDuesOff = true; App.refresh().then(free, free); });
};
/* Dues (#28): everything still to pay or confirm this month, on top: rows to confirm (recurring, planned), EMIs not paid yet,
   and card bills. Late first, then by date. The Dues chip hides them; it is greyed when there are none */
const dmShort = iso => Number(iso.slice(8)) + ' ' + App.MN[Number(iso.slice(5, 7)) - 1].slice(0, 3);
const duesOf = (ents, loans, bills, bal, ym) => {
  const end = App.monthEnd(ym + '-01'), rows = [];
  ents.filter(e => e.status === 'pending').forEach(e => rows.push({ e, type: e.type, acct: [e.account_id, e.to_account_id], date: e.date,
    name: e.source === 'oneoff' ? e.description || entryName(e) : entryName(e), sub: e.type === 'transfer' ? (e.account || '?') + ' → ' + (e.to_account || '?') : e.account || e.loan || e.savings || e.method || '', amount: e.amount }));
  (loans || []).filter(l => l.active !== 0 && l.next_due && l.next_due.date <= end && !ents.some(e => e.type === 'loan' && e.loan_id === l.id && e.date.slice(0, 7) === l.next_due.date.slice(0, 7)))
    .forEach(l => rows.push({ loan: l, type: 'loan', acct: [l.account_id], date: l.next_due.date, name: l.name + (l.next_due.kind === 'pre_emi' ? ' · interest' : ' · EMI'), sub: ((bal || []).find(x => x.id === l.account_id) || {}).name || '', amount: l.next_due.amount }));
  (bills || []).filter(b => b.left > 0.5 && b.due <= end).forEach(b => {
    const a = (bal || []).find(x => x.id === b.account_id); if (!a) return;
    const lk = App.cardLook ? App.cardLook(a) : null;
    rows.push({ bill: b, acct: [a.id], type: 'transfer', date: b.due, name: (lk && lk.card ? (lk.bankShort ? lk.bankShort + ' ' : '') + lk.card : a.name) + ' bill', sub: b.statement ? 'statement ' + dmShort(b.statement) : '', amount: b.left, a });
  });
  const today = App.today();
  return rows.sort((x, y) => ((x.date < today) === (y.date < today) ? x.date.localeCompare(y.date) : x.date < today ? -1 : 1));
};
const duesBox = rows => {
  if (!rows.length) return '';
  const today = App.today(), late = rows.filter(r => r.date < today).length, tot = rows.reduce((t, r) => t + r.amount, 0);
  const row = (r, k) => {
    const isLate = r.date < today, when = isLate ? 'Late · was due ' + dmShort(r.date) : r.date === today ? 'Today' : dayLabel(r.date);
    return '<div class="ph-row' + (isLate ? ' late' : '') + '" role="button" tabindex="0" ' + (r.e ? 'data-eid="' + r.e.id + '"' : 'data-ldue="' + k + '"') + ' aria-label="' + esc(r.name + ', ' + App.inr(r.amount) + ', ' + when) + '">' +
      '<span class="ic" style="--h:' + App.hue(r.name) + '">' + App.iconFor(r.e ? r.name : r.bill ? 'credit card' : 'loan', r.e ? r.e.type : r.bill ? 'transfer' : 'loan') + '</span>' +
      '<span class="nm"><b>' + esc(r.name) + '</b><span>' + esc(when + (r.sub ? ' · ' + r.sub : '')) + '</span></span>' +
      '<span class="am"><span class="amt' + (r.type === 'income' ? ' in' : '') + '">' + (r.type === 'income' ? '+' : '') + App.inr(r.e ? r.amount : Math.round(r.amount)) + '</span>' +
      (r.e ? '<button type="button" class="ph-confirm" data-confirm="' + r.e.id + '">' + (r.e.type === 'income' ? 'Got it' : 'Paid') + '</button>' : '<button type="button" class="ph-confirm" data-ldue="' + k + '">Pay</button>') + '</span></div>';
  };
  return '<section class="ld-dues" aria-label="Due"><div class="hd"><b>Due</b><span>' + App.inr(Math.round(tot)) + (late ? ' · ' + late + ' late' : '') + '</span></div>' + rows.map(row).join('') + '</section>';
};
/* ================= Activity filters (approved previews p83a, drop-downs p86) =================
   A Filter chip first in the row opens one sheet: one line per choice (type, paid by, paid for, account or card, paid via,
   category, amount) with what is picked on the right. Tapping a line drops its list open right under it (one at a time):
   only what was used in the month or period on screen, most used first. Several picks in one list
   mean any of them; picks in different lists must all hold. Amount: the usual ranges, or your own two numbers.
   Filters work on the month or period on screen, stay on while moving between months, and show as small pills (✕ drops
   one). A line with only one possible choice is left out. Paid by lists only people who earn (App.payers). */
const FL0 = () => ({ kind: [], who: [], forw: [], acct: [], how: [], cat: [], amt: '', amin: null, amax: null });   // kind: expense, income, savings, loan, transfer
let ledgerF = FL0(), ledgerFCard = false;                          // ledgerFCard: set from a wallet card on Home
const FL_AMT = [['', 'Any'], ['lt1k', 'Under ₹1,000'], ['1k10k', '₹1,000 – ₹10,000'], ['gt10k', 'Over ₹10,000'], ['rng', 'Between…']];
const FL_ICO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>';
const FL_FIND = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg>';
const flAmtOn = f => !!f.amt && (f.amt !== 'rng' || f.amin != null || f.amax != null);
const flCount = f => (f.kind || []).length + f.who.length + f.forw.length + f.acct.length + f.how.length + f.cat.length + (flAmtOn(f) ? 1 : 0);
const flAmtHit = (a, f) => (!flAmtOn(f) ? true : f.amt === 'lt1k' ? a < 1000 : f.amt === 'gt10k' ? a > 10000 : f.amt === '1k10k' ? a >= 1000 && a <= 10000
  : (f.amin == null || a >= f.amin) && (f.amax == null || a <= f.amax));
const flHit = (e, f) => (!(f.kind || []).length || f.kind.includes(e.type)) && (!f.who.length || f.who.includes(Number(e.person_id))) &&
  (!f.forw.length || (e.type === 'expense' && f.forw.includes(Number(e.for_id) || 0))) &&
  (!f.acct.length || f.acct.includes(Number(e.account_id)) || f.acct.includes(Number(e.to_account_id))) &&
  (!f.how.length || f.how.includes(e.method || '')) &&
  (!f.cat.length || f.cat.includes(Number(e.category_id))) && flAmtHit(Number(e.amount) || 0, f);
const flFirst = id => { const p = (App.people() || []).find(x => Number(x.value) === Number(id)); return p ? String(p.label).split(' ')[0] : 'Someone'; };
const flAcct = id => ((App.opt.accounts || []).find(a => a.id === id) || {}).name || 'An account';
const flCat = id => ((App.opt.categories || []).find(c => c.id === id) || {}).name || 'A category';
const flAmtLabel = f => (f.amt !== 'rng' ? (FL_AMT.find(a => a[0] === f.amt) || ['', ''])[1]
  : f.amin != null && f.amax != null ? App.inr(f.amin) + ' – ' + App.inr(f.amax) : f.amin != null ? 'From ' + App.inr(f.amin) : 'Up to ' + App.inr(f.amax));
const flPills = f => [].concat((f.kind || []).map(v => ['kind', v, typeLabel(v)]), f.who.map(v => ['who', v, 'Paid by ' + flFirst(v)]), f.forw.map(v => ['forw', v, 'Paid for ' + (v ? flFirst(v) : 'Family')]),
  f.acct.map(v => ['acct', v, flAcct(v)]), f.how.map(v => ['how', v, v || 'No way of paying']), f.cat.map(v => ['cat', v, flCat(v)]),
  flAmtOn(f) ? [['amt', f.amt, flAmtLabel(f)]] : []);
const flDrop = (sec, v) => { if (sec === 'amt') Object.assign(ledgerF, { amt: '', amin: null, amax: null }); else ledgerF[sec] = ledgerF[sec].filter(x => x !== v); if (!flCount(ledgerF)) ledgerFCard = false; };
/* the sheet. ents: the rows the list would show (the type chip applied), so the count on the button is what you will see;
   where: the month or period, for "Used in November" */
const filterSheet = (ents, where) => {
  const d = JSON.parse(JSON.stringify(ledgerF)); let open = '';
  /* only what was used in the period on screen (ents), most used first; a pick already made stays, so it can be undone */
  const tally = key => { const m = new Map(); ents.forEach(e => [].concat(key(e)).forEach(v => { if (v !== null && v !== undefined && v !== '') m.set(v, (m.get(v) || 0) + 1); })); return m; };
  const counts = {
    kind: tally(e => e.type), who: tally(e => (e.person_id ? Number(e.person_id) : null)),
    forw: tally(e => (e.type === 'expense' ? Number(e.for_id) || 0 : null)),
    acct: tally(e => [e.account_id ? Number(e.account_id) : null, e.to_account_id ? Number(e.to_account_id) : null]),
    how: tally(e => (e.type === 'transfer' ? null : e.method || null)), cat: tally(e => (e.category_id ? Number(e.category_id) : null)),
  };
  const pic = {
    kind: () => '', who: v => App.face(v, 'et-f'), forw: v => (v ? App.face(v, 'et-f') : ''),
    acct: v => { const a = (App.opt.accounts || []).find(x => x.id === v); return a ? (a.kind === 'cash' ? App.cashTag() : App.acctTag(a)) : ''; },
    how: () => '', cat: v => { const n = flCat(v); return '<span class="ic" style="--h:' + App.hue(n) + '">' + App.iconFor(n, 'expense') + '</span>'; },
  };
  const nameOf = (k, v) => (k === 'kind' ? typeLabel(v) : k === 'who' || k === 'forw' ? (v ? flFirst(v) : 'Family') : k === 'acct' ? flAcct(v) : k === 'cat' ? flCat(v) : v);
  const optsOf = k => { const c = counts[k], vals = [...c.keys()]; d[k].forEach(v => { if (!c.has(v)) vals.push(v); }); return vals.sort((a, b) => (c.get(b) || 0) - (c.get(a) || 0)); };
  const SECS = [['kind', 'Type', 'Any'], ['who', 'Paid by', 'Anyone'], ['forw', 'Paid for', 'Anyone'], ['acct', 'Account or card', 'Any'], ['how', 'Paid via', 'Any way'], ['cat', 'Category', 'Any'], ['amt', 'Amount', 'Any']];
  const shown = k => k === 'amt' || optsOf(k).length > 1 || d[k].length > 0;   // a line with one choice says nothing
  const valueOf = k => {
    if (k === 'amt') return flAmtOn(d) ? esc(flAmtLabel(d)) : '';
    const p = d[k]; if (!p.length) return '';
    if (p.length === 1 && k === 'who') return App.face(p[0], 'et-f') + esc(flFirst(p[0]));
    return p.length <= 2 ? esc(p.map(v => nameOf(k, v)).join(', ')) : p.length + ' picked';
  };
  const opt = (k, v) => { const on = d[k].includes(v), name = nameOf(k, v);
    return '<button type="button" class="qa-ddi' + (on ? ' on' : '') + '" data-fs="' + k + '" data-fv="' + esc(JSON.stringify(v)) + '" role="menuitemcheckbox" aria-checked="' + on + '" data-nm="' + esc(String(name).toLowerCase()) + '">' + pic[k](v) + '<span class="n">' + esc(name) + '</span><i aria-hidden="true">✓</i></button>'; };
  const listOf = k => {
    const head = '<div class="qa-ddh">' + SECS.find(x => x[0] === k)[1] + '</div>';
    if (k === 'amt') return head + FL_AMT.map(([a, l]) => '<button type="button" class="qa-ddi' + (d.amt === a ? ' on' : '') + '" data-famt="' + a + '" role="menuitemradio" aria-checked="' + (d.amt === a) + '"><span class="n">' + l + '</span><i aria-hidden="true">✓</i></button>').join('') +
      (d.amt === 'rng' ? '<div class="dd-range"><label>From ₹<input inputmode="decimal" data-fmin value="' + (d.amin == null ? '' : d.amin) + '" aria-label="From amount"></label><label>To ₹<input inputmode="decimal" data-fmax value="' + (d.amax == null ? '' : d.amax) + '" aria-label="To amount"></label></div>' : '');
    const o = optsOf(k);
    return head + (o.length > 8 ? '<input type="search" class="qa-ddq" data-ffind autocomplete="off" enterkeyhint="search" placeholder="Find" aria-label="Find">' : '') + o.map(v => opt(k, v)).join('');
  };
  const vt = h => h.replace(/([^>]*)$/, '<span class="t">$1</span>');   // the words in their own box, cut with … at the end when long
  const body = () => '<p class="dd-note">Only what was used in ' + esc(where) + '.</p><div class="dd-rows">' + SECS.filter(([k]) => shown(k)).map(([k, l, any]) => { const v = valueOf(k);
    return '<button type="button" class="dd-row" data-fsec="' + k + '" aria-haspopup="menu" aria-expanded="false"><span class="l">' + l + '</span><span class="v' + (v ? ' on' : '') + '">' + vt(v || any) + '</span></button>'; }).join('') + '</div>' +
    '<div class="fl-foot"><button type="button" class="fl-clear" data-fclear>Clear</button><button type="button" class="fl-show" data-fshow></button></div>';
  const sh = App.bsheet({ title: 'Filter', cls: 'fl-sheet', focus: false, body: body() });
  const host = sh.querySelector('.bs-body');
  setTimeout(() => sh.classList.add('drawn'), 600);                // the opening animation plays once
  let menu = null;
  const closeMenu = () => { if (menu) { menu.remove(); menu = null; } host.querySelectorAll('.dd-row.open').forEach(r => { r.classList.remove('open'); r.setAttribute('aria-expanded', 'false'); }); open = ''; };
  /* a list opens beside its line, in the same style as every other drop-down (App.placeMenu); several picks keep it open */
  const openMenu = k => {
    closeMenu(); open = k;
    const row = host.querySelector('[data-fsec="' + k + '"]'); if (!row) return;
    row.classList.add('open'); row.setAttribute('aria-expanded', 'true');
    menu = document.createElement('div'); menu.className = 'qa-ddm pss-ddm fl-ddm'; menu.setAttribute('role', 'menu'); menu._close = closeMenu;
    menu.innerHTML = listOf(k); sh.appendChild(menu);
    App.placeMenu(menu, sh, row.querySelector('.v'));
  };
  const count = () => {
    const n = ents.filter(e => flHit(e, d)).length, b = host.querySelector('[data-fshow]');
    b.textContent = n ? 'Show ' + n + ' entr' + (n === 1 ? 'y' : 'ies') : 'Nothing matches'; b.disabled = !n && !!flCount(d);
    host.querySelector('[data-fclear]').disabled = !flCount(d);
  };
  const redraw = () => { closeMenu(); const y = host.scrollTop; host.innerHTML = body(); host.scrollTop = y; count(); };
  const refreshRow = k => { const r = host.querySelector('[data-fsec="' + k + '"] .v'), v = valueOf(k), any = SECS.find(s => s[0] === k)[2]; if (r) { r.innerHTML = vt(v || any); r.classList.toggle('on', !!v); } };
  const num = s => { const x = parseFloat(String(s).replace(/[^\d.]/g, '')); return isFinite(x) ? x : null; };
  host.addEventListener('scroll', closeMenu, { passive: true });
  sh.addEventListener('pointerdown', e => { if (menu && !menu.contains(e.target) && !e.target.closest('[data-fsec]')) closeMenu(); }, true);
  host.addEventListener('click', e => {
    const r = e.target.closest('[data-fsec]'); if (r) { const k = r.dataset.fsec; return open === k ? closeMenu() : openMenu(k); }   // tap again to close
    if (e.target.closest('[data-fclear]')) { Object.assign(d, FL0()); return redraw(); }
    if (e.target.closest('[data-fshow]')) { ledgerF = d; if (!flCount(d)) ledgerFCard = false; closeMenu(); sh.close2(); App.refresh(); }
  });
  sh.addEventListener('click', e => {
    if (!menu || !menu.contains(e.target)) return;
    const c = e.target.closest('[data-fs]');
    if (c) { const k = c.dataset.fs, v = JSON.parse(c.dataset.fv); d[k] = d[k].includes(v) ? d[k].filter(x => x !== v) : d[k].concat([v]);
      const on = d[k].includes(v); c.classList.toggle('on', on); c.setAttribute('aria-checked', String(on)); refreshRow(k); return count(); }
    const a = e.target.closest('[data-famt]');
    if (a) { d.amt = a.dataset.famt; if (d.amt !== 'rng') { d.amin = null; d.amax = null; } refreshRow('amt'); count();
      if (d.amt === 'rng') { openMenu('amt'); const i = menu.querySelector('[data-fmin]'); if (i) i.focus(); } else closeMenu(); }
  });
  sh.addEventListener('input', e => {
    if (!menu || !menu.contains(e.target)) return;
    if (e.target.matches('[data-ffind]')) { const q = e.target.value.trim().toLowerCase(); menu.querySelectorAll('[data-fs]').forEach(o => { o.hidden = !!q && o.dataset.nm.indexOf(q) < 0; }); return; }
    if (e.target.matches('[data-fmin]')) d.amin = num(e.target.value);
    if (e.target.matches('[data-fmax]')) d.amax = num(e.target.value);
    refreshRow('amt'); count();
  });
  count();
};

/* #4 the money bar on Activity (preview p89, 1 + 5): what went out against what came in, cut into Spent, Saved and
   Loans with a key, and what is left. With a filter on it shows just the matching part of the month's money out
   (or in, when only money in matches), with its share and how many entries. */
const mBar = (t, f) => {
  // refunds (p94) that outweigh the month's spending count as money in, so the bar never shows a minus "out"
  const R = App.inr, sp0 = t.expense || 0, inc = (t.income || 0) + Math.max(0, -sp0), sp = Math.max(0, sp0), sv = t.savings || 0, ln = t.loan || 0, out = sp + sv + ln, left = inc - out;
  const pc = (x, of) => (of > 0 ? Math.max(0, Math.min(100, x / of * 100)) : 0).toFixed(2) + '%';
  const ents = n => n + ' entr' + (n === 1 ? 'y' : 'ies');
  if (f) {
    const onIn = !f.out && f.inc, part = onIn ? f.inc : f.out, whole = onIn ? inc : out, share = whole > 0 ? Math.round(part / whole * 100) : 0;
    return '<div class="mb-bar flt" role="img" aria-label="' + esc(R(part) + ' of ' + R(whole) + (onIn ? ' in' : ' out') + ', ' + share + '%, ' + ents(f.n)) + '">' +
      '<div class="mb-t"><span><b>' + R(part) + '</b> of ' + R(whole) + (onIn ? ' in' : ' out') + '</span><span>' + ents(f.n) + ' · <b>' + share + '%</b></span></div>' +
      '<div class="mb-b' + (onIn ? ' in' : '') + '"><i class="mb-on" style="width:' + pc(part, whole) + '"></i></div></div>';
  }
  if (!inc && !out) return '<div class="mb-bar"><div class="mb-t"><span>Nothing in or out yet</span></div><div class="mb-b"></div></div>';
  const scale = Math.max(inc, out), M = App.money;
  const seg = (v, c) => (v > 0 ? '<i class="' + c + '" style="width:' + pc(v, scale) + '"></i>' : '');
  const key = [[sp, 'sp', 'Spent'], [sv, 'sv', 'Saved'], [ln, 'ln', 'Loans']].filter(k => k[0] > 0).map(k => '<span class="' + k[1] + '">' + k[2] + ' <b>' + R(k[0]) + '</b></span>').join('');
  return '<div class="mb-bar" role="img" aria-label="' + esc(R(out) + ' out of ' + R(inc) + ' in: spent ' + R(sp) + ', saved ' + R(sv) + ', loans ' + R(ln) + '. ' + (left < 0 ? R(-left) + ' more out than in' : R(left) + ' left')) + '">' +
    '<div class="mb-t"><span><b>' + M(out) + '</b> out' + (inc ? ' of <b class="g">' + M(inc) + '</b> in' : '') + '</span>' +
    (left < 0 ? '<span class="bad"><b>' + M(-left) + '</b> over</span>' : '<span><b>' + M(left) + '</b> left</span>') + '</div>' +
    '<div class="mb-b">' + seg(sp, 'sp') + seg(sv, 'sv') + seg(ln, 'ln') + '</div>' + (key ? '<div class="mb-k">' + key + '</div>' : '') + '</div>';
};
/* ================= Which purchase? (approved preview p95, A): Activity itself picks the purchase a refund came back on =================
   The refund form's "Which purchase?" opens the real Activity screen (and its search) in a pick mode: the same month
   switch, period picker, search and Filter, but only spends with something left to refund, no Dues, money bar or tabs.
   Tapping one links it and goes back to the form; "Not linked" keeps the refund on its own; ‹ Refund or Back changes
   nothing. The sheets underneath are put aside and come back as they were, and so do Activity's month and filters. */
let PICK = null;
try { const r = sessionStorage.getItem('rp.pick.range'); if (r) { sessionStorage.removeItem('rp.pick.range'); App.saveRange('phone', JSON.parse(r)); } } catch (e) { /* no storage */ }
const pickable = e => e.type === 'expense' && e.status === 'done' && Number(e.amount) > 0 && Number(e.amount) - (Number(e.refunded) || 0) > 0.005;
const pickLeft = e => Math.round((Number(e.amount) - (Number(e.refunded) || 0)) * 100) / 100;
/* o: { month: 'YYYY-MM' to open on, cur: the linked purchase's id, cat: a category picked on the form (opens filtered to it), note: html, onPick(entry), onNone(), onDone() } */
App.pickPurchase = o => {
  if (PICK) return;
  const parked = [...document.querySelectorAll('dialog[open]')], scrims = [...document.querySelectorAll('.dock-scrim')];
  PICK = Object.assign({ from: location.hash || '#/home', range: App.range('phone'), f: ledgerF, fc: ledgerFCard, q: searchQ, wide: searchWide, parked, scrims }, o);
  parked.forEach(x => { x.dataset.parked = '1'; try { x.close(); } catch (e) { /* closed */ } });
  scrims.forEach(x => { x.hidden = true; });                           // a docked sheet's dimmed backdrop goes with it
  App.sheetLock(); App.dockSync();
  ledgerF = FL0(); ledgerFCard = false; searchQ = ''; searchWide = false;
  if (o.cat) ledgerF.cat = [Number(o.cat)];                         // the category picked on the form: a pill, ✕ shows every spend
  try { sessionStorage.setItem('rp.pick.range', JSON.stringify(PICK.range || {})); } catch (e) { /* no storage */ }   // put back if the app closes mid-pick
  if (o.month) App.saveRange('phone', { from: o.month + '-01', to: App.monthEnd(o.month + '-01') });
  document.documentElement.classList.add('picking');
  if (/^#\/ledger/.test(location.hash)) App.refresh(); else location.hash = '#/ledger';
  scrollTo(0, 0);
};
const pickEnd = (how, entry, stay) => {
  const p = PICK; if (!p) return; PICK = null;
  ledgerF = p.f; ledgerFCard = p.fc; searchQ = p.q; searchWide = p.wide; searchAt = 0;
  App.saveRange('phone', p.range || {});
  try { sessionStorage.removeItem('rp.pick.range'); } catch (e) { /* no storage */ }
  document.documentElement.classList.remove('picking');
  document.querySelectorAll('dialog[open]').forEach(x => { if (x.close2) x.close2(); });   // a Filter sheet left open
  const back = () => {                                               // the sheets come back once the screen has changed (a change of screen closes docked sheets)
    p.scrims.forEach(x => { x.hidden = false; });
    p.parked.forEach(x => { delete x.dataset.parked; if (x.isConnected && !x.open) { if (x.classList.contains('docked')) x.show(); else x.showModal(); } });
    App.sheetLock(); App.dockSync();
    try { if (how === 'pick') p.onPick(entry); else if (how === 'none') p.onNone(); } finally { if (p.onDone) p.onDone(); }
  };
  if (!stay && location.hash !== p.from) { window.addEventListener('hashchange', () => setTimeout(back, 0), { once: true }); location.hash = p.from; }
  else { if (!stay) App.refresh(); back(); }
};
const pickBar = () => '<div class="pk-bar"><button type="button" class="pk-back" data-pkback aria-label="Back to the refund">' + I.left + '<span>Refund</span></button><h2>Which purchase?</h2></div>' +
  '<div class="sm-from rf-note pk-note">' + App.ico('back') + '<span>' + PICK.note + '</span></div>';
const pickFoot = () => '<div class="pk-foot"><button type="button" data-pknone>Not linked: keep it on its own</button></div>';
/* the rows: what is left when some has come back already, and the one linked now outlined */
const pickMark = (el, entries) => {
  const byId = new Map(entries.map(e => [String(e.id), e]));
  el.querySelectorAll('.ph-row[data-eid]').forEach(r => {
    const e = byId.get(r.dataset.eid); if (!e) return;
    r.setAttribute('aria-label', (r.getAttribute('aria-label') || '') + '. Pick this purchase');
    if (PICK && String(PICK.cur) === String(e.id)) r.classList.add('pk-on');
    const am = r.querySelector('.am'); if (am && e.refunded > 0) am.insertAdjacentHTML('beforeend', '<span class="pk-left">' + App.inr(pickLeft(e)) + ' left</span>');
  });
};
const pickTaps = (el, entries) => el.addEventListener('click', e => {
  if (!PICK) return;
  const r = e.target.closest('[data-eid]'); if (!r) return;
  e.stopPropagation(); e.preventDefault();
  const en = entries.find(x => String(x.id) === r.dataset.eid); if (en) pickEnd('pick', en);
}, true);
document.addEventListener('click', e => {
  if (!PICK) return;
  if (e.target.closest('[data-pkback]')) pickEnd('cancel');
  else if (e.target.closest('[data-pknone]')) pickEnd('none');
});
App.backHooks.push(() => (PICK && !document.querySelector(App.OPEN) && !/^#\/search/.test(location.hash) ? (pickEnd('cancel'), true) : false));
window.addEventListener('hashchange', () => { if (PICK && !/^#\/(ledger|search)/.test(location.hash)) pickEnd('cancel', null, true); });
/* Activity in pick mode */
const pickLedger = (el, data, ym) => {
  const all = data.entries.filter(pickable), list = all.filter(e => flHit(e, ledgerF));
  const fN = flCount(ledgerF), pills = flPills(ledgerF);
  const days = [];
  list.forEach(e => { const last = days[days.length - 1]; if (last && last.date === e.date) last.rows.push(e); else days.push({ date: e.date, rows: [e] }); });
  const fChip = '<button type="button" class="pchip fl-chip" data-lfilter aria-pressed="' + !!fN + '" aria-label="Filter' + (fN ? ': ' + fN + ' on' : '') + '">' + FL_ICO + '<span>Filter</span>' + (fN ? '<em>' + fN + '</em>' : '') + '</button>';
  const filt = fChip + pills.map((p, i) => '<button type="button" class="pchip fl-pill" data-flx="' + i + '" aria-label="Remove ' + esc(p[2]) + '"><span>' + esc(p[2]) + '</span><i aria-hidden="true">✕</i></button>').join('') +
    (fN ? '<button type="button" class="pchip fl-clearall" data-flclear>Clear all</button>' : '');
  el.className = 'ph ph-ledger ph-pick';
  el.innerHTML = pickBar().replace('<div class="sm-from', '<div class="ph-top">' + monthBar(ym) + '<button type="button" class="ph-ib ph-search-b" data-lsearch aria-label="Search all spends">' + SEARCH_ICO + '</button></div><div class="sm-from') +
    '<div class="ph-chips' + (fN ? ' fl-wrap' : '') + '" aria-label="Show">' + filt + '</div>' +
    (days.length ? '<div class="ph-list">' + days.map(d => '<div class="ph-day"><span>' + dayLabel(d.date) + '</span><span>Spent ' + App.inr(d.rows.reduce((s, e) => s + e.amount, 0)) + '</span></div>' + d.rows.map(e => entryRow(e)).join('')).join('') + '</div>'
      : '<div class="ph-empty">' + (fN ? 'Nothing matches these filters in ' + esc(monthName(ym)) + '. <button type="button" class="fl-more" data-flclear>Clear filters</button>'
        : 'No spends to pick in ' + esc(monthName(ym)) + '. Try an earlier month, or search.') + '</div>') + pickFoot();
  pickMark(el, all);
  pickTaps(el, all);
  el.addEventListener('click', e => {
    const t = e.target;
    const ms = t.closest('[data-mshift]'); if (ms) return shiftPeriod(Number(ms.dataset.mshift));
    if (t.closest('[data-mpick]')) return openPicker();
    if (t.closest('[data-mnow]')) return setMonth(App.today().slice(0, 7));
    if (t.closest('[data-lfilter]')) return filterSheet(all, monthName(ym));
    const x = t.closest('[data-flx]'); if (x) { const p = pills[Number(x.dataset.flx)]; if (p) { flDrop(p[0], p[1]); App.refresh(); } return; }
    if (t.closest('[data-flclear]')) { ledgerF = FL0(); App.refresh(); }
  });
};

App.phonePage('ledger', {
  title: 'Activity',
  async render(el) {
    const ym = curPeriod(), thisMonth = ym === App.today().slice(0, 7);
    const [data, ln] = await Promise.all([App.api.get('/api/ledger?' + App.qs(monthRange())), thisMonth ? App.api.get('/api/loans').catch(() => null) : null]);
    if (PICK) return pickLedger(el, data, ym);
    const t = data.totals;
    const fN = flCount(ledgerF), fOther = fN - ledgerF.acct.length - ledgerF.kind.length;   // an account or a type alone still shows its dues
    const all = data.entries.filter(e => flHit(e, ledgerF));
    const list = all.filter(e => e.status !== 'pending');                // rows still to confirm sit in Dues on top (they used to wait at the bottom)
    const duesAll = duesOf(data.entries, thisMonth && ln ? ln.loans : null, thisMonth ? data.bills : null, data.balances, ym).filter(r => !ledgerF.acct.length || ledgerF.acct.some(a => r.acct.includes(a)));
    const dues = ledgerDuesOff || fOther ? [] : duesAll.filter(r => !ledgerF.kind.length || ledgerF.kind.includes(r.type));
    const days = [];
    list.forEach(e => { const last = days[days.length - 1]; if (last && last.date === e.date) last.rows.push(e); else days.push({ date: e.date, rows: [e] }); });
    const duesChip = '<button type="button" class="pchip ld-dueschip" data-ldues aria-pressed="' + (!!duesAll.length && !ledgerDuesOff) + '"' + (duesAll.length ? '' : ' disabled') + ' aria-label="Dues: ' + duesAll.length + (ledgerDuesOff ? ', hidden' : '') + '"><span>Dues</span><em>' + duesAll.length + '</em></button>';
    const fChip = '<button type="button" class="pchip fl-chip" data-lfilter aria-pressed="' + !!fN + '" aria-label="Filter' + (fN ? ': ' + fN + ' on' : '') + '">' + FL_ICO + '<span>Filter</span>' + (fN ? '<em>' + fN + '</em>' : '') + '</button>';
    const pills = flPills(ledgerF), fDone = list.filter(e => e.status === 'done');
    const fIn = fDone.filter(e => e.type === 'income').reduce((s, e) => s + e.amount, 0);
    const fOut = fDone.filter(e => /^(expense|savings|loan)$/.test(e.type)).reduce((s, e) => s + e.amount, 0);
    const moneyBar = mBar(t, fN ? { out: fOut, inc: fIn, n: list.length } : null);
    /* one row: Dues, Filter, then each pick (✕ drops it) and Clear all */
    const filt = duesChip + fChip + pills.map((p, i) => '<button type="button" class="pchip fl-pill" data-flx="' + i + '" aria-label="Remove ' + esc(p[2]) + '"><span>' + esc(p[2]) + '</span><i aria-hidden="true">✕</i></button>').join('') +
      (fN ? '<button type="button" class="pchip fl-clearall" data-flclear>Clear all</button>' : '');
    el.className = 'ph ph-ledger';
    el.innerHTML = topBar(monthBar(ym)) + nowRow(ym) + (SY() ? SY().cardHost() : '') +
      (App.guide ? App.guide.tip('activity', 'Everything added this month, by everyone. Tap a row to change or delete it. Rows marked <b>To confirm</b> come from your recurring bills and salary.') : '') +
      moneyBar +
      '<div class="ph-chips' + (fN ? ' fl-wrap' : '') + '" aria-label="Show">' + filt + '</div>' +
      (noSetup() ? '' : duesBox(dues)) +
      (noSetup() ? setupCard : days.length ? '<div class="ph-list">' + days.map(d => {
        const sp = d.rows.filter(e => e.type === 'expense' && e.status === 'done'), spent = sp.filter(e => e.amount > 0).reduce((s, e) => s + e.amount, 0), back = -sp.filter(isRefund).reduce((s, e) => s + e.amount, 0);
        return '<div class="ph-day"><span>' + dayLabel(d.date) + '</span><span>' + [spent ? 'Spent ' + App.inr(spent) : '', back ? 'Back ' + App.inr(back) : ''].filter(Boolean).join(' · ') + '</span></div>' + d.rows.map(e => entryRow(e, { confirm: true })).join('');
      }).join('') + '</div>' : dues.length ? '' : '<div class="ph-empty">' + (fN ? 'Nothing matches these filters in ' + esc(monthName(ym)) + '. <button type="button" class="fl-more" data-flclear>Clear filters</button>' : 'No entries in ' + esc(monthName(ym)) + ' yet. Tap + to add one.') + '</div>') +
      '';
    const avEl = el.querySelector('.ph-top [data-avatar]');
    if (avEl) avEl.insertAdjacentHTML('beforebegin', '<button type="button" class="ph-ib ph-search-b" data-lsearch aria-label="Search all entries">' + SEARCH_ICO + '</button>');
    wire(el, data.entries);
    el.querySelectorAll('.ph-chips').forEach(c => c.addEventListener('click', e => {
      if (e.target.closest('[data-lfilter]')) return filterSheet(data.entries.filter(e => e.status !== 'pending'), monthName(ym));
      if (e.target.closest('[data-ldues]')) return duesToggle();
    }));
    el.addEventListener('click', e => {                               // a filter pill: drop that one
      const x = e.target.closest('[data-flx]'); if (x) { const p = pills[Number(x.dataset.flx)]; if (p) { flDrop(p[0], p[1]); App.refresh(); } return; }
      if (e.target.closest('[data-flclear]')) { ledgerF = FL0(); ledgerFCard = false; App.refresh(); }
    });
    el.addEventListener('click', e => {                               // Pay on an EMI or a card bill: the entry screen, filled in
      const p = e.target.closest('[data-ldue]'); if (!p) return;
      const r = dues[Number(p.dataset.ldue)]; if (!r) return;
      if (r.bill) App.quickAdd({ preset: { type: 'transfer', to_account_id: r.a.id }, amount: Math.round(r.bill.left * 100) / 100 });
      else if (r.loan) App.quickAdd({ preset: { type: 'loan', loan_id: r.loan.id, loan_part: r.loan.next_due.kind === 'pre_emi' ? 'pre_emi' : 'emi', date: r.date < App.today() ? App.today() : r.date }, amount: Math.round(r.amount * 100) / 100 });
    });
    if (data.made) App.toast(data.made + ' recurring row' + (data.made > 1 ? 's' : '') + ' added to confirm');
    loadUsage();
  },
});

/* ================= Search (approved preview p82a): the 🔍 next to the month on Activity =================
   One box that looks through the month or period picked (a button widens it to every month): words in the note or shop, the category, who paid, for whom, the account or
   card, the loan, the savings place or the event; a number finds that amount (450 finds ₹450 and ₹450.50). Every word
   typed must be found. Results as you type, newest first, by month, with what they add up to. It works on what the
   phone already has, so no signal is needed. The last few searches are kept on this phone. */
const SEARCH_ICO = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg>';
let searchQ = '', searchAll = null, searchAt = 0, searchKey = '', searchWide = false;   // searchWide: every month, not just the period on screen
const recentSearches = () => { try { return JSON.parse(localStorage.getItem('rp.search.recent') || '[]') || []; } catch (e) { return []; } };
const keepSearch = q => {
  q = String(q || '').trim(); if (q.length < 2) return;
  const r = [q].concat(recentSearches().filter(x => x.toLowerCase() !== q.toLowerCase())).slice(0, 5);
  try { localStorage.setItem('rp.search.recent', JSON.stringify(r)); } catch (e) { /* storage blocked */ }
};
const searchWords = q => String(q || '').toLowerCase().replace(/[₹,]/g, ' ').split(/\s+/).filter(Boolean);
const searchText = e => [e.description, e.category, e.person, e.for_person, e.account, e.to_account, e.method, e.loan, e.savings, e.event, e.note, typeLabel(e.type)]
  .filter(Boolean).join(' ').toLowerCase();
const searchHit = (e, words) => {
  const txt = searchText(e);
  return words.every(w => (/^\d+(\.\d+)?$/.test(w) && Math.floor(Number(e.amount) || 0) === Math.floor(Number(w))) || txt.indexOf(w) >= 0);
};
/* light up the words found, in the row's name and line under it */
const markWords = (root, words) => {
  const ws = words.filter(w => !/^\d+(\.\d+)?$/.test(w)).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!ws.length) return;
  const re = new RegExp('(' + ws.join('|') + ')', 'ig');
  root.querySelectorAll('.ph-row .nm b, .ph-row .nm > span').forEach(n => {
    [...n.childNodes].forEach(t => {
      if (t.nodeType !== 3 || !re.test(t.nodeValue)) return;
      re.lastIndex = 0;
      const span = document.createElement('span');
      span.innerHTML = esc(t.nodeValue).replace(re, '<mark class="sx-mark">$1</mark>');
      t.replaceWith(...span.childNodes);
    });
  });
};
App.phonePage('search', {
  title: 'Search',
  async render(el) {
    el.className = 'ph ph-search';
    el.innerHTML = '<div class="sx-top"><label class="sx-bar">' + SEARCH_ICO + '<input type="search" data-sq enterkeyhint="search" autocomplete="off" aria-label="Search entries" placeholder="Shop, note, category, amount" value="' + esc(searchQ) + '">' +
      '<button type="button" class="sx-x" data-sx aria-label="Clear"' + (searchQ ? '' : ' hidden') + '>✕</button></label><button type="button" class="sx-cancel" data-sxcancel>Cancel</button></div><div data-sres></div>';
    const input = el.querySelector('[data-sq]'), res = el.querySelector('[data-sres]'), clr = el.querySelector('[data-sx]');
    const rng = searchWide ? { from: '2000-01-01', to: App.monthEnd(App.today()) } : monthRange(), key = rng.from + '|' + rng.to;
    const where = searchWide ? 'all months' : monthName(curPeriod());     // the month or period picked on Activity (or Home)
    if (!searchAll || key !== searchKey || Date.now() - searchAt > 4000) {   // fresh after an edit
      res.innerHTML = '<div class="empty">Looking…</div>';
      const d = await App.api.get('/api/ledger?' + App.qs(rng));
      searchAll = d.entries || []; searchAt = Date.now(); searchKey = key;
    }
    const wideBtn = searchWide ? '<button type="button" class="sx-more" data-sxwide="0">Only ' + esc(monthName(curPeriod())) + '</button>' : '<button type="button" class="sx-more" data-sxwide="1">' + SEARCH_ICO + ' Search all months</button>';
    const all = PICK ? searchAll.filter(pickable) : searchAll;
    const ideas = () => {
      const cnt = {}; all.filter(e => e.type === 'expense' && e.category).forEach(e => { cnt[e.category] = (cnt[e.category] || 0) + 1; });
      const cats = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).slice(0, 2);
      const card = (App.opt.accounts || []).find(a => a.kind === 'card' && a.active !== 0);
      const me = App.me(), other = (App.people() || []).find(p => (!me || p.value !== me.id) && App.isPayer(p.value));
      return cats.concat(card ? [card.name] : [], other && other.label ? [String(other.label).split(' ')[0]] : []).slice(0, 4);
    };
    const chips = list => '<div class="sx-chips">' + list.map(x => '<button type="button" class="pchip" data-sxq="' + esc(x) + '">' + esc(x) + '</button>').join('') + '</div>';
    const draw = () => {
      const q = input.value, words = searchWords(q);
      clr.hidden = !q;
      if (!words.length) {
        const rec = recentSearches(), idea = ideas();
        res.innerHTML = (rec.length ? '<div class="sx-cap">Recent</div>' + chips(rec) : '') + (idea.length ? '<div class="sx-cap">Try</div>' + chips(idea) : '') +
          '<p class="sx-tip">Searches ' + esc(where) + '. Type <b>450</b> to find that amount.</p>' + wideBtn;
        return;
      }
      const hits = all.filter(e => searchHit(e, words)).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id));
      if (!hits.length) { res.innerHTML = '<div class="ph-empty">Nothing found for “' + esc(q.trim()) + '” in ' + esc(where) + '.</div>' + wideBtn; return; }
      const done = hits.filter(e => e.status === 'done');
      const out = done.filter(e => /^(expense|savings|loan)$/.test(e.type)).reduce((s, e) => s + e.amount, 0), inc = done.filter(e => e.type === 'income').reduce((s, e) => s + e.amount, 0);
      const big = out && inc ? App.inr(out) + ' <span>out</span> · ' + App.inr(inc) + ' <span>in</span>' : inc ? App.inr(inc) + ' <span>in</span>' : out ? App.inr(out) + ' <span>spent</span>' : App.inr(hits.reduce((s, e) => s + e.amount, 0)) + ' <span>moved</span>';
      let h = '<div class="sx-sum"><b>' + big + '</b><small>' + hits.length + ' entr' + (hits.length === 1 ? 'y' : 'ies') + ' · ' + esc(where) + '</small></div>';
      let mon = '', day = '';
      hits.forEach(e => {
        const m = e.date.slice(0, 7);
        if (m !== mon) { h += (mon ? '</div>' : '') + '<div class="sx-cap">' + esc(App.month(m)) + '</div><div class="ph-list">'; mon = m; day = ''; }
        if (e.date !== day) { h += '<div class="ph-day"><span>' + dayLabel(e.date) + '</span><span></span></div>'; day = e.date; }
        h += entryRow(e, { confirm: !PICK });
      });
      res.innerHTML = h + '</div>' + wideBtn;
      markWords(res, words);
      if (PICK) pickMark(res, all);
    };
    let tm = 0;
    input.addEventListener('input', () => { searchQ = input.value; clearTimeout(tm); tm = setTimeout(draw, 120); });
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); keepSearch(input.value); input.blur(); } });
    el.addEventListener('click', e => {
      const c = e.target.closest('[data-sxq]'); if (c) { input.value = searchQ = c.dataset.sxq; draw(); keepSearch(searchQ); return; }
      if (e.target.closest('[data-sx]')) { input.value = searchQ = ''; draw(); input.focus(); return; }
      if (e.target.closest('[data-sxcancel]')) { searchQ = ''; location.hash = '#/ledger'; return; }
      const wd = e.target.closest('[data-sxwide]'); if (wd) { searchWide = wd.dataset.sxwide === '1'; App.refresh(); return; }
      if (e.target.closest('[data-eid]')) { keepSearch(input.value); searchAt = 0; }       // it may be changed: look again afterwards
    });
    wire(res, all);
    if (PICK) {                                                       // picking a refund's purchase: only spends with something left
      el.classList.add('ph-pick');
      el.insertAdjacentHTML('afterbegin', pickBar().replace('<div class="sm-from', '<div class="pk-slot"></div><div class="sm-from'));
      el.querySelector('.pk-slot').replaceWith(el.querySelector('.sx-top'));
      el.insertAdjacentHTML('beforeend', pickFoot());
      input.placeholder = 'Shop, note, category, amount';
      pickTaps(el, all);
    }
    draw();
    if (!searchQ) setTimeout(() => { if (input.isConnected) input.focus(); }, 300);
  },
});
document.addEventListener('click', e => { if (e.target.closest('[data-lsearch]')) { searchQ = ''; searchAt = 0; searchWide = false; location.hash = '#/search'; } });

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
    const noValue = places.filter(p => !p.value_as_of).length;
    el.className = 'ph ph-savings';
    el.innerHTML = topBar('<div class="ph-title">Savings</div>') +
      (places.length ? '<section class="ph-hero"><div class="lbl"><span>Worth now</span></div><div class="big">' + App.money(T.value_now) + '</div>' +
        '<div class="note">' + (T.gain ? (T.gain > 0 ? 'Up ' : 'Down ') + App.money(Math.abs(T.gain)) + ' on what went in' + (T.gain_pct ? ' (' + Math.round(T.gain_pct * 10) / 10 + '%)' : '') : App.money(T.put_in_total) + ' put in so far') + '</div>' +
        '<div class="trio"><div>This month<b>' + App.money(T.this_month) + '</b></div><div>Target<b>' + App.money(T.monthly_target) + '</b></div><div>Places<b>' + places.length + '</b></div></div></section>' +
        (noValue ? '<p class="ph-note">' + (noValue === places.length ? 'Worth' : 'Where no statement value is added yet, worth') + ' is what was put in. Add a value from a statement to see the gain.</p>' : '') +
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
    '<p class="hint">Worked out from what is already in the app: balances today, recurring income and bills, loans, savings targets, planned expenses, and your spending over the last 3 months. Nothing to edit here: change a salary, bill, loan or goal where it lives and this follows.</p>' });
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
      '<article class="ph-card"><div class="hd"><div><h3>Cash at each month end</h3><small>' + ((d.past || []).length ? 'Last ' + (d.past.length === 1 ? 'month' : d.past.length + ' months') + ', then the next 12 · dots mark planned expenses and loans ending' : 'Marked: planned expenses and loans ending') + '</small></div></div><div class="chart ph-chart ah-chart" data-chart></div></article>' +
      '<section><div class="ph-cap"><span>Month by month</span><span>Tap one to see why</span></div><div class="ph-card ph-list ph-months">' + d.months.map((m, k) => {
        const [y, mo] = m.month.split('-').map(Number);
        const ev = m.events.map(e => e.kind === 'goal' ? e.label + ' ' + est(e.amount) : e.label + ' · +' + est(e.amount) + ' a month after').join(' · ');
        return '<button type="button" class="ph-row" data-am="' + k + '"><span class="ic" style="--h:var(--accent)">' + App.MN[mo - 1] + '<br>' + String(y).slice(2) + '</span>' +
          '<span class="nm"><b>' + esc(monthWord(m.month, m.first)) + '</b><span>' + esc(ev || 'In ' + est(m.in) + ' · out ' + est(m.out)) + '</span></span>' +
          '<span class="am"><span class="amt' + (m.end < 0 ? ' neg' : '') + '">' + est(m.end) + '</span>' + (m.status !== 'ok' ? '<span class="ph-tag ' + (m.status === 'short' ? 'bad' : 'warn') + '">' + (m.status === 'short' ? 'Short' : 'Tight') + '</span>' : '') + '</span></button>';
      }).join('') + '</div></section>' +
      '<p class="hint" style="text-align:center">Worked out from your balances today, recurring income and bills, loans, savings targets, planned expenses and the last 3 months of spending. Nothing here is edited by hand.</p>';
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

/* ================= add / edit sheet: amount, category, and one line for everything else (guessed) ================= */
const listOf = (kind, cur, pick) => (App.opt[kind] || []).filter(x => (x.active !== 0 || String(x.id) === String(cur)) && (!pick || pick(x)));
const parseAmt = s => { const n = Number(String(s || '').replace(/[,₹\s]/g, '')); return isFinite(n) ? n : NaN; };
const SHORT = { expense: 'Expense', income: 'Income', savings: 'Savings', loan: 'Loan', transfer: 'Transfer' };
const KEYS_PAD = ['1', '2', '3', 'del', '4', '5', '6', '+', '7', '8', '9', '=', '.', '0', '00', 'ok'];
const KEY_LABEL = { del: '⌫', ok: '✓' }, KEY_ARIA = { del: 'Delete digit', '.': 'Decimal point', '+': 'Add another amount', '=': 'Add them up', '00': 'Double zero', ok: 'Save' };
const totalOf = s => Math.round(String(s || '').split('+').reduce((t, x) => t + (Number(x) || 0), 0) * 100) / 100;   // "120+200" -> 320
const fmtTyped = s => { if (!s) return '0'; const [i, f] = s.split('.'); return Number(i || 0).toLocaleString('en-IN') + (f !== undefined ? '.' + f : ''); };

/* App.quickAdd({ entry, preset, amount }) — entry: edit / delete / confirm that row; preset: starting values; amount: starting amount. */
/* ways of paying as little pictures (#28, style C): drawn for RuPeace, no official logos (UPI, card networks) */
const PM_KEY = { 'UPI': 'upi', 'Bank transfer': 'bt', 'Debit card': 'dc', 'Credit card': 'cc', 'Cash': 'cash', 'Auto-debit': 'ad', 'Cheque': 'chq', 'Other': 'oth' };
const PM_SHORT = { 'Bank transfer': 'Transfer', 'Debit card': 'Debit', 'Credit card': 'Credit', 'Auto-debit': 'Auto' };
const RING = ' style="stroke:var(--pm-ring)"';
const RUP = (x, y, size, fill) => '<text x="' + x + '" y="' + y + '" text-anchor="middle" font-family="Segoe UI,Roboto,Inter,sans-serif" font-weight="800" font-size="' + size + '" fill="' + fill + '">₹</text>';
const AD_LOOP = '<path d="M31 15.5a9 9 0 0 0-15.6 3"/><path d="M15 13.5v5.2h5.2"/><path d="M17 27.5a9 9 0 0 0 15.6-3"/><path d="M33 29.5v-5.2h-5.2"/>';
const PM_ART = {
  upi: '<g transform="translate(24 24) scale(1.2) translate(-24 -24)"><rect x="9.5" y="9.5" width="29" height="29" rx="4" fill="#fff"/><rect x="12" y="12" width="8" height="8" rx="1.6" fill="#1f2937"/><rect x="13.7" y="13.7" width="4.6" height="4.6" rx=".8" fill="#fff"/><rect x="14.8" y="14.8" width="2.4" height="2.4" fill="#1f2937"/><rect x="28" y="12" width="8" height="8" rx="1.6" fill="#1f2937"/><rect x="29.7" y="13.7" width="4.6" height="4.6" rx=".8" fill="#fff"/><rect x="30.8" y="14.8" width="2.4" height="2.4" fill="#1f2937"/><rect x="12" y="28" width="8" height="8" rx="1.6" fill="#1f2937"/><rect x="13.7" y="29.7" width="4.6" height="4.6" rx=".8" fill="#fff"/><rect x="14.8" y="30.8" width="2.4" height="2.4" fill="#1f2937"/>' +
    '<g fill="#1f2937"><rect x="22.2" y="12.4" width="2.4" height="2.4"/><rect x="22.2" y="16.4" width="2.4" height="2.4"/><rect x="12.4" y="22.2" width="2.4" height="2.4"/><rect x="16.4" y="22.2" width="2.4" height="2.4"/><rect x="31" y="22.4" width="2.4" height="2.4"/><rect x="33.4" y="30.6" width="2.4" height="2.4"/><rect x="29.4" y="33.4" width="2.4" height="2.4"/><rect x="22.4" y="31.4" width="2.4" height="2.4"/></g>' +
    '<rect x="19" y="19" width="10" height="10" rx="2.6" fill="#16a34a" stroke="#fff" stroke-width="1.2"/>' + RUP(24, 27.3, 8.5, '#fff') + '</g>',
  bt: '<path d="M11 5h26a2 2 0 0 1 2 2v33l-3.4-2.4-3.3 2.4-3.3-2.4-3.3 2.4-3.4-2.4-3.3 2.4-3.3-2.4L9 40V7a2 2 0 0 1 2-2Z" fill="#fff" stroke="#94a3b8" stroke-width="1.3" stroke-linejoin="round"/><path d="M11 5h26a2 2 0 0 1 2 2v6H9V7a2 2 0 0 1 2-2Z" fill="#0ea5e9"/><text x="24" y="11.6" text-anchor="middle" font-family="Inter,Segoe UI,Roboto,sans-serif" font-weight="800" font-size="5.6" fill="#fff">NEFT</text><path d="M13.5 19h15M13.5 24h11M13.5 29h13" stroke="#cbd5e1" stroke-width="1.8" stroke-linecap="round"/><circle cx="36" cy="35" r="8.5" fill="#16a34a" stroke-width="2"' + RING + '/><path d="M31.9 35.3l3 2.9 5.2-5.6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',   // a NEFT transfer slip with a tick (#29)
  dc: '<defs><linearGradient id="gdc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#38bdf8"/><stop offset="1" stop-color="#2563eb"/></linearGradient></defs><rect x="4" y="11" width="40" height="26" rx="4.5" fill="url(#gdc)"/><rect x="9" y="18" width="8.5" height="6.5" rx="1.6" fill="#fcd34d"/><path d="M9 21.2h8.5M13.2 18v6.5" stroke="#d4a017" stroke-width=".8"/><g fill="#e0f2fe"><circle cx="10" cy="31" r="1.1"/><circle cx="13" cy="31" r="1.1"/><circle cx="16" cy="31" r="1.1"/><rect x="20" y="30" width="10" height="2" rx="1"/></g><text x="39" y="17.5" text-anchor="end" font-family="Inter,Segoe UI,Roboto,sans-serif" font-weight="800" font-size="5.5" fill="#e0f2fe">DEBIT</text>',
  cc: '<defs><linearGradient id="gcc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fb7185"/><stop offset="1" stop-color="#9333ea"/></linearGradient></defs><rect x="4" y="11" width="40" height="26" rx="4.5" fill="url(#gcc)"/><rect x="9" y="18" width="8.5" height="6.5" rx="1.6" fill="#fcd34d"/><path d="M9 21.2h8.5M13.2 18v6.5" stroke="#d4a017" stroke-width=".8"/><path d="M26 29a3 3 0 0 1 0 4.2M28.6 27.8a5.2 5.2 0 0 1 0 6.6" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/><g fill="#fde7f3"><rect x="9" y="30" width="14" height="2.2" rx="1.1"/></g><text x="39.5" y="17.3" text-anchor="end" font-family="Inter,Segoe UI,Roboto,sans-serif" font-weight="800" font-size="5" letter-spacing="-.1" fill="#fff">CREDIT</text>',
  cash: '<rect x="6" y="9" width="36" height="20" rx="2.5" fill="#15803d" transform="rotate(-8 24 19)"/><rect x="4" y="15" width="40" height="22" rx="2.5" fill="#22c55e"/><rect x="6.5" y="17.5" width="35" height="17" rx="1.5" fill="none" stroke="#bbf7d0" stroke-width="1"/><circle cx="24" cy="26" r="6.5" fill="#dcfce7"/><text x="24" y="29.5" text-anchor="middle" font-family="Segoe UI,Roboto,Inter,sans-serif" font-weight="800" font-size="10" fill="#15803d">₹</text><circle cx="11" cy="26" r="2" fill="#bbf7d0"/><circle cx="37" cy="26" r="2" fill="#bbf7d0"/>',
  ad: '<defs><linearGradient id="gau" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6366f1"/><stop offset="1" stop-color="#4338ca"/></linearGradient></defs><rect x="5" y="5" width="38" height="38" rx="10" fill="url(#gau)"/>' +
    '<g fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">' + AD_LOOP + '</g>' + RUP(24, 25.6, 9, '#c7d2fe') +
    '<text x="24" y="39.6" text-anchor="middle" font-family="Inter,Segoe UI,Roboto,sans-serif" font-weight="800" font-size="6.4" letter-spacing=".4" fill="#e0e7ff">AUTO</text>',
  chq: '<rect x="2.5" y="12" width="38" height="22" rx="2" fill="#fdf4dc" stroke="#e2c98d" stroke-width="1"/><rect x="2.5" y="12" width="38" height="5" rx="2" fill="#93c5fd"/><path d="M6 22h13M6 26.5h9" stroke="#60a5fa" stroke-width="1.4" stroke-linecap="round"/><rect x="27" y="20" width="10" height="5" rx="1" fill="#fff" stroke="#93c5fd" stroke-width="1"/><path d="M20 30c1.4-2.2 2.6-2.2 3 0 .4 1.6 1.4 1.6 2.4 0 .7-1.1 1.4-1.1 2 .2" fill="none" stroke="#1e3a8a" stroke-width="1.3" stroke-linecap="round"/>' +
    '<g transform="rotate(-40 38 30)"><rect x="35.5" y="18" width="5" height="18" rx="1.2" fill="#1f2937"/><path d="M35.5 36h5l-2.5 5Z" fill="#fbbf24"/><rect x="35.5" y="18" width="5" height="3" fill="#ef4444"/></g>',
  oth: '<circle cx="13" cy="24" r="5" fill="#f472b6"/><circle cx="24" cy="24" r="5" fill="#60a5fa"/><circle cx="35" cy="24" r="5" fill="#34d399"/>',
};
let pmN = 0;
App.payArt = m => { const n = ++pmN; return '<svg class="pm-art" viewBox="2 2 44 44" aria-hidden="true">' + PM_ART[PM_KEY[m] || 'oth'].replace(/#?\bg(dc|cc|au|up)\b/g, x => x + n) + '</svg>'; };
App.payShort = m => PM_SHORT[m] || m || '';
/* on Activity rows (#29) every way of paying and every bank is a tag of one size (TAG_W x 22), so they line up row
   after row. Pictures that are rectangles already (the cards, the cheque, the cash note) keep their own design, drawn
   to that size; the others are a small picture and the word where both fit, else the word alone */
const TAG_W = 38;
const tagSvg = (id, c1, c2, inner, n) => '<svg class="et-pr" viewBox="0 0 ' + TAG_W + ' 22" width="' + TAG_W + '" height="22" aria-hidden="true"><defs><linearGradient id="' + id + n + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/></linearGradient></defs><rect width="' + TAG_W + '" height="22" rx="5" fill="url(#' + id + n + ')"/>' + inner + '</svg>';
const tagWord = (x, w, size, fill) => '<text x="' + x + '" y="' + (11 + size * 0.36).toFixed(2) + '" text-anchor="middle" font-family="Inter,Segoe UI,Roboto,sans-serif" font-weight="800" font-size="' + size + '" letter-spacing=".1" fill="' + (fill || '#fff') + '">' + w + '</text>';
const tagArt = (art, n) => '<svg class="et-pr" viewBox="0 0 ' + TAG_W + ' 22" width="' + TAG_W + '" height="22" aria-hidden="true">' + art.replace(/#?gt(dc|cc)/g, x => x + n) + '</svg>';
const CARD_W = (id, c1, c2, inner) => '<defs><linearGradient id="gt' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/></linearGradient></defs><rect width="38" height="22" rx="4" fill="url(#gt' + id + ')"/>' +
  '<rect x="4.3" y="6.6" width="7.4" height="6" rx="1.5" fill="#fcd34d"/><path d="M4.3 9.6h7.4M8 6.6v6" stroke="#d4a017" stroke-width=".7"/>' + inner;
const TAG_ART = {
  dc: CARD_W('dc', '#38bdf8', '#2563eb', '<g fill="#e0f2fe"><circle cx="5.3" cy="17" r="1"/><circle cx="8" cy="17" r="1"/><circle cx="10.7" cy="17" r="1"/><rect x="13.4" y="16.1" width="8.5" height="1.8" rx=".9"/></g><text x="34.6" y="8.2" text-anchor="end" font-family="Inter,Segoe UI,Roboto,sans-serif" font-weight="800" font-size="4.9" fill="#e0f2fe">DEBIT</text>'),
  cc: CARD_W('cc', '#fb7185', '#9333ea', '<rect x="4.3" y="16" width="12" height="1.9" rx=".95" fill="#fde7f3"/><path d="M19 14.9a2.6 2.6 0 0 1 0 3.6M21.3 13.8a4.5 4.5 0 0 1 0 5.8" fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round"/><text x="34.9" y="8" text-anchor="end" font-family="Inter,Segoe UI,Roboto,sans-serif" font-weight="800" font-size="4.7" letter-spacing="-.1" fill="#fff">CREDIT</text>'),
  chq: '<rect x=".5" y=".5" width="37" height="21" rx="3" fill="#fdf4dc" stroke="#e2c98d"/><path d="M.5 5V3.5a3 3 0 0 1 3-3h31a3 3 0 0 1 3 3V5Z" fill="#93c5fd"/><path d="M4.3 10h11M4.3 14.2h7.5" stroke="#60a5fa" stroke-width="1.3" stroke-linecap="round"/><rect x="24" y="8" width="10" height="5" rx="1" fill="#fff" stroke="#93c5fd"/><path d="M19.5 18c1.4-2.2 2.6-2.2 3 0 .4 1.6 1.4 1.6 2.4 0 .7-1.1 1.4-1.1 2 .2" fill="none" stroke="#1e3a8a" stroke-width="1.2" stroke-linecap="round"/>',
  cash: '<rect width="38" height="22" rx="3" fill="#22c55e"/><rect x="2.5" y="2.5" width="33" height="17" rx="1.6" fill="none" stroke="#bbf7d0"/><circle cx="19" cy="11" r="6" fill="#dcfce7"/>' + RUP(19, 14.3, 9, '#15803d') + '<circle cx="7.5" cy="11" r="2" fill="#bbf7d0"/><circle cx="30.5" cy="11" r="2" fill="#bbf7d0"/>',
};
App.cashTag = () => '<span class="et-pw" title="Cash">' + tagArt(TAG_ART.cash, ++pmN) + '</span>';
const PM_TILE = {
  upi: ['#22c55e', '#0f766e', '<circle cx="8.5" cy="11" r="4.4" fill="#fbbf24"/>' + RUP(8.5, 14.1, 6.6, '#92400e') + tagWord(24.6, 'UPI', 9.2)],
  ad: ['#6366f1', '#4338ca', '<g transform="translate(7.8 11) scale(.37) translate(-24 -21.5)" fill="none" stroke="#fff" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round">' + AD_LOOP + '</g>' + tagWord(24.8, 'AUTO', 7)],
  bt: ['#0ea5e9', '#0369a1', '<path d="M5 5h7.5v12l-1.25-.9-1.25.9-1.25-.9-1.25.9-1.25-.9L5 17Z" fill="#fff"/><path d="M6.6 8.3h4.3M6.6 10.8h3.2M6.6 13.3h3.8" stroke="#7dd3fc" stroke-width=".9" stroke-linecap="round"/>' + tagWord(25.2, 'NEFT', 7.4)],
  oth: ['#64748b', '#334155', tagWord(19, 'OTHER', 8)],
};
App.payTag = m => {
  if (TAG_ART[PM_KEY[m]]) return tagArt(TAG_ART[PM_KEY[m]], ++pmN);
  const k = PM_TILE[PM_KEY[m]] ? PM_KEY[m] : 'oth', t = PM_TILE[k];
  return tagSvg('gt' + k, t[0], t[1], t[2], ++pmN);
};
/* an account as a small round: its bank's letters on the bank's / card's own colours (no logos); cash is the cash picture */
/* a bank in words on its own colour (Activity rows, #29): plain, the card's pattern left out */
App.acctTag = a => {
  if (!a) return '';
  if (a.kind === 'cash') return App.cashTag();
  const lk = App.cardLook ? App.cardLook(a) : null;
  let t = String((lk && lk.bankShort) || '').split(' ')[0];
  if (!t || t.length > 8) t = String(a.name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w.charAt(0)).join('').toUpperCase() || '?';
  const bs = String((lk && lk.bg) || ''), base = bs.slice(Math.max(0, bs.lastIndexOf('linear-gradient(')));   // the bottom layer is the card's own colour; the layers above are light spots and stripes
  const bg = lk && (base.match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/i) || bs.match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/i) || [])[0];
  return '<span class="et-b l' + Math.max(4, t.length) + '" title="' + App.esc(a.name) + '"' + (bg ? ' style="background:' + bg + ';color:' + (lk.ink || (lk.light ? '#1b1f22' : '#fff')) + '"' : '') + '>' + App.esc(t) + '</span>';
};
App.acctRound = (a, cls) => {
  if (!a) return '';
  if (a.kind === 'cash') return '<span class="' + cls + ' pm">' + App.payArt('Cash') + '</span>';
  const lk = App.cardLook ? App.cardLook(a) : null;
  let t = String((lk && lk.bankShort) || '').split(' ')[0];
  if (!t || t.length > 6) t = String(a.name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w.charAt(0)).join('').toUpperCase() || '?';
  const st = lk ? 'background:' + lk.bg + ';color:' + (lk.ink || (lk.light ? '#1b1f22' : '#fff')) : '';
  return '<span class="' + cls + ' bank l' + Math.max(2, t.length) + '" style="' + st + '">' + App.esc(t) + '</span>';
};

/* p97: who a spend is for, and the event it is part of, filled in by themselves.
   Who: the person 3 of the last 4 were for (App.forOfList). A category's last 4 spends on +; a shop's last 4 picks for
   bank texts (core/phone-sms.js), where a shop with only one or two picks takes them if they agree. Family otherwise.
   Event: while one is on (between its dates) a spend is part of it, the shortest when two are on. Kept out: a category
   with a recurring bill (rent, a school fee), a shop someone took off that event (✕, App.evOutAdd), and for bank texts a
   shop paid before the event began (the caller's before()). */
App.forOfList = (l, few) => {
  l = (l || []).slice(-4);
  const live = id => ((App.opt && App.opt.people) || []).some(p => Number(p.id) === id && p.active !== 0);
  const n = {}; l.forEach(x => { if (x > 0) n[x] = (n[x] || 0) + 1; });
  const top = Object.keys(n).map(Number).find(x => n[x] >= 3 || (few && l.length <= 2 && n[x] === l.length));
  return top && live(top) ? top : null;
};
App.payeeKey = p => String(p || '').toLowerCase().replace(/[^a-z]/g, '').replace(/^(mr|mrs|ms)/, '');   // as core/phone-sms.js pkey
let recCats = null, recAt = 0;                                       // categories with a recurring bill
App.loadRecCats = async () => {
  if (recCats && Date.now() - recAt < 300000) return recCats;
  try { const r = await App.api.get('/api/setup/recurring'); recCats = new Set((r.rows || []).filter(x => x.active !== 0 && x.type === 'expense' && x.category_id).map(x => Number(x.category_id))); recAt = Date.now(); }
  catch (e) { recCats = recCats || new Set(); }
  return recCats;
};
App.evOut = () => { try { return JSON.parse(store.get('ev.out')) || {}; } catch (e) { return {}; } };                     // "<event id>|<shop>": taken off that event (synced: core/phone-sms.js)
App.evOutAdd = (evId, pk) => { if (!evId || !pk) return; const o = App.evOut(); o[evId + '|' + pk] = 1; store.set('ev.out', JSON.stringify(o)); if (App.sms && App.sms.learnChanged) App.sms.learnChanged(); };
App.eventFor = (date, o = {}) => {
  if (!date) return null;
  const out = App.evOut(), cid = Number(o.category_id) || 0;
  if (cid && recCats && recCats.has(cid)) return null;
  const on = (o.events || App.events || []).filter(e => e.start_date && date >= e.start_date && date <= (e.end_date || e.start_date))
    .filter(e => !(o.pk && (out[e.id + '|' + o.pk] || (o.before && o.before(o.pk, e.start_date)))));
  const len = e => Date.parse(e.end_date || e.start_date) - Date.parse(e.start_date);
  return on.sort((a, b) => len(a) - len(b) || (a.start_date < b.start_date ? 1 : -1))[0] || null;
};

/* ---------- Shared trips (p99): an event shared with others. Its spends are split between "us" and the others on it
   (names only); only our part is spending. A spend we paid stays whole (the bank matches it) and its others' part is a
   linked row with a minus amount and no account (refund_of = the spend, split {k:'o'}); a spend someone else paid is
   our part only, with no account. A settle-up is a transfer with only our side (split {set: key}). ---------- */
App.trip = (() => {
  const r2 = x => Math.round(x * 100) / 100;
  const of = ev => { if (!ev || !ev.shared) return null; try { const s = JSON.parse(ev.shared); return s && s.on !== false && Array.isArray(s.p) && s.p.length ? s : null; } catch (e) { return null; } };
  const on = ev => { try { const s = JSON.parse(ev.shared || ''); return s && Array.isArray(s.p) && s.p.length ? Object.assign({}, ev, { shared: JSON.stringify(Object.assign({}, s, { on: true })) }) : null; } catch (e) { return null; } };   // the event as if shared (its sharing turned off)
  const people = ev => { const s = of(ev); return s ? [{ k: 'us', n: 'Us', s: Number(s.us) || 1 }].concat(s.p.map(p => ({ k: p.k, n: p.n, s: Number(p.s) || 1 }))) : []; };
  const nameOf = (ev, k) => (k === 'us' ? 'You' : ((of(ev) || { p: [] }).p.find(p => p.k === k) || {}).n || 'Someone');
  const spec = e => { try { const x = JSON.parse((e && e.split) || ''); return x && typeof x === 'object' ? x : null; } catch (x) { return null; } };
  const COLORS = ['#7c5cd6', '#d0782a', '#3a86c8', '#c2477a', '#5d9b3c', '#a36b2b'];
  const color = (ev, k) => (k === 'us' ? '#0f9488' : COLORS[Math.max(0, (of(ev) || { p: [] }).p.findIndex(p => p.k === k)) % COLORS.length]);
  const face = (ev, k, cls) => '<span class="' + (cls || '') + ' trip-face" style="background:' + color(ev, k) + '">' + App.esc(k === 'us' ? 'U' : (nameOf(ev, k) || '?').trim().charAt(0).toUpperCase()) + '</span>';
  /* each key's part of a bill t: exact amounts (a), or by shares (w; default everyone at their shares). Paise left over by rounding go to the last one */
  const parts = (t, sp, ev) => {
    const out = {};
    if (sp && sp.a) { Object.keys(sp.a).forEach(k => { if (Number(sp.a[k]) > 0) out[k] = r2(Number(sp.a[k])); }); return out; }
    const w = (sp && sp.w) || Object.fromEntries(people(ev).map(p => [p.k, p.s]));
    const keys = Object.keys(w).filter(k => Number(w[k]) > 0), tot = keys.reduce((x, k) => x + Number(w[k]), 0);
    if (!tot) return out;
    let left = Math.round(t * 100);
    keys.forEach((k, i) => { const c = i === keys.length - 1 ? left : Math.round(t * 100 * Number(w[k]) / tot); out[k] = c / 100; left -= c; });
    return out;
  };
  /* what each one is owed (+) or owes (−) on the trip, from its spends, its settle-ups and what the others settled between them */
  const balances = (ev, entries) => {
    const net = {}, add = (k, x) => { net[k] = r2((net[k] || 0) + x); };
    let paid = 0, share = 0, total = 0;
    people(ev).forEach(p => { net[p.k] = 0; });
    (entries || []).filter(e => e.event_id === ev.id && e.status === 'done').forEach(e => {
      const sp = spec(e); if (!sp) return;
      if (sp.set) { const a = Number(e.amount) || 0; if (e.to_account_id && !e.account_id) { add(sp.set, a); add('us', -a); } else { add('us', a); add(sp.set, -a); } return; }
      if (sp.k || !sp.by || e.type !== 'expense') return;
      const t = Number(sp.t) || Number(e.amount) || 0, pt = parts(t, sp, ev);
      add(sp.by, t); Object.keys(pt).forEach(k => add(k, -pt[k]));
      total += t; if (sp.by === 'us') paid += t; share += pt.us || 0;
    });
    ((of(ev) || {}).done || []).forEach(x => { add(x.f, Number(x.a) || 0); add(x.t, -(Number(x.a) || 0)); });
    return { net, paid: r2(paid), share: r2(share), total: r2(total) };
  };
  /* the fewest payments that make it even: the one who owes most pays the one owed most, and so on */
  const settle = net => {
    const cr = Object.keys(net).filter(k => net[k] > 0.5).map(k => ({ k, a: net[k] })).sort((x, y) => y.a - x.a);
    const dr = Object.keys(net).filter(k => net[k] < -0.5).map(k => ({ k, a: -net[k] })).sort((x, y) => y.a - x.a);
    const out = [];
    let i = 0, j = 0;
    while (i < dr.length && j < cr.length) {
      const a = r2(Math.min(dr[i].a, cr[j].a));
      if (a > 0.5) out.push({ f: dr[i].k, t: cr[j].k, a });
      dr[i].a = r2(dr[i].a - a); cr[j].a = r2(cr[j].a - a);
      if (dr[i].a <= 0.5) i++; if (cr[j].a <= 0.5) j++;
    }
    return out;
  };
  /* after a spend on a shared trip is saved: its others' part (a spend we paid), made, changed or removed to fit */
  const others = async (id, b, ev, oldDate) => {
    if (!id) return;
    const sp = spec(b), whole = Math.abs(Number(b.amount) || 0);
    const want = sp && sp.by === 'us' && !sp.k ? r2(whole - (parts(whole, sp, ev).us || 0)) : 0;
    const days = [b.date, oldDate || b.date].sort();
    let mine = [];
    try { mine = ((await App.api.get('/api/ledger?' + App.qs({ from: days[0], to: days[1] }))).entries || []).filter(e => e.refund_of === id && /"k":"o"/.test(e.split || '')); } catch (e) { /* made below */ }
    const body = { date: b.date, type: 'expense', category_id: b.category_id || null, description: 'Others’ share' + (b.description ? ' · ' + b.description : ''), amount: -want,
      refund_of: id, person_id: b.person_id || null, method: '', account_id: null, for_id: b.for_id || null, event_id: b.event_id || null, split: '{"k":"o"}' };
    if (want > 0.004) { if (mine[0]) await App.api.put('/api/ledger/' + mine[0].id, body); else await App.api.post('/api/ledger', body); mine = mine.slice(1); }
    for (const x of mine) await App.api.del('/api/ledger/' + x.id);
  };
  /* every shared trip's to-get-back (+) or you-owe (−), for Worth: [{ev, net}] */
  const owed = async () => {
    const evs = ((await App.api.get('/api/events')).events || []).filter(of); if (!evs.length) return [];
    const from = evs.map(e => e.start_date).sort()[0], to = App.today();
    const ents = (await App.api.get('/api/ledger?' + App.qs({ from: App.addMonths(from.slice(0, 7), -2) + '-01', to: to < from ? from : to }))).entries || [];
    return evs.map(ev => ({ ev, net: balances(ev, ents).net.us || 0 })).filter(x => Math.abs(x.net) > 0.5);
  };
  /* the trip's people or shares changed: every spend split by shares gets its parts again (the others' part of a spend
     we paid; our part of one someone else paid, which is its amount) */
  const range = ev => ({ from: App.addMonths(String(ev.start_date).slice(0, 7), -2) + '-01', to: ev.end_date && ev.end_date > App.today() ? ev.end_date : App.today() });
  const entriesOf = async ev => ((await App.api.get('/api/ledger?' + App.qs(range(ev)))).entries || []).filter(e => e.event_id === ev.id);
  const resync = async ev => {
    if (!of(ev)) return 0;
    let n = 0;
    for (const e of await entriesOf(ev)) {
      const sp = spec(e); if (!sp || sp.k || sp.set || !sp.by || e.type !== 'expense') continue;
      const t = Number(sp.t) || Number(e.amount) || 0, mine = parts(t, sp, ev).us || 0;
      if (sp.by === 'us') { await others(e.id, e, ev); n++; }
      else {
        const ch = {}; if (Math.abs(mine - Number(e.amount)) > 0.004 && mine > 0) ch.amount = mine;
        if (sp.n !== nameOf(ev, sp.by)) ch.split = JSON.stringify(Object.assign({}, sp, { n: nameOf(ev, sp.by) }));   // renamed
        if (Object.keys(ch).length) { await App.api.put('/api/ledger/' + e.id, ch); n++; }
      }
    }
    return n;
  };
  /* is a trip person in any spend, settle-up or "done" on it? (then they can't be taken off) */
  const uses = async (ev, k) => {
    if (((of(ev) || {}).done || []).some(x => x.f === k || x.t === k)) return true;
    return (await entriesOf(ev)).some(e => { const sp = spec(e); return sp && !sp.k && (sp.by === k || sp.set === k || (sp.w && Number(sp.w[k]) > 0) || (sp.a && Number(sp.a[k]) > 0) || (sp.by && !sp.w && !sp.a)); });   // an even split has everyone
  };
  return { of, on, people, nameOf, spec, parts, balances, settle, others, owed, face, color, resync, uses, entriesOf };
})();

App.quickAdd = async ({ entry = null, preset = {}, amount = null, desc: descPreset = '', extra = null, onSaved = null, note = '', refund = false, of = null, matched = false } = {}) => {   // note: html above the amount (a bank text in foreign money)
   // extra: more fields for a new entry (source); onSaved(body) after a save
   // refund (p94): money back on a purchase, saved as a spend with a minus amount; of: the purchase it came back on (its
   // details fill the form); matched: a bank text found that purchase. A saved refund (amount < 0) opens as Edit refund.
  if (!App.opt) await App.loadOptions();
  App.qaResume = null;
  if (entry && /"set"/.test(entry.split || '') && App.tripSettle) {   // p99: a settle-up opens as one
    try { const ev = ((await App.api.get('/api/events')).events || []).find(x => x.id === entry.event_id); if (ev) return App.tripSettle(ev, null, () => {}, entry); } catch (e) { /* opens as it is */ }
  }
  if (entry && /"k":"o"/.test(entry.split || '') && entry.refund_of) {   // p99: the others' part of a shared-trip spend: open the spend itself
    try { const m = ((await App.api.get('/api/ledger?' + App.qs({ from: App.addMonths(entry.date.slice(0, 7), -1) + '-01', to: entry.date }))).entries || []).find(x => x.id === entry.refund_of); if (m) return App.quickAdd({ entry: m, onSaved }); } catch (e) { /* opens as it is */ }
  }
  const edit = !!entry, pending = edit && entry.status === 'pending', today = App.today();
  const rf = refund || (edit && entry.type === 'expense' && Number(entry.amount) < 0);
  const buyOf = p => (p ? { id: p.id, date: p.date, amount: Number(p.amount), name: String(p.name || p.description || '').trim() || p.category || 'Purchase',
    account_id: p.account_id || null, category_id: p.category_id || null, refunded: Number(p.refunded) || 0 } : null);
  let rof = rf ? (edit ? buyOf(entry.refund_for) : buyOf(of)) : null;    // the purchase this refund is linked to
  if (rf && !edit) {
    preset = Object.assign({}, of ? { category_id: of.category_id || null, account_id: of.account_id || null, method: of.method || null, person_id: of.person_id || null,
      for_id: of.for_id || null, event_id: of.event_id || null } : {}, preset, { type: 'expense' });
    if (of && amount == null) amount = Math.round((Number(of.amount) - (Number(of.refunded) || 0)) * 100) / 100;
    if (of && !descPreset) descPreset = 'Refund · ' + rof.name;
  }
  const people = listOf('people', entry && entry.person_id);
  const me = App.me(), last = Number(store.get('ff.lastBy')) || null;
  const payer = p => p && App.isPayer(p.id);                     // only people who earn pay (or receive)
  const defBy = (payer(me) && me.id) || (people.find(p => p.id === last && payer(p)) || {}).id || (people.find(payer) || {}).id || (people[0] || {}).id || null;
  const KEYS = ['date', 'type', 'category_id', 'person_id', 'method', 'account_id', 'to_account_id', 'loan_id', 'loan_part', 'savings_id', 'for_id', 'event_id'];
  let evs = App.events || [];                                       // Events (Ahead → Events): a spend can be linked to one
  const v = edit ? Object.fromEntries(KEYS.map(k => [k, entry[k] == null || entry[k] === '' ? null : entry[k]]))
    : Object.assign({ date: today, type: 'expense', category_id: null, person_id: defBy, method: null, account_id: null, to_account_id: null, loan_id: null, loan_part: 'emi', savings_id: null, for_id: null, event_id: null }, preset);
  /* p99, a shared trip: sp = how this spend is split ({by: 'us' or a trip person's key, w: {key: shares}} or {by, a: {key: amount}};
     {none: true} = only ours). A spend someone else on the trip paid shows the whole bill; only our part is saved as the amount */
  const tripEv = () => {
    if (v.type !== 'expense' || rf) return null;
    const e = evs.find(x => eq(x.id, v.event_id)); if (!e) return null;
    if (App.trip.of(e)) return e;
    // a spend split before the trip's sharing was turned off keeps working as split (its people are still on the event)
    if (edit && entry.split && eq(entry.event_id, e.id)) { const on = App.trip.on(e); if (on) return on; }
    return null;
  };
  let sp = edit ? App.trip.spec(entry) : null, evLoaded = !!App.events;

  if (sp && (sp.k || sp.set)) sp = null;
  const spOther = () => !!(sp && sp.by && sp.by !== 'us' && !sp.none && tripEv());
  let amt = edit ? String(Math.round(Math.abs(sp && sp.by && sp.by !== 'us' && Number(sp.t) > 0 ? sp.t : entry.amount) * 100) / 100) : amount != null ? String(amount) : '';
  let desc = edit ? entry.description || '' : descPreset || '';
  let u = usage || blankUsage(), showAll = false, busy = false, more = false;
  const touched = {};
  Object.keys(preset).forEach(k => { touched[k] = true; });

  /* only the accounts of whoever paid (By), and shared ones such as the cash box: nobody pays from another person's account.
     If that person has none of the kind, all of them, so the entry can still be saved */
  const ownOk = (a, cur) => !a.owner_id || !v.person_id || eq(a.owner_id, v.person_id) || eq(a.id, cur);
  const accountsFor = (method, cur) => {
    const kindOk = a => (v.type === 'transfer' ? true : method === 'Credit card' ? a.kind === 'card' : method === 'Cash' ? a.kind === 'cash'
      : method && method !== 'Other' ? a.kind === 'bank' || a.kind === 'wallet' : a.kind !== 'card');
    const mine = listOf('accounts', cur, a => kindOk(a) && ownOk(a, cur));
    return mine.length ? mine : listOf('accounts', cur, kindOk);
  };
  const usualAccount = method => {                                    // the account used most with this way of paying
    const opts = accountsFor(method, null), m = (u.acctMeth || {})[method] || {};
    let best = null, n = 0;
    opts.forEach(a => { if ((m[a.id] || 0) > n) { n = m[a.id]; best = a.id; } });
    return best;
  };
  const defAccount = () => {
    const opts = accountsFor(v.method, null);
    if (!opts.length) return null;
    const usual = usualAccount(v.method);
    if (usual) return usual;
    const lastA = u.lastAcct[v.method];
    if (lastA && opts.some(a => a.id === lastA)) return lastA;
    if (v.method === 'Cash') { const c = opts.find(a => a.kind === 'cash'); if (c) return c.id; }
    if (opts.length === 1) return opts[0].id;
    const mine = opts.find(a => a.owner_id && a.owner_id === v.person_id && a.kind !== 'cash');
    return mine ? mine.id : null;
  };
  // Event: while one is on, a new spend is part of it (App.eventFor); only spends have one
  let evAuto = false, forAuto = false, forByEv = false, forBeforeEv = null;
  /* p98: an event that is for someone makes its spends theirs (Paid for), unless Paid for was picked by hand; off the
     event again, Paid for goes back to what it was */
  const evForApply = () => {
    if (v.type !== 'expense' || rf) return;
    const ev = v.event_id ? evs.find(x => eq(x.id, v.event_id)) : null, p = ev && Number(ev.for_id) > 0 ? Number(ev.for_id) : null;
    if (p) { if (touched.for_id && !forByEv) return; if (!forByEv) forBeforeEv = v.for_id; v.for_id = p; forByEv = true; forAuto = false; }
    else if (forByEv) { v.for_id = forBeforeEv; forByEv = false; }
  };
  const autoEvent = () => {
    if (v.type !== 'expense') { v.event_id = null; return; }
    if (edit || rf || touched.event_id) return evForApply();
    const on = App.eventFor(v.date, { events: evs, category_id: v.category_id, pk: App.payeeKey(desc) });
    v.event_id = on ? on.id : null; evAuto = !!on;
    evForApply();
  };
  const evChoices = () => evs.filter(e => e.state !== 'done' || String(e.id) === String(v.event_id));
  const fitAccount = () => { if (v.account_id && (!touched.account_id || !accountsFor(v.method, null).some(a => a.id === v.account_id))) v.account_id = null; if (!v.account_id) v.account_id = defAccount(); };
  const fillDefaults = () => {   // after a type change on a new entry
    if (!touched.person_id) fitBy();
    if (!v.method) v.method = u.lastMeth[v.type] || (v.type === 'income' ? 'Bank transfer' : 'UPI');
    if (v.account_id && !accountsFor(v.method, null).some(a => a.id === v.account_id)) v.account_id = null;
    if (!v.account_id) v.account_id = defAccount();
    if (!v.category_id && v.type !== 'transfer') { const cs = listOf('categories', null, c => c.type === v.type); if (cs.length === 1) v.category_id = cs[0].id; }
    // a loan or savings category is filled in only when there is just one (it used to take the first of several)
    if (v.type === 'loan') { const ls = listOf('loans'); if (!v.loan_id && ls.length === 1) v.loan_id = ls[0].id; if (!v.loan_part) v.loan_part = 'emi'; }
    if (v.type === 'savings') { const ss = listOf('savings'); if (!v.savings_id && ss.length === 1) v.savings_id = ss[0].id; }
    autoEvent();
  };
  /* picking a category on a new entry: who it is usually for, and how it is usually paid */
  const guessFromCategory = () => {
    if (edit || !v.category_id) return;
    if (v.type === 'expense' && !rf && !touched.for_id) { const f = App.forOfList(u.forCat[v.category_id]); if (forByEv) forBeforeEv = f; else { v.for_id = f; forAuto = !!f; } }   // who 3 of the last 4 were for
    autoEvent();
    const m = u.methCat[v.category_id];
    if (m && !touched.method) { v.method = m; fitAccount(); }
  };

  const eq = (a, b) => String(a) === String(b);
  const chip = (k, val, label, on, emoji) => '<button type="button" class="pchip" data-k="' + k + '" data-v="' + esc(val) + '" aria-pressed="' + !!on + '">' + (emoji ? '<span class="e">' + emoji + '</span>' : '') + '<span>' + esc(label) + '</span></button>';
  const sec = (cap, inner) => '<div class="qa-sec"><div class="qa-cap">' + cap + '</div>' + inner + '</div>';
  const nm = (kind, id) => { const x = (App.opt[kind] || []).find(r => eq(r.id, id)); return x ? x.name : ''; };
  const dateWord = iso => (iso === today ? 'Today' : iso === addDays(today, -1) ? 'Yesterday' : dayLabel(iso));

  /* categories: the 7 used most as icon tiles (the picked one always among them), then More (a picker with search) */
  const byUse = t => listOf('categories', v.category_id, c => c.type === t).map((c, i) => ({ c, n: u.cat[c.id] || 0, i })).sort((a, b) => b.n - a.n || a.i - b.i).map(x => x.c);
  const tile = (c, attr) => '<button type="button" class="qa-tile" ' + attr + ' aria-pressed="' + eq(c.id, v.category_id) + '"><span class="i" style="--ic:' + App.hue(c.name) + '">' + App.iconFor(c.name, v.type) + '</span><span class="n">' + esc(c.name) + '</span></button>';
  const famPay = () => v.type === 'loan' && !!v.loan_id && ((App.opt && App.opt.loans) || []).some(l => eq(l.id, v.loan_id) && l.kind === 'family');
  const drawCats = () => {
    const t = v.type;
    if (famPay()) { famPick(); catsEl.innerHTML = ''; drawFam(); return; }
    if (t === 'transfer') { catsEl.innerHTML = ''; return; }
    if (d && !edit) { const h = d.querySelector('.bs-head h2'); if (h && h.textContent === 'Pay back') h.textContent = 'New ' + (TYPE_WORD[t] || 'entry'); }
    const cats = byUse(t), N = 7;
    let top = cats.length <= N + 1 ? cats : cats.slice(0, N);
    const sel = cats.find(c => eq(c.id, v.category_id));
    if (sel && top.indexOf(sel) < 0) top = top.slice(0, N - 1).concat([sel]);
    const more = cats.length > top.length;
    catsEl.innerHTML = '<div class="qa-grid">' + top.map(c => tile(c, 'data-k="category_id" data-v="' + c.id + '"')).join('') +
      (more ? '<button type="button" class="qa-tile more" data-pickcat><span class="i">' + App.ico('grid') + '</span><span class="n">More</span></button>'
        : top.length < N + 1 ? '<button type="button" class="qa-tile more" data-pickcat><span class="i">' + App.ico('plus') + '</span><span class="n">New</span></button>' : '') + '</div>';
  };
  const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);          // a new category starts with a capital
  const openPicker = () => {
    const t = v.type, all = byUse(t), az = all.slice().sort((a, b) => a.name.localeCompare(b.name));
    const grid = list => '<div class="qa-grid">' + list.map(c => tile(c, 'data-pc="' + c.id + '"')).join('') + '</div>';
    const p = App.bsheet({ title: 'Pick a category', cls: 'qa cat-pick', focus: false, body:
      '<input type="search" class="cp-q" data-q placeholder="Search, or type a new one" autocomplete="off" enterkeyhint="done">' + '<div data-list></div>' });
    const q = p.querySelector('[data-q]'), list = p.querySelector('[data-list]');
    const draw = () => {
      const s = q.value.trim(), sl = s.toLowerCase();
      if (sl) {
        const hits = az.filter(c => c.name.toLowerCase().indexOf(sl) >= 0);
        list.innerHTML = (hits.length ? grid(hits) : '') + (hits.some(c => c.name.toLowerCase() === sl) ? '' : '<button type="button" class="btn cp-add" data-addcat>+ Add "' + esc(s) + '"</button>');
      } else list.innerHTML = (all.length > 8 ? '<div class="qa-cap">Most used</div>' + grid(all.slice(0, 4)) + '<div class="qa-cap">All · A–Z</div>' : '') + grid(az) +
        '<p class="cp-hint">Type above to find one, or to make a new one.</p>';
    };
    draw();
    q.addEventListener('input', draw);
    const pickIt = id => { v.category_id = id; touched.category_id = true; guessFromCategory(); err.textContent = ''; p.close2(); drawAll(); };
    p.addEventListener('click', async e => {
      const b = e.target.closest('[data-pc]'); if (b) return pickIt(Number(b.dataset.pc));
      if (e.target.closest('[data-addcat]')) { try { pickIt(await App.ensureCategory(cap1(q.value.trim()), t)); } catch (ex) { App.toast(ex.message, true); } }
    });
    q.addEventListener('keydown', async e => { if (e.key === 'Enter') { e.preventDefault(); const s = q.value.trim(); if (!s) return; const hit = az.find(c => c.name.toLowerCase() === s.toLowerCase()); if (hit) pickIt(hit.id); else try { pickIt(await App.ensureCategory(cap1(s), t)); } catch (ex) { App.toast(ex.message, true); } } });
  };
  /* the details: a row of dropdowns under the categories (approved): Paid from, date (the app's calendar), event, for,
     who paid (a small face) and a note. Each opens a short list right there, in the Account page's menu style. */
  let ddEl = null;
  // every opener ([data-dd]: the lists, the who-paid face and the note) loses its 'open' mark, or the next tap on it only "closes"
  const ddClose = () => { if (ddEl) { ddEl.remove(); ddEl = null; } d.querySelectorAll('[data-dd].open, .qa-dd.open, [data-typepick].open').forEach(x => x.classList.remove('open')); };
  const ddItem = (val, label, on, sub, ic) => '<button type="button" class="qa-ddi' + (on ? ' on' : '') + (sub ? ' sub' : '') + '" data-dv="' + esc(val) + '">' + (ic || '') + '<span>' + esc(label) + '</span>' + (on ? '<i aria-hidden="true">✓</i>' : '') + '</button>';
  const ddHead = t => '<div class="qa-ddh">' + esc(t) + '</div>';
  const ddOpen = (anchor, html, onPick, cls) => {
    const was = !!ddEl && anchor.classList.contains('open'); ddClose(); if (was) return;
    anchor.classList.add('open');
    ddEl = document.createElement('div'); ddEl.className = 'qa-ddm' + (cls ? ' ' + cls : ''); ddEl.setAttribute('role', 'menu'); ddEl.innerHTML = html;
    ddEl._close = ddClose;                                           // a tap outside the sheet closes it the proper way (core/core.js bsheet)
    d.appendChild(ddEl);
    App.placeMenu(ddEl, d, anchor);
    ddEl.addEventListener('click', e => { const it = e.target.closest('[data-dv]'); if (it) onPick(it.dataset.dv, it); });
    const inp = ddEl.querySelector('input'); if (inp) setTimeout(() => inp.focus(), 30);
  };
  const short = n => String(n || '').split(' ')[0];
  const acctLast4 = id => { const a = (App.opt.accounts || []).find(x => eq(x.id, id)); return a && a.kind === 'card' ? a.last4 || '' : ''; };
  const acctMenu = (key, title, skip) => ddHead(title) + listOf('accounts', v[key], a => !skip || !eq(a.id, skip) || eq(a.id, v[key])).map(a => ddItem(String(a.id), a.name + (a.last4 ? ' ••' + a.last4 : ''), eq(a.id, v[key]), false, App.acctRound(a, 'qa-mini'))).join('');
  const peopleMenu = (key, title, family, list) => ddHead(title) + (family ? ddItem('', 'Family', v[key] == null, false, App.ico('home')) : '') +
    (list || people).filter(p => p.active !== 0 || eq(p.id, v[key])).map(p => ddItem(String(p.id), p.name, eq(p.id, v[key]), false, App.face(p.id, 'qa-mini'))).join('');
  /* who paid or received: the people who earn (Family › Earns), for every kind of entry; everyone when nobody is marked.
     An older entry by someone else keeps them shown, so it can be read and changed */
  const earners = () => people.filter(p => App.isPayer(p.id));
  const byList = () => people.filter(p => App.isPayer(p.id) || eq(p.id, v.person_id));
  const fitBy = () => { const e = earners(); if (!e.length || e.some(p => eq(p.id, v.person_id))) return; const m = App.me(); v.person_id = (m && e.some(p => eq(p.id, m.id)) ? m.id : e[0].id); };
  /* the details as round tokens (#28, E): a small tip above says what each is for, the pick is the round, a short name under it */
  const tok = (key, tip, round, name, o = {}) => '<button type="button" class="tk' + (o.warn ? ' warn' : '') + '" data-dd="' + key + '" aria-label="' + esc(tip.replace(/\n/g, ' ') + ': ' + (o.aria || name)) + '">' +
    '<span class="tk-tip">' + esc(tip) + '</span>' + (o.off ? round : round.replace('</span>', '<s aria-hidden="true"></s></span>')) + '<span class="tk-nm' + (o.off ? ' off' : '') + '">' + esc(name) + '</span></button>';
  const rnd = (inner, cls, style) => '<span class="tk-o ' + (cls || '') + '"' + (style ? ' style="' + style + '"' : '') + '>' + inner + '</span>';
  const dimTok = (key, tip, ic, name, warn) => tok(key, tip, rnd(App.ico(ic), 'dim'), name, { off: true, warn });
  const tint = (ic, hue) => rnd(App.ico(ic), 'tint', '--ic:' + hue);
  const acctOf = id => (App.opt.accounts || []).find(x => eq(x.id, id));
  const acctName = a => {                                                // short, and the last 4 when two would read the same
    const s = short(a.name);
    return a.last4 && (App.opt.accounts || []).some(x => x.id !== a.id && short(x.name) === s) ? '••' + a.last4 : s;   // the round already shows the bank
  };
  const acctTok = (key, tip, id) => { const a = acctOf(id); return a ? tok(key, tip, App.acctRound(a, 'tk-o'), acctName(a), { aria: a.name }) : dimTok(key, tip, 'bank', 'Pick one', true); };
  const personRound = (id, cls) => App.face(id, 'tk-o' + (cls ? ' ' + cls : ''));   // the photo when there is one
  const drawSum = () => {
    const t = v.type, P = [];
    fitSplit();
    const tev = tripEv(), oth = tev && spOther();
    // who paid comes first (it is you unless you change it): the accounts after it are theirs
    if (oth) P.push(tok('by', 'Paid by', App.trip.face(tev, sp.by, 'tk-o'), short(App.trip.nameOf(tev, sp.by)), { aria: App.trip.nameOf(tev, sp.by) }));
    else if (byList().length > 1 || tev) P.push(tok('by', rf ? 'Refund\nfor' : v.type === 'income' ? 'Got by' : 'Paid by', personRound(v.person_id), short(nm('people', v.person_id)) || '?', { aria: nm('people', v.person_id) || 'someone' }));
    if (t === 'transfer') { P.push(acctTok('from', 'From', v.account_id)); P.push(acctTok('to', 'To', v.to_account_id)); }
    else if (!oth) {
      const inc = t === 'income', srcs = accountsFor(v.method, v.account_id);
      const via = rf ? 'Refund\ninto' : inc ? 'Got via' : 'Paid via';
      P.push(v.method ? tok('how', via, rnd(App.payArt(v.method), 'pm'), App.payShort(v.method), { aria: v.method }) : dimTok('how', via, 'card', 'Pick one', true));
      if (!(v.method === 'Cash' && srcs.length <= 1) && srcs.length) P.push(acctTok('src', rf ? 'Back\ninto' : inc ? 'Into' : 'From', v.account_id));
    }
    if (t === 'loan') {
      const part = (PARTS.find(x => x[0] === v.loan_part) || [])[1] || 'EMI';
      P.push(v.loan_id ? tok('loan', famPay() ? 'Pay back' : part === 'EMI' ? 'Loan' : part, tint(famPay() ? 'family' : 'bank', '#dd7272'), short(nm('loans', v.loan_id)), { aria: nm('loans', v.loan_id) + ', ' + part }) : dimTok('loan', 'Loan', 'bank', 'Pick one', true));
    }
    if (t === 'savings') P.push(v.savings_id ? tok('sav', 'Into', tint('piggy', '#3fb58a'), short(nm('savings', v.savings_id)), { aria: nm('savings', v.savings_id) }) : dimTok('sav', 'Into', 'piggy', 'Pick one', true));
    // the date: a little calendar page; the app's own calendar opens straight away (core/datepicker.js), from a box laid over it
    const [, dmo, dday] = (v.date || today).split('-').map(Number);
    const dn = v.date === today ? 'Today' : v.date === addDays(today, -1) ? 'Yesterday' : DOW[new Date(Number(v.date.slice(0, 4)), dmo - 1, dday).getDay()] || '';
    P.push('<label class="tk tk-date"><span class="tk-tip">Date</span>' + rnd('<i>' + App.MN[dmo - 1].slice(0, 3).toUpperCase() + '</i><b>' + dday + '</b>', 'cal') + '<span class="tk-nm">' + esc(dn) + '</span>' +
      App.dateInput(' data-qdate aria-label="Date, ' + esc(dateWord(v.date)) + '"', v.date) + '</label>');
    const forW = rf ? 'Spent\nfor' : 'Paid for';
    if (t === 'expense') P.push(v.for_id ? tok('for', forW, personRound(v.for_id), short(nm('people', v.for_id))) : tok('for', forW, tint('home', '#2f8f86'), 'Family'));
    ddClose();
    sumEl.style.setProperty('--n', P.length);
    sumEl.innerHTML = P.join('');
    const dq = sumEl.querySelector('[data-qdate]');
    dq.addEventListener('change', () => { const iso = App.toIso(dq.value); if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) { v.date = iso; touched.date = true; autoEvent(); drawSum(); } });
    drawEv(); drawSplit(); drawSave();
  };
  /* the event: a pill at the end of the note line with its full name (similar names stay apart); shown when there are events */
  const drawEv = () => {
    const line = d.querySelector('.qa-note'), p = line && line.querySelector('[data-dd="ev"]'); if (!line) return;
    const ev = v.type === 'expense' ? evs.find(x => eq(x.id, v.event_id)) : null;
    if (!ev && !(v.type === 'expense' && evChoices().length)) { if (p) p.remove(); return; }
    const h = '<button type="button" class="qa-evp' + (ev ? ' on' : '') + '" data-dd="ev" aria-label="' + esc(ev ? 'Event: ' + ev.name : 'Event: none, tap to pick') + '">' + App.ico('paperplane') +
      '<span>' + esc(ev ? ev.name : 'Event') + '</span>' + (ev ? '<i data-evx aria-label="No event">✕</i>' : '') + '</button>';
    if (p) p.outerHTML = h; else line.insertAdjacentHTML('beforeend', h);
  };
  /* p99: on a shared trip, a split line right under the note / event line (the keypad and the rounds stay where they are) */
  function fitSplit() {
    const tev = tripEv();
    if (!tev) return;                                                // kept: the events may still be loading, or the trip comes back
    if (!sp) sp = edit && !(entry.event_id && eq(entry.event_id, v.event_id) && !entry.split) ? { by: 'us' } : edit ? { by: 'us', none: true } : { by: 'us' };
    const keys = App.trip.people(tev).map(p => p.k), alien = o => o && Object.keys(o).some(k => keys.indexOf(k) < 0);
    if ((sp.by && keys.indexOf(sp.by) < 0) || alien(sp.w) || alien(sp.a)) sp = { by: 'us' };   // moved from another trip
  }
  const splitOf = () => {                                          // {whole, mine, pt} for the amount typed
    const tev = tripEv(), whole = totalOf(amt) || 0;
    if (!tev || !sp || sp.none) return { whole, mine: whole, pt: {} };
    const pt = App.trip.parts(whole, sp, tev);
    return { whole, mine: pt.us || 0, pt };
  };
  const drawSplit = () => {
    const line = d && d.querySelector('.qa-note'); if (!line) return;
    let el = d.querySelector('[data-dd="split"]');
    const tev = tripEv();
    if (!tev || !sp) { if (el) el.remove(); return; }
    if (!el) { line.insertAdjacentHTML('afterend', '<button type="button" class="qa-split" data-dd="split"></button>'); el = d.querySelector('[data-dd="split"]'); }
    const { whole, mine, pt } = splitOf(), n = Object.keys(pt).length, back = Math.max(0, whole - mine);
    let h;
    if (sp.none) h = '<b>Only ours</b> · not split<small>Tap to split it with the others on ' + esc(tev.name) + '</small>';
    else if (spOther()) h = '<b>' + esc(App.trip.nameOf(tev, sp.by)) + ' paid</b>' + (whole ? ' · your share ' + App.inr(mine) : '') + '<small>' + (whole ? 'Only your share counts as spent; you owe them that' : 'Type the whole bill: your share is worked out') + '</small>';
    else h = '<b>' + (sp.a ? 'Split by amounts' : 'Split ' + n + ' way' + (n === 1 ? '' : 's')) + '</b>' + (whole ? ' · your share ' + App.inr(mine) : '') + '<small>' + (whole ? (back > 0.004 ? 'You paid, so ' + App.inr(back) + ' comes back from the others' : 'All yours: nothing to get back') : 'Your share shows once you type the amount') + '</small>';
    el.classList.toggle('off', !!sp.none);
    el.setAttribute('aria-label', 'Split: ' + el.textContent);
    el.innerHTML = '<span class="ic" aria-hidden="true">÷</span><span class="tx">' + h + '</span><span class="ch" aria-hidden="true">›</span>';
  };
  /* p99: how this spend is split: equally by shares, only some of us, exact amounts, or only ours */
  const openSplit = anchor => {
    const tev = tripEv(); if (!tev) return;
    const ppl = App.trip.people(tev), { whole, pt } = splitOf(), oth = spOther();
    const w = (sp && sp.w) || Object.fromEntries(ppl.map(p => [p.k, p.s]));
    const item = (val, label, on, am, ic, off) => '<button type="button" class="qa-ddi' + (on ? ' on' : '') + (off ? ' off' : '') + '" data-dv="' + esc(val) + '">' + (ic || '') + '<span>' + esc(label) + '</span>' + (am != null ? '<span class="tamt">' + am + '</span>' : '') + (on ? '<i aria-hidden="true">✓</i>' : '') + '</button>';
    const again = () => { ddClose(); drawSplit(); openSplit(d.querySelector('[data-dd="split"]')); };
    if (sp && sp.ex) {                                               // exact amounts: one box each
      const cur = sp.a || pt;
      ddOpen(anchor, ddHead('Split ' + App.inr(whole) + ' by amounts') + ppl.map(p => '<label class="trip-ex">' + App.trip.face(tev, p.k) + '<span>' + esc(p.k === 'us' ? 'Us' : p.n) + '</span><input type="text" inputmode="decimal" data-tex="' + p.k + '" value="' + (cur[p.k] ? Math.round(cur[p.k] * 100) / 100 : '') + '" placeholder="0"></label>').join('') +
        '<div class="qa-err" data-texerr></div><div class="qa-ddf"><button type="button" class="btn" data-dv="back">Equally</button><button type="button" class="btn primary" data-dv="ok">Done</button></div>', val => {
          if (val === 'back') { delete sp.ex; delete sp.a; return again(); }
          const a = {}; ddEl.querySelectorAll('[data-tex]').forEach(i => { const x = Number(String(i.value).replace(/[,₹\s]/g, '')) || 0; if (x > 0) a[i.dataset.tex] = Math.round(x * 100) / 100; });
          const sum = Object.values(a).reduce((x, y) => x + y, 0);
          if (whole && Math.abs(sum - whole) > 0.009) { ddEl.querySelector('[data-texerr]').textContent = 'These add up to ' + App.inr(sum) + ', not ' + App.inr(whole); return; }
          if (oth && !(a.us > 0)) { ddEl.querySelector('[data-texerr]').textContent = 'Put in your share too: it is what counts as your spend'; return; }
          sp.a = a; delete sp.ex; delete sp.w; ddClose(); drawSum();
        });
      return;
    }
    const none = sp && sp.none;
    ddOpen(anchor, ddHead('Split' + (whole ? ' ' + App.inr(whole) : '')) +
      item('eq', 'Equally, by shares', !none && !(sp && sp.a)) + item('ex', 'Exact amounts', !none && !!(sp && sp.a)) +
      ddHead('Shared by') + ppl.map(p => { const inn = !none && (sp && sp.a ? sp.a[p.k] > 0 : Number(w[p.k]) > 0); return item('p:' + p.k, p.k === 'us' ? 'Us' : p.n, inn, inn && whole ? App.inr(pt[p.k] || 0) : null, App.trip.face(tev, p.k), !inn); }).join('') +
      (oth ? '' : ddHead('Not for the trip') + item('none', 'Only ours, not shared', !!none)), val => {
        if (val === 'none') { sp = { by: 'us', none: true }; ddClose(); return drawSum(); }
        if (val === 'eq') { sp = { by: (sp && sp.by) || 'us' }; return again(); }
        if (val === 'ex') { sp = Object.assign({ by: 'us' }, sp, { ex: true }); delete sp.none; return again(); }
        const k = val.slice(2), ww = Object.assign({}, sp && !sp.none && !sp.a && sp.w ? sp.w : Object.fromEntries(ppl.map(p => [p.k, p.s])));
        if (sp && sp.none) { sp = { by: 'us', w: ww }; return again(); }
        if (ww[k]) { if (k === 'us' && oth) return; delete ww[k]; } else ww[k] = (ppl.find(p => p.k === k) || {}).s || 1;
        if (!Object.keys(ww).length) return;
        sp = { by: (sp && sp.by) || 'us', w: ww }; again();
      });
  };
  const openDd = (key, anchor) => {
    const done = () => { ddClose(); drawSum(); };
    if (key === 'how') {
      const t = v.type, meths = (App.opt.choices.methods || []).map((m, i) => ({ m, n: u.meth[t + '|' + m] || 0, i })).sort((x, y) => y.n - x.n || x.i - y.i).map(x => x.m);
      return ddOpen(anchor, ddHead(t === 'income' ? 'Got via' : 'Paid via') + '<div class="qa-pmg">' + meths.map(m => '<button type="button" class="qa-pmi' + (v.method === m ? ' on' : '') + '" data-dv="' + esc(m) + '" aria-pressed="' + (v.method === m) + '"><span class="r">' + App.payArt(m) + '</span>' + esc(m) + '</button>').join('') + '</div>', val => {
        v.method = val; touched.method = true;
        const fits = accountsFor(val, null);                         // the account follows: your usual one for this way of paying
        if (!fits.some(a => eq(a.id, v.account_id)) || !touched.account_id) v.account_id = usualAccount(val) || (fits.length === 1 ? fits[0].id : (fits.find(a => a.owner_id && a.owner_id === v.person_id) || fits[0] || {}).id || null);
        done();
      }, 'grid');
    }
    if (key === 'src') {
      const usual = usualAccount(v.method);
      return ddOpen(anchor, ddHead((v.type === 'income' ? 'Into' : 'From') + (v.method ? ' (' + v.method + ')' : '')) +
        accountsFor(v.method, v.account_id).map(a => ddItem(String(a.id), a.name + (a.last4 && a.kind === 'card' ? ' ••' + a.last4 : ''), eq(a.id, v.account_id), false, App.acctRound(a, 'qa-mini')).replace(/<\/span>(?!.*<\/span>)/, eq(a.id, usual) ? '</span><b class="qa-usual">usually</b>' : '</span>')).join(''),
        val => { v.account_id = Number(val); touched.account_id = true; done(); });
    }
    if (key === 'from') return ddOpen(anchor, ddHead('From account') + accountsFor(null, v.account_id).map(a => ddItem(String(a.id), a.name + (a.last4 ? ' ••' + a.last4 : ''), eq(a.id, v.account_id), false, App.acctRound(a, 'qa-mini'))).join(''), val => { v.account_id = Number(val); if (eq(v.to_account_id, v.account_id)) v.to_account_id = null; touched.account_id = true; done(); });
    if (key === 'to') return ddOpen(anchor, acctMenu('to_account_id', 'To account', v.account_id), val => { v.to_account_id = Number(val); done(); });
    if (key === 'loan') return ddOpen(anchor, ddHead('Loan') + (listOf('loans', v.loan_id).map(l => ddItem('l' + l.id, l.name + (l.kind === 'family' ? ' · pay back' : ''), eq(l.id, v.loan_id))).join('') || '<div class="qa-ddh">Add a loan first (Ahead → Loans)</div>') +
      (famPay() ? '' : ddHead('Part') + PARTS.map(([k, l]) => ddItem('p' + k, l, v.loan_part === k)).join('')), val => { if (val[0] === 'l') { v.loan_id = Number(val.slice(1)); famPick(); } else v.loan_part = val.slice(1); done(); drawCats(); });
    if (key === 'sav') return ddOpen(anchor, ddHead('Savings place') + (listOf('savings', v.savings_id).map(x => ddItem(String(x.id), x.name, eq(x.id, v.savings_id))).join('') || '<div class="qa-ddh">Add a savings place first (Ahead → Savings)</div>'), val => { v.savings_id = Number(val); done(); });
    if (key === 'ev') return ddOpen(anchor, ddHead('For an event') + ddItem('', 'None', v.event_id == null) + evChoices().map(x => ddItem(String(x.id), x.name, eq(x.id, v.event_id), false, App.ico('paperplane'))).join('') +
      '<button type="button" class="qa-ddi qa-ddnew" data-dv="new">' + App.ico('plus') + '<span>New event</span></button>', val => {
        if (val === 'new') {                                          // to the Events screen to add it; this entry waits and comes back linked to it
          App.qaResume = { preset: Object.fromEntries(KEYS.filter(k => v[k] != null).map(k => [k, v[k]])), amount: amt || null, desc };
          ddClose(); d.close2();
          location.hash = '#/events';
          setTimeout(() => { if (App.phAdd && App.phAdd.event) App.phAdd.event(); }, 450);
          return;
        }
        if (!val && v.event_id) App.evOutAdd(v.event_id, App.payeeKey(desc));   // this shop stays off that event
        v.event_id = val ? Number(val) : null; touched.event_id = true; evAuto = false; evForApply(); done();
      });
    if (key === 'for') return ddOpen(anchor, peopleMenu('for_id', 'Paid for', true), val => { v.for_id = val ? Number(val) : null; touched.for_id = true; forAuto = false; forByEv = false; done(); });
    if (key === 'split') return openSplit(anchor);
    if (key === 'by') {
      const tev = tripEv(), oth = tev && spOther();
      const fam = peopleMenu('person_id', v.type === 'income' ? 'Who received it' : 'Paid by', false, byList()).replace(/ class="qa-ddi on"/g, oth ? ' class="qa-ddi"' : ' class="qa-ddi on"').replace(oth ? /<i aria-hidden="true">✓<\/i>/g : /$^/, '');
      const trip = tev ? ddHead('On ' + tev.name) + App.trip.people(tev).filter(p => p.k !== 'us').map(p => ddItem('t:' + p.k, p.n, oth && sp.by === p.k, false, App.trip.face(tev, p.k))).join('') : '';
      return ddOpen(anchor, fam + trip, val => {
        if (/^t:/.test(val)) { sp = Object.assign({}, sp || {}, { by: val.slice(2) }); delete sp.none; touched.person_id = true; return done(); }
        if (sp) { if (sp.by && sp.by !== 'us' && !v.method) { v.method = u.lastMeth[v.type] || 'UPI'; touched.account_id = false; v.account_id = null; } sp.by = 'us'; }   // back from someone else on the trip: how you paid comes back
        v.person_id = Number(val); touched.person_id = true;
      if (v.account_id && !accountsFor(v.type === 'transfer' ? null : v.method, null).some(a => eq(a.id, v.account_id))) { touched.account_id = false; v.account_id = null; }
      if (!v.account_id) v.account_id = v.type === 'transfer' ? (accountsFor(null, null).find(a => a.kind !== 'cash') || {}).id || null : defAccount();
      if (eq(v.to_account_id, v.account_id)) v.to_account_id = null;
      done();
    }); }
    if (key === 'note') {
      ddOpen(anchor, ddHead('Note') + '<input type="text" class="qa-ddq" data-desc maxlength="200" placeholder="Optional, e.g. Monthly kirana" value="' + esc(desc) + '" enterkeyhint="done">' +
        '<div class="qa-ddf"><button type="button" class="btn primary" data-dv="ok">Done</button></div>', () => done());
      const i = ddEl && ddEl.querySelector('[data-desc]');
      if (i) { i.addEventListener('input', () => { desc = i.value; }); i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); done(); } }); }
    }
  };
  const drawSave = () => {                                              // the ✓ key saves (no Save bar): it says what it will do
    const b = d && d.querySelector('[data-key="ok"]'); if (!b) return;
    const tot = totalOf(amt);
    b.setAttribute('aria-label', (pending ? 'Confirm' : 'Save') + (tot > 0 ? ' ' + App.inr(tot) : ''));
  };
  const drawDyn = () => {
    const t = v.type;
    let h = '';
    if (t === 'expense') {
      const fors = people.filter(p => p.active !== 0 || eq(p.id, v.for_id));
      h += sec('Paid for', '<div class="ph-wrap">' + chip('for_id', '', 'Family', v.for_id == null, App.ico('home')) + fors.map(p => chip('for_id', p.id, p.name, eq(p.id, v.for_id))).join('') + '</div>');
      const ec = evChoices();
      if (ec.length) h += sec('For an event', '<div class="ph-wrap">' + chip('event_id', '', 'None', v.event_id == null) + ec.map(e => chip('event_id', e.id, e.name, eq(e.id, v.event_id), App.ico('paperplane'))).join('') + '</div>');
    }
    if (t === 'loan') {
      h += sec('Loan', '<div class="ph-wrap">' + (listOf('loans', v.loan_id).map(l => chip('loan_id', l.id, l.name, eq(l.id, v.loan_id))).join('') || '<span class="hint">Add a loan first (Worth → +).</span>') + '</div>');
      if (!famPay()) h += sec('Part', '<div class="ph-wrap">' + PARTS.map(([k, l]) => chip('loan_part', k, l, v.loan_part === k)).join('') + '</div>');
    }
    if (t === 'savings') h += sec('Savings place', '<div class="ph-wrap">' + (listOf('savings', v.savings_id).map(s => chip('savings_id', s.id, s.name, eq(s.id, v.savings_id))).join('') || '<span class="hint">Add a savings place first (Worth → +).</span>') + '</div>');
    const meths = (App.opt.choices.methods || []).map((m, i) => ({ m, n: u.meth[t + '|' + m] || 0, i })).sort((a, b) => b.n - a.n || a.i - b.i).map(x => x.m);
    if (t !== 'transfer') h += sec('Paid via', '<div class="ph-wrap">' + meths.map(m => chip('method', m, m, v.method === m)).join('') + '</div>');
    const accs = accountsFor(v.method, v.account_id);
    h += sec(t === 'transfer' ? 'From account' : t === 'income' ? 'Into account' : v.method === 'Credit card' ? 'Card' : 'Account', '<div class="ph-wrap">' +
      (accs.map(a => chip('account_id', a.id, a.name + (a.last4 ? ' ••' + a.last4 : ''), eq(a.id, v.account_id))).join('') || '<span class="hint">' + (v.method === 'Credit card' ? 'No credit cards yet: add one in Settings → Accounts and cards.' : 'No accounts yet.') + '</span>') + '</div>');
    if (t === 'transfer') h += sec('To account', '<div class="ph-wrap">' + listOf('accounts', v.to_account_id, a => !eq(a.id, v.account_id) || eq(a.id, v.to_account_id)).map(a => chip('to_account_id', a.id, a.name, eq(a.id, v.to_account_id))).join('') + '</div>');
    const yest = addDays(today, -1);
    h += sec('Date', '<div class="qa-date">' + chip('date', today, 'Today', v.date === today) + chip('date', yest, 'Yesterday', v.date === yest) + App.dateInput(' data-qdate aria-label="Date"', v.date).replace('inputmode="numeric"', 'inputmode="none"') + '</div>');
    h += sec(v.type === 'income' ? 'Got by' : 'Paid by', '<div class="ph-wrap">' + people.map(p => chip('person_id', p.id, p.name, eq(p.id, v.person_id))).join('') + '</div>');
    h += sec('Description', '<input type="text" data-desc maxlength="200" placeholder="Optional, e.g. Monthly kirana" value="' + esc(desc) + '">');
    dyn.innerHTML = h;
    dyn.querySelector('[data-qdate]').addEventListener('change', e => { const iso = App.toIso(e.target.value); if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) { v.date = iso; const was = v.event_id; autoEvent(); if (was !== v.event_id) return drawDyn(), drawSum(); dyn.querySelectorAll('[data-k="date"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === iso))); drawSum(); } });
    dyn.querySelector('[data-desc]').addEventListener('input', e => { desc = e.target.value; });
  };
  /* the cursor in the amount: null = at the end. Tap a digit to move it; the keypad then types and deletes there */
  let cur = null;
  const drawTyped = () => {
    const f = fmtTyped(amt), at = cur == null ? amt.length : cur;
    let h = '', k = 0;
    const caret = '<i class="caret in" aria-hidden="true"></i>';
    for (const ch of f) {
      if (ch === ',') { h += '<span class="cm">,</span>'; continue; }
      if (k === at && amt) h += caret;
      h += '<span data-ci="' + k + '">' + ch + '</span>'; k++;
    }
    if (at >= k || !amt) h += caret;
    amtV.innerHTML = h;
  };
  const drawAmt = () => {
    const parts = amt.split('+'), many = parts.length > 1;
    if (many) { cur = null; amtV.textContent = totalOf(amt).toLocaleString('en-IN', { maximumFractionDigits: 2 }); } else drawTyped();
    amtX.textContent = many ? parts.map(x => (x ? fmtTyped(x) : '…')).join(' + ') : '';
    amtX.hidden = !many;
    if (!many) drawFam();
    amtEl.classList.toggle('empty', !amt);
    drawSplit(); drawSave(); drawRf();
  };
  const setMore = on => { more = on; dyn.hidden = !on; keysEl.hidden = on; if (on) drawDyn(); drawSum(); };
  const drawAll = () => { drawCats(); drawSum(); if (more) drawDyn(); drawRf(); drawTips(); };
  /* p97: the first 3 times each is filled in by itself, a note says why (gone at the next tap) */
  const tipDone = {};
  const showTip = (key, anchor, html, below) => {
    const n = Number(store.get('tip.' + key)) || 0; if (tipDone[key] || n >= 3 || !anchor) return;
    tipDone[key] = true; store.set('tip.' + key, String(n + 1));
    const box = d, r = anchor.getBoundingClientRect(), b = box.getBoundingClientRect();
    const t = document.createElement('div'); t.className = 'qa-gtip' + (below ? ' below' : ''); t.setAttribute('role', 'status');
    t.innerHTML = html + '<i style="left:' + Math.round(r.left - b.left + r.width / 2 - 6) + 'px"></i>';
    box.appendChild(t);
    t.style.top = Math.round(below ? r.bottom - b.top + 10 : r.top - b.top - t.offsetHeight - 10) + 'px';
    const off = () => { t.remove(); d.removeEventListener('pointerdown', off, true); };
    d.addEventListener('pointerdown', off, true);
  };
  const SPARK = '<svg viewBox="0 0 24 24" aria-hidden="true" class="sp"><path d="M12 2l2.2 6.3L20.5 10l-6.3 2.2L12 18.5l-2.2-6.3L3.5 10l6.3-1.7z"/></svg>';
  const drawTips = () => {
    if (forAuto && v.for_id && !tipDone.for) {
      const l = (u.forCat[v.category_id] || []).slice(-4), n = l.filter(x => eq(x, v.for_id)).length, who = nm('people', v.for_id), cn = nm('categories', v.category_id);
      showTip('for', sumEl.querySelector('.tk[data-dd="for"]'), SPARK + 'Paid for <b>' + esc(who) + '</b>, picked for you<small>' + n + ' of your last ' + l.length + ' ' + esc(cn) + ' spends were for ' + esc(who) + '. Tap to change.</small>');
    }
    const fe = forByEv && evs.find(x => eq(x.id, v.event_id));
    if (fe && !tipDone.evfor) {
      const who = nm('people', v.for_id);
      showTip('evfor', sumEl.querySelector('.tk[data-dd="for"]'), App.ico('paperplane') + 'Paid for <b>' + esc(who) + '</b>: ' + esc(fe.name) + ' is for ' + esc(who) + '<small>Change it here for just this spend.</small>');
    }
    const ev = evAuto && evs.find(x => eq(x.id, v.event_id));
    if (ev && !tipDone.ev) {
      const end = ev.end_date || ev.start_date;
      showTip('ev', d.querySelector('.qa-evp'), App.ico('paperplane') + 'Part of <b>' + esc(ev.name) + '</b>: it is on till ' + Number(end.slice(8)) + ' ' + App.MN[Number(end.slice(5, 7)) - 1] + '<small>Not part of it? Tap ✕ on it.</small>', true);
    }
  };
  /* a refund (p94): the note at the top says what it is back on and what that purchase now counts as; "Which purchase?"
     under the note links it (filled from the purchase when picked), or offers the recent ones on the category */
  let cands = null;                                                 // recent purchases, for Which purchase?
  const leftOf = p => { const mine = edit && entry.refund_of === p.id ? Math.abs(Number(entry.amount)) : 0; return Math.round((p.amount - (p.refunded || 0) + mine) * 100) / 100; };
  const dShort = iso => Number(String(iso).slice(8, 10)) + ' ' + App.MN[Number(String(iso).slice(5, 7)) - 1];
  const candsFor = cid => (cands || []).filter(p => !cid || eq(p.category_id, cid));
  const drawRf = () => {
    if (!rf || !d) return;
    const nEl = d.querySelector('[data-rfnote]'), bEl = d.querySelector('[data-rfbuy]'), a = totalOf(amt) || 0;
    if (nEl) nEl.innerHTML = App.ico('back') + '<span>' + (rof ? 'Back on <b>' + esc(rof.name) + '</b> (' + App.inr(rof.amount) + ', ' + dShort(rof.date) + '). It now counts as <b>' + App.inr(Math.max(0, leftOf(rof) - a)) + '</b> spent.'
      : 'Money back on something you bought. Pick what it was, and it comes off that category.') + '</span>';
    if (!bEl) return;
    bEl.classList.toggle('on', !!rof);
    let sub;
    if (rof) { const ac = acctOf(rof.account_id); sub = rof.name + ' · ' + App.inr(rof.amount) + ' · ' + dShort(rof.date) + (ac ? ' · ' + short(ac.name) : ''); }
    else if (!cands) sub = 'Looking for recent purchases…';
    else {
      const list = candsFor(v.category_id), cn = nm('categories', v.category_id);
      sub = list.length ? list[0].name + ' ' + App.inr(list[0].amount) + ' · ' + dShort(list[0].date) + (list.length > 1 ? ', and ' + (list.length - 1) + ' more' + (cn ? ' on ' + cn : '') : '')
        : cands.length ? (cn ? 'None on ' + cn + ' lately · tap to see all' : 'Tap to pick one') : 'No purchases in the last 6 months';
    }
    bEl.innerHTML = App.ico('bag') + '<span class="rb-t"><b>Which purchase? ' + (rof ? '<em class="rb-tag">' + (matched ? 'MATCHED' : 'LINKED') + '</em>' : '<span class="rb-opt">· optional</span>') + '</b><span>' + esc(sub) + '</span></span><i aria-hidden="true">›</i>';
  };
  /* Which purchase? (p95): Activity itself, in pick mode (App.pickPurchase above) */
  const linkTo = x => {
    rof = buyOf(x); matched = false;
    Object.assign(v, { category_id: x.category_id || v.category_id, account_id: x.account_id || v.account_id, method: x.method || v.method, person_id: x.person_id || v.person_id, for_id: x.for_id || null, event_id: x.event_id || null });
    ['category_id', 'account_id', 'method', 'person_id', 'for_id'].forEach(k => { touched[k] = true; });
    const left = leftOf(rof), a = totalOf(amt) || 0;
    if (!a || a > left) { amt = String(left); cur = null; }
    err.textContent = '';
    drawAmt(); drawAll();
  };
  const pickBuy = () => {
    const a = totalOf(amt) || 0, ac = touched.account_id || matched ? acctOf(v.account_id) : null;   // an account only when picked or read from a text
    const cat = touched.category_id && v.category_id && ((App.opt.categories || []).find(c => eq(c.id, v.category_id)) || {}).type === 'expense' ? v.category_id : null, cs = (cands || []).filter(p => !cat || eq(p.category_id, cat));
    const start = (rof && rof.date) || (cs.find(p => !v.account_id || eq(p.account_id, v.account_id)) || cs[0] || (cands || [])[0] || { date: v.date || App.today() }).date;
    App.pickPurchase({
      month: String(start).slice(0, 7), cur: rof ? rof.id : null, cat,
      note: (a ? '<b>' + App.inr(a) + ' back</b>' + (ac ? ' on ' + esc(ac.name) : '') + '. ' : '') + 'Tap what it came back on. Only spends with something left show.',
      onPick: x => linkTo(x),
      onNone: () => { rof = null; matched = false; drawAll(); drawAmt(); },
    });
  };
  /* giving money back to family or friends (#20): "Pay back", no part or category, and what is left after it */
  let famOwed = null;
  const famPick = () => { if (famPay()) { v.loan_part = 'emi'; v.category_id = null; if (!edit && !touched.method && (!v.method || v.method === 'Auto-debit')) { v.method = 'UPI'; fitAccount(); } } };
  const drawFam = () => {
    if (!d || !amtX) return;
    const t = d.querySelector('.bs-head h2');
    if (t && !edit && !rf) t.textContent = famPay() ? 'Pay back' : 'New ' + (TYPE_WORD[v.type] || 'entry');
    if (amtX.textContent && amtX.textContent.indexOf(' + ') > 0) return;            // the sum of several amounts is showing
    const o = famPay() && !edit && famOwed ? famOwed[v.loan_id] : null;
    if (o == null) { if (amtX.dataset.fam) { amtX.innerHTML = ''; amtX.hidden = true; delete amtX.dataset.fam; } return; }
    const a = totalOf(amt) || 0;
    amtX.dataset.fam = '1'; amtX.hidden = false;
    amtX.innerHTML = esc(nm('loans', v.loan_id)) + ': ' + App.inr(o) + ' left' + (a > 0 ? ' → <b>' + App.inr(Math.max(0, o - a)) + '</b> after this' : '');
  };

  const d = App.bsheet({
    title: !edit ? (rf ? 'Refund' : 'New ' + (TYPE_WORD[v.type] || 'entry')) : pending ? 'Confirm entry' : rf ? 'Edit refund' : 'Edit entry', cls: 'qa qa3' + (rf ? ' qa-rf' : ''), focus: false, dock: !document.querySelector(App.OPEN),
    // waiting to be confirmed: a one-line note (no type tabs), so the whole sheet fits without scrolling
    body: (pending ? '<div class="qa-pendnote one">To confirm' + (entry.source === 'recurring' ? ', from Recurring' : entry.source === 'oneoff' ? ', a Bomb' : '') + '. Change what differs, then ✓ to confirm.</div>' : '') +
      (edit || rf ? '' : (App.guide ? App.guide.tip('add', 'Type the amount, tap a category, then ✓. The rounds under the keypad are what the app guessed: tap one to change it.') : '')) +
      (note || (rf ? '<div class="sm-from rf-note" data-rfnote></div>' : '')) + '<button type="button" class="qa-big" data-amtbox aria-label="' + (rf ? 'Amount back' : 'Amount') + '"><span class="cur">' + (rf ? '+₹' : '₹') + '</span><span data-amtv></span><i class="caret" aria-hidden="true"></i></button>' +
      '<div class="qa-amtx" data-amtx hidden></div>' +
      '<label class="qa-note"><span class="qa-ni" aria-hidden="true">' + App.ico('scroll') + '</span><input type="text" data-note maxlength="200" placeholder="Add a note" aria-label="Note" enterkeyhint="done" autocomplete="off" value="' + esc(desc) + '">' +
        (extra && extra.source === 'sms' && desc ? '<em class="qa-nsrc" data-nsrc>from the text · tap to change</em>' : '') + '</label>' +
      (rf ? '<button type="button" class="rf-buy" data-rfbuy aria-label="Which purchase it came back on"></button>' : '') +
      '<div data-cats></div>' +
      '<div class="qa-more" data-dyn hidden></div>' +
      '<div class="qa-keys qa-keys4" data-keys>' + KEYS_PAD.map(k => '<button type="button" data-key="' + k + '"' + (/^(del|\+|=|ok)$/.test(k) ? ' class="op' + (k === 'ok' ? ' ok" data-save="' : '') + '"' : '') + ' aria-label="' + (KEY_ARIA[k] || k) + '">' + (KEY_LABEL[k] || k) + '</button>').join('') + '</div>' +
      '<div class="qa-err" role="alert" data-err></div>' +
      // the details as rounds under the keypad (Q6, approved); the ✓ key saves, so there is no Save bar
      '<div class="qa-tk" data-sum role="group" aria-label="Details"></div>',
  });
  const dyn = d.querySelector('[data-dyn]'), catsEl = d.querySelector('[data-cats]'), sumEl = d.querySelector('[data-sum]'), keysEl = d.querySelector('[data-keys]');
  if (edit) d.querySelector('.bs-x').insertAdjacentHTML('beforebegin', '<button type="button" class="qa-bin" data-del aria-label="' + (pending && entry.source === 'recurring' ? 'Skip this month' : 'Delete this entry') + '">' + App.ico('trash') + '</button>');
  const amtEl = d.querySelector('[data-amtbox]'), amtV = d.querySelector('[data-amtv]'), amtX = d.querySelector('[data-amtx]'), err = d.querySelector('[data-err]');
  // a purchase (p94): ↩ Refund beside the bin, and a line for what already came back on it
  if (edit && !pending && !rf && entry.type === 'expense' && Number(entry.amount) > 0) {
    if ((Number(entry.refunded) || 0) < Number(entry.amount) - 0.005) {
      d.querySelector('.qa-bin').insertAdjacentHTML('beforebegin', '<button type="button" class="qa-rfp" data-rfp aria-label="Add a refund on this">' + App.ico('back') + '<span>Refund</span></button>');
      d.querySelector('[data-rfp]').onclick = () => { d.close2(); setTimeout(() => App.quickAdd({ refund: true, of: entry }), 140); };
    }
    if (Number(entry.refunded) > 0) amtEl.insertAdjacentHTML('afterend', '<div class="rf-after">' + App.ico('back') + '<span><b>' + App.inr(entry.refunded) + ' back</b>' +
      (entry.refunded_last ? ' on ' + Number(entry.refunded_last.slice(8)) + ' ' + App.MN[Number(entry.refunded_last.slice(5, 7)) - 1] : '') + ' · counts as ' + App.inr(Math.max(0, entry.amount - entry.refunded)) + ' spent</span></div>');
  }
  if (rf) {
    d.querySelector('[data-rfbuy]').onclick = () => { if (!cands) return; pickBuy(); };
    const to = App.today(), from = App.addMonths(to.slice(0, 7), -5) + '-01';
    App.api.get('/api/ledger?' + App.qs({ from, to })).then(r => {
      if (!d.open) return;
      cands = (r.entries || []).filter(e => e.type === 'expense' && e.status === 'done' && Number(e.amount) > 0 && !(edit && e.id === entry.id))
        .map(e => Object.assign({}, e, buyOf(e), { method: e.method, person_id: e.person_id, for_id: e.for_id, event_id: e.event_id, category: e.category }))
        .filter(p => leftOf(p) > 0.005 || (rof && rof.id === p.id)).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id));
      drawRf();
    }).catch(() => { cands = []; drawRf(); });
  }
  if (!edit) { fillDefaults(); guessFromCategory(); }
  drawAmt(); drawCats(); setMore(more);
  if (!edit && !rf && App.guide && App.guide.first) App.guide.first('add-' + v.type);   // the first time this kind is added: what goes where
  const noteEl = d.querySelector('[data-note]');
  noteEl.addEventListener('input', () => { desc = noteEl.value; const src = d.querySelector('[data-nsrc]'); if (src) src.remove(); });
  noteEl.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); noteEl.blur(); } });
  if (((App.opt && App.opt.loans) || []).some(l => l.kind === 'family')) {
    App.api.get('/api/loans').then(r => { if (!d.open) return; famOwed = {}; ((r && r.loans) || []).forEach(l => { famOwed[l.id] = l.outstanding; }); drawFam(); }).catch(() => {});
  }
  if (!edit) famPick();
  Promise.all([App.api.get('/api/events'), App.loadRecCats()]).then(([r]) => { if (!d.open) return; evs = App.events = (r && r.events) || []; evLoaded = true; if (!edit) autoEvent(); drawAll(); }).catch(() => {});
  if (!usage) loadUsage().then(x => { if (!d.open) return; u = x; if (!edit && !touched.method) { v.method = null; if (!touched.account_id) v.account_id = null; fillDefaults(); guessFromCategory(); } drawAll(); });

  /* typing the amount: the keypad, or a real keyboard on a laptop */
  /* typing in the middle (one amount, no "+"): insert or delete at the cursor, keeping it a valid amount */
  const pressAt = k => {
    const i = cur, was = amt;
    if (k === 'del') { if (i > 0) { amt = amt.slice(0, i - 1) + amt.slice(i); cur = i - 1; } }
    else if (k === '.') { if (amt.includes('.')) return; amt = amt.slice(0, i) + (i === 0 ? '0.' : '.') + amt.slice(i); cur = i + (i === 0 ? 2 : 1); }
    else if (/^\d$/.test(k)) { amt = amt.slice(0, i) + k + amt.slice(i); cur = i + 1; }
    const m = amt.match(/^0+(?=\d)/);                            // no leading zeros ("05" -> "5")
    if (m) { amt = amt.slice(m[0].length); cur = Math.max(0, cur - m[0].length); }
    const [ip, fp] = amt.split('.');
    if ((ip || '').length > 9 || (fp !== undefined && fp.length > 2)) { amt = was; cur = i; return; }
    if (cur >= amt.length) cur = null;
    err.textContent = '';
    drawAmt();
  };
  const press = k => {
    const last = amt.split('+').pop();
    if (k === 'ok') return save(pending);
    if (cur != null && !amt.includes('+') && (k === 'del' || k === '.' || /^\d$/.test(k))) return pressAt(k);
    if (cur != null && k === '00') { pressAt('0'); if (cur != null) pressAt('0'); else press('0'); return; }
    cur = null;
    if (k === '00') { press('0'); press('0'); return; }
    if (k === 'del') amt = amt.slice(0, -1);
    else if (k === '+') { if (amt && !/[+.]$/.test(amt)) amt += '+'; }
    else if (k === '=') { const tot = totalOf(amt); amt = tot ? String(tot) : ''; }
    else if (k === '.') { if (!last.includes('.')) amt += (last ? '' : '0') + '.'; }
    else if (/^\d$/.test(k)) {
      const [i, f] = last.split('.');
      if (f !== undefined ? f.length >= 2 : (i || '').replace(/^0+/, '').length >= 9) return;
      amt = last === '0' ? amt.slice(0, -1) + k : amt + k;
    }
    err.textContent = '';
    drawAmt();
  };
  keysEl.addEventListener('click', e => { const b = e.target.closest('[data-key]'); if (b) press(b.dataset.key); });
  keysEl.addEventListener('pointerdown', e => { if (e.target.closest('[data-key]')) App.buzz(); });   // a buzz on each key, as the phone's keyboard does
  d.addEventListener('keydown', e => {
    if (e.target.matches('input, textarea')) return;
    if (/^[\d.+=]$/.test(e.key)) { e.preventDefault(); press(e.key); }
    else if (e.key === 'Backspace') { e.preventDefault(); press('del'); }
    else if (e.key === 'Enter' && !e.target.closest('button')) { e.preventDefault(); save(pending); }
  });
  amtEl.onclick = e => {
    if (more) setMore(false);
    const c = e.target.closest('[data-ci]');                         // tapped a digit: the cursor goes before or after it
    if (c && !amt.includes('+')) { const r = c.getBoundingClientRect(), i = Number(c.dataset.ci); cur = e.clientX < r.left + r.width / 2 ? i : i + 1; if (cur >= amt.length) cur = null; drawTyped(); }
    else if (!c) { cur = null; drawTyped(); }
  };
  sumEl.addEventListener('click', e => { const b = e.target.closest('[data-dd]'); if (b) openDd(b.dataset.dd, b); });
  d.querySelector('.qa-note').addEventListener('click', e => {         // the event pill: tap for the list, ✕ for none
    const b = e.target.closest('[data-dd]'); if (!b) return;
    e.preventDefault();
    if (e.target.closest('[data-evx]')) { ddClose(); App.evOutAdd(v.event_id, App.payeeKey(desc)); v.event_id = null; touched.event_id = true; evAuto = false; evForApply(); return drawSum(); }
    openDd('ev', b);
  });
  d.addEventListener('click', e => { const b = e.target.closest('[data-dd="split"]'); if (b) openSplit(b); });   // p99: the split line under the note line
  d.addEventListener('pointerdown', e => { if (ddEl && !ddEl.contains(e.target) && !e.target.closest('[data-dd]')) ddClose(); }, true);
  d.querySelector('.bs-body') && d.querySelector('.bs-body').addEventListener('scroll', () => ddClose(), { passive: true });

  /* an edit changes its kind from the title ("Edit savings ▾"); the old row of type tabs took a line of the screen */
  const tsw = d.querySelector('.bs-head h2');
  const drawTitle = () => { tsw.innerHTML = '<button type="button" class="qa-tsw" data-typepick aria-haspopup="menu" aria-label="Kind: ' + esc(SHORT[v.type]) + ', tap to change">Edit ' + esc(TYPE_WORD[v.type] || 'entry') + ' <em aria-hidden="true">▾</em></button>'; };
  if (edit && !pending && !rf) {
    drawTitle();
    tsw.addEventListener('click', e => {
      const b = e.target.closest('[data-typepick]'); if (!b) return;
      ddOpen(b, ddHead('Kind') + TYPES.map(([k, l]) => ddItem(k, l, v.type === k, false, App.ico((App.TYPE_ICON || {})[k] || "dot"))).join(''), val => {
        ddClose(); if (val === v.type) return;
        v.type = val; v.category_id = null; showAll = false;
        fillDefaults(); drawTitle(); drawAll();
      });
    });
  }
  const pick = async e => {
    if (e.target.closest('[data-more]')) { showAll = true; return drawCats(); }
    if (e.target.closest('[data-newcat]')) {
      const r = await App.form({ title: 'New ' + typeLabel(v.type).toLowerCase() + ' category', fields: [{ name: 'name', label: 'Name', required: true, full: true }], submit: 'Add' });
      if (r && r.name.trim()) { try { v.category_id = await App.ensureCategory(r.name.trim(), v.type); showAll = true; drawAll(); } catch (ex) { err.textContent = ex.message; } }
      return;
    }
    const b = e.target.closest('[data-k]'); if (!b || b.dataset.k === 'type') return;
    const k = b.dataset.k, raw = b.dataset.v, evPrev = v.event_id;
    touched[k] = true;
    v[k] = /_id$/.test(k) ? (raw === '' ? null : Number(raw)) : raw;
    if (k === 'for_id') { forAuto = false; forByEv = false; }
    if (k === 'event_id') { if (raw === '' && evPrev) App.evOutAdd(evPrev, App.payeeKey(desc)); evAuto = false; evForApply(); }
    if (k === 'category_id') guessFromCategory();
    if (k === 'date') autoEvent();
    if (k === 'method') fitAccount();
    if (k === 'account_id' && v.to_account_id === v.account_id) v.to_account_id = null;
    err.textContent = '';
    drawAll();
  };
  catsEl.addEventListener('click', e => { if (e.target.closest('[data-pickcat]')) return openPicker(); pick(e); });
  dyn.addEventListener('click', pick);

  const bodyOf = () => ({
    date: v.date, type: v.type, category_id: v.category_id || null, description: desc.trim(), amount: (rf ? -1 : 1) * totalOf(amt), refund_of: rf && rof ? rof.id : null,
    person_id: v.person_id || null, method: v.type === 'transfer' ? v.method || '' : v.method || '', account_id: v.account_id || null,
    to_account_id: v.type === 'transfer' ? v.to_account_id || null : null,
    loan_id: v.type === 'loan' ? v.loan_id || null : null, loan_part: v.type === 'loan' ? v.loan_part || 'emi' : '',
    savings_id: v.type === 'savings' ? v.savings_id || null : null,
    for_id: v.type === 'expense' ? v.for_id || null : null,
    event_id: v.type === 'expense' ? v.event_id || null : null,
    ...splitBody(),
  });
  function splitBody() {
    const tev = tripEv(); if (!tev || !sp) return edit && entry.split && !tev && evLoaded && !eq(entry.event_id, v.event_id) ? { split: '' } : {};
    if (sp.none) return { split: '' };
    const { whole, mine } = splitOf(), o = { by: sp.by || 'us', t: whole };
    if (sp.a) o.a = sp.a; else if (sp.w) o.w = sp.w;
    if (o.by === 'us') return { split: JSON.stringify(o) };
    o.n = App.trip.nameOf(tev, o.by);                                  // shown in Activity without the trip at hand
    return { split: JSON.stringify(o), amount: mine, account_id: null, method: '' };
  }
  const check = b => {
    if (!(Math.abs(b.amount) > 0)) { if (more) setMore(false); return 'Enter the amount'; }
    if (rf && rof && -b.amount > leftOf(rof) + 0.005) return 'That is more than what is left of ' + rof.name + ' (' + App.inr(leftOf(rof)) + ')';
    if (v.type !== 'transfer' && !b.category_id && !famPay()) return 'Pick a category';   // a pay back gets its own category on the server
    const open = () => {};                                          // the details are dropdowns on the same screen now
    if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date || '')) { open(); return 'Pick a date'; }
    if (v.method === 'Credit card' && !b.account_id && !spOther()) { open(); return 'Pick which credit card'; }
    if (edit && entry.split && !evLoaded) return 'One moment: still loading the trip';
    if (tripEv() && sp && !sp.none) {                                // p99
      const { whole, mine, pt } = splitOf(), sum = Object.values(pt).reduce((x, y) => x + y, 0);
      if (sp.a && Math.abs(sum - whole) > 0.009) return 'The split adds up to ' + App.inr(sum) + ', not ' + App.inr(whole) + ': tap the split line';
      if (spOther() && !(mine > 0)) return 'Your share is ₹0: add yourselves to the split, or leave this spend out';
    }
    if (v.type === 'transfer' && (!b.account_id || !b.to_account_id)) { open(); return 'Pick both accounts for the transfer'; }
    if (v.type === 'loan' && !b.loan_id && listOf('loans').length > 1) { open(); return 'Pick which loan'; }
    if (v.type === 'savings' && !b.savings_id && listOf('savings').length > 1) { open(); return 'Pick the savings place'; }
    return '';
  };
  const initial = edit ? JSON.stringify(bodyOf()) : '';
  const setBusy = on => { busy = on; d.querySelectorAll('[data-save], [data-del]').forEach(x => { x.disabled = on; }); };
  const done = (msg, b) => {
    if (b) { if (b.person_id) store.set('ff.lastBy', b.person_id); if (usage) count(usage, b); if (onSaved) { try { onSaved(b); } catch (e) { /* the entry is saved */ } } }
    d.close2(); App.toast(msg); App.refresh();
  };
  const save = async confirmToo => {
    if (busy) return;
    const b = bodyOf(), problem = check(b);
    err.textContent = problem; if (problem) return;
    setBusy(true);
    try {
      const tev = tripEv();
      if (!edit) { const r = await App.api.post('/api/ledger', extra ? Object.assign({}, b, extra) : b); if (tev || b.split) await App.trip.others(r && r.row && r.row.id, b, tev); if (App.guide) { App.guide.mark('added'); App.guide.saved(r && r.row); } return done('Saved · ' + App.inr(Math.abs(b.amount)) + ' ' + (rf ? 'refund' : b.type === 'income' ? 'in' : typeLabel(b.type).toLowerCase()), b); }
      if (JSON.stringify(b) !== initial) { await App.api.put('/api/ledger/' + entry.id, b); if (evLoaded && (tev || (entry.split && !eq(entry.event_id, v.event_id)))) await App.trip.others(entry.id, Object.assign({ split: entry.split }, b), tev, entry.date); }
      if (confirmToo) await App.api.post('/api/ledger/' + entry.id + '/confirm', b.date !== entry.date ? { date: b.date } : {});   // a date the person picked is kept; else one ahead becomes today
      done(confirmToo ? 'Confirmed' : 'Saved', b);
    } catch (ex) { err.textContent = ex.message; setBusy(false); }
  };
  const del = d.querySelector('[data-del]');
  if (del) del.onclick = async () => {
    const skip = entry.source === 'recurring' && pending;
    if (!(await App.confirm(skip ? 'It is skipped for this month only; the recurring row stays for later months.' : entryName(entry) + (rf ? ' refund' : '') + ' · ' + App.inr(Math.abs(entry.amount)) + ' on ' + App.date(entry.date) + ' will be removed.', { okLabel: 'Delete', danger: true, title: 'Delete this entry?' }))) return;
    setBusy(true);
    try { await App.api.del('/api/ledger/' + entry.id); d.close2(); App.toast('Deleted'); App.refresh(); }
    catch (ex) { err.textContent = ex.message; setBusy(false); }
  };
  return d;
};
})();
