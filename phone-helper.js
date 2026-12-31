/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: the helper, made anew (owner, 30 Dec 2026: "I don't want the helper itself to be its own learning curve"). No tours, no lessons. Four parts:
   1. Play for a moment   someone new taps three rounds and watches the boat, with made-up money that is never saved;
   2. one line            at the moment it helps, one button says a few words (TIPS): each line once, one a day at most, never over anything; it goes by itself;
   3. Help                "What do you want to do?": a short list of plain questions (ASK), and a search that knows a few more;
   4. it points, you tap  a question leads through the real screens, button by button, until the thing itself is there; in a form it only says when it can be saved.
   After play, the same pointer goes once round the app: five real taps (ROUND). While it points, the rest of the screen is soft and one tap there closes it; not in a
   form, not for a line that comes by itself, and not where any row of a list will do: there they need to see it all.
   What points is always core/phone-bubble.js. The step it shows is the furthest one that is on the screen now, so it does not matter how someone got there.
   To add a question: one line in ASK. To add a line: one in TIPS. What the owner approved is the wording; ask before changing it.
     App.helper.play(done)   App.helper.round(done)   App.helper.help(el, top)   App.helper.go(id)   App.helper.stop()   App.helper.page(name)   App.helper.busy()
   Progress is kept with the rest of the person's own (rp.guide.<id>, core/phone-guide.js): 'one:<tip>' once shown, oneDay the last day one was.
   Switch: 'helper' in core/features.js. Styles: .hp-*, core/app.css. Tests: google/test/helper.js. */
