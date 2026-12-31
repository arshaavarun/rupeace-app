/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* First-run setup (#24): a new family is taken through the setup steps in turn, each the real Settings page. */
(function () {
'use strict';
const App = window.App;
const esc = App.esc;
const { HUB, S, href, qp, setup, top } = App.ps;

/* ================= first-run setup (#24, approved previews p81a): a new family is taken through these steps in turn =================
   #/welcome is the warm welcome; Start opens step 1. Each step is the real page (#/settings?s=<page>&su=<step>) with a
   setup bar on top: what to do here, a big Add button, Previous and Next. "Must do" steps wait for an answer (add one, or
   the step's "none" answer: "It is just me", "None"); optional ones have Skip. While setup runs, the bottom
   bar is hidden and every other screen opens the step that is next, so closing the app picks up where it was.
   The progress (started, skipped steps, "none" answers, done) is kept on this phone: rp.setup.<family>. A family that
   already has accounts and never started this is not asked (it was set up before). Afterwards each page is
   reached the usual way (Family Setup, Ahead, Account), with nothing locked. */
const suKey = () => 'rp.setup.' + ((App.family && App.family.code) || 'here');
const suGet = () => App.jget(suKey(), {}) || {};
const suSet = st => App.jset(suKey(), st);
const suPut = (k, id) => { const st = suGet(); st[k] = Object.assign({}, st[k], { [id]: Date.now() }); suSet(st); };
const smsHere = () => !!(App.sms && App.sms.available());
const SETUP_ALL = [
  { id: 'people', s: 'family', t: 'Your family', need: 1, ic: 'family', add: 'Add a person', none: 'It is just me', miss: 'Add someone, or tap “It is just me”',
    say: 'Add everyone in your family whose money comes in or goes out. You are already on the list.' },
  { id: 'accounts', s: 'accounts', q: { k: 'bank' }, t: 'Bank accounts and cash', need: 1, ic: 'bank', add: 'Add a bank account', miss: 'Add a bank account or cash',
    say: 'Add each bank account and how much is in it today. Add cash too, if you want to keep track of it. You need at least one.' },
  { id: 'cards', s: 'accounts', q: { k: 'card' }, t: 'Credit cards', ic: 'card', add: 'Add a credit card',
    say: 'Add each credit card: what you owe on it today, its bill date and due date. RuPeace will remind you to pay.' },
  { id: 'loans', s: 'loans', t: 'Loans', ic: 'bank', add: 'Add a loan',
    say: 'Add any loan, like a home, car or gold loan. The app works out the monthly EMI for you.' },
  { id: 'savings', s: 'savings', t: 'Savings', ic: 'piggy', add: 'Add a savings place',
    say: 'Add where you save money, like mutual funds, PPF, FDs or gold, and how much each is worth today.' },
  { id: 'regular', s: 'recurring', t: 'Recurring', need: 1, ic: 'repeat', add: 'Add recurring', none: 'None', miss: 'Add one, or tap “None”',   // one list and one form, as on the Recurring page (owner, 30 Dec 2026)
    say: 'Add money that comes every month, like salary, and bills that come back, like rent, school fees or insurance.' },
  { id: 'sms', s: 'sms', get t() { return App.alerts ? 'Transaction alerts' : 'Bank messages'; }, rec: 1, ic: 'phone', get add() { return App.alerts ? '' : 'Turn on bank messages'; },   // core/phone-alerts.js: its own switches, no Add button
    get say() { return App.alerts ? App.alerts.say() : 'Let RuPeace read bank messages on this phone. Then most of your spending is filled in for you to confirm.'; } },
];
/** the steps on this phone (Bank messages only where the Android app can read them) */
App.setupSteps = () => SETUP_ALL.filter(x => x.id !== 'sms' || smsHere()).concat(App.inviteStep.here() ? App.inviteStep.def : []);   // inviting comes last: core/phone-invite-step.js
Object.defineProperty(App, 'SETUP', { get: App.setupSteps, configurable: true });
App.setupHref = id => { const st = SETUP_ALL.find(x => x.id === id) || (App.inviteStep.def.id === id ? App.inviteStep.def : SETUP_ALL[0]); return HUB + '?' + App.qs(Object.assign({ s: st.s }, st.q || {}, { su: st.id })); };
App.setupState = suGet;
App.setupStart = () => { const st = suGet(); if (!st.started) { st.started = Date.now(); suSet(st); } };
/** setup is running: a new family (no accounts yet), or one started on this phone and not finished */
App.setupActive = () => {
  if (!App.opt) return false;
  const st = suGet(); if (st.done) return false;
  return !App.people().length || !App.accounts().length || !!st.started;
};
/** [answered?] for each step on this phone */
App.setupStatus = async () => {
  const st = suGet(), skip = st.skip || {}, none = st.none || {}, o = k => (App.opt[k] || []).filter(x => x.active !== 0);
  const [rec, sv] = await Promise.all([App.api.get('/api/setup/recurring').catch(() => ({ rows: [] })), App.api.get('/api/setup/savings_places').catch(() => ({ rows: [] }))]);
  const accts = o('accounts'), recs = (rec.rows || []).filter(r => r.active !== 0), places = (sv.rows || []).filter(p => p.active !== 0);
  const done = {
    people: App.familyDone(), accounts: accts.some(a => a.kind !== 'card'), cards: accts.some(a => a.kind === 'card') || !!skip.cards,
    loans: o('loans').length > 0 || !!skip.loans, savings: places.length > 0 || !!skip.savings, regular: recs.length > 0 || !!none.regular,
    sms: !!(App.alerts ? App.alerts.on() : App.sms && App.sms.on && App.sms.on()) || !!skip.sms, invite: App.inviteStep.done(),
  };
  return App.setupSteps().map(x => !!done[x.id]);
};
/* while setup runs: no bottom bar, and every other screen opens the step that is next (core/core.js asks before drawing) */
App.setupGuard = name => {
  const on = App.setupActive();
  document.documentElement.classList.toggle('rp-setup', on);
  if (!on || name === 'welcome' || name === 'settings') return false;
  App.swap('#/welcome');
  return true;
};
App.backHooks.push(() => {                                    // Back during setup: the step before, never out of setup
  if (!App.setupActive() || document.querySelector('dialog[open]:not([data-closing])')) return false;
  const su = qp('su'), S_ = App.setupSteps(), k = S_.findIndex(x => x.id === su);
  if (k > 0) { location.hash = App.setupHref(S_[k - 1].id); return true; }
  return 'exit';                                              // the welcome or step 1: Back puts the app away
});
const setupBar = async (el, id) => {
  const S_ = App.setupSteps(), k = S_.findIndex(x => x.id === id); if (k < 0) return;
  const st = S_[k], ok = await App.setupStatus(), done = ok[k], nx = S_[k + 1], flow = App.setupActive(), su = suGet();
  if (flow) App.setupStart();
  const noneOn = st.none && (id === 'people' ? (() => { try { return localStorage.getItem('rp.familySolo') === '1'; } catch (e) { return false; } })() : !!(su.none || {})[id]);
  const tag = st.need ? '<span class="su-tag">Must do</span>' : st.rec ? '<span class="su-tag rec">Recommended</span>' : '<span class="su-tag opt">Optional</span>';
  const addLbl = st.add, cash = id === 'accounts' && !(App.opt.accounts || []).some(a => a.kind === 'cash' && a.active !== 0);
  const noneBtn = st.none && (!done || noneOn) ? '<button type="button" class="btn su-none' + (noneOn ? ' on' : '') + '" data-su-none aria-pressed="' + !!noneOn + '">' + (noneOn ? '✓ ' : '') + esc(st.none) + '</button>' : '';
  const bar = document.createElement('div');
  bar.className = 'su-bar';
  bar.innerHTML = '<div class="su-head"><span>Step ' + (k + 1) + ' of ' + S_.length + '</span>' + (flow ? tag : '<a href="#/home" class="su-exit">Close</a>') + '</div>' +
    '<div class="su-dots" aria-hidden="true" style="--n:' + S_.length + '">' + S_.map((x, j) => '<i class="' + (ok[j] ? 'ok' : '') + '"></i>').join('') + '<span class="su-cur" style="--k:' + k + '"></span></div>' +
    (addLbl ? '<div class="su-two">' + noneBtn + (cash ? '<button type="button" class="btn" data-su-cash>Add cash</button>' : '') +
      '<button type="button" class="btn su-add' + (done && !noneOn ? ' again' : '') + '" data-new>' + App.ico('plus') + '<span>' + esc(addLbl) + '</span></button></div>' : '');
  /* Back and Next stand at the bottom of every step, as in every pop-up: the main one on the right with the room that is left.
     A "must do" step without its answer says what is missing when Next is tapped, as a form does */
  const foot = document.createElement('div');
  foot.className = 'su-foot';
  foot.innerHTML = '<p class="su-err" role="alert"></p><div class="su-nav">' + (k ? '<a class="btn su-prev" href="' + esc(App.setupHref(S_[k - 1].id)) + '">Back</a>' : '') +
    (done || st.end ? (nx ? '<a class="btn su-next primary" href="' + esc(App.setupHref(nx.id)) + '">Next</a>' : '<button type="button" class="btn su-next primary" data-su-finish>Finish</button>')
      : st.need ? '<button type="button" class="btn su-next" data-su-need>Next</button>'
      : '<button type="button" class="btn su-next" data-su-skip>' + (st.rec ? 'Not now' : 'Skip') + '</button>') + '</div>';
  const topEl = el.querySelector('.ph-top');
  if (topEl) {
    topEl.after(bar);
    const t = topEl.querySelector('.ph-title');               // what the step is for: behind the (i) by its title
    if (t) { topEl.classList.add('hi-f'); topEl.querySelectorAll('.hi-src, .ph-title .hi-i').forEach(n => n.remove()); t.innerHTML = esc(st.t) + App.hintBtn(st.t); t.insertAdjacentHTML('afterend', '<div class="hint hi-src">' + esc(st.say + (flow && !k ? ' You can close the app any time. It opens here again.' : '')) + '</div>'); }
    const b = topEl.querySelector('[data-back]');
    if (b) { if (flow) b.remove(); else b.dataset.back = '#/account'; }                    // during setup Back is at the bottom
    const plus = topEl.querySelector('.pss-plus'); if (plus) plus.remove();                // the big Add button is enough
  } else el.prepend(bar);
  el.appendChild(foot);
  const act = async e => {
    if (e.target.closest('[data-su-need]')) { foot.querySelector('.su-err').textContent = st.miss; return; }
    if (e.target.closest('[data-su-none]')) {
      if (id === 'people') { try { if (noneOn) localStorage.removeItem('rp.familySolo'); else localStorage.setItem('rp.familySolo', '1'); } catch (ex) { /* ignore */ } }
      else { const s2 = suGet(); s2.none = Object.assign({}, s2.none); if (noneOn) delete s2.none[id]; else s2.none[id] = Date.now(); suSet(s2); }
      App.refresh(); return;
    }
    const finish = async () => {                              // the last step: done, if every "must do" step has its answer
      const ok2 = await App.setupStatus();
      if (!S_.every((x, j) => !x.need || ok2[j])) { location.hash = '#/welcome'; return; }   // one is still open: it opens there
      const s2 = suGet(); s2.done = Date.now(); suSet(s2);
      document.documentElement.classList.remove('rp-setup');
      if (App.guide && App.guide.setupFinished) App.guide.setupFinished();
      location.hash = '#/home';
    };
    if (e.target.closest('[data-su-skip]')) { suPut('skip', id); if (nx) location.hash = App.setupHref(nx.id); else finish(); return; }
    if (e.target.closest('[data-su-finish]')) { finish(); return; }
    if (e.target.closest('[data-su-cash]')) {                 // a cash hidden before comes back (a second "Cash" can't be made)
      const old = (App.opt.accounts || []).find(a => a.kind === 'cash' && a.active === 0);
      try { if (old) { await setup.put('accounts', old.id, { active: 1 }); App.toast(old.name + ' is shown again'); } else { await setup.add('accounts', { name: 'Cash', kind: 'cash', opening_date: App.today() }); App.toast('Cash added'); } App.refresh(); } catch (ex) { App.fail(ex); }
    }
  };
  bar.addEventListener('click', act); foot.addEventListener('click', act);
};

/* ---------- Bank messages as a setup step (the Android app only): the Add button opens the real Bank messages sheet, which
   says it all before Android asks. Here the same four lines, names only (App.sms.facts) ---------- */
S.sms = async el => {
  if (App.alerts) { el.innerHTML = top('Transaction alerts', '#/account'); App.alerts.put(el); return; }
  const on = !!(App.sms && App.sms.on && App.sms.on());
  el.innerHTML = top('Bank messages', '#/account') + (App.sms ? App.sms.facts(true) : '') + (on ? '<p class="sm-on">✓ Bank messages are on</p>' : '');
  el.addEventListener('click', e => { if (e.target.closest('[data-new]') && App.sms) App.sms.settings({ stay: true }); });
};


App.ps.setupBar = setupBar;   // the route (phone-settings.js)
})();
