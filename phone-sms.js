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
  /* Kept in the family's Sheet too (settings learn.<person id>, merged entry by entry: google/server/sync.js
     syncMergeLearn_), so a new phone or a reinstall starts knowing it: payee -> [type, cat, sav] or, mid-streak,
     [type, cat, sav, r type, r cat, r sav, n]. Picks that point at something made offline (a negative id) go up once
     they have their real id. */
  const learnKey = () => { const me = App.me(); return me && me.id > 0 ? 'learn.' + me.id : ''; };
  const canon = v => JSON.stringify(['c', 'a'].map(p => Object.keys((v && v[p]) || {}).sort().map(k => [k, v[p][k]])));
  const okP = p => !!p && !!p[0] && p[1] >= 0 && p[2] >= 0;
  const learnRow = () => {
    const c = {}, a = {};
    Object.entries(learnt()).slice(-600).forEach(([k, v]) => { if (okP(v.d)) c[k] = okP(v.r) ? v.d.concat(v.r, [v.n]) : v.d.slice(); });
    Object.entries(links()).forEach(([d, id]) => { if (Number(id) > 0) a[d] = Number(id); });
    return { c, a };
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
  const loadLearn = async () => {
    const k = learnKey(); if (!k || learnLoaded === k) return;
    let v; try { v = (await App.api.get('/api/settings/' + k)).value; } catch (e) { return; }
    const L = learnt(), N = links();
    if (v && typeof v === 'object') {
      Object.entries(v.c || {}).forEach(([p, x]) => { const r = fromRow(x); if (!L[p] && r) L[p] = r; });
      Object.entries(v.a || {}).forEach(([d, id]) => { if (!N[d] && Number(id) > 0) N[d] = Number(id); });
      learnSent = canon(v);
    }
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
    const me = App.me(), votes = {};
    for (const o of (App.opt.people || []).filter(p => p.id > 0 && me && p.id !== me.id)) {
      let v; try { v = (await App.api.get('/api/settings/learn.' + o.id)).value; } catch (e) { continue; }
      Object.entries((v && v.c) || {}).forEach(([p, x]) => { const r = fromRow(x); if (!r) return; const t = JSON.stringify(r.d); (votes[p] = votes[p] || {})[t] = (votes[p][t] || 0) + 1; });
    }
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
    const fbE = cats.find(c => c.type === 'expense' && /\bmisc|sundry/i.test(c.name)), fbI = cats.find(c => c.type === 'income' && /other income/i.test(c.name));
    const ctx = { accounts, hints, learn, cash: cash ? cash.id : 0, fallback: { expense: pick(fbE), income: pick(fbI) },
      skipSenders: ls.get('rp.sms.skipSenders', []), rules: { banks: R.banks || [], skip: R.skip || '' } };
    try {
      const t = App.today(), shift = n => { const d = new Date(t + 'T00:00:00'); d.setDate(d.getDate() + n); return App.ymd(d); };
      const r = await App.api.get('/api/ledger?' + App.qs({ from: shift(-5), to: shift(10) }));
      const hm = iso => { if (!iso) return ''; const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); };
      ctx.expect = (r.entries || []).filter(e => e.status === 'pending' && e.account_id).map(e => ({ id: e.id, date: e.date, amount: e.amount, account_id: e.account_id, type: e.type, name: e.description || e.category || e.type }));
      ctx.recent = (r.entries || []).filter(e => e.status === 'done' && e.account_id && e.date >= shift(-2) && e.date <= t).map(e => ({ id: e.id, date: e.date, amount: e.amount, account_id: e.account_id, name: e.description || e.category || '', at: hm(e.created_at) }));
    } catch (e) { /* matching waits for the next time */ }
    // icons: every category this family has, the two account icons and the four types
    const want = {};
    cats.forEach(c => { want[iconRef(c)] = [App.icoPath(App.iconKey(c.name, c.type)), App.hue(c.name)]; });
    want['@bank'] = [App.icoPath('bank'), '#4e7fd1']; want['@card'] = [App.icoPath('card'), '#c0504f'];
    const tWant = {}; Object.keys(TYPES).forEach(t => { tWant[t] = [typePath(t), TYPES[t][0]]; });
    let drew = false;
    for (const [k, [p, h]] of Object.entries(Object.assign({}, want, Object.fromEntries(Object.entries(tWant).map(([t, v]) => ['type:' + t, v]))))) {
      if (!icons[k]) { icons[k] = await draw(p, h); drew = true; }
    }
    if (drew) ls.set('rp.sms.icons', icons);
    const body = JSON.stringify(ctx);
    if (body === ctxSent && !drew) return;
    ctxSent = body;
    ctx.icons = Object.fromEntries(Object.keys(want).map(k => [k, icons[k] || '']));
    ctx.types = Object.fromEntries(Object.keys(TYPES).map(t => [t, icons['type:' + t] || '']));
    try { A().smsSetContext(JSON.stringify(ctx)); } catch (e) { /* older app */ }
  };

  /* ---------- the queue: save what was approved, keep what waits ---------- */
  let Q = [];
  const read = () => { try { const r = JSON.parse(A().smsQueue()); Q = r.queue || []; const sk = JSON.parse(r.skip || '[]'); if (sk.length) ls.set('rp.sms.skipPayees', Array.from(new Set(ls.get('rp.sms.skipPayees', []).concat(sk)))); } catch (e) { Q = []; } return Q; };
  const waiting = () => Q.filter(it => it.state === 'new');
  const unread = () => Q.filter(it => it.state === 'unread');
  const method = it => { const a = acct(it.account_id), b = String(it.body || '').toLowerCase();
    return a && a.kind === 'card' ? 'Credit card' : /\bupi\b|vpa/.test(b) ? 'UPI' : /neft|imps|rtgs/.test(b) ? 'Bank transfer' : /debit card|\bpos\b/.test(b) ? 'Debit card' : /atm|cash w/.test(b) ? 'Cash' : 'Other'; };
  const bodyOf = (it, o) => {
    const t = (o && o.type) || it.type, me = App.me();
    const b = { date: it.date, type: t, amount: it.amount, account_id: it.account_id || null, description: it.payee || '', person_id: me ? me.id : null, source: 'sms' };
    if (t === 'transfer') b.to_account_id = it.to_account_id || null; else { b.category_id = it.category_id || null; if (t !== 'income') b.method = method(it); }
    if (t === 'savings') b.savings_id = it.savings_id || null;
    return Object.assign(b, o || {});
  };
  const learn = (it, b) => {
    const k = pkey(it.payee); if (!k || !b) return;
    const L = learnt(), nv = step(L[k] || (fam[k] ? { d: fam[k] } : null), tup(b)); delete L[k]; L[k] = nv; ls.set('rp.sms.learn', L);   // newest last (the Sheet keeps the newest 600)
    saveLearn();
  };
  const ready = it => it.type === 'transfer' ? !!it.account_id && !!it.to_account_id : !!it.account_id && !!it.category_id;
  const isRec = it => it.match && it.match.kind === 'rec', isDup = it => it.match && it.match.kind === 'dup';
  /* one text into RuPeace: confirm its matching recurring row, or a new entry */
  const addOne = async it => {
    if (isRec(it)) {
      const id = it.match.id;
      try {
        const ch = {}; if (Math.abs(Number(it.match.amount) - it.amount) > 0.004) ch.amount = it.amount; if (it.date && it.date !== it.match.date) ch.date = it.date;
        if (Object.keys(ch).length) await App.api.put('/api/ledger/' + id, ch);
        await App.api.post('/api/ledger/' + id + '/confirm', {});
      } catch (e) { if (!/already confirmed/i.test(e.message || '')) throw e; }   // confirmed already: the text was the same payment
    } else { await App.api.post('/api/ledger', bodyOf(it)); learn(it, bodyOf(it)); }
    A().smsMark(JSON.stringify([it.key]), 'done'); it.state = 'done';
  };
  let saving = false;
  const saveApproved = async () => {
    if (saving) return 0; saving = true;
    let n = 0;
    try {
      for (const it of Q.filter(x => x.state === 'approved')) {
        try { await addOne(it); n++; }
        catch (e) { it.state = 'new'; A().smsUpdate(JSON.stringify(it)); }   // something missing (a category): back to the list to fix
      }
    } finally { saving = false; }
    return n;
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
    const sub = w.length ? w.slice(0, 3).map(it => App.inr(it.amount) + ' ' + (it.payee || it.cat || '')).join(', ') : u.length + ' text' + (u.length > 1 ? 's' : '') + ' couldn’t be read';
    host.innerHTML = '<button type="button" class="sm-strip" data-sms-open><span class="sm-si">' + MSG + '</span><span class="co-st"><b>From messages · ' + (w.length ? w.length + ' to confirm' : 'check') + '</b><span>' + esc(sub) + '</span></span><span class="sm-go">Review</span></button>';
    host.querySelector('[data-sms-open]').onclick = () => review();
  };

  /* ---------- the review list (6) ---------- */
  const review = () => {
    read();
    const d = App.bsheet({ title: 'From messages', cls: 'sm-sheet', focus: false, body: '<div data-sm-body></div>', onClose: () => setTimeout(() => { read(); paintStrip(); }, 220) });
    const body = d.querySelector('[data-sm-body]');
    const card = it => {
      const c = cat(it.category_id), a = acct(it.account_id);
      const title = App.inr(it.amount) + ' · ' + (it.type === 'transfer' ? (it.cat || 'Transfer') : c ? c.name : 'Pick a category');
      const where = a ? a.name + (it.last4 ? ' ••' + it.last4 : '') : it.last4 ? (it.card ? 'card' : 'account') + ' ••' + it.last4 : '';
      const need = !it.account_id ? (it.type === 'transfer' || it.flag === 'from' || !it.last4 ? 'from' : it.card ? 'card' : 'account') : '';   // no digits in the text: which account paid
      const t = new Date(it.ts), when = it.date === App.today() ? t.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : App.MN[t.getMonth()] + ' ' + t.getDate();
      const m = it.match, mline = isRec(it) ? (Math.abs(m.amount - it.amount) > 0.004 ? 'Your recurring ' + m.name + ' was ' + App.inr(m.amount) : 'Matches your recurring ' + m.name)
        : isDup(it) ? 'You already added ' + App.inr(m.amount) + ' ' + m.name + (m.at ? ' at ' + m.at : '') : '';
      if (mline && !need) return '<div class="sm-card" data-key="' + esc(it.key) + '"><div class="sm-top"><span class="sm-pair">' + typeIco(it.type) + catIco(it) + '</span><span class="sm-txt"><b>' + esc(title) + (isRec(it) ? ' <span class="sm-rec" title="Recurring">' + REC + '</span>' : '') + '</b><span>' + esc([it.payee, where].filter(Boolean).join(' · ')) + '</span></span><span class="sm-when">' + esc(when) + '</span></div>' +
        '<div class="sm-flag ' + (isRec(it) ? 'rec' : 'dup') + '">' + esc(mline) + '</div>' +
        '<div class="sm-btns">' + (isRec(it) ? '<button type="button" class="y" data-add>Confirm</button><button type="button" data-plain>Not this</button>' : '<button type="button" class="y" data-dup>Duplicate</button><button type="button" data-plain>Add anyway</button>') + '</div></div>';
      return '<div class="sm-card" data-key="' + esc(it.key) + '"><div class="sm-top"><span class="sm-pair">' + typeIco(it.type) + catIco(it) + '</span><span class="sm-txt"><b>' + esc(title) + '</b><span>' + esc([it.payee, where].filter(Boolean).join(' · ')) + '</span></span><span class="sm-when">' + esc(when) + '</span></div>' +
        (need === 'from' ? '<div class="sm-flag">Which account paid this?</div>' : need ? '<div class="sm-flag">A' + (need === 'card' ? ' card' : 'n account') + ' RuPeace hasn’t seen (ending ' + esc(it.last4 || '?') + '): which one is it?</div>' : '') +
        '<div class="sm-btns">' + (need ? '<button type="button" class="y" data-pick>Pick ' + (need === 'card' ? 'card' : 'account') + '</button>' : '<button type="button" class="y" data-add>Add</button>') +
        '<button type="button" data-change>Change</button><button type="button" class="sk" data-skip>Skip</button></div></div>';
    };
    const drawList = () => {
      read();
      const w = waiting(), u = unread(), ok = w.filter(x => ready(x) && !isDup(x));
      body.innerHTML = (w.length ? w.map(card).join('') : '<p class="sm-none">Nothing waiting. New payments will show up here and as notifications.</p>') +
        (u.length ? '<button type="button" class="sm-unread" data-unread><span class="sm-ui">!</span><span class="co-st"><b>Couldn’t read ' + u.length + ' text' + (u.length > 1 ? 's' : '') + '</b><span>Add it yourself, or send it so RuPeace learns it</span></span><span>Open</span></button>' : '') +
        (ok.length > 1 ? '<button type="button" class="btn primary co-btn" data-all>Add all ' + ok.length + '</button>' : '');
    };
    const one = key => Q.find(x => x.key === key);
    body.addEventListener('click', async e => {
      const cd = e.target.closest('[data-key]'), it = cd && one(cd.dataset.key);
      if (e.target.closest('[data-all]')) {
        let n = 0;
        for (const x of waiting().filter(y => ready(y) && !isDup(y))) { try { await addOne(x); n++; } catch (err) { /* stays */ } }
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
      else if (e.target.closest('[data-skip]')) { A().smsMark(JSON.stringify([it.key]), 'ignored'); drawList(); }
      else if (e.target.closest('[data-pick]')) pickAccount(it, () => drawList());
    });
    drawList();
    return d;
  };

  /* Change: the entry screen, filled in from the text; saving it marks the text done and learns the pick */
  const change = (it, sheet) => {
    if (sheet) sheet.close2();
    const b = bodyOf(it);
    const preset = { date: b.date, type: b.type, category_id: b.category_id || null, account_id: b.account_id || null, to_account_id: b.to_account_id || null, method: b.method || null, savings_id: b.savings_id || null };
    setTimeout(() => App.quickAdd({ preset, amount: it.amount, desc: it.payee || '', extra: { source: 'sms' },
      onSaved: saved => { learn(it, saved); A().smsMark(JSON.stringify([it.key]), 'done'); } }), sheet ? 230 : 0);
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
    if (o.mode === 'change') change(it, null);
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
  const settings = () => {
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
      location.hash = '#/home'; setTimeout(() => App.refresh(), 250);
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

  App.sms = { available, home, review, settings, status, lastBal, icon: () => MSG, push: pushContext };
})();
