/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — Notifications (feature 'notify', app 2.6.9+): payment reminders every morning at 7 and low wallet balance
   alerts, for this person's own accounts, cards and wallets only. Approved with the owner 2026-12-21 (previews 1–9):
     - Account › This phone › Notifications: a page with a main switch; each section has its own switch at its top. A
       switch that is off folds its part away (only its own row shows); turning it on drops the rest down (App.drawer,
       the Due box's motion). Any section added later works the same way: add it to SECTIONS.
     - Every day, a few days before (1–7, the slider): payments coming up, card bills, savings maturing.
     - Just once: late payments (the morning after, still not marked paid), month close-off (on the 1st), card close-off
       (core/card-stmt.js: the moment the statement text is read, else the morning after the statement day; app code 38+).
     - Wallet alerts: a limit per wallet; the moment a saved entry (a bank text, typed in, or any later way) takes the
       wallet under it, a notification comes. Once per drop; again only after the wallet is back above the limit.
   The settings stay on this phone (localStorage), never in the family file: nobody sets another person's.
   Android does the showing (android Remind.java): the screens hand it the list of what is due (remindSet) each time
   the data changes, and it shows the day's reminders at 7 am even when RuPeace is closed. */
(function () {
'use strict';
const App = window.App;
if (!App.features || !App.features.on('notify')) return;

const KEY = 'rp.notify', WKEY = 'rp.notify.low';
const DEF = { on: true, up: true, days: 5, pay: true, card: true, save: true, once: true, late: true, close: true, cc: true, wal: true, w: {} };
const A = () => window.RuPeaceAndroid;
/** this app can show them: Android 2.6.9 or later */
const able = () => { try { const a = A(); return !!(a && a.remindSet); } catch (e) { return false; } };
const load = () => { let s = null; try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { s = null; } return Object.assign({}, DEF, s || {}, { w: Object.assign({}, (s && s.w) || {}) }); };
const save = s => { const was = load(); try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* full: kept for this visit */ } noted(was, s); };
/* the app log (core/applog.js): each switch the person turns, the days slider, and each wallet's alert (by its short
   code: never its name or the amount) */
const NAMES = { on: 'all notifications', up: 'upcoming reminders', pay: 'payments due', card: 'card bills', save: 'savings due', once: 'one-time reminders',
  late: 'overdue reminders', close: 'card close-offs', cc: 'card statements', wal: 'wallet alerts' };
function noted(was, s) {
  const L = App.applog; if (!L) return;
  try {
    Object.keys(NAMES).forEach(k => { if (!!was[k] !== !!s[k]) L.log('notify', { x: NAMES[k] + ' turned ' + (s[k] ? 'on' : 'off') + ' by you' }); });
    if (Number(was.days) !== Number(s.days)) L.log('notify', { x: 'start reminding changed by you', days: Number(s.days) || 0 });
    Object.keys(s.w || {}).forEach(id => {
      const a = (was.w || {})[id] || {}, b = s.w[id] || {}, row = L.code('accounts:' + id);
      if (!!a.on !== !!b.on) L.log('notify', { x: 'a wallet alert turned ' + (b.on ? 'on' : 'off') + ' by you', row });
      if (Number(a.lim) !== Number(b.lim)) L.log('notify', { x: 'a wallet alert amount changed by you', row });
    });
  } catch (e) { /* the log never stops a setting */ }
}
const esc = s => App.esc(s);
const meId = () => { const m = App.me && App.me(); return m && m.id != null ? Number(m.id) : null; };
const acct = id => ((App.opt && App.opt.accounts) || []).find(a => Number(a.id) === Number(id));
const mine = a => !!a && meId() != null && Number(a.owner_id) === meId();
const myWallets = () => ((App.opt && App.opt.accounts) || []).filter(a => a.kind === 'wallet' && a.active !== 0 && mine(a));
const isoAdd = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return App.ymd(d); };

/* ---------- what is due, for Android ---------- */
const AHEAD = 35;   // days of what is due handed over, so the 7 am reminders go on for a while without RuPeace being opened
/** {d, k, n, a, s, i}: date, kind (pay, card, save), name, amount, where from, and which one it is, so a bank text confirmed on
    the phone takes its reminder away (Android RemindPaid): the entry waiting, a bill's card; none for next month's, not made yet. Only this person's own: a payment from their
    own account or card (or, with no account, one they pay), their own card's bill, their own savings place */
const dueList = async () => {
  const today = App.today(), from = isoAdd(today, -1), to = isoAdd(today, AHEAD);
  const [led, ahead, sp] = await Promise.all([App.api.get('/api/ledger?' + App.qs({ from, to })), App.api.get('/api/ledger/ahead?' + App.qs({ from, to })).catch(() => null),
    App.api.get('/api/setup/savings_places').catch(() => null)]);
  const ents = (led.entries || []).concat((ahead && ahead.entries) || []);          // next month's rows are made only when it comes
  const rows = App.duesOf ? App.duesOf(ents, led.bills || [], led.balances || [], to.slice(0, 7)) : [];
  const out = [];
  rows.forEach(r => {
    if (r.type === 'income' || r.date < from || r.date > to) return;
    const e = r.e, a = acct(r.acct && r.acct[0]);
    const own = r.bill ? mine(r.a) : a ? mine(a) : !!e && Number(e.person_id) === meId();
    if (!own) return;
    const it = { d: r.date, k: r.bill ? 'card' : 'pay', n: (e && e.description) || r.name, a: Math.round(Number(r.amount) || 0), s: r.bill ? '' : (a ? a.name : '') }, i = r.bill ? r.a && r.a.id : e && e.id;
    if (i != null) it.i = String(i);
    out.push(it);
  });
  ((sp && sp.rows) || []).forEach(p => {
    if (p.active === 0 || !p.maturity_date || !mine({ owner_id: p.owner_id })) return;
    if (p.maturity_date >= today && p.maturity_date <= to) out.push({ d: p.maturity_date, k: 'save', n: p.name, a: 0, s: p.provider || '' });
  });
  return out.sort((x, y) => x.d.localeCompare(y.d));
};
/* ---------- card close-off (core/card-stmt.js; owner 2026-12-21) ---------- */
/** this person's own cards with a statement day: Android matches a statement text to one ({id, n, l4, sd, dd, done}) */
const myCards = () => {
  const cc = (App.opt && App.opt.settings && App.opt.settings.cc) || {};
  return ((App.opt && App.opt.accounts) || []).filter(a => a.kind === 'card' && a.active !== 0 && mine(a) && Number(a.statement_day) > 0).map(a => ({
    id: a.id, n: a.name, l4: (App.pm && App.pm.digitsOf ? App.pm.digitsOf(a) : [a.last4]).filter(Boolean).map(String),
    sd: Number(a.statement_day), dd: Number(a.due_day) || 0, done: (cc[a.id] && cc[a.id].stmt) || '' }));
};
/** the morning after each statement day not checked yet (this one, and the next): {d, k: 'cc', n, a, id, st, due};
    a = what RuPeace says the card owed that day (today's for one still to come) */
const ccList = async cards => {
  const CS = App.cardStmt, t = App.today(), out = [], at = {};
  if (!CS || !cards.length) return out;
  const want = [];
  cards.forEach(k => {
    const st1 = CS.onOrBefore(k.sd, t), st2 = CS.onOrBefore(k.sd, CS.shift(st1, 35));
    [st1, st2].forEach(st => { if (st && st !== k.done && CS.shift(st, 1) >= t) want.push([k, st]); });
  });
  const days = Array.from(new Set(want.map(w => (w[1] <= t ? w[1] : t))));
  await Promise.all(days.map(async dy => { const r = await App.api.get('/api/ledger?' + App.qs({ from: dy, to: dy })); (r.balances || []).forEach(b => { at[dy + '|' + b.id] = Number(b.balance) || 0; }); }));
  want.forEach(([k, st]) => {
    const bal = at[(st <= t ? st : t) + '|' + k.id];
    out.push({ d: CS.shift(st, 1), k: 'cc', n: k.n, a: Math.round(Math.max(0, -(bal || 0))), s: '', id: k.id, st, due: CS.dueAfter(st, k.dd) });
  });
  return out;
};
let sent = '', busy = null, again = false;
/** hand Android the settings and the list (after a change on this phone, a sync, or a setting) */
const push = async () => {
  if (!able() || !App.opt || meId() == null) return;
  if (busy) { again = true; return busy; }
  busy = (async () => {
    const s = load();
    let items = [];
    const cards = myCards();
    try { items = s.on ? (await dueList()).concat(s.once && s.cc ? await ccList(cards) : []) : []; } catch (e) { return; }   // the copy is not ready: next time
    const cfg = { on: s.on, up: s.up, days: s.days, pay: s.pay, card: s.card, save: s.save, once: s.once, late: s.late, close: s.close, cc: s.cc, cards, month: App.today().slice(0, 7) };
    const json = JSON.stringify({ cfg, items });
    if (json === sent) return;
    try { A().remindSet(json); sent = json; } catch (e) { /* older app */ }
  })().finally(() => { busy = null; if (again) { again = false; push(); } });
  return busy;
};

/* ---------- low wallet balance: straight away ---------- */
let lowBusy = false;
const lowCheck = async () => {
  if (!able() || lowBusy || !App.opt) return;
  const s = load(), ws = myWallets().filter(w => s.w[w.id] && s.w[w.id].on && Number(s.w[w.id].lim) > 0);
  if (!s.on || !s.wal || !ws.length) return;
  lowBusy = true;
  try {
    const t = App.today(), led = await App.api.get('/api/ledger?' + App.qs({ from: t, to: t }));
    let told = {}; try { told = JSON.parse(localStorage.getItem(WKEY) || '{}'); } catch (e) { told = {}; }
    if (!told || typeof told !== 'object') told = {};                  // a damaged note: start over, or no alert would ever come
    ws.forEach(w => {
      const b = (led.balances || []).find(x => Number(x.id) === Number(w.id)); if (!b) return;
      const bal = Number(b.balance) || 0, lim = Number(s.w[w.id].lim);
      if (bal >= lim) { delete told[w.id]; return; }
      if (told[w.id]) return;                                          // told already, until it is topped up above the limit
      const nm = /wallet|balance|pay\b/i.test(w.name) ? w.name : w.name + ' wallet';
      try { A().remindNow(JSON.stringify({ tag: 'low' + w.id, kind: 'low', title: 'Your ' + nm + ' balance is ' + App.inr(Math.round(bal)), text: 'Kindly top up if required.', go: '#/settings?s=accounts' })); told[w.id] = 1; } catch (e) { /* older app */ }
    });
    try { localStorage.setItem(WKEY, JSON.stringify(told)); } catch (e) { /* ignore */ }
  } catch (e) { /* not ready */ } finally { lowBusy = false; }
};

/* after anything is saved on this phone, or a sync brings changes: the list again, and the wallets */
let soon = null;
const changed = () => { clearTimeout(soon); soon = setTimeout(() => { lowCheck(); push(); }, 600); };
window.addEventListener('rp-data', changed);

/* a reminder was tapped: open where it points (now, or once the screens are ready) */
window.RuPeaceRemindOpen = atStart => {   // atStart: RuPeace has just opened, there may be nothing to open
  const go = () => {                       // a page: drawn under the opening, so Home does not show first. A pop-up: handed back, for once the opening has gone
    let h = null; try { h = A().remindTakeOpen(); } catch (e) { h = null; }
    if (!h) return;
    if (App.clearSheets) App.clearSheets();
    if (h === '#/goldfix') return () => App.goldPlan && App.goldPlan.manage();   // Gold's payment: Google Play's own page
    if (h === '#/cc') return () => App.closeOff && App.closeOff.cards();   // a card's close-off: Home, then its list
    if (h === '#/ledger' && App.duesShow) App.duesShow();
    if (location.hash === h && App.refresh) App.refresh(); else location.hash = h;
  };
  if (App.whenUnlocked) App.whenUnlocked(go, !atStart, true); else { const more = go(); if (more) more(); }
};
if (able()) setTimeout(() => window.RuPeaceRemindOpen(true), 0);   // opened from a reminder while RuPeace was closed

/* ---------- the page ---------- */
const ic = (n, h) => '<span class="al-ic" style="--c:' + h + '">' + App.ico(n, h) + '</span>';
const sw = (key, icon, hue, title, on) => '<div class="al-row nt-sw">' + ic(icon, hue) +
  '<button type="button" class="pss-sw" role="switch" data-nt="' + key + '" aria-checked="' + !!on + '"><span>' + esc(title) + '</span><i></i></button></div>';
/** a section's own line: its name (a tap on it switches too), the (i) with what each line under it does, the switch */
const headRow = (x, on) => '<div class="al-row nt-hd hi-f"><label for="nt_' + x.key + '">' + esc(x.title) + '</label>' + App.hintBtn(x.title) +
  '<button type="button" class="pss-sw nt-only" role="switch" id="nt_' + x.key + '" data-nt="' + x.key + '" aria-checked="' + !!on + '"><i></i></button><div class="hint hi-src">' + x.about + '</div></div>';
const slider = s => '<div class="al-row nt-sl"><div class="nt-slt"><b>Start reminding</b><span data-nt-dl>' + dayWord(s.days) + '</span></div>' +
  '<input type="range" min="1" max="7" step="1" value="' + s.days + '" data-nt-days aria-label="Start reminding, days before the due date" style="--p:' + ((s.days - 1) / 6 * 100) + '%">' +
  '<div class="nt-ticks" aria-hidden="true">' + [1, 2, 3, 4, 5, 6, 7].map(n => '<span>' + n + '</span>').join('') + '</div></div>';
const dayWord = n => n + (n === 1 ? ' day' : ' days') + ' before';
const walletRow = (w, s) => {
  const x = s.w[w.id] || {}, on = !!x.on, lim = Number(x.lim) > 0 ? Number(x.lim).toLocaleString('en-IN') : '';
  return '<div class="al-row nt-w" data-ntw="' + w.id + '">' + ic('wallet', App.hue ? App.hue(w.name) : '#2dd4bf') +
    '<span class="al-tx"><b>' + esc(w.name) + '</b><span data-ntb="' + w.id + '"></span></span>' +
    '<label class="nt-amt"><span>₹</span><input inputmode="numeric" placeholder="Amount" value="' + lim + '" data-ntl="' + w.id + '" aria-label="' + esc('Tell me when ' + w.name + ' goes below') + '"></label>' +
    '<button type="button" class="pss-sw nt-only" role="switch" data-ntwo="' + w.id + '" aria-checked="' + on + '" aria-label="' + esc(w.name + ' alerts') + '"><i></i></button></div>';
};
/* the sections, in order: a switch at the top (headRow), what its (i) says (about), and what shows under it when it is on (body) */
const SECTIONS = [
  { key: 'up', title: 'Upcoming reminders',
    about: 'Every morning until the due day.<br><b>Payments coming up:</b> all due recurring payments.<br><b>Card bills:</b> credit card reminders.<br><b>Savings maturing:</b> FDs and RDs, until they mature.',
    body: s => slider(s) + sw('pay', 'calendar', '#4e9fd1', 'Payments coming up', s.pay) + sw('card', 'card', '#7466d4', 'Card bills', s.card) + sw('save', 'piggy', '#e0a24f', 'Savings maturing', s.save) },
  { key: 'once', title: 'One-time reminders',
    about: 'A single notification each.<br><b>Late payments:</b> next day, if dues are not marked paid.<br><b>Month close-off:</b> on the 1st, check your bank, cash and wallets.<br><b>Card close-off:</b> when the statement text comes, else the next day.',
    body: s => sw('late', 'scroll', '#e08a5a', 'Late payments', s.late) + sw('close', 'bank', '#3aaea3', 'Month close-off', s.close) + sw('cc', 'card', '#7466d4', 'Card close-off', s.cc) },
  { key: 'wal', title: 'Wallets', about: 'Low balance alerts.',
    body: s => { const ws = myWallets(); return ws.length ? ws.map(w => walletRow(w, s)).join('') : '<div class="al-row nt-none">No wallets of yours yet. Add one in Accounts and cards.</div>'; } },
];
const secHtml = (x, s) => '<section class="nt-sec" data-nts="' + x.key + '"><div class="ph-card al-list">' + headRow(x, s[x.key]) + (s[x.key] ? '<div class="nt-body">' + x.body(s) + '</div>' : '') + '</div></section>';
const allHtml = s => '<div class="nt-all">' + SECTIONS.map(x => secHtml(x, s)).join('') + '</div>';

const balances = async el => {
  try {
    const t = App.today(), led = await App.api.get('/api/ledger?' + App.qs({ from: t, to: t }));
    el.querySelectorAll('[data-ntb]').forEach(n => { const b = (led.balances || []).find(x => Number(x.id) === Number(n.dataset.ntb)); n.textContent = b ? App.inr(Math.round(b.balance)) + ' now' : ''; });
  } catch (e) { /* the names are enough */ }
};

const page = (el, top) => {
  let s = load(), moving = false;
  el.innerHTML = top + '<div class="ph-card al-list nt-main"><div class="al-row nt-sw">' + ic('bell', '#f2b04f') +
    '<button type="button" class="pss-sw" role="switch" data-nt="on" aria-checked="' + s.on + '"><span>Notifications<small data-nt-onl>' + (s.on ? 'On for this phone' : 'Off for this phone') + '</small></span><i></i></button></div></div>' +
    (s.on ? allHtml(s) : '');
  App.hintWire(el); balances(el);
  const set = (k, v) => { s[k] = v; save(s); push(); };
  const fold = async (box, opening, parts) => { moving = true; const w = await App.drawer(box, opening, { parts }); if (!opening) (w || box).remove(); moving = false; };
  el.addEventListener('click', async e => {
    if (moving) return;
    const b = e.target.closest('[data-nt]');
    if (b) {
      const k = b.dataset.nt, on = b.getAttribute('aria-checked') !== 'true';
      b.setAttribute('aria-checked', on); set(k, on);
      if (k === 'on') {
        el.querySelector('[data-nt-onl]').textContent = on ? 'On for this phone' : 'Off for this phone';
        if (on) { el.querySelector('.nt-main').insertAdjacentHTML('afterend', allHtml(s)); const all = el.querySelector('.nt-all'); App.hintWire(all); balances(el); await fold(all, true, [...all.querySelectorAll('.nt-sec')]); }
        else { const all = el.querySelector('.nt-all'); if (all) await fold(all, false); }
        if (on) lowCheck();
        return;
      }
      const sec = SECTIONS.find(x => x.key === k);
      if (sec) {
        const card = b.closest('.ph-card');
        if (on) { card.insertAdjacentHTML('beforeend', '<div class="nt-body">' + sec.body(s) + '</div>'); const body = card.querySelector('.nt-body'); if (k === 'wal') balances(el); await fold(body, true, [...body.children]); }
        else { const body = card.querySelector('.nt-body'); if (body) await fold(body, false); }
        if (k === 'wal' && on) lowCheck();
      }
      return;
    }
    const wo = e.target.closest('[data-ntwo]');
    if (wo) {
      const id = wo.dataset.ntwo, on = wo.getAttribute('aria-checked') !== 'true';
      const x = s.w[id] = Object.assign({}, s.w[id], { on });
      wo.setAttribute('aria-checked', on); save(s);
      if (on && !(Number(x.lim) > 0)) { const i = el.querySelector('[data-ntl="' + id + '"]'); if (i) i.focus(); }
      if (on) lowCheck();
    }
  });
  el.addEventListener('input', e => {
    const d = e.target.closest('[data-nt-days]');
    if (d) { const n = Number(d.value); d.style.setProperty('--p', ((n - 1) / 6 * 100) + '%'); el.querySelector('[data-nt-dl]').textContent = dayWord(n); s.days = n; save(s); return; }
    const l = e.target.closest('[data-ntl]');
    if (l) {
      const digits = l.value.replace(/\D/g, '').slice(0, 7), n = Number(digits) || 0;
      l.value = digits ? n.toLocaleString('en-IN') : '';
      const id = l.dataset.ntl, x = s.w[id] = Object.assign({}, s.w[id], { lim: n });
      if (n > 0 && !x.on) { x.on = true; const t = el.querySelector('[data-ntwo="' + id + '"]'); if (t) t.setAttribute('aria-checked', 'true'); }
      save(s);
    }
  });
  el.addEventListener('change', e => {
    if (e.target.closest('[data-nt-days]')) push();
    if (e.target.closest('[data-ntl]')) lowCheck();   // a limit above what is in the wallet now: told straight away
  });
  el.addEventListener('focusout', e => { if (e.target.closest('[data-ntl]')) lowCheck(); });
};

App.notify = {
  able, page, push, lowCheck,
  /** the page's main switch */
  on: () => !!load().on,
};
/* the first look after the app opens */
setTimeout(changed, 4000);
})();
