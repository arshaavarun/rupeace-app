/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: Bank messages, Home's TRANSACTION ALERT card, the Account page's switch, the bank's last balance, and
   App.sms (what the other screens call). Part of Bank messages (they share M = App.pm); loads last. */
(function () {
  const M = App.pm;
  const { esc, A, ls, state, available, MSG, acct, digitsOf, saveLearn, pushContext, read, waiting, unread, srcOf,
    saveApproved, review, takeOpen, smsUpdate, more, howMany } = M;

  /* ---------- Home: the TRANSACTION ALERT card ---------- */
  /* A phone with what came on it, and how many payments wait: from a text, from an email, or told by both (one payment, counted
     once). The owner's pick 5, 29 Dec 2026 (previews/transaction-alert). Its colours are in app.css (.tal-*), a white phone in
     the light mode and a dark one in the dark mode; the bubble and the envelope in front are the same in both */
  const alertPic = (sms, mail) => {
    const bub = t => '<g transform="' + t + '"><path class="tal-b" d="M6 0h30a6 6 0 0 1 6 6v17a6 6 0 0 1-6 6H16l-9 8v-8H6a6 6 0 0 1-6-6V6a6 6 0 0 1 6-6z"/><path class="tal-w" d="M9 10.5h24M9 18h15"/></g>';
    const env = t => '<g transform="' + t + '"><rect class="tal-e" width="46" height="33" rx="6"/><path class="tal-f" d="M2.5 30 18 15M43.5 30 28 15"/><path class="tal-v" d="M0.5 5.5C0.5 2.5 3 0 6 0h34c3 0 5.500 2.500 5.500 5.500L25.500 19.500a4 4 0 0 1-5 0z"/></g>';
    return '<svg class="tal-p" viewBox="' + (sms && mail ? '-1 1 73 78' : sms ? '2 1 56 78' : '12 1 58 78') + '" aria-hidden="true"><rect class="tal-m" x="14" y="2" width="42" height="76" rx="8"/><rect class="tal-n" x="29" y="6.500" width="12" height="2.500" rx="1.250"/><path class="tal-l" d="M22 60h26M22 68h16"/>'
      + (sms && mail ? env('translate(28 14) scale(.92)') + bub('translate(0 28) scale(.9)') : sms ? bub('translate(4 20) scale(1.05)') : env('translate(20 20) scale(1.05)')) + '</svg>';
  };
  const alertCard = (w, u) => {
    const n = [0, 0, 0], src = l => [l.some(it => srcOf(it) !== 'mail'), l.some(it => srcOf(it) === 'mail')];
    // .ask: a text and an email side by side in one question; it is one card in the list, so one here
    w.forEach(it => { n[{ sms: 0, mail: 1, both: 2 }[M.via(it)]]++; });
    const [sms, mail] = w.length ? [n[0] + n[2] > 0, n[1] + n[2] > 0] : src(u);
    const rows = w.length ? ['SMS', 'EMAIL', 'SMS+EMAIL'].map((t, i) => (n[i] ? '<span><b>' + n[i] + '</b> ' + t + '</span>' : '')).join('') : '<span>' + howMany(u) + ' couldn’t be read</span>';
    return '<button type="button" class="tal" data-sms-open>' + alertPic(sms, mail) + '<span class="tal-t"><b class="tal-h">TRANSACTION ALERT</b> <span class="tal-r"><span class="tal-c">' + rows + '</span> <span class="sm-go">Review</span></span></span></button>';
  };
  let homeEl = null;
  /* Dec 2026, once per phone: texts marked added whose entry is not in RuPeace (an older version lost it: a tester's road
     trip) go back to review, with a note. Only after a sync since the app opened, and once what an older version set
     aside is back (google/client/engine/local.js autoRestore), so nothing comes back twice. Same day ±1 and the same
     amount count as its entry.
     Only texts that came before the fixes for lost entries went live (5bf9e7f, 8df23cd: 16 Dec 2026) can have lost
     theirs: a later one is added by fixed screens, and checking it only finds entries edited since (a new amount, a
     moved date, a deleted repeat) and brings them back as false alarms (a 2.6.4 phone, 18 Dec). Each text checked is
     marked (ck) in the phone's text list, which the Android side keeps, so the check never repeats on it, even when
     the screens' own storage (and so the once flag) was cleared. */
  const FIXED = Date.UTC(2026, 11, 16, 18, 30);                 // 17 Dec 2026, 00:00 in India
  const opened = Date.now();
  let recovering = false;
  const recoverMissing = async () => {
    const once = 'rp.sms.missing1';
    if (recovering || ls.get(once, false) || !App.sync || !App.sync.status) return 0;
    const st = App.sync.status();
    if (!st.lastSync || Date.parse(st.lastSync) < opened || st.pending) return 0;   // a fresh copy first
    if ((App.sync.dropped ? App.sync.dropped() : []).some(d => !d.held)) return 0;   // set-aside ones still going back
    recovering = true;
    try {
      const cut = Date.now() - 30 * 864e5;
      const done = M.Q.filter(it => it.state === 'done' && Number(it.ts) >= cut && Number(it.ts) < FIXED && !it.ck && it.date && Number(it.amount) > 0 && !it.kind);
      if (!done.length) { ls.set(once, true); return 0; }
      const ds = done.map(it => it.date).sort(), from = App.ph.addDays(ds[0], -7), to = App.ph.addDays(ds[ds.length - 1], 7);   // a week around, for the hints
      const r = await App.api.get('/api/ledger?' + App.qs({ from, to }));
      const es = (r.entries || []).map(e => ({ d: Date.parse(e.date), a: Math.abs(Number(e.amount)) })), used = new Set();
      const lost = done.filter(it => {
        const d = Date.parse(it.date), a = Math.abs(Number(it.amount));
        const i = es.findIndex((e, j) => !used.has(j) && Math.abs(e.a - a) < 0.005 && Math.abs(e.d - d) <= 864e5);
        if (i >= 0) { used.add(i); return false; }
        return true;
      });
      // for the health report, why each may have come back: an unmatched entry that day with another amount (edited?),
      // the same amount within a week (date moved?), or nothing near it (most likely really lost)
      const hint = it => {
        const d = Date.parse(it.date), a = Math.abs(Number(it.amount)), free = es.filter((e, j) => !used.has(j));
        return free.some(e => Math.abs(e.d - d) <= 864e5) ? 'day' : free.some(e => Math.abs(e.a - a) < 0.005 && Math.abs(e.d - d) <= 7 * 864e5) ? 'week' : 'none';
      };
      const items = lost.map(it => [App.applog ? App.applog.code(it.key) : '', it.date, hint(it)]);
      lost.forEach(it => { it.state = 'new'; it.lost = 1; });
      done.forEach(it => { it.ck = 1; smsUpdate(JSON.stringify(it)); });
      ls.set(once, true);
      if (App.applog) App.applog.log(lost.length ? 'missing' : 'nomissing', { texts: lost.length, checked: done.length, items });
      if (lost.length) { App.toast(lost.length + (lost.length > 1 ? ' bank texts are' : ' bank text is') + ' back to review: their entries went missing'); read(); paintStrip(); }
      return lost.length;
    } catch (e) { return 0; } finally { recovering = false; }
  };
  /* what came in at another place (M.MORE), asked when Home opens, and when the person comes back to the app on any page (owner,
     29 Dec 2026): payments made meanwhile are there without closing it first. The page itself never waits for the answer; the opening
     screen does, through App.sms.settled (owner, 30 Dec 2026: the alert is on Home when Home appears, not some seconds later) */
  let looking = null, drawing = null;
  const lookMore = () => { looking = Promise.all(more().map(async s => { try { if (await s.look() && homeEl && homeEl.isConnected !== false) { read(); paintStrip(); } } catch (e) { /* the next time */ } })); };
  const settled = () => Promise.all([drawing, looking]).then(() => {}, () => {});
  document.addEventListener('visibilitychange', () => { if (!document.hidden) lookMore(); });
  const home = el => (drawing = drawHome(el));
  const drawHome = async el => {
    homeEl = el;
    const texts = available() && !!state().on; if (!texts && !more().length) return;
    lookMore();
    await pushContext();
    read();
    const n = await saveApproved();
    if (n) { App.toast(n + ' added from bank messages'); read(); return App.refresh(); }
    if (texts) recoverMissing();
    paintStrip();
    takeOpen();
  };
  const paintStrip = () => {
    M.tidyList();                                                // From messages, when it is open under the form just saved
    const host = homeEl && homeEl.querySelector('[data-sms-strip]'); if (!host) return;
    const w = waiting(), u = unread();
    if (!w.length && !u.length) { host.innerHTML = ''; return; }
    host.innerHTML = alertCard(w, u);
    host.querySelector('[data-sms-open]').onclick = () => review();
  };


  /* ---------- the Account page: Bank messages (1) ---------- */
  const readSaid = () => {                                        // "12 texts read this month · 1 couldn’t"
    read();
    const ym = App.today().slice(0, 7), n = M.Q.filter(it => it.date && it.date.slice(0, 7) === ym && it.state !== 'balance' && it.state !== 'stmt').length, u = unread().length;
    return n + ' text' + (n === 1 ? '' : 's') + ' read this month' + (u ? ' · ' + u + ' couldn’t' : '');
  };
  /* what Bank messages does, as four lines with a picture each (owner's pick A, 26 Dec 2026). It is what Google Play asks to be
     said before the SMS permission (prominent disclosure), so in the pop-up it is always said in full, never behind an (i): every
     SMS is checked, what is kept and where, who sees it. privacy.html › Bank messages says the same. short: the setup step, whose
     button opens the pop-up: only the names */
  const FACTS = [
    ['#2dd4bf', () => MSG, 'Checks each new SMS', 'Only on this phone, to find payment alerts from your bank, cards and UPI apps, and card statements. Each one is filled in for you to confirm.'],
    ['#e0a24f', () => App.ico('ban'), 'Ignores the rest', 'Chats, OTPs and offers are not kept.'],
    ['#4e9fd1', () => App.ico('lock'), 'Texts stay on this phone', 'The app never sends them anywhere. A text’s words are deleted a few days after you handle it.'],
    ['#c77aa8', () => App.ico('family'), 'Your family sees what you confirm', 'It goes to your family’s Google Sheet, with the category you pick for a payee and the last digits of your cards and accounts.'],
  ];
  const facts = short => '<ul class="sm-facts' + (short ? ' short' : '') + '">' + FACTS.map(([h, ic, t, x]) => '<li><span class="ic" style="--h:' + h + '">' + ic() + '</span><span class="tx"><b>' + t + '</b>' + (short ? '' : '<span>' + x + '</span>') + '</span></li>').join('') + '</ul>';
  const DENIED = 'Android didn’t allow SMS. You can try again, or allow it in the phone’s settings › Apps › RuPeace › Permissions.';
  const page = () => (App.alerts ? 'Transaction alerts' : 'Bank messages'), name = () => (App.alerts ? 'Texts' : 'Bank messages');   // core/phone-alerts.js: there it is the part called Texts
  /** never "off" while it still reads: true only when the phone says so */
  const off = () => { try { A().smsOff(); } catch (e) { /* asked below */ } if (state().on) return false; App.toast(name() + ' off'); return true; };
  const STUCK = 'Couldn’t turn it off. Try again, or take SMS away in the phone’s settings › Apps › RuPeace › Permissions.';
  const settings = opts => {                                      // opts.stay: stay on this screen afterwards (the setup step); opts.done: what to do instead
    const s = state(), foot = (a, b) => '<div class="qa-err" role="alert" data-err></div><div class="qa-foot">' + a + b + '</div>';
    const d = App.bsheet({ title: name(), cls: 'qa sm-set', focus: false, body: s.on
      ? '<div class="sm-is"><i aria-hidden="true"></i><b>On</b><span>' + esc(readSaid()) + '</span></div>' +
        (s.notify ? '' : '<div class="sm-warn"><b>Notifications are off</b>, so texts wait on Home. Turn them on in the phone’s settings › Apps › RuPeace › Notifications.</div>') +
        facts() + '<p class="sm-next">Turn it off any time. Entries already added stay.</p>' +
        foot('<button type="button" class="btn" data-off>Turn off</button>', '<button type="button" class="btn primary" data-bs-close>Done</button>')
      // Agree or Not now: closing it is never a yes
      : facts() + '<p class="sm-next">Only new texts from now on. Next, Android asks to allow SMS and notifications. Turn it off any time in Account › ' + page() + '.</p>' +
        foot('<button type="button" class="btn" data-not>Not now</button>', '<button type="button" class="btn primary" data-on>Agree and continue</button>') });
    const on = d.querySelector('[data-on]'), stop = d.querySelector('[data-off]'), not = d.querySelector('[data-not]'), err = d.querySelector('[data-err]');
    if (not) not.onclick = () => d.close2();
    if (on) on.onclick = async () => {
      if (on.disabled) return;
      on.disabled = true; on.textContent = 'Waiting for Android…'; err.textContent = '';
      let r;
      try { M.ctxSent = ''; await pushContext(); r = await RPDrive.native('smsEnable', { since: 0 }); } catch (e) { r = null; }     // earlier texts are never brought in: they would count twice
      if (!r || !r.ok) { err.textContent = r && r.error === 'denied' ? DENIED : (r && r.error) || 'Couldn’t turn it on. Try again.'; on.disabled = false; on.textContent = 'Agree and continue'; return; }
      d.close2();
      App.toast(name() + ' on');
      if (opts && opts.done) opts.done(); else if (opts && opts.stay) App.refresh(); else { location.hash = '#/home'; setTimeout(() => App.refresh(), 250); }
    };
    if (stop) stop.onclick = () => { if (!off()) { err.textContent = STUCK; return; } d.close2(); App.refresh(); };
  };

  /* the bank's last balance for an account (from texts in the last 10 days), for the month close-off */
  const lastBal = id => {
    if (!available() || !M.balOn()) return null;                     // core/features.js 'textbal'
    if (!M.Q.length) read();
    const a = acct(id); if (!a || a.kind === 'card') return null;
    if (a.kind === 'wallet') {                                         // p106: a wallet's own text says its balance (no digits)
      const w = M.Q.filter(it => Date.now() - it.ts < 10 * 864e5 && ((Number(it.account_id) === a.id && /^(wspend|wback)$/.test(it.wkind || '') && it.bal != null) || (Number(it.to_account_id) === a.id && (it.wbal != null || (it.wkind === 'wcredit' && it.bal != null))))).sort((x, y) => y.ts - x.ts)[0];
      if (!w) return null;
      const t = new Date(w.ts);
      return { bal: Number(w.wbal != null ? w.wbal : w.bal), when: App.dm(App.ymd(t)) };
    }
    const digits = digitsOf(a);                                       // a debit card's text carries the account's balance too
    const hit = M.Q.filter(it => it.bal != null && it.last4 && digits.some(d => d.endsWith(it.last4) || String(it.last4).endsWith(d)) && Date.now() - it.ts < 10 * 864e5).sort((x, y) => y.ts - x.ts)[0];
    if (!hit) return null;
    const t = new Date(hit.ts);
    return { bal: hit.bal, when: App.dm(App.ymd(t)) };
  };

  /* a card's statement text (android SmsParser, state 'stmt'), the newest for this card's digits: for its close-off
     (core/card-stmt.js; near: the statement date a text's day is for) */
  const statement = (a, near) => {
    if (!available() || !a || a.kind !== 'card') return null;
    if (!M.Q.length) read();
    const digits = digitsOf(a); if (!digits.length) return null;
    const hit = M.Q.filter(it => it.state === 'stmt' && it.last4 && Number(it.total) > 0 && digits.some(d => d.endsWith(it.last4) || String(it.last4).endsWith(d))).sort((x, y) => y.ts - x.ts)[0];
    if (!hit) return null;
    return { total: Number(hit.total), min: hit.min != null ? Number(hit.min) : null, due: hit.due || '', date: hit.date, st: near(a.statement_day, hit.date) };
  };

  App.sms = { learnChanged: () => { saveLearn(); M.ctxSent = ''; pushContext(); }, available, on: () => available() && !!state().on, home, settled, review, settings, off: () => { const ok = off(); if (!ok) App.fail(new Error(STUCK)); return ok; }, quiet: () => { const s = state(); return !!s.on && s.notify === false; }, facts, lastBal, statement, icon: () => MSG, push: pushContext };

  Object.assign(M, { paintStrip });
})();
