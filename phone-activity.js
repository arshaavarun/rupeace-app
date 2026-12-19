/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* Activity: entries grouped by day, with dues, filters, the purchase a refund came back on, and search. */
(function () {
'use strict';
const App = window.App;
const esc = App.esc;
const { I, SY, curPeriod, dayLabel, entryName, entryRow, isRefund, loadUsage, monthBar, monthName, monthRange,
  noSetup, nowRow, openPicker, period, setMonth, setupCard, shiftPeriod, topBar, typeLabel, wire } = App.ph;

/* a wallet card on Home opens Activity with only that account's entries (App.showAccountEntries); the Activity tab clears it */
App.showAccountEntries = id => { ledgerF = FL0(); ledgerF.acct = [Number(id)]; ledgerFCard = true; if (/^#\/ledger/.test(location.hash)) App.refresh(); else location.hash = '#/ledger'; };   // a wallet card: Activity filtered to it
document.addEventListener('click', e => { const l = e.target.closest('a[href="#/ledger"]'); if (l && ledgerFCard) { ledgerF = FL0(); ledgerFCard = false; if (/^#\/ledger/.test(location.hash)) setTimeout(() => App.refresh(), 0); } }, true);   // the Activity tab after a wallet card: everything   // the Activity tab: everything   // also from the month close-off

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
  const body = () => '<div class="dd-rows">' + SECS.filter(([k]) => shown(k)).map(([k, l, any]) => { const v = valueOf(k);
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
const pickFoot = () => '<div class="pk-foot"><button type="button" data-pknone>Don&#39;t link. Keep it on its own.</button></div>';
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
      const hits = all.filter(e => searchHit(e, words)).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : App.idAge(b) - App.idAge(a)));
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
})();
