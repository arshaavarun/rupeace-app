/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* The helper (#24, approved previews p81a-c), for each person on each phone:
   - someone who joins a family that is already set up gets a welcome and a short walk over Home (5 steps, all of them);
     the person who creates a family gets the welcome and setup steps instead (#/welcome, core/phone-setup.js);
   - after that the helper stays out of the way: each part of the app (Activity, +, each kind of entry, Worth, Ahead,
     Loans, Savings, Recurring, Events, Bombs) gets a short walk only the first time this person opens it. "Not now"
     ends that walk for good; Account › Help plays any of them again;
   - each screen keeps its small "i" (About this screen).
   Progress is kept on this phone per person (localStorage rp.guide.<person id>). */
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

/* ---------- the hands-on walk: it points at one real thing at a time and waits for you to do it ----------
   An overlay in the browser's top layer (a manual popover, so it sits above bottom sheets without blocking them) dims
   everything except the highlighted thing; taps there go through to the app, taps elsewhere only nudge the bubble.
   A step: { sel (CSS, found again every frame), title, text, wait: 'tap' | 'next' | function (step) -> true when done,
   then (ms to wait once done), finger (show the tapping finger), skipIfMissing (ms), need (function: what this step
   needs on screen, e.g. the add sheet) + backTo (step to return to when it is gone, e.g. "Tap +") }.
   Next only shows on 'next' steps: every other step waits for the person to do the thing. On a 'next' step the
   highlighted thing is only shown, not tappable (a tap there would open something behind the bubble).
   The walk steps aside (paused) while something it did not ask for is on top: another sheet or pop-up (e.g. a new
   category's name) or the phone keyboard. It comes back when that is gone. */
const FINGER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V10l.5-1a1.5 1.5 0 0 1 2.7 1.2l-.2.4.4-.6a1.5 1.5 0 0 1 2.5 1.6l-.2.4a1.4 1.4 0 0 1 2.3 1.5L17.6 18a5 5 0 0 1-4.5 3H12a5 5 0 0 1-4.2-2.3L5.2 14.6a1.4 1.4 0 0 1 2.2-1.8L9 14.5"/></svg>';
let walking = null;
let lastSaved = null, savedAt = 0;

function walk(steps, done) {
  if (walking) return;
  const ov = document.createElement('div');
  ov.className = 'gw';
  const POP = typeof ov.showPopover === 'function';
  if (POP) ov.setAttribute('popover', 'manual');
  ov.innerHTML = '<div class="gw-b gw-t"></div><div class="gw-b gw-l"></div><div class="gw-b gw-r"></div><div class="gw-b gw-d"></div><div class="gw-full"></div>' +
    '<div class="gw-hole"></div><div class="gw-ring"></div><div class="gw-ring two"></div><div class="gw-finger">' + FINGER + '</div>' +
    '<div class="gw-bub" role="dialog" aria-live="polite" aria-label="Guide"><span class="gw-ar"></span><div class="gw-step"></div><h3></h3><p></p>' +
    '<div class="gw-btns"><button type="button" class="gw-skip">Not now</button><span class="gw-dots"></span><button type="button" class="btn primary gw-next">Next</button></div></div><div class="gw-conf"></div>';
  document.body.appendChild(ov);
  const $ = s => ov.querySelector(s);
  const bub = $('.gw-bub'), next = $('.gw-next');
  let i = -1, raf = 0, target = null, poll = 0, since = 0, cleanup = [], frontedFor = null, waiting = false;
  let cur = null;                                // where the ring is drawn, in page terms: it glides to each step, and moves with the page
  const front = () => { if (POP) { try { if (ov.matches(':popover-open')) ov.hidePopover(); ov.showPopover(); } catch (e) { /* not shown: fine */ } } };
  const stop = () => {
    walking = null;
    cancelAnimationFrame(raf); clearInterval(poll); cleanup.forEach(f => f()); cleanup = [];
    if (POP) { try { ov.hidePopover(); } catch (e) { /* ignore */ } }
    ov.remove();
  };
  walking = { stop, skip: () => finish('skipped'), must: !!(steps[0] && steps[0].noSkip) };
  const finish = how => { stop(); if (done) done(how); };

  /* every frame: follow the target (sheets slide, pages scroll) */
  function frame() {
    const s = steps[i];
    target = s && s.sel ? document.querySelector(s.sel) : null;
    /* a sheet or pop-up on top that the step is not about, or the keyboard: step aside */
    const modals = [...document.querySelectorAll('dialog[open]:not([data-closing])')].filter(d => !d.classList.contains('docked'));
    const topm = modals[modals.length - 1] || null, mine = !!(topm && target && topm.contains(target));
    const kb = document.documentElement.classList.contains('kb') && !(target && target.contains(document.activeElement));
    ov.classList.toggle('paused', !!(topm && !mine) || kb);
    if (mine && frontedFor !== topm) { frontedFor = topm; front(); }      // the step is inside a sheet: sit above it
    if (!topm) frontedFor = null;
    ov.classList.toggle('waiting', waiting);
    const r = target && target.getBoundingClientRect();
    const show = !!(r && r.width && r.height && r.bottom > 0 && r.top < innerHeight);   // off the screen (a bar slid away): no ring there
    ov.classList.toggle('center', !show);
    if (show) {
      const pad = s.pad == null ? 6 : s.pad, to = { x: r.left - pad, y: r.top - pad + scrollY, w: r.width + pad * 2, h: r.height + pad * 2 };
      // glide, never overshoot; the page scrolling moves it at once (page terms), so it never trails the thing it points at
      if (!cur || (App.reduced && App.reduced())) cur = to;
      else { let near = true; for (const k in to) { cur[k] += (to[k] - cur[k]) * 0.3; if (Math.abs(to[k] - cur[k]) < 0.6) cur[k] = to[k]; else near = false; } if (near) cur = to; }
      const x = cur.x, y = cur.y - scrollY, w = cur.w, h = cur.h;
      const round = w < 72 && Math.abs(w - h) < 14;
      $('.gw-t').style.cssText = 'left:0;top:0;right:0;height:' + Math.max(0, y) + 'px';
      $('.gw-d').style.cssText = 'left:0;right:0;bottom:0;top:' + (y + h) + 'px';
      $('.gw-l').style.cssText = 'left:0;top:' + y + 'px;height:' + h + 'px;width:' + Math.max(0, x) + 'px';
      $('.gw-r').style.cssText = 'right:0;top:' + y + 'px;height:' + h + 'px;left:' + (x + w) + 'px';
      const ring = 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px;border-radius:' + (round ? '50%' : '18px');
      $('.gw-ring').style.cssText = ring; $('.gw-ring.two').style.cssText = ring;
      $('.gw-hole').style.cssText = ring + (s.wait === 'next' || s.block ? '' : ';display:none');
      const f = $('.gw-finger');
      f.style.cssText = s.finger ? 'left:' + (x + w / 2 - 6) + 'px;top:' + (y + h / 2 + 2) + 'px' : 'display:none';
      const bh = bub.offsetHeight, below = y + h / 2 < innerHeight * 0.5;
      let top = below ? y + h + 14 : y - bh - 14;
      top = Math.max(12, Math.min(innerHeight - bh - 12, top));
      bub.style.top = top + 'px'; bub.style.bottom = '';
      const ar = $('.gw-ar'), bx = bub.getBoundingClientRect().left;
      ar.style.display = ''; ar.style.left = Math.max(14, Math.min(bub.offsetWidth - 28, x + w / 2 - bx - 7)) + 'px';
      ar.classList.toggle('up', below);
    } else {
      cur = null;
      bub.style.top = ''; $('.gw-ar').style.display = 'none'; $('.gw-finger').style.display = 'none';
    }
    raf = requestAnimationFrame(frame);
  }

  function go(k) {
    clearInterval(poll); cleanup.forEach(f => f()); cleanup = [];
    i = k;
    if (i >= steps.length) return finish('done');
    waiting = false;
    const s = steps[i];
    if (s.enter) s.enter();
    const tb = s.sel && document.querySelector(s.sel), bar = tb && tb.closest('.ph-top');
    if (bar) bar.classList.remove('hid');                            // the top bar slides away on scroll: bring it back for its step
    if (s.sel && s.scroll !== false) { const t = document.querySelector(s.sel); if (t && !t.closest('dialog, .bnav, .ph-top')) { const r = t.getBoundingClientRect(); if (r.top < 70 || r.bottom > innerHeight - 200) t.scrollIntoView({ block: 'center', behavior: App.reduced && App.reduced() ? 'auto' : 'smooth' }); } }
    bub.classList.remove('in'); void bub.offsetWidth; bub.classList.add('in');
    $('.gw-step').textContent = s.step || '';
    $('h3').textContent = typeof s.title === 'function' ? s.title() : s.title;
    $('p').innerHTML = typeof s.text === 'function' ? s.text() : s.text;
    $('.gw-dots').innerHTML = steps.filter(x => x.dot).map((x, j) => '<i' + (steps.indexOf(x) <= i ? ' class="on"' : '') + '></i>').join('');
    next.hidden = s.wait !== 'next';
    next.textContent = s.nextLabel || 'Got it, next';
    $('.gw-skip').textContent = (typeof s.skipLabel === 'function' ? s.skipLabel() : s.skipLabel) || 'Not now';
    $('.gw-skip').hidden = !!s.noSkip;
    front();
    since = Date.now(); s.at = since; s.lost = 0;
    const done = () => { clearInterval(poll); waiting = true; setTimeout(() => { if (walking) go(i + 1); }, s.then || 250); };
    if (s.wait === 'tap') {
      const h = e => { const t = document.querySelector(s.sel); if (t && t.contains(e.target)) { document.removeEventListener('click', h, true); done(); } };
      document.addEventListener('click', h, true);
      cleanup.push(() => document.removeEventListener('click', h, true));
    }
    poll = setInterval(() => {
      if (typeof s.wait === 'function' && s.wait(s)) return done();
      if (s.need && !s.need()) {                       // e.g. the add sheet was closed: back to the step that opens it
        s.lost = s.lost || Date.now();
        if (Date.now() - s.lost > 900) { clearInterval(poll); return s.backTo === -1 ? finish('gone') : go(s.backTo || 0); }   // -1: the sheet it was about is gone, so the walk ends
        return;
      }
      s.lost = 0;
      const found = !s.sel || document.querySelector(s.sel);
      if (!found && s.skipIfMissing && Date.now() - since > s.skipIfMissing) { clearInterval(poll); return go(i + 1); }
    }, 220);
  }
  next.onclick = () => { const s = steps[i]; if (s && s.onNext) s.onNext(); go(i + 1); };
  $('.gw-skip').onclick = async () => { const s = steps[i]; if (s && s.onSkip) { await s.onSkip(); return go(i + 1); } finish('skipped'); };
  ov.querySelectorAll('.gw-b, .gw-full, .gw-hole').forEach(b => b.addEventListener('click', () => { bub.classList.remove('nudge'); void bub.offsetWidth; bub.classList.add('nudge'); }));
  if (POP) ov.showPopover();
  raf = requestAnimationFrame(frame);
  go(0);
  return walking;
}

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

/* ---------- the short walks: one for each part of the app, in plain words ----------
   Each step points at one real thing; "Got it, next" moves on, "Not now" ends the walk (it is not shown again).
   page: where the walk belongs (to play it again from Help); open(): opens what it is about. */
const DLG = s => 'dialog[open]:not([data-closing]) ' + s;
const SHEET = c => () => !!document.querySelector('dialog.' + c + '[open]:not([data-closing])');
const plus = () => { const b = document.querySelector('[data-bnav-add]'); if (b) b.click(); };
const WALKS = {
  home: { name: 'Home', page: '#/home', steps: [
    { sel: '.hm-safe[data-fresh]', title: 'This month', text: 'The water is the money you have left. Add your salary and it fills; every spend lowers it. The boat floats while there is enough for what is still to pay.', skipIfMissing: 1 },
    { sel: '.hm-safe:not([data-fresh])', title: 'This month', text: 'The water is your money left now, and the yellow line is your pending dues. The boat floats while there is enough for it. Tap to see how it is worked out.', skipIfMissing: 1 },
    { sel: '.hm-wallet', title: 'Your money now', text: 'Each bank account, cash and credit card, with what is in it today. Tap one to see what went in and out of it.', skipIfMissing: 1 },
    { sel: '.hm-ahead', title: 'The next 12 months', text: 'Where your bank and cash are heading, month by month. If money will run short in some month, you see it here first.', skipIfMissing: 1 },
    { sel: '.bnav', title: 'The bar at the bottom', text: '<b>+</b> adds money spent or received. <b>Activity</b> lists every entry. <b>Worth</b> is what the family owns and owes. <b>Ahead</b> has loans, savings and what is coming up.' },
    { sel: '.ph-top [data-avatar]', title: 'Your photo', text: 'Tap it for your PIN and fingerprint, bank messages, and the family’s setup. From now on, a short guide like this shows only the first time you open something.', nextLabel: 'Done' },
  ] },
  activity: { name: 'Activity', page: '#/ledger', steps: [
    { sel: '.ph-ledger .mb-bar', title: 'This month in short', text: 'What went out (spent, saved, loans) against what came in, and what is left. With a filter on, it shows just that part.' },
    { sel: '.ph-ledger [data-lfilter]', title: 'Filter', text: 'Show only some entries: a type, paid by, paid for, an account or card, paid via, a category, an amount. What you pick shows next to it; tap ✕ to drop one.' },
    { sel: '.ph-ledger [data-lsearch]', title: 'Find anything', text: 'Tap here to search this month by a shop, a note, a category, a person or an amount.' },
    { sel: '.ph-ledger .ld-dues', title: 'Still to pay', text: 'Bills, EMIs and card payments due this month, late ones first. Tap <b>Paid</b> when one is done.', skipIfMissing: 1 },
    { sel: '.ph-ledger [data-eid]', title: 'Every entry', text: 'Everything added this month, by everyone. Tap an entry to change it or delete it.', skipIfMissing: 1, nextLabel: 'Done' },
  ] },
  add: { name: 'The + button', page: '#/home', open: plus, need: SHEET('add-pick'), steps: [
    { sel: DLG('[data-addtype="expense"]'), title: 'Expense', text: 'Money you spent, like groceries, fuel or a bill.' },
    { sel: DLG('[data-addtype="income"]'), title: 'Income', text: 'Money that came in, like salary, a refund or a gift.' },
    { sel: DLG('[data-addtype="savings"]'), title: 'Savings', text: 'Money you put away, like a SIP, PPF or FD.' },
    { sel: DLG('[data-addtype="loan"]'), title: 'Loan', text: 'A loan payment: an EMI, interest, or any money paid back on a loan.' },
    { sel: DLG('[data-addtype="transfer"]'), title: 'Transfer', text: 'Money moved between your own accounts, like from the bank to cash. It does not count as spending.', nextLabel: 'Done' },
  ] },
  'add-expense': { name: 'Adding an expense', type: 'expense', need: SHEET('qa3'), steps: [
    { sel: DLG('[data-keys]'), title: 'Type the amount', text: 'Use these keys to type how much you spent.' },
    { sel: DLG('[data-cats]'), title: 'What was it for?', text: 'Tap a category, like Groceries or Fuel.' },
    { sel: DLG('[data-sum]'), title: 'The rest is filled in', text: 'Paid by, paid via and the date are guessed for you. Tap any of them to change it. Then tap <b>✓</b> to save.', nextLabel: 'Done' },
  ] },
  'add-income': { name: 'Adding income', type: 'income', need: SHEET('qa3'), steps: [
    { sel: DLG('[data-cats]'), title: 'What came in?', text: 'Pick what it is, like Salary or Refund. Salary you added as regular money shows up by itself, ready to confirm.' },
    { sel: DLG('[data-sum]'), title: 'Which account?', text: 'Check the account the money came into. Then tap <b>✓</b> to save.', nextLabel: 'Done' },
  ] },
  'add-savings': { name: 'Adding savings', type: 'savings', need: SHEET('qa3'), steps: [
    { sel: DLG('[data-cats]'), title: 'What kind?', text: 'Pick what it is, like a SIP, PPF or an FD.' },
    { sel: DLG('[data-sum]'), title: 'Into which place?', text: 'Pick the savings place it went into, and the account it was paid from. It leaves your bank, but it still counts in Worth. Then tap <b>✓</b> to save.', nextLabel: 'Done' },
  ] },
  'add-loan': { name: 'Adding a loan payment', type: 'loan', need: SHEET('qa3'), steps: [
    { sel: DLG('[data-keys]'), title: 'Type the amount', text: 'How much you paid.' },
    { sel: DLG('[data-sum]'), title: 'Which loan?', text: 'Pick the loan this payment is for, and the account it was paid from. What is left on the loan goes down by itself. Then tap <b>✓</b> to save.', nextLabel: 'Done' },
  ] },
  'add-transfer': { name: 'Adding a transfer', type: 'transfer', need: SHEET('qa3'), steps: [
    { sel: DLG('[data-keys]'), title: 'Type the amount', text: 'How much you moved.' },
    { sel: DLG('[data-sum]'), title: 'From and to', text: 'Pick the account the money left and the one it went into, like bank to cash after an ATM. Then tap <b>✓</b> to save.', nextLabel: 'Done' },
  ] },
  worth: { name: 'Worth', page: '#/worth', steps: [
    { sel: '#main .ph-hero', title: 'What the family is worth', text: 'Everything you have (bank, cash and savings) minus what you still owe on loans.' },
    { sel: '#main .wr-mix', title: 'Where your money is', text: 'How it is split between bank, cash and savings.', skipIfMissing: 1 },
    { sel: '#main .wr-loans', title: 'Upcoming Milestones', text: 'What is left to repay on each loan, and the month it will be paid off.', skipIfMissing: 1, nextLabel: 'Done' },
  ] },
  ahead: { name: 'Ahead', page: '#/home', open: () => { const b = document.querySelector('[data-ahead]'); if (b) b.click(); }, need: SHEET('ahead-pick'), steps: [
    { sel: DLG('[data-go="#/loans"]'), title: 'Loans', text: 'Each loan, what is left to repay, and the next EMI.' },
    { sel: DLG('[data-go="#/savings"]'), title: 'Savings', text: 'Where you put money away, and what it is worth now.' },
    { sel: DLG('[data-go="#/settings?s=recurring"]'), title: 'Recurring', text: 'Money that comes or goes again and again, like salary, rent, fees and insurance.' },
    { sel: DLG('[data-go="#/events"]'), title: 'Events', text: 'A trip or a wedding with its own budget. What you spend on it is kept together.' },
    { sel: DLG('[data-go="#/bombs"]'), title: 'Bombs', text: 'One big payment on a known date, like a yearly fee or a car service. Add it early so it does not surprise you.', nextLabel: 'Done' },
  ] },
  loans: { name: 'Loans', page: '#/loans', steps: [
    { sel: '#main .ph-hero', title: 'Still to repay', text: 'What the family still owes on all loans together.' },
    { sel: '#main .ph-card.ph-tap', title: 'One loan', text: 'Tap a loan to see its EMIs, or to add a part payment.', skipIfMissing: 1, nextLabel: 'Done' },
  ] },
  savings: { name: 'Savings', page: '#/savings', steps: [
    { sel: '#main .ph-hero', title: 'All your savings', text: 'What all your savings are worth today.' },
    { sel: '#main .ph-card.ph-tap', title: 'One place', text: 'Tap one to add money to it, or to update what it is worth from its statement.', skipIfMissing: 1, nextLabel: 'Done' },
  ] },
  recurring: { name: 'Recurring', page: '#/settings?s=recurring', steps: [
    { sel: '#main .ph-list, #main .ph-empty, #main [data-scn="trainrest"]', title: 'Money that comes back', text: 'Salary, rent, fees, SIPs and insurance. Each one shows up in Activity on its day, for you to confirm. Tap one to change it.' },
    { sel: '[data-bnav-add]', title: 'Add another', text: 'Tap <b>+</b> to add a new one.', nextLabel: 'Done' },
  ] },
  events: { name: 'Events', page: '#/events', steps: [
    { sel: '[data-bnav-add]', title: 'Events', text: 'Plan a trip, a wedding or a festival with a budget. What you spend on it is counted against that budget. Tap <b>+</b> to add one.', nextLabel: 'Done' },
  ] },
  bombs: { name: 'Bombs', page: '#/bombs', steps: [
    { sel: '[data-bnav-add]', title: 'Bombs', text: 'A big payment you know is coming, like a yearly fee or a car service. Add it here and the next 12 months count it. Tap <b>+</b> to add one.', nextLabel: 'Done' },
  ] },
};
const ORDER = ['home', 'activity', 'add', 'add-expense', 'add-income', 'add-savings', 'add-loan', 'add-transfer', 'worth', 'ahead', 'loans', 'savings', 'recurring', 'events', 'bombs'];
const PAGE_WALK = { ledger: 'activity', worth: 'worth', loans: 'loans', savings: 'savings', events: 'events', bombs: 'bombs' };

/* the steps of one walk, ready for walk(): numbered, waiting for "Got it, next", ending if its sheet is closed */
const stepsOf = (id, must) => {
  const w = WALKS[id], list = w.steps.filter(x => !x.skipIfMissing || document.querySelector(x.sel)), n = list.length;   // what is not on screen (no entries yet…) is left out
  return list.map((x, k) => Object.assign({ wait: 'next', dot: n > 1 ? 1 : 0, step: (id === 'home' ? 'Home' : w.name) + (n > 1 ? ' · ' + (k + 1) + ' of ' + n : ''),
    noSkip: must ? 1 : 0 }, w.need ? { need: w.need, backTo: -1 } : {}, x, { skipIfMissing: 0 }, k === n - 1 ? { nextLabel: 'Done' } : { nextLabel: x.nextLabel === 'Done' ? null : x.nextLabel }));
};
const busy = () => !!document.querySelector('#rpSplash:not(.out), .rp-lock, .hx, .gx');
const setupOn = () => !!(App.setupActive && App.setupActive());
/** play one walk now (it marks itself seen) */
const play = (id, must, done) => {
  if (walking || !WALKS[id]) return false;
  const st = load(); st['w:' + id] = Date.now(); save(st);
  walk(stepsOf(id, must), done || null);
  return true;
};
/** the first time this person opens a part: its walk (only after the welcome walk, never during setup) */
const first = (id, tries) => {
  const st = load();
  if (!WALKS[id] || st['w:' + id] || !st.home || walking || setupOn()) return;
  setTimeout(() => {
    if (walking || load()['w:' + id]) return;
    if (busy()) { if ((tries || 0) < 20) first(id, (tries || 0) + 1); return; }
    const w = WALKS[id];
    if (w.need && !w.need()) return;                                 // its sheet was closed already: next time
    const s0 = w.steps[0];
    if (!document.querySelector(s0.sel)) return;                     // not on screen (yet): next time
    play(id);
  }, tries ? 500 : 650);
};
/** Account › Help: open the place, then play the walk */
const run = id => {
  const w = WALKS[id]; if (!w) return;
  const go = () => setTimeout(() => { if (w.open) { w.open(); setTimeout(() => play(id), 700); } else if (w.type) { App.quickAdd({ preset: { type: w.type } }); setTimeout(() => play(id), 900); } else play(id); }, 650);
  const here = location.hash.split('&')[0] === (w.page || '#/home');
  if (w.page && !here) { location.hash = w.page; go(); } else if (!w.page) { location.hash = '#/home'; go(); } else go();
};

/* Back while a walk runs (no sheet open): stop it. The Home walk for someone new is not skipped this way. */
App.backHooks.push(() => { if (walking && !document.querySelector('dialog[open]:not([data-closing])')) { if (!walking.must) walking.skip(); return true; } return false; });

/* ---------- the welcome: a full screen in the look of the sign-in screens (a teal top, a calm card below) ---------- */
const WELCOME = {
  owner: () => ({ kicker: 'Welcome to RuPeace', title: 'Your family’s money, in one place', btn: 'Start with my family',
    text: 'Stay on top of what came in, what went out and what’s next. Let’s set it up together. It takes about 5 minutes.',
    items: [['Your family', 'Members who earn and can spend.'], ['Bank accounts and cash', 'And credit cards, loans and savings, if applicable.'], ['Regular money in and out', 'Salary, rent, fees, insurance, etc.']]
      .concat(App.sms && App.sms.available() ? [['Bank messages', 'Most of your spending adds itself.']] : []) }),
  member: () => ({ kicker: 'Welcome to RuPeace', title: 'Your family is all set up', btn: 'Show me around',
    text: 'The family’s accounts, loans and bills are already in the app. Here is a quick look at Home, and then it is all yours.',
    items: [['This month', 'What’s left to spend.'], ['Your money now', 'Every account, wallet and card.'], ['The next 12 months', 'Where your money is heading?'], ['The bar at the bottom', 'Add and find everything.']] }),
};
const welcomeHtml = kind => {
  const w = WELCOME[kind]();
  return '<div class="gx-hero"><div class="gx-logo" aria-hidden="true">₹</div><div class="gx-brand">RuPeace</div></div>' +
    '<div class="gx-body"><div class="gx-kick">' + esc(w.kicker) + '</div><h1 class="gx-h">' + esc(w.title) + '</h1><p class="gx-p">' + esc(w.text) + '</p>' +
    '<ol class="gx-list">' + w.items.map((x, k) => '<li><i aria-hidden="true">' + (k + 1) + '</i><div><b>' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></div></li>').join('') + '</ol>' +
    '<div class="gx-sp"></div><button type="button" class="btn primary gx-go" data-gx-go>' + esc(w.btn) + '</button></div>';
};
/* someone who joined a family that is set up: the welcome over Home, then the Home walk (all 5 steps) */
let welcoming = false;                                               // the welcome or its walk is up (Home can draw twice meanwhile)
const memberWelcome = () => {
  if (welcoming || walking || load().home || document.querySelector('.gx') || !/^#?\/?(home)?$/.test(location.hash.split('?')[0])) return;
  welcoming = true;
  const ov = document.createElement('div');
  ov.className = 'gx'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Welcome');
  if (typeof ov.showPopover === 'function') ov.setAttribute('popover', 'manual');
  ov.innerHTML = welcomeHtml('member');
  document.body.appendChild(ov);
  if (ov.showPopover) { try { ov.showPopover(); } catch (e) { /* ignore */ } }
  ov.querySelector('[data-gx-go]').addEventListener('click', () => {
    ov.classList.add('out'); setTimeout(() => ov.remove(), 260);
    window.scrollTo(0, 0);
    setTimeout(() => { if (!play('home', true, () => { const s = load(); s.home = Date.now(); save(s); welcoming = false; confetti(); })) welcoming = false; }, 300);
  });
};

/* ---------- Help and tour: "Allow computer checks" (Android app; hidden until the version line is tapped 7 times) ----------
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

/* ---------- Account › Help: every walk, to see again ---------- */
function helpScreen(el, topHtml) {
  const st = load();
  const SEEN = '<span class="hh-ok" aria-label="Seen">✓</span>';
  el.innerHTML = topHtml +
    '<p class="pss-lead">Each short guide shows the first time you open that part of the app. Tap one to see it again.</p>' +
    '<div class="ph-card ph-list">' + ORDER.map(id => '<button type="button" class="ph-row" data-run="' + id + '"><span class="nm"><b>' + esc(WALKS[id].name) + '</b></span>' +
      (st['w:' + id] ? SEEN : '') + '<span class="go">›</span></button>').join('') + '</div>' +
    '<div class="ph-card ph-list"><button type="button" class="ph-row" data-h="tips"><span class="ic" style="--h:#e0a24f">' + App.ico('bulb') + '</span><span class="nm"><b>Show the screen notes again</b><span>The dot on the small “i” at the top of each screen</span></span><span class="go">›</span></button></div>' +
    '<p class="hint" style="text-align:center">Someone new joining the family? ' + (App.security ? 'Invite them in Account › Family. They pick their own PIN and get their own welcome.' : 'Give them a PIN in Account › Security. When they first sign in, they get their own welcome.') + '</p>' +
    '<div data-checks></div>' + (AND() && AND().appVersion ? '<p class="hint gd-ver" data-ver>RuPeace ' + App.esc(AND().appVersion()) + '</p>' : '');
  checksUI(el);
  el.addEventListener('click', e => {
    const r = e.target.closest('[data-run]'); if (r) { run(r.dataset.run); return; }
    const b = e.target.closest('[data-h]'); if (!b) return;
    const s = load();
    if (b.dataset.h === 'tips') { Object.keys(s).filter(k => k.indexOf('tip:') === 0).forEach(k => delete s[k]); save(s); App.toast('The screen notes will show again'); }
  });
}

App.guide = {
  mark, tip, help: helpScreen, first, run, welcomeHtml,
  /** someone new on this phone, who gets the welcome and the Home walk (core/phone-close.js holds its month welcome back) */
  isNew() { const st = load(); return !!App.me() && !st.home && !(st.tourV || st.walk || st.walkSkipped || st.hideCard) && !setupOn(); },
  /** the entry the add sheet just saved */
  saved(row) { lastSaved = row || null; savedAt = Date.now(); },
  /** after a screen draws (core/core.js): its walk, the first time */
  page(name) {
    if (name === 'settings') { if (/[?&]s=recurring(&|$)/.test(location.hash) && !/[?&]su=/.test(location.hash)) first('recurring'); return; }
    if (PAGE_WALK[name]) first(PAGE_WALK[name]);
  },
  /** after Home draws: someone new gets the welcome and the Home walk; people who used the app before skip all that */
  home() {
    const st = load();
    if (!App.me() || setupOn()) return;
    if (!st.v3) {
      st.v3 = Date.now();
      if (st.tourV || st.walk || st.walkSkipped || st.hideCard || st.home) {          // used the app before this helper: no walks over parts they know
        st.home = st.home || Date.now(); ORDER.forEach(id => { st['w:' + id] = st['w:' + id] || Date.now(); });
        delete st.tourV; delete st.walk; delete st.walkSkipped; delete st.hideCard;
      }
      save(st);
    }
    const later = (f, tries) => setTimeout(() => { if (busy() || document.querySelector('dialog[open]:not([data-closing])')) { if ((tries || 0) < 40) later(f, (tries || 0) + 1); return; } f(); }, tries ? 500 : 700);
    if (!st.home) {
      // the family's own Self, or someone who joined over a week ago, is back (a reinstall, a new phone): no welcome or walks
      const me = App.me(), j = me && Date.parse(me.joined || '');
      if (me && (/^self$/i.test(me.relation || '') || (j && Date.now() - j > 7 * 864e5))) {
        st.home = Date.now(); ORDER.forEach(id => { st['w:' + id] = st['w:' + id] || Date.now(); }); save(st); return;
      }
      if (!welcoming) later(memberWelcome);
    }
  },
  /** nothing of the first-run welcome is up or still to come: other first-time asks (notifications, health reports) wait
   *  for this, so they come one at a time and never over the welcome or a walk */
  quiet() { return !busy() && !welcoming && !walking && !App.guide.isNew(); },
  /** the last setup step was finished: the Home walk is not needed */
  setupFinished() { const st = load(); st.v3 = st.v3 || Date.now(); st.home = Date.now(); delete st.ptr; save(st); setTimeout(confetti, 400); },
};
})();
