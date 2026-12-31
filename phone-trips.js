/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* Shared trips (p99): App.trip — an event shared with others, how its spends are split and settled up.
   Used by the add sheet (phone-add.js), the event sheet (phone-ahead-setup.js) and Bank messages (phone-sms-queue.js, phone-sms-review.js). */
(function () {
'use strict';
const App = window.App;

/* ---------- Shared trips (p99): an event shared with others. Its spends are split between "us" and the others on it
   (names only); only our part is spending. A spend we paid stays whole (the bank matches it) and its others' part is a
   linked row with a minus amount and no account (refund_of = the spend, split {k:'o'}); a spend someone else paid is
   our part only, with no account. A settle-up is a transfer with only our side (split {set: key}). ---------- */
App.trip = (() => {
  const r2 = x => Math.round(x * 100) / 100;
  const of = ev => { if (!ev || !ev.shared) return null; try { const s = JSON.parse(ev.shared); return s && s.on !== false && Array.isArray(s.p) && s.p.length ? s : null; } catch (e) { return null; } };
  const on = ev => { try { const s = JSON.parse(ev.shared || ''); return s && Array.isArray(s.p) && s.p.length ? Object.assign({}, ev, { shared: JSON.stringify(Object.assign({}, s, { on: true })) }) : null; } catch (e) { return null; } };   // the event as if shared (its sharing turned off)
  const people = ev => { const s = of(ev); return s ? [{ k: 'us', n: 'Us', s: Number(s.us) || 1 }].concat(s.p.map(p => ({ k: p.k, n: p.n, s: Number(p.s) || 1 }))) : []; };
  const nameOf = (ev, k) => (k === 'us' ? 'You' : ((of(ev) || { p: [] }).p.find(p => p.k === k) || {}).n || 'Someone');
  const spec = e => { try { const x = JSON.parse((e && e.split) || ''); return x && typeof x === 'object' ? x : null; } catch (x) { return null; } };
  const COLORS = ['#7c5cd6', '#d0782a', '#3a86c8', '#c2477a', '#5d9b3c', '#a36b2b'];
  const color = (ev, k) => (k === 'us' ? '#0f9488' : COLORS[Math.max(0, (of(ev) || { p: [] }).p.findIndex(p => p.k === k)) % COLORS.length]);
  const face = (ev, k, cls) => '<span class="' + (cls || '') + ' trip-face" style="background:' + color(ev, k) + '">' + App.esc(k === 'us' ? 'U' : (nameOf(ev, k) || '?').trim().charAt(0).toUpperCase()) + '</span>';
  /* each key's part of a bill t: exact amounts (a), or by shares (w; default everyone at their shares). Paise left over by rounding go to the last one */
  const parts = (t, sp, ev) => {
    const out = {};
    if (sp && sp.a) { Object.keys(sp.a).forEach(k => { if (Number(sp.a[k]) > 0) out[k] = r2(Number(sp.a[k])); }); return out; }
    const w = (sp && sp.w) || Object.fromEntries(people(ev).map(p => [p.k, p.s]));
    const keys = Object.keys(w).filter(k => Number(w[k]) > 0), tot = keys.reduce((x, k) => x + Number(w[k]), 0);
    if (!tot) return out;
    let left = Math.round(t * 100);
    keys.forEach((k, i) => { const c = i === keys.length - 1 ? left : Math.round(t * 100 * Number(w[k]) / tot); out[k] = c / 100; left -= c; });
    return out;
  };
  /* who paid how much of a bill t: several (py, when two or more paid: core/phone-split.js) or the one who paid (by) */
  const payOf = (sp, t) => {
    if (sp && sp.py && typeof sp.py === 'object') { const o = {}; Object.keys(sp.py).forEach(k => { const a = r2(Number(sp.py[k]) || 0); if (a > 0) o[k] = a; }); if (Object.keys(o).length) return o; }
    return sp && sp.by ? { [sp.by]: r2(Number(t) || 0) } : {};
  };
  /* "Us and Kiran", "You, Kiran and Dev": who paid a spend several paid (or a list of keys), names in the trip's order */
  const listNames = (ev, keys, us) => { const n = keys.map(k => (k === 'us' ? us || 'Us' : nameOf(ev, k))); return n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1] : n[0] || ''; };
  const payers = (ev, sp, us) => { const ks = people(ev).map(p => p.k).filter(k => sp && sp.py && Number(sp.py[k]) > 0); return listNames(ev, ks, us); };
  /* a spend's split as it will be saved, for a bill t: py holds what the others typed they paid; the main payer (by) pays
     the rest, unless what they paid was typed too (py[by]). One payer left: by, no py. off: paid more (−) or less (+)
     than the bill, when it does not add up */
  const resolve = (sp, t) => {
    if (!sp || !sp.py || typeof sp.py !== 'object') return sp;
    const main = sp.by || 'us', o = {}, T = Math.round((Number(t) || 0) * 100);
    let s = 0;
    Object.keys(sp.py).forEach(k => { const a = Math.round((Number(sp.py[k]) || 0) * 100); if (a > 0 && k !== main) { o[k] = a; s += a; } });
    const typedMain = sp.pf ? Math.round((Number(sp.py[main]) || 0) * 100) : 0;   // pf: what the main payer paid was typed
    let off = 0;
    if (typedMain > 0) { o[main] = typedMain; off = T - s - typedMain; }
    else if (T - s > 0) o[main] = T - s; else off = T - s;
    const out = Object.assign({}, sp); delete out.py; delete out.off; delete out.pf;
    const keys = Object.keys(o);
    if (keys.length === 1) out.by = keys[0];
    else if (keys.length > 1) { out.py = {}; keys.forEach(k => { out.py[k] = o[k] / 100; }); out.by = o.us > 0 ? 'us' : o[main] > 0 ? main : keys.sort((x, y) => o[y] - o[x])[0]; }
    else out.by = main;
    if (off) out.off = off / 100;
    return out;
  };
  /* what each one is owed (+) or owes (−) on the trip, from its spends, its settle-ups and what the others settled between them */
  const balances = (ev, entries) => {
    const net = {}, add = (k, x) => { net[k] = r2((net[k] || 0) + x); };
    let paid = 0, share = 0, total = 0;
    people(ev).forEach(p => { net[p.k] = 0; });
    (entries || []).filter(e => e.event_id === ev.id && e.status === 'done').forEach(e => {
      const sp = spec(e); if (!sp) return;
      if (sp.set) { const a = Number(e.amount) || 0; if (e.to_account_id && !e.account_id) { add(sp.set, a); add('us', -a); } else { add('us', a); add(sp.set, -a); } return; }
      if (sp.k || !sp.by || e.type !== 'expense') return;
      const t = Number(sp.t) || Number(e.amount) || 0, pt = parts(t, sp, ev);
      const pay = payOf(sp, t);
      Object.keys(pay).forEach(k => add(k, pay[k])); Object.keys(pt).forEach(k => add(k, -pt[k]));
      total += t; paid += pay.us || 0; share += pt.us || 0;
    });
    ((of(ev) || {}).done || []).forEach(x => { add(x.f, Number(x.a) || 0); add(x.t, -(Number(x.a) || 0)); });
    return { net, paid: r2(paid), share: r2(share), total: r2(total) };
  };
  /* the fewest payments that make it even: the one who owes most pays the one owed most, and so on */
  const settle = net => {
    const cr = Object.keys(net).filter(k => net[k] > 0.5).map(k => ({ k, a: net[k] })).sort((x, y) => y.a - x.a);
    const dr = Object.keys(net).filter(k => net[k] < -0.5).map(k => ({ k, a: -net[k] })).sort((x, y) => y.a - x.a);
    const out = [];
    dr.forEach(d => { const c = cr.find(x => x.a > 0.5 && Math.abs(x.a - d.a) <= 0.5); if (c) { out.push({ f: d.k, t: c.k, a: r2(d.a) }); d.a = 0; c.a = 0; } });   // one who owes just what another is owed: one payment
    for (const L of [dr, cr]) for (let x = L.length - 1; x >= 0; x--) if (L[x].a <= 0.5) L.splice(x, 1);
    let i = 0, j = 0;
    while (i < dr.length && j < cr.length) {
      const a = r2(Math.min(dr[i].a, cr[j].a));
      if (a > 0.5) out.push({ f: dr[i].k, t: cr[j].k, a });
      dr[i].a = r2(dr[i].a - a); cr[j].a = r2(cr[j].a - a);
      if (dr[i].a <= 0.5) i++; if (cr[j].a <= 0.5) j++;
    }
    return out;
  };
  /* after a spend on a shared trip is saved: its others' part (a spend we paid), made, changed or removed to fit */
  const others = async (id, b, ev, oldDate) => {
    if (!id) return;
    const sp = spec(b), row = Math.abs(Number(b.amount) || 0);
    let want = 0;                                                    // + the others owe us · − our share still owed (several paid)
    if (sp && sp.by === 'us' && !sp.k) { const t = sp.py ? Number(sp.t) || row : row, us = sp.py ? Number(sp.py.us) || 0 : row; want = r2(us - (parts(t, sp, ev).us || 0)); }
    const days = [b.date, oldDate || b.date].sort();
    let mine = [];
    try { mine = ((await App.api.get('/api/ledger?' + App.qs({ from: days[0], to: days[1] }))).entries || []).filter(e => e.refund_of === id && /"k":"o"/.test(e.split || '')); } catch (e) { /* made below */ }
    const body = { date: b.date, type: 'expense', category_id: b.category_id || null, description: (want < 0 ? 'Our share, paid by others' : 'Others’ share') + (b.description ? ' · ' + b.description : ''), amount: -want,
      refund_of: id, person_id: b.person_id || null, method: '', account_id: null, for_id: b.for_id || null, event_id: b.event_id || null, split: '{"k":"o"}' };
    if (Math.abs(want) > 0.004) { if (mine[0]) await App.api.put('/api/ledger/' + mine[0].id, body); else await App.api.post('/api/ledger', body); mine = mine.slice(1); }
    for (const x of mine) await App.api.del('/api/ledger/' + x.id);
  };
  /* every shared trip's to-get-back (+) or you-owe (−), for Worth: [{ev, net}] */
  const owed = async () => {
    const evs = ((await App.api.get('/api/events')).events || []).filter(of); if (!evs.length) return [];
    const from = evs.map(e => e.start_date).sort()[0], to = App.today();
    const ents = (await App.api.get('/api/ledger?' + App.qs({ from: App.addMonths(from.slice(0, 7), -2) + '-01', to: to < from ? from : to }))).entries || [];
    return evs.map(ev => ({ ev, net: balances(ev, ents).net.us || 0 })).filter(x => Math.abs(x.net) > 0.5);
  };
  /* the trip's people or shares changed: every spend split by shares gets its parts again (the others' part of a spend
     we paid; our part of one someone else paid, which is its amount) */
  const range = ev => ({ from: App.addMonths(String(ev.start_date).slice(0, 7), -2) + '-01', to: ev.end_date && ev.end_date > App.today() ? ev.end_date : App.today() });
  const entriesOf = async ev => ((await App.api.get('/api/ledger?' + App.qs(range(ev)))).entries || []).filter(e => e.event_id === ev.id);
  const resync = async ev => {
    if (!of(ev)) return 0;
    let n = 0;
    for (const e of await entriesOf(ev)) {
      const sp = spec(e); if (!sp || sp.k || sp.set || !sp.by || e.type !== 'expense') continue;
      const t = Number(sp.t) || Number(e.amount) || 0, mine = parts(t, sp, ev).us || 0;
      if (sp.by === 'us') { await others(e.id, e, ev); n++; }
      else {
        const ch = {}; if (Math.abs(mine - Number(e.amount)) > 0.004 && mine > 0) ch.amount = mine;
        if (sp.n !== nameOf(ev, sp.by)) ch.split = JSON.stringify(Object.assign({}, sp, { n: nameOf(ev, sp.by) }));   // renamed
        if (Object.keys(ch).length) { await App.api.put('/api/ledger/' + e.id, ch); n++; }
      }
    }
    return n;
  };
  /* is a trip person in any spend, settle-up or "done" on it? (then they can't be taken off) */
  const uses = async (ev, k) => {
    if (((of(ev) || {}).done || []).some(x => x.f === k || x.t === k)) return true;
    return (await entriesOf(ev)).some(e => { const sp = spec(e); return sp && !sp.k && (sp.by === k || sp.set === k || (sp.py && Number(sp.py[k]) > 0) || (sp.w && Number(sp.w[k]) > 0) || (sp.a && Number(sp.a[k]) > 0) || (sp.by && !sp.w && !sp.a)); });   // an even split has everyone
  };
  return { of, on, people, nameOf, spec, parts, payOf, resolve, payers, listNames, balances, settle, others, owed, face, color, resync, uses, entriesOf };
})();
})();
