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
  const esc = App.esc, U = App.closeUndo;
  const mName = ym => App.ph.FULL[Number(ym.slice(5, 7)) - 1], ls = App.ph.store;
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
  const pname = id => (App.opt && App.nameOf('people', id)) || 'Someone';
  const first = n => String(n || '').split(' ')[0];
  const when = iso => (iso && iso.length > 10 ? App.dm(App.ymd(new Date(iso))) : App.dm(iso));   // a day as written; a time stamp on this phone's day
  const sync = () => { try { if (App.sync && App.sync.syncNow) App.sync.syncNow(); } catch (e) { /* next sync */ } };
  // the accounts to check: the ones Home shows as cards (open, or closed with money still in them)
  const RANK = { cash: 0, bank: 1, wallet: 2, card: 3 };                // the same order as Home's cards
  const checkable = bal => (bal || []).filter(a => a.kind !== 'card' && (a.active !== 0 || Math.abs(a.balance) > 0.5))   // cards: their own close-off
    .sort((x, y) => ((RANK[x.kind] ?? 1) - (RANK[y.kind] ?? 1)) || String(x.name).localeCompare(String(y.name)));
  const hueOf = a => (a.kind === 'card' ? '#c0504f' : a.kind === 'cash' ? '#2f8f6b' : a.kind === 'wallet' ? '#3aaea3' : App.hue(a.name));
  const icoOf = a => App.ico(a.kind === 'card' ? 'card' : a.kind === 'cash' ? 'money' : a.kind === 'wallet' ? 'wallet' : 'bank', hueOf(a));

  /* cards: the statement to check (core/card-stmt.js: once the bank's statement text is in, else from the day after the
     statement day; owner 2026-12-21) and that text's figures (a.text: total, due), when it came to this phone */
  const cardsOf = bal => (bal || []).filter(a => a.kind === 'card' && a.active !== 0 && Number(a.statement_day) > 0)
    .map(a => { const r = App.cardStmt.ready(a); return Object.assign({}, a, { stmt: r && r.st, text: r && r.text }); }).filter(a => a.stmt && (!a.opening_date || a.opening_date <= a.stmt))
    .sort((x, y) => String(x.name).localeCompare(String(y.name)));
  const ccState = cards => { const cc = (App.opt && App.opt.settings && App.opt.settings.cc) || {}, ok = {}; cards.forEach(a => { const v = cc[a.id]; if (v && v.stmt === a.stmt) ok[a.id] = v; }); return { ok }; };
  /* what RuPeace says each card owed on its statement day */
  const owedOn = async cards => {
    const days = Array.from(new Set(cards.map(a => a.stmt))), at = {};
    await Promise.all(days.map(async dy => { const r = await App.api.get('/api/ledger?' + App.qs({ from: dy, to: dy })); (r.balances || []).forEach(b => { at[dy + '|' + b.id] = b.balance; }); }));
    return cards.map(a => Object.assign(a, { balance: at[a.stmt + '|' + a.id] != null ? at[a.stmt + '|' + a.id] : a.balance }));
  };
  const acctMode = () => { const P = prevYm(); return { key: 'co', kind: 'close_off', tag: P, title: mName(P) + ' account close-off', accts: checkable(ctx.data.balances), s: state(),
    stamp: () => ({ ym: P }), fixDate: a => { const end = App.monthEnd(P + '-01'); return a && a.opening_date > end ? a.opening_date : end; }, fixNote: () => mName(P) + ' close-off', doneTitle: mName(P) + ' accounts closed off',
    sub: 'Does each one match your bank app?' }; };
  const cardMode = cards => ({ key: 'cc', kind: 'card_close', tag: 'cards', title: 'Card close-off', accts: cards, s: ccState(cards),
    stamp: a => ({ stmt: a.stmt }), fixDate: a => a.stmt, fixNote: a => 'Statement ' + when(a.stmt), doneTitle: 'Cards closed off',
    sub: 'Does each one match its statement?' });
  /* a card whose statement text is in: what it says against RuPeace (0: the same) */
  const textDiff = a => (a.text ? Math.round((a.text.total - Math.max(0, -a.balance)) * 100) / 100 : 0);
  const left = (accts, s) => accts.filter(a => !s.ok[a.id]);
  /* a row under its name: the balance to compare stands out, then only what matters for it (owner's pick 2026-12-25,
     previews/look-and-get-it/clear-8-closeoff-list.png). did: what was done; diff: the statement text against RuPeace; wait: entries to confirm; lb: the bank's last text */
  const lines = (a, { did, diff, wait, lb } = {}) => {
    const bal = Number(a.balance) || 0, tag = (c, t) => '<b class="co-tx ' + c + '">' + t + '</b>';
    const under = did ? ['<i class="co-by">' + esc(did) + '</i>']
      : diff != null && a.text ? ['Statement ' + esc(App.inr(a.text.total)) + ' · ' + (Math.abs(diff) < 0.005 ? tag('ok', 'Matches RuPeace') : tag('df', esc(App.inr(Math.abs(diff))) + (diff > 0 ? ' more' : ' less')))]
      : [a.stmt ? 'owed on ' + esc(when(a.stmt)) : '', wait > 0 ? tag('df', wait + ' waiting to confirm') : '', lb ? '<i class="co-lb">bank’s text on ' + esc(lb.when) + ' said ' + esc(App.inr(lb.bal)) + '</i>' : ''];
    return '<strong>' + esc(App.inr(a.kind === 'card' ? Math.max(0, -bal) : bal)) + '</strong>' + under.filter(Boolean).map(t => '<span>' + t + '</span>').join('');
  };
  /* it doesn't match: the two ways out. diff: what the bank shows less what RuPeace shows; none when they are the same */
  const ways = (a, diff, how, card, day) => {
    if (!(Math.abs(diff) >= 0.005)) return '';
    const what = diff < 0 ? 'One “' + (card ? 'Card charges' : 'Untracked') + '” spend' : 'One “Balance correction” income';
    const way = (k, b, t) => '<button type="button" class="co-opt" data-how="' + k + '" aria-pressed="' + (how === k) + '"><b>' + b + '</b><span>' + t + '</span></button>';
    return way('entry', 'Add the missing ' + esc(App.inr(Math.abs(diff))) + ' for me', esc(what + ', dated ' + day)) + way('find', 'I’ll find it myself', 'Opens this ' + (a.kind === 'card' ? 'card' : 'account') + '’s entries');
  };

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
  const strip = (accts, s, title, attr, line) => {
    const l = left(accts, s), my = l.filter(mine), others = l.filter(a => !mine(a));
    const who = Array.from(new Set(others.map(a => first(pname(a.owner_id)))));
    const sub = line ? line : my.length
      ? (my.length <= 2 ? my.length + ' yours · ' + my.map(a => a.name).join(', ') : my.length + ' of yours to check') + (others.length ? ' · ' + others.length + ' ' + who.join(', ') + '’s' : '')
      : 'Waiting for ' + who.join(', ') + ' (' + others.map(a => a.name).join(', ') + ')';
    return '<button type="button" class="co-strip" ' + attr + '><span class="co-si">' + App.ico(attr === 'data-cc-open' ? 'card' : 'calendar') + '</span><span class="co-st"><b>' + esc(title) + '</b><span>' + esc(sub) + '</span></span>' +
      '<span class="co-go">' + (!my.length ? 'View' : my.length === accts.filter(mine).length ? 'Start' : 'Finish') + '</span></button>';
  };
  /* all ticked: the strip stays with a tick, that day and the next, so a wrong tick can still be undone after the app was closed (owner's pick A, 2027-01-01) */
  const doneStrip = (accts, s, title, attr) => {
    if (!accts.some(mine) || left(accts, s).length || !U.fresh(accts.map(a => s.ok[a.id]), App.today())) return '';
    return '<button type="button" class="co-strip done" ' + attr + '><span class="co-si">' + OKI + '</span><span class="co-st"><b>' + esc(title) + '</b><span>' + (accts.length > 1 ? 'All ' + accts.length + ' match' : 'It matches') + '</span></span><span class="co-go">View</span></button>';
  };
  /* data: this month's ledger; null when Home is on another month, or several: it is read here, so the balances are always today's */
  let newest = null;                                                 // the last Home drawn
  const home = async (el, data) => {
    newest = el;
    const host = el.querySelector('[data-close-off]'), now = !!data;
    if (!now) {
      if (!host) return;
      const M = App.today().slice(0, 7);
      try { data = await App.api.get('/api/ledger?' + App.qs({ from: M + '-01', to: App.monthEnd(M + '-01') })); } catch (e) { return; }
      if (newest !== el) return;                                      // Home was drawn again meanwhile (a page is made off screen first, so isConnected says nothing)
    }
    ctx = { el, data };
    if (!host) return;
    host.innerHTML = '<div data-co-a></div><div data-co-c></div>';
    setupNudges();
    cardsHome(el, data, host.querySelector('[data-co-c]'));
    const accts = checkable(data.balances); if (!accts.length) return;
    const s = state();
    let used;
    try { used = await usedLastMonth(); } catch (e) { return; }
    if (!used || ctx.el !== el) return;
    const T = mName(s.ym) + ' account close-off', h = left(accts, s).length ? strip(accts, s, T, 'data-co-open') : doneStrip(accts, s, T, 'data-co-open');
    if (h) { const a = host.querySelector('[data-co-a]'); a.innerHTML = h; a.querySelector('[data-co-open]').onclick = () => openList(); }
    if (takeNudge()) return left(accts, s).length || !ctx.cards || !ctx.cards.length ? openList() : openList(cardMode(ctx.cards));   // from a reminder notification
    const M = App.today().slice(0, 7);
    const greet = () => { if (ls.get('rp.co.welcomed') !== M && !document.querySelector(App.OPEN) && !(App.helper && App.helper.busy())) { ls.set('rp.co.welcomed', M); if (!(App.guide && App.guide.isNew && App.guide.isNew())) welcome(accts, s, used); } };
    if (!now) return;                                                 // the welcome belongs to the new month's own page
    if (App.news) App.news.after(greet); else greet();                 // p105: What's new comes first   // someone new gets the app's own welcome instead
  };

  /* the card close-off strip: cards whose latest statement is not checked yet */
  const cardsHome = async (el, data, host) => {
    const want = wantCards; wantCards = false;
    const cards = cardsOf(data.balances), st = ccState(cards), due = cards.filter(a => !st.ok[a.id]);
    const ended = due.length ? '' : doneStrip(cards, st, 'Card close-off', 'data-cc-open');
    if (!due.length && !ended) return;
    try { await owedOn(cards); } catch (e) { return; }
    if (ctx.el !== el) return;
    if (ended) { host.innerHTML = ended; host.querySelector('[data-cc-open]').onclick = () => openList(cardMode(cards)); return; }
    ctx.cards = cards;
    const t = due.length === 1 ? due[0].name + ' · ' + when(due[0].stmt) + ' statement' : 'Card close-off';
    const one = due.length === 1 && due[0].text && mine(due[0]) ? due[0] : null;   // its statement text is in: what it said
    const line = one ? 'Statement in from ' + App.cardStmt.bank(one) + '’s text · ' + App.inr(one.text.total) + ' due' + (one.text.due ? ' by ' + App.dm(one.text.due) : '') : '';
    host.innerHTML = strip(cards, st, t, 'data-cc-open', line);
    host.querySelector('[data-cc-open]').onclick = () => openList(cardMode(cards));
    if (want) openList(cardMode(cards));                               // a card close-off reminder was tapped
  };
  /* a card close-off reminder was tapped (android Remind, '#/cc'): Home, then the cards' list */
  let wantCards = false;
  const openCards = () => { wantCards = true; if (/^#\/home/.test(location.hash) && App.refresh) App.refresh(); else location.hash = '#/home'; };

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
        : '<p class="co-ask">Before you start: do your bank, cash and wallet balances in RuPeace match your bank apps? It takes a minute. (Cards are checked once each statement is in.)</p>' +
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
    let busy = false, marked = false;                                  // busy: one save at a time, a second tap adds nothing; marked: something was ticked in this visit
    const pending = id => (ctx.data.late || []).concat(ctx.data.entries || []).filter(e => e.status === 'pending' && e.date <= App.today() && (e.account_id === id || e.to_account_id === id)).length;   // late: an earlier month's, still to confirm; on the 1st that is every one of them
    const d = App.bsheet({ title: mode.title, cls: 'co-sheet', focus: false, body: '<div data-co-body></div>', onClose: () => { if (marked && !left(accts, s).length) allDone(); setTimeout(() => App.refresh(), 220); } });   // Home's strip shows what is left
    const body = d.querySelector('[data-co-body]');
    const BELL = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>';
    const did = st => 'Matched' + (st.by ? ' by ' + (Number(st.by) === meId() ? 'you' : first(pname(st.by))) : '') + (st.at ? ' · ' + when(st.at) : '');
    const row = a => {
      const st = s.ok[a.id], p = pending(a.id), my = mine(a);
      const right = st ? (my ? U.button(a) : '') + '<span class="co-tag ok" aria-label="Matches">' + OKI + '</span>'
        : !my ? '<button type="button" class="co-bell" data-bell="' + a.owner_id + '" aria-label="Remind ' + esc(pname(a.owner_id)) + '">' + BELL + '</button>'
        : skipped.has(a.id) ? '<button type="button" class="co-tag sk" data-unskip="' + a.id + '">Skipped</button>'
        : '<span class="co-btns"><button type="button" class="co-y" data-yes="' + a.id + '" aria-label="' + esc(a.name) + ' matches">' + OKI + '</button><button type="button" class="co-n" data-no="' + a.id + '" aria-label="' + esc(a.name) + ' is different">' + PEN + '</button></span>';
      const lb = !st && my && App.sms && App.sms.lastBal ? App.sms.lastBal(a.id) : null;   // the bank's own last text, when it gave a balance
      const tx = !st && my && mode.key === 'cc' && a.text, td = tx ? textDiff(a) : 0;   // a card: its statement text is in
      const sub = lines(a, { did: st ? did(st) : '', diff: tx ? td : null, wait: my ? p : 0, lb });
      return '<div class="co-row' + (st ? ' done' : '') + '" data-row="' + a.id + '"><span class="co-ri" style="--h:' + hueOf(a) + '">' + icoOf(a) + '</span><span class="co-rn"><b>' + esc(a.name) + '</b>' + sub + '</span>' + right + '</div>';
    };
    const draw = () => {
      const yours = accts.filter(a => a.owner_id && Number(a.owner_id) === meId()), shared = accts.filter(a => !a.owner_id);
      const owners = Array.from(new Set(accts.filter(a => a.owner_id && Number(a.owner_id) !== meId()).map(a => Number(a.owner_id))));
      const grp = (t, xs) => (xs.length ? '<div class="co-g">' + esc(t) + '</div>' + xs.map(row).join('') : '');
      const anyLog = Object.keys(s.ok).length || nudgesOf(mode).length || accts.some(a => pastOf(a.id).length);
      const noDay = mode.key === 'co' ? (ctx.data.balances || []).filter(a => a.kind === 'card' && a.active !== 0 && !(Number(a.statement_day) > 0)) : [];
      body.innerHTML = (accts.some(a => mine(a) && !s.ok[a.id]) ? '<p class="co-sub">' + esc(mode.sub) + '</p>' : '') +   // nothing left for me to compare: nothing to ask
        '<div class="co-list">' + grp('Yours', yours) + grp('Shared', shared) + owners.map(o => grp(pname(o) + '’s', accts.filter(a => Number(a.owner_id) === o))).join('') + '</div>' +
        (anyLog ? '<button type="button" class="co-loglink" data-log>What was done</button>' : '') +
        (noDay.length ? '<a class="co-noday" href="#/settings?s=accounts" data-bs-close>' + (noDay.length === 1 ? 'Add your card’s statement day ›' : 'Add your cards’ statement days ›') + '</a>' : '') +
        '<button type="button" class="btn primary co-btn" data-bs-close>' + (left(accts, s).length ? 'Done for now' : 'Done') + '</button>';
      wireSwipe();
    };
    /* the last one is ticked: the list stays, so a wrong tap can still be undone (owner, 2027-01-01); the note comes once it is closed */
    const allDone = () => note(mode.doneTitle, 'All ' + accts.length + ' match');
    const tagOf = id => Object.values(mode.stamp(accts.find(x => x.id === id) || {}))[0], raw = id => ((App.opt && App.opt.settings && App.opt.settings[mode.key]) || {})[id], pastOf = id => U.past(raw(id), tagOf(id));
    const mark = async (id, v, amt) => {
      const item = Object.assign({ s: v, by: meId(), at: new Date().toISOString() }, mode.stamp(accts.find(x => x.id === id) || {}));
      if (amt) item.amt = amt;
      const was = pastOf(id); if (was.length) item.was = was;           // what was undone before stays in What was done
      s = { ok: Object.assign({}, s.ok, { [id]: item }) };
      skipped.delete(id); marked = true;
      try { await saveItem(mode.key, id, item); } catch (e) { return App.fail(e); }
      sync();
      if (mode.key === 'cc' && App.notify && App.notify.push) App.notify.push();   // its reminder goes (android Remind)
      draw();
    };
    /* back as it was: the number and the two buttons (owner: no question, no "Fixed"). What a correction had added goes with it,
       first, so correcting again never leaves two. If it goes wrong half way the tick is still there, and Undo can be tapped again */
    const undo = async id => {
      const a = accts.find(x => x.id === id), st = s.ok[id]; if (!a || !st || busy) return;
      busy = true;
      try {
        const bal = a.balance; a.balance = await U.take(a, st, mode.fixDate(a), mode.fixNote(a));
        await saveItem(mode.key, id, { was: U.undone(raw(id), st, tagOf(id), meId(), a.balance !== bal) });   // no month in it: not checked, on older apps too
        s = { ok: Object.assign({}, s.ok) }; delete s.ok[id];
        sync();
        if (mode.key === 'cc' && App.notify && App.notify.push) App.notify.push();   // its reminder is back
      } catch (e) { return App.fail(e); } finally { busy = false; }
      draw();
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
      const who = id => (id ? (Number(id) === meId() ? 'You' : first(pname(id))) : 'Someone'), at = t => (t ? when(t) + ', ' + new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : '');
      const money = amt => App.inr(Math.abs(amt)) + (amt < 0 ? (mode.key === 'cc' ? ' “Card charges”' : ' “Untracked” spend') : ' “Balance correction”') + ' · ';
      const did = (a, st) => items.push({ at: st.at || '', who: st.by, t: who(st.by) + ' matched ' + a.name, sub: (st.amt ? 'Added ' + money(st.amt) : '') + at(st.at) });
      accts.forEach(a => {
        pastOf(a.id).forEach(x => { did(a, x); items.push({ at: x.ua || '', who: x.ub, t: who(x.ub) + ' undid ' + a.name, sub: (x.amt && x.back ? 'Removed ' + money(x.amt) : '') + at(x.ua) }); });
        if (s.ok[a.id]) did(a, s.ok[a.id]);
      });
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
      const y = e.target.closest('[data-yes]'), n = e.target.closest('[data-no]'), u = e.target.closest('[data-unskip]'), b = e.target.closest('[data-bell]'), z = e.target.closest('[data-undo]');
      if (z) return undo(Number(z.dataset.undo));
      if (b) return remind(b.dataset.bell);
      if (e.target.closest('[data-log]') || (e.target.closest('.co-row.done') && !e.target.closest('button'))) return log();
      if (y) { const a = accts.find(x => x.id === Number(y.dataset.yes));   // a statement text that differs: its total, ready to add
        if (mode.key === 'cc' && a && a.text && Math.abs(textDiff(a)) >= 0.005) differs(a, a.text.total); else mark(Number(y.dataset.yes), 'm'); }
      else if (n) differs(accts.find(a => a.id === Number(n.dataset.no)));
      else if (u) { skipped.delete(Number(u.dataset.unskip)); draw(); }
    });

    /* ---------- (3) it doesn't match: type what the bank app shows ---------- */
    const differs = (a, pre) => {
      let typed = pre != null ? String(Math.round(pre * 100) / 100) : '', how = 'entry';
      const appVal = a.kind === 'card' ? Math.max(0, -a.balance) : a.balance;
      const ask = pre != null ? 'The ' + when(a.stmt) + ' statement’s total due, from ' + App.cardStmt.bank(a) + '’s text. Change it if your statement shows something else.'
        : a.stmt ? 'What does the ' + when(a.stmt) + ' statement show as the total due?' : a.kind === 'card' ? 'What does the card app show as the total due today?' : a.kind === 'cash' ? 'How much cash is in hand?' : 'What does your ' + (a.kind === 'wallet' ? 'wallet' : 'bank') + ' app show today?';
      const fx = mode.fixDate(a), fxWord = App.dm(fx), cardFix = mode.key === 'cc';
      const W = App.weigh && App.features.on('closescales') ? App.weigh : null;   // core/phone-weigh.js: the pair of scales
      const K = App.keypad, typedVal = () => K.total(typed);
      const realBal = () => (a.kind === 'card' ? -typedVal() : typedVal());
      /* drawn once, with the entry screen's keypad (core/core-keypad.js: ⌫ + = ✓ down the right, ✓ saves); typing only
         changes the amount, the difference and the two choices, so nothing flickers */
      body.innerHTML = '<button type="button" class="co-back" data-back>‹ Back</button><p class="co-sub">' + esc(ask) + '</p>' +
        '<div class="qa-amt co-amt2"><span>₹</span><output data-amt aria-live="polite">0</output></div>' +
        (W ? W.html({ who: whoSays(a), left: App.inr(appVal) }) : '<div class="co-diff"><span>RuPeace says ' + esc(App.inr(appVal)) + '</span><b data-dtxt></b></div>') +
        '<div class="co-opts"><div data-opts></div></div>' +
        K.html(' data-keys') + rounds(a);
      const amtEl = body.querySelector('[data-amt]'), dEl = body.querySelector('[data-dtxt]'), optEl = body.querySelector('[data-opts]'), saveEl = body.querySelector('[data-save]');
      const scales = W && W.start(body.querySelector('.wg'), appVal), optsBox = body.querySelector('.co-opts');
      let optsShown = '', calm = false, timer = 0;
      const diffNow = () => (typed !== '' ? Math.round((realBal() - a.balance) * 100) / 100 : 0);
      /* the typing paused: the difference in words, and the two ways out when there is one. While digits go in they wait, so nobody is
         offered to "add the missing" of a half-typed amount */
      const rest = () => { clearTimeout(timer); if (!body.contains(amtEl) || typed === '' || calm) return; calm = true; if (scales) scales.rest(says(a, diffNow(), true)); view(); };
      const typing = () => { calm = false; clearTimeout(timer); if (typed !== '') timer = setTimeout(rest, 450);
        if (scales) scales.type(typed === '' ? 0 : typedVal(), typed === '' ? -appVal : a.kind === 'card' ? -diffNow() : diffNow()); view(); };
      const view = () => {
        const has = typed !== '', diff = diffNow();
        amtEl.textContent = typed.includes('+') ? typedVal().toLocaleString('en-IN', { maximumFractionDigits: 2 }) : K.fmt(typed);
        amtEl.style.fontSize = 'min(38px, ' + (135 / Math.max(1, amtEl.textContent.length)).toFixed(2) + 'vw)';   // crores with paise still fit a small phone
        amtEl.classList.toggle('nil', !has);   // not 'ph': that is a page's own class, and it pushed the ₹ away from the 0
        if (dEl) dEl.textContent = has ? says(a, diff) : '';
        const opts = has ? ways(a, diff, how, cardFix, fxWord) : '';
        if (opts && opts !== optsShown) { optsShown = opts; optEl.innerHTML = opts; }
        optsBox.classList.toggle('on', !!opts && (calm || optsBox.classList.contains('on')));   // they glide in once, then follow the digits
        saveEl.disabled = !has;
        saveEl.setAttribute('aria-label', has && Math.abs(diff) < 0.005 ? 'It matches' : 'Save');
      };
      typing();
      const keys = e => { if (e.target.closest('[data-key]')) App.buzz && App.buzz(); };
      body.addEventListener('pointerdown', keys);
      const click = async e => {
        const k = e.target.closest('[data-key]'), h = e.target.closest('[data-how]');
        if (e.target.closest('[data-back]')) { off(); return draw(); }
        if (k && k.dataset.key !== 'ok') { typed = K.type(typed, k.dataset.key); return typing(); }
        if (h) { how = h.dataset.how; return view(); }
        if (!e.target.closest('[data-save]')) return;
        const diff = diffNow();
        if (typed === '') return;
        if (Math.abs(diff) < 0.005) { off(); return mark(a.id, 'm'); }
        if (!optsBox.classList.contains('on')) return rest();           // ✓ before the two ways out were seen: show them first, add nothing yet
        if (how === 'find') { off(); skipped.add(a.id); d.close2(); return App.showAccountEntries(a.id); }
        if (busy) return;                                             // a second tap while it saves
        busy = true;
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
        } catch (err) { return App.fail(err); } finally { busy = false; }
        off(); mark(a.id, 'f', diff);
      };
      body.addEventListener('click', click, true);
      const off = () => { clearTimeout(timer); body.removeEventListener('click', click, true); body.removeEventListener('pointerdown', keys); };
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
    const go = async () => { if (!(ctx && App.opt && !document.querySelector('.hx') && takeNudge())) return; if (App.joinCheck && await App.joinCheck()) return; if (App.clearSheets()) setTimeout(() => openList(), 230); else openList(); };
    if (App.whenUnlocked) App.whenUnlocked(go, true); else go();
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

  /* which account this is: its bank, the account, its owner, as the entry page's rounds under the keypad (owner, 2026-12-25).
     Only to look at: not buttons, no lock drawn, a tap does nothing. No bank known (cash): two rounds */
  const rounds = a => {
    const lk = a.kind !== 'cash' && App.cardLook ? App.cardLook(a) : null, bk = String((lk && lk.bankShort) || '').trim(), own = a.owner_id;
    const one = (tip, pic, name) => '<div class="tk"><span class="tk-tip">' + tip + '</span>' + pic + '<span class="tk-nm">' + esc(name) + '</span></div>';
    const P = [one(a.kind === 'card' ? 'Card' : 'Account', '<span class="tk-o tint" style="--ic:' + hueOf(a) + '">' + icoOf(a) + '</span>', a.name || 'Account'),
      one('Owner', own ? App.face(own, 'tk-o') : '<span class="tk-o">' + App.familyIco() + '</span>', own ? first(pname(own)) : 'Shared')];
    if (bk) P.unshift(one(a.kind === 'wallet' ? 'Wallet' : 'Bank', App.acctRound(a, 'tk-o'), bk));
    return '<div class="qa-tk co-tk3" style="--n:' + P.length + '">' + P.join('') + '</div>';
  };

  /* the difference in words; diff: the real balance less RuPeace's (a card's is below zero); short: beside the scales, only the plus or minus */
  const says = (a, diff, short) => { const d = Number(diff) || 0, more = d < 0 === (a.kind === 'card'), v = App.inr(Math.abs(d)); return Math.abs(d) < 0.005 ? 'They match' : short ? (more ? '+' : '−') + v : v + (more ? ' more' : ' less') +
    (a.kind === 'card' ? ' due' : a.kind === 'cash' ? ' in hand' : a.kind === 'wallet' ? ' in the wallet' : ' in the bank'); };
  const whoSays = a => (a.kind === 'card' ? (a.stmt ? 'Statement' : 'Card app') : a.kind === 'cash' ? 'In hand' : a.kind === 'wallet' ? 'Wallet app' : 'Bank app');

  App.closeOff = { home, open: openList, cards: openCards, lines, ways, rounds, says, whoSays };
})();
