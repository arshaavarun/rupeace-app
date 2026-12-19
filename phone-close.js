/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: the month close-off (approved previews/monthcheck*.html: 1 welcome, 2B one list, 3 when it doesn't match,
   4A "November close-off" strip on Home, 5B a note slides up when everything matches).
   The first time a phone opens Home in a new month: a short welcome with last month in one line, then a check that every
   account and card in RuPeace matches the bank apps. Each can be skipped on its own; Home keeps the strip until all match.
   Each account is checked by its owner (Family Setup › Accounts › Owner); one with no owner (cash, joint) by anyone.
   Everyone sees every account and who did what; the strip stays until every account is matched or fixed (approved:
   previews/closeoff-owners.html, reminders as system notifications only). Per account: settings 'co.<id>' = {ym, s: 'm'
   matched | 'f' fixed, by, at, amt}; a bell writes 'nudge.<id>' = {to, from, kind, ym, accts, title, body, at}, which the
   other phone shows as an Android notification (android NudgeJob). The welcome shows once per phone (rp.co.welcomed).
   Split in two (approved #4, option A): the ACCOUNT close-off (bank, cash, wallets) on the 1st of each month, and a CARD
   close-off for each credit card on its own statement day (Family Setup › Accounts › Statement day): the statement's total
   due against what RuPeace says the card owed that day; a difference becomes "Card charges". Per card: 'cc.<id>' =
   {stmt, s, by, at, amt}. */
(function () {
  const esc = App.esc;
  const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const mName = ym => FULL[Number(ym.slice(5, 7)) - 1];
  const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private window */ } } };
  const OKI = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const PEN = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>';

  const prevYm = () => App.addMonths(App.today().slice(0, 7), -1);
  /* the month's state: {ym, ok: {account id: {s, by, at, amt}}} from the per-account records (and the older one-record form) */
  const state = () => {
    const st = (App.opt && App.opt.settings) || {}, P = prevYm(), ok = {};
    const old = st.close_off;
    if (old && old.ym === P && old.ok) Object.keys(old.ok).forEach(k => { const v = old.ok[k]; ok[k] = typeof v === 'string' ? { s: v } : v; });
    Object.entries(st.co || {}).forEach(([k, v]) => { if (v && v.ym === P) ok[k] = v; });
    return { ym: P, ok };
  };
  const saveItem = async (key, id, v) => {                           // key 'co' (accounts) or 'cc' (cards)
    await App.api.put('/api/settings/' + key + '.' + id, { value: v });
    if (App.opt && App.opt.settings) App.opt.settings[key] = Object.assign({}, App.opt.settings[key], { [id]: v });
  };
  const meId = () => { const m = App.me(); return m ? Number(m.id) : null; };
  const mine = a => !a.owner_id || Number(a.owner_id) === meId();      // mine, or nobody's (cash, joint): I can mark it
  const pname = id => ((App.opt && App.opt.people || []).find(p => Number(p.id) === Number(id)) || {}).name || 'Someone';
  const first = n => String(n || '').split(' ')[0];
  const when = iso => { if (!iso) return ''; const d = new Date(iso); return d.getDate() + ' ' + App.MN[d.getMonth()]; };
  const sync = () => { try { if (App.sync && App.sync.syncNow) App.sync.syncNow(); } catch (e) { /* next sync */ } };
  // the accounts to check: the ones Home shows as cards (open, or closed with money still in them)
  const RANK = { cash: 0, bank: 1, wallet: 2, card: 3 };                // the same order as Home's cards
  const checkable = bal => (bal || []).filter(a => a.kind !== 'card' && (a.active !== 0 || Math.abs(a.balance) > 0.5))   // cards: their own close-off
    .sort((x, y) => ((RANK[x.kind] ?? 1) - (RANK[y.kind] ?? 1)) || String(x.name).localeCompare(String(y.name)));
  const hueOf = a => (a.kind === 'card' ? '#c0504f' : a.kind === 'cash' ? '#2f8f6b' : a.kind === 'wallet' ? '#3aaea3' : App.hue(a.name));
  const icoOf = a => App.ico(a.kind === 'card' ? 'card' : a.kind === 'cash' ? 'money' : a.kind === 'wallet' ? 'wallet' : 'bank', hueOf(a));
  const shown = a => (a.kind === 'card' ? App.inr(Math.max(0, -a.balance)) + (a.stmt ? ' owed on ' + when(a.stmt) : ' due') : App.inr(a.balance) + (a.kind === 'cash' ? ' in hand' : ' balance'));

  /* cards: the statement of each card (its day this month, or last month's if that day has not come yet) */
  const dayIn = (y, m, d) => y + '-' + String(m).padStart(2, '0') + '-' + String(Math.min(d, new Date(y, m, 0).getDate())).padStart(2, '0');
  const stmtOf = (day, today) => {
    const d = Number(day) || 0; if (d < 1) return null;
    let [y, m] = today.split('-').map(Number), st = dayIn(y, m, d);
    if (st > today) { m -= 1; if (m < 1) { m = 12; y -= 1; } st = dayIn(y, m, d); }
    return st;
  };
  const cardsOf = bal => (bal || []).filter(a => a.kind === 'card' && a.active !== 0 && Number(a.statement_day) > 0)
    .map(a => Object.assign({}, a, { stmt: stmtOf(a.statement_day, App.today()) })).filter(a => a.stmt && (!a.opening_date || a.opening_date <= a.stmt))
    .sort((x, y) => String(x.name).localeCompare(String(y.name)));
  const ccState = cards => { const cc = (App.opt && App.opt.settings && App.opt.settings.cc) || {}, ok = {}; cards.forEach(a => { const v = cc[a.id]; if (v && v.stmt === a.stmt) ok[a.id] = v; }); return { ok }; };
  /* what RuPeace says each card owed on its statement day */
  const owedOn = async cards => {
    const days = Array.from(new Set(cards.map(a => a.stmt))), at = {};
    await Promise.all(days.map(async dy => { const r = await App.api.get('/api/ledger?' + App.qs({ from: dy, to: dy })); (r.balances || []).forEach(b => { at[dy + '|' + b.id] = b.balance; }); }));
    return cards.map(a => Object.assign(a, { balance: at[a.stmt + '|' + a.id] != null ? at[a.stmt + '|' + a.id] : a.balance }));
  };
  const acctMode = () => { const P = prevYm(); return { key: 'co', kind: 'close_off', tag: P, title: mName(P) + ' account close-off', accts: checkable(ctx.data.balances), s: state(),
    stamp: () => ({ ym: P }), fixDate: () => App.monthEnd(P + '-01'), fixNote: () => mName(P) + ' close-off', doneTitle: mName(P) + ' accounts closed off',
    sub: 'Tap ✓ when it matches your bank app, ✎ when it doesn’t. Swipe a row left to skip it. Others’ accounts are checked by them.' }; };
  const cardMode = cards => ({ key: 'cc', kind: 'card_close', tag: 'cards', title: 'Card close-off', accts: cards, s: ccState(cards),
    stamp: a => ({ stmt: a.stmt }), fixDate: a => a.stmt, fixNote: a => 'Statement ' + when(a.stmt), doneTitle: 'Cards closed off',
    sub: 'Each card on its statement day: ✓ when the statement’s total due matches, ✎ when it doesn’t. Others’ cards are checked by them.' });
  const left = (accts, s) => accts.filter(a => !s.ok[a.id]);

  // did the family use RuPeace last month? (asked once per month per phone, then remembered)
  const usedLastMonth = async () => {
    const ym = prevYm(), k = 'rp.co.used.' + ym, c = ls.get(k);
    if (c === '1' || c === '0') return c === '1';
    const r = await App.api.get('/api/ledger?' + App.qs({ from: ym + '-01', to: App.monthEnd(ym + '-01') }));
    const used = (r.entries || []).some(e => e.status === 'done');
    ls.set(k, used ? '1' : '0');
    return used ? r : false;
  };

  /* ---------- Home: the strip (4A) and, once per phone a month, the welcome (1) ---------- */
  let ctx = null;                                                    // { el, data } of the Home on screen
  const strip = (accts, s, title, attr) => {
    const l = left(accts, s), my = l.filter(mine), others = l.filter(a => !mine(a));
    const who = Array.from(new Set(others.map(a => first(pname(a.owner_id)))));
    const sub = my.length
      ? (my.length <= 2 ? my.length + ' yours · ' + my.map(a => a.name).join(', ') : my.length + ' of yours to check') + (others.length ? ' · ' + others.length + ' ' + who.join(', ') + '’s' : '')
      : 'Waiting for ' + who.join(', ') + ' (' + others.map(a => a.name).join(', ') + ')';
    return '<button type="button" class="co-strip" ' + attr + '><span class="co-si">' + App.ico(attr === 'data-cc-open' ? 'card' : 'calendar') + '</span><span class="co-st"><b>' + esc(title) + '</b><span>' + esc(sub) + '</span></span>' +
      '<span class="co-go">' + (!my.length ? 'View' : my.length === accts.filter(mine).length ? 'Start' : 'Finish') + '</span></button>';
  };
  const home = async (el, data) => {
    ctx = { el, data };
    const host = el.querySelector('[data-close-off]'); if (!host) return;
    host.innerHTML = '<div data-co-a></div><div data-co-c></div>';
    setupNudges();
    cardsHome(el, data, host.querySelector('[data-co-c]'));
    const accts = checkable(data.balances); if (!accts.length) return;
    const s = state();
    let used;
    try { used = await usedLastMonth(); } catch (e) { return; }
    if (!used || ctx.el !== el) return;
    if (left(accts, s).length) {
      const a = host.querySelector('[data-co-a]');
      a.innerHTML = strip(accts, s, mName(s.ym) + ' account close-off', 'data-co-open');
      a.querySelector('[data-co-open]').onclick = () => openList();
    }
    if (takeNudge()) return left(accts, s).length || !ctx.cards || !ctx.cards.length ? openList() : openList(cardMode(ctx.cards));   // from a reminder notification
    const M = App.today().slice(0, 7);
    const greet = () => { if (ls.get('rp.co.welcomed') !== M && !document.querySelector(App.OPEN)) { ls.set('rp.co.welcomed', M); if (!(App.guide && App.guide.isNew && App.guide.isNew())) welcome(accts, s, used); } };
    if (App.news) App.news.after(greet); else greet();                 // p105: What's new comes first   // someone new gets the app's own welcome instead
  };

  /* the card close-off strip: cards whose latest statement is not checked yet */
  const cardsHome = async (el, data, host) => {
    const cards = cardsOf(data.balances), st = ccState(cards), due = cards.filter(a => !st.ok[a.id]);
    if (!due.length) return;
    try { await owedOn(cards); } catch (e) { return; }
    if (ctx.el !== el) return;
    ctx.cards = cards;
    const t = due.length === 1 ? due[0].name + ' · ' + when(due[0].stmt) + ' statement' : 'Card close-off';
    host.innerHTML = strip(cards, st, t, 'data-cc-open');
    host.querySelector('[data-cc-open]').onclick = () => openList(cardMode(cards));
  };

  const welcome = async (accts, s, used) => {
    const P = prevYm(), r = used && used.entries ? used : await App.api.get('/api/ledger?' + App.qs({ from: P + '-01', to: App.monthEnd(P + '-01') })).catch(() => null);
    const t = (r && r.totals) || {}, spent = t.expense || 0, saved = t.savings || 0;
    const budget = ((App.opt && App.opt.categories) || []).filter(c => c.type === 'expense' && c.active !== 0).reduce((n, c) => n + (Number(c.budget) || 0), 0);
    const byCat = {};
    ((r && r.entries) || []).filter(e => e.status === 'done' && e.type === 'expense').forEach(e => { const k = e.category || 'Other'; byCat[k] = (byCat[k] || 0) + e.amount; });
    const top = Object.keys(byCat).sort((a, b) => byCat[b] - byCat[a])[0] || '—';
    const M = mName(App.today().slice(0, 7)), PN = mName(P), done = !left(accts, s).length, myLeft = left(accts, s).filter(mine).length;
    const note = 'A fresh month. ' + PN + ' closed with <b>' + App.inr(spent) + '</b> spent' + (budget ? ' of ' + App.inr(budget) : '') +
      (saved ? ' and <b>' + App.inr(saved) + '</b> saved' : '') + '.' + (budget && spent <= budget ? ' Nice work.' : budget ? ' A little over the budget; a new start now.' : '');
    const day = App.MN[Number(App.today().slice(5, 7)) - 1].toUpperCase();
    const d = App.bsheet({ title: '', cls: 'co-wel', focus: false, body:
      '<div class="co-cal" aria-hidden="true"><small>' + day + '</small><b>1</b></div><h3 class="co-h">Welcome to ' + esc(M) + '</h3><p class="co-note">' + note + '</p>' +
      '<div class="co-recap"><div><small>Spent</small><b>' + App.money(spent) + '</b></div><div><small>Saved</small><b>' + App.money(saved) + '</b></div><div><small>Top</small><b>' + esc(top) + '</b></div></div>' +
      (done ? '<p class="co-ask">' + esc(PN) + ' is closed off. Every account matched.</p><button type="button" class="btn primary co-btn" data-bs-close>Let’s go</button>'
        : !myLeft ? '<p class="co-ask">Your accounts for ' + esc(PN) + ' are done; the rest are waiting for their owners.</p><button type="button" class="btn primary co-btn" data-co-go>See the close-off</button><button type="button" class="co-later" data-bs-close>Later</button>'
        : '<p class="co-ask">Before you start: do your bank, cash and wallet balances in RuPeace match your bank apps? It takes a minute. (Cards are checked on their own statement day.)</p>' +
          '<button type="button" class="btn primary co-btn" data-co-go>Check ' + myLeft + ' balance' + (myLeft > 1 ? 's' : '') + '</button><button type="button" class="co-later" data-bs-close>Later</button>') });
    const go = d.querySelector('[data-co-go]');
    if (go) go.onclick = () => { d.close2(); setTimeout(openList, 220); };
  };

  /* ---------- the list (2B): ✓ when it matches, ✎ when it doesn't, swipe left to skip ---------- */
  const skipped = new Set();                                          // this visit only: skipped ones stay on the Home strip
  const openList = mode => {
    if (!ctx) return;
    mode = mode || acctMode();
    const accts = mode.accts, P = prevYm();
    let s = mode.s;
    const pending = id => (ctx.data.entries || []).filter(e => e.status === 'pending' && e.date <= App.today() && (e.account_id === id || e.to_account_id === id)).length;
    const d = App.bsheet({ title: mode.title, cls: 'co-sheet', focus: false, body: '<div data-co-body></div>', onClose: () => setTimeout(() => App.refresh(), 220) });   // Home's strip shows what is left
    const body = d.querySelector('[data-co-body]');
    const BELL = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>';
    const did = st => (st.s === 'f' ? 'Fixed' : 'Matched') + (st.by ? ' by ' + (Number(st.by) === meId() ? 'you' : first(pname(st.by))) : '') + (st.at ? ' · ' + when(st.at) : '');
    const row = a => {
      const st = s.ok[a.id], p = pending(a.id), my = mine(a);
      const right = st ? (st.s === 'f' ? '<span class="co-tag fx">Fixed</span>' : '<span class="co-tag ok" aria-label="Matches">' + OKI + '</span>')
        : !my ? '<button type="button" class="co-bell" data-bell="' + a.owner_id + '" aria-label="Remind ' + esc(pname(a.owner_id)) + '">' + BELL + '</button>'
        : skipped.has(a.id) ? '<button type="button" class="co-tag sk" data-unskip="' + a.id + '">Skipped</button>'
        : '<span class="co-btns"><button type="button" class="co-y" data-yes="' + a.id + '" aria-label="' + esc(a.name) + ' matches">' + OKI + '</button><button type="button" class="co-n" data-no="' + a.id + '" aria-label="' + esc(a.name) + ' is different">' + PEN + '</button></span>';
      const lb = !st && my && App.sms && App.sms.lastBal ? App.sms.lastBal(a.id) : null;   // the bank's own last text, when it gave a balance
      const sub = st ? esc(shown(a)) + ' · <i class="co-by">' + esc(did(st)) + '</i>'
        : !my ? esc(shown(a)) + ' · waiting for ' + esc(first(pname(a.owner_id)))
        : esc(shown(a)) + (!a.owner_id ? ' · anyone can check' : '') + (p ? ' · ' + p + ' waiting to confirm' : '') + (lb ? ' · <i class="co-lb">bank’s text on ' + esc(lb.when) + ' said ' + esc(App.inr(lb.bal)) + '</i>' : '');
      return '<div class="co-row' + (st ? ' done' : '') + '" data-row="' + a.id + '"><span class="co-ri" style="--h:' + hueOf(a) + '">' + icoOf(a) + '</span><span class="co-rn"><b>' + esc(a.name) + '</b><span>' + sub + '</span></span>' + right + '</div>';
    };
    const draw = () => {
      const yours = accts.filter(a => a.owner_id && Number(a.owner_id) === meId()), shared = accts.filter(a => !a.owner_id);
      const owners = Array.from(new Set(accts.filter(a => a.owner_id && Number(a.owner_id) !== meId()).map(a => Number(a.owner_id))));
      const grp = (t, xs) => (xs.length ? '<div class="co-g">' + esc(t) + '</div>' + xs.map(row).join('') : '');
      const anyLog = Object.keys(s.ok).length || nudgesOf(mode).length;
      const noDay = mode.key === 'co' ? (ctx.data.balances || []).filter(a => a.kind === 'card' && a.active !== 0 && !(Number(a.statement_day) > 0)) : [];
      body.innerHTML = '<p class="co-sub">' + esc(mode.sub) + '</p>' +
        '<div class="co-list">' + grp('Yours', yours) + grp('Shared', shared) + owners.map(o => grp(pname(o) + '’s', accts.filter(a => Number(a.owner_id) === o))).join('') + '</div>' +
        (anyLog ? '<button type="button" class="co-loglink" data-log>What was done</button>' : '') +
        (noDay.length ? '<a class="co-noday" href="#/settings?s=accounts" data-bs-close>Cards are closed off on their own statement day.</a>' : '') +
        '<button type="button" class="btn primary co-btn" data-bs-close>Done for now</button>';
      wireSwipe();
    };
    const finishIfAll = async () => {
      if (left(accts, s).length) return false;
      const fixed = Object.values(s.ok).filter(v => v.s === 'f').length;
      d.close2();
      note(mode.doneTitle, 'All ' + accts.length + ' match' + (fixed ? ' · ' + fixed + ' fixed' : ''));
      App.refresh();
      return true;
    };
    const mark = async (id, v, amt) => {
      const item = Object.assign({ s: v, by: meId(), at: new Date().toISOString() }, mode.stamp(accts.find(x => x.id === id) || {}));
      if (amt) item.amt = amt;
      s = { ok: Object.assign({}, s.ok, { [id]: item }) };
      skipped.delete(id);
      try { await saveItem(mode.key, id, item); } catch (e) { return App.fail(e); }
      sync();
      if (!(await finishIfAll())) draw();
    };
    /* the bell: a reminder that drops in the owner's system notifications (their phone checks the family Sheet) */
    const remind = async owner => {
      const waiting = left(accts, s).filter(a => Number(a.owner_id) === Number(owner));
      const names = waiting.map(a => a.name).join(', ');
      const what = mode.key === 'cc' ? ' against its statement' : ' for the ' + mName(P) + ' close-off';
      if (!(await App.confirm(first(pname(owner)) + ' gets a notification on their phone to check ' + names + what + '.', { okLabel: 'Remind', title: 'Remind ' + first(pname(owner)) + '?' }))) return;
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      const me = App.me();
      const v = { to: Number(owner), from: meId(), kind: mode.kind, tag: mode.tag, ym: P, accts: waiting.map(a => a.id), at: new Date().toISOString(),
        title: mode.title, body: first(me && me.name) + ' asked you to check ' + names + (mode.key === 'cc' ? ' against its statement' : '') };
      try { await App.api.put('/api/settings/nudge.' + id, { value: v }); } catch (e) { return App.fail(e); }
      if (App.opt && App.opt.settings) App.opt.settings.nudges = [Object.assign({ id }, v)].concat(App.opt.settings.nudges || []);
      sync();
      App.toast('Reminder sent to ' + first(pname(owner)));
    };
    /* what was done: who matched or fixed what, when (with the amount added for a fix), and who reminded whom */
    const log = () => {
      const items = [];
      Object.entries(s.ok).forEach(([id, st]) => { const a = accts.find(x => String(x.id) === String(id)); if (!a) return;
        items.push({ at: st.at || '', who: st.by, t: (st.by ? (Number(st.by) === meId() ? 'You' : first(pname(st.by))) : 'Someone') + (st.s === 'f' ? ' fixed ' : ' matched ') + a.name,
          sub: (st.s === 'f' && st.amt ? 'Added ' + App.inr(Math.abs(st.amt)) + (st.amt < 0 ? (mode.key === 'cc' ? ' “Card charges”' : ' “Untracked” spend') : ' “Balance correction”') + ' · ' : '') + (st.at ? when(st.at) + ', ' + new Date(st.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : '') }); });
      nudgesOf(mode).forEach(n => items.push({ at: n.at, bell: true, t: (Number(n.from) === meId() ? 'You' : first(pname(n.from))) + ' reminded ' + (Number(n.to) === meId() ? 'you' : first(pname(n.to))), sub: (n.accts || []).map(i => (accts.find(a => String(a.id) === String(i)) || {}).name).filter(Boolean).join(', ') + ' · ' + when(n.at) }));
      items.sort((x, y) => (String(y.at) > String(x.at) ? 1 : -1));
      App.bsheet({ title: 'What was done', cls: 'co-sheet', focus: false, body: '<div class="co-log">' + items.map(it =>
        '<div class="co-li">' + (it.bell ? '<span class="co-lav b">' + BELL + '</span>' : '<span class="co-lav" style="--h:' + App.hue(pname(it.who)) + '">' + esc(first(pname(it.who)).charAt(0)) + '</span>') +
        '<span><b>' + esc(it.t) + '</b><small>' + esc(it.sub) + '</small></span></div>').join('') + '</div>' });
    };
    const wireSwipe = () => body.querySelectorAll('.co-row').forEach(r => {
      const id = Number(r.dataset.row), a = accts.find(x => x.id === id); if (s.ok[id] || skipped.has(id) || !a || !mine(a)) return;
      let x0 = null, y0 = 0, dx = 0;
      r.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; x0 = e.clientX; y0 = e.clientY; dx = 0; });
      r.addEventListener('pointermove', e => { if (x0 == null) return; dx = e.clientX - x0; if (Math.abs(e.clientY - y0) > 30) { x0 = null; r.style.transform = ''; return; } if (dx < 0) r.style.transform = 'translateX(' + Math.max(dx, -120) + 'px)'; });
      const end = () => { if (x0 == null) return; x0 = null; r.style.transform = ''; if (dx < -70) { skipped.add(id); draw(); } };
      r.addEventListener('pointerup', end); r.addEventListener('pointercancel', end); r.addEventListener('pointerleave', end);
    });
    body.addEventListener('click', e => {
      const y = e.target.closest('[data-yes]'), n = e.target.closest('[data-no]'), u = e.target.closest('[data-unskip]'), b = e.target.closest('[data-bell]');
      if (b) return remind(b.dataset.bell);
      if (e.target.closest('[data-log]') || (e.target.closest('.co-row.done') && !e.target.closest('button'))) return log();
      if (y) mark(Number(y.dataset.yes), 'm');
      else if (n) differs(accts.find(a => a.id === Number(n.dataset.no)));
      else if (u) { skipped.delete(Number(u.dataset.unskip)); draw(); }
    });

    /* ---------- (3) it doesn't match: type what the bank app shows ---------- */
    const differs = a => {
      let typed = '', how = 'entry';
      const appVal = a.kind === 'card' ? Math.max(0, -a.balance) : a.balance;
      const ask = a.stmt ? 'What does the ' + when(a.stmt) + ' statement show as the total due?' : a.kind === 'card' ? 'What does the card app show as the total due today?' : a.kind === 'cash' ? 'How much cash is in hand?' : 'What does your ' + a.name + ' app show today?';
      const fx = mode.fixDate(a), fxWord = Number(fx.slice(8)) + ' ' + App.MN[Number(fx.slice(5, 7)) - 1], cardFix = mode.key === 'cc';
      const realBal = () => (a.kind === 'card' ? -Number(typed || 0) : Number(typed || 0));
      /* drawn once, like the entry screen (big amount, the 4-column keypad, Save at the bottom); typing only changes the
         amount, the difference and the two choices, so nothing flickers */
      const KEYS = ['1', '2', '3', 'del', '4', '5', '6', '00', '7', '8', '9', '.', '0'];
      body.innerHTML = '<button type="button" class="co-back" data-back>‹ ' + esc(a.name) + '</button><p class="co-sub">' + esc(ask) + '</p>' +
        '<div class="qa-amt co-amt2"><span>₹</span><output data-amt aria-live="polite">0</output></div>' +
        '<div class="co-diff"><span>RuPeace says ' + esc(App.inr(appVal)) + '</span><b data-dtxt></b></div>' +
        '<div data-opts></div>' +
        '<div class="qa-keys qa-keys4 co-keys">' + KEYS.map(k => '<button type="button" data-k="' + k + '"' + (k === 'del' ? ' class="op" aria-label="Delete"' : k === '0' ? ' class="z"' : '') + '>' + (k === 'del' ? '⌫' : k) + '</button>').join('') + '</div>' +
        '<button type="button" class="btn primary co-btn" data-save disabled>Save</button>';
      const amtEl = body.querySelector('[data-amt]'), dEl = body.querySelector('[data-dtxt]'), optEl = body.querySelector('[data-opts]'), saveEl = body.querySelector('[data-save]');
      let optsShown = null;
      const view = () => {
        const has = typed !== '', diff = has ? Math.round((realBal() - a.balance) * 100) / 100 : 0;
        const dTxt = !has ? '' : Math.abs(diff) < 0.005 ? 'Same as RuPeace' : a.kind === 'card' ? App.inr(Math.abs(diff)) + (diff < 0 ? ' more due on the card' : ' less due on the card') : App.inr(Math.abs(diff)) + (diff < 0 ? ' less' : ' more') + (a.kind === 'cash' ? ' in hand' : ' in the bank');
        const [ip, fp] = typed.split('.');
        amtEl.textContent = has ? (ip ? Number(ip).toLocaleString('en-IN') : '0') + (typed.includes('.') ? '.' + (fp || '') : '') : '0';
        amtEl.classList.toggle('ph', !has);
        dEl.textContent = dTxt;
        const show = has && Math.abs(diff) >= 0.005;
        const what = diff < 0 ? App.inr(-diff) + (cardFix ? ' “Card charges” (fees, interest, GST or a missed spend)' : ' spend, “Untracked” in Miscellaneous') : App.inr(diff) + ' income, “Balance correction”';
        const key = show ? what + '|' + how : '';
        if (key !== optsShown) {
          optsShown = key;
          optEl.innerHTML = show
            ? '<button type="button" class="co-opt" data-how="entry" aria-pressed="' + (how === 'entry') + '"><b>' + (cardFix && diff < 0 ? 'Add it as card charges' : 'Add it as one entry') + '</b><span>' + esc(what) + ', dated ' + esc(fxWord) + '. The ' + (cardFix ? 'card' : 'balance') + ' then matches.</span></button>' +
              '<button type="button" class="co-opt" data-how="find" aria-pressed="' + (how === 'find') + '"><b>Let me find the missing entry</b><span>Opens ' + esc(a.name) + '’s entries in Activity. It stays on the list until it matches.</span></button>'
            : '';
        }
        saveEl.disabled = !has;
        saveEl.textContent = has && Math.abs(diff) < 0.005 ? 'It matches' : 'Save';
      };
      view();
      const keys = e => { if (e.target.closest('[data-k]')) App.buzz && App.buzz(); };
      body.addEventListener('pointerdown', keys);
      const click = async e => {
        const k = e.target.closest('[data-k]'), h = e.target.closest('[data-how]');
        if (e.target.closest('[data-back]')) { off(); return draw(); }
        if (k) {
          const c = k.dataset.k;
          if (c === 'del') typed = typed.slice(0, -1);
          else if (c === '.') { if (!typed.includes('.')) typed = (typed || '0') + '.'; }
          else if (c === '00') { if (typed && typed !== '0' && !typed.includes('.') && typed.length < 11) typed += '00'; }
          else if (typed.length < 12 && !/\.\d\d$/.test(typed)) typed = typed === '0' ? c : typed + c;
          return view();
        }
        if (h) { how = h.dataset.how; return view(); }
        if (!e.target.closest('[data-save]')) return;
        const diff = Math.round((realBal() - a.balance) * 100) / 100;
        if (Math.abs(diff) < 0.005) { off(); return mark(a.id, 'm'); }
        if (how === 'find') { off(); skipped.add(a.id); d.close2(); return App.showAccountEntries(a.id); }
        try {
          const exp = diff < 0, me = App.me();
          const cats = (App.opt.categories || []).filter(c => c.type === (exp ? 'expense' : 'income') && c.active !== 0);
          const want = exp ? (cardFix ? /bank charges|card charges|card fees/i : /\bmisc|sundry/i) : /other income/i;
          const cat = cats.find(c => want.test(c.name));
          const category_id = cat ? cat.id : await App.ensureCategory(exp ? (cardFix ? 'Bank charges' : 'Miscellaneous') : 'Other income', exp ? 'expense' : 'income');
          await App.api.post('/api/ledger', { date: fx, type: exp ? 'expense' : 'income', category_id, amount: Math.abs(diff), account_id: a.id,
            method: exp ? (a.kind === 'card' ? 'Credit card' : a.kind === 'cash' ? 'Cash' : 'Other') : '', description: exp ? (cardFix ? 'Card charges' : 'Untracked') : 'Balance correction',
            note: mode.fixNote(a), person_id: me ? me.id : null });
          a.balance = realBal();                                     // the row now shows what the bank shows
        } catch (err) { return App.fail(err); }
        off(); mark(a.id, 'f', diff);
      };
      body.addEventListener('click', click, true);
      const off = () => { body.removeEventListener('click', click, true); body.removeEventListener('pointerdown', keys); };
    };
    draw();
  };

  const nudgesOf = mode => ((App.opt && App.opt.settings && App.opt.settings.nudges) || []).filter(n => n.kind === mode.kind && (n.tag || n.ym) === mode.tag);
  /* this phone's part of reminders: Android checks the family Sheet in the background for reminders to this person
     (android NudgeJob) and shows them as notifications; tapping one opens the close-off here */
  let nudgeSet = '';
  const setupNudges = () => {
    const A = window.RuPeaceAndroid; if (!A || !A.nudgeSetup) return;
    let drive = null; try { drive = JSON.parse(localStorage.getItem('rp.drive') || 'null'); } catch (e) { drive = null; }
    // names: so a request to join can say who it is ("Priya (Spouse) wants to join"); they stay in the app on this phone
    const names = {};
    ((App.opt && App.opt.people) || []).forEach(p => { const em = String(p.email || '').trim().toLowerCase();
      if (em && p.active !== 0 && p.name) names[em] = p.name + (p.relation && !/^self$/i.test(p.relation) ? ' (' + p.relation + ')' : ''); });
    const cfg = JSON.stringify({ file: drive && drive.id, person: meId(), names });
    if (!drive || !drive.id || !meId() || cfg === nudgeSet) return;
    nudgeSet = cfg; try { A.nudgeSetup(cfg); } catch (e) { /* older app */ }
  };
  const takeNudge = () => { try { const A = window.RuPeaceAndroid; return !!(A && A.nudgeTakeOpen && A.nudgeTakeOpen()); } catch (e) { return false; } };
  window.RuPeaceNudgeOpen = () => {
    // a request to join (app 2.6.4 opens every reminder this way): the approval comes up instead of the close-off
    const go = async () => { if (!(ctx && App.opt && !document.querySelector('.hx') && takeNudge())) return; if (App.joinCheck && await App.joinCheck()) return; openList(); };
    if (App.whenUnlocked) App.whenUnlocked(go); else go();
  };

  /* ---------- (5B) everything matches: Home, and a note rises from the bottom, then slides away ---------- */
  const note = (title, sub) => {
    const n = document.createElement('div');
    n.className = 'co-toast'; n.setAttribute('role', 'status');
    n.innerHTML = '<span class="co-tk">' + OKI + '</span><span><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></span>';
    document.body.appendChild(n);
    requestAnimationFrame(() => n.classList.add('show'));
    setTimeout(() => { n.classList.remove('show'); setTimeout(() => n.remove(), 400); }, 3000);
  };

  App.closeOff = { home, open: openList };
})();