(function () {
'use strict';
const App = window.App, esc = App.esc;
const on = () => App.features.on('helper'), $ = s => document.querySelector(s), OPEN = 'dialog[open]:not([data-closing])';
const st = () => App.guide.state(), keep = s => App.guide.keep(s), did = id => App.guide.mark(id);

/* ---------- what is on the screen ---------- */
const topSheet = () => [...document.querySelectorAll(OPEN)].filter(d => !d.classList.contains('docked')).pop() || null;     // a sheet that holds the rest back
const covered = () => !!$('#rpSplash:not(.out), .rp-lock, .hx, .gx') || document.documentElement.classList.contains('kb');
/* it can be seen and tapped now. A thing only scrolled away counts too (far: true) */
const there = (e, far) => {
  if (!e || !e.isConnected || e.closest('[data-closing]')) return false;
  const top = topSheet(); if (top && !top.contains(e)) return false;
  const r = e.getBoundingClientRect(); if (r.width <= 15 || r.height <= 15 || r.right <= 0 || r.left >= innerWidth) return false; if (far) return true;
  if (r.top < 0 || r.bottom > innerHeight + 1) return false;
  return [.5, .85].map(f => document.elementFromPoint(r.left + r.width / 2, r.top + r.height * f)).every(x => x && (e.contains(x) || x.contains(e)));       // not behind the bar at the bottom
};
const find = s => { const e = typeof s.at === 'function' ? s.at() : $(s.at); return e && (!s.on || s.on.test(location.hash || '#/home')) ? e : null; };

/* ---------- the questions ---------- */
const HOME = /^#\/(home)?$/, BAR = { r: 26 }, menu = re => () => [...document.querySelectorAll(OPEN + ' .mn-btn')].find(b => re.test((b.querySelector('b') || {}).textContent || '')) || null;
const plus = page => ({ at: '[data-bnav-add]', say: 'Tap +', o: { r: 40 }, on: page });
const kind = (k, name) => ({ at: OPEN + '.add-pick [data-addtype="' + k + '"]', say: 'Tap ' + name });
const ahead = { at: '[data-ahead]', say: 'Tap Ahead', o: BAR }, tile = (go, name) => ({ at: OPEN + '.ahead-pick [data-go="' + go + '"]', say: 'Tap ' + name });
const row = (re, name) => ({ at: menu(re), say: 'Tap ' + name, o: { r: 18, pad: 7, fx: .68 } });
const photo = { at: '.ph-top [data-avatar]', say: 'Tap your photo', o: { r: 40, down: true, over: true }, on: HOME }, round = (s, name) => ({ at: 'a[href="#/settings?s=' + s + '"] .hh-o', say: 'Tap ' + name, o: { r: 40 }, on: /^#\/account/ });
const PENCIL = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>';
const TURN = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4.5v4.6h4.6"/></svg>';
const strip = () => { const b = $('[data-co-open]'); return b && b.offsetHeight ? b : null; };
/* q: the question · ic, h: its picture and colour · also: other words someone may type for it · steps: the buttons, in order · form: it ends in a sheet that is filled in
   and saved · feat: the feature it needs · run: does something else than lead · more: found by typing only (the list stays short) · if: only for those it can be true for */
const ASK = [
  { id: 'spend', q: 'Add what I spent', ic: 'down', h: '#dd7272', also: 'expense spend paid bought shopping groceries money out upi', steps: [plus(HOME), kind('expense', 'Expense')], form: 1 },
  { id: 'salary', q: 'Add my salary', ic: 'up', h: '#3fb58a', also: 'income received money in credit bonus earned', steps: [plus(HOME), kind('income', 'Income')], form: 1 },
  { id: 'cash', q: 'Take cash from the bank', ic: 'repeat', h: '#9a7fd8', also: 'atm withdraw withdrawal transfer move wallet own accounts', if: () => App.have.type('transfer'), steps: [plus(HOME), kind('transfer', 'Transfer')], form: 1 },
  { id: 'loan', q: 'Add a loan', ic: 'bank', h: '#e0a24f', also: 'new home car personal gold borrow borrowed debt', feat: 'loans', steps: [ahead, tile('#/loans', 'Loans'), plus(/^#\/loans/), row(/^New loan/, 'New loan')], form: 1 },
  { id: 'emi', q: 'Pay a loan EMI', ic: 'calendar', h: '#4e9fd1', also: 'instalment prepay prepayment interest principal part payment', feat: 'loans', if: () => App.have.type('loan'), steps: [plus(HOME), kind('loan', 'Loan')], form: 1 },
  { id: 'trip', q: 'Plan a trip', ic: 'paperplane', h: '#e0a24f', also: 'event wedding festival holiday vacation function budget', feat: 'events', steps: [ahead, tile('#/events', 'Events'), plus(/^#\/events/)], form: 1 },
  { id: 'short', q: 'See if money will run short', ic: 'trend', h: '#2fb5a8', also: 'next 12 months future forecast ahead enough balance', steps: [{ at: '.hm-ahead', say: 'Tap Next 12 months', o: { r: 22, fx: .7 }, on: HOME }] },
  { id: 'wrong', q: 'Fix a wrong entry', svg: PENCIL, h: '#4e9fd1', also: 'edit change delete remove mistake correct amount category date', steps: [{ at: '.bnav a[href="#/ledger"]', say: 'Tap Activity', o: BAR }, { at: '.ph-ledger .ph-row[data-eid]', say: 'Tap the wrong one', o: { r: 18, pad: 7, fx: .4 }, on: /^#\/ledger/, any: '.ph-ledger [data-eid]' }], form: 1 },
  /* a balance: with last month's close-off waiting on Home, there; else in the account itself */
  { id: 'balance', q: 'Correct a balance', ic: 'card', h: '#9a7fd8', also: 'bank wrong different mismatch match opening', steps: () => (strip() ? [{ at: strip, say: 'Tap to check them', o: { r: 18, fx: .7 }, on: HOME }]
    : [photo, round('accounts', 'Accounts and cards'), { at: '.pss-cards .pss-bc', say: 'Tap the wrong one', o: { r: 18, down: true }, on: /s=accounts/, any: '.pss-cards .pss-bc' }]), form: () => !strip() },
  /* not a way through the screens: everything the helper shows once comes again (owner, 30 Dec 2026: "the first thing on that page"): in a card of its own above the search, and found by typing too */
  { id: 'again', q: 'Start the helper again', svg: TURN, h: '#2fb5a8', also: 'restart reset tour guide tutorial tips notes play boat beginning over', more: 1, run: () => App.guide.again() },
  { id: 'refund', q: 'Add money I got back', ic: 'back', h: '#36b3a8', also: 'refund return cashback', more: 1, steps: [plus(HOME), kind('refund', 'Refund')], form: 1 },
  { id: 'repeat', q: 'Add a bill that repeats', ic: 'repeat', h: '#9a7fd8', also: 'recurring monthly rent fees insurance sip subscription salary every month', feat: 'recurring', more: 1, steps: [ahead, tile('#/settings?s=recurring', 'Recurring'), plus(/s=recurring/)], form: 1 },
  { id: 'place', q: 'Add my savings', ic: 'piggy', h: '#4e9fd1', also: 'sip ppf fd rd mutual fund epf nps gold investment place', feat: 'savings', more: 1, steps: () => [ahead, tile('#/savings', 'Savings'), plus(/^#\/savings/)].concat(App.have.places().length ? [row(/^New place/, 'New place')] : []), form: 1 },   // the first one: + opens it by itself
  { id: 'big', q: 'Plan one big payment', ic: 'bomb', h: '#3aaea3', also: 'bomb yearly fee service one time car school', feat: 'bombs', more: 1, steps: [ahead, tile('#/bombs', 'Bombs'), plus(/^#\/bombs/)], form: 1 },
  { id: 'account', q: 'Add a bank account or card', ic: 'card', h: '#7466d4', also: 'new credit debit wallet cash', more: 1, steps: [photo, round('accounts', 'Accounts and cards'), plus(/s=accounts/)], form: 1 },
  { id: 'limit', q: 'Set a budget', ic: 'tag', h: '#e0a24f', also: 'limit category categories monthly spending', more: 1, steps: [photo, round('categories', 'Categories and budgets'), { at: '[data-catgroup] [data-id]', say: 'Tap a category', o: { r: 20, pad: 7, down: true }, on: /s=categories/, any: '[data-catgroup] [data-id]' }], form: 1 },
  { id: 'invite', q: 'Add my family', ic: 'family', h: '#c77aa8', also: 'invite wife husband mom dad join member share', more: 1, if: () => !!App.family, steps: [photo, { at: '[data-ac-invite] i', say: 'Tap Invite family', o: { r: 40, down: true }, on: /^#\/account/ }] },
  { id: 'alerts', q: 'Fill in my spending by itself', ic: 'bell', h: '#2dd4bf', also: 'sms bank messages texts email automatic transaction alerts', more: 1, if: () => !!(App.alerts && App.alerts.here()), steps: [photo, round('alerts', 'Transaction alerts')] },
];
const asks = () => ASK.filter(a => (!a.feat || App.features.on(a.feat)) && (!a.if || a.if()));
/* every word typed must begin a word of the question or one of its other words */
const wordsOf = s => String(s || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const FILL = new Set(['a', 'an', 'the', 'my', 'i', 'to', 'how', 'do', 'can', 'want', 'is', 'of', 'in', 'on', 'for']);
const search = text => { const typed = wordsOf(text), w = typed.filter((x, i) => !FILL.has(x) || (i === typed.length - 1 && typed.length === 1)); if (!w.length) return asks().filter(a => !a.more);
  const hit = (a, src) => { const all = wordsOf(src); return w.every(t => all.some(x => x.startsWith(t))); };
  const list = asks(), first = list.filter(a => hit(a, a.q)); return first.concat(list.filter(a => !first.includes(a) && hit(a, a.q + ' ' + a.also))); };

/* ---------- it points, you tap ---------- */
const BEAT = 140, LOST = 30000, STRAY = 3, IDLE = 1500;               // ms between looks; how long one step waits; taps elsewhere before it lets go; ms without a touch before a form is called ready
let way = null;                                                       // the one being led: {a, steps, form, k: the furthest step tapped, at, strays, sheet, touched, told}
const stop = () => { const w = way; way = null; if (!w) return; clearInterval(w.timer); clearTimeout(w.timer); App.bubble.hide(); if (w.done) w.done(); };
const saveBtn = d => [...d.querySelectorAll('[data-save]')].find(b => b.offsetWidth && !b.disabled) || null;
const formLook = w => {
  const d = [...document.querySelectorAll(OPEN)].filter(x => x.ready || !x.classList.contains('docked')).pop();      // the + screen is docked over the bar, and a form all the same
  if (!d) { if (w.sheet && Date.now() - w.seen > 1300 || !w.sheet && Date.now() - w.at > 6000) stop(); return; }       // saved, or closed: either way it is over
  w.seen = Date.now(); if (w.sheet !== d) { w.sheet = d; w.touched = Date.now(); w.told = 0; w.used = false; }
  const b = typeof d.ready === 'function' ? saveBtn(d) : null, el = App.bubble.el();
  if (el && (el !== b || Date.now() - w.touched < IDLE)) { if (!App.bubble.going()) App.bubble.drop(); return; }
  if (!b || el || !w.used || w.told > 1 || covered() || Date.now() - w.touched < IDLE || !there(b)) return;
  let ok = false; try { ok = !!d.ready(); } catch (e) { ok = false; }
  if (ok && App.bubble.show(b, b.closest('[data-keys]') ? 'Tap ✓ to save' : 'Now tap ' + (b.textContent || 'Save').trim(), { r: b.closest('[data-keys]') ? 14 : 16 })) w.told++;
};
/* once round the app, after play (owner, 30 Dec 2026: "All it did was just bring up the water level helper. Nothing else after that!"): in this order, whatever is on the screen */
const ROUND = [
  { at: '.bnav a[href="#/ledger"]', say: 'Every entry is here', o: BAR },
  { at: '.bnav a[href="#/worth"]', say: 'What you own and owe', o: BAR },
  { at: '.ph-top [data-avatar]', say: 'Family, settings and Help', o: { r: 40, down: true, over: true } },
  { at: '[data-bnav-add]', say: 'Spent something? Add it here', o: { r: 40 }, tip: 'add' },
  { at: '[data-ahead]', say: 'Loans, savings, trips', o: BAR },
];
const LOOK = 1500;                                                    // ms to see what a tap opened, before the next button speaks
const look = () => {
  const w = way; if (!w) return; if (!App.me() || (App.setupActive && App.setupActive())) return stop();
  if (w.k === w.steps.length - 1) return w.form ? formLook(w) : stop();
  if (App.bubble.going()) return;
  if (Date.now() - w.at > LOST) return stop();
  if (w.a.round && Date.now() < w.rest) return;
  let k = -1, e = null; for (let i = w.a.round ? w.k + 1 : w.steps.length - 1; i >= (w.a.round ? w.k + 1 : 0) && !e; i--) { const x = find(w.steps[i]); if (x && there(x, true)) { e = x; k = i; } }
  if (!e || covered()) { App.bubble.drop(); w.spot = null; return; }
  if (App.bubble.el() && App.bubble.el() !== e) { App.bubble.drop(); w.spot = null; return; }       // first out of the way: what is under the soft layer cannot be looked at
  const bar = e.closest('.ph-top'); if (bar) bar.classList.remove('hid');         // it slides away on scroll
  if (!there(e) && w.moved !== e) { w.moved = e; e.scrollIntoView({ block: 'center', behavior: App.reduced() ? 'auto' : 'smooth' }); return; }
  const r = e.getBoundingClientRect(), spot = [k, Math.round(r.left), Math.round(r.top)].join();
  if (App.bubble.el() === e) return; if (w.spot !== spot) { w.spot = spot; App.bubble.drop(); return; }        // still sliding in: once it stands
  if (w.shown !== k) { w.shown = k; w.at = Date.now(); }
  const s = w.steps[k];
  App.bubble.show(e, s.say, Object.assign({}, s.o, { quick: w.up === k, away: s.any ? undefined : stop, tapped: () => { if (s.tip) did('one:' + s.tip); if (way === w) { w.k = k; w.at = Date.now(); w.rest = w.at + LOOK; w.seen = Date.now(); w.spot = null; w.up = -1; w.strays = 0; } } })); w.up = k;
};
const lead = a => ({ a, steps: [], form: false, k: -1, at: Date.now(), rest: 0, strays: 0, sheet: null, seen: 0, touched: Date.now(), told: 0, spot: null, up: -1, timer: 0, done: null });
const go = id => {
  const a = asks().find(x => x.id === id); if (!a || !on()) return false;
  stop(); hush(); if (a.run) return a.run();
  const w = way = lead(a);
  const begin = () => { if (way !== w) return; w.steps = typeof a.steps === 'function' ? a.steps() : a.steps; w.form = typeof a.form === 'function' ? a.form() : !!a.form; w.at = Date.now(); w.timer = setInterval(look, BEAT); };
  const here = HOME.test(location.hash || '#/home'); if (!here) location.hash = '#/home';
  document.querySelectorAll('dialog.docked' + OPEN.slice(6)).forEach(d => d.close2 && d.close2()); window.scrollTo(0, 0); setTimeout(begin, here ? 60 : 900); return true;
};
/* done: once it is over, however it ended. A button this family does not have is left out; the one-line tips start another day */
const goRound = done => {
  if (!on() || !App.me()) return false;
  stop(); hush(); const s = st(); s.oneDay = App.today(); keep(s);
  const w = way = lead({ id: 'round', round: 1 }); w.done = done || null;
  w.timer = setTimeout(() => { if (way !== w) return; w.steps = ROUND.filter(x => $(x.at)); if (!w.steps.length) return stop(); w.at = Date.now(); w.timer = setInterval(look, BEAT); }, 1300); return true;      // the confetti first
};
/* a tap that is not the one asked for: any other row will do where the step says so; three elsewhere and it lets go */
window.addEventListener('click', e => { const w = way; if (!w) { if (tipOn && App.bubble.el() && !App.bubble.el().contains(e.target)) hush(); return; }
  w.touched = Date.now(); if (w.sheet || !e.isTrusted) return;                 // the app's own taps are not someone's
  const el = App.bubble.el(); if (el && el.contains(e.target)) return;
  const s = w.steps[w.shown]; if (s && s.any && e.target.closest(s.any)) { App.bubble.drop(); w.k = w.shown; w.at = w.seen = Date.now(); return; }
  if (!w.steps.some(x => { const q = find(x); return q && q.contains(e.target); }) && ++w.strays >= STRAY) stop(); }, true);
['input', 'pointerdown', 'keydown'].forEach(t => window.addEventListener(t, () => { if (way) { way.touched = Date.now(); way.used = !!way.sheet; } }, true));      // used: something was done in the form, so there is something to save
App.backHooks.push(() => { if (playing) { playing(); return true; } const soft = App.bubble.soft(); if (way && !topSheet()) stop(); hush(); return soft; });      // Back: play is over; while the rest is soft it only closes that; else a line or a pointer steps aside

/* ---------- one line, when it helps ----------
   when(c): is it true now; c: {ents: this month's entries, me, s: what this person did before}. late: a due bill of today or before */
const NEWISH = 60 * 864e5, mineOf = c => c.ents.filter(e => Number(e.person_id) === Number(c.me.id)), dueRow = c => c.ents.filter(e => e.status === 'pending' && e.type !== 'income' && e.date <= App.today()).sort((a, b) => (a.date < b.date ? -1 : 1))[0];
const paidName = e => { const n = String((e && (e.description || e.category)) || '').trim(); return /^(house |home |flat )?rent$/i.test(n) ? 'Paid the rent?' : n && n.length <= 14 ? 'Paid ' + n + '?' : 'Already paid?'; };
const TIPS = [
  { id: 'add', page: 'home', say: () => 'Spent something? Add it here', o: { r: 40 }, at: () => $('[data-bnav-add]'), when: c => !c.s.added && !mineOf(c).some(e => e.type === 'expense' && e.status !== 'pending') },
  { id: 'paid', page: 'ledger', say: c => paidName(dueRow(c)) + ' Tap Paid', o: { r: 22, down: true }, at: c => $('.ld-dues [data-confirm="' + (dueRow(c) || {}).id + '"]'), when: c => !c.s.paid && !!dueRow(c) },
  { id: 'fix', page: 'ledger', say: () => 'Something wrong? Tap it', o: { r: 18, pad: 7, fx: .4 }, at: () => [...document.querySelectorAll('.ph-ledger .ph-row[data-eid]')].find(e => !e.closest('.ld-dues') && !e.classList.contains('pending') && there(e)), when: c => !c.s.edited && Date.now() - (c.s.home || 0) < NEWISH && mineOf(c).filter(e => e.status !== 'pending').length >= 3 },
  { id: 'why', page: 'ahead', say: () => 'Why short? Tap it', o: { r: 18, pad: 7, fx: .4 }, at: () => [...document.querySelectorAll('.ph-months [data-am]')].find(b => b.querySelector('.ph-tag.bad')), when: c => !c.s.month },
  { id: 'value', page: 'savings', say: () => 'New statement? Tap +', o: { r: 40 }, at: () => $('[data-bnav-add]'), when: async () => { const d = await App.api.get('/api/savings'), old = App.ymd(new Date(Date.now() - 60 * 864e5)); return (d.places || []).some(p => p.active !== 0 && Number(p.value_now) > 0 && p.value_as_of && p.value_as_of < old); } },
  { id: 'limit', page: 'categories', say: () => 'Want a limit? Tap a category', o: { r: 20, pad: 7, down: true }, at: () => $('[data-catgroup] [data-id]'), when: () => !((App.opt && App.opt.categories) || []).some(c => Number(c.budget) > 0) },
];
const CALM = 2600, STAY = 8000;                                       // ms the page stands still first; how long the line stays
let tipOn = null, wait = 0;
const hush = tapped => { clearTimeout(wait); const t = tipOn; tipOn = null; if (t) { clearTimeout(t.timer); if (!tapped) App.bubble.hide(); } };
const free = () => !way && !playing && !topSheet() && !document.querySelector(OPEN) && !covered() && !document.hidden && !App.permAsking && App.guide.quiet() && !(App.news && App.news.due && App.news.due()) && !(App.setupActive && App.setupActive());
const tipFor = async page => {
  const s = st(); if (!s.home || s.oneDay === App.today()) return null;
  const list = TIPS.filter(t => t.page === page && !s['one:' + t.id]); if (!list.length) return null;
  const M = App.today().slice(0, 7), led = await App.api.get('/api/ledger?' + App.qs({ from: M + '-01', to: App.monthEnd(M + '-01') })), c = { ents: led.entries || [], me: App.me() || {}, s };
  for (const t of list) if (await t.when(c)) return { t, c }; return null;
};
/* after a screen is drawn (core/phone-guide.js): the line for it, once the page has stood still for a moment and nothing else is up */
const page = name => {
  hush(); if (!on() || !App.me()) return;
  const id = name === 'settings' ? (location.hash.match(/[?&]s=([a-z_]+)/) || [])[1] : name || 'home', hash = location.hash;
  if (way || !TIPS.some(t => t.page === id)) return;
  let tries = 0; const again = () => { wait = setTimeout(async () => {
    if (location.hash !== hash || ++tries > 12) return; if (!free()) return again();
    let f = null; try { f = await tipFor(id); } catch (e) { return; }                // not known now: nothing is said
    if (!f || location.hash !== hash || !free()) return;
    const e = f.t.at(f.c); if (!e || !there(e)) return;
    if (!App.bubble.show(e, f.t.say(f.c), Object.assign({}, f.t.o, { tapped: () => hush(true) }))) return;
    const s = st(); s['one:' + f.t.id] = Date.now(); s.oneDay = App.today(); keep(s);
    tipOn = { timer: setTimeout(() => { tipOn = null; App.bubble.hide(); }, STAY) };
  }, CALM); }; again();
};
/* what someone finds out alone needs no line */
document.addEventListener('click', e => { const t = e.target; if (!t.closest || !on()) return;
  if (t.closest('[data-confirm]')) did('paid'); else if (t.closest('[data-am]')) did('month'); else if (t.closest('.ph-ledger [data-eid]')) did('edited'); });

/* ---------- play for a moment ---------- */
const TRY = [['Salary', 'income', 100000], ['Groceries', 'expense', 8000], ['School fees', 'expense', 45000]];
let playing = null;
const boat = (inn, out) => { const t = document.createElement('div'), some = inn + out > 0; t.innerHTML = App.monthBoat.card({ income: inn, now: inn - out, spent: out, due: 0, usual: .25, emiPaid: 0, saved: 0, toCome: 0, end: 0, when: 'now', rows: some ? 9 : 0 }, { day: 14, last: 31, days: 17 });
  const c = t.firstElementChild, how = c.querySelector('.lbl span + span'), p = c.querySelector('.tc-foot p'); if (how) how.remove(); ['role', 'tabindex', 'data-safe'].forEach(a => c.removeAttribute(a)); if (p) p.textContent = 'The water is your money left.'; return c; };
const sayOf = (type, c) => (type === 'income' ? 'Money in. The water rises.' : c.dataset.st === 'calm' ? 'Money out. The water falls a little.' : c.dataset.st === 'rough' ? 'Under the dots: less left than usual.' : 'Nothing left. The boat is stuck.');
const play = done => {
  if (playing || !on() || !App.monthBoat) return false;
  stop(); hush(); let inn = 0, out = 0;
  const ov = document.createElement('div'); ov.className = 'gx hp ph'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Play for a moment'); if (ov.showPopover) ov.setAttribute('popover', 'manual');
  ov.innerHTML = '<h1 aria-live="polite">Tap one and watch the boat</h1><div data-boat></div><div class="hp-ch">' + TRY.map((x, i) => '<button type="button" data-try="' + i + '"><em>' + App.iconFor(x[0], x[1]) + '</em>' + x[0] + '<small>' + (x[1] === 'income' ? '+' : '') + App.inr(x[2]) + '</small></button>').join('') +
    '</div><p>Made-up money. Nothing is saved.</p><button type="button" class="btn primary" data-play-end>Open my RuPeace</button>';
  document.body.append(ov); if (ov.showPopover) try { ov.showPopover(); } catch (e) { /* it stands over the page all the same */ }
  const h = ov.querySelector('h1'), host = ov.querySelector('[data-boat]'), draw = () => { const c = boat(inn, out); host.replaceChildren(c); App.monthBoat.start(c); return c; };
  draw();
  const end = () => { if (playing !== end) return; playing = null; ov.classList.add('out'); setTimeout(() => ov.remove(), App.reduced() ? 0 : 400); if (done) done(); };
  playing = end;
  ov.addEventListener('click', e => {
    if (e.target.closest('[data-play-end]')) return end();
    const b = e.target.closest('[data-try]'); if (!b) return; const x = TRY[Number(b.dataset.try)];
    if (x[1] === 'income') inn += x[2]; else out += x[2];
    h.textContent = sayOf(x[1], draw()); ov.querySelectorAll('[data-try]').forEach(o => o.classList.toggle('on', o === b));
    if (h.animate && !App.reduced()) h.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 350, easing: 'ease-out' });
  });
  return true;
};

/* ---------- Account › Help ---------- */
const GLASS = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>';
const rowOf = a => '<button type="button" class="ph-row" data-ask="' + a.id + '"><em style="--h:' + a.h + '">' + (a.svg || App.ico(a.ic)) + '</em><b>' + esc(a.q) + '</b><span class="go" aria-hidden="true">›</span></button>';
const mail = () => !!(App.support && App.features.on('support'));
const listOf = t => { const l = search(t); return l.length ? l.map(rowOf).join('') : '<p class="hp-none">Nothing like that here</p>' + (mail() ? '<button type="button" class="ph-row" data-ask-mail><em style="--h:#2fb5a8">' + App.ico('mail') + '</em><b>Email us</b><span class="go" aria-hidden="true">›</span></button>' : ''); };
const help = (el, top) => {
  el.innerHTML = top('Help', '#/account') + (on() ? '<div class="ph-card hp-q" data-ask-again>' + rowOf(ASK.find(a => a.run)) + '</div><label class="hp-find">' + GLASS + '<input type="search" data-ask-q placeholder="What do you want to do?" aria-label="What do you want to do?" autocomplete="off" enterkeyhint="search"></label><div class="ph-card hp-q" data-ask-list>' + listOf('') + '</div>' : '');
  const q = el.querySelector('[data-ask-q]'), box = el.querySelector('[data-ask-list]'); if (!q) return;
  q.addEventListener('input', () => { box.innerHTML = listOf(q.value); });
  q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); q.blur(); const l = search(q.value); if (l.length === 1) go(l[0].id); } });
  el.querySelector('[data-ask-again]').addEventListener('click', e => { const b = e.target.closest('[data-ask]'); if (b) go(b.dataset.ask); });
  box.addEventListener('click', e => { if (e.target.closest('[data-ask-mail]')) return App.support.open(); const b = e.target.closest('[data-ask]'); if (b) go(b.dataset.ask); });
};

App.helper = { on, play, round: goRound, rounds: ROUND, help, go, stop, page, search, asks: ASK, tips: TIPS, paidName, hush, leading: () => (way ? way.a.id : null), busy: () => !!playing || !!way };
})();
