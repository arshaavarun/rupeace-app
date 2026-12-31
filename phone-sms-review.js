/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: Bank messages, the review list (Transaction alerts; its entries: phone-sms-row.js) and its sheets: change, autopay, foreign money, which
   account or card paid, Couldn't read. Part of Bank messages (they share M = App.pm). */
(function () {
  const M = App.pm;
  const { esc, A, smsMark, smsUpdate, keeper, word, srcOf, howMany, ls, MSG, REC, catIco, acct, cat, dcards, resolveCard, holderOf, wcount, draw,
    links, saveLearn, pushContext, read, waiting, unread, method, bodyOf, learn, isBack, loadBuys, buyFor, pName,
    pDay, backForm, smsExtra, special, ready, isRec, isDup, addOne, loadTrips, tripAsk, settleOne, saveApproved,
    keepBoth, cancelBoth, wName, walletsOf, mine, isW, toWallet, asSpend, addWallet, pickWallet, wtSync,
    famTopup, loadBals, balChecks, wAsk, smallCat, tie, tripOf, groupOf } = M;

  /* ---------- the review list (6) ---------- */
  const review = () => {
    read();
    const d = App.bsheet({ title: 'Transaction alerts', cls: 'sm-sheet', focus: false, body: '<div data-sm-body></div>', onClose: () => setTimeout(() => { read(); M.paintStrip(); }, 220) });
    M.setList(d, () => drawList());
    const body = d.querySelector('[data-sm-body]');
    /* it may be the same payment as another message (M.MORE): the two side by side, and the person says */
    const OPEN = it => '<div class="sm-card" data-key="' + esc(it.key) + '">';
    const askCard = (it, o) => {
      const t = keeper(it.key) ? o : it, of = x => (x.date === App.today() ? clockOf(x.at || x.ts) : App.dm(App.ymd(new Date(x.at || x.ts))) + ', ' + clockOf(x.at || x.ts));
      const tile = x => '<span class="sm-one ' + (keeper(x.key) ? 'b' : 'a') + '">' + (App.source ? App.source.tile(keeper(x.key) ? 'mail' : 'sms') : '') + '<span><b>' + (word(x) === 'text' ? 'Text' : 'Email') + '</b><span>' + esc(of(x)) + '</span></span></span>';
      return OPEN(it) + M.top(t, { mark: false }) +
        '<div class="sm-ones">' + tile(t) + tile(t === it ? o : it) + '</div><p class="sm-same">Same payment?</p>' +
        '<div class="sm-btns"><button type="button" class="y" data-same>Yes, same</button><button type="button" data-two>No, two</button></div></div>';
    };
    const card = it => {
      const o = it.ask && M.Q.find(x => x.key === it.ask); if (o) return askCard(it, o);
      if (special(it)) return specialCard(it);
      if (isBack(it)) return backCard(it);
      const need = !it.account_id ? (it.type === 'transfer' || it.flag === 'from' || !it.last4 ? 'from' : it.card ? 'card' : 'account') : '';   // no digits in the text: which account paid
      const m = it.match, mline = isRec(it) ? (Math.abs(m.amount - it.amount) > 0.004 ? 'Your recurring ' + m.name + ' was ' + App.inr(m.amount) : 'Matches your recurring ' + m.name)
        : isDup(it) ? 'You already added ' + App.inr(m.amount) + ' ' + m.name + (m.at ? ' at ' + m.at : '') : '';
      if (isW(it) && !(isDup(it) && !wAsk(it))) { const wc = walletCard(it, need); if (wc) return wc; }   // p106
      if (mline && !need) return OPEN(it) + M.top(it, isRec(it) ? { tag: '<span class="sm-rec" title="Recurring">' + REC + '</span>' } : null) +
        '<div class="sm-flag ' + (isRec(it) ? 'rec' : 'dup') + '">' + esc(mline) + '</div>' +
        '<div class="sm-btns">' + (isRec(it) ? '<button type="button" class="y" data-add>Confirm</button><button type="button" data-plain>Not this</button>' : '<button type="button" class="y" data-dup>Duplicate</button><button type="button" data-plain>Add anyway</button>') + '</div></div>';
      const st = tripOf(it);                                            // answered: a settle-up, ready to add
      if (st) return OPEN(it) + M.top(it, { name: 'Settle-up', sub: App.trip.nameOf(st.ev, st.k) + ' · ' + st.ev.name, pic: App.trip.face(st.ev, st.k, 'sm-i') }) +
        '<div class="sm-btns"><button type="button" class="y" data-add>Add</button><button type="button" data-plain>Not this</button><button type="button" class="sk no" data-skip>Reject</button></div></div>';
      const ta = !need && tripAsk(it);
      if (ta) return OPEN(it) + M.top(it, { name: ta.toUs ? 'Came in' : 'Went out', pic: App.trip.face(ta.ev, ta.k, 'sm-i') }) +
        '<div class="sm-flag rec">' + esc((ta.toUs ? App.trip.nameOf(ta.ev, ta.k) + ' paying you back for ' : 'Paying ' + App.trip.nameOf(ta.ev, ta.k) + ' back for ') + ta.ev.name + '? Then it is not ' + (ta.toUs ? 'income' : 'spending') + '.') + '</div>' +
        '<div class="sm-btns"><button type="button" class="y" data-tsettle>Yes, settle-up</button><button type="button" data-plain>' + (ta.toUs ? 'No, income' : 'No, a spend') + '</button><button type="button" class="sk no" data-skip>Reject</button></div></div>';
      if (it.lost && !need) return OPEN(it) + M.top(it) + '<div class="sm-flag dup">Added before, but its entry went missing. Add it again, or reject it.</div>' +
        '<div class="sm-btns"><button type="button" class="y" data-again>Add again</button><button type="button" class="sk no" data-skip>Reject</button></div></div>';
      return OPEN(it) + M.top(it) +
        (need === 'from' ? '<div class="sm-flag">Which account paid this?</div>' : need ? '<div class="sm-flag">A' + (need === 'card' ? ' card' : 'n account') + ' RuPeace hasn’t seen (ending ' + esc(it.last4 || '?') + '). Which one is it?</div>' : '') +
        '<div class="sm-btns">' + (need ? '<button type="button" class="y" data-pick>Pick ' + (need === 'card' ? 'card' : 'account') + '</button>' : '<button type="button" class="y" data-add>Add</button>') +
        '<button type="button" data-change>Change</button><button type="button" class="sk no" data-skip>Reject</button></div></div>';
    };
    /* p106: a wallet text's card: top-up found, a new wallet, whose wallet, Amazon Pay once, which account paid */
    const walletCard = (it, need) => {
      const n = wName(it), q = wAsk(it), fa = acct(it.account_id), to = acct(it.to_account_id), amt = App.inr(it.amount);
      const from = fa ? fa.name + (it.last4 ? ' ••' + it.last4 : '') : '';
      const B = (attr, label, y) => '<button type="button"' + (y ? ' class="y"' : '') + ' ' + attr + '>' + esc(label) + '</button>', SK = '<button type="button" class="sk no" data-skip>Reject</button>';
      const C = (name, sub, flag, ok, btns) => OPEN(it) + M.top(it, { name, sub, bare: true }) +   // name null: its category, as on any spend
        '<div class="sm-flag' + (ok ? ' rec' : '') + '">' + esc(flag) + '</div><div class="sm-btns">' + btns + '</div></div>';
      const spend = /^(wspend|wback)$/.test(it.wkind), wcr = it.wkind === 'wcredit';
      const tTo = '→ ' + (to ? to.name : n + (wcr ? ' wallet' : '')), sFrom = wcr ? n + '’s text' + (fa ? ' · ' + from : ', no bank text') : from ? 'From ' + from : '';
      if (q === 'fam') { const pid = famTopup(it), pn = App.nameOf('people', pid);
        return C('→ ' + n, sFrom, n + '’s “' + amt + ' added” text came to ' + pn + '’s phone, not yours. Did it go into ' + pn + '’s wallet?', false,
          B('data-wfam="' + pid + '"', pn + '’s ' + n, true) + B('data-wmine', 'Mine') + B('data-wspend', 'Someone else')); }
      if (q === 'new') return C(spend ? null : tTo, spend ? [it.payee, n + ' wallet'].filter(Boolean).join(' · ') : sFrom, n + ' isn’t one of your accounts yet. Add it as a wallet?', false,
        B('data-waddw', 'Add wallet', true) + (spend ? '' : B('data-wspend', 'It’s a spend')) + SK);
      if (q === 'pick') return C(tTo, sFrom, 'More than one ' + n + ' wallet in the family. Whose did it go into?', false, B('data-wpick', 'Pick wallet', true) + B('data-wspend', 'It’s a spend') + SK);
      if (q === 'once') return C(tTo, sFrom, n + ' doesn’t text each payment. Count this top-up as spending, or add each spend yourself? Asked once.', false,
        B('data-wcnt="spend"', 'Count as spending', true) + B('data-wcnt="track"', 'I’ll add spends') + SK);
      if (q === 'from') return C(tTo, sFrom, (Number(it.amount) <= 500 ? 'Banks may not text ₹500 or less from 1 January.' : 'No bank text came for it.') + ' Which account paid?', false,
        B('data-pick', 'Pick account', true) + B('data-change', 'Change') + SK);
      if (need) return '';
      const AD = B('data-add', 'Add', true) + B('data-change', 'Change') + SK;
      if (it.wkind === 'load' && it.paired) return C('→ ' + (to ? to.name : n), from + ' → wallet', n + ' also texted this phone “' + amt + ' added”, so the money moved into your wallet. The two ' + (word(it) === 'text' ? 'texts' : 'messages') + ' count once.', true, AD);
      if (it.wkind === 'load') return C('→ ' + (to ? to.name : n), from + ' → wallet', 'Paid to ' + (it.payee || n) + ': money into your wallet, not a spend.', true, AD);
      if (it.wkind === 'brand' && it.type === 'expense') return C(null, [n.toUpperCase(), from].filter(Boolean).join(' · '), 'Paid to ' + n + ', but ' + n + ' didn’t text this phone, so it’s most likely a shop paid through ' + n + '.', false,
        B('data-add', 'Add', true) + B('data-intow', 'Into my wallet') + SK);
      if (it.wkind === 'wspend' && fa) return C(null, [it.payee, fa.name].filter(Boolean).join(' · '), 'Paid from your ' + n + ' wallet.' + (it.bal != null && M.balOn() ? ' ' + n + ' says ' + App.inr(it.bal) + ' is left.' : ''), true, AD);
      return '';
    };
    /* p106: the wallet's own text says less is left than RuPeace has */
    const balCard = x => { const c = smallCat(), n = String(x.a.provider || x.a.name).replace(/\s*\(.*\)\s*/, '');
      return '<div class="sm-card" data-wbal="' + x.a.id + '">' + M.top({ type: 'expense', amount: x.gap, kind: 'bal' }, { name: c ? c.name : 'Small spends', sub: x.a.name, bare: true, time: false,
          pic: '<span class="sm-i" style="--c:#2b8a9a">' + App.ico('wallet', '#2b8a9a') + '</span>' }) +
        '<div class="sm-flag">' + esc(n + ' says ' + App.inr(x.said) + ' is left, but RuPeace has ' + App.inr(x.has) + '. Some payments sent no text. Add the ' + App.inr(x.gap) + ' as small spends?') + '</div>' +
        '<div class="sm-btns"><button type="button" class="y" data-wbadd>Add ' + esc(App.inr(x.gap)) + '</button><button type="button" data-wbchk>Check first</button><button type="button" class="sk" data-wbnot>Not now</button></div></div>'; };
    const specialCard = it => {
      const a = acct(it.account_id), where = a ? a.name + (it.last4 ? ' ••' + it.last4 : '') : it.last4 ? (it.card ? 'card' : 'account') + ' ••' + it.last4 : '';
      const m = it.kind === 'mandate', name = it.payee || (cat(it.category_id) || {}).name || 'Payment';
      const sub = [where, m ? startWord(it) : ''].filter(Boolean).join(' · ');
      return OPEN(it) + M.top(it, { name: m ? name + ' autopay' : name, amt: m ? '' : it.fx, per: m ? perWord(it.freq).trim() : '', sub, bare: true, tag: m ? '<span class="sm-rec" title="Autopay">' + REC + '</span>' : '' }) +
        '<div class="sm-flag rec">' + (m ? 'An autopay was set up. Nothing is paid yet. Add it to Recurring so each month’s debit matches it.' : 'Spent in ' + esc(String(it.fx).split(' ')[0]) + ': type the rupees the bank charged.') + '</div>' +
        '<div class="sm-btns">' + (m ? '<button type="button" class="y" data-rec>Add to Recurring</button><button type="button" class="sk" data-skip>Not now</button>'
          : '<button type="button" class="y" data-fx>Add</button><button type="button" class="sk" data-skip>Not mine</button>') + '</div></div>';
    };
    /* a refund text: matched (Add refund · Change · Not mine), not sure (Pick it · Not mine), or a failed payment
       coming back (Cancel both · Keep both) */
    const backCard = it => {
      const m = buyFor(it), p = m.failed || m.best, c = p ? cat(p.category_id) : m.failedText ? cat(m.failedText.category_id) : null;
      const pic = c ? '<span class="sm-i" style="--c:' + App.hue(c.name) + '" title="' + esc(c.name) + '">' + App.iconFor(c.name, c.type) + '</span>'
        : '<span class="sm-i" style="--c:#3fb58a"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true" style="--ic:#3fb58a">' + App.icoPath('back') + '</svg></span>';
      const flag = !M.BUYS ? 'Looking for the purchase…' : m.failed ? 'The payment of ' + App.inr(m.failed.amount) + ' on ' + pDay(m.failed.date) + ' failed and came back.'
        : m.failedText ? 'The payment of ' + App.inr(m.failedText.amount) + ' on ' + pDay(m.failedText.date) + (m.failedText.payee ? ' to ' + m.failedText.payee : '') + ' (still waiting here) failed and came back.'
        : m.best ? 'On ' + pName(m.best) + ' (' + App.inr(m.best.amount) + ', ' + pDay(m.best.date) + '). It comes off ' + (c ? c.name : 'its category') + '.'
        : m.n ? 'Which purchase was it? ' + m.n + ' could be it.' : 'No purchase on this ' + (it.card ? 'card' : 'account') + ' to put it on. Pick one, or add it as it is.';
      const btns = m.failed || m.failedText ? '<button type="button" class="y" data-bkcancel>Cancel both</button><button type="button" data-bkkeep>Keep both</button>'
        : m.best ? '<button type="button" class="y" data-bkadd>Add refund</button><button type="button" data-bkform>Change</button><button type="button" class="sk" data-skip>Not mine</button>'
        : '<button type="button" class="y" data-bkpick>Pick it</button><button type="button" class="sk" data-skip>Not mine</button>';
      return OPEN(it) + M.top(it, { name: c ? c.name : it.payee || 'Refund', sub: c ? null : '', pic, tag: '<em class="smtag rftag">REFUND</em>' }) +
        '<div class="sm-flag rec">' + esc(flag) + '</div><div class="sm-btns">' + btns + '</div></div>';
    };
    const drawList = () => {
      read();
      const w = waiting(), u = unread(), G = { q: [], dup: [], ok: [] }, bc = balChecks();
      w.forEach(x => G[groupOf(x)].push(x));
      const n = { q: G.q.length + bc.length, dup: G.dup.length, ok: G.ok.length }, t = M.tabs(n, tab), l = G[t.cur]; tab = n[tab] ? tab : ''; cur = t.cur; count = n; shown = l.map(x => x.key);
      if (!M.BALS && !balsLoading && M.chkOn()) { balsLoading = true; loadBals().then(() => { balsLoading = false; if (d.open && balChecks().length) drawList(); }); }
      body.innerHTML = (w.length || bc.length ? t.html + M.byDay(l, card, t.cur === 'q' ? bc.map(balCard).join('') : '') : '<p class="sm-none">Nothing waiting. New payments will show up here and as notifications.</p>') +
        (u.length && (!t.html || t.cur !== 'ok') ? '<button type="button" class="sm-unread" data-unread><span class="sm-ui">!</span><span class="co-st"><b>Couldn’t read ' + howMany(u) + '</b><span>Add it yourself' + (u.some(x => !keeper(x.key)) ? ', or send it so RuPeace learns it' : ', or ignore it') + '</span></span><span>Open</span></button>' : '') +
        M.allBar(t.cur, n);   // stays in sight while the list scrolls
    };
    const top0 = () => { const sc = body.closest && body.closest('.bs-body'); if (sc) sc.scrollTop = 0; };   // another tab starts at its top
    const one = key => M.Q.find(x => x.key === key);
    let balsLoading = false, tab = '', cur = 'ok', shown = [], count = {}; M.tabsNew();                       // tab: the one the person tapped, until it is empty
    /* answered: written down, nothing is added yet; it moves on to Ready */
    const said = (it, f) => { const x = Object.assign({}, it); f(x); smsUpdate(JSON.stringify(x)); drawList(); };
    /* which purchase a refund came back on: Activity itself picks it (App.pickPurchase); kept on its own: the refund form, as before */
    const pickBuy = it => { const m = M.BUYS || [], a = acct(it.account_id), near = m.filter(p => !it.account_id || Number(p.account_id) === Number(it.account_id))[0] || m[0];
      App.pickPurchase({ month: String((near && near.date) || it.date).slice(0, 7), cur: null, cat: null, note: '<b>' + esc(App.inr(it.amount)) + ' back</b>' + (a ? ' on ' + esc(a.name) : '') + '. Select what this Refund is for!',
        onPick: p => { read(); const now = one(it.key); if (!now || now.state !== 'new') return drawList();
          if (M.leftOn(p) < now.amount - 0.005) { App.toast('Only ' + App.inr(M.leftOn(p)) + ' is left to refund on that one', 'info'); return drawList(); }
          M.BUYS = (M.BUYS || []).filter(x => Number(x.id) !== Number(p.id)).concat(p); said(now, x => { x.buy = p.id; }); },
        onNone: () => backForm(it, d, null) }); };
    body.addEventListener('click', async e => {
      const wb = e.target.closest('[data-wbal]');                      // p106: the wallet balance check
      if (wb) {
        const x = balChecks().find(y => y.a.id === Number(wb.dataset.wbal)); if (!x) return drawList();
        const seen = () => { const S = ls.get('rp.sms.wbalSeen', {}); S[x.a.id] = x.key; ls.set('rp.sms.wbalSeen', S); };
        if (e.target.closest('[data-wbnot]')) { seen(); return drawList(); }
        if (e.target.closest('[data-wbchk]')) { d.close2(); return setTimeout(() => App.showAccountEntries(x.a.id), 230); }
        if (e.target.closest('[data-wbadd]')) {
          const c = smallCat(), me = App.me();
          if (!c) { d.close2(); return setTimeout(() => App.quickAdd({ preset: { date: App.today(), type: 'expense', account_id: x.a.id }, amount: x.gap, desc: 'Small spends', onSaved: () => { seen(); M.BALS = null; } }), 230); }
          try { await App.api.post('/api/ledger', { date: App.today(), type: 'expense', amount: x.gap, account_id: x.a.id, category_id: c.id, description: 'Small spends', person_id: x.a.owner_id || (me ? me.id : null) });
            seen(); M.BALS = null; App.toast('Added · ' + App.inr(x.gap) + ' small spends'); drawList(); App.refresh(); } catch (err) { App.fail(err); }
        }
        return;
      }
      const tb = e.target.closest('[data-smtab]'); if (tb) { tab = tb.dataset.smtab; drawList(); return top0(); }
      const cd = e.target.closest('[data-key]'); read();     // as it is on the phone now: its note may have been changed, or it was added, in the notification meanwhile
      const it = cd && one(cd.dataset.key);
      if (e.target.closest('[data-rejectall]')) {
        const at = cur, bals = at === 'q' ? balChecks() : [], n = await M.rejectAll(at, shown.slice(), bals.length); if (n == null) return;
        if (bals.length) { const S = ls.get('rp.sms.wbalSeen', {}); bals.forEach(x => { S[x.a.id] = x.key; }); ls.set('rp.sms.wbalSeen', S); }   // as its own "Not now"
        return M.tidyList();
      }
      if (e.target.closest('[data-skipall]')) { tab = M.nextTab(cur, count); if (!tab) return d.close2(); drawList(); return top0(); }   // nothing is changed: they wait here for another time
      if (e.target.closest('[data-all]') && cur === 'q') return;        // a late tap: questions are answered first
      if (e.target.closest('[data-all]') && cur === 'dup') { const n = M.clearAll(shown.slice()); if (n) App.toast(n + ' moved to Ready'); return drawList(); }
      if (e.target.closest('[data-all]')) {
        let n = 0;
        for (const x of waiting().filter(y => groupOf(y) === 'ok')) { try { await addOne(x); n++; } catch (err) { /* stays */ } }
        App.toast(n + ' added from bank messages'); drawList(); return App.refresh();
      }
      if (e.target.closest('[data-unread]')) return unreadSheet(d);
      if (!it || it.state !== 'new') return cd && drawList();
      if (e.target.closest('[data-same],[data-two]')) {
        const o = M.Q.find(x => x.key === it.ask), s = o && (keeper(it.key) || keeper(o.key)); if (!s) return drawList();
        if (e.target.closest('[data-same]')) s.same(it, o); else s.two(it, o);
        return M.paintStrip();
      }
      if (it.held || (it.ask && M.Q.some(x => x.key === it.ask))) return;   // answered first
      if (e.target.closest('[data-add]')) {
        if (!ready(it)) return change(it, d);
        try { await addOne(it); App.toast((isRec(it) ? 'Confirmed · ' : 'Added · ') + App.inr(it.amount)); drawList(); App.refresh(); } catch (err) { App.fail(err); }
      } else if (e.target.closest('[data-dup]')) { smsMark(JSON.stringify([it.key]), 'ignored', 'dup'); App.toast('Left out: already in RuPeace'); M.tidyList(); }
      else if (e.target.closest('[data-plain]')) said(it, x => { if (x.trip || (!x.match && tripAsk(x))) { delete x.trip; x.noset = 1; } delete x.match; });   // not the match, not a settle-up: its own entry
      else if (e.target.closest('[data-again]')) said(it, x => { delete x.lost; });
      else if (e.target.closest('[data-change]')) change(it, d);
      else if (e.target.closest('[data-tsettle]')) {                // p99
        const x = tripAsk(it); if (!x) return;
        said(it, y => { y.trip = { e: x.ev.id, k: x.k }; });
      }
      else if (e.target.closest('[data-skip]')) { smsMark(JSON.stringify([it.key]), 'ignored', 'skip'); M.tidyList(); }
      else if (e.target.closest('[data-waddw]')) addWallet(it, null, null, d);           // p106 wallets
      else if (e.target.closest('[data-wspend]')) { asSpend(it); drawList(); }
      else if (e.target.closest('[data-wpick]')) pickWallet(it, () => drawList());
      else if (e.target.closest('[data-intow]') || e.target.closest('[data-wmine]')) {
        const ws = walletsOf(wName(it)), m = ws.filter(mine);
        if (!ws.length) return addWallet(it, null, null, d);
        if (m.length === 1) { toWallet(it, m[0]); return drawList(); }
        pickWallet(it, () => drawList());
      } else if (e.target.closest('[data-wfam]')) {
        const pid = Number(e.target.closest('[data-wfam]').dataset.wfam), w = walletsOf(wName(it)).find(a => Number(a.owner_id) === pid);
        if (w) { toWallet(it, w); return drawList(); }
        addWallet(it, pid, null, d);
      } else if (e.target.closest('[data-wcnt]')) {
        const v = e.target.closest('[data-wcnt]').dataset.wcnt, W = wcount(); W[it.to_account_id] = v; ls.set('rp.sms.wcount', W);
        if (v === 'spend') { asSpend(it); return drawList(); }
        M.ctxSent = ''; pushContext(); drawList();
      }
      else if (e.target.closest('[data-pick]')) pickAccount(it, () => drawList());
      else if (e.target.closest('[data-rec]')) toRecurring(it, d);
      else if (e.target.closest('[data-fx]')) addForeign(it, d);
      else if (e.target.closest('[data-bkadd]')) {
        try { await addOne(it); App.toast('Refund added · ' + App.inr(it.amount)); await loadBuys(true); drawList(); App.refresh(); } catch (err) { App.fail(err); }
      } else if (e.target.closest('[data-bkpick]')) pickBuy(it);
      else if (e.target.closest('[data-bkform]')) backForm(it, d, buyFor(it).best);
      else if (e.target.closest('[data-bkkeep]')) { const f = buyFor(it).failed; if (f) said(it, x => { x.buy = f.id; }); else keepBoth(it, d, () => drawList()); }
      else if (e.target.closest('[data-bkcancel]')) cancelBoth(it, () => drawList());
    });
    drawList();
    wtSync().then(() => { if (d.open && waiting().some(famTopup)) drawList(); });   // p106: a top-up texted to another family phone
    if (waiting().some(isBack)) loadBuys(true).then(() => { if (d.open) drawList(); });
    if (M.EVS.some(e => App.trip && App.trip.of(e))) loadTrips().then(() => { if (d.open) drawList(); });   // p99
    return d;
  };

  /* the text an entry screen is for, when it comes back from "+ New event" (core/event-back.js): only while the text still waits */
  const textOf = it => ({ waits: () => { read(); const q = M.Q.find(x => x.key === it.key); return !!q && q.state === 'new'; }, tie: p => tie(it, p) });
  /* Change: the entry screen, filled in from the text and what was changed in its notification (the note too); saving it marks the text done and learns the pick */
  const change = (it, sheet) => {
    if (isBack(it)) { if (sheet) sheet.close2(); loadBuys().then(() => backForm(it, null, buyFor(it).best)); return; }   // a refund text: the refund form (p94)
    if (sheet) sheet.close2();
    const b = bodyOf(it);
    const preset = { date: b.date, type: b.type, category_id: b.category_id || null, account_id: b.account_id || null, to_account_id: b.to_account_id || null, method: b.method || null, savings_id: b.savings_id || null };
    if (it.card_id && b.person_id) preset.person_id = b.person_id;    // p104: the card's holder
    if (b.type === 'expense') { if (b.for_id) preset.for_id = b.for_id; if (b.event_id) preset.event_id = b.event_id; else if (App.smsEvent && App.smsEvent.none(it)) preset.event_id = null; }   // null: "No event" picked in the notification stays none. p97: as guessed; the form's own guesses otherwise
    setTimeout(() => tie(it, App.quickAdd({ preset, amount: it.amount, desc: b.description, shop: it.payee || '', extra: smsExtra(it), text: textOf(it),
      onSaved: saved => { learn(it, saved); smsMark(JSON.stringify([it.key]), 'done'); it.state = 'done'; M.paintStrip(); } })), sheet ? 230 : 0);
  };

  /* p93: an autopay set up -> the Recurring form filled in from the text; a spend in foreign money -> the Add form with
     everything but the rupees. Saving marks the text done; closing leaves it waiting in From messages. */
  const perWord = f => f === 'monthly' ? ' a month' : f === 'yearly' ? ' a year' : f === 'quarterly' ? ' a quarter' : f === 'weekly' ? ' a week' : '';
  /* a text's time today, else its day ('5 Mar', like the rest of the app) */
  const clockOf = ts => M.clock(ts);
  const startWord = it => { const d = it.start && new Date(it.start + 'T00:00:00'); return d && !isNaN(d) ? 'from ' + d.getDate() + ' ' + App.MN[d.getMonth()] : ''; };
  const bank = it => { const a = acct(it.account_id); return (a && a.kind !== 'cash' && a.name.split(/\s+/)[0]) || String(it.core || '').replace(/(BK|BNK|BANK)$/, '') || 'the bank'; };
  const note = html => '<div class="sm-from">' + MSG + '<span>' + html + '</span></div>';
  const toRecurring = (it, sheet) => {
    if (sheet) sheet.close2();
    const me = App.me(), a = acct(it.account_id), name = it.payee || (cat(it.category_id) || {}).name || '';
    const freq = ['monthly', 'quarterly', 'yearly'].includes(it.freq) ? it.freq : 'monthly';
    const start = /^\d{4}-\d{2}-\d{2}$/.test(it.start || '') ? it.start : it.date;
    const preset = { type: it.type === 'savings' ? 'savings' : 'expense', category_id: it.category_id || null, name, amount: it.amount, frequency: freq, day: Number(start.slice(8, 10)),
      start_month: start.slice(0, 7), method: method(it), account_id: it.account_id || null, person_id: (a && a.owner_id) || (me ? me.id : null) };
    if (preset.type === 'savings' && it.savings_id) preset.savings_id = it.savings_id;
    const text = 'From ' + esc(bank(it)) + '’s text: <b>Autopay set up for ' + esc(name || 'a payment') + ', ' + esc(App.inr(it.amount)) + esc(perWord(freq)) + (startWord(it) ? ' ' + esc(startWord(it)) : '') + '</b>. Check it and tap Add. The monthly debit texts will then match it.';
    setTimeout(() => tie(it, App.phAdd.recurring(preset, { title: 'New recurring entry', note: note(text),
      onSaved: () => { smsMark(JSON.stringify([it.key]), 'done'); it.state = 'done'; M.paintStrip(); pushContext(); } })), sheet ? 230 : 0);
  };
  const addForeign = (it, sheet) => {
    if (sheet) sheet.close2();
    const a = acct(it.account_id), me = App.me();
    const preset = { type: 'expense', category_id: it.category_id || null, account_id: it.account_id || null, method: method(it), person_id: holderOf(it) || (a && a.owner_id) || (me ? me.id : null) };
    const fb = bodyOf(it); if (fb.for_id) preset.for_id = fb.for_id; if (fb.event_id) preset.event_id = fb.event_id; else if (App.smsEvent && App.smsEvent.none(it)) preset.event_id = null;   // p97
    const text = 'From ' + esc(bank(it)) + '’s text: <b>' + esc(it.fx) + ' spent on your ' + (it.card || (a && a.kind === 'card') ? 'card' : 'account') + (it.payee ? ' at ' + esc(it.payee) : '') + '</b>. Put in the rupees the bank charged; it’s on the next card text or the statement.';
    setTimeout(() => tie(it, App.quickAdd({ preset, amount: null, desc: fb.description, shop: it.payee || '', extra: smsExtra(it), note: note(text), text: textOf(it),
      onSaved: saved => { learn(it, saved); smsMark(JSON.stringify([it.key]), 'done'); it.state = 'done'; M.paintStrip(); } })), sheet ? 230 : 0);
  };

  /* A card or account it hasn't seen: pick it once; its digits are remembered (and kept on the account when it has none).
     A card text that doesn't say credit card asks which bank account the debit card is on instead (pickCard, p104). */
  const creditText = it => /credit\s*card|\bcc\b/i.test(it.body || '') && !/debit\s*card/i.test(it.body || '');
  const pickAccount = (it, after, credit) => {
    if (!credit && it.card && !it.account_id && it.flag !== 'from' && it.type !== 'transfer' && /^\d{4,6}$/.test(String(it.last4 || '')) && !creditText(it)) return pickCard(it, after);
    const list = (App.opt.accounts || []).filter(a => a.active !== 0).sort((x, y) => (it.card ? (y.kind === 'card') - (x.kind === 'card') : (x.kind === 'card') - (y.kind === 'card')) || x.name.localeCompare(y.name));
    const from = !it.account_id && (it.type === 'transfer' || it.flag === 'from' || !it.last4);   // a card bill the card texted, money into PPF…: which account paid it
    const list0 = from ? (App.opt.accounts || []).filter(a => a.active !== 0 && a.kind !== 'card' && a.id !== it.to_account_id) : null;
    const d = App.bsheet({ title: from ? 'Which account paid it?' : 'Which ' + (it.card ? 'card' : 'account') + ' ends in ' + (it.last4 || '?') + '?', cls: 'qa sm-pick', focus: false, body:
      '<div class="ph-card ph-list">' + (list0 || list).map(a => '<button type="button" class="ph-row" data-acc="' + a.id + '"><span class="ic" style="--h:' + (a.kind === 'card' ? '#c0504f' : App.hue(a.name)) + '">' + App.ico(a.kind === 'card' ? 'card' : a.kind === 'cash' ? 'money' : 'bank') + '</span><span class="nm"><b>' + esc(a.name) + '</b><span>' + esc(a.last4 ? 'ends in ' + a.last4 : a.kind) + '</span></span></button>').join('') + '</div>' +
      (from ? '' : '<p class="sm-note">RuPeace remembers it. ' + (word(it) === 'text' ? 'Texts' : 'Payments') + ' ending ' + esc(it.last4 || '') + ' go here from now on.</p>') });
    tie(it, d);
    d.addEventListener('click', async e => {
      const r = e.target.closest('[data-acc]'); if (!r) return;
      const id = Number(r.dataset.acc), a = acct(id);
      if (it.last4 && !from && !(a && await keepOnCard(a, it))) { const L = links(); L[it.last4] = id; ls.set('rp.sms.links', L); saveLearn(); }
      if (!from && a && !a.last4 && it.last4 && /^\d{4}$/.test(it.last4)) { try { await App.api.put('/api/setup/accounts/' + id, { last4: it.last4 }); await App.loadOptions(); } catch (err) { /* the link above is enough */ } }
      it.account_id = id; it.flag = null;
      if (a && a.kind === 'card' && it.type === 'expense') it.card = true;
      smsUpdate(JSON.stringify(it));
      M.ctxSent = ''; pushContext();
      d.close2(); if (after) setTimeout(after, 220);
    });
  };
  /* accounts review (2A): digits picked for a credit card that has another number of its own are an add-on (or its new
     number): a card on it, so every phone in the family knows them. Else (no number yet, the same one) as before. */
  const keepOnCard = async (a, it, pid) => {
    const l4 = String(it.last4 || '').slice(-4), own = String(a.last4 || '').trim();
    if (a.kind !== 'card' || !/^\d{4}$/.test(own) || own === l4 || !/^\d{4}$/.test(l4)) return false;
    try { await App.api.post('/api/setup/debit_cards', { account_id: a.id, last4: l4, person_id: pid || null }); await App.loadOptions(); }
    catch (e) { if (!/already on this account/i.test(e.message || '')) return false; }
    resolveCard(it);
    return true;
  };
  /* p104: a debit card it hasn't seen: which bank account it is on, whose it is, and whether it replaces one (a
     renewal). It becomes a card on that account (Account › Accounts and cards › the account), so every phone knows it.
     "Card XX1234" with no word on its kind lists credit cards too; a credit card picked is remembered as before. */
  const pickCard = (it, after) => {
    const l4 = String(it.last4).slice(-4), me = App.me(), byName = (x, y) => x.name.localeCompare(y.name);
    const banks = (App.opt.accounts || []).filter(a => a.active !== 0 && (a.kind === 'bank' || a.kind === 'wallet')).sort(byName);
    const credits = /debit\s*card|\bpos\b|\batm\b/i.test(it.body || '') ? [] : (App.opt.accounts || []).filter(a => a.active !== 0 && a.kind === 'card').sort(byName);
    const people = (App.opt.people || []).filter(p => p.active !== 0);
    const bw = String(bank(it)).toLowerCase().replace(/[^a-z]/g, '').slice(0, 4);
    const named = bw.length >= 3 ? banks.filter(a => (a.name + ' ' + (a.provider || '')).toLowerCase().replace(/[^a-z ]/g, '').split(/\s+/).some(w => w.startsWith(bw))) : [];
    const S = { acc: named.length === 1 ? named[0].id : banks.length === 1 ? banks[0].id : null, who: null, rp: '', rpSet: false, busy: false };
    const isBank = () => banks.some(a => a.id === S.acc);
    const actives = () => dcards().filter(c => c.account_id === S.acc && !c.old);
    const guessRp = () => { if (S.rpSet) return; const m = actives().filter(c => S.who && c.person_id === S.who); S.rp = m.length === 1 ? m[0].id : ''; };
    const setAcc = id => { S.acc = id; const a = acct(id); S.who = (a && a.owner_id && people.some(p => p.id === a.owner_id) ? a.owner_id : me ? me.id : null); S.rpSet = false; guessRp(); };
    if (S.acc) setAcc(S.acc);
    const amt = it.amount != null ? App.inr(it.amount) : it.fx || '';
    const sub = a => { const own = String(a.last4 || '').trim(), cs = dcards().filter(c => c.account_id === a.id && !c.old);
      return a.kind === 'card' ? (own ? 'ends in ' + own : 'credit card') : [own ? 'ends in ' + own : '', cs.length ? 'debit ' + cs.map(c => '••' + c.last4).join(', ') : 'no debit cards yet'].filter(Boolean).join(' · '); };
    const row = a => '<button type="button" class="ph-row sm-acc' + (S.acc === a.id ? ' on' : '') + '" data-acc="' + a.id + '" aria-pressed="' + (S.acc === a.id) + '"><span class="ic" style="--h:' + (a.kind === 'card' ? '#c0504f' : App.hue(a.name)) + '">' + App.ico(a.kind === 'card' ? 'card' : a.kind === 'wallet' ? 'wallet' : 'bank') + '</span>' +
      '<span class="nm"><b>' + esc(a.name) + '</b><span>' + esc(sub(a)) + '</span></span>' + (S.acc === a.id ? '<i class="sm-ck" aria-hidden="true">✓</i>' : '') + '</button>';
    const chip = (k, v, label) => '<button type="button" class="pchip" data-' + k + '="' + esc(v) + '" aria-pressed="' + (String(S[k === 'who' ? 'who' : 'rp']) === String(v)) + '"><span>' + esc(label) + '</span></button>';
    const d = App.bsheet({ title: 'Debit card ••' + l4 + ': which account?', cls: 'qa sm-pick', focus: false, body: '<div data-pc></div>' });
    tie(it, d);
    const host = d.querySelector('[data-pc]');
    const draw = () => {
      const a = acct(S.acc), rs = isBank() ? actives() : [];
      host.innerHTML = '<p class="sm-note">From ' + esc(bank(it)) + '’s ' + word(it) + ': ' + esc(amt) + (it.type === 'income' ? ' back' : ' spent') + ' on card ••' + esc(l4) + (it.payee ? ' at ' + esc(it.payee) : '') + '.</p>' +
        (banks.length ? '<div class="ph-card ph-list">' + banks.map(row).join('') + '</div>' : '<p class="sm-note">No bank accounts yet. Add one in Account › Accounts and cards.</p>') +
        (credits.length ? '<div class="qa-cap sm-cap">Or a credit card</div><div class="ph-card ph-list">' + credits.map(row).join('') + '</div>' : '') +
        (isBank() ? '<div class="qa-cap sm-cap">Whose card</div><div class="ph-wrap">' + people.map(p => chip('who', p.id, p.name)).join('') + '</div>' +
          (rs.length ? '<div class="qa-cap sm-cap">A new card for an old one?</div><div class="ph-wrap">' + chip('rp', '', 'No, an extra card') + rs.map(c => chip('rp', c.id, 'Replaces ••' + c.last4)).join('') + '</div>' : '') : '') +
        '<div class="qa-err" role="alert" data-err></div>' +
        '<button type="button" class="btn primary co-btn" data-go' + (a ? '' : ' disabled') + '>' + esc(!a ? 'Pick the account' : a.kind === 'card' ? 'It’s ' + a.name : 'Add ••' + l4 + ' to ' + a.name) + '</button>' +
        '<p class="sm-note">' + (a && a.kind === 'card' ? 'RuPeace remembers it. Texts ending ' + esc(l4) + ' go to this card from now on.' : 'Every phone in the family learns it. You can change it in Account › Accounts and cards.') +
        (!credits.length ? ' Credit card instead? <button type="button" class="sm-lnk" data-credit>Pick a credit card</button>' : '') + '</p>';
    };
    draw();
    host.addEventListener('click', async e => {
      if (S.busy) return;
      const ac = e.target.closest('[data-acc]'); if (ac) { setAcc(Number(ac.dataset.acc)); return draw(); }
      const w = e.target.closest('[data-who]'); if (w) { S.who = Number(w.dataset.who); guessRp(); return draw(); }
      const rp = e.target.closest('[data-rp]'); if (rp) { S.rp = rp.dataset.rp ? Number(rp.dataset.rp) : ''; S.rpSet = true; return draw(); }
      if (e.target.closest('[data-credit]')) { d.close2(); setTimeout(() => pickAccount(it, after, true), 220); return; }
      if (!e.target.closest('[data-go]')) return;
      const a = acct(S.acc); if (!a) return;
      if (a.kind === 'card') {                                          // a credit card after all: an add-on on it, or remembered as before
        if (!(await keepOnCard(a, it, S.who))) { const L = links(); L[it.last4] = a.id; ls.set('rp.sms.links', L); saveLearn(); }
        if (!a.last4 && /^\d{4}$/.test(String(it.last4))) { try { await App.api.put('/api/setup/accounts/' + a.id, { last4: it.last4 }); await App.loadOptions(); } catch (err) { /* the link is enough */ } }
        it.account_id = a.id; it.flag = null; smsUpdate(JSON.stringify(it));
      } else {
        S.busy = true; host.querySelector('[data-go]').disabled = true;
        try { await App.api.post('/api/setup/debit_cards', { account_id: a.id, last4: l4, person_id: S.who || null, replaces: S.rp || null }); await App.loadOptions(); }
        catch (err) { S.busy = false; draw(); host.querySelector('[data-err]').textContent = err.message || 'Couldn’t add the card'; return; }
        resolveCard(it); if (!it.account_id) { it.account_id = a.id; it.flag = null; }
        smsUpdate(JSON.stringify(it));
        M.Q.forEach(x => { if (x !== it && x.state === 'new' && !x.account_id) { resolveCard(x); if (x.account_id) smsUpdate(JSON.stringify(x)); } });   // its other texts waiting
        App.toast('••' + l4 + ' is now a debit card on ' + a.name);
      }
      M.ctxSent = ''; pushContext();
      d.close2(); if (after) setTimeout(after, 220);
    });
  };

  /* Couldn't read: add it yourself, send it (numbers and names hidden) so the rules learn it, or let it go */
  const unreadSheet = parent => {
    if (parent) parent.close2();
    const u = unread();
    const d = App.bsheet({ title: 'Couldn’t read', cls: 'qa sm-sheet', focus: false, body:
      '<p class="sm-note">These look like bank ' + (u.every(x => word(x) === 'text') ? 'texts' : u.some(x => word(x) === 'text') ? 'messages' : 'emails') + ', but RuPeace couldn’t tell the amount or whether money went out or came in.</p>' +
      u.map(it => '<div class="sm-card" data-key="' + esc(it.key) + '"><div class="sm-raw2">' + esc(it.body || '') + '</div><div class="sm-when2">' + esc(it.sender || '') + '</div>' +
        '<div class="sm-btns"><button type="button" class="y" data-self>Add it myself</button>' + (keeper(it.key) ? '' : '<button type="button" data-send>Send to learn</button>') + '<button type="button" class="sk" data-drop>Ignore</button></div></div>').join('') });
    d.addEventListener('click', e => {
      const cd = e.target.closest('[data-key]'), it = cd && u.find(x => x.key === cd.dataset.key); if (!it) return;
      if (e.target.closest('[data-self]')) { smsMark(JSON.stringify([it.key]), 'ignored', 'self'); d.close2(); setTimeout(() => App.quickAdd({ preset: { date: it.date }, extra: { source: srcOf(it) } }), 230); }
      else if (e.target.closest('[data-send]')) {
        const masked = App.maskText(it.body);                            // only the pattern: numbers and names hidden (core/sms-mask.js)
        location.href = 'mailto:app.rupeace@gmail.com?subject=' + encodeURIComponent('A bank text RuPeace could not read (' + RuSender(it.sender) + ')') + '&body=' + encodeURIComponent(masked);
        smsMark(JSON.stringify([it.key]), 'ignored', 'learn'); cd.remove();
      } else if (e.target.closest('[data-drop]')) { smsMark(JSON.stringify([it.key]), 'ignored', 'drop'); cd.remove(); }
    });
  };
  const RuSender = s => String(s || '').replace(/^[A-Z0-9]{2}-/i, '').replace(/-[A-Z]$/i, '');

  /* a notification's Change / Pick the card / tap */
  const takeOpen = () => {
    let o; try { o = JSON.parse(A().smsTakeOpen() || 'null'); } catch (e) { o = null; }
    if (!o || !o.key) return;
    read();
    const it = M.Q.find(x => x.key === o.key);
    // what was open for a text, or only showed something, makes way (a form of your own with things typed in stays)
    const was = [M.clear(), App.clearSheets()].some(Boolean), sheet = was ? { close2() {} } : null;   // sheet: the next one waits till they are gone
    const later = fn => (was ? setTimeout(fn, 230) : fn());
    if (!it || it.state !== 'new') return waiting().length || unread().length ? later(review) : App.toast('Nothing waiting', 'info');   // dealt with already
    if (o.mode === 'recurring') toRecurring(it, sheet);
    else if (o.mode === 'fx') addForeign(it, sheet);
    else if (o.mode === 'change') change(it, sheet);
    else if (o.mode === 'bkcancel') loadBuys(true).then(() => cancelBoth(it, null));
    else if (o.mode === 'bkkeep') loadBuys(true).then(() => keepBoth(it, null, null));
    else if (o.mode === 'pick') later(() => pickAccount(it, () => review()));
    else later(review);
  };
  window.RuPeaceSmsOpen = () => {                                // after the lock, never under or over it
    const go = () => { if (App.opt && !document.querySelector('.hx')) takeOpen(); };
    if (App.whenUnlocked) App.whenUnlocked(go, true); else go();
  };
  /* a text came, or its notification's button was pressed */
  const changed = async () => {
    if (!App.opt || document.querySelector('.hx')) return;
    M.tidy();                                                    // its form goes before it is saved: never twice
    const n = await saveApproved();
    if (n) { App.toast(n + ' added from bank messages'); App.refresh(); } else M.paintStrip();
  };
  window.RuPeaceSmsChanged = () => (document.querySelector('.hx') && App.whenUnlocked ? App.whenUnlocked(changed) : changed());   // the app lock is up: once it is open


  Object.assign(M, { bank, change, note, review, takeOpen });
})();
