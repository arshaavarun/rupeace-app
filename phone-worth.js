/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* Phone: the Worth tab (net worth, where the money is, when each loan ends), Events (#/events) and Bombs (#/bombs) and the first-run setup guide (#/welcome).
   Uses the same /api routes as everything else; adding things goes through App.phAdd (core/phone-ahead-setup.js). */
(function () {
'use strict';
const App = window.App;
const esc = App.esc;
const thisMonth = () => App.today().slice(0, 7);
const top = title => App.ph.topBar('<div class="ph-title">' + esc(title) + '</div>');
const tag = (t, cls) => '<span class="ph-tag ' + (cls || '') + '">' + esc(t) + '</span>';
const I = App.ps.I;                                                // left, plus, edit (phone-settings.js)
const topBar = (left, right) => '<div class="ph-top">' + left + '<span class="ah-right">' + (right || '') + App.avatar() + '</span></div>';   // an Ahead page: title, its +, the photo
const dLabel = iso => App.dm(iso) + (iso.slice(0, 4) !== App.today().slice(0, 4) ? ' ' + iso.slice(0, 4) : '');
const row = ({ href, ic, hue, title, sub, amt, small, smallCls }) => '<a class="ph-row" href="' + href + '"><span class="ic" style="--h:' + hue + '">' + ic + '</span>' +
  '<span class="nm"><b>' + esc(title) + '</b><span>' + esc(sub || '') + '</span></span><span class="am"><span class="amt">' + amt + '</span>' + (small ? '<small class="' + (smallCls || '') + '">' + esc(small) + '</small>' : '') + '</span></a>';

/* ================= Worth ================= */
/* Worth: wealth only. Net worth, where the money sits, and when each loan ends (approved: W2 with the L3 timeline).
   Planned expenses moved to their own page under Ahead (#/planned). */
const PAL = ['#4e9fd1', '#3fb58a', '#e0a24f', '#c77aa8', '#9a7fd8', '#3aaea3', '#dd7272', '#7466d4'];
App.phonePage('worth', {
  title: 'Worth',
  async render(el) {
    const cur = thisMonth();
    const [sv, ln, proj] = await Promise.all([App.api.get('/api/savings'), App.api.get('/api/loans'), App.api.get('/api/projection?months=12').catch(() => null)]);
    const loans = (ln.loans || []).filter(l => l.active !== 0 && l.status !== 'closed');
    const saved = (sv.totals && sv.totals.value_now) || 0, owed = (ln.family && ln.family.outstanding) || 0;
    const bank = proj ? proj.start || 0 : 0;
    const due = proj ? Math.max(0, Number(proj.card_due) || 0) : 0;      // Home shows bank and cash before the cards; here they are taken off, so it is said
    const net = bank + saved - owed;                                   // shared trips stay on their event, not in Worth
    /* where the money is: bank and cash, then each kind of savings */
    const parts = [['Bank and cash', Math.max(0, bank)]].concat((sv.pie || []).map(p => [p.label, Math.max(0, p.value)])).filter(p => p[1] > 0.5);
    const total = parts.reduce((t, p) => t + p[1], 0);
    const mix = total ? '<article class="ph-card wr-mix"><div class="hd"><div><h3>Where your money is</h3><small>' + App.money(total) + ' in all' + (due > 0.5 ? ' · ' + App.money(due) + ' card dues taken off' : '') + '</small></div></div>' +
      '<div class="wr-bar" role="img" aria-label="' + esc(parts.map(p => p[0] + ' ' + Math.round(p[1] / total * 100) + '%').join(', ')) + '">' +
      parts.map((p, i) => '<i style="width:' + (p[1] / total * 100).toFixed(2) + '%;background:' + PAL[i % PAL.length] + '"></i>').join('') + '</div>' +
      '<div class="wr-leg">' + parts.map((p, i) => '<span style="--c:' + PAL[i % PAL.length] + '"><b>' + esc(p[0]) + '</b> ' + Math.round(p[1] / total * 100) + '% · ' + App.money(p[1]) + '</span>').join('') + '</div></article>' : '';
    /* when each loan ends, on one line from today */
    const ending = loans.filter(l => l.repay !== 'interest' && l.loan_free).sort((x, y) => x.loan_free.localeCompare(y.loan_free));
    const io = loans.filter(l => l.repay === 'interest' || !l.loan_free);
    let tl = '';
    if (loans.length) {
      const last = ending.length ? ending[ending.length - 1].loan_free : cur, span = Math.max(1, App.monthsBetween(cur, last));
      const pos = ym => 4 + Math.max(0, Math.min(1, App.monthsBetween(cur, ym) / span)) * 88;
      /* a name goes under the line, or over it when something is already there (Today is, at the left end); no room on either: the side it covers less */
      const taken = [[[0, 11]], []], side = l => {
        const at = pos(l.loan_free), w = ((l.name + ' · ' + App.month(l.loan_free)).length * 6.3 + 8) / 3.2, cls = at > 70 ? ' r' : at < 22 ? ' l' : '', x = cls === ' r' ? at - w + 4 : cls ? at - 4 : at - w / 2;   // in % of a phone's card
        const over = taken.map(t => t.reduce((s, [p, q]) => s + Math.max(0, Math.min(q, x + w) - Math.max(p, x)), 0)), up = over[0] > 0 && over[1] < over[0] ? 1 : 0;
        taken[up].push([x, x + w]); return (up ? ' up' : '') + cls;
      };
      tl = '<article class="ph-card wr-loans"><div class="hd"><div><h3>Upcoming Milestones</h3><small>' + (!ending.length ? 'No end dates yet · ' : io.length ? '' : 'All clear by ' + esc(App.month(last)) + ' · ') + App.money(owed) + ' to go</small></div></div>' +
        (ending.length ? '<div class="wr-tl"><span class="wr-line"></span><span class="wr-now" title="Today"></span>' +
          ending.map((l, i) => '<a class="wr-dot" href="#/settings?s=loan&id=' + l.id + '" style="left:' + pos(l.loan_free).toFixed(1) + '%;--c:' + PAL[(i + 6) % PAL.length] + '" aria-label="' + esc(l.name + ', ends ' + App.month(l.loan_free) + ', ' + App.money(l.outstanding) + ' left') + '"></a>' +
            '<span class="wr-lab' + side(l) + '" style="left:' + pos(l.loan_free).toFixed(1) + '%">' + esc(l.name) + ' · ' + esc(App.month(l.loan_free)) + '</span>').join('') + '</div>' : '') +
        (io.length ? '<ul class="wr-io bl">' + io.map(l => '<li><b>' + esc(l.name) + '</b>: ' + (l.kind === 'family' ? (l.back_by ? 'hope to give back by ' + esc(App.month(l.back_by)) : 'given back whenever possible') : l.repay === 'interest' ? 'interest only' : 'no end date yet') + ', ' + App.money(l.outstanding) + '</li>').join('') + '</ul>' : '') + '</article>';
    }
    const none = !mix && !tl && Math.abs(net) < 0.5 && App.emptyCard ? App.emptyCard('worth') : '';
    el.className = 'ph ph-worth';
    el.innerHTML = top('Worth') +
      (App.guide ? App.guide.tip('worth', 'What you have minus what you owe.<br>A clear picture of how your money is diversified.') : '') +
      (none ? none : App.scene && App.scene.on('worthscales') ? App.scales.card({ bank, saved, owed }) :   // core/phone-scales.js
      '<section class="ph-hero"><div class="lbl"><span>Family net worth</span></div><div class="big' + (net < 0 ? ' neg' : '') + '">' + App.money(net) + '</div>' +
      '<div class="note">What&#39;s yours post what you owe.</div>' +
      '<div class="trio"><div>Bank &amp; cash<b>' + App.money(bank) + '</b></div><div>Savings<b>' + App.money(saved) + '</b></div><div>Loans<b>' + App.money(owed) + '</b></div></div></section>') +
      mix + tl +
      (!mix && !tl && !none ? '<div class="ph-card ph-empty">Add your savings and loans under <b>Ahead</b> (the last button below) to see where your money is and when each loan ends.</div>' : '');
  },
  after(el) { if (App.scene) App.scene.start(el); },
});

/* Planned expenses became Events (budgets) and Bombs (exact one-time amounts); an old link lands on Bombs. */
App.phonePage('planned', { title: 'Bombs', async render(el) { el.className = 'ph'; App.swap('#/bombs'); } });

/* Events (Ahead → Events): a budget for a trip or a festival, and what has been spent on it so far */
App.phonePage('events', {
  title: 'Events',
  async render(el) {
    const { events } = await App.api.get('/api/events');
    App.events = events;
    const dates = ev => { const a = ev.start_date, z = ev.end_date; if (!z) return 'From ' + dLabel(a) + ' · no end date'; if (z === a) return dLabel(a);
      return (a.slice(0, 7) === z.slice(0, 7) ? Number(a.slice(8)) : dLabel(a)) + ' – ' + dLabel(z); };
    const card = ev => {
      const pct = ev.budget > 0 ? Math.min(100, ev.spent / ev.budget * 100) : 0, over = ev.over > 0.5;
      const who = App.evForName ? App.evForName(ev) : '';
      const state = ev.state === 'on' ? tag(ev.def ? 'On now · your default' : 'On now', 'acc') : ev.state === 'ended' ? tag('Ended · not closed', 'warn') : ev.state === 'coming' ? '' : tag('Closed', '');
      return '<button type="button" class="ph-card ev-card' + (ev.state === 'done' ? ' done' : '') + '" data-ev="' + ev.id + '">' +
        '<span class="ev-h"><b>' + esc(ev.name) + '</b>' + state + '</span>' +
        '<span class="ev-d">' + esc(dates(ev) + (who ? ' · for ' + who : '') + ' · budget ' + App.money(ev.budget)) + '</span>' +
        '<span class="ph-bar' + (over ? ' over' : ' ev-bar') + '"><i style="width:' + pct.toFixed(1) + '%"></i></span>' +
        '<span class="ev-f"><span>' + (ev.count ? 'Spent ' + App.money(ev.spent) + ' · ' + ev.count + (ev.count > 1 ? ' spends' : ' spend') : 'Nothing spent yet') + '</span>' +
        (over ? tag(App.money(ev.over) + ' over', 'bad') : tag(App.money(ev.left) + ' left', 'good')) + '</span></button>';
    };
    const live = events.filter(e => e.state !== 'done'), past = events.filter(e => e.state === 'done');
    const def = events.find(e => e.def && e.state === 'on'), hid = App.evHiddenText ? App.evHiddenText() : '';
    el.className = 'ph ph-events';
    el.innerHTML = topBar('<div class="ph-title">Events</div>', '<button type="button" hidden data-pageplus data-newev aria-label="Add an event"></button>') +
      (App.guide ? App.guide.tip('events', 'An event is a trip, a festival or a wedding with a rough budget.<br>On its first day, you are prompted if all new spends you pay should tag to it automatically. If not, spends can be put on it manually.<br>It runs till its Until date, so you see how much is spent against the estimated budget.') : '') +
      (App.eventCard ? App.eventCard.main(live) : '') +      // the moving card first, on every page: nothing above it (owner, 24 Dec 2026)
      (hid && live.some(e => e.state === 'on' || e.state === 'ended') ? '<div class="ev-hidn">' + (App.evMuteIco || '') + '<span><b>' + esc(hid) + '</b><small>' + (def ? 'New spends still tag to ' + esc(def.name) : 'Spends can still be tagged to events manually') + '</small></span><button type="button" class="pss-pill" data-evshow>Show now</button></div>' : '') +
      (live.length ? live.map(card).join('') : (!past.length && App.emptyCard && App.emptyCard('events')) || '<div class="ph-card ph-empty">' + (past.length ? 'No current events. Create a trip or a festival with a rough budget' : 'No events yet. Add a trip or a festival with a rough budget') + '. Spends tagged to it show how much is left.</div>') +
      (past.length ? '<details class="pss-hid"><summary>Finished · ' + past.length + '</summary>' + past.map(card).join('') + '</details>' : '');
    el.addEventListener('click', e => {
      if (e.target.closest('[data-newev]')) return App.phAdd && App.phAdd.event();
      if (e.target.closest('[data-evshow]')) { App.evShow(); App.toast('Events show on Home again'); return App.refresh(); }
      const c = e.target.closest('[data-ev]'); if (c) location.hash = '#/events?id=' + c.dataset.ev;
    });
    const id = Number(new URLSearchParams(location.hash.split('?')[1] || '').get('id'));
    if (id) await showEvent(el, events.find(x => x.id === id));   // drawn before the screen slides in: no list flashing first
  },
  after(el) { if (App.scene) App.scene.start(el); },
});
/* one event: its budget and the spends linked to it */
async function showEvent(el, ev) {
  if (!ev) return;
  const to = ev.end_date && ev.end_date > App.today() ? ev.end_date : App.today();
  const from = addMonthsIso(ev.start_date, -2);
  const data = await App.api.get('/api/ledger?' + App.qs({ from, to: to < ev.start_date ? ev.start_date : to })).catch(() => ({ entries: [] }));
  const all = (data.entries || []).filter(e => e.event_id === ev.id && e.status === 'done');
  const trip = App.trip && App.trip.of(ev), T = trip ? App.trip.balances(ev, all) : null;
  // a shared trip (p99): the others' part of a spend is folded into the spend; settle-ups show as their own rows
  const rows = all.filter(e => !/"k":"o"/.test(e.split || '')).sort((a, b) => (a.date < b.date ? 1 : -1));
  const over = ev.over > 0.5, pct = ev.budget > 0 ? Math.min(100, ev.spent / ev.budget * 100) : 0;
  const rowSub = e => {
    const sp = trip && App.trip.spec(e);
    if (sp && sp.set) return (e.to_account_id && !e.account_id ? 'From ' : 'To ') + App.trip.nameOf(ev, sp.set) + ' · ' + dLabel(e.date);
    if (sp && sp.by) { const t = Number(sp.t) || e.amount, mine = App.trip.parts(t, sp, ev).us || 0; return (sp.py ? App.trip.payers(ev, sp, 'You') + ' paid' : sp.by === 'us' ? 'You paid' : App.trip.nameOf(ev, sp.by) + ' paid') + ' · your share ' + App.inr(mine); }
    return [e.description ? e.category : '', dLabel(e.date)].filter(Boolean).join(' · ') + (trip && e.type === 'expense' && e.amount > 0 ? ' · only yours' : '');
  };
  const rowAmt = e => { const sp = trip && App.trip.spec(e); if (sp && sp.set) return (e.to_account_id && !e.account_id ? '+' : '') + App.inr(e.amount); return App.inr(sp && sp.by && Number(sp.t) ? sp.t : e.amount); };   // several paid: the whole bill too
  const rowName = e => { const sp = trip && App.trip.spec(e); return sp && sp.set ? 'Settle-up' : e.description || e.category || 'Spend'; };
  const settleCard = () => {
    if (!T) return '';
    const us = T.net.us || 0, plan = App.trip.settle(T.net);
    const line = x => {
      const toUs = x.t === 'us', fromUs = x.f === 'us';
      const who = toUs ? App.trip.nameOf(ev, x.f) + ' pays you' : fromUs ? 'You pay ' + App.trip.nameOf(ev, x.t) : App.trip.nameOf(ev, x.f) + ' pays ' + App.trip.nameOf(ev, x.t);
      return '<div class="trip-set">' + App.trip.face(ev, toUs ? x.f : fromUs ? x.t : x.f, 'trip-fc') + '<span class="tx">' + esc(who) + '<small>' + (toUs || fromUs ? 'Tap ' + (toUs ? 'Got it' : 'Paid') + ' once the money has moved' : 'Between them. Mark it once they have') + '</small></span>' +
        '<span class="am' + (toUs ? ' in' : fromUs ? ' out' : '') + '">' + App.inr(x.a) + '</span><button type="button" class="trip-btn" data-tset="' + esc(JSON.stringify(x)) + '">' + (toUs ? 'Got it' : fromUs ? 'Paid' : 'Done') + '</button></div>';
    };
    return '<article class="ph-card"><div class="hd"><div><h3>Settle up</h3><small>' + (plan.length ? 'The fewest payments to make it even' : 'Shared with ' + esc(trip.p.map(p => p.n).join(', '))) + '</small></div></div>' +
      '<div class="trip-sum"><div>You paid<b>' + App.inr(T.paid) + '</b></div><div>Your share<b>' + App.inr(T.share) + '</b></div><div>' + (us < -0.5 ? 'You owe' : us > 0.5 ? 'To get back' : 'You are') + '<b class="' + (us > 0.5 ? 'in' : us < -0.5 ? 'out' : '') + '">' + (Math.abs(us) > 0.5 ? App.inr(Math.abs(us)) : 'Even') + '</b></div></div>' +
      (plan.length ? plan.map(line).join('') : '<div class="trip-even">All even: nobody owes anybody.</div>') +
      (trip.done || []).map((x, i) => '<div class="trip-set"><span class="tx"><small>Marked done ' + esc(App.date ? App.date(x.d) : x.d) + ': ' + esc(App.trip.nameOf(ev, x.f) + ' paid ' + App.trip.nameOf(ev, x.t) + ' ' + App.inr(x.a)) + '</small></span><button type="button" class="trip-btn" data-tundo="' + i + '">Undo</button></div>').join('') + '</article>';
  };
  /* p100: the default for new spends, its end, and closing it */
  const others = (App.events || []).filter(x => x.def && x.id !== ev.id && x.state === 'on');   // my default, if another one
  // p101: whose default it is (each person has their own); an event For someone can only be theirs
  const me = App.me(), fits = App.evFits ? App.evFits(ev) : true, forWho = App.evForName ? App.evForName(ev) : '';
  const alsoBy = (ev.defBy || []).filter(id => !me || id !== me.id).map(id => App.nameOf('people', id)).filter(Boolean);
  const alsoTxt = alsoBy.length ? alsoBy.join(' and ') + (alsoBy.length > 1 ? ' have' : ' has') + ' it as their default' + (ev.def ? ' too.' : '.') : '';
  const endRow = ev.state === 'done' ? ['Closed' + (ev.closed ? ' on ' + dLabel(ev.closed) : ''), 'The spends tagged stay on. Open again to add more.']
    : ev.state === 'ended' ? ['Ended on ' + dLabel(ev.end_date), 'Still open for tallying last spends. Close it once done.']
    : !ev.end_date ? ['No end date', 'Edit to set up End Date or Close event to finish it.']
    : ['Till ' + dLabel(ev.end_date), 'Spends are actively auto-tagged in this window. After that it stays open for its last spends till you close it.'];
  const evCard = '<article class="ph-card ev-ctl">' + (ev.state === 'on' && fits ? '<button type="button" class="pss-sw" role="switch" data-evdef aria-checked="' + !!ev.def + '"><span>Your default for new spends<small>' +
      esc((ev.def ? 'New spends get tagged for you. Spends can still be moved out, if needed.' : others.length ? 'New spends tag to ' + others[0].name + '. Spends can be tagged to this one manually.' : 'Tag it on a spend manually, or turn this on.') + (alsoTxt ? ' ' + alsoTxt : '')) + '</small></span><i></i></button>' : '') +
    (ev.state === 'on' && !fits ? '<div class="ev-end"><b>For ' + esc(forWho) + '</b><small>' + esc(!App.isPayer(ev.for_id) ? forWho + ' does not pay, so no spend goes on it by itself. Put them on it manually. Paid for defaults to ' + forWho + '.'
      : (ev.defBy || []).indexOf(Number(ev.for_id)) >= 0 ? forWho + '’s default. Their spends tag to it automatically. You can still put a spend on it manually.'
      : 'Only the spends ' + forWho + ' pays tag to it automatically. You can still put a spend on it manually.') + '</small></div>' : '') +
    '<div class="ev-end"><b>' + esc(endRow[0]) + '</b><small>' + esc(endRow[1]) + '</small></div>' +
    '<button type="button" class="btn ev-closeb" data-evclose>' + (ev.state === 'done' ? 'Open it again' : 'Close event') + '</button></article>';
  const bombRow = b => { const cat = App.nameOf('categories', b.category_id); return '<button type="button" class="ph-row bm-row" data-evbomb="' + b.id + '"><span class="ic" style="--h:#dd7272">' + App.iconFor(cat || b.description || '', 'expense') + '</span><span class="nm"><b>' + esc(b.description || cat || 'Bomb') + '</b><span>' +
    esc([b.day ? dLabel(b.month + '-' + String(b.day).padStart(2, '0')) : App.month(b.month), b.late ? 'to confirm' : ''].filter(Boolean).join(' · ')) + '</span></span><span class="am">' + App.inr(b.amount) + '</span></button>'; };
  el.className = 'ph pss ph-event';
  el.innerHTML = '<div class="ph-top"><div class="pss-tl"><button type="button" class="ph-ib" data-evback aria-label="Back">' + I.left + '</button><div class="ph-title">' + esc(ev.name) + '</div></div>' +
      '<button type="button" class="pss-pill" data-evedit>' + I.edit + 'Edit</button></div>' +
    ((App.eventCard && App.eventCard.one(ev, { label: App.evKind.label(ev), all: T ? T.total + rows.filter(e => e.type === 'expense' && e.amount > 0 && !App.trip.spec(e)).reduce((t, e) => t + e.amount, 0) : null })) ||
    '<section class="ph-hero"><div class="lbl"><span>' + (over ? 'Over budget by' : 'Left of ' + App.money(ev.budget)) + '</span></div><div class="big' + (over ? ' neg' : '') + '">' + App.money(over ? ev.over : ev.left) + '</div>' +
      '<div class="ph-bar' + (over ? ' over' : ' ev-bar') + '" style="margin-top:10px"><i style="width:' + pct.toFixed(1) + '%"></i></div>' +
      '<div class="note">' + (T ? 'Your share ' + App.money(ev.spent) + ' of ' + App.money(T.total + rows.filter(e => e.type === 'expense' && e.amount > 0 && !App.trip.spec(e)).reduce((t, e) => t + e.amount, 0)) + ' spent by all' : 'Spent ' + App.money(ev.spent) + ' of ' + App.money(ev.budget)) + '</div></section>') + evCard + settleCard() + (App.bombEvent ? App.bombEvent.block(ev, bombRow) : '') +
    '<article class="ph-card"><div class="hd"><div><h3>Spends</h3><small>Linked to ' + esc(ev.name) + '</small></div></div>' +
      (rows.length ? '<div class="ph-list">' + rows.map(e => '<button type="button" class="ph-row" data-eid="' + e.id + '"><span class="ic" style="--h:' + App.hue(e.category || '') + '">' + App.iconFor(e.category || '', 'expense') + '</span><span class="nm"><b>' + esc(rowName(e)) + '</b><span>' + esc(rowSub(e)) + '</span></span><span class="am">' + rowAmt(e) + '</span></button>').join('') + '</div>'
        : '<div class="ph-empty" style="padding:12px 4px">No spends on it yet. Tag ' + esc(ev.name) + ' on an expense manually' + (ev.state === 'on' && !ev.def && fits ? ' or make it your default above' : '') + '.</div>') + '</article>';
  if (App.scene && el.isConnected) App.scene.start(el);
  el.onclick = e => {
    if (e.target.closest('[data-evback]')) return App.goBack('#/events');
    if (e.target.closest('[data-evedit]')) return App.phAdd && App.phAdd.event(ev);
    const again = async () => { const r = await App.api.get('/api/events').catch(() => null); if (r) { App.events = r.events; const n = r.events.find(x => x.id === ev.id); if (n) return showEvent(el, n); } };
    if (e.target.closest('[data-evdef]')) { (async () => { try { await App.evSetDefault(ev.def ? 0 : ev.id); App.toast(ev.def ? 'Your new spends no longer go to ' + ev.name : 'Your new spends go to ' + ev.name); } catch (x) { App.toast(x.message); } again(); })(); return; }
    if (e.target.closest('[data-evclose]')) { (async () => {
      if (ev.state === 'done') { try { await App.evReopen(ev); App.toast(ev.name + ' is open again'); } catch (x) { App.toast(x.message); } return again(); }
      if (!(await App.confirm('Event moves to Finished. Tagged spends stay forever.', { title: 'Close ' + ev.name + '?', okLabel: 'Close event', cancelLabel: 'Not yet' }))) return;
      try { await App.evClose(ev); App.toast(ev.name + ' is closed'); } catch (x) { App.toast(x.message); } again(); })(); return; }
    const ts = e.target.closest('[data-tset]'); if (ts) return tripSettle(ev, JSON.parse(ts.dataset.tset), () => showEvent(el, ev));
    const tu = e.target.closest('[data-tundo]');                    // a "done" between the others, taken back
    if (tu) { (async () => { const t = JSON.parse(ev.shared); t.done = (t.done || []).filter((x, i) => i !== Number(tu.dataset.tundo)); ev.shared = JSON.stringify(t);
      try { await App.api.put('/api/setup/events/' + ev.id, { shared: ev.shared }); App.events = null; App.toast('Taken back'); } catch (x) { App.toast(x.message); } showEvent(el, ev); })(); return; }
    const eb = e.target.closest('[data-evbomb]');                    // core/bomb-event.js
    if (eb) { App.api.get('/api/setup/planned_items').then(r => { const x = ((r && r.rows) || []).find(y => String(y.id) === eb.dataset.evbomb); if (x && App.phAdd) App.phAdd.bomb(x); }).catch(x => App.toast(x.message)); return; }
    const r = e.target.closest('[data-eid]'); if (!r) return;
    const x = rows.find(y => String(y.id) === r.dataset.eid), sp = trip && App.trip.spec(x);
    if (sp && sp.set) return tripSettle(ev, null, () => showEvent(el, ev), x);
    if (App.quickAdd) App.quickAdd({ entry: x });
  };
}
/* p99: a settle-up on a shared trip. Money in from them, or out to them, from one of your accounts; between two others,
   it is only marked as done on the trip. `old`: a saved settle-up, to change or delete */
App.tripSettle = (...a) => tripSettle(...a);
async function tripSettle(ev, x, after, old) {
  const toUs = old ? !!(old.to_account_id && !old.account_id) : x.t === 'us', other = old ? App.trip.spec(old).set : toUs ? x.f : x.t;
  if (x && x.f !== 'us' && x.t !== 'us') {
    if (!(await App.confirm(App.trip.nameOf(ev, x.f) + ' paid ' + App.trip.nameOf(ev, x.t) + ' ' + App.inr(x.a) + '? It comes off what they owe on ' + ev.name + '.', { title: 'Mark it as done?', okLabel: 'Yes, done', cancelLabel: 'Not yet' }))) return;
    const t = JSON.parse(ev.shared); t.done = (t.done || []).concat([{ f: x.f, t: x.t, a: x.a, d: App.today() }]); ev.shared = JSON.stringify(t);
    try { await App.api.put('/api/setup/events/' + ev.id, { shared: ev.shared }); App.events = null; App.toast('Marked as done'); } catch (e) { App.toast(e.message); }
    return after();
  }
  const accts = (App.opt.accounts || []).filter(a => a.active !== 0 && a.kind !== 'card');
  const me = App.me && App.me(), mine = a => !a.owner_id || !me || a.owner_id === me.id;   // your own accounts first
  const acct = old ? (old.account_id || old.to_account_id) : (accts.find(a => a.kind === 'bank' && mine(a)) || accts.find(a => a.kind === 'bank') || accts[0] || {}).id;
  const nm = App.trip.nameOf(ev, other), all = App.opt.accounts || [], say = toUs ? 'Came into' : 'Paid from', Rd = App.rounds;
  /* the same form as every other: the amount on its line, the account and the day in rounds at the bottom */
  const q = [Object.assign({ key: 'acct', label: say, type: 'chips', list: true, quiet: true, options: () => all.filter(a => accts.includes(a) || String(a.id) === String(acct)).map(a => ({ value: a.id, label: a.name })) }, Rd.listPick({ key: 'acct' })), { key: 'date', label: 'Date', type: 'date', quiet: true }];
  const cfg = { wrap: true, chain: ['acct', 'date'], rows: () => [['acct', 'date']], wants: (k, v) => (k === 'acct' ? Rd.blank(v.acct) : !Rd.isD(v.date)),
    R: { acct: { tip: say, by: 'list', face: v => { const a = all.find(t => String(t.id) === String(v.acct)); return a ? [App.acctRound(a, 'tk-o'), a.name] : [Rd.dim('bank'), 'Pick one']; } }, date: { tip: 'Date', by: 'date', face: v => Rd.dayFace(v.date) } } };
  return App.ps.editSheet({ title: old ? 'Settle-up' : toUs ? nm + ' paid you back' : 'You paid ' + nm, isNew: !old, saveLabel: 'Save', values: { id: old ? old.id : undefined, amount: old ? old.amount : x.a, acct, date: old ? old.date : App.today() },
    fields: [{ key: 'amount', label: 'Amount', type: 'money', hint: toUs ? 'Not income: it is your money for ' + esc(ev.name) + ' coming back.' : 'Not new spending: your share was counted with each spend.' }, { key: '_rounds', type: 'mount', mount: (h, v, redraw) => Rd.mount(h, v, redraw, cfg, q) }, ...q],
    del: old ? { title: 'Delete this settle-up?', message: 'Your account goes back to how it was before it.', run: async () => { await App.api.del('/api/ledger/' + old.id); setTimeout(after, 0); return 'Deleted'; } } : null,
    save: async (b, v) => {
      const amt = App.amt(v.amount) || 0, to = Number(v.acct);
      if (!(amt > 0)) throw new Error('Enter the amount');
      if (!to) throw new Error('Pick the account');
      if (!Rd.isD(v.date)) throw new Error('Pick the date');
      const e = { date: v.date, type: 'transfer', amount: amt, description: 'Settle-up · ' + nm, person_id: (me && me.id) || null, method: '', category_id: null,
        account_id: toUs ? null : to, to_account_id: toUs ? to : null, event_id: ev.id, split: JSON.stringify({ set: other }) };
      if (old) await App.api.put('/api/ledger/' + old.id, e); else await App.api.post('/api/ledger', e);
      setTimeout(after, 0); return 'Saved · ' + App.inr(amt) + (toUs ? ' back from ' : ' to ') + nm;
    } });
}
const addMonthsIso = (iso, k) => { const d = new Date(iso.slice(0, 10) + 'T00:00:00Z'); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + k); return d.toISOString().slice(0, 10); };

/* Bombs (Ahead → Bombs): one exact amount on a date, in or out; on the day it waits on Home to be confirmed */
App.phonePage('bombs', {
  title: 'Bombs',
  async render(el) {
    const cur = thisMonth(), t = App.today();
    // Activity first, from the oldest Bomb's month: it makes the rows to confirm, and a Bomb whose row was confirmed goes
    // (ledger-due.js makeBombs_), so the list below has only Bombs still to come or still to confirm (owner, 2026-12-21)
    const LB = App.loanBomb, lbs = LB && LB.on() ? (((await App.api.get('/api/setup/recurring').catch(() => null)) || {}).rows || []).filter(LB.is) : [];   // a loan's one-time payment (core/loan-bomb.js)
    const all0 = (await App.api.get('/api/setup/planned_items')).rows, from = all0.concat(lbs.map(r => ({ month: r.start_month }))).reduce((m, x) => (x.month < m ? x.month : m), cur);
    const led = await App.api.get('/api/ledger?' + App.qs({ from: from + '-01', to: App.monthEnd(cur + '-01') })).catch(() => ({ entries: [] }));
    const { rows } = await App.api.get('/api/setup/planned_items');
    if (App.bombEvent && App.bombEvent.on() && rows.some(x => x.event_id != null)) await App.bombEvent.names();   // core/bomb-event.js: the event's name on its Bombs
    const run = !!(App.run && App.scene && App.scene.on('bombrun')), full = run ? await App.api.get('/api/projection').catch(() => null) : null;   // core/phone-run.js
    App.bombs = rows;
    const lbRefs = new Set(lbs.map(LB ? LB.ref : () => ''));
    const rowOf = new Map(); (led.entries || []).forEach(e => { if (/^one:/.test(e.source_ref || '') || lbRefs.has(e.source_ref)) rowOf.set(e.source_ref, e); });
    // a loan's one: on its month with the Bombs until its payment is confirmed, then it goes like any Bomb; it opens locked
    const lbList = lbs.filter(r => (rowOf.get(LB.ref(r)) || {}).status !== 'done').map(r => ({ lb: r, month: r.start_month, when: LB.when(r), id: r.id }));
    const lbItem = x => {
      const r = x.lb, pn = App.nameOf('categories', r.category_id) || r.name, e = rowOf.get(LB.ref(r)), st = e ? tag('To confirm', 'acc') : r.start_month < cur ? tag('Skipped', '') : '';
      return '<button type="button" class="ph-row bm-row" data-lbomb="' + r.id + '"><span class="ic" style="--h:' + App.hue(pn) + '">' + App.iconFor(pn, r.type) + (App.loanLock && App.loanLock.on() ? App.loanLock.mark() : '') + '</span>' +
        '<span class="nm"><b>' + esc((App.nameOf('loans', r.loan_id) || 'Loan') + ' last payment') + '</b><span>' + esc(LB.date(r).replace(/ \d{4}$/, '') + ' · Principal + interest') + '</span></span>' +
        '<span class="am">' + App.inr(r.amount) + '<small>' + (st || 'out') + '</small></span></button>';
    };
    const when = x => x.month + '-' + String(Math.max(1, x.day || 1)).padStart(2, '0');
    const item = x => {
      if (x.lb) return lbItem(x);
      const cat = App.nameOf('categories', x.category_id), inc = x.type === 'income', r = rowOf.get('one:' + x.id);
      const st = r ? (r.status === 'done' ? tag('Confirmed', 'good') : tag('To confirm', 'acc')) : x.month < cur ? tag('Skipped', '') : '';
      return '<button type="button" class="ph-row bm-row" data-bomb="' + x.id + '"><span class="ic" style="--h:' + (inc ? '#3fb58a' : '#dd7272') + '">' + App.iconFor(cat || x.description || '', x.type) + '</span>' +
        '<span class="nm"><b>' + esc(x.description || cat || 'Bomb') + '</b><span>' + esc([x.day ? App.dm(x.month + '-' + x.day) : '', App.bombEvent && App.bombEvent.name(x), cat].filter(Boolean).join(' · ')) + '</span></span>' +
        '<span class="am' + (inc ? ' in' : '') + '">' + (inc ? '+' : '') + App.inr(x.amount) + '<small>' + (st || (inc ? 'in' : 'out')) + '</small></span></button>';
    };
    const wh = x => x.when || when(x);
    const sorted = rows.concat(lbList).sort((a, b) => (wh(a) < wh(b) ? -1 : wh(a) > wh(b) ? 1 : !!a.lb - !!b.lb || a.id - b.id));
    const byMonth = list => { const g = []; list.forEach(x => { const l = g[g.length - 1]; if (l && l.m === x.month) l.rows.push(x); else g.push({ m: x.month, rows: [x] }); }); return g; };
    const block = g => '<div class="ph-day"><span>' + esc(App.month(g.m)) + '</span></div>' + g.rows.map(item).join('');
    const pend = [...rowOf.values()].filter(e => e.status === 'pending');
    let top = '';
    if (run) {                                              // the card: what is still to come; a loan's last payment is one too
      const wait = ref => (rowOf.get(ref) || {}).status === 'pending', free = !!(full && App.goldLocks && App.goldLocks.cut(full));
      const items = rows.filter(x => (rowOf.get('one:' + x.id) || {}).status !== 'done').map(x => ({ name: x.description || App.nameOf('categories', x.category_id) || 'Bomb', amount: x.amount, good: x.type === 'income', month: x.month, day: Number(x.day) || 0, wait: wait('one:' + x.id) }))
        .concat(lbList.map(x => ({ name: (App.nameOf('loans', x.lb.loan_id) || 'Loan') + ' last payment', amount: x.lb.amount, good: false, month: x.month, day: /^\d+$/.test(String(x.lb.day)) ? Number(x.lb.day) : 0, wait: wait(LB.ref(x.lb)) })));
      const open = free ? App.goldLocks.FREE_MONTHS : 0; top = App.run.card(App.run.list(items, full, t, open), full, open, App.run.news(rowOf, t));
    }
    const ofEvent = App.bombEvent && App.bombEvent.on() ? 'If it is part of an event, pick the event on it. It then comes out of that budget, not on top of it.<br>' : '';
    el.className = 'ph ph-bombs';
    el.innerHTML = topBar('<div class="ph-title">Bombs</div>', '<button type="button" hidden data-pageplus data-newbomb aria-label="Add a bomb"></button>') +
      (App.guide ? App.guide.tip('bombs', 'A bomb is one big, one-time amount with a known date. Money going out, like stamp duty, is a danger. Money coming in, like a bonus, is a surprise.<br>It is counted in Next 12 months.<br>' + ofEvent + 'On the day, it waits on Home for you to confirm. If the amount was different, change it then.<br>Once confirmed, it leaves this list and shows in Activity.' +
        (LB && LB.on() ? '<br>When a loan’s principal is paid at the end, as with most gold loans, that last payment is added here by itself, with a lock. To change it, open the loan.' : '')) : '') +
      top +
      (pend.length ? '<a class="ph-card bm-due" href="#/home"><b>' + pend.length + (pend.length > 1 ? ' bombs' : ' bomb') + ' to confirm</b><span>Confirm on Home: ' + esc(pend.map(e => e.description).join(', ')) + '</span></a>' : '') +
      (sorted.length ? '<div class="ph-card ph-list">' + byMonth(sorted).map(block).join('') + '</div>' : (!top && App.emptyCard && App.emptyCard('bombs')) || '<div class="ph-card ph-empty">No bombs yet. Add a big one-time amount you know is coming: a bonus, a delivery, stamp duty, an FD maturing.</div>') +
      '';
    el.addEventListener('click', e => {
      if (e.target.closest('[data-newbomb]')) return App.phAdd && App.phAdd.bomb();
      const l = e.target.closest('[data-lbomb]'); if (l) { const r = lbs.find(x => String(x.id) === l.dataset.lbomb); if (r) App.openRecurring(r); return; }   // locked: Open <loan> (core/loan-lock.js)
      const b = e.target.closest('[data-bomb]'); if (b && App.phAdd) App.phAdd.bomb(rows.find(x => String(x.id) === b.dataset.bomb));
    });
  },
  after(el) { if (App.scene) App.scene.start(el); },
});

/* ================= the welcome, for someone who is creating a new family (#24, approved preview p81a) =================
   A warm welcome first; "Start with my family" opens step 1 (the steps are in core/phone-setup.js). Once setup has
   started, this opens the step that is next, so closing the app picks up where it was. */
App.phonePage('welcome', {
  title: 'Welcome',
  async render(el) {
    if (!App.opt) await App.loadOptions();
    if (!App.setupActive()) { setTimeout(() => App.swap('#/home'), 0); el.innerHTML = ''; return; }
    if (App.setupState().started) {
      const ok = await App.setupStatus(), S_ = App.setupSteps();
      el.className = 'ph'; el.innerHTML = '<div class="empty">Opening setup…</div>';
      setTimeout(() => App.swap(App.setupHref((S_[ok.indexOf(false)] || S_[S_.length - 1]).id)), 0);
      return;
    }
    el.className = 'ph gx-page';
    el.innerHTML = App.guide ? App.guide.welcomeHtml('owner') : '<a class="btn primary" data-gx-go>Start</a>';
    el.addEventListener('click', e => { if (e.target.closest('[data-gx-go]')) { App.setupStart(); location.hash = App.setupHref('people'); } });
  },
});
})();
