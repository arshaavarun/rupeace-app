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
   the step's "none" answer: "It is just me", "Nothing regular"); optional ones have Skip. While setup runs, the bottom
   bar is hidden and every other screen opens the step that is next, so closing the app picks up where it was.
   The progress (started, skipped steps, "none" answers, done) is kept on this phone: rp.setup.<family>. A family that
   already has accounts and never started this is not asked (it was set up before). Afterwards each page is
   reached the usual way (Family Setup, Ahead, Account), with nothing locked. */
const suKey = () => 'rp.setup.' + ((App.family && App.family.code) || 'here');
const suGet = () => { try { return JSON.parse(localStorage.getItem(suKey()) || '{}') || {}; } catch (e) { return {}; } };
const suSet = st => { try { localStorage.setItem(suKey(), JSON.stringify(st)); } catch (e) { /* storage blocked */ } };
const suPut = (k, id) => { const st = suGet(); st[k] = Object.assign({}, st[k], { [id]: Date.now() }); suSet(st); };
const smsHere = () => !!(App.sms && App.sms.available());
const SETUP_ALL = [
  { id: 'people', s: 'family', t: 'Your family', need: 1, ic: 'family', add: 'Add a person', none: 'It is just me',
    say: 'Add everyone in your family whose money comes in or goes out. You are already on the list.' },
  { id: 'accounts', s: 'accounts', q: { k: 'bank' }, t: 'Bank accounts and cash', need: 1, ic: 'bank', add: 'Add a bank account',
    say: 'Add each bank account and how much is in it today. Add cash too, if you want to keep track of it. You need at least one.' },
  { id: 'cards', s: 'accounts', q: { k: 'card' }, t: 'Credit cards', ic: 'card', add: 'Add a credit card',
    say: 'Add each credit card: what you owe on it today, its bill date and due date. RuPeace will remind you to pay.' },
  { id: 'loans', s: 'loans', t: 'Loans', ic: 'bank', add: 'Add a loan',
    say: 'Add any loan, like a home, car or gold loan. The app works out the monthly EMI for you.' },
  { id: 'savings', s: 'savings', t: 'Savings', ic: 'piggy', add: 'Add a savings place',
    say: 'Add where you save money, like mutual funds, PPF, FDs or gold, and how much each is worth today.' },
  { id: 'regular', s: 'recurring', q: { t: 'income' }, t: 'Regular money in and out', need: 1, ic: 'repeat', add: 'Add income', none: 'Nothing regular',
    say: 'Add money that comes every month, like salary, and bills that come back, like rent, school fees or insurance.' },
  { id: 'sms', s: 'sms', t: 'Bank messages', rec: 1, ic: 'phone', add: 'Turn on bank messages',
    say: 'Let RuPeace read bank messages on this phone. Then most of your spending gets added by itself.' },
];
/** the steps on this phone (Bank messages only where the Android app can read them) */
App.setupSteps = () => SETUP_ALL.filter(x => x.id !== 'sms' || smsHere());
Object.defineProperty(App, 'SETUP', { get: App.setupSteps, configurable: true });
App.setupHref = id => { const st = SETUP_ALL.find(x => x.id === id) || SETUP_ALL[0]; return HUB + '?' + App.qs(Object.assign({ s: st.s }, st.q || {}, { su: st.id })); };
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
    sms: !!(App.sms && App.sms.on && App.sms.on()) || !!skip.sms,
  };
  return App.setupSteps().map(x => !!done[x.id]);
};
/* while setup runs: no bottom bar, and every other screen opens the step that is next (core/core.js asks before drawing) */
App.setupGuard = name => {
  const on = App.setupActive();
  document.documentElement.classList.toggle('rp-setup', on);
  if (!on || name === 'welcome' || name === 'settings') return false;
  location.replace('#/welcome');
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
  const part = id === 'regular' ? (qp('t') === 'out' ? 'out' : 'in') : '';
  const noneOn = st.none && (id === 'people' ? (() => { try { return localStorage.getItem('rp.familySolo') === '1'; } catch (e) { return false; } })() : !!(su.none || {})[id]);
  const tag = st.need ? '<span class="su-tag">Must do</span>' : st.rec ? '<span class="su-tag rec">Recommended</span>' : '<span class="su-tag opt">Optional</span>';
  const addLbl = part === 'out' ? 'Add a bill' : st.add;
  const bar = document.createElement('div');
  bar.className = 'su-bar';
  bar.innerHTML = '<div class="su-head"><span>Step ' + (k + 1) + ' of ' + S_.length + '</span>' + (flow ? tag : '<a href="#/home" class="su-exit">Close</a>') + '</div>' +
    '<div class="su-dots" aria-hidden="true">' + S_.map((x, j) => '<i class="' + (ok[j] ? 'ok' : '') + (j === k ? ' on' : '') + '"></i>').join('') + '</div>' +
    (part ? '<div class="su-parts" role="group" aria-label="Show"><a class="pchip" aria-pressed="' + (part === 'in') + '" href="' + esc(HUB + '?s=recurring&t=income&su=regular') + '">Money coming in</a>' +
      '<a class="pchip" aria-pressed="' + (part === 'out') + '" href="' + esc(HUB + '?s=recurring&t=out&su=regular') + '">Bills going out</a></div>' : '') +
    '<p class="su-say">' + esc(st.say) + '</p>' +
    '<button type="button" class="btn su-add' + (done && !noneOn ? ' again' : '') + '" data-new>' + App.ico('plus') + '<span>' + esc(addLbl) + '</span></button>' +
    (id === 'accounts' && !App.accounts().some(a => a.kind === 'cash' && a.active !== 0) ? '<button type="button" class="su-link" data-su-cash>+ Add cash (money in hand)</button>' : '') +
    (st.none && (!done || noneOn) ? '<button type="button" class="su-none' + (noneOn ? ' on' : '') + '" data-su-none aria-pressed="' + !!noneOn + '">' + (noneOn ? '✓ ' : '') + esc(st.none) + '</button>' : '') +
    '<div class="su-nav">' + (k ? '<a class="btn su-prev" href="' + esc(App.setupHref(S_[k - 1].id)) + '"><span class="ar">‹</span> Back</a>' : '<span></span>') +
      (done ? (nx ? '<a class="btn su-next primary" href="' + esc(App.setupHref(nx.id)) + '"><span>Next</span> <span class="ar">›</span></a>' : '<button type="button" class="btn su-next primary" data-su-finish><span>Finish</span> <span class="ar">›</span></button>')
        : st.need ? '<span class="btn su-next su-wait" aria-disabled="true"><span>Next</span> <span class="ar">›</span></span>'
        : '<button type="button" class="btn su-next" data-su-skip><span>' + (st.rec ? 'Not now' : 'Skip') + '</span> <span class="ar">›</span></button>') + '</div>' +
    (flow && st.need && !done ? '<p class="su-note">' + (st.none ? 'Add one, or tap “' + esc(st.none) + '”, to go on.' : 'Add one to go on.') + '</p>' : '') +
    (flow && k === 0 ? '<p class="su-note">You can close the app any time. It opens here again.</p>' : '');
  const topEl = el.querySelector('.ph-top');
  if (topEl) {
    topEl.after(bar);
    const t = topEl.querySelector('.ph-title'); if (t) t.textContent = st.t;
    const b = topEl.querySelector('[data-back]');
    if (b) { if (flow && !k) b.style.visibility = 'hidden'; b.dataset.back = flow ? (k ? App.setupHref(S_[k - 1].id) : '') : '#/account'; }
    const plus = topEl.querySelector('.pss-plus'); if (plus) plus.remove();                // the big Add button is enough
    el.querySelectorAll('.ph-empty').forEach(n => { n.innerHTML = n.innerHTML.replace(/Tap \+ to add/g, 'Tap the button above to add').replace(/Tap \+/g, 'Tap the button above'); });
  } else el.prepend(bar);
  bar.addEventListener('click', async e => {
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
  });
};

/* ---------- Bank messages as a setup step (the Android app only): the Add button opens the real Bank messages sheet.
   Its lines say what the sheet and the privacy page say (Play's SMS review compares them) ---------- */
S.sms = async el => {
  const on = !!(App.sms && App.sms.on && App.sms.on());
  el.innerHTML = top('Bank messages', '#/account') +
    '<div class="ph-card sm-step"><ul class="sm-ticks">' + ['RuPeace checks each new SMS on this phone for bank, card and UPI alerts. Other texts and OTPs are ignored and not kept.', 'Nothing is added to your records until you confirm. A text’s words are deleted a few days after you handle it.', 'You can turn it off any time.'].map(t =>
      '<li><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' + t + '</li>').join('') + '</ul>' +
    (on ? '<p class="sm-on">✓ Bank messages are on</p>' : '') + '</div>';
  el.addEventListener('click', e => { if (e.target.closest('[data-new]') && App.sms) App.sms.settings({ stay: true }); });
};


App.ps.setupBar = setupBar;   // the route (phone-settings.js)
})();
