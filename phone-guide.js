/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* What this person has seen (kept on this phone, localStorage rp.guide.<person id>), and the small parts round the helper:
   - the "i" at the top of a screen (About this screen);
   - the welcome of someone who starts a family (#/welcome, then core/phone-setup.js); after the setup, or for someone who joins a family that is already set up,
     they play for a moment with made-up money (core/phone-helper.js). Nothing else is ever shown to them first;
   - Account > Help is core/phone-helper.js; the "Allow computer checks" row under it is here.
   The tours this file used to hold are gone (owner, 30 Dec 2026). */
(function () {
'use strict';
const App = window.App;
const esc = App.esc;

/* ---------- this person's progress ---------- */
const key = () => 'rp.guide.' + ((App.me() || {}).id || 'x');
const load = () => App.jget(key(), {}) || {};
const save = st => App.jset(key(), st);                            // storage blocked: shown again next time
const mark = id => { const st = load(); if (st[id]) return; st[id] = Date.now(); save(st); };

/* ---------- one-time tips: App.guide.tip(id, text) -> html, or '' once dismissed ---------- */
/* A screen's tip is no longer a bar at the top (it pushed everything down): the screen gets a small i next to the
   photo, and the i opens "About <screen>" with the tip as a few short points. A dot on the i until it is read. */
const TIPS = {};
const tip = (id, text) => { TIPS[id] = text; return '<i hidden data-tip="' + esc(id) + '"></i>'; };
App.onScreen = el => {
  const m = el.querySelector('[data-tip]'), topEl = el.querySelector('.ph-top');
  if (!m || !topEl || topEl.querySelector('[data-info]')) return;
  const id = m.dataset.tip, av = topEl.querySelector('[data-avatar]');
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'ph-ib ph-info' + (load()['tip:' + id] ? '' : ' new'); b.dataset.info = id;
  b.setAttribute('aria-label', 'About this screen'); b.innerHTML = App.iMark;
  if (av) av.before(b); else topEl.appendChild(b);
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-info]'); if (!b) return;
  const id = b.dataset.info, text = TIPS[id] || '';
  const points = (/<br\s*\/?>/i.test(text) ? text.split(/\s*<br\s*\/?>\s*/i) : text.split(/(?<=[.!?])\s+(?=[A-Z“"<])/)).filter(Boolean);   // lines broken by hand are the points as written; else one point a sentence
  const name = (document.title || '').split(' · ')[0] || 'this screen';
  b.classList.add('on'); b.classList.remove('new'); mark('tip:' + id);
  App.bsheet({ title: 'About ' + name, cls: 'qa about-sheet', focus: false, onClose: () => b.classList.remove('on'),
    body: '<ul class="ab-list">' + points.map(p => '<li>' + p + '</li>').join('') + '</ul>' +
      '<div class="qa-foot"><button type="button" class="btn primary" data-bs-close>Got it</button></div>' });
});

/* a small burst of colour from the middle of the screen */
function confetti() {
  const c = document.createElement('div');
  c.className = 'gw-burst';
  const cols = ['#2dd4bf', '#5ee0a8', '#f0997b', '#e0a24f', '#ed93b1', '#4e9fd1'];
  c.innerHTML = Array.from({ length: 28 }, (_, k) => '<i style="background:' + cols[k % cols.length] + ';--x:' + (Math.cos(k * 2.4) * (90 + (k % 5) * 22)).toFixed(0) + 'px;--y:' +
    (Math.sin(k * 1.7) * 120 - 90).toFixed(0) + 'px;--r:' + (k * 47 % 360) + 'deg;animation-delay:' + (k % 6) * 25 + 'ms"></i>').join('');
  if (typeof c.showPopover === 'function') c.setAttribute('popover', 'manual');
  document.body.appendChild(c);
  if (c.showPopover) { try { c.showPopover(); } catch (e) { /* ignore */ } }
  setTimeout(() => c.remove(), 1600);
}

const busy = () => !!document.querySelector('#rpSplash:not(.out), .rp-lock, .hx, .gx');
const setupOn = () => !!(App.setupActive && App.setupActive());

/* ---------- the welcome: a full screen in the look of the sign-in screens (a teal top, a calm card below) ---------- */
const WELCOME = {
  owner: () => ({ kicker: 'Welcome to RuPeace', title: 'Your family’s money, in one place', btn: 'Start with my family',
    text: 'Let’s set it up together. It takes about 5 minutes.',
    items: [['Your family', 'Members who earn and can spend.'], ['Bank accounts and cash', 'And credit cards, loans and savings, if applicable.'], ['Recurring', 'Salary, rent, fees, insurance, etc.']]
      .concat(App.sms && App.sms.available() ? [[App.alerts ? 'Transaction alerts' : 'Bank messages', 'Your spending, filled in for you to confirm.']] : []) }),
};
const welcomeHtml = kind => {
  const w = WELCOME[kind]();
  return '<div class="gx-hero"><div class="gx-logo" aria-hidden="true">₹</div><div class="gx-brand">RuPeace</div></div>' +
    '<div class="gx-body"><div class="gx-kick">' + esc(w.kicker) + '</div><h1 class="gx-h">' + esc(w.title) + '</h1><p class="gx-p">' + esc(w.text) + '</p>' +
    '<ol class="gx-list">' + w.items.map((x, k) => '<li><i aria-hidden="true">' + (k + 1) + '</i><div><b>' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></div></li>').join('') + '</ol>' +
    '<div class="gx-sp"></div><button type="button" class="btn primary gx-go" data-gx-go>' + esc(w.btn) + '</button></div>';
};
/* someone who joined a family that is set up plays for a moment first; then they are asked about transaction alerts (core/phone-alerts.js) */
let welcoming = false;                                               // it is up, or about to be (Home can draw twice meanwhile)
const atHome = () => /^#?\/?(home)?$/.test(location.hash.split('?')[0]);
const meet = after => {
  /* what is to be asked afterwards waits until they are back on Home: the round ends elsewhere */
  const then = () => { if (!after) return; if (atHome()) return after(); const f = () => { if (atHome()) { window.removeEventListener('hashchange', f); after(); } }; window.addEventListener('hashchange', f); };
  const done = () => { const s = load(); s.home = s.home || Date.now(); save(s); confetti(); App.refresh(); const led = App.helper.round(then); welcoming = false; if (!led) then(); };   // Home's own boat is drawn again: play moved the same one. Then once round the app
  if (!App.helper || !App.helper.play(done)) { const s = load(); s.home = s.home || Date.now(); save(s); welcoming = false; if (after) after(); }
};
const memberWelcome = () => {
  if (welcoming || load().home || document.querySelector('.gx') || !/^#?\/?(home)?$/.test(location.hash.split('?')[0])) return;
  welcoming = true; window.scrollTo(0, 0); meet(() => { if (App.alerts) setTimeout(App.alerts.joined, 1200); });
};

/* ---------- Help: "Allow computer checks" (Android app; hidden until the version line is tapped 7 times) ----------
   Lets a computer on a cable inspect the app's screens (chrome://inspect) for fixing problems, for 7 days, only while
   USB debugging is on. Turning it on is confirmed by the phone itself (android/.../MainActivity.java checksSet). */
const AND = () => window.RuPeaceAndroid || null;
function checksUI(el) {
  const a = AND(); if (!a || !a.checks) return;
  const host = el.querySelector('[data-checks]'), ver = el.querySelector('[data-ver]');
  const state = () => { try { return JSON.parse(a.checks()); } catch (e) { return null; } };
  let shown = false, taps = 0, tapT = 0;
  const draw = st => {
    st = st || state();
    if (!st || st.debugBuild || (!st.on && !shown)) { host.innerHTML = ''; return; }
    const until = st.on && st.until ? new Date(st.until).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '';
    host.innerHTML = '<div class="ph-card"><button type="button" class="pss-sw" role="switch" data-chk aria-checked="' + !!st.on + '"><span>Allow computer checks<small>' +
      (st.on ? 'On until ' + App.esc(until) + (st.usb ? '' : '. Works only while USB debugging is on') : 'For fixing problems: a computer on a cable can look at RuPeace for 7 days') +
      '</small></span><i></i></button></div>';
  };
  window.RuPeaceChecks = st => { shown = true; if (host.isConnected) draw(st); };
  host.addEventListener('click', e => {
    if (!e.target.closest('[data-chk]')) return;
    const st = state();
    a.checksSet(!(st && st.on));
  });
  if (ver) ver.addEventListener('click', () => {
    const now = Date.now();
    taps = now - tapT < 1500 ? taps + 1 : 1; tapT = now;
    if (taps >= 7 && !shown) { shown = true; draw(); }
  });
  draw();
}

/* ---------- Account › Help: the questions (core/phone-helper.js); the app's version under them ---------- */
function helpScreen(el, top) {
  if (App.helper) App.helper.help(el, top); else el.innerHTML = top('Help', '#/account');
  el.insertAdjacentHTML('beforeend', '<div data-checks></div>' + (AND() && AND().appVersion ? '<p class="gd-ver" data-ver>RuPeace ' + App.esc(AND().appVersion()) + '</p>' : ''));
  checksUI(el);
}

/* Help > Start the helper again: they play once more, and what comes once (the one-line tips, the dots on the i's) may come again. Only this list goes: nothing
   else that is remembered about this person, and never anything they entered */
const again = () => {
  if (welcoming || !App.me()) return false;
  const st = load(); Object.keys(st).forEach(k => { if (/^(one|tip):/.test(k) || ['oneDay', 'added', 'paid', 'month', 'edited'].includes(k)) delete st[k]; });
  st.home = Date.now(); save(st); welcoming = true; if (!/^#?\/?(home)?$/.test(location.hash)) location.hash = '#/home'; window.scrollTo(0, 0); meet(); return true;
};

App.guide = {
  mark, tip, help: helpScreen, welcomeHtml, again, state: load, keep: save,
  /** someone new on this phone, who gets the welcome and plays for a moment (core/phone-close.js holds its month welcome back) */
  isNew() { const st = load(); return !!App.me() && !st.home && !(st.tourV || st.walk || st.walkSkipped || st.hideCard) && !setupOn(); },
  /** after a screen draws (core/core.js): the one line that may help there */
  page(name) { if (App.helper) App.helper.page(name); },
  /** after Home draws: someone new plays for a moment first; people who used the app before do not */
  home() {
    const st = load();
    if (!App.me() || setupOn()) return;
    if (!st.v3) {
      st.v3 = Date.now();
      if (st.tourV || st.walk || st.walkSkipped || st.hideCard || st.home) {          // used the app before this helper: nothing to show them first
        st.home = st.home || Date.now();
        delete st.tourV; delete st.walk; delete st.walkSkipped; delete st.hideCard;
      }
      save(st);
    }
    const later = (f, tries) => setTimeout(() => { if (busy() || document.querySelector('dialog[open]:not([data-closing])')) { if ((tries || 0) < 40) later(f, (tries || 0) + 1); return; } f(); }, tries ? 500 : 700);
    if (!st.home) {
      // the family's own Self, or someone who joined over a week ago, is back (a reinstall, a new phone): no welcome
      const me = App.me(), j = me && Date.parse(me.joined || '');
      if (me && (/^self$/i.test(me.relation || '') || (j && Date.now() - j > 7 * 864e5))) {
        st.home = Date.now(); save(st); return;
      }
      if (!welcoming) later(memberWelcome);
    }
  },
  /** nothing of the first-run welcome is up or still to come: other first-time asks (notifications, health reports) wait
   *  for this, so they come one at a time and never over the welcome, or while the helper points at something */
  quiet() { return !busy() && !welcoming && !(App.helper && App.helper.busy()) && !App.guide.isNew(); },
  /** the last setup step was finished: Home opens, and they play for a moment over it */
  setupFinished() { const st = load(); st.v3 = st.v3 || Date.now(); st.home = Date.now(); delete st.ptr; save(st); if (App.news && App.news.old) App.news.old(); welcoming = true; setTimeout(() => meet(), 400); },
};
})();
