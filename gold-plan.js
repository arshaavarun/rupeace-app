/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — the Gold sheets (Dec 2026; the owner's words, docs/gold/decisions.md): Get Gold, what you have, changing plan,
   a gift, a payment that failed, and the coin button on Account. Switch: 'goldbtn' for the button and its sheets.
   Buying is Google Play's own (the Play app, 2.7.2+: android/app/src/play Billing); every price and the trial length are
   the text Google gives, never typed here. The app that is not from the Play Store shows no price and no buying at all.
     App.gold.offer(topic)   the Gold sheet for what was tapped (a feature id, an Ahead item, or '')
     App.goldPlan.page(name, el)   called for each page (core/gold-locks.js) */
(function () {
'use strict';
const App = window.App, G = App.gold, X = App.goldLook, esc = App.esc;
if (!G || !X) return;
const STORE = 'https://play.google.com/store/apps/details?id=app.rupeace';
const feats = () => { try { return JSON.parse(window.RuPeaceAndroid.features()) || {}; } catch (e) { return {}; } };
const native = (m, a) => window.RPDrive.native(m, a);
const canBuy = () => !!(feats().billing && window.RPDrive && RPDrive.native);

/* ---------- words ---------- */
const others = () => (App.opt.people || []).filter(p => p.active !== 0 && (!App.me() || p.id !== App.me().id)).map(p => p.name);
const list = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
const nameOf = id => ((App.opt.people || []).find(p => Number(p.id) === Number(id)) || {}).name || 'someone in the family';
const isMe = id => !!App.me() && Number(App.me().id) === Number(id);
const day = iso => App.dm(iso) + (iso && iso.slice(0, 4) !== App.today().slice(0, 4) && App.mIx(iso.slice(0, 7)) - App.mIx(App.today().slice(0, 7)) > 9 ? ' ' + iso.slice(0, 4) : '');
const dayY = iso => App.dm(iso) + ' ' + String(iso).slice(0, 4);
const famWho = () => ['You'].concat(others()).join(' · ');
const TICKS = '<ul class="gld-ticks"><li>Every month ahead</li><li>As many loans, savings and plans as you need</li><li>Loan charts, Paid by and Paid for</li><li>Auto budgets</li><li>Family photos in notifications</li></ul>';
const say = (p, cls) => '<p class="gld-p' + (cls ? ' ' + cls : '') + '">' + esc(p) + '</p>';
const link = (t, k) => '<button type="button" class="gld-link" data-g="' + k + '">' + esc(t) + '</button>';
/** the message's place and the buttons, as in every pop-up (core/app.css, the house rules): foot([words, key]) or foot([left], [main]) */
const foot = (...b) => '<div class="qa-err" role="alert" data-gerr></div><div class="qa-foot">' + b.map(([t, k], i) => '<button type="button" class="btn ' + (i === b.length - 1 ? 'gld-metal' : 'gld-line') + '" data-g="' + k + '">' + esc(t) + '</button>').join('') + '</div>';
/** a sheet whose data-g buttons run do[k](d, button); one that fails says why on the sheet and stays. hint: behind the (i) by the title */
const open = (title, html, doIt, hint) => {
  const d = X.sheet(title, html, hint ? { hint: esc(hint) } : {});
  d.addEventListener('click', async e => {
    const b = e.target.closest('[data-g]'); if (!b) return;
    const f = (doIt || {})[b.dataset.g], err = d.querySelector('[data-gerr]');
    if (!f) return d.close2();
    if (err) err.textContent = '';
    b.disabled = true;
    try { await f(d, b); } catch (ex) { if (err) { err.textContent = ex.cancelled ? '' : ex.message; err.scrollIntoView({ block: 'nearest' }); } else if (!ex.cancelled) App.fail(ex); }
    b.disabled = false;
  });
  return d;
};

/* ---------- Google Play ---------- */
const note = (plan, how, e) => { if (App.applog && App.applog.buy) App.applog.buy(plan, how, e); };   // the app log: how it ended and why, never the purchase
let plansAt = null;
/** {one: {price, trial}, family: {price, trial}} as Google says it for this person; {} when Google has none to show */
const plans = async () => {
  if (!canBuy()) return {};
  if (plansAt && Date.now() - plansAt.at < 600e3) return plansAt.p;
  const r = await native('billingPlans', {}).catch(() => null), p = {};
  if (r && r.ok) { ['one', 'family'].forEach(k => { const x = (r.plans || {})['gold_' + k]; if (x && x.price) p[k] = Object.assign({}, x, { price: String(x.price).replace(/\.00$/, '') }); }); plansAt = { at: Date.now(), p }; }
  if (!Object.keys(p).length) note('', 'prices', r && !r.ok ? { message: r.error, code: r.code } : null);
  return p;
};
const had = async () => G.state().had.includes(await G.account());
/** Google's own payment screen; then the purchase is checked, signed and saved for the family */
async function buy(plan, change) {
  const st = G.state();
  if (!st.code) throw new Error('Gold is kept with your family’s data in Google Drive. Finish that first (Home › Data only on phone).');
  note(plan, 'open');
  const r = await native('billingBuy', Object.assign({ id: 'gold_' + plan, account: await G.account(), profile: st.code, trial: !(await had()) }, change || {}));
  if (!r.ok) { const e = new Error(r.error || 'Google Play did not finish. You have not been charged.'); e.cancelled = !!r.cancelled; note(plan, r.cancelled ? 'closed' : 'no', r.cancelled ? null : { message: e.message, code: r.code }); throw e; }
  if (r.pending) { note(plan, 'wait'); App.toast('Google is still waiting for your payment. Gold starts once it is through.', 'info'); return false; }
  try { await G.bought({ t: r.token, s: r.id || 'gold_' + plan }); }
  catch (ex) { note(plan, 'bad', ex); throw new Error('You have Gold with Google Play. RuPeace could not confirm it yet and tries again by itself.'); }
  note(plan, 'on'); plansAt = null; App.refresh();
  return true;
}
const manage = () => { if (canBuy()) native('billingManage', { id: ((G.state().paid || []).find(p => isMe(p.pay)) || {}).s || '' }); else window.open('https://play.google.com/store/account/subscriptions', '_blank', 'noopener'); };
/** what this Google Play account already has (a new phone, a reinstall, a purchase cut off half way): saved quietly */
async function owned() {
  if (!canBuy() || !App.me() || !G.state().code || !G.state().shown) return;   // Gold is hidden from this person: Google Play is not asked
  const r = await native('billingOwned', {}).catch(() => null), me = await G.account();
  for (const x of (r && r.ok && r.items) || []) if (x.account === me && !G.state().paid.some(p => p.t === x.token)) await G.bought({ t: x.token, s: x.id }).then(() => { note(x.id, 'found'); App.refresh(); }).catch(e => note(x.id, 'notyet', e));
}

/* ---------- Get Gold ---------- */
const COUNT = { loans: ['loan', 'loans', 'More loans with Gold'], savings: ['savings place', 'savings places', 'More savings places with Gold'], recurring: ['Recurring', 'Recurring', 'More Recurring with Gold'], events: ['event', 'events', 'More events with Gold'], bombs: ['Bomb', 'Bombs', 'More Bombs with Gold'] };
const ALL = 'Every month ahead, as many loans and plans as you need, charts, auto budgets and family photos in notifications.';
async function words(topic) {
  const c = COUNT[topic];
  if (!c) return [topic === 'autobudget' ? 'Budgets that set themselves' : 'RuPeace Gold', ALL];
  const L = await App.features.limits(), it = L && L.items && L.items[topic];
  if (!it) return [c[2], ALL];
  const w = n => n + ' ' + c[n === 1 ? 0 : 1];
  return [c[2], 'Free RuPeace keeps ' + w(it.free || App.features.list[topic].free) + '. ' + (it.used === 1 ? 'Your ' + c[0] + ' stays just as it is.' : it.used ? 'Your ' + w(it.used) + ' stay just as they are.' : '') + ' Gold adds as many as you need, plus every month ahead.'];
}
async function getGold(topic) {
  if (!canBuy()) return side();
  const [[t, p], P, old] = await Promise.all([words(topic), plans(), had()]);
  let pick = 'family';
  const trial = () => (!old && P[pick] && P[pick].trial) || 0;
  const paint = d => {
    const x = P[pick], n = trial();
    d.querySelector('[data-card]').innerHTML = X.card({ who: pick === 'one' ? 'You' : famWho(), plan: 'Gold ' + (pick === 'one' ? 'One' : 'Family'), right: n ? n + ' days free' : '' });
    d.querySelectorAll('[data-p]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.p === pick)));
    d.querySelector('[data-g="buy"]').textContent = n ? 'Try Gold free for ' + n + ' days' : 'Get Gold';
    d.querySelector('.gld-foot').textContent = x ? (n ? 'Then ' + x.price + ' a month.' : x.price + ' a month.') + ' Cancel any time in Google Play.' : '';
  };
  const pl = (k, name) => '<button type="button" data-p="' + k + '"><b>' + name + '</b><span>' + (P[k] ? esc(P[k].price) + ' a month' : k === 'one' ? 'Just you' : 'Everyone') + '</span></button>';
  const d = open(t, '<div data-card></div>' + TICKS + '<div class="gld-plans" role="group" aria-label="Plan">' + pl('one', 'Gold One') + pl('family', 'Gold Family') + '</div><p class="gld-foot"></p>' + foot(['Get Gold', 'buy']), {
    buy: async s => { if (!P[pick]) throw new Error('Google Play has nothing to show just now. Try again in a moment.'); if (await buy(pick)) { s.close2(); setTimeout(yours, 260); } else s.close2(); },
  }, p === ALL ? '' : p);   // the ticks already say all of it
  d.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) { pick = b.dataset.p; paint(d); } });
  paint(d);
}
/* the app that is not from the Play Store: no price, no buying */
const side = () => open('Get Gold from the Play Store', X.card({ who: famWho(), plan: 'Gold Family' }) + TICKS + foot(['Open Play Store', 'store']),
  { store: d => { d.close2(); window.open(STORE, '_blank', 'noopener'); } }, 'Gold is in the Play Store version of RuPeace. If someone in your family has Gold Family, you get it here too.');

/* ---------- what you have ---------- */
async function yours() {
  const st = G.state(), m = st.now; if (!m) return getGold('');
  const P = await plans(), one = m.p === 'one', gift = m.k !== 'paid', mine = isMe(m.pay), pr = k => (P[k] ? ' · ' + P[k].price + ' a month' : '');
  const title = one ? 'You have Gold' : 'Your family has Gold', D = m.until ? day(m.until) : '', name = one ? 'Gold One' : 'Gold Family';
  const ends = gift || m.st === 'ends' || m.nx === 'one';
  const top = X.card({ who: one ? 'You' : famWho(), plan: name, gift, right: D ? (ends ? 'until ' : 'renews ') + D : '' });
  if (gift) return open(title, top + say('Gold Family · a gift from RuPeace' + (D ? ' · until ' + D : '')) + TICKS + (D && !st.paid.length ? link('Get Gold to keep it after ' + D, 'get') : '') + foot(['Done', 'no']), { get: d => { d.close2(); setTimeout(() => getGold(''), 220); } });
  if (!mine) return open(title, top + say('Gold Family · paid by ' + nameOf(m.pay)) + TICKS + foot(['Done', 'no']), {}, 'Only ' + nameOf(m.pay) + ' can change or cancel it.');
  const go = f => d => { d.close2(); setTimeout(f, 220); };
  if (one) {
    const o = others(), rest = o.length ? ' · ' + (o.length > 2 ? 'everyone else is' : list(o) + (o.length > 1 ? ' are' : ' is')) + ' on free' : '';
    return open(title, top + say(name + pr('one') + rest) + TICKS + (canBuy() && m.st === 'renews' ? link('Manage in Google Play', 'manage') + foot(['Upgrade to Gold Family' + pr('family'), 'up']) : foot(['Manage in Google Play', 'manage'])), { up: go(upgrade), manage });
  }
  if (m.nx === 'one') return open(title, top + say('Everyone until ' + D + ' · then Gold One' + (P.one ? ' · ' + P.one.price : '')) + TICKS + (canBuy() ? link('Keep Gold Family', 'keep') : '') + foot(['Manage in Google Play', 'manage'], ['Done', 'no']),
    { manage, keep: async d => { if (await buy('family', { old: m0().t, mode: 'keep' })) { d.close2(); App.toast('Gold Family stays on'); } } });
  return open(title, top + say(name + pr('family') + ' · paid by You') + TICKS + (canBuy() && m.st === 'renews' ? link('Switch to Gold One', 'down') : '') + foot(['Manage in Google Play', 'manage'], ['Done', 'no']), { manage, down: go(downgrade) });
}
const m0 = () => G.state().paid.find(p => p.id === (G.state().now || {}).id) || {};
const ask = (title, from, to, rows, left, right, run) => open(title, X.change(from, to) + '<ul class="gld-qs">' + rows.map(r => '<li><i aria-hidden="true">' + r[0] + '</i><span>' + esc(r[1]) + '</span></li>').join('') + '</ul>' + foot([left, 'no'], [right, 'go']),
  { go: async d => { if (await run() !== false) { d.close2(); setTimeout(yours, 260); } } });
async function upgrade() {
  const P = await plans(), D = day(m0().until);
  ask('Upgrade to Gold Family?', 'me', 'fam', [['✓', 'Starts today for ' + list(['You'].concat(others()))], ['₹', 'Today you pay only the difference for the days left. Google shows the amount next.'], ['↻', 'From ' + D + ': ' + (P.family ? P.family.price : '') + ' a month']],
    'Not now', 'Continue', () => buy('family', { old: m0().t, mode: 'charge' }));
}
async function downgrade() {
  const P = await plans(), D = day(m0().until), o = others();
  ask('Switch to Gold One?', 'fam', 'me', [['✓', 'Your family keeps Gold until ' + D], ['↻', 'From ' + D + ': Gold One, ' + (P.one ? P.one.price : '') + ' a month, just for you']].concat(o.length ? [['♡', list(o) + (o.length > 1 ? ' go' : ' goes') + ' back to free. Nothing they added is lost.']] : []),
    'Keep Gold Family', 'Switch on ' + D, () => buy('one', { old: m0().t, mode: 'later' }));
}
const offer = topic => { const st = G.state(); return st.plan === 'none' ? getGold(topic) : yours(); };

/* ---------- a gift, once on each phone, when it arrives ---------- */
const SEEN = 'rp.gold.seen';
const seen = () => { try { return JSON.parse(localStorage.getItem(SEEN) || '[]'); } catch (e) { return []; } };
const msg = (g, end) => {
  const k = (g.m || {}).k, on = 'Gold Family is on us' + (end ? ' until ' + dayY(end) : '') + '.';
  return k === 'own' ? g.m.t : (k === 'thanks' ? 'Thank you for using RuPeace. ' : k === 'sorry' ? 'Sorry for the recent issues with RuPeace. ' : '') + on;
};
function gift() {
  const st = G.state(), g = st.gift;
  if (!st.shown || !g || seen().includes(g.id) || document.querySelector('dialog[open], .rp-lock, .hx') || (document.getElementById('rpSplash') && !document.getElementById('rpSplash').classList.contains('out'))) return;
  const all = g.k === 'all', paid = st.paid.find(p => !p.left && p.st === 'renews'), def = all && paid ? st.def.find(x => x.g === g.id) : null;
  if (all && paid && !def) return;                                 // their next charge moves first: said once it has
  try { localStorage.setItem(SEEN, JSON.stringify(seen().concat(g.id).slice(-30))); } catch (e) { /* shown again next time */ }
  const t = all ? 'A gift for everyone' : 'A gift from RuPeace';
  open(t, X.card({ who: famWho(), plan: 'Gold Family', gift: true, right: def ? 'renews ' + day(def.u) : g.until ? 'until ' + day(g.until) : '' }) + say(def ? msg(g).replace(/Gold Family is on us\.$/, 'You get ' + App.plural(Math.round((Date.parse(def.u) - Date.parse(def.was)) / 864e5), 'free day') + ' of Gold Family.') : msg(g, g.until), 'lit') +
    '<p class="gld-small">' + (def ? 'Your next payment moves from ' + day(def.was) + ' to ' + day(def.u) + '.' : g.until ? 'Nothing to pay. It ends on its own.' : 'Nothing to pay.') + '</p>' + TICKS + foot(['Enjoy Gold', 'no']));
}

/* ---------- on the pages ---------- */
function page(name, el) {
  if (!App.features.on('goldbtn') || !X.on()) return;
  const st = G.state();
  if (name === 'account') {
    if (st.shown) {
      const a = el.querySelector('.ac-acts'), back = st.plan === 'one' ? 'me' : st.plan === 'family' ? 'fam' : '';
      if (a) a.insertAdjacentHTML('beforeend', '<button type="button" class="ac-act" data-gld=""><i class="gld-c">' + X.coin(50, back) + '</i><span class="gld-text">' + (st.plan === 'none' ? 'Get Gold' : 'Gold') + '</span></button>');
    }
    if (App.goldGive) App.goldGive.row(el);
  }
  if (name === 'home') {
    const p = st.paid.find(x => x.st === 'retry' && isMe(x.pay) && !x.left), at = el.querySelector('.ph-hero');
    if (p && at) at.insertAdjacentHTML('afterend', '<div class="gld-row fix" role="button" tabindex="0" data-gldfix>' + X.coin(34, p.p === 'one' ? 'me' : 'fam', true) + '<span class="t"><b class="gld-text">Your Gold payment didn’t go through</b><small>Fix it in Google Play by ' + esc(day(p.until)) + ' to keep Gold</small></span><span class="gld-btn gld-metal">Fix payment</span></div>');
    setTimeout(gift, 1600);
  }
}
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-gldfix]')) manage(); });
/** the same as a notification, once for each payment that fails, on the payer's phone only (app 2.7.2+) */
const FAIL = 'rp.gold.fail';
function failed() {
  const p = G.state().paid.find(x => x.st === 'retry' && isMe(x.pay) && !x.left);
  try {
    if (!p) return localStorage.removeItem(FAIL);
    if (localStorage.getItem(FAIL) === p.id || !feats().mail || (App.notify && App.notify.on && !App.notify.on())) return;
    window.RuPeaceAndroid.remindNow(JSON.stringify({ kind: 'gold', title: 'Your Gold payment didn’t go through', text: 'Fix it in Google Play by ' + day(p.until) + ' to keep Gold', action: 'Fix payment', go: '#/goldfix' }));
    localStorage.setItem(FAIL, p.id);
  } catch (e) { /* the card on Home still says it */ }
}
document.addEventListener('gold', e => { if (App.features.on('goldbtn') && X.on() && App.me && App.me()) failed(); if (e.detail.changed && document.getElementById('main') && App.opt && !document.querySelector('dialog[open], .rp-lock')) setTimeout(() => App.refresh(), 50); });
setTimeout(() => owned().catch(() => {}), 15000);

G.offer = offer;
App.goldPlan = { page, gift, msg, dayY, manage };
})();
