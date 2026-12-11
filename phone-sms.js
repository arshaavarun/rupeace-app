/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: Bank messages (app 2.1; approved preview previews/sms-all.html).
   The Android part (SmsReceiver / SmsParser / SmsNotify) reads bank texts into a queue on the phone and shows a
   notification per payment with two icons (type, category) and Add · Change · Not a spend. This file:
   - tells the Android part what to guess with (accounts and their digits, categories and their icons drawn here, the
     family's own past picks, the reading rules from sms-rules.json on the RuPeace site),
   - saves the texts approved from a notification as entries (source 'sms'), and learns from what is picked,
   - shows what is still waiting: the From messages strip on Home and the review list, plus "Couldn't read",
   - the Account page's Bank messages switch, and the bank's last balance for the month close-off.
   Texts never leave the phone; only confirmed entries reach the family's Sheet. */
(function () {
  const esc = App.esc;
  const A = () => window.RuPeaceAndroid;
  const ls = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* full or private */ } } };
  const state = () => { try { return JSON.parse(A().smsState()); } catch (e) { return { available: false }; } };
  const available = () => !!(A() && A().smsState && state().available);
  const noAcct = new Set();                                          // waiting Bomb rows without an account (pushContext fills it)
  const MSG = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/></svg>';
  const REC = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9a8 8 0 0 1 14.3-3.5M20 4v5h-5M20 15a8 8 0 0 1-14.3 3.5M4 20v-5h5"/></svg>';   // the small ↻ for a recurring payment
  const TYPES = { expense: ['#dd7272', '<path d="M7 17 17 7M9 7h8v8"/>', 'Expense'], income: ['#3fb58a', '<path d="M17 7 7 17M15 17H7V9"/>', 'Income'],
    transfer: ['#6a8fe0', '<path d="M4 9h14l-3.5-3.5M20 15H6l3.5 3.5"/>', 'Transfer'], savings: ['#9a7fd8', null, 'Savings'] };
  const typePath = t => TYPES[t][1] || App.icoPath('piggy');
  const typeIco = t => '<span class="sm-i" style="--c:' + TYPES[t][0] + '"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true" style="--ic:' + TYPES[t][0] + '">' + typePath(t) + '</svg></span>';
  const catIco = it => {
    if (it.type === 'transfer') { const a = acct(it.to_account_id); return '<span class="sm-i" style="--c:#4e7fd1">' + App.ico(a && a.kind === 'card' ? 'card' : 'bank', '#4e7fd1') + '</span>'; }
    const c = cat(it.category_id), name = c ? c.name : it.cat || '', k = c ? App.iconKey(c.name, c.type) : 'dot', h = c ? App.hue(c.name) : '#8c959c';
    return '<span class="sm-i" style="--c:' + h + '" title="' + esc(name) + '">' + App.ico(k, h) + '</span>';
  };
  const acct = id => (App.opt && App.opt.accounts || []).find(a => a.id === Number(id)) || null;
  const cat = id => (App.opt && App.opt.categories || []).find(c => c.id === Number(id)) || null;
  const pkey = p => String(p || '').toLowerCase().replace(/[^a-z]/g, '').replace(/^(mr|mrs|ms)/, '');

  /* ---------- what the Android part guesses with ---------- */
  let rules = ls.get('rp.sms.rules', null);
  const loadRules = async () => {
    const at = ls.get('rp.sms.rulesAt', 0);
    if (rules && Date.now() - at < 6 * 3600 * 1000) return rules;
    try { const r = await fetch('sms-rules.json', { cache: 'no-cache' }); if (r.ok) { rules = await r.json(); ls.set('rp.sms.rules', rules); ls.set('rp.sms.rulesAt', Date.now()); } } catch (e) { /* offline: the last copy */ }
    return rules || { banks: [], merchants: [] };
  };
  const icons = ls.get('rp.sms.icons', {});                           // "food|#e0a24f" -> a small PNG, drawn once
  const draw = (path, hue) => new Promise(res => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="28" fill="' + hue + '" fill-opacity=".2"/>' +
      '<g transform="translate(20 20) scale(2.333)" fill="none" stroke="' + hue + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + path + '</g></svg>';
    const img = new Image();
    img.onload = () => { try { const cv = document.createElement('canvas'); cv.width = cv.height = 96; cv.getContext('2d').drawImage(img, 0, 0); res(cv.toDataURL('image/png')); } catch (e) { res(''); } };
    img.onerror = () => res('');
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
  const iconRef = c => App.iconKey(c.name, c.type) + '|' + App.hue(c.name);
  /* What a person's picks taught RuPeace, per payee: d the category it guesses, [type, category id, savings id]; r and n
     a different pick and how many times in a row it has been made. The guess changes only after STREAK picks in a row
     of the same new one, so a one-off purchase never undoes a habit. A payee seen for the first time takes its first
     pick. Tapping Add on the guess counts as a pick of it (and breaks a streak). */
  const STREAK = 5;
  const tup = b => [b.type, Number(b.category_id) || 0, Number(b.savings_id) || 0];
  const sameP = (a, b) => !!a && !!b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
  const step = (cur, p) => {
    if (!cur) return { d: p };
    if (sameP(cur.d, p)) return { d: cur.d };
    const n = sameP(cur.r, p) ? cur.n + 1 : 1;
    return n >= STREAK ? { d: p } : { d: cur.d, r: p, n };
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
  let EVS = [], paidBefore = {};                                      // events on or ahead; shops paid before each began (by start date)
  const evOf = (it, cid) => App.eventFor(it.date, { events: EVS, category_id: cid, pk: pkey(it.payee), before: (k, start) => !!(paidBefore[start] && paidBefore[start].has(k)) });
  /* Kept in the family's Sheet too (settings learn.<person id>, merged entry by entry: google/server/sync.js
     syncMergeLearn_), so a new phone or a reinstall starts knowing it: payee -> [type, cat, sav] or, mid-streak,
     [type, cat, sav, r type, r cat, r sav, n]. Picks that point at something made offline (a negative id) go up once
     they have their real id. */
  const learnKey = () => { const me = App.me(); return me && me.id > 0 ? 'learn.' + me.id : ''; };
  const canon = v => JSON.stringify(['c', 'a', 'f', 'e'].map(p => Object.keys((v && v[p]) || {}).sort().map(k => [k, v[p][k]])));
  const okP = p => !!p && !!p[0] && p[1] >= 0 && p[2] >= 0;
  const learnRow = () => {
    const c = {}, a = {};
    Object.entries(learnt()).slice(-600).forEach(([k, v]) => { if (okP(v.d)) c[k] = okP(v.r) ? v.d.concat(v.r, [v.n]) : v.d.slice(); });
    Object.entries(links()).forEach(([d, id]) => { if (Number(id) > 0) a[d] = Number(id); });
    const f = {}, e = {};
    Object.entries(learntFor()).slice(-600).forEach(([k, l]) => { if (Array.isArray(l) && l.length && l.every(x => Number(x) >= 0)) f[k] = l.map(Number); });
    Object.keys(App.evOut()).forEach(k => { if (Number(k.split('|')[0]) > 0) e[k] = 1; });
    return { c, a, f, e };
  };
  const fromRow = x => (!Array.isArray(x) || !x[0] ? null : x.length >= 7 && x[3] ? { d: x.slice(0, 3), r: x.slice(3, 6), n: Number(x[6]) || 1 } : { d: x.slice(0, 3) });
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
    es.filter(e => e.source === 'sms' && e.status === 'done' && Number(e.person_id) === me.id && pkey(e.description))
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id))
      .forEach(e => { const k = pkey(e.description); out[k] = step(out[k], tup(e)); });
    return out;
  };
  const replayFor = async me => {
    let es; try { es = (await App.api.get('/api/export')).tables.entries || []; } catch (e) { return null; }
    const out = {};
    es.filter(e => e.source === 'sms' && e.status === 'done' && e.type === 'expense' && Number(e.amount) > 0 && Number(e.person_id) === me.id && pkey(e.description))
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
    await loadFamily();
    learnLoaded = k;
    saveLearn();                                                      // what only this phone knew goes up
  };
  /* The family's patterns: for a payee this person hasn't picked for yet, what the others' guess is (their learn rows,
     read at each start). It is this person's first guess and the start of their own learning (the same 5-in-a-row rule
     from there). When the others' guesses differ, the one most of them share; a tie gives no family guess. */
  let fam = {};
  const loadFamily = async () => {
    const me = App.me(), votes = {}, fv = {}, O = App.evOut();
    for (const o of (App.opt.people || []).filter(p => p.id > 0 && me && p.id !== me.id)) {
      let v; try { v = (await App.api.get('/api/settings/learn.' + o.id)).value; } catch (e) { continue; }
      Object.entries((v && v.c) || {}).forEach(([p, x]) => { const r = fromRow(x); if (!r) return; const t = JSON.stringify(r.d); (votes[p] = votes[p] || {})[t] = (votes[p][t] || 0) + 1; });
      Object.entries((v && v.f) || {}).forEach(([p, l]) => { const g = App.forOfList(l, true) || 0; (fv[p] = fv[p] || {})[g] = (fv[p][g] || 0) + 1; });
      Object.keys((v && v.e) || {}).forEach(x => { O[x] = 1; });          // a shop anyone took off an event stays off it
    }
    ls.set('ev.out', O);
    famFor = {};
    Object.entries(fv).forEach(([p, vs]) => { const top = Object.entries(vs).sort((a, b) => b[1] - a[1]); if (top.length === 1 || top[0][1] > top[1][1]) famFor[p] = [Number(top[0][0])]; });
    const out = {};
    Object.entries(votes).forEach(([p, vs]) => { const top = Object.entries(vs).sort((a, b) => b[1] - a[1]); if (top.length === 1 || top[0][1] > top[1][1]) out[p] = JSON.parse(top[0][0]); });
    fam = out;
  };

  let ctxSent = '';
  const pushContext = async () => {
    if (!available() || !App.opt) return;
    await loadLearn();
    const R = await loadRules();
    const cats = (App.opt.categories || []).filter(c => c.active !== 0);
    const L = links();
    const accounts = (App.opt.accounts || []).map(a => ({ id: a.id, name: a.name, kind: a.kind,
      digits: [a.last4].concat(Object.keys(L).filter(d => L[d] === a.id)).filter(Boolean).map(String) }));
    const cash = (App.opt.accounts || []).find(a => a.kind === 'cash' && a.active !== 0);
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
    Object.entries(fam).forEach(([k, d]) => { if (!mine[k]) mine[k] = { d }; });    // the family's pattern where this person has none yet
    Object.entries(mine).forEach(([k, v]) => { const [t, ci, si] = v.d, c = cat(ci); if (t === 'transfer' || c) learn[k] = Object.assign({ type: t }, pick(c) || {}, si ? { savings_id: si } : {}); });
    Object.entries(learn).forEach(([k, l]) => { const f = l.type === 'expense' && forOfKey(k), p = f && (App.opt.people || []).find(x => x.id === f); if (p) l.for = p.name; });   // p97: who it is usually for
    const fbE = cats.find(c => c.type === 'expense' && /\bmisc|sundry/i.test(c.name)), fbI = cats.find(c => c.type === 'income' && /other income/i.test(c.name));
    const ctx = { accounts, hints, learn, cash: cash ? cash.id : 0, fallback: { expense: pick(fbE), income: pick(fbI) },
      skipSenders: ls.get('rp.sms.skipSenders', []), rules: { banks: R.banks || [], skip: R.skip || '' } };
    try {
      const t = App.today(), shift = n => { const d = new Date(t + 'T00:00:00'); d.setDate(d.getDate() + n); return App.ymd(d); };
      const r = await App.api.get('/api/ledger?' + App.qs({ from: shift(-5), to: shift(10) }));
      const hm = iso => { if (!iso) return ''; const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); };
      // rows waiting to be confirmed; a Bomb's row has no account (paid from any), so it is offered on every account
      const anyAcct = (App.opt.accounts || []).filter(a => a.active !== 0 && a.kind !== 'cash').map(a => a.id);
      (r.entries || []).forEach(e => { if (e.status === 'pending' && !e.account_id && /^one:/.test(e.source_ref || '')) noAcct.add(e.id); });
      ctx.expect = (r.entries || []).filter(e => e.status === 'pending' && e.type !== 'transfer' && (e.account_id || /^one:/.test(e.source_ref || '')))
        .flatMap(e => (e.account_id ? [e.account_id] : anyAcct).map(acc => ({ id: e.id, date: e.date, amount: e.amount, account_id: acc, type: e.type, name: e.description || e.category || e.type })));
      ctx.recent = (r.entries || []).filter(e => e.status === 'done' && e.account_id && e.date >= shift(-2) && e.date <= t).map(e => ({ id: e.id, date: e.date, amount: e.amount, account_id: e.account_id, name: e.description || e.category || '', at: hm(e.created_at) }));
    } catch (e) { /* matching waits for the next time */ }
    // recent purchases (4 months), so a refund text's notification can say which one it came back on (p94)
    try {
      const B = await loadBuys(true);
      ctx.buys = B.filter(p => p.account_id && leftOn(p) > 0.005).slice(0, 400).map(p => { const c = cat(p.category_id);
        return { id: p.id, date: p.date, amount: p.amount, left: leftOn(p), account_id: p.account_id, name: pName(p), pk: pkey(p.description), category_id: p.category_id, cat: c ? c.name : '', icon: c ? iconRef(c) : '' }; });
    } catch (e) { /* no matching on the phone this time */ }
    /* p97: events on now or ahead, for the Android part to name on a spend's notification: the shops kept off each (paid
       before it began, or taken off it) and the categories with a recurring bill */
    try {
      const evs = ((await App.api.get('/api/events')).events || []), rc = await App.loadRecCats(), t = App.today(), out = App.evOut();
      EVS = evs.filter(e => e.start_date && (e.end_date || e.start_date) >= App.addMonths(t.slice(0, 7), -2) + '-01');
      paidBefore = {};
      EVS.forEach(e => { if (!paidBefore[e.start_date]) paidBefore[e.start_date] = new Set((BUYS || []).filter(p => p.date < e.start_date).map(p => pkey(p.description)).filter(Boolean)); });
      const pn = id => { const p = Number(id) > 0 && (App.opt.people || []).find(x => x.id === Number(id)); return p ? p.name : ''; };
      ctx.events = EVS.filter(e => (e.end_date || e.start_date) >= t).map(e => ({ id: e.id, name: e.name, start: e.start_date, end: e.end_date || e.start_date, for: pn(e.for_id),
        out: Array.from(new Set(Array.from(paidBefore[e.start_date]).concat(Object.keys(out).filter(k => k.split('|')[0] === String(e.id)).map(k => k.slice(k.indexOf('|') + 1))))),
        outCats: Array.from(rc) }));
    } catch (e) { /* no events named this time */ }
    // icons: every category this family has, the two account icons and the four types
    const want = {};
    cats.forEach(c => { want[iconRef(c)] = [App.icoPath(App.iconKey(c.name, c.type)), App.hue(c.name)]; });
    want['@bank'] = [App.icoPath('bank'), '#4e7fd1']; want['@card'] = [App.icoPath('card'), '#c0504f'];
    const tWant = {}; Object.keys(TYPES).forEach(t => { tWant[t] = [typePath(t), TYPES[t][0]]; });
    tWant.recurring = [REC.replace(/^<svg[^>]*>|<\/svg>$/g, ''), '#9a7fd8'];          // an autopay set up (p93)
    tWant.back = [App.icoPath('back'), '#3fb58a'];                                  // money back on a purchase (p94)
    let drew = false;
    for (const [k, [p, h]] of Object.entries(Object.assign({}, want, Object.fromEntries(Object.entries(tWant).map(([t, v]) => ['type:' + t, v]))))) {
      if (!icons[k]) { icons[k] = await draw(p, h); drew = true; }
    }
    if (drew) ls.set('rp.sms.icons', icons);
    const body = JSON.stringify(ctx);
    if (body === ctxSent && !drew) return;
    ctxSent = body;
    ctx.icons = Object.fromEntries(Object.keys(want).map(k => [k, icons[k] || '']));
    ctx.types = Object.fromEntries(Object.keys(TYPES).concat('recurring', 'back').map(t => [t, icons['type:' + t] || '']));
    try { A().smsSetContext(JSON.stringify(ctx)); } catch (e) { /* older app */ }
  };

  /* ---------- the queue: save what was approved, keep what waits ---------- */
  let Q = [];
  const read = () => { try { const r = JSON.parse(A().smsQueue()); Q = r.queue || []; const sk = JSON.parse(r.skip || '[]'); if (sk.length) ls.set('rp.sms.skipPayees', Array.from(new Set(ls.get('rp.sms.skipPayees', []).concat(sk)))); } catch (e) { Q = []; } return Q; };
  const waiting = () => Q.filter(it => it.state === 'new');
  const unread = () => Q.filter(it => it.state === 'unread');
  const method = it => { const a = acct(it.account_id), b = String(it.body || '').toLowerCase();
    return a && a.kind === 'card' ? 'Credit card' : /\b(chq|cheque|clg)\b/.test(b) ? 'Cheque' : /\bupi\b|vpa/.test(b) ? 'UPI' : /neft|imps|rtgs/.test(b) ? 'Bank transfer' : /\b(nach|ecs|e-?mandate|auto-?debit)\b/.test(b) ? 'Auto-debit' : /debit card|\bpos\b/.test(b) ? 'Debit card' : /atm|cash w/.test(b) ? 'Cash' : 'Other'; };
  const bodyOf = (it, o) => {
    const t = (o && o.type) || it.type, me = App.me();
    const b = { date: it.date, type: t, amount: it.amount, account_id: it.account_id || null, description: it.payee || '', person_id: me ? me.id : null, source: 'sms' };
    if (t === 'transfer') b.to_account_id = it.to_account_id || null; else { b.category_id = it.category_id || null; if (t !== 'income') b.method = method(it); }
    if (t === 'savings') b.savings_id = it.savings_id || null;
    if (t === 'expense' && Number(it.amount) > 0 && !isBack(it)) { b.for_id = forOf(it); const ev = evOf(it, b.category_id); b.event_id = ev ? ev.id : null; if (ev && Number(ev.for_id) > 0) b.for_id = Number(ev.for_id); if (ev && App.trip && App.trip.of(ev)) b.split = JSON.stringify({ by: 'us', t: Number(it.amount) }); }   // p97; p98: an event for someone makes it theirs
    return Object.assign(b, o || {});
  };
  const learn = (it, b) => {
    const k = pkey(it.payee); if (!k || !b) return;
    const L = learnt(), nv = step(L[k] || (fam[k] ? { d: fam[k] } : null), tup(b)); delete L[k]; L[k] = nv; ls.set('rp.sms.learn', L);   // newest last (the Sheet keeps the newest 600)
    if (b.type === 'expense' && Number(b.amount) > 0) forPick(k, b.for_id);   // p97: who it was for
    saveLearn();
  };
  /* p94: money back on a purchase. A text saying refund or reversal (not cashback) is a refund: RuPeace looks for the
     purchase it came back on (the same card or account, before the text, with that much still not refunded, the shop's
     name in its note first) and saves it as a refund on it. A reversal of the same amount a few days after a payment is
     that payment failing: Cancel both, or Keep both. Cashback stays income. */
  const isBack = it => it.type === 'income' && !it.kind && /\b(refund(ed)?|revers(al|ed)|chargeback)\b/i.test(it.body || '') && !/cash ?back/i.test(it.body || '');
  let BUYS = null, buysAt = 0;                                       // recent purchases (4 months), for matching
  const loadBuys = async force => {
    if (BUYS && !force && Date.now() - buysAt < 60000) return BUYS;
    const to = App.today(), from = App.addMonths(to.slice(0, 7), -3) + '-01';
    try { const r = await App.api.get('/api/ledger?' + App.qs({ from, to })); BUYS = (r.entries || []).filter(e => e.type === 'expense' && e.status === 'done' && Number(e.amount) > 0); buysAt = Date.now(); }
    catch (e) { BUYS = BUYS || []; }
    return BUYS;
  };
  const leftOn = p => Math.round((Number(p.amount) - (Number(p.refunded) || 0)) * 100) / 100;
  const daysApart = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  const buyFor = it => {
    if (!isBack(it) || !BUYS) return { best: null, n: 0, failed: null };
    const pk = pkey(it.payee);
    const list = BUYS.filter(p => (!it.account_id || Number(p.account_id) === Number(it.account_id)) && p.date <= it.date && daysApart(p.date, it.date) <= 120 && leftOn(p) >= it.amount - 0.005)
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id));
    // the same amount back within a week, on a "reversal": the payment failed
    const failed = /revers/i.test(it.body || '') ? list.find(p => Math.abs(p.amount - it.amount) < 0.005 && daysApart(p.date, it.date) <= 7 && !(p.refunded > 0)) || null : null;
    const shop = pk.length >= 3 ? list.filter(p => { const d = pkey(p.description); return d && (d.indexOf(pk) >= 0 || pk.indexOf(d) >= 0); }) : [];
    const same = list.filter(p => Math.abs(leftOn(p) - it.amount) < 0.005);
    const best = shop.length === 1 ? shop[0] : shop.length > 1 ? (shop.find(p => Math.abs(leftOn(p) - it.amount) < 0.005) || null) : same.length === 1 ? same[0] : list.length === 1 ? list[0] : null;
    // or the debit text of that payment is still waiting here, not added yet
    const failedText = !failed && /revers/i.test(it.body || '') ? Q.find(x => x.state === 'new' && x.key !== it.key && x.type === 'expense' && !x.kind && Math.abs(x.amount - it.amount) < 0.005 &&
      (!it.account_id || Number(x.account_id) === Number(it.account_id)) && x.date <= it.date && daysApart(x.date, it.date) <= 7) || null : null;
    return { best, n: list.length, failed, failedText };
  };
  const backBody = (it, p) => {
    const me = App.me();
    return { date: it.date, type: 'expense', amount: -it.amount, category_id: p.category_id, account_id: it.account_id || p.account_id || null, method: p.method || method(it),
      person_id: p.person_id || (me ? me.id : null), for_id: p.for_id || null, event_id: p.event_id || null, description: it.payee ? it.payee + ' refund' : 'Refund · ' + (p.description || p.category || ''),
      refund_of: p.id, source: 'sms' };
  };
  const pName = p => (String(p.description || '').trim() || p.category || 'a purchase');
  const pDay = iso => Number(String(iso).slice(8, 10)) + ' ' + App.MN[Number(String(iso).slice(5, 7)) - 1];
  /* the refund form, opened from a text: MATCHED to the purchase it found (tap to pick another), or asking which */
  const backForm = (it, sheet, p) => {
    if (sheet) sheet.close2();
    const a = acct(it.account_id), me = App.me();
    const text = 'From ' + esc(bank(it)) + '’s text on ' + esc(pDay(it.date)) + ': <b>' + esc(App.inr(it.amount)) + ' back' + (it.payee ? ' from ' + esc(it.payee) : '') + '</b>. ' +
      (p ? 'Matched to the purchase it came from; tap it to pick another.' : 'Which purchase was it? Pick it below, and it comes off that category.');
    const preset = { date: it.date, account_id: it.account_id || null, method: method(it), person_id: (a && a.owner_id) || (me ? me.id : null) };
    if (p) Object.assign(preset, { account_id: it.account_id || p.account_id || null });
    setTimeout(() => App.quickAdd({ refund: true, of: p || null, matched: !!p, amount: it.amount, desc: it.payee ? it.payee + ' refund' : '', preset, extra: { source: 'sms' }, note: note(text),
      onSaved: () => { A().smsMark(JSON.stringify([it.key]), 'done'); it.state = 'done'; BUYS = null; paintStrip(); } }), sheet ? 230 : 0);
  };
  const special = it => it.kind === 'mandate' || it.kind === 'fx';      // an autopay set up, a spend in foreign money: each opens its form (p93)
  const ready = it => special(it) ? false : isBack(it) ? !!buyFor(it).best : it.type === 'transfer' ? !!it.account_id && !!it.to_account_id : !!it.account_id && !!it.category_id;
  const isRec = it => it.match && it.match.kind === 'rec', isDup = it => it.match && it.match.kind === 'dup';
  /* one text into RuPeace: confirm its matching recurring row, or a new entry */
  const addOne = async it => {
    if (isRec(it)) {
      const id = it.match.id;
      try {
        const ch = {}; if (Math.abs(Number(it.match.amount) - it.amount) > 0.004) ch.amount = it.amount; if (it.date && it.date !== it.match.date) ch.date = it.date;
        if (it.account_id && noAcct.has(id)) { ch.account_id = it.account_id; ch.method = method(it); }   // a Bomb's row had no account: the text says which one paid
        if (Object.keys(ch).length) await App.api.put('/api/ledger/' + id, ch);
        await App.api.post('/api/ledger/' + id + '/confirm', {});
      } catch (e) { if (!/already confirmed/i.test(e.message || '')) throw e; }   // confirmed already: the text was the same payment
    } else if (isBack(it)) {
      const p = buyFor(it).best;
      if (!p) throw new Error('Which purchase was it?');                 // stays in From messages to pick
      await App.api.post('/api/ledger', backBody(it, p)); BUYS = null;
    } else {
      const b = bodyOf(it), r = await App.api.post('/api/ledger', b); learn(it, b);
      if (b.split && App.trip) await App.trip.others(r && r.row && r.row.id, b, EVS.find(e => e.id === b.event_id));   // p99: the others' part of a shared-trip spend
    }
    A().smsMark(JSON.stringify([it.key]), 'done'); it.state = 'done';
  };
  /* p99: money in or out during a shared trip (or up to 2 months after it) that fits what someone owes: a settle-up? */
  let TRIPS = null;
  const loadTrips = async () => {
    TRIPS = [];
    const evs = EVS.filter(e => App.trip && App.trip.of(e)); if (!evs.length) return;
    const from = evs.map(e => e.start_date).sort()[0];
    const ents = ((await App.api.get('/api/ledger?' + App.qs({ from: App.addMonths(from.slice(0, 7), -2) + '-01', to: App.today() < from ? from : App.today() })).catch(() => ({}))).entries || []);
    TRIPS = evs.map(ev => ({ ev, plan: App.trip.settle(App.trip.balances(ev, ents).net) }));
  };
  const tripAsk = (it, exact) => {
    if (!TRIPS || !TRIPS.length || !it.account_id || isBack(it) || it.kind) return null;
    const inn = it.type === 'income', out = it.type === 'expense' && Number(it.amount) > 0; if (!inn && !out) return null;
    const near = x => it.date >= x.ev.start_date && it.date <= App.addMonths(String(x.ev.end_date || x.ev.start_date).slice(0, 7), 2) + '-28';
    const all = []; TRIPS.filter(near).forEach(x => x.plan.forEach(p => { if (inn ? p.t === 'us' : p.f === 'us') all.push({ ev: x.ev, k: inn ? p.f : p.t, a: p.a, toUs: inn }); }));
    return all.find(x => Math.abs(x.a - Number(it.amount)) <= 1) || (!exact && inn && all.length === 1 && Number(it.amount) <= all[0].a + 1 ? all[0] : null);
  };
  const settleOne = async (it, x) => {
    const me = App.me();
    await App.api.post('/api/ledger', { date: it.date, type: 'transfer', amount: Number(it.amount), description: 'Settle-up · ' + App.trip.nameOf(x.ev, x.k), person_id: me ? me.id : null, method: '', category_id: null,
      account_id: x.toUs ? null : it.account_id, to_account_id: x.toUs ? it.account_id : null, event_id: x.ev.id, split: JSON.stringify({ set: x.k }), source: 'sms' });
    A().smsMark(JSON.stringify([it.key]), 'done'); it.state = 'done';
  };
  let saving = false;
  const saveApproved = async () => {
    if (saving) return 0; saving = true;
    let n = 0;
    try {
      if (Q.some(x => x.state === 'approved' && isBack(x))) await loadBuys(true);
      if (EVS.some(e => App.trip && App.trip.of(e)) && Q.some(x => x.state === 'approved')) await loadTrips().catch(() => {});   // p99
      for (const it of Q.filter(x => x.state === 'approved')) {
        if (tripAsk(it, true)) { it.state = 'new'; A().smsUpdate(JSON.stringify(it)); continue; }   // a settle-up? asked in From messages
        try { await addOne(it); n++; }
        catch (e) { it.state = 'new'; A().smsUpdate(JSON.stringify(it)); }   // something missing (a category): back to the list to fix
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
      if (!p && m.failedText) { const deb = m.failedText; if (!ready(deb)) return change(deb, sheet); p = (await App.api.post('/api/ledger', bodyOf(deb))).row; learn(deb, bodyOf(deb)); A().smsMark(JSON.stringify([deb.key]), 'done'); }
      if (!p) return backForm(it, sheet, null);
      await App.api.post('/api/ledger', backBody(it, p)); A().smsMark(JSON.stringify([it.key]), 'done'); it.state = 'done';
      App.toast('Both kept'); await loadBuys(true); if (after) after(); paintStrip(); App.refresh();
    } catch (err) { App.fail(err); }
  };
  const cancelBoth = async (it, after) => {
    const m = buyFor(it), p = m.failed;
    if (!p && m.failedText) { A().smsMark(JSON.stringify([it.key, m.failedText.key]), 'ignored'); App.toast('Both texts left out'); if (after) after(); paintStrip(); return; }
    if (!p) return backForm(it, null, null);
    if (!(await App.confirm(pName(p) + ' · ' + App.inr(p.amount) + ' on ' + pDay(p.date) + ' will be removed, and this text left out.', { okLabel: 'Cancel both', cancelLabel: 'Not now', danger: true, title: 'The payment failed?' }))) return;
    try { await App.api.del('/api/ledger/' + p.id); A().smsMark(JSON.stringify([it.key]), 'done'); it.state = 'done'; App.toast('Payment and refund cancelled'); await loadBuys(true); if (after) after(); paintStrip(); App.refresh(); } catch (err) { App.fail(err); }
  };

  /* ---------- Home: the From messages strip ---------- */
  let homeEl = null;
  const home = async el => {
    homeEl = el;
    if (!available() || !state().on) return;
    await pushContext();
    read();
    const n = await saveApproved();
    if (n) { App.toast(n + ' added from bank messages'); read(); return App.refresh(); }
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

  /* ---------- the review list (6) ---------- */
  const review = () => {
    read();
    const d = App.bsheet({ title: 'From messages', cls: 'sm-sheet', focus: false, body: '<div data-sm-body></div>', onClose: () => setTimeout(() => { read(); paintStrip(); }, 220) });
    const body = d.querySelector('[data-sm-body]');
    const card = it => {
      if (special(it)) return specialCard(it);
      if (isBack(it)) return backCard(it);
      const c = cat(it.category_id), a = acct(it.account_id);
      const pb = it.type === 'expense' && !it.kind ? bodyOf(it) : null, fw = pb && pb.for_id ? (App.opt.people || []).find(p => p.id === pb.for_id) : null, ev = pb && pb.event_id ? EVS.find(e => e.id === pb.event_id) : null;
      const title = App.inr(it.amount) + ' · ' + (it.type === 'transfer' ? (it.cat || 'Transfer') : c ? c.name : 'Pick a category') + (fw ? ' · for ' + fw.name : '') + (ev ? ' · ' + ev.name : '');   // p97
      const where = a ? a.name + (it.last4 ? ' ••' + it.last4 : '') : it.last4 ? (it.card ? 'card' : 'account') + ' ••' + it.last4 : '';
      const need = !it.account_id ? (it.type === 'transfer' || it.flag === 'from' || !it.last4 ? 'from' : it.card ? 'card' : 'account') : '';   // no digits in the text: which account paid
      const t = new Date(it.ts), when = it.date === App.today() ? t.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : App.MN[t.getMonth()] + ' ' + t.getDate();
      const m = it.match, mline = isRec(it) ? (Math.abs(m.amount - it.amount) > 0.004 ? 'Your recurring ' + m.name + ' was ' + App.inr(m.amount) : 'Matches your recurring ' + m.name)
        : isDup(it) ? 'You already added ' + App.inr(m.amount) + ' ' + m.name + (m.at ? ' at ' + m.at : '') : '';
      if (mline && !need) return '<div class="sm-card" data-key="' + esc(it.key) + '"><div class="sm-top"><span class="sm-pair">' + typeIco(it.type) + catIco(it) + '</span><span class="sm-txt"><b>' + esc(title) + (isRec(it) ? ' <span class="sm-rec" title="Recurring">' + REC + '</span>' : '') + '</b><span>' + esc([it.payee, where].filter(Boolean).join(' · ')) + '</span></span><span class="sm-when">' + esc(when) + '</span></div>' +
        '<div class="sm-flag ' + (isRec(it) ? 'rec' : 'dup') + '">' + esc(mline) + '</div>' +
        '<div class="sm-btns">' + (isRec(it) ? '<button type="button" class="y" data-add>Confirm</button><button type="button" data-plain>Not this</button>' : '<button type="button" class="y" data-dup>Duplicate</button><button type="button" data-plain>Add anyway</button>') + '</div></div>';
      const ta = !need && tripAsk(it);
      if (ta) return '<div class="sm-card" data-key="' + esc(it.key) + '"><div class="sm-top"><span class="sm-pair">' + typeIco(it.type) + App.trip.face(ta.ev, ta.k, 'sm-i') + '</span><span class="sm-txt"><b>' + esc(App.inr(it.amount) + (ta.toUs ? ' came in' : ' went out')) + '</b><span>' + esc([it.payee, where].filter(Boolean).join(' · ')) + '</span></span><span class="sm-when">' + esc(when) + '</span></div>' +
        '<div class="sm-flag rec">' + esc((ta.toUs ? App.trip.nameOf(ta.ev, ta.k) + ' paying you back for ' : 'Paying ' + App.trip.nameOf(ta.ev, ta.k) + ' back for ') + ta.ev.name + '? Then it is not ' + (ta.toUs ? 'income' : 'spending') + '.') + '</div>' +
        '<div class="sm-btns"><button type="button" class="y" data-tsettle>Yes, settle-up</button><button type="button" data-plain>' + (ta.toUs ? 'No, income' : 'No, a spend') + '</button><button type="button" class="sk" data-skip>Skip</button></div></div>';
      return '<div class="sm-card" data-key="' + esc(it.key) + '"><div class="sm-top"><span class="sm-pair">' + typeIco(it.type) + catIco(it) + '</span><span class="sm-txt"><b>' + esc(title) + '</b><span>' + esc([it.payee, where].filter(Boolean).join(' · ')) + '</span></span><span class="sm-when">' + esc(when) + '</span></div>' +
        (need === 'from' ? '<div class="sm-flag">Which account paid this?</div>' : need ? '<div class="sm-flag">A' + (need === 'card' ? ' card' : 'n account') + ' RuPeace hasn’t seen (ending ' + esc(it.last4 || '?') + '): which one is it?</div>' : '') +
        '<div class="sm-btns">' + (need ? '<button type="button" class="y" data-pick>Pick ' + (need === 'card' ? 'card' : 'account') + '</button>' : '<button type="button" class="y" data-add>Add</button>') +
        '<button type="button" data-change>Change</button><button type="button" class="sk" data-skip>Skip</button></div></div>';
    };
    const specialCard = it => {
      const a = acct(it.account_id), where = a ? a.name + (it.last4 ? ' ••' + it.last4 : '') : it.last4 ? (it.card ? 'card' : 'account') + ' ••' + it.last4 : '';
      const t = new Date(it.ts), when = it.date === App.today() ? t.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : App.MN[t.getMonth()] + ' ' + t.getDate();
      const m = it.kind === 'mandate', name = it.payee || (cat(it.category_id) || {}).name || 'Payment';
      const title = m ? name + ' autopay · ' + App.inr(it.amount) + perWord(it.freq) : it.fx + ' · ' + name;
      const sub = m ? [where, startWord(it)].filter(Boolean).join(' · ') : [where, 'the text has no rupee amount'].filter(Boolean).join(' · ');
      const ic = m ? '<span class="sm-i" style="--c:#9a7fd8"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true" style="--ic:#9a7fd8">' + REC.replace(/^<svg[^>]*>|<\/svg>$/g, '') + '</svg></span>'
        : '<span class="sm-i" style="--c:#c0504f">' + App.ico('card', '#c0504f') + '</span>';
      return '<div class="sm-card" data-key="' + esc(it.key) + '"><div class="sm-top"><span class="sm-pair">' + ic + catIco(it) + '</span><span class="sm-txt"><b>' + esc(title) + '</b><span>' + esc(sub) + '</span></span><span class="sm-when">' + esc(when) + '</span></div>' +
        '<div class="sm-flag rec">' + (m ? 'An autopay was set up; nothing is paid yet. Add it to Recurring so each month’s debit matches it.' : 'Spent in ' + esc(String(it.fx).split(' ')[0]) + ': type the rupees the bank charged.') + '</div>' +
        '<div class="sm-btns">' + (m ? '<button type="button" class="y" data-rec>Add to Recurring</button><button type="button" class="sk" data-skip>Not now</button>'
          : '<button type="button" class="y" data-fx>Add</button><button type="button" class="sk" data-skip>Not mine</button>') + '</div></div>';
    };
    /* a refund text: matched (Add refund · Change · Not mine), not sure (Pick it · Not mine), or a failed payment
       coming back (Cancel both · Keep both) */
    const backCard = it => {
      const a = acct(it.account_id), where = a ? a.name + (it.last4 ? ' ••' + it.last4 : '') : it.last4 ? (it.card ? 'card' : 'account') + ' ••' + it.last4 : '';
      const t = new Date(it.ts), when = it.date === App.today() ? t.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : App.MN[t.getMonth()] + ' ' + t.getDate();
      const m = buyFor(it), p = m.failed || m.best, c = p ? cat(p.category_id) : m.failedText ? cat(m.failedText.category_id) : null;
      const ic = '<span class="sm-i" style="--c:#3fb58a"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true" style="--ic:#3fb58a">' + App.icoPath('back') + '</svg></span>';
      const cic = c ? '<span class="sm-i" style="--c:' + App.hue(c.name) + '" title="' + esc(c.name) + '">' + App.ico(App.iconKey(c.name, c.type), App.hue(c.name)) + '</span>' : catIco({ type: 'expense' });
      const title = App.inr(it.amount) + ' back · ' + (c ? c.name : it.payee || 'Refund');
      const flag = !BUYS ? 'Looking for the purchase…' : m.failed ? 'The payment of ' + App.inr(m.failed.amount) + ' on ' + pDay(m.failed.date) + ' failed and came back.'
        : m.failedText ? 'The payment of ' + App.inr(m.failedText.amount) + ' on ' + pDay(m.failedText.date) + (m.failedText.payee ? ' to ' + m.failedText.payee : '') + ' (still waiting here) failed and came back.'
        : m.best ? 'On ' + pName(m.best) + ' (' + App.inr(m.best.amount) + ', ' + pDay(m.best.date) + '). It comes off ' + (c ? c.name : 'its category') + '.'
        : m.n ? 'Which purchase was it? ' + m.n + ' could be it.' : 'No purchase on this ' + (it.card ? 'card' : 'account') + ' to put it on: pick one, or add it as it is.';
      const btns = m.failed || m.failedText ? '<button type="button" class="y" data-bkcancel>Cancel both</button><button type="button" data-bkkeep>Keep both</button>'
        : m.best ? '<button type="button" class="y" data-bkadd>Add refund</button><button type="button" data-bkform>Change</button><button type="button" class="sk" data-skip>Not mine</button>'
        : '<button type="button" class="y" data-bkform>Pick it</button><button type="button" class="sk" data-skip>Not mine</button>';
      return '<div class="sm-card" data-key="' + esc(it.key) + '"><div class="sm-top"><span class="sm-pair">' + ic + cic + '</span><span class="sm-txt"><b>' + esc(title) + '</b><span>' + esc([it.payee, where].filter(Boolean).join(' · ')) + '</span></span><span class="sm-when">' + esc(when) + '</span></div>' +
        '<div class="sm-flag rec">' + esc(flag) + '</div><div class="sm-btns">' + btns + '</div></div>';
    };
    const drawList = () => {
      read();
      const w = waiting(), u = unread(), ok = w.filter(x => ready(x) && !isDup(x) && !tripAsk(x));
      body.innerHTML = (w.length ? w.map(card).join('') : '<p class="sm-none">Nothing waiting. New payments will show up here and as notifications.</p>') +
        (u.length ? '<button type="button" class="sm-unread" data-unread><span class="sm-ui">!</span><span class="co-st"><b>Couldn’t read ' + u.length + ' text' + (u.length > 1 ? 's' : '') + '</b><span>Add it yourself, or send it so RuPeace learns it</span></span><span>Open</span></button>' : '') +
        (ok.length > 1 ? '<button type="button" class="btn primary co-btn" data-all>Add all ' + ok.length + '</button>' : '');
    };
    const one = key => Q.find(x => x.key === key);
    body.addEventListener('click', async e => {
      const cd = e.target.closest('[data-key]'), it = cd && one(cd.dataset.key);
      if (e.target.closest('[data-all]')) {
        let n = 0;
        for (const x of waiting().filter(y => ready(y) && !isDup(y) && !tripAsk(y))) { try { await addOne(x); n++; } catch (err) { /* stays */ } }
        App.toast(n + ' added from bank messages'); drawList(); return App.refresh();
      }
      if (e.target.closest('[data-unread]')) return unreadSheet(d);
      if (!it) return;
      if (e.target.closest('[data-add]')) {
        if (!ready(it)) return change(it, d);
        try { await addOne(it); App.toast((isRec(it) ? 'Confirmed · ' : 'Added · ') + App.inr(it.amount)); drawList(); App.refresh(); } catch (err) { App.fail(err); }
      } else if (e.target.closest('[data-dup]')) { A().smsMark(JSON.stringify([it.key]), 'ignored'); App.toast('Left out: already in RuPeace'); drawList(); }
      else if (e.target.closest('[data-plain]')) {                   // not the match: its own entry
        const x = Object.assign({}, it); delete x.match; A().smsUpdate(JSON.stringify(x));
        if (!ready(x)) return change(x, d);
        try { await addOne(x); App.toast('Added · ' + App.inr(x.amount)); drawList(); App.refresh(); } catch (err) { App.fail(err); }
      } else if (e.target.closest('[data-change]')) change(it, d);
      else if (e.target.closest('[data-tsettle]')) {                // p99
        const x = tripAsk(it); if (!x) return;
        try { await settleOne(it, x); App.toast('Settle-up · ' + App.inr(it.amount) + (x.toUs ? ' from ' : ' to ') + App.trip.nameOf(x.ev, x.k)); await loadTrips(); drawList(); App.refresh(); } catch (err) { App.fail(err); }
      }
      else if (e.target.closest('[data-skip]')) { A().smsMark(JSON.stringify([it.key]), 'ignored'); drawList(); }
      else if (e.target.closest('[data-pick]')) pickAccount(it, () => drawList());
      else if (e.target.closest('[data-rec]')) toRecurring(it, d);
      else if (e.target.closest('[data-fx]')) addForeign(it, d);
      else if (e.target.closest('[data-bkadd]')) {
        try { await addOne(it); App.toast('Refund added · ' + App.inr(it.amount)); await loadBuys(true); drawList(); App.refresh(); } catch (err) { App.fail(err); }
      } else if (e.target.closest('[data-bkform]')) backForm(it, d, buyFor(it).best);
      else if (e.target.closest('[data-bkkeep]')) keepBoth(it, d, () => drawList());
      else if (e.target.closest('[data-bkcancel]')) cancelBoth(it, () => drawList());
    });
    drawList();
    if (waiting().some(isBack)) loadBuys(true).then(() => { if (d.open) drawList(); });
    if (EVS.some(e => App.trip && App.trip.of(e))) loadTrips().then(() => { if (d.open) drawList(); });   // p99
    return d;
  };

  /* Change: the entry screen, filled in from the text; saving it marks the text done and learns the pick */
  const change = (it, sheet) => {
    if (isBack(it)) { if (sheet) sheet.close2(); loadBuys().then(() => backForm(it, null, buyFor(it).best)); return; }   // a refund text: the refund form (p94)
    if (sheet) sheet.close2();
    const b = bodyOf(it);
    const preset = { date: b.date, type: b.type, category_id: b.category_id || null, account_id: b.account_id || null, to_account_id: b.to_account_id || null, method: b.method || null, savings_id: b.savings_id || null };
    if (b.type === 'expense') { if (b.for_id) preset.for_id = b.for_id; if (b.event_id) preset.event_id = b.event_id; }   // p97: as guessed; the form's own guesses otherwise
    setTimeout(() => App.quickAdd({ preset, amount: it.amount, desc: it.payee || '', extra: { source: 'sms' },
      onSaved: saved => { learn(it, saved); A().smsMark(JSON.stringify([it.key]), 'done'); } }), sheet ? 230 : 0);
  };

  /* p93: an autopay set up -> the Recurring form filled in from the text; a spend in foreign money -> the Add form with
     everything but the rupees. Saving marks the text done; closing leaves it waiting in From messages. */
  const perWord = f => f === 'monthly' ? ' a month' : f === 'yearly' ? ' a year' : f === 'quarterly' ? ' a quarter' : f === 'weekly' ? ' a week' : '';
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
    const text = 'From ' + esc(bank(it)) + '’s text: <b>autopay set up for ' + esc(name || 'a payment') + ', ' + esc(App.inr(it.amount)) + esc(perWord(freq)) + (startWord(it) ? ' ' + esc(startWord(it)) : '') + '</b>. Check it and tap Add. The monthly debit texts will then match it.';
    setTimeout(() => App.phAdd.recurring(preset, { title: 'New recurring entry', note: note(text),
      onSaved: () => { A().smsMark(JSON.stringify([it.key]), 'done'); it.state = 'done'; paintStrip(); pushContext(); } }), sheet ? 230 : 0);
  };
  const addForeign = (it, sheet) => {
    if (sheet) sheet.close2();
    const a = acct(it.account_id), me = App.me();
    const preset = { type: 'expense', category_id: it.category_id || null, account_id: it.account_id || null, method: method(it), person_id: (a && a.owner_id) || (me ? me.id : null) };
    const fb = bodyOf(it); if (fb.for_id) preset.for_id = fb.for_id; if (fb.event_id) preset.event_id = fb.event_id;   // p97
    const text = 'From ' + esc(bank(it)) + '’s text: <b>' + esc(it.fx) + ' spent on your ' + (it.card || (a && a.kind === 'card') ? 'card' : 'account') + (it.payee ? ' at ' + esc(it.payee) : '') + '</b>. Put in the rupees the bank charged; it’s on the next card text or the statement.';
    setTimeout(() => App.quickAdd({ preset, amount: null, desc: it.payee || '', extra: { source: 'sms' }, note: note(text),
      onSaved: saved => { learn(it, saved); A().smsMark(JSON.stringify([it.key]), 'done'); it.state = 'done'; paintStrip(); } }), sheet ? 230 : 0);
  };

  /* A card or account it hasn't seen: pick it once; its digits are remembered (and kept on the account when it has none) */
  const pickAccount = (it, after) => {
    const list = (App.opt.accounts || []).filter(a => a.active !== 0).sort((x, y) => (it.card ? (y.kind === 'card') - (x.kind === 'card') : (x.kind === 'card') - (y.kind === 'card')) || x.name.localeCompare(y.name));
    const from = !it.account_id && (it.type === 'transfer' || it.flag === 'from' || !it.last4);   // a card bill the card texted, money into PPF…: which account paid it
    const list0 = from ? (App.opt.accounts || []).filter(a => a.active !== 0 && a.kind !== 'card' && a.id !== it.to_account_id) : null;
    const d = App.bsheet({ title: from ? 'Which account paid it?' : 'Which ' + (it.card ? 'card' : 'account') + ' ends in ' + (it.last4 || '?') + '?', cls: 'qa sm-pick', focus: false, body:
      '<div class="ph-card ph-list">' + (list0 || list).map(a => '<button type="button" class="ph-row" data-acc="' + a.id + '"><span class="ic" style="--h:' + (a.kind === 'card' ? '#c0504f' : App.hue(a.name)) + '">' + App.ico(a.kind === 'card' ? 'card' : a.kind === 'cash' ? 'money' : 'bank') + '</span><span class="nm"><b>' + esc(a.name) + '</b><span>' + esc(a.last4 ? 'ends in ' + a.last4 : a.kind) + '</span></span></button>').join('') + '</div>' +
      (from ? '' : '<p class="sm-note">RuPeace remembers it: texts ending ' + esc(it.last4 || '') + ' go here from now on.</p>') });
    d.addEventListener('click', async e => {
      const r = e.target.closest('[data-acc]'); if (!r) return;
      const id = Number(r.dataset.acc), a = acct(id);
      if (it.last4 && !from) { const L = links(); L[it.last4] = id; ls.set('rp.sms.links', L); saveLearn(); }
      if (!from && a && !a.last4 && it.last4 && /^\d{4}$/.test(it.last4)) { try { await App.api.put('/api/setup/accounts/' + id, { last4: it.last4 }); await App.loadOptions(); } catch (err) { /* the link above is enough */ } }
      it.account_id = id; it.flag = null;
      if (a && a.kind === 'card' && it.type === 'expense') it.card = true;
      A().smsUpdate(JSON.stringify(it));
      ctxSent = ''; pushContext();
      d.close2(); if (after) setTimeout(after, 220);
    });
  };

  /* Couldn't read: add it yourself, send it (numbers hidden) so the rules learn it, or let it go */
  const unreadSheet = parent => {
    if (parent) parent.close2();
    const u = unread();
    const d = App.bsheet({ title: 'Couldn’t read', cls: 'qa sm-sheet', focus: false, body:
      '<p class="sm-note">These look like bank texts, but RuPeace couldn’t tell the amount or whether money went out or came in.</p>' +
      u.map(it => '<div class="sm-card" data-key="' + esc(it.key) + '"><div class="sm-raw2">' + esc(it.body || '') + '</div><div class="sm-when2">' + esc(it.sender || '') + '</div>' +
        '<div class="sm-btns"><button type="button" class="y" data-self>Add it myself</button><button type="button" data-send>Send to learn</button><button type="button" class="sk" data-drop>Ignore</button></div></div>').join('') });
    d.addEventListener('click', e => {
      const cd = e.target.closest('[data-key]'), it = cd && u.find(x => x.key === cd.dataset.key); if (!it) return;
      if (e.target.closest('[data-self]')) { A().smsMark(JSON.stringify([it.key]), 'ignored'); d.close2(); setTimeout(() => App.quickAdd({ preset: { date: it.date }, extra: { source: 'sms' } }), 230); }
      else if (e.target.closest('[data-send]')) {
        const masked = String(it.body || '').replace(/\d/g, '9');       // every number hidden: the pattern is what is needed
        location.href = 'mailto:app.rupeace@gmail.com?subject=' + encodeURIComponent('A bank text RuPeace could not read (' + RuSender(it.sender) + ')') + '&body=' + encodeURIComponent(masked);
        A().smsMark(JSON.stringify([it.key]), 'ignored'); cd.remove();
      } else if (e.target.closest('[data-drop]')) { A().smsMark(JSON.stringify([it.key]), 'ignored'); cd.remove(); }
    });
  };
  const RuSender = s => String(s || '').replace(/^[A-Z0-9]{2}-/i, '').replace(/-[A-Z]$/i, '');

  /* a notification's Change / Pick the card / tap */
  const takeOpen = () => {
    let o; try { o = JSON.parse(A().smsTakeOpen() || 'null'); } catch (e) { o = null; }
    if (!o || !o.key) return;
    read();
    const it = Q.find(x => x.key === o.key);
    if (!it || it.state !== 'new') return review();
    if (o.mode === 'recurring') toRecurring(it, null);
    else if (o.mode === 'fx') addForeign(it, null);
    else if (o.mode === 'change') change(it, null);
    else if (o.mode === 'bkcancel') loadBuys(true).then(() => cancelBoth(it, null));
    else if (o.mode === 'bkkeep') loadBuys(true).then(() => keepBoth(it, null, null));
    else if (o.mode === 'pick') pickAccount(it, () => review());
    else review();
  };
  window.RuPeaceSmsOpen = () => {                                // after the lock, never under or over it
    const go = () => { if (App.opt && !document.querySelector('.hx')) takeOpen(); };
    if (App.whenUnlocked) App.whenUnlocked(go); else go();
  };
  window.RuPeaceSmsChanged = async () => {
    if (!App.opt || document.querySelector('.hx')) return;
    read();
    const n = await saveApproved();
    if (n) { App.toast(n + ' added from bank messages'); App.refresh(); } else paintStrip();
  };

  /* ---------- the Account page: Bank messages (1) ---------- */
  const status = () => {
    const s = state(); if (!s.on) return 'Off · add entries from bank texts';
    read();
    const ym = App.today().slice(0, 7), n = Q.filter(it => it.date && it.date.slice(0, 7) === ym && it.state !== 'balance').length, u = unread().length;
    return 'On · ' + n + ' text' + (n === 1 ? '' : 's') + ' read this month' + (u ? ' · ' + u + ' couldn’t' : '') + (s.notify ? '' : ' · notifications off');
  };
  const settings = opts => {                                      // opts.stay: stay on this screen afterwards (the setup step)
    const s = state();
    const tick = t => '<li><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' + t + '</li>';
    const d = App.bsheet({ title: 'Bank messages', cls: 'qa sm-set', focus: false, body:
      '<div class="sm-hero"><span class="sm-big">' + MSG + '</span><h3>Add entries from bank SMS</h3><p>RuPeace reads money texts from your bank and cards, works out the type, category and account, and asks you to confirm.</p></div>' +
      '<ul class="sm-ticks">' + tick('Only bank, card and UPI texts. Chats, OTPs and offers are skipped.') + tick('Read on this phone only; nothing is saved until you confirm.') + tick(s.on ? 'Turn it off here any time; entries already added stay.' : 'Android asks twice: SMS, then notifications.') + '</ul>' +
      (s.on ? '<p class="sm-stat">' + esc(status()) + '</p>' + (s.notify ? '' : '<p class="sm-note">Notifications are off for RuPeace, so texts wait on Home. Turn them on in the phone’s settings › Apps › RuPeace › Notifications.</p>') +
          '<button type="button" class="btn co-btn" data-off>Turn off</button>'
        : '<label class="sm-tg"><span><b>Also bring in today’s earlier texts</b><small>From midnight; each one still waits for you to confirm</small></span><input type="checkbox" data-back checked></label>' +
          '<div class="qa-err" role="alert" data-err></div><button type="button" class="btn primary co-btn" data-on>Allow messages</button>') });
    const on = d.querySelector('[data-on]'), off = d.querySelector('[data-off]');
    if (on) on.onclick = async () => {
      on.disabled = true; on.textContent = 'Waiting for Android…';
      ctxSent = ''; await pushContext();
      const r = await RPDrive.native('smsEnable', { since: d.querySelector('[data-back]').checked ? new Date(App.today() + 'T00:00:00').getTime() : 0 });
      if (!r.ok) { d.querySelector('[data-err]').textContent = r.error === 'denied' ? 'Android didn’t allow reading SMS. You can try again, or allow it in the phone’s settings › Apps › RuPeace › Permissions.' : (r.error || 'Couldn’t turn it on'); on.disabled = false; on.textContent = 'Allow messages'; return; }
      d.close2();
      App.toast(r.found ? 'Bank messages on · ' + r.found + ' from today to confirm' : 'Bank messages on');
      if (opts && opts.stay) App.refresh(); else { location.hash = '#/home'; setTimeout(() => App.refresh(), 250); }
    };
    if (off) off.onclick = () => { A().smsOff(); d.close2(); App.toast('Bank messages off'); App.refresh(); };
  };

  /* the bank's last balance for an account (from texts in the last 10 days), for the month close-off */
  const lastBal = id => {
    if (!available()) return null;
    if (!Q.length) read();
    const a = acct(id); if (!a || a.kind === 'card') return null;
    const L = links(), digits = [a.last4].concat(Object.keys(L).filter(d => L[d] === a.id)).filter(Boolean).map(String);
    const hit = Q.filter(it => it.bal != null && it.last4 && digits.some(d => d.endsWith(it.last4) || String(it.last4).endsWith(d)) && Date.now() - it.ts < 10 * 864e5).sort((x, y) => y.ts - x.ts)[0];
    if (!hit) return null;
    const t = new Date(hit.ts);
    return { bal: hit.bal, when: t.getDate() + ' ' + App.MN[t.getMonth()] };
  };

  App.sms = { learnChanged: () => { saveLearn(); ctxSent = ''; pushContext(); }, available, on: () => available() && !!state().on, home, review, settings, status, lastBal, icon: () => MSG, push: pushContext };
})();
