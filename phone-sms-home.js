/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: Bank messages, Home's From messages strip, the Account page's switch, the bank's last balance, and
   App.sms (what the other screens call). Part of Bank messages (they share M = App.pm); loads last. */
(function () {
  const M = App.pm;
  const { esc, A, ls, state, available, MSG, acct, digitsOf, saveLearn, pushContext, read, waiting, unread, isBack,
    saveApproved, review, takeOpen } = M;

  /* ---------- Home: the From messages strip ---------- */
  let homeEl = null;
  /* Dec 2026, once per phone: texts marked added whose entry is not in RuPeace (an older version lost it: a tester's road
     trip) go back to review, with a note. Only after a sync since the app opened, and once what an older version set
     aside is back (google/client/engine/local.js autoRestore), so nothing comes back twice. Same day ±1 and the same
     amount count as its entry. */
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
      const done = M.Q.filter(it => it.state === 'done' && Number(it.ts) >= cut && it.date && Number(it.amount) > 0 && !it.kind);
      if (!done.length) { ls.set(once, true); return 0; }
      const day = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
      const ds = done.map(it => it.date).sort(), from = day(ds[0], -1), to = day(ds[ds.length - 1], 1);
      const r = await App.api.get('/api/ledger?' + App.qs({ from, to }));
      const es = (r.entries || []).map(e => ({ d: Date.parse(e.date), a: Math.abs(Number(e.amount)) })), used = new Set();
      const lost = done.filter(it => {
        const d = Date.parse(it.date), a = Math.abs(Number(it.amount));
        const i = es.findIndex((e, j) => !used.has(j) && Math.abs(e.a - a) < 0.005 && Math.abs(e.d - d) <= 864e5);
        if (i >= 0) { used.add(i); return false; }
        return true;
      });
      lost.forEach(it => { it.state = 'new'; it.lost = 1; A().smsUpdate(JSON.stringify(it)); });
      ls.set(once, true);
      if (App.applog) App.applog.log(lost.length ? 'missing' : 'nomissing', { texts: lost.length, checked: done.length });
      if (lost.length) { App.toast(lost.length + (lost.length > 1 ? ' bank texts are' : ' bank text is') + ' back to review: their entries went missing'); read(); paintStrip(); }
      return lost.length;
    } catch (e) { return 0; } finally { recovering = false; }
  };
  const home = async el => {
    homeEl = el;
    if (!available() || !state().on) return;
    await pushContext();
    read();
    const n = await saveApproved();
    if (n) { App.toast(n + ' added from bank messages'); read(); return App.refresh(); }
    recoverMissing();
    paintStrip();
    takeOpen();
  };
  const paintStrip = () => {
    const host = homeEl && homeEl.querySelector('[data-sms-strip]'); if (!host) return;
    const w = waiting(), u = unread();
    if (!w.length && !u.length) { host.innerHTML = ''; return; }
    const sub = w.length ? w.slice(0, 3).map(it => (it.kind === 'fx' ? it.fx : App.inr(it.amount) + (isBack(it) ? ' back' : '')) + ' ' + (it.payee || it.cat || '') + (it.kind === 'mandate' ? ' autopay' : '')).join(', ') : u.length + ' text' + (u.length > 1 ? 's' : '') + ' couldn’t be read';
    host.innerHTML = '<button type="button" class="sm-strip" data-sms-open><span class="sm-si">' + MSG + '</span><span class="co-st"><b>From messages · ' + (w.length ? w.length + ' to confirm' : 'check') + '</b><span>' + esc(sub) + '</span></span><span class="sm-go">Review</span></button>';
    host.querySelector('[data-sms-open]').onclick = () => review();
  };


  /* ---------- the Account page: Bank messages (1) ---------- */
  const status = () => {
    const s = state(); if (!s.on) return 'Off · add entries from bank texts';
    read();
    const ym = App.today().slice(0, 7), n = M.Q.filter(it => it.date && it.date.slice(0, 7) === ym && it.state !== 'balance').length, u = unread().length;
    return 'On · ' + n + ' text' + (n === 1 ? '' : 's') + ' read this month' + (u ? ' · ' + u + ' couldn’t' : '') + (s.notify ? '' : ' · notifications off');
  };
  const settings = opts => {                                      // opts.stay: stay on this screen afterwards (the setup step)
    const s = state();
    const tick = t => '<li><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' + t + '</li>';
    const d = App.bsheet({ title: 'Bank messages', cls: 'qa sm-set', focus: false, body:
      // what Google Play asks to be said before the SMS permission (prominent disclosure): every SMS is checked, what is kept and
      // where, who sees it, how to turn it off; Agree or Not now (closing is never a yes). privacy.html › Bank messages says the same.
      '<div class="sm-hero"><span class="sm-big">' + MSG + '</span><h3>Add entries from bank SMS</h3><p>RuPeace checks each new SMS on this phone to find payment alerts from your bank, cards and UPI apps, and fills in the amount, account and category for you to confirm.</p></div>' +
      '<ul class="sm-ticks">' + tick('Other texts (chats, OTPs, offers) are ignored and not kept.') + tick('Checked on this phone only. The app never sends your texts anywhere.') +
        tick('A text waits on this phone until you handle it. Its words are deleted a few days later.') +
        tick('What you confirm becomes an entry in your family’s Google Sheet, which your family can see. It also keeps the category you pick for a payee, and the last digits of your cards and accounts.') +
        tick(s.on ? 'Turn it off any time. Entries already added stay.' : 'Turn it off any time in Account › Bank messages.') + '</ul>' +
      (s.on ? '<p class="sm-stat">' + esc(status()) + '</p>' + (s.notify ? '' : '<p class="sm-note">Notifications are off for RuPeace, so texts wait on Home. Turn them on in the phone’s settings › Apps › RuPeace › Notifications.</p>') +
          '<button type="button" class="btn co-btn" data-off>Turn off</button>'
        : '<p class="sm-note">Only new texts from now on. Next, Android asks you to allow SMS and notifications.</p>' +
          '<div class="qa-err" role="alert" data-err></div><button type="button" class="btn primary co-btn" data-on>Agree and continue</button>' +
          '<button type="button" class="btn co-btn sm-not" data-not>Not now</button>') });
    const on = d.querySelector('[data-on]'), off = d.querySelector('[data-off]'), not = d.querySelector('[data-not]');
    if (not) not.onclick = () => d.close2();
    if (on) on.onclick = async () => {
      on.disabled = true; on.textContent = 'Waiting for Android…';
      M.ctxSent = ''; await pushContext();
      const r = await RPDrive.native('smsEnable', { since: 0 });     // earlier texts are never brought in: they would count twice
      if (!r.ok) { d.querySelector('[data-err]').textContent = r.error === 'denied' ? 'Android didn’t allow SMS. You can try again, or allow it in the phone’s settings › Apps › RuPeace › Permissions.' : (r.error || 'Couldn’t turn it on'); on.disabled = false; on.textContent = 'Agree and continue'; return; }
      d.close2();
      App.toast('Bank messages on');
      if (opts && opts.stay) App.refresh(); else { location.hash = '#/home'; setTimeout(() => App.refresh(), 250); }
    };
    if (off) off.onclick = () => { A().smsOff(); d.close2(); App.toast('Bank messages off'); App.refresh(); };
  };

  /* the bank's last balance for an account (from texts in the last 10 days), for the month close-off */
  const lastBal = id => {
    if (!available()) return null;
    if (!M.Q.length) read();
    const a = acct(id); if (!a || a.kind === 'card') return null;
    if (a.kind === 'wallet') {                                         // p106: a wallet's own text says its balance (no digits)
      const w = M.Q.filter(it => Date.now() - it.ts < 10 * 864e5 && ((Number(it.account_id) === a.id && /^(wspend|wback)$/.test(it.wkind || '') && it.bal != null) || (Number(it.to_account_id) === a.id && (it.wbal != null || (it.wkind === 'wcredit' && it.bal != null))))).sort((x, y) => y.ts - x.ts)[0];
      if (!w) return null;
      const t = new Date(w.ts);
      return { bal: Number(w.wbal != null ? w.wbal : w.bal), when: t.getDate() + ' ' + App.MN[t.getMonth()] };
    }
    const digits = digitsOf(a);                                       // a debit card's text carries the account's balance too
    const hit = M.Q.filter(it => it.bal != null && it.last4 && digits.some(d => d.endsWith(it.last4) || String(it.last4).endsWith(d)) && Date.now() - it.ts < 10 * 864e5).sort((x, y) => y.ts - x.ts)[0];
    if (!hit) return null;
    const t = new Date(hit.ts);
    return { bal: hit.bal, when: t.getDate() + ' ' + App.MN[t.getMonth()] };
  };

  App.sms = { learnChanged: () => { saveLearn(); M.ctxSent = ''; pushContext(); }, available, on: () => available() && !!state().on, home, review, settings, status, lastBal, icon: () => MSG, push: pushContext };

  Object.assign(M, { paintStrip });
})();
