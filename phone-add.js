/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* The add / edit sheet (App.quickAdd): amount, category, and one line for everything else (guessed); who a spend is for
   and its event (App.forOfList, App.eventFor). Shared trips (App.trip) are in phone-trips.js. */
(function () {
'use strict';
const App = window.App;
const esc = App.esc;
const { DOW, PARTS, TYPES, TYPE_WORD, addDays, blankUsage, count, dayLabel, entryName, loadUsage, openPicker, store,
  typeLabel, usageNow } = App.ph;

/* ================= add / edit sheet: amount, category, and one line for everything else (guessed) ================= */
const listOf = (kind, cur, pick) => (App.opt[kind] || []).filter(x => (x.active !== 0 || String(x.id) === String(cur)) && (!pick || pick(x)));
const SHORT = { expense: 'Expense', income: 'Income', savings: 'Savings', loan: 'Loan', transfer: 'Transfer' };
const totalOf = App.keypad.total, fmtTyped = App.keypad.fmt;   // core/core-keypad.js: the one money keypad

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
/* p100: only a default event (picked on its first day, or on Home) is put on new spends for you, and only for a spend
   dated within it (no Until: from its start on). p101: each person has their own default; a spend gets the default of the
   person who paid it (o.person; else mine). Without one nothing is; an event can always be picked by hand. */
App.eventFor = (date, o = {}) => {
  if (!date) return null;
  const out = App.evOut(), cid = Number(o.category_id) || 0;
  if (cid && recCats && recCats.has(cid)) return null;
  const pid = Number(o.person) || 0;
  const e = (o.events || App.events || []).find(x => x.state !== 'done' && (pid && x.defBy ? x.defBy.indexOf(pid) >= 0 : x.def));
  if (!e || !e.start_date || date < e.start_date || (e.end_date && date > e.end_date)) return null;
  if (o.pk && (out[e.id + '|' + o.pk] || (o.before && o.before(o.pk, e.start_date)))) return null;
  return e;
};

/* App.quickAdd({ entry, preset, amount }) — entry: edit / delete / confirm that row; preset: starting values; amount: starting amount. */
App.quickAdd = async (opts = {}) => {
  let { entry = null, preset = {}, amount = null, desc: descPreset = '', shop = '', extra = null, onSaved = null, note = '', refund = false, of = null, matched = false, takeout = null, head = '', box = null, back = null } = opts;   // note: html above the amount (a bank text in foreign money)
   // extra: more fields for a new entry (source); onSaved(body) after a save
   // refund (p94): money back on a purchase, saved as a spend with a minus amount; of: the purchase it came back on (its
   // details fill the form); matched: a bank text found that purchase. A saved refund (amount < 0) opens as Edit refund.
  if (!App.opt) await App.loadOptions();
  if (App.eventBack) App.eventBack.take();                         // another entry is opened: none waits for a new event any more
  if (entry && /"set"/.test(entry.split || '') && App.tripSettle) {   // p99: a settle-up opens as one
    try { const ev = ((await App.api.get('/api/events')).events || []).find(x => x.id === entry.event_id); if (ev) return App.tripSettle(ev, null, () => {}, entry); } catch (e) { /* opens as it is */ }
  }
  if (entry && /"k":"o"/.test(entry.split || '') && entry.refund_of) {   // p99: the others' part of a shared-trip spend: open the spend itself
    try { const m = ((await App.api.get('/api/ledger?' + App.qs({ from: App.addMonths(entry.date.slice(0, 7), -1) + '-01', to: entry.date }))).entries || []).find(x => x.id === entry.refund_of); if (m) return App.quickAdd({ entry: m, onSaved }); } catch (e) { /* opens as it is */ }
  }
  const edit = !!entry, pending = edit && entry.status === 'pending', today = App.today();
  const rf = refund || (edit && entry.type === 'expense' && Number(entry.amount) < 0);
   // takeout (core/phone-savings-out.js, feature 'savout'): money taken out of savings place `takeout`, saved as a savings
   // entry with a minus amount: From the place, Into an account. head: the sheet's title (Take out, Close <place>); note:
   // the line under the description. A saved take-out (savings, amount < 0) opens as Edit take out.
  const to = !!takeout || (edit && entry.type === 'savings' && Number(entry.amount) < 0);
   // box (core/phone-loan-close.js, Close loan and Part-pay): a sheet for one job, its kind and category set by preset: in
   // place of the tiles, box(amount) says what this amount does (html, or a promise of it), again as the amount changes
  const bx = !!box && !edit;
  let boxSeq = 0;
  const drawBox = () => {
    const n = ++boxSeq;
    Promise.resolve(box(totalOf(amt) || 0)).then(h => { if (n === boxSeq && catsEl) catsEl.innerHTML = h ? '<div class="to-note">' + App.ico('check') + '<span>' + h + '</span></div>' : ''; }).catch(() => {});
  };
  if (takeout && !edit) preset = Object.assign({ method: 'Bank transfer' }, preset, { type: 'savings', savings_id: takeout });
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
  const spR = () => (sp && sp.py ? App.trip.resolve(sp, totalOf(amt) || 0) : sp);   // several paid (core/phone-split.js): as it will be saved
  const spOther = () => { const r = spR(); return !!(r && r.by && r.by !== 'us' && !r.none && tripEv()); };
  let amt = edit ? String(Math.round(Math.abs(sp && ((sp.by && sp.by !== 'us') || sp.py) && Number(sp.t) > 0 ? sp.t : entry.amount) * 100) / 100) : amount != null ? String(amount) : '';
  let desc = edit ? entry.description || '' : descPreset || '';
  const shopKey = () => App.payeeKey(shop || desc);                  // shop: a bank text's own, when its note says something else
  let u = usageNow() || blankUsage(), showAll = false, busy = false, more = false;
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
    const on = App.eventFor(v.date, { events: evs, person: sp && sp.by && sp.by !== 'us' ? -1 : v.person_id, category_id: v.category_id, pk: shopKey() });   // p101: the payer's default
    v.event_id = on ? on.id : null; evAuto = !!on;
    evForApply();
  };
  /* p100: open events (on, ended but not closed, coming); a closed one only for a spend dated within it, or the one it has */
  const evChoices = () => evs.filter(e => e.state !== 'done' || String(e.id) === String(v.event_id) || (v.date >= e.start_date && v.date <= (e.end_date || e.closed || e.start_date)));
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

  /* categories: 7 icon tiles, this phone's person's 6 most used and Misc last (App.catTop; the picked one always among
     them), then More (a picker with search) */
  const byUse = t => App.catRank(t, listOf('categories', v.category_id, c => c.type === t), u);
  /* a long word (Miscellaneous) gets letters small enough to stay in one piece */
  const longest = n => String(n || '').split(/[\s\/&-]+/).reduce((m, w) => Math.max(m, w.length), 0);
  const tile = (c, attr) => '<button type="button" class="qa-tile" ' + attr + ' aria-pressed="' + eq(c.id, v.category_id) + '"><span class="i" style="--ic:' + App.hue(c.name) + '">' + App.iconFor(c.name, v.type) + '</span><span class="n"' + (longest(c.name) > 10 ? ' style="--lw:' + longest(c.name) + '"' : '') + '>' + esc(c.name) + '</span></button>';
  const famPay = () => v.type === 'loan' && !!v.loan_id && ((App.opt && App.opt.loans) || []).some(l => eq(l.id, v.loan_id) && l.kind === 'family');
  const drawCats = () => {
    const t = v.type;
    if (famPay()) { famPick(); catsEl.innerHTML = ''; drawFam(); return; }
    if (t === 'transfer') { catsEl.innerHTML = ''; return; }
    if (bx) { drawBox(); return; }
    if (to) { catsEl.innerHTML = note ? '<div class="to-note">' + App.ico('back') + '<span>' + note + '</span></div>' : ''; return; }   // a take-out: its place's category, no tiles
    if (d && !edit) { const h = d.querySelector('.bs-head h2'); if (h && h.textContent === 'Pay back') h.textContent = 'New ' + (TYPE_WORD[t] || 'entry'); }
    const cats = byUse(t), N = 7;
    const top = App.catTop(t, cats.length <= N + 1 ? cats.length : N, v.category_id, cats, u);   // 8 or fewer: all of them, no More
    const more = cats.length > top.length;
    catsEl.innerHTML = '<div class="qa-grid">' + top.map(c => tile(c, 'data-k="category_id" data-v="' + c.id + '"')).join('') +
      (more ? '<button type="button" class="qa-tile more" data-pickcat><span class="i mdots">' + App.ico('dots') + '</span><span class="n">More</span></button>'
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
  const evItem = (x, on) => '<button type="button" class="qa-ddi qa-ddev' + (on ? ' on' : '') + '" data-dv="' + x.id + '">' + App.ico('paperplane') + '<span>' + esc(x.name) + '<small>' + esc(App.evWhen(x)) + '</small></span>' + (on ? '<i aria-hidden="true">✓</i>' : '') + '</button>';   // p100: with when it is on
  const ddOpen = (anchor, html, onPick, cls) => {
    if (App.splitPanel && App.splitPanel.isOpen()) App.splitPanel.close();   // another list: the split drop-down goes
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
  const acctMenu = (key, title, skip) => ddHead(title) + listOf('accounts', v[key], a => !skip || !eq(a.id, skip) || eq(a.id, v[key])).map(a => ddItem(String(a.id), a.name + (a.last4 ? ' ••' + a.last4 : ''), eq(a.id, v[key]), false, App.acctRound(a, 'qa-mini'))).join('');
  const peopleMenu = (key, title, family, list) => ddHead(title) + (family ? ddItem('', 'Family', v[key] == null, false, App.familyIco()) : '') +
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
    if (oth) { const ob = spR().by; P.push(tok('by', 'Paid by', App.trip.face(tev, ob, 'tk-o'), short(App.trip.nameOf(tev, ob)), { aria: App.trip.nameOf(tev, ob) })); }
    else if (byList().length > 1 || tev) P.push(tok('by', rf ? 'Refund\nfor' : to ? 'Taken by' : v.type === 'income' ? 'Got by' : 'Paid by', personRound(v.person_id), short(nm('people', v.person_id)) || '?', { aria: nm('people', v.person_id) || 'someone' }));
    if (t === 'transfer') { P.push(acctTok('from', 'From', v.account_id)); P.push(acctTok('to', 'To', v.to_account_id)); }
    else if (to) {                                                    // a take-out: From the place, Into an account
      P.push(tok('sav', 'From', tint('piggy', '#3fb58a'), short(nm('savings', v.savings_id)), { aria: nm('savings', v.savings_id) }));
      P.push(acctTok('src', 'Into', v.account_id));
    }
    else if (!oth) {
      const inc = t === 'income', srcs = accountsFor(v.method, v.account_id);
      const via = rf ? 'Refund\ninto' : inc ? 'Got via' : 'Paid via';
      P.push(v.method ? tok('how', via, rnd(App.payArt(v.method), 'pm'), App.payShort(v.method), { aria: v.method }) : dimTok('how', via, 'card', 'Pick one', true));
      if (!(v.method === 'Cash' && srcs.length <= 1) && srcs.length) P.push(acctTok('src', rf ? 'Back\ninto' : inc ? 'Into' : 'From', v.account_id));
    }
    if (t === 'loan') {
      const part = (PARTS.find(x => x[0] === v.loan_part) || [])[1] || 'EMI';
      P.push(v.loan_id ? tok('loan', famPay() ? 'Pay back' : bx || part === 'EMI' ? 'Loan' : part === 'Prepayment' ? 'Part-pay' : part, tint(famPay() ? 'family' : 'bank', '#dd7272'), short(nm('loans', v.loan_id)), { aria: nm('loans', v.loan_id) + ', ' + part }) : dimTok('loan', 'Loan', 'bank', 'Pick one', true));
    }
    if (t === 'savings' && !to) P.push(v.savings_id ? tok('sav', 'Into', tint('piggy', '#3fb58a'), short(nm('savings', v.savings_id)), { aria: nm('savings', v.savings_id) }) : dimTok('sav', 'Into', 'piggy', 'Pick one', true));
    // the date: a little calendar page; the app's own calendar opens straight away (core/datepicker.js), from a box laid over it
    const [, dmo, dday] = (v.date || today).split('-').map(Number);
    const dn = v.date === today ? 'Today' : v.date === addDays(today, -1) ? 'Yesterday' : DOW[new Date(Number(v.date.slice(0, 4)), dmo - 1, dday).getDay()] || '';
    P.push('<label class="tk tk-date"><span class="tk-tip">Date</span>' + rnd('<i>' + App.MN[dmo - 1].slice(0, 3).toUpperCase() + '</i><b>' + dday + '</b>', 'cal') + '<span class="tk-nm">' + esc(dn) + '</span>' +
      App.dateInput(' data-qdate aria-label="Date, ' + esc(dateWord(v.date)) + '"', v.date) + '</label>');
    const forW = rf ? 'Spent\nfor' : 'Paid for';
    if (t === 'expense') P.push(v.for_id ? tok('for', forW, personRound(v.for_id), short(nm('people', v.for_id))) : tok('for', forW, rnd(App.familyIco(), 'tint', '--ic:#2f8f86'), 'Family'));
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
    const { whole, mine, pt } = splitOf(), n = Object.keys(pt).length, back = Math.max(0, whole - mine), r = spR();
    let h;
    if (r.off && !sp.none) h = '<b>Split ' + App.plural(n, 'way') + '</b> · check who paid<small>' + (r.off > 0 ? App.inr(r.off) + ' of ' + App.inr(whole) + ' not paid by anyone' : 'Paid ' + App.inr(-r.off) + ' more than ' + App.inr(whole)) + '</small>';
    else if (r.py && !sp.none) { const net = (Number(r.py.us) || 0) - mine; h = '<b>' + (sp.a ? 'Split by amounts' : 'Split ' + App.plural(n, 'way')) + '</b>' + (whole ? ' · your share ' + App.inr(mine) : '') + '<small>' + esc(App.trip.payers(tev, r)) + ' paid' + (net > 0.004 ? ' · you get back ' + App.inr(net) : net < -0.004 ? ' · you owe ' + App.inr(-net) : '') + '</small>'; }
    else if (sp.none) h = '<b>Only ours</b> · not split<small>Tap to split it with others on ' + esc(tev.name) + '</small>';
    else if (spOther()) h = '<b>' + esc(App.trip.nameOf(tev, sp.by)) + ' paid</b>' + (whole ? ' · your share ' + App.inr(mine) : '') + '<small>' + (whole ? 'Only your share is an expense owed' : 'Click here to work on the shares') + '</small>';
    else h = '<b>' + (sp.a ? 'Split by amounts' : 'Split ' + App.plural(n, 'way')) + '</b>' + (whole ? ' · your share ' + App.inr(mine) : '') + '<small>' + (whole ? (back > 0.004 ? 'You’re owed ' + App.inr(back) : 'It’s all yours') : 'Shares show once you type the amount') + '</small>';
    el.classList.toggle('off', !!sp.none);
    el.setAttribute('aria-label', 'Split: ' + el.textContent);
    el.innerHTML = '<span class="ic" aria-hidden="true">÷</span><span class="tx">' + h + '</span><span class="ch" aria-hidden="true">›</span>';
  };
  /* p99: how this spend is split: equally by shares, only some of us, exact amounts, or only ours */
  const openSplit = anchor => {
    const tev = tripEv(); if (!tev) return;
    if (App.splitPanel && App.splitPanel.on()) {                     // the split drop-down (core/phone-split.js)
      if (App.splitPanel.isOpen()) return App.splitPanel.close();
      ddClose();
      return App.splitPanel.open({ d, anchor, tev, sp, whole: splitOf().whole, onChange: s => { sp = s; drawSum(); } });
    }
    const ppl = App.trip.people(tev), { whole, pt } = splitOf(), oth = spOther();
    const w = (sp && sp.w) || Object.fromEntries(ppl.map(p => [p.k, p.s]));
    const item = (val, label, on, am, ic, off) => '<button type="button" class="qa-ddi' + (on ? ' on' : '') + (off ? ' off' : '') + '" data-dv="' + esc(val) + '">' + (ic || '') + '<span>' + esc(label) + '</span>' + (am != null ? '<span class="tamt">' + am + '</span>' : '') + (on ? '<i aria-hidden="true">✓</i>' : '') + '</button>';
    const again = () => { ddClose(); drawSplit(); openSplit(d.querySelector('[data-dd="split"]')); };
    if (sp && sp.ex) {                                               // exact amounts: one box each
      const cur = sp.a || pt;
      ddOpen(anchor, ddHead('Split ' + App.inr(whole) + ' by amounts') + ppl.map(p => '<label class="trip-ex">' + App.trip.face(tev, p.k) + '<span>' + esc(p.k === 'us' ? 'Us' : p.n) + '</span><input type="text" inputmode="decimal" data-tex="' + p.k + '" value="' + (cur[p.k] ? Math.round(cur[p.k] * 100) / 100 : '') + '" placeholder="0"></label>').join('') +
        '<div class="qa-err" data-texerr></div><div class="qa-ddf"><button type="button" class="btn" data-dv="back">Equally</button><button type="button" class="btn primary" data-dv="ok">Done</button></div>', val => {
          if (val === 'back') { delete sp.ex; delete sp.a; return again(); }
          const a = {}; ddEl.querySelectorAll('[data-tex]').forEach(i => { const x = App.amt(i.value) || 0; if (x > 0) a[i.dataset.tex] = Math.round(x * 100) / 100; });
          const sum = Object.values(a).reduce((x, y) => x + y, 0);
          if (whole && Math.abs(sum - whole) > 0.009) { ddEl.querySelector('[data-texerr]').textContent = 'Sums up to ' + App.inr(sum) + ', not ' + App.inr(whole); return; }
          if (oth && !(a.us > 0)) { ddEl.querySelector('[data-texerr]').textContent = 'Only your share counts as your spend'; return; }
          sp.a = a; delete sp.ex; delete sp.w; ddClose(); drawSum();
        });
      /* type one person's amount: everyone you haven't typed for shares what is left, by their shares; a box cleared joins them again */
      const typed = new Set(), num = i => App.amt(i.value) || 0, wt = k => Number(w[k]) || 0;
      const say = t => { const e = ddEl && ddEl.querySelector('[data-texerr]'); if (e) { e.textContent = t; e.classList.toggle('ok', !t); } };
      const rebalance = () => {
        if (!ddEl || !whole) return;
        const boxes = [...ddEl.querySelectorAll('[data-tex]')], free = boxes.filter(b => !typed.has(b.dataset.tex) && wt(b.dataset.tex) > 0);
        const left = Math.round((whole - boxes.filter(b => typed.has(b.dataset.tex)).reduce((t, b) => t + num(b), 0)) * 100);
        const W = free.reduce((t, b) => t + wt(b.dataset.tex), 0);
        if (free.length && W > 0) {
          let rest = Math.max(0, left);
          free.forEach((b, i) => { const c = i === free.length - 1 ? rest : Math.round(Math.max(0, left) * wt(b.dataset.tex) / W); rest -= c; b.value = c > 0 ? String(c / 100) : ''; });
        }
        const off = Math.round(whole * 100) - boxes.reduce((t, b) => t + Math.round(num(b) * 100), 0);
        say(off > 0 ? App.inr(off / 100) + ' still to split' : off < 0 ? App.inr(-off / 100) + ' more than ' + App.inr(whole) : '');
      };
      ddEl.querySelectorAll('[data-tex]').forEach(i => i.addEventListener('input', () => {
        if (String(i.value).trim() === '') typed.delete(i.dataset.tex); else typed.add(i.dataset.tex);
        rebalance();
      }));
      if (!sp.a) rebalance();                                        // first time: everyone's part by shares, already worked out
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
    if (key === 'loan') return ddOpen(anchor, ddHead('Loan') + (listOf('loans', v.loan_id).map(l => ddItem('l' + l.id, l.name + (l.kind === 'family' ? ' · pay back' : ''), eq(l.id, v.loan_id))).join('') || '<div class="qa-ddh">Create a Loan first (Ahead → Loans)</div>') +
      (famPay() ? '' : ddHead('Part') + PARTS.map(([k, l]) => ddItem('p' + k, l, v.loan_part === k)).join('')), val => { if (val[0] === 'l') { v.loan_id = Number(val.slice(1)); famPick(); } else v.loan_part = val.slice(1); done(); drawCats(); });
    if (key === 'sav') return ddOpen(anchor, ddHead('Savings place') + (listOf('savings', v.savings_id).map(x => ddItem(String(x.id), x.name, eq(x.id, v.savings_id))).join('') || '<div class="qa-ddh">Create Savings first (Ahead → Savings)</div>'), val => { v.savings_id = Number(val); done(); });
    if (key === 'ev') return ddOpen(anchor, ddHead('For an event') + ddItem('', 'None', v.event_id == null) + App.evGroups(evChoices()).map(([h, l]) => ddHead(h) + l.map(x => evItem(x, eq(x.id, v.event_id))).join('')).join('') +
      '<button type="button" class="qa-ddi qa-ddnew" data-dv="new">' + App.ico('plus') + '<span>New event</span></button>', val => {
        if (val === 'new') {                                          // to the Events screen to add it; this entry waits and comes back linked to it
          ddClose(); d.close2();
          return App.eventBack.go(opts, { v: Object.fromEntries(KEYS.map(k => [k, v[k]])), amt, desc });   // core/event-back.js
        }
        if (!val && v.event_id) App.evOutAdd(v.event_id, shopKey());   // this shop stays off that event
        v.event_id = val ? Number(val) : null; touched.event_id = true; evAuto = false; evForApply(); done();
      });
    if (key === 'for') return ddOpen(anchor, peopleMenu('for_id', 'Paid for', true), val => { v.for_id = val ? Number(val) : null; touched.for_id = true; forAuto = false; forByEv = false; done(); });
    if (key === 'split') return openSplit(anchor);
    if (key === 'by') {
      const tev = tripEv(), oth = tev && spOther();
      const fam = peopleMenu('person_id', v.type === 'income' ? 'Who received it' : 'Paid by', false, byList()).replace(/ class="qa-ddi on"/g, oth ? ' class="qa-ddi"' : ' class="qa-ddi on"').replace(oth ? /<i aria-hidden="true">✓<\/i>/g : /$^/, '');
      const trip = tev ? ddHead('On ' + tev.name) + App.trip.people(tev).filter(p => p.k !== 'us').map(p => ddItem('t:' + p.k, p.n, oth && sp.by === p.k, false, App.trip.face(tev, p.k))).join('') : '';
      return ddOpen(anchor, fam + trip, val => {
        if (/^t:/.test(val)) { sp = Object.assign({}, sp || {}, { by: val.slice(2) }); delete sp.none; delete sp.py; delete sp.pf; touched.person_id = true; return done(); }
        if (sp) { if (sp.by && sp.by !== 'us' && !v.method) { v.method = u.lastMeth[v.type] || 'UPI'; touched.account_id = false; v.account_id = null; } sp.by = 'us'; delete sp.py; delete sp.pf; }   // back from someone else on the trip: how you paid comes back
        v.person_id = Number(val); touched.person_id = true; autoEvent();   // p101: the payer's own default event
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
      h += sec('Paid for', '<div class="ph-wrap">' + chip('for_id', '', 'Family', v.for_id == null, App.familyIco()) + fors.map(p => chip('for_id', p.id, p.name, eq(p.id, v.for_id))).join('') + '</div>');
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
    if (App.splitPanel && App.splitPanel.isOpen()) App.splitPanel.close();   // a new amount: the split is worked out again when it opens
    drawSplit(); drawSave(); drawRf();
    if (bx) drawBox();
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
      showTip('evfor', sumEl.querySelector('.tk[data-dd="for"]'), App.ico('paperplane') + 'Paid for <b>' + esc(who) + '</b>: ' + esc(fe.name) + ' is for ' + esc(who) + '.');
    }
    const ev = evAuto && evs.find(x => eq(x.id, v.event_id));
    if (ev && !tipDone.ev) {
      const end = ev.end_date;
      showTip('ev', d.querySelector('.qa-evp'), App.ico('paperplane') + 'Ongoing event: new spends tagged till ' + (end ? App.dm(end) : 'it is closed') + '.<small>Tap ✕ to un-tag.</small>', true);
    }
  };
  /* a refund (p94): the note at the top says what it is back on and what that purchase now counts as; "Which purchase?"
     under the note links it (filled from the purchase when picked), or offers the recent ones on the category */
  let cands = null;                                                 // recent purchases, for Which purchase?
  const leftOf = p => { const mine = edit && entry.refund_of === p.id ? Math.abs(Number(entry.amount)) : 0; return Math.round((p.amount - (p.refunded || 0) + mine) * 100) / 100; };
  const candsFor = cid => (cands || []).filter(p => !cid || eq(p.category_id, cid));
  const drawRf = () => {
    if (!rf || !d) return;
    const nEl = d.querySelector('[data-rfnote]'), bEl = d.querySelector('[data-rfbuy]'), a = totalOf(amt) || 0;
    if (nEl) nEl.innerHTML = App.ico('back') + '<span>' + (rof ? 'Back on <b>' + esc(rof.name) + '</b>. It now counts as <b>' + App.inr(Math.max(0, leftOf(rof) - a)) + '</b> spent.'
      : 'Money refunded for say, online returns.') + '</span>';
    if (!bEl) return;
    bEl.classList.toggle('on', !!rof);
    let sub;
    if (rof) { const ac = acctOf(rof.account_id); sub = rof.name + ' · ' + App.inr(rof.amount) + ' · ' + App.dm(rof.date) + (ac ? ' · ' + short(ac.name) : ''); }
    else if (!cands) sub = 'Looking for recent purchases…';
    else {
      const list = candsFor(v.category_id), cn = nm('categories', v.category_id);
      sub = list.length ? list[0].name + ' ' + App.inr(list[0].amount) + ' · ' + App.dm(list[0].date) + (list.length > 1 ? ', and ' + (list.length - 1) + ' more' + (cn ? ' on ' + cn : '') : '')
        : cands.length ? (cn ? 'No spends on ' + cn + ' · Tap to see all' : 'Tap to pick one') : 'No purchases in last 6 months';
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
      note: (a ? '<b>' + App.inr(a) + ' back</b>' + (ac ? ' on ' + esc(ac.name) : '') + '. ' : '') + 'Select what this Refund is for!',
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
    if (t && !edit && !rf && !to && !bx) t.textContent = famPay() ? 'Pay back' : 'New ' + (TYPE_WORD[v.type] || 'entry');
    if (amtX.textContent && amtX.textContent.indexOf(' + ') > 0) return;            // the sum of several amounts is showing
    const o = famPay() && !edit && famOwed ? famOwed[v.loan_id] : null;
    if (o == null) { if (amtX.dataset.fam) { amtX.innerHTML = ''; amtX.hidden = true; delete amtX.dataset.fam; } return; }
    const a = totalOf(amt) || 0;
    amtX.dataset.fam = '1'; amtX.hidden = false;
    amtX.innerHTML = esc(nm('loans', v.loan_id)) + ': ' + App.inr(o) + ' left' + (a > 0 ? ' → <b>' + App.inr(Math.max(0, o - a)) + '</b> after this' : '');
  };

  const d = App.bsheet({
    title: !edit ? (rf ? 'Refund' : to ? head || 'Take out' : bx && head ? head : 'New ' + (TYPE_WORD[v.type] || 'entry')) : pending ? 'Confirm entry' : rf ? 'Edit refund' : to ? 'Edit take out' : 'Edit entry', cls: 'qa qa3' + (rf ? ' qa-rf' : '') + (to ? ' qa-to' : ''), focus: false, dock: !document.querySelector(App.OPEN),
    // waiting to be confirmed: a one-line note (no type tabs), so the whole sheet fits without scrolling
    body: (pending ? '<div class="qa-pendnote one">' + (entry.source === 'recurring' ? 'Recurring - ' : entry.source === 'oneoff' ? 'Bomb - ' : '') + 'Change what differs, then ✓ to confirm.</div>' : '') +
      (edit || rf || to ? '' : (App.guide ? App.guide.tip('add', 'Type the amount, tap a category, then ✓. The rounds under the keypad are what the app guessed: tap one to change it.') : '')) +
      ((to ? '' : note) || (rf ? '<div class="sm-from rf-note" data-rfnote></div>' : '')) + '<button type="button" class="qa-big" data-amtbox aria-label="' + (rf ? 'Amount back' : 'Amount') + '"><span class="cur">' + (rf ? '+₹' : '₹') + '</span><span data-amtv></span><i class="caret" aria-hidden="true"></i></button>' +
      '<div class="qa-amtx" data-amtx hidden></div>' +
      '<label class="qa-note"><span class="qa-ni" aria-hidden="true">' + App.ico('scroll') + '</span><input type="text" data-note maxlength="200" placeholder="Add a note" aria-label="Note" enterkeyhint="done" autocomplete="off" value="' + esc(desc) + '">' +
        '</label>' +
      (rf ? '<button type="button" class="rf-buy" data-rfbuy aria-label="Which purchase it came back on"></button>' : '') +
      '<div data-cats></div>' +
      '<div class="qa-more" data-dyn hidden></div>' +
      App.keypad.html(' data-keys') +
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
      (entry.refunded_last ? ' on ' + App.dm(entry.refunded_last) : '') + ' · counts as ' + App.inr(Math.max(0, entry.amount - entry.refunded)) + ' spent</span></div>');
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
  if (!edit && !rf && !to && App.guide && App.guide.first) App.guide.first('add-' + v.type);   // the first time this kind is added: what goes where
  const noteEl = d.querySelector('[data-note]');
  noteEl.addEventListener('input', () => { desc = noteEl.value; });
  noteEl.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); noteEl.blur(); } });
  if (((App.opt && App.opt.loans) || []).some(l => l.kind === 'family')) {
    App.api.get('/api/loans').then(r => { if (!d.open) return; famOwed = {}; ((r && r.loans) || []).forEach(l => { famOwed[l.id] = l.outstanding; }); drawFam(); }).catch(() => {});
  }
  if (!edit) famPick();
  Promise.all([App.api.get('/api/events'), App.loadRecCats()]).then(([r]) => { if (!d.open) return; evs = App.events = (r && r.events) || []; evLoaded = true; if (!edit) autoEvent(); drawAll(); }).catch(() => {});
  if (!usageNow()) loadUsage().then(x => { if (!d.open) return; u = x; if (!edit && !touched.method) { v.method = null; if (!touched.account_id) v.account_id = null; fillDefaults(); guessFromCategory(); } drawAll(); });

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
    if (k === 'ok') return save(pending);
    if (cur != null && !amt.includes('+') && (k === 'del' || k === '.' || /^\d$/.test(k))) return pressAt(k);
    if (cur != null && k === '00') { pressAt('0'); if (cur != null) pressAt('0'); else press('0'); return; }
    cur = null;
    const was = amt;
    amt = App.keypad.type(amt, k);
    if (amt === was && /^\d$/.test(k)) return;                    // full: nothing typed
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
    if (e.target.closest('[data-evx]')) { ddClose(); App.evOutAdd(v.event_id, shopKey()); v.event_id = null; touched.event_id = true; evAuto = false; evForApply(); return drawSum(); }
    openDd('ev', b);
  });
  d.addEventListener('click', e => { const b = e.target.closest('[data-dd="split"]'); if (b) openSplit(b); });   // p99: the split line under the note line
  d.addEventListener('pointerdown', e => { if (ddEl && !ddEl.contains(e.target) && !e.target.closest('[data-dd]')) ddClose(); }, true);
  d.querySelector('.bs-body') && d.querySelector('.bs-body').addEventListener('scroll', () => ddClose(), { passive: true });

  /* an edit changes its kind from the title ("Edit savings ▾"); the old row of type tabs took a line of the screen */
  const tsw = d.querySelector('.bs-head h2');
  const drawTitle = () => { tsw.innerHTML = '<button type="button" class="qa-tsw" data-typepick aria-haspopup="menu" aria-label="Kind: ' + esc(SHORT[v.type]) + ', tap to change">Edit ' + esc(TYPE_WORD[v.type] || 'entry') + ' <em aria-hidden="true">▾</em></button>'; };
  if (edit && !pending && !rf && !to) {             // a refund or a take-out keeps its kind (a minus amount is only those two)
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
    if (k === 'event_id') { if (raw === '' && evPrev) App.evOutAdd(evPrev, shopKey()); evAuto = false; evForApply(); }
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
    date: v.date, type: v.type, category_id: v.category_id || null, description: desc.trim(), amount: (rf || to ? -1 : 1) * totalOf(amt), refund_of: rf && rof ? rof.id : null,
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
    const r = spR(), { whole, mine } = splitOf(), o = { by: r.by || 'us', t: whole };
    if (r.a) { o.a = r.a; if (r.at) o.at = r.at; if (r.b) o.b = r.b; } else if (r.w) o.w = r.w;   // at, b: which amounts were typed, and how the rest shared (core/phone-split.js)
    if (r.py) { o.py = r.py; o.n = App.trip.listNames(tev, Object.keys(r.py).filter(k => k !== 'us')); }   // several paid: the others' names, for Activity
    if (o.by === 'us') return r.py ? { split: JSON.stringify(o), amount: Number(r.py.us) || 0 } : { split: JSON.stringify(o) };   // our row: what we paid
    if (!r.py) o.n = App.trip.nameOf(tev, o.by);                       // shown in Activity without the trip at hand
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
      if (spR().off) return 'What each one paid doesn’t add up to ' + App.inr(whole) + ': tap the split line';
      if (sp.a && Math.abs(sum - whole) > 0.009) return 'The split adds up to ' + App.inr(sum) + ', not ' + App.inr(whole) + ': tap the split line';
      if (spOther() && !(mine > 0)) return 'Your share is ₹0: add yourselves to the split, or leave this spend out';
    }
    if (v.type === 'transfer' && (!b.account_id || !b.to_account_id)) { open(); return 'Pick both accounts for the transfer'; }
    if (v.type === 'loan' && !b.loan_id && listOf('loans').length > 1) { open(); return 'Pick which loan'; }
    if (v.type === 'savings' && !b.savings_id && listOf('savings').length > 1) { open(); return 'Pick the savings place'; }
    return '';
  };
  const initial = edit ? JSON.stringify(bodyOf()) : '';
  if (edit && back) { Object.assign(v, back.v); amt = back.amt; desc = back.desc; noteEl.value = desc; touched.event_id = true; evAuto = false; drawAll(); }   // back from "+ New event": as it was left, on the new event; saving changes this same entry
  const setBusy = on => { busy = on; d.querySelectorAll('[data-save], [data-del]').forEach(x => { x.disabled = on; }); };
  const done = (msg, b) => {
    if (b) { if (b.person_id) store.set('ff.lastBy', b.person_id); if (usageNow()) count(usageNow(), b); if (onSaved) { try { onSaved(b); } catch (e) { /* the entry is saved */ } } }
    d.close2(); App.toast(msg); App.refresh();
  };
  const save = async confirmToo => {
    if (busy) return;
    const b = bodyOf(), problem = check(b);
    err.textContent = problem; if (problem) return;
    setBusy(true);
    try {
      const tev = tripEv();
      // the app log (core/applog.js trail): whether the event on it was filled in by the app or picked here
      if (App.applog && App.applog.hint && b.event_id) App.applog.hint('entries', { event: evAuto && !touched.event_id ? 'filled in by the app' : 'picked by you' });
      if (!edit) { const r = await App.api.post('/api/ledger', extra ? Object.assign({}, b, extra) : b); if (tev || b.split) await App.trip.others(r && r.row && r.row.id, b, tev); if (App.guide) { App.guide.mark('added'); App.guide.saved(r && r.row); } return done('Saved · ' + App.inr(Math.abs(b.amount)) + ' ' + (rf ? 'refund' : to ? 'taken out' : b.type === 'income' ? 'in' : typeLabel(b.type).toLowerCase()), b); }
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
