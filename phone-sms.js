/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: Bank messages (app 2.1; approved preview previews/sms-all.html).
   The Android part (SmsReceiver / SmsParser / SmsNotify) reads bank texts into a queue on the phone and shows a
   notification per payment with two icons (type, category) and Add · Change · Not a spend. This file:
   - tells the Android part what to guess with (accounts and their digits, categories and their icons drawn here, the
     family's own past picks, the reading rules from sms-rules.json on the RuPeace site),
   - saves the texts approved from a notification as entries (source 'sms'), and learns from what is picked,
   - shows what is still waiting: the From messages strip on Home and the review list, plus "Couldn't read",
   - the Account page's Bank messages switch, and the bank's last balance for the month close-off.
   Texts never leave the phone; only confirmed entries reach the family's Sheet.
   In parts, loaded in this order (core/index.html): phone-sms.js (this: shared helpers, what the Android part guesses
   with), phone-sms-wallets.js, phone-sms-queue.js, phone-sms-row.js, phone-sms-tabs.js, phone-sms-review.js, phone-sms-home.js (App.sms). They share
   M = App.pm: values that change (the queue Q, balances, events…) and the parts the later files take. */
(function () {
  /* shared by the Bank messages files: values that change, then (Object.assign at the end of each file) their parts */
  const M = App.pm = {
    Q: [],                          // the texts the Android part keeps (read())
    BALS: null, balsAt: 0,          // accounts' balances today, and when they were got (p106 wallets)
    BUYS: null,                     // recent purchases (4 months), for matching money back
    evsRead: false,                 // the events were read at least once
    EVS: [],                        // events on or ahead
    ctxSent: '', ctxLast: null,     // the context last sent to the Android part; the newest one, for oneDup
    fam: {},                        // the family's picks per shop (loadFamily)
    MORE: [],                       // other places payments are read from
  };
  const esc = App.esc;
  const A = () => window.RuPeaceAndroid;
  /* M.MORE: another place payments are read from, beside the texts (it plugs itself in; this knows nothing about it). It holds its own
     messages, in the shape of a text's (key, ts, date, amount, dir, type, account_id, state…; what: its word, "email"):
       on()             its messages count now
       items(texts)     all it holds. It finds which are the same payment as a text and counts it once (state 'merged'); where it
                        can't tell, .ask on the one that waits = the other's key; two that both wait: .held on the second one;
                        .both on one that a text and one of its own messages both tell of
       mine(key) · mark(keys, state) · update(it)     as the Android part does for texts
       same(a, b) · two(a, b)                         the person's answer
       take(items)      what the phone holds of its own, for a notification: new, or done something with there
       look()           anything new? resolves true when there is */
  const more = () => M.MORE.filter(s => { try { return s.on(); } catch (e) { return false; } }), keeper = key => M.MORE.find(s => s.mine(key));
  const smsMark = (keys, state, why) => { const l = JSON.parse(keys), own = l.filter(k => !keeper(k)); M.MORE.forEach(s => { const m = l.filter(s.mine); if (m.length) s.mark(m, state); }); if (own.length) textMark(JSON.stringify(own), state, why); };
  const smsUpdate = json => { const it = JSON.parse(json), s = keeper(it.key); if (s) s.update(it); else A().smsUpdate(json); };
  const word = it => (it && it.what) || 'text', srcOf = it => { const s = it && keeper(it.key); return (s && s.src) || 'sms'; }, fromOf = it => (it && it.both ? 'both' : srcOf(it));   // what its entry says it came from (core/phone-source.js)
  const wasRead = e => /^(sms|mail|both)$/.test(e.source);
  /** '1 text', '2 emails', and '3 messages' when it is some of each */
  const howMany = l => { const w = l.every(x => word(x) === word(l[0])) ? word(l[0]) : 'message'; return l.length + ' ' + w + (l.length > 1 ? 's' : ''); };
  const textMark = (keys, state, why) => { if (App.applog) App.applog.texts(keys, state, why); A().smsMark(keys, state); };   // every change of a text's state goes in the app log (by short code)
  const ls = { get: App.jget, set: App.jset };
  const state = () => { try { return JSON.parse(A().smsState()); } catch (e) { return { available: false }; } };
  const available = () => !!(A() && A().smsState && state().available);
  const noAcct = new Set();                                          // waiting Bomb rows without an account (pushContext fills it)
  const MSG = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/></svg>';
  const REC = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9a8 8 0 0 1 14.3-3.5M20 4v5h-5M20 15a8 8 0 0 1-14.3 3.5M4 20v-5h5"/></svg>';   // the small ↻ for a recurring payment
  const TYPES = { expense: ['#dd7272', '<path d="M7 17 17 7M9 7h8v8"/>', 'Expense'], income: ['#3fb58a', '<path d="M17 7 7 17M15 17H7V9"/>', 'Income'],
    transfer: ['#6a8fe0', '<path d="M4 9h14l-3.5-3.5M20 15H6l3.5 3.5"/>', 'Transfer'], savings: ['#9a7fd8', null, 'Savings'] };
  const typePath = t => TYPES[t][1] || App.icoPath('piggy');
  const catIco = it => {
    if (it.type === 'transfer') { const a = acct(it.to_account_id), w = (a && a.kind === 'wallet') || (!a && /^(load|wcredit)$/.test(it.wkind || '')); return '<span class="sm-i" style="--c:' + (w ? '#2b8a9a' : '#4e7fd1') + '">' + App.ico(a && a.kind === 'card' ? 'card' : w ? 'wallet' : 'bank', w ? '#2b8a9a' : '#4e7fd1') + '</span>'; }
    const c = cat(it.category_id), name = c ? c.name : it.cat || '', k = c ? App.iconKey(c.name, c.type) : 'dot', h = c ? App.hue(c.name) : '#8c959c';
    return '<span class="sm-i" style="--c:' + h + '" title="' + esc(name) + '">' + (c ? App.iconFor(c.name, c.type) : App.ico(k, h)) + '</span>';
  };
  const acct = id => (App.opt && App.opt.accounts || []).find(a => a.id === Number(id)) || null;
  const cat = id => (App.opt && App.opt.categories || []).find(c => c.id === Number(id)) || null;
  /* p104: debit cards (Account › Accounts and cards › a bank account), shared by the whole family. A text naming a card's
     digits (an old card's too) is that card's account, paid by debit card, with the card's holder as By. The full 4
     digits beat a 3-digit ending, a card in use beats an old one, and a text with the account's own number stays an
     account text. Two accounts equally likely: no guess, it asks. */
  const dcards = () => (App.opt && App.opt.debit_cards) || [];
  const dcard = id => dcards().find(c => c.id === Number(id)) || null;
  const cardOf = it => {
    const d = String(it.last4 || ''); if (d.length < 3) return null;
    const rank = c => (c.last4 === d || (d.length > 4 && d.endsWith(c.last4)) ? 0 : c.last4.endsWith(d) ? 2 : 9) + (c.old ? 1 : 0);
    const hits = dcards().filter(c => { const a = acct(c.account_id); return a && a.active !== 0 && rank(c) < 9; }).sort((x, y) => rank(x) - rank(y));
    if (!hits.length) return null;
    const best = hits.filter(c => rank(c) === rank(hits[0]));
    return best.every(c => c.account_id === best[0].account_id) ? best[0] : null;
  };
  const resolveCard = it => {
    if (!it || !App.opt) return it;
    if (it.card_id && !dcard(it.card_id)) it.card_id = null;         // a card deleted since
    const c = cardOf(it); if (!c) return it;
    const a = acct(it.account_id), own = a ? String(a.last4 || '').trim() : '';
    if (a && a.id !== c.account_id && own.length >= 4 && String(it.last4).endsWith(own)) return it;   // the account's own number
    if (it.type === 'transfer' && Number(it.to_account_id) === c.account_id) return it;
    it.account_id = c.account_id; it.card_id = c.id;
    if (it.flag === 'newcard' || it.flag === 'newacct') it.flag = null;
    return it;
  };
  const cardWay = it => { const c = dcard(it.card_id), a = c && acct(c.account_id); return a && a.kind === 'card' ? 'Credit card' : 'Debit card'; };   // a card on a credit card (an add-on): paid by credit card
  const holderOf = it => { const c = it.card_id && dcard(it.card_id), p = c && c.person_id && (App.opt.people || []).find(x => x.id === c.person_id && x.active !== 0); return p ? p.id : null; };
  /* the digits that find an account: its own, the debit cards on it (old ones too), and older one-phone picks */
  const digitsOf = a => { const L = links(); return Array.from(new Set([a.last4].concat(dcards().filter(c => c.account_id === a.id).map(c => c.last4), Object.keys(L).filter(d => L[d] === a.id)).filter(Boolean).map(x => String(x).trim()))); };
  const pkey = p => String(p || '').toLowerCase().replace(/[^a-z]/g, '').replace(/^(mr|mrs|ms)/, '');
  /* p106 wallets (more below, by the review list) */
  const NOTEXT = /\bamazon ?pay\b/i;                                  // sends no text for each spend: asked once how to count its top-ups
  const wcount = () => ls.get('rp.sms.wcount', {});                   // wallet account id -> 'spend' (top-ups are spending) | 'track' (spends added by hand)

  /* ---------- what the Android part guesses with ---------- */
  let rules = ls.get('rp.sms.rules', null);
  const loadRules = async () => {
    const at = ls.get('rp.sms.rulesAt', 0);
    if (rules && Date.now() - at < 6 * 3600 * 1000) return rules;
    try { const r = await fetch('sms-rules.json', { cache: 'no-cache' }); if (r.ok) { rules = await r.json(); ls.set('rp.sms.rules', rules); ls.set('rp.sms.rulesAt', Date.now()); } } catch (e) { /* offline: the last copy */ }
    return rules || { banks: [], merchants: [] };
  };
  const icons = ls.get('rp.sms.icons', {});                           // "food|#e0a24f" -> a small PNG, drawn once
  const pics = ls.get('rp.sms.pics', {});                              // "noto|food" -> the category picture on clear (core/cat-pics.js), drawn once
  const drawPic = k => new Promise(res => {                            // app code 38+ puts it on its own tinted tile, ring and closed line
    const img = new Image();
    img.onload = () => { try { const cv = document.createElement('canvas'); cv.width = cv.height = 96; cv.getContext('2d').drawImage(img, 0, 0, 96, 96); res(cv.toDataURL('image/png')); } catch (e) { res(''); } };
    img.onerror = () => res('');
    img.src = App.pics.url(k);
  });
  const draw = (path, hue) => new Promise(res => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="28" fill="' + hue + '" fill-opacity=".2"/>' +
      '<g transform="translate(20 20) scale(2.333)" fill="none" stroke="' + hue + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + path + '</g></svg>';
    const img = new Image();
    img.onload = () => { try { const cv = document.createElement('canvas'); cv.width = cv.height = 96; cv.getContext('2d').drawImage(img, 0, 0); res(cv.toDataURL('image/png')); } catch (e) { res(''); } };
    img.onerror = () => res('');
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
  const iconRef = c => App.iconKey(c.name, c.type) + (App.picKey ? '|' + App.picKey(c.name, c.type) : '') + '|' + App.hue(c.name);   // the picture too: names sharing a line icon can have their own picture
  /* What a person's picks taught RuPeace, per payee: d the category it guesses, [type, category id, savings id]; r and n
     a different pick and how many times in a row it has been made. The guess changes only after STREAK picks in a row
     of the same new one, so a one-off purchase never undoes a habit. A payee seen for the first time takes its first
     pick. Tapping Add on the guess counts as a pick of it (and breaks a streak). t: when the guess was last set or confirmed
     (ms), so the family can share the newest one (feature 'famlearn', guessOf below). */
  const STREAK = 5;
  const tup = b => [b.type, Number(b.category_id) || 0, Number(b.savings_id) || 0];
  const sameP = (a, b) => !!a && !!b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
  const step = (cur, p, t) => {
    t = t || Date.now();
    if (!cur) return { d: p, t };
    if (sameP(cur.d, p)) return { d: cur.d, t };
    const n = sameP(cur.r, p) ? cur.n + 1 : 1;
    return n >= STREAK ? { d: p, t } : { d: cur.d, r: p, n, t: cur.t || 0 };
  };
  /* One guess per shop for the whole family (feature 'famlearn', on): this person's learning or the family's, whichever
     was set or confirmed last, so a pick on one phone teaches every phone. A family guess newer than this person's
     starts their streak afresh from it. Off: the older way, this person's own learning first, the family's only for a
     shop they never picked. Used for the guess sent to the Android part and as the start of the next pick's step. */
  const guessOf = (mine, fam) => {
    if (!fam) return mine || null;
    if (!mine) return { d: fam.d, t: fam.t || 0 };
    if (!(App.features && App.features.on('famlearn'))) return mine;
    return (fam.t || 0) > (mine.t || 0) ? { d: fam.d, t: fam.t } : mine;
  };
  const normL = v => (!v ? null : Array.isArray(v.d) ? v : v.type ? { d: tup(v) } : null);   // the older shape: {type, category_id, savings_id}
  const learnt = () => { const L = ls.get('rp.sms.learn', {}), out = {}; Object.keys(L).forEach(k => { const v = normL(L[k]); if (v) out[k] = v; }); return out; };
  const links = () => ls.get('rp.sms.links', {});                      // digits -> account id (picked once)
  /* p97: who a shop's spends were for, its last 4 picks (person id, 0 = Family): the person 3 of them were for, or the
     one or two picks so far when they agree (App.forOfList); and shops taken off an event (✕, App.evOut) */
  const learntFor = () => ls.get('rp.sms.learnFor', {});
  const forPick = (k, id) => { if (!k) return; const F = learntFor(), l = (Array.isArray(F[k]) ? F[k] : []).concat(Number(id) || 0).slice(-4); delete F[k]; F[k] = l; ls.set('rp.sms.learnFor', F); };
  let famFor = {};
  const forOfKey = k => (k ? App.forOfList(learntFor()[k] || famFor[k], true) : null);
  const forOf = it => forOfKey(pkey(it.payee));
  let paidBefore = {};   // events on or ahead; shops paid before each began (by start date)
  const evOf = (it, cid) => App.eventFor(it.date, { events: M.EVS, category_id: cid, pk: pkey(it.payee), before: (k, start) => !!(paidBefore[start] && paidBefore[start].has(k)) });
  /* Kept in the family's Sheet too (settings learn.<person id>, merged entry by entry: google/server/sync.js
     syncMergeLearn_), so a new phone or a reinstall starts knowing it: payee -> [type, cat, sav] or, mid-streak,
     [type, cat, sav, r type, r cat, r sav, n]. Picks that point at something made offline (a negative id) go up once
     they have their real id. */
  const learnKey = () => { const me = App.me(); return me && me.id > 0 ? 'learn.' + me.id : ''; };
  const canon = v => JSON.stringify(['c', 'a', 'f', 'e'].map(p => Object.keys((v && v[p]) || {}).sort().map(k => [k, v[p][k]])));
  const okP = p => !!p && !!p[0] && p[1] >= 0 && p[2] >= 0;
  const learnRow = () => {
    const c = {}, a = {};
    Object.entries(learnt()).slice(-600).forEach(([k, v]) => { if (okP(v.d)) c[k] = okP(v.r) ? v.d.concat(v.r, [v.n, v.t || 0]) : v.d.concat([v.t || 0]); });   // the time last: [3] or [7]
    Object.entries(links()).forEach(([d, id]) => { if (Number(id) > 0 && !dcards().some(c => c.last4 === d)) a[d] = Number(id); });   // a debit card's digits: shared as the card
    const f = {}, e = {};
    Object.entries(learntFor()).slice(-600).forEach(([k, l]) => { if (Array.isArray(l) && l.length && l.every(x => Number(x) >= 0)) f[k] = l.map(Number); });
    Object.keys(App.evOut()).forEach(k => { if (Number(k.split('|')[0]) > 0) e[k] = 1; });
    return { c, a, f, e };
  };
  const fromRow = x => (!Array.isArray(x) || !x[0] ? null : x.length >= 7 && x[3] ? { d: x.slice(0, 3), r: x.slice(3, 6), n: Number(x[6]) || 1, t: Number(x[7]) || 0 } : { d: x.slice(0, 3), t: Number(x[3]) || 0 });
  let learnTimer = 0, learnSent = '', learnLoaded = '';
  const saveLearn = () => {
    clearTimeout(learnTimer);
    learnTimer = setTimeout(async () => {
      const k = learnKey(); if (!k || learnLoaded !== k) return;
      const v = learnRow(), t = canon(v); if (t === learnSent) return;
      try { await App.api.put('/api/settings/' + k, { value: v }); learnSent = t; } catch (e) { /* the next pick tries again */ }
    }, 1500);
  };
  /* Once per phone: the picks already in RuPeace, this person's confirmed bank-message entries oldest first, are
     played through the same rule, so a habit of months counts from day one */
  const replay = async me => {
    let es; try { es = (await App.api.get('/api/export')).tables.entries || []; } catch (e) { return null; }
    const out = {};
    es.filter(e => wasRead(e) && e.status === 'done' && Number(e.person_id) === me.id && pkey(e.description))
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id))
      .forEach(e => { const k = pkey(e.description); out[k] = step(out[k], tup(e), Date.parse(e.created_at || e.date) || 1); });
    return out;
  };
  const replayFor = async me => {
    let es; try { es = (await App.api.get('/api/export')).tables.entries || []; } catch (e) { return null; }
    const out = {};
    es.filter(e => wasRead(e) && e.status === 'done' && e.type === 'expense' && Number(e.amount) > 0 && Number(e.person_id) === me.id && pkey(e.description))
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id))
      .forEach(e => { const k = pkey(e.description); out[k] = (out[k] || []).concat(Number(e.for_id) > 0 ? Number(e.for_id) : 0).slice(-4); });
    return out;
  };
  const loadLearn = async () => {
    const k = learnKey(); if (!k || learnLoaded === k) return;
    let v; try { v = (await App.api.get('/api/settings/' + k)).value; } catch (e) { return; }
    const L = learnt(), N = links(), F = learntFor(), O = App.evOut();
    if (v && typeof v === 'object') {
      Object.entries(v.c || {}).forEach(([p, x]) => { const r = fromRow(x); if (!L[p] && r) L[p] = r; });
      Object.entries(v.a || {}).forEach(([d, id]) => { if (!N[d] && Number(id) > 0) N[d] = Number(id); });
      Object.entries(v.f || {}).forEach(([p, l]) => { if (!F[p] && Array.isArray(l)) F[p] = l.map(Number); });
      Object.keys(v.e || {}).forEach(x => { O[x] = 1; });
      learnSent = canon(v);
    }
    const onceF = 'rp.sms.replayedFor.' + k;                         // p97: who past texts' spends were for, once per phone and person
    if (!ls.get(onceF, false)) { const R = await replayFor(App.me()); if (R) { Object.entries(R).forEach(([p, l]) => { F[p] = l; }); ls.set(onceF, true); } }
    ls.set('rp.sms.learnFor', F); ls.set('ev.out', O);
    const once = 'rp.sms.replayed.' + k;                              // once per phone and person: the full history beats a last-pick memory
    if (!ls.get(once, false)) { const R = await replay(App.me()); if (!R) return; Object.assign(L, R); ls.set(once, true); }
    ls.set('rp.sms.learn', L); ls.set('rp.sms.links', N);
    await linksToCards(k);
    await loadFamily();
    learnLoaded = k;
    saveLearn();                                                      // what only this phone knew goes up
  };
  /* p104, once per phone and person: a pick saved before debit cards (4 digits -> a bank account or wallet, not the
     account's own number) was a debit card, so it becomes one, shared with every phone; the account's owner holds it.
     A credit card's pick (not its own number) is an add-on or an old number: a card on it, holder not known.
     A card that is already there (another phone moved it) is kept. The pick is let go once its card is there. */
  const linksToCards = async k => {
    const once = 'rp.sms.cardsMoved2.' + k; if (ls.get(once, false)) return;   // 2: a credit card's picks too (accounts review, 2A)
    const N = links(), moved = [];
    let left = false;
    for (const [d, id] of Object.entries(N)) {
      const a = acct(id);
      if (!a || (a.kind !== 'bank' && a.kind !== 'wallet' && a.kind !== 'card') || !/^\d{4}$/.test(d) || String(a.last4 || '').trim() === d) continue;
      if (a.kind === 'card' && !/^\d{4}$/.test(String(a.last4 || '').trim())) continue;   // a credit card with no number of its own: the pick stays

      if (dcards().some(c => c.account_id === a.id && c.last4 === d)) { moved.push(d); continue; }
      if (dcards().some(c => c.last4 === d && !c.old) || (App.opt.accounts || []).some(x => x.id !== a.id && String(x.last4 || '').trim() === d)) continue;   // the number is someone else's now: the pick stays as it is
      try { await App.api.post('/api/setup/debit_cards', { account_id: a.id, last4: d, person_id: a.kind === 'card' ? null : a.owner_id || null }); moved.push(d); }
      catch (e) { if (/already on this account/i.test(e.message || '')) moved.push(d); else left = true; }
    }
    if (moved.length) { moved.forEach(d => { delete N[d]; }); ls.set('rp.sms.links', N); try { await App.loadOptions(); } catch (e) { /* the next start */ } }
    if (!left) ls.set(once, true);                                     // offline or refused: tried again next start
  };
  /* The family's patterns: for each payee, the others' newest guess (their learn rows, read at each start; guessOf
     weighs it against this person's own). Rows from before guesses had a time: the one most of them share; a tie gives
     no family guess. */
  const loadFamily = async () => {
    const me = App.me(), votes = {}, newest = {}, fv = {}, O = App.evOut();
    for (const o of (App.opt.people || []).filter(p => p.id > 0 && me && p.id !== me.id)) {
      let v; try { v = (await App.api.get('/api/settings/learn.' + o.id)).value; } catch (e) { continue; }
      Object.entries((v && v.c) || {}).forEach(([p, x]) => { const r = fromRow(x); if (!r) return; if (r.t) { if (!newest[p] || r.t > newest[p].t) newest[p] = { d: r.d, t: r.t }; return; } const t = JSON.stringify(r.d); (votes[p] = votes[p] || {})[t] = (votes[p][t] || 0) + 1; });
      Object.entries((v && v.f) || {}).forEach(([p, l]) => { const g = App.forOfList(l, true) || 0; (fv[p] = fv[p] || {})[g] = (fv[p][g] || 0) + 1; });
      Object.keys((v && v.e) || {}).forEach(x => { O[x] = 1; });          // a shop anyone took off an event stays off it
    }
    ls.set('ev.out', O);
    famFor = {};
    Object.entries(fv).forEach(([p, vs]) => { const top = Object.entries(vs).sort((a, b) => b[1] - a[1]); if (top.length === 1 || top[0][1] > top[1][1]) famFor[p] = [Number(top[0][0])]; });
    const out = {};
    Object.entries(votes).forEach(([p, vs]) => { const top = Object.entries(vs).sort((a, b) => b[1] - a[1]); if (top.length === 1 || top[0][1] > top[1][1]) out[p] = { d: JSON.parse(top[0][0]), t: 0 }; });
    Object.assign(out, newest);
    M.fam = out;
  };

  const pushContext = async () => {
    if (!(available() || more().length) || !App.opt) return;
    await loadLearn();
    const R = await loadRules();
    const cats = (App.opt.categories || []).filter(c => c.active !== 0);
    // provider: a short ending that fits two accounts goes to the sending bank's. With the bank's short name too (SBI, BOB,
    // PNB), as its texts' sender has it, so "Salary account" at State Bank of India is found from SBIINB's texts.
    const bankShort = a => { const b = App.bankOf && a.kind !== 'cash' ? App.bankOf(a.provider, a.name, a.kind) : null; return b && b.short ? ' ' + b.short : ''; };
    const accounts = (App.opt.accounts || []).map(a => ({ id: a.id, name: a.name, kind: a.kind, provider: (a.provider || '') + bankShort(a), digits: digitsOf(a),
      owner_id: a.owner_id || 0, active: a.active === 0 ? 0 : 1 }));   // p106: whose wallet
    // ATM cash goes into cash: this person's own when the family keeps more than one, else a shared one
    const me0 = App.me(), cashes = (App.opt.accounts || []).filter(a => a.kind === 'cash' && a.active !== 0);
    const cash = cashes.find(a => me0 && a.owner_id === me0.id) || cashes.find(a => !a.owner_id) || cashes[0];
    const pick = c => (c ? { category_id: c.id, cat: c.name, icon: iconRef(c) } : null);
    const places = (App.opt.savings || []).filter(s => s.active !== 0);
    const hints = [];
    (R.merchants || []).forEach(([re, icon, type, prefer]) => {
      if (type === 'savings' && !places.length) return;               // no savings place: such texts stay spends
      let pr = null; try { pr = prefer ? new RegExp(prefer, 'i') : null; } catch (e) { pr = null; }
      const c = (pr && cats.find(x => x.type === type && pr.test(x.name))) || cats.find(x => x.type === type && App.iconKey(x.name, x.type) === icon); if (!c) return;
      const h = Object.assign({ re, type }, pick(c));
      if (type === 'savings') { let sp; try { sp = places.find(p => new RegExp(prefer || re, 'i').test(p.name)) || places.find(p => new RegExp(re, 'i').test(p.name)); } catch (e) { sp = null; } h.savings_id = (sp || places[0]).id; }
      hints.push(h);
    });
    const learn = {}, mine = learnt();
    Object.entries(M.fam).forEach(([k, f]) => { mine[k] = guessOf(mine[k], f); });    // one guess per shop for the family (guessOf)
    Object.entries(mine).forEach(([k, v]) => { const [t, ci, si] = v.d, c = cat(ci); if (t === 'transfer' || c) learn[k] = Object.assign({ type: t }, pick(c) || {}, si ? { savings_id: si } : {}); });
    Object.entries(learn).forEach(([k, l]) => { const f = l.type === 'expense' && forOfKey(k), p = f && (App.opt.people || []).find(x => x.id === f); if (p) l.for = p.name; });   // p97: who it is usually for
    const fbE = App.catFallback('expense'), fbI = App.catFallback('income');
    const ctx = { accounts, hints, learn, cash: cash ? cash.id : 0, fallback: { expense: pick(fbE), income: pick(fbI) },
      skipSenders: App.alerts ? App.alerts.skip() : [], offAccounts: App.alerts && App.alerts.off ? App.alerts.off() : [], rules: { banks: R.banks || [], skip: R.skip || '' } };
    const meW = App.me(); ctx.me = meW && meW.id > 0 ? meW.id : 0;                // p106: this phone's person (whose wallet)
    ctx.wcount = wcount(); ctx.wnotext = (App.opt.accounts || []).filter(a => a.kind === 'wallet' && NOTEXT.test(a.name + ' ' + (a.provider || '')) && !ctx.wcount[a.id]).map(a => a.id);
    try {
      const t = App.today(), shift = n => App.ph.addDays(t, n);
      const r = await App.api.get('/api/ledger?' + App.qs({ from: shift(-5), to: shift(10) }));
      if (r.balances) { M.BALS = r.balances; M.balsAt = Date.now(); }                  // p106: the wallet balance check
      const hm = iso => { if (!iso) return ''; const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); };
      // rows waiting to be confirmed; a Bomb's row has no account (paid from any), so it is offered on every account
      const anyAcct = (App.opt.accounts || []).filter(a => a.active !== 0 && a.kind !== 'cash').map(a => a.id);
      (r.entries || []).forEach(e => { if (e.status === 'pending' && !e.account_id && /^one:/.test(e.source_ref || '')) noAcct.add(e.id); });
      ctx.expect = (r.entries || []).filter(e => e.status === 'pending' && e.type !== 'transfer' && (e.account_id || /^one:/.test(e.source_ref || '')))
        .flatMap(e => (e.account_id ? [e.account_id] : anyAcct).map(acc => ({ id: e.id, date: e.date, amount: e.amount, account_id: acc, type: e.type, name: e.description || e.category || e.type })));
      // "already added": only rows typed in by hand. A row a text added is that text's own: another text for the same
      // amount is another payment (several ₹20 teas in a day are not duplicates).
      ctx.recent = (r.entries || []).filter(e => e.status === 'done' && e.account_id && !wasRead(e) && e.date >= shift(-2) && e.date <= t).map(e => ({ id: e.id, date: e.date, amount: e.amount, account_id: e.account_id, in: e.type === 'income' ? 1 : 0, name: e.description || e.category || '', at: hm(e.created_at) }));
    } catch (e) { /* matching waits for the next time */ }
    // recent purchases (4 months), so a refund text's notification can say which one it came back on (p94)
    try {
      const B = await M.loadBuys(true);
      ctx.buys = B.filter(p => p.account_id && M.leftOn(p) > 0.005).slice(0, 400).map(p => { const c = cat(p.category_id);
        return { id: p.id, date: p.date, amount: p.amount, left: M.leftOn(p), account_id: p.account_id, name: M.pName(p), pk: pkey(p.description), category_id: p.category_id, cat: c ? c.name : '', icon: c ? iconRef(c) : '' }; });
    } catch (e) { /* no matching on the phone this time */ }
    /* p97: events on now or ahead, for the Android part to name on a spend's notification: the shops kept off each (paid
       before it began, or taken off it) and the categories with a recurring bill */
    try {
      const evs = ((await App.api.get('/api/events')).events || []), rc = await App.loadRecCats(), t = App.today(), out = App.evOut();
      M.EVS = evs.filter(e => e.start_date && (e.state !== 'done' || (e.end_date || e.closed || e.start_date) >= App.addMonths(t.slice(0, 7), -2) + '-01'));
      M.evsRead = true;
      paidBefore = {};
      M.EVS.forEach(e => { if (!paidBefore[e.start_date]) paidBefore[e.start_date] = new Set((M.BUYS || []).filter(p => p.date < e.start_date).map(p => pkey(p.description)).filter(Boolean)); });
      const pn = id => { const p = Number(id) > 0 && (App.opt.people || []).find(x => x.id === Number(id)); return p ? p.name : ''; };
      // p100: only a default event is put on a spend for you (App.eventFor); no Until: on till it is closed. p101: this
      // phone's person's own default (the bank texts on this phone are their spends)
      ctx.events = M.EVS.filter(e => e.def && e.state !== 'done' && (!e.end_date || e.end_date >= t)).map(e => ({ id: e.id, name: e.name, start: e.start_date, end: e.end_date || '9999-12-31', for: pn(e.for_id),
        out: Array.from(new Set(Array.from(paidBefore[e.start_date]).concat(Object.keys(out).filter(k => k.split('|')[0] === String(e.id)).map(k => k.slice(k.indexOf('|') + 1))))),
        outCats: Array.from(rc), trip: App.trip && App.trip.of(e) ? 1 : 0 }));   // trip: a shared-trip event, the notification card says Split
      if (App.smsEvent) ctx.evlist = App.smsEvent.list(evs, pn, t);        // the ones to pick from in the notification (core/sms-event.js)
      if (M.EVS.some(e => App.trip && App.trip.of(e))) { await M.loadTrips(); ctx.trips = M.tripLines(); }   // who still owes whom: the notification asks if a payment settles it (app 2.7.3+)
    } catch (e) { /* no events named this time */ }
    // icons: every category this family has, the two account icons and the four types
    const want = {}, key = {};
    const picK = {};                                               // not 'pkey': that hid the shop-name helper above, and no events or purchases were sent (2026-12-22 to 23)
    cats.forEach(c => { const r = iconRef(c); key[r] = App.iconKey(c.name, c.type); picK[r] = App.picKey ? App.picKey(c.name, c.type) : key[r]; want[r] = [App.icoPath(key[r]), App.hue(c.name)]; });
    want['@bank'] = [App.icoPath('bank'), '#4e7fd1']; want['@card'] = [App.icoPath('card'), '#c0504f']; want['@wallet'] = [App.icoPath('wallet'), '#2b8a9a'];
    key['@bank'] = 'bank'; key['@card'] = 'card'; key['@wallet'] = 'wallet';
    // pictures (core/cat-pics.js) where this phone's app draws them (code 38+, App.pics.notify); an older app recolours what it
    // gets into one colour, so it keeps the line drawings. Family: the set's own picture (four faces for Noto).
    const picsOn = !!(App.pics && App.pics.notify()), pset = picsOn ? App.pics.set() + (App.pics.ver ? '@' + App.pics.ver : '') : '';
    if (picsOn) { key['@family'] = '@family'; want['@family'] = [null, '#2b6f66']; }
    const tWant = {}; Object.keys(TYPES).forEach(t => { tWant[t] = [typePath(t), TYPES[t][0]]; });
    tWant.recurring = [REC.replace(/^<svg[^>]*>|<\/svg>$/g, ''), '#9a7fd8'];          // an autopay set up (p93)
    tWant.back = [App.icoPath('back'), '#3fb58a'];                                  // money back on a purchase (p94)
    let drew = false;
    for (const [k, [p, h]] of Object.entries(Object.assign({}, picsOn ? {} : want, Object.fromEntries(Object.entries(tWant).map(([t, v]) => ['type:' + t, v]))))) {
      if (!icons[k]) { icons[k] = await draw(p, h); drew = true; }
    }
    if (drew) ls.set('rp.sms.icons', icons);
    let drewP = false;
    if (picsOn) for (const r of Object.keys(want)) { const pk = pset + '|' + (picK[r] || key[r]); if (!pics[pk]) { pics[pk] = await drawPic(picK[r] || key[r]); drewP = true; } }
    if (drewP) { ls.set('rp.sms.pics', pics); drew = true; }
    /* notification cards (feature 'notecards', core/features.js; Android SmsNotify.card): the bank's short name and
       colours, the family's faces and six categories (this person's 5 most used + Misc), so a bank text's notification can show the card and
       let you pick there. Off: the Android part shows the older notification. */
    const cardsOn = !!(App.features && App.features.on('notecards'));
    ctx.cards = cardsOn ? 2 : 0;   // 2: the no-box card (app 2.6.6+); 2.6.5 drew its boxed card only for 1, so it keeps the older notification
    if (cardsOn) {
      ctx.accounts.forEach(x => { const a = (App.opt.accounts || []).find(y => y.id === x.id); let lk = null; try { lk = App.cardLook ? App.cardLook(a) : null; } catch (e) { lk = null; }
        const hx = (lk && String(lk.bg || '').match(/#[0-9a-f]{6}\b/gi)) || []; x.col = hx.slice(-2); x.short = lk && lk.bankShort ? String(lk.bankShort) : ''; });
      const me1 = App.me();
      const faces = !!(App.features && App.features.on('faces') && (!App.gold || App.gold.has('faces')));   // each one's Google photo, already in the family's Sheet (people.photo); off: initials
      ctx.people = (App.opt.people || []).filter(p => p.active !== 0 && p.id > 0).map(p => ({ id: p.id, name: p.name, ini: String(p.name || '?').trim().charAt(0).toUpperCase(), col: me1 && me1.id === p.id ? '#0f9488' : App.hue(p.name),
        ph: faces ? String(p.photo || (me1 && me1.id === p.id && App.profile && App.profile.photo) || '') : '' }));
      const U = await App.catUsage().catch(() => null);   // this phone's person's 5 most used, Misc (Other income) last: App.catTop
      const six = t => App.catTop(t, 6, null, cats.filter(c => c.type === t), U).map(pick);
      ctx.top = { expense: six('expense'), income: six('income'), fixed: { expense: App.catMisc('expense') ? 1 : 0, income: App.catMisc('income') ? 1 : 0 } };   // core/phone-cattop.js   // fixed: the last tile is Misc, keep it last
    }
    ctx.textbal = App.features && App.features.on('textbal') ? 1 : 0;   // the notification's wallet "₹X left" (app 2.6.8+; 2.6.7 and older still show it)
    M.ctxLast = ctx;
    const body = JSON.stringify(ctx);
    if (body === M.ctxSent && !drew) return;
    M.ctxSent = body;
    ctx.icons = Object.fromEntries(Object.keys(want).map(k => [k, (picsOn ? pics[pset + '|' + (picK[k] || key[k])] : icons[k]) || '']));
    ctx.pics = picsOn ? 1 : 0; ctx.hues = picsOn ? Object.fromEntries(Object.keys(want).map(k => [k, want[k][1]])) : {};   // the tile's colour, per picture
    ctx.types = Object.fromEntries(Object.keys(TYPES).concat('recurring', 'back').map(t => [t, icons['type:' + t] || '']));
    try { A().smsSetContext(JSON.stringify(ctx)); } catch (e) { /* older app */ }
    M.wtSync();                                                         // p106
  };


  Object.assign(M, { A, MSG, NOTEXT, REC, acct, available, cardWay, cat, catIco, dcards, digitsOf, draw, esc, evOf,
    forOf, forPick, holderOf, learnt, links, ls, noAcct, pkey, pushContext, resolveCard, saveLearn, smsMark, smsUpdate, more, keeper, word, srcOf, fromOf, howMany, state,
    step, tup, guessOf, wcount });
})();
