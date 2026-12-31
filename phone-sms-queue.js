/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: Bank messages, the queue: saving what was approved (in a notification or the review list) as entries,
   money back on a purchase, shared-trip settle-ups. Part of Bank messages (they share M = App.pm). */
(function () {
  const M = App.pm;
  const { esc, A, smsMark, smsUpdate, more, ls, noAcct, acct, resolveCard, cardWay, holderOf, pkey, tup, step, guessOf, learnt, forPick, forOf,
    evOf, saveLearn, wAsk, word, srcOf, fromOf, state } = M;

  /* ---------- the queue: save what was approved, keep what waits ---------- */
  /* "already added" (match.kind dup, from the phone's reader): one hand-typed row answers one text, the earliest one, on
     the same day and the same way round (in or out); a row a text added never answers another text (older readers still send those). */
  const oneDup = q => {
    if (!M.ctxLast || !M.ctxLast.recent) return q;                       // not known yet: as the reader said
    const rec = new Map(((M.ctxLast && M.ctxLast.recent) || []).map(r => [String(r.id), r])), used = new Set();
    q.filter(it => it.match && it.match.kind === 'dup' && it.state !== 'merged').sort((a, b) => (Number(a.ts) || 0) - (Number(b.ts) || 0)).forEach(it => {
      const r = rec.get(String(it.match.id)), k = String(it.match.id);
      if (!r || r.date !== it.date || used.has(k) || ('in' in r && !!r.in !== (it.dir === 'in'))) {   // the other way round (a friend pays back their half): not the same payment
        delete it.match; return; }
      used.add(k);
    });
    return q;
  };
  /* what other places hold (M.MORE) waits with the texts, newest first. ask: the message this one may be the same payment as (the
     card then asks); held: it stands in that question, so not on its own. Both are worked out afresh each time */
  const withMore = q => {
    q.forEach(it => { delete it.ask; delete it.held; delete it.both; });
    const l = more(); if (!l.length) return q;
    const texts = state().on ? q : q.filter(it => !/^(new|approved|unread)$/.test(it.state));   // texts switched off: what they left waiting stays out, as before
    return l.reduce((a, s) => { try { return a.concat(s.items(texts)); } catch (e) { if (App.applog) App.applog.log('textq', { x: e && e.message }); return a; } }, texts)   // one that breaks never takes the texts with it
      .sort((a, b) => (Number(b.ts) || 0) - (Number(a.ts) || 0));
  };
  /* Texts turned off for one bank (App.alerts): one of its texts that still came in is left out here, and marked (off), so that it
     never answers for another message of the same payment */
  const kept = q => {
    let no = []; try { no = App.alerts && App.alerts.leave && state().on ? App.alerts.leave(q) : []; } catch (e) { no = []; }
    if (no.length) { smsMark(JSON.stringify(no.map(it => it.key)), 'ignored', 'bankoff'); no.forEach(it => { it.state = 'ignored'; it.off = 1; smsUpdate(JSON.stringify(it)); }); }
    return q.filter(it => !it.off);
  };
  /* what came by a push for another place (what: its word, not a text's): the phone holds it for its notification, its own place takes it over */
  const handed = q => more().forEach(s => { const l = q.filter(it => it.what && s.mine(it.key)); if (l.length && s.take) try { s.take(l); } catch (e) { if (App.applog) App.applog.log('textq', { x: e && e.message }); } });
  const read = () => { try { const r = A() && A().smsQueue ? JSON.parse(A().smsQueue()) : { queue: [] }; const all = r.queue || []; handed(all); M.Q = oneDup(withMore(kept(all.filter(it => !it.what).map(resolveCard)))); const sk = JSON.parse(r.skip || '[]'); if (sk.length) ls.set('rp.sms.skipPayees', Array.from(new Set(ls.get('rp.sms.skipPayees', []).concat(sk)))); } catch (e) { M.Q = []; if (App.applog && A() && A().smsQueue) App.applog.log('textq', { x: e && e.message }); } return M.Q; };
  const waiting = () => M.Q.filter(it => it.state === 'new' && !it.held);
  const unread = () => M.Q.filter(it => it.state === 'unread');
  const method = it => { const a = acct(it.account_id), b = String(it.body || '').toLowerCase();
    return it.card_id ? cardWay(it) : /^(wspend|wback)$/.test(it.wkind || '') ? 'UPI' : a && a.kind === 'card' ? 'Credit card' : /\b(chq|cheque|clg)\b/.test(b) ? 'Cheque' : /\bupi\b|vpa/.test(b) ? 'UPI' : /neft|imps|rtgs/.test(b) ? 'Bank transfer' : /\b(nach|ecs|e-?mandate|auto-?debit)\b/.test(b) ? 'Auto-debit' : /debit card|\bpos\b/.test(b) ? 'Debit card' : /atm|cash w/.test(b) ? 'Cash' : 'Other'; };
  const bodyOf = (it, o) => {
    const t = (o && o.type) || it.type, me = App.me();
    const rid = id => (Number(id) < 0 && App.sync && App.sync.realId ? App.sync.realId('accounts', Number(id)) : id);   // an account added offline since (p106: a new wallet)
    const b = { date: it.date, type: t, amount: it.amount, account_id: rid(it.account_id) || null, description: (it.note != null && it.note !== '' ? String(it.note) : it.payee) || '', person_id: holderOf(it) || (me ? me.id : null), source: fromOf(it) };
    if (it.card_id) b.card_id = it.card_id;                           // p104: the server keeps it only on that card's own account
    if (t === 'transfer') b.to_account_id = rid(it.to_account_id) || null; else { b.category_id = it.category_id || null; if (t !== 'income') b.method = method(it); }
    if (t === 'savings') b.savings_id = it.savings_id || null;
    if (t === 'expense' && Number(it.amount) > 0 && !isBack(it)) { b.for_id = it.for_id != null ? (Number(it.for_id) || null) : forOf(it); const ev = App.smsEvent ? App.smsEvent.of(it, M, () => evOf(it, b.category_id)) : evOf(it, b.category_id); b.event_id = ev ? ev.id : null; if (ev && Number(ev.for_id) > 0 && it.for_id == null) b.for_id = Number(ev.for_id); if (ev && App.trip && App.trip.of(ev)) b.split = JSON.stringify({ by: 'us', t: Number(it.amount) }); }   // p97; p98: an event for someone makes it theirs, unless a face was tapped in the notification
    return Object.assign(b, o || {});
  };
  const learn = (it, b) => {
    const k = pkey(it.payee); if (!k || !b) return;
    if (App.smsEvent) App.smsEvent.learn(it, b, () => evOf(it, b.category_id), k);   // taken off the event in the notification
    const L = learnt(), nv = step(guessOf(L[k], M.fam[k]), tup(b)); delete L[k]; L[k] = nv; ls.set('rp.sms.learn', L);   // newest last (the Sheet keeps the newest 600)
    if (b.type === 'expense' && Number(b.amount) > 0) forPick(k, b.for_id);   // p97: who it was for
    saveLearn();
  };
  /* p94: money back on a purchase. A text saying refund or reversal (not cashback) is a refund: RuPeace looks for the
     purchase it came back on (the same card or account, before the text, with that much still not refunded, the shop's
     name in its note first) and saves it as a refund on it. A reversal of the same amount a few days after a payment is
     that payment failing: Cancel both, or Keep both. Cashback stays income. */
  const TAXREF = /(income ?tax|\bcbdt\b|\bcpc\b|\btds\b|\bitr\b|\bgst\b).{0,40}refund|refund.{0,40}(income ?tax|\bcbdt\b|\bitr\b)/i;   // a tax refund is income (SmsParser TAXREF)
  const isBack = it => it.type === 'income' && !it.kind && !it.plain && /\b(refund(ed)?|revers(al|ed)|chargeback)\b/i.test(it.body || '') && !/cash ?back/i.test(it.body || '') && !TAXREF.test(String(it.body || '').replace(/\s+/g, ' '));
  let buysAt = 0;   // recent purchases (4 months), for matching
  const loadBuys = async force => {
    if (M.BUYS && !force && Date.now() - buysAt < 60000) return M.BUYS;
    const to = App.today(), from = App.addMonths(to.slice(0, 7), -3) + '-01';
    try { const r = await App.api.get('/api/ledger?' + App.qs({ from, to })); M.BUYS = (r.entries || []).filter(e => e.type === 'expense' && e.status === 'done' && Number(e.amount) > 0); buysAt = Date.now(); }
    catch (e) { M.BUYS = M.BUYS || []; }
    return M.BUYS;
  };
  const leftOn = p => Math.round((Number(p.amount) - (Number(p.refunded) || 0)) * 100) / 100;
  const daysApart = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  const buyFor = it => {
    if (!isBack(it) || !M.BUYS) return { best: null, n: 0, failed: null };
    const pk = pkey(it.payee);
    const list = M.BUYS.filter(p => (!it.account_id || Number(p.account_id) === Number(it.account_id)) && p.date <= it.date && daysApart(p.date, it.date) <= 120 && leftOn(p) >= it.amount - 0.005)
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id));
    // picked in Transaction alerts (or Keep both): that one, as long as that much is still not refunded on it
    const own = it.buy ? M.BUYS.find(p => Number(p.id) === Number(it.buy) && leftOn(p) >= it.amount - 0.005) : null;
    if (own) return { best: own, n: list.length, failed: null, failedText: null };
    // the same amount back within a week, on a "reversal": the payment failed
    const failed = /revers/i.test(it.body || '') ? list.find(p => Math.abs(p.amount - it.amount) < 0.005 && daysApart(p.date, it.date) <= 7 && !(p.refunded > 0)) || null : null;
    const shop = pk.length >= 3 ? list.filter(p => { const d = pkey(p.description); return d && (d.indexOf(pk) >= 0 || pk.indexOf(d) >= 0); }) : [];
    const same = list.filter(p => Math.abs(leftOn(p) - it.amount) < 0.005);
    const best = shop.length === 1 ? shop[0] : shop.length > 1 ? (shop.find(p => Math.abs(leftOn(p) - it.amount) < 0.005) || null) : same.length === 1 ? same[0] : list.length === 1 ? list[0] : null;
    // or the debit text of that payment is still waiting here, not added yet
    const failedText = !failed && /revers/i.test(it.body || '') ? M.Q.find(x => x.state === 'new' && x.key !== it.key && x.type === 'expense' && !x.kind && Math.abs(x.amount - it.amount) < 0.005 &&
      (!it.account_id || Number(x.account_id) === Number(it.account_id)) && x.date <= it.date && daysApart(x.date, it.date) <= 7) || null : null;
    return { best, n: list.length, failed, failedText };
  };
  const backBody = (it, p) => {
    const me = App.me();
    return { date: it.date, type: 'expense', amount: -it.amount, category_id: p.category_id, account_id: it.account_id || p.account_id || null, method: it.card_id ? cardWay(it) : it.account_id && Number(p.account_id) !== Number(it.account_id) ? method(it) : p.method || method(it),   // back into another account than it was paid from: that account's way
      person_id: p.person_id || holderOf(it) || (me ? me.id : null), for_id: p.for_id || null, event_id: p.event_id || null, description: it.payee ? it.payee + ' refund' : 'Refund · ' + (p.description || p.category || ''),
      refund_of: p.id, source: fromOf(it), card_id: it.card_id || null };
  };
  const pName = p => (String(p.description || '').trim() || p.category || 'a purchase');
  const pDay = App.dm;                                               // '5 Mar'
  /* the refund form, opened from a text: MATCHED to the purchase it found (tap to pick another), or asking which */
  const backForm = (it, sheet, p) => {
    if (sheet) sheet.close2();
    const a = acct(it.account_id), me = App.me();
    const text = 'From ' + esc(M.bank(it)) + '’s ' + word(it) + ' on ' + esc(pDay(it.date)) + ': <b>' + esc(App.inr(it.amount)) + ' back' + (it.payee ? ' from ' + esc(it.payee) : '') + '</b>. ' +
      (p ? 'Matched to the purchase it came from. Tap it to pick another.' : 'Which purchase was it? Pick it below and it comes off that category.');
    const preset = { date: it.date, account_id: it.account_id || null, method: method(it), person_id: holderOf(it) || (a && a.owner_id) || (me ? me.id : null) };
    if (p) Object.assign(preset, { account_id: it.account_id || p.account_id || null });
    setTimeout(() => M.tie(it, App.quickAdd({ refund: true, of: p || null, matched: !!p, amount: it.amount, desc: it.payee ? it.payee + ' refund' : '', preset, extra: smsExtra(it), note: M.note(text),
      onSaved: () => { smsMark(JSON.stringify([it.key]), 'done'); it.state = 'done'; M.BUYS = null; M.paintStrip(); } })), sheet ? 230 : 0);
  };
  const smsExtra = it => (it.card_id ? { source: fromOf(it), card_id: it.card_id } : { source: fromOf(it) });   // p104: the card goes with it (kept while its account is)
  const special = it => it.kind === 'mandate' || it.kind === 'fx';      // an autopay set up, a spend in foreign money: each opens its form (p93)
  const ready = it => special(it) || wAsk(it) || it.ask || (it.trip && !tripOf(it)) ? false : isBack(it) ? !!buyFor(it).best : it.type === 'transfer' ? !!it.account_id && !!it.to_account_id : !!it.account_id && !!it.category_id;
  const isRec = it => it.match && it.match.kind === 'rec', isDup = it => it.match && it.match.kind === 'dup';
  /* one text into RuPeace: confirm its matching recurring row, or a new entry */
  const addOne = async it => {
    if (it.trip) {                                                        // answered "Yes, settle-up"
      if (!TRIPS) await loadTrips(); const x = tripOf(it);
      if (!x) { delete it.trip; smsUpdate(JSON.stringify(it)); throw new Error('That is no longer owed. Look at it once more.'); }
      await settleOne(it, x); await loadTrips().catch(() => {}); M.BALS = null; return;
    }
    if (isRec(it)) {
      const id = it.match.id;
      try {
        const ch = {}; if (Math.abs(Number(it.match.amount) - it.amount) > 0.004) ch.amount = it.amount; if (it.date && it.date !== it.match.date) ch.date = it.date;
        if (it.account_id && noAcct.has(id)) { ch.account_id = it.account_id; ch.method = method(it); }   // a Bomb's row had no account: the text says which one paid
        if (it.card_id) ch.card_id = it.card_id;                          // p104: kept only if the row is on that card's account, paid by debit card
        // what was picked in the notification before ✓ Add: the category (a row of the same type only: a loan's or a savings
        // place's row keeps its own), who it was for and the note
        const ex = ((M.ctxLast && M.ctxLast.expect) || []).find(x => Number(x.id) === Number(id)), same = !!ex && ex.type === it.type;
        if (it.via === 'card' && it.category_id && same) ch.category_id = it.category_id;
        if (it.for_id != null && same && it.type === 'expense') ch.for_id = Number(it.for_id) || null;
        if (it.note != null && it.note !== '') ch.description = String(it.note);
        if (Object.keys(ch).length) await App.api.put('/api/ledger/' + id, ch);
        await App.api.post('/api/ledger/' + id + '/confirm', { source: fromOf(it) });
      } catch (e) { if (!/already confirmed/i.test(e.message || '')) throw e; }   // confirmed already: the text was the same payment
    } else if (isBack(it)) {
      const p = buyFor(it).best;
      if (!p) throw new Error('Which purchase was it?');                 // stays in From messages to pick
      await App.api.post('/api/ledger', backBody(it, p)); M.BUYS = null;
    } else {
      const b = bodyOf(it), r = await App.api.post('/api/ledger', b); learn(it, b);
      if (b.split && App.trip) await App.trip.others(r && r.row && r.row.id, b, M.EVS.find(e => e.id === b.event_id));   // p99: the others' part of a shared-trip spend
    }
    smsMark(JSON.stringify([it.key]), 'done'); it.state = 'done'; M.BALS = null;   // p106: balances changed
  };
  /* p99: money in or out during a shared trip (or up to 2 months after it) that fits what someone owes: a settle-up? */
  let TRIPS = null;
  const loadTrips = async () => {
    const evs = M.EVS.filter(e => App.trip && App.trip.of(e)); if (!evs.length) { TRIPS = []; return; }
    const from = evs.map(e => e.start_date).sort()[0];
    const r = await App.api.get('/api/ledger?' + App.qs({ from: App.addMonths(from.slice(0, 7), -2) + '-01', to: App.today() < from ? from : App.today() })).catch(() => null);
    if (!r || !Array.isArray(r.entries)) { if (!TRIPS) TRIPS = []; return; }   // could not read them: what was known stays, never "nothing is owed"
    const ents = r.entries;
    TRIPS = evs.map(ev => ({ ev, plan: App.trip.settle(App.trip.balances(ev, ents).net) }));
  };
  const tripTill = ev => App.addMonths(String(ev.end_date || ev.closed || App.today()).slice(0, 7), 2) + '-28';
  /* what is still owed to or by us on each shared trip, for the Android part: its notification asks the same question
     (SmsParser.settle, SmsCard; owner 2026-12-23) */
  const tripLines = () => (TRIPS || []).flatMap(x => x.plan.filter(p => p.t === 'us' || p.f === 'us').map(p => { const inn = p.t === 'us', k = inn ? p.f : p.t;
    return { e: x.ev.id, ev: x.ev.name, k, who: App.trip.nameOf(x.ev, k), a: p.a, in: inn ? 1 : 0, from: x.ev.start_date, to: tripTill(x.ev) }; }));
  /* "Yes, settle-up" tapped in the notification: still owed as it was then? (null: asked again in From messages) */
  const tripSet = (it, a) => { const s = a || it.set || {}, inn = it.type === 'income', x = (TRIPS || []).find(t => Number(t.ev.id) === Number(s.e));
    const p = x && x.plan.find(q => (inn ? q.t === 'us' && String(q.f) === String(s.k) : q.f === 'us' && String(q.t) === String(s.k)) && Number(it.amount) <= q.a + 1);
    return p ? { ev: x.ev, k: inn ? p.f : p.t, a: p.a, toUs: inn } : null; };
  const tripOf = it => (it.trip ? tripSet(it, it.trip) : null);          // "Yes, settle-up" in Transaction alerts: it waits in Ready as one
  const tripAsk = (it, exact) => {
    if (tripOf(it)) return null;
    if (it.noset || !TRIPS || !TRIPS.length || !it.account_id || isBack(it) || it.kind) return null;
    const inn = it.type === 'income', out = it.type === 'expense' && Number(it.amount) > 0; if (!inn && !out) return null;
    const near = x => it.date >= x.ev.start_date && it.date <= tripTill(x.ev);
    const all = []; TRIPS.filter(near).forEach(x => x.plan.forEach(p => { if (inn ? p.t === 'us' : p.f === 'us') all.push({ ev: x.ev, k: inn ? p.f : p.t, a: p.a, toUs: inn }); }));
    return all.find(x => Math.abs(x.a - Number(it.amount)) <= 1) || (!exact && inn && all.length === 1 && Number(it.amount) <= all[0].a + 1 ? all[0] : null);
  };
  const settleOne = async (it, x) => {
    const me = App.me();
    await App.api.post('/api/ledger', { date: it.date, type: 'transfer', amount: Number(it.amount), description: 'Settle-up · ' + App.trip.nameOf(x.ev, x.k), person_id: me ? me.id : null, method: '', category_id: null,
      account_id: x.toUs ? null : it.account_id, to_account_id: x.toUs ? it.account_id : null, event_id: x.ev.id, split: JSON.stringify({ set: x.k }), source: fromOf(it) });
    smsMark(JSON.stringify([it.key]), 'done'); it.state = 'done';
  };
  let saving = false;
  const saveApproved = async () => {
    if (saving) return 0; saving = true;
    let n = 0;
    try {
      if (M.Q.some(x => x.state === 'approved' && isBack(x))) await loadBuys(true);
      if (M.EVS.some(e => App.trip && App.trip.of(e)) && M.Q.some(x => x.state === 'approved')) await loadTrips().catch(() => {});   // p99
      for (const it of M.Q.filter(x => x.state === 'approved')) {
        if (it.settle) {                                                  // answered in the notification
          const x = tripSet(it);
          try { if (!x) throw new Error('no longer owed'); await settleOne(it, x); n++; await loadTrips().catch(() => {}); }
          catch (e) { it.state = 'new'; delete it.settle; delete it.set; smsUpdate(JSON.stringify(it)); if (App.applog) App.applog.log('textsave', { code: App.applog.code(it.key), x: (e && e.message) || '' }); }
          continue;
        }
        if (tripAsk(it, true)) { it.state = 'new'; smsUpdate(JSON.stringify(it)); continue; }   // a settle-up? asked in From messages
        try { await addOne(it); n++; }
        catch (e) { it.state = 'new'; smsUpdate(JSON.stringify(it)); if (App.applog) App.applog.log('textsave', { code: App.applog.code(it.key), x: (e && e.message) || '' }); }   // something missing (a category): back to the list to fix
      }
    } finally { saving = false; }
    return n;
  };

  /* a payment that failed and came back (p94): Keep both (the spend stays, the money back is a refund on it), or Cancel
     both (the spend goes, or both texts when it was never added). From the review list or a notification's buttons. */
  const keepBoth = async (it, sheet, after) => {
    const m = buyFor(it);
    try {
      let p = m.failed;
      if (!p && m.failedText) { const deb = m.failedText; if (!ready(deb)) return M.change(deb, sheet); p = (await App.api.post('/api/ledger', bodyOf(deb))).row; learn(deb, bodyOf(deb)); smsMark(JSON.stringify([deb.key]), 'done'); }
      if (!p) return backForm(it, sheet, null);
      await App.api.post('/api/ledger', backBody(it, p)); smsMark(JSON.stringify([it.key]), 'done'); it.state = 'done';
      App.toast('Both kept'); await loadBuys(true); if (after) after(); M.paintStrip(); App.refresh();
    } catch (err) { App.fail(err); }
  };
  const cancelBoth = async (it, after) => {
    const m = buyFor(it), p = m.failed;
    if (!p && m.failedText) { smsMark(JSON.stringify([it.key, m.failedText.key]), 'ignored', 'both'); App.toast('Both left out'); if (after) after(); M.paintStrip(); return; }
    if (!p) return backForm(it, null, null);
    if (!(await App.confirm(pName(p) + ' · ' + App.inr(p.amount) + ' on ' + pDay(p.date) + ' will be removed, and this ' + word(it) + ' left out.', { okLabel: 'Cancel both', cancelLabel: 'Not now', danger: true, title: 'The payment failed?' }))) return;
    try { await App.api.del('/api/ledger/' + p.id); smsMark(JSON.stringify([it.key]), 'done'); it.state = 'done'; App.toast('Payment and refund cancelled'); await loadBuys(true); if (after) after(); M.paintStrip(); App.refresh(); } catch (err) { App.fail(err); }
  };


  Object.assign(M, { addOne, backForm, bodyOf, buyFor, cancelBoth, isBack, isDup, isRec, keepBoth, learn, leftOn,
    loadBuys, loadTrips, method, pDay, pName, read, ready, saveApproved, settleOne, smsExtra, special, tripAsk, tripLines, tripOf,
    unread, waiting });
})();
