/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: What's new (p105, approved preview previews/whats-new.html, C: one change at a time).
   After an update adds something, Home shows the new things one at a time: what it is, where it is, Show me (goes
   there) and Next. Each one is shown once per person on this phone; one not reached yet (Show me left early) comes on
   the next open. It is the first window when the app opens: only the splash, the lock and the app update come before
   it. The month welcome and the notifications ask wait for it (App.news.after) and come once it is closed; event
   questions wait while it is due (App.news.due). Someone new to the app gets the welcome instead and none of the older news.
   There is no page that lists them (owner, 25 Dec 2026): the window is the only place.
   Only a big change is told: something that moved, works differently or is new and worth a look. To announce one: add one line
   at the top of NEWS, and delete the lines older than SHOW_DAYS. */
(function () {
'use strict';
const esc = App.esc;
/* id: never reused · d: the day it went out · ic / h: its icon and colour · t: what · x: two short lines on it ·
   w: where it is (x and w can be left out: a title alone) · go: a page to open, or a function · fits(opt): only for the people it is for */
const smsOn = () => !!(App.sms && App.sms.on && App.sms.on());
/* the Android app at least this version (its bank-text reader does the new part); waits, unseen, until it is */
const appAtLeast = v => { let c = ''; try { c = window.RuPeaceAndroid && window.RuPeaceAndroid.appVersion ? String(window.RuPeaceAndroid.appVersion()) : ''; } catch (e) { c = ''; }
  const p = x => String(x).split(/[^0-9]+/).filter(Boolean).map(Number), A = p(c), B = p(v);
  if (!A.length) return false;
  for (let i = 0; i < Math.max(A.length, B.length); i++) { const d = (A[i] || 0) - (B[i] || 0); if (d) return d > 0; }
  return true; };
const NEWS = [
  { id: 'helper-asks', d: '2026-12-30', ic: 'sparkle', h: '#3aaea3', t: 'Help now asks what you want to do, and shows you where to tap', go: '#/settings?s=help', fits: () => App.features.on('helper') },
  { id: 'bomb-event', d: '2026-12-25', ic: 'bomb', h: '#3aaea3', t: 'Bombs can be part of an event', go: '#/bombs', fits: () => App.features.on('bombevent') },
  { id: 'rec-train', d: '2026-12-24', ic: 'repeat', h: '#3aaea3', t: 'Recurring is now a train: see what is paid and what is next', go: '#/settings?s=recurring', fits: () => App.features.on('rectrain') },
  { id: 'event-cards', d: '2026-12-24', ic: 'sparkle', h: '#3aaea3', t: 'Events come alive: each kind has its own moving picture', go: '#/events', fits: () => App.features.on('eventcards') },
  { id: 'bomb-run', d: '2026-12-24', ic: 'sparkle', h: '#3aaea3', t: 'Bombs: pour water on the dangers, catch the surprises', go: '#/bombs', fits: () => App.features.on('bombrun') },
  { id: 'scene-cards', d: '2026-12-24', ic: 'sparkle', h: '#3aaea3', t: 'New pictures on Worth, Loans, Savings and Next 12 months', go: '#/worth', fits: () => ['worthscales', 'loanboats', 'savepiggy', 'aheadcoaster'].some(id => App.features.on(id)) },
  { id: 'month-boat', d: '2026-12-23', ic: 'chart', h: '#3aaea3', t: 'This month on Home is now a boat: watch your money rise and fall', go: '#/home', fits: () => App.features.on('monthboat') },
  { id: 'due-stays', d: '2026-12-23', ic: 'calendar', h: '#e0a24f', t: 'Unpaid dues stay in Due after the month ends', go: '#/ledger' },
];
const SHOW_DAYS = 14;                                                // older news is not told any more; its line can be deleted

const key = () => 'rp.news.' + ((App.me() || {}).id || 'x');
const load = () => { try { const v = JSON.parse(localStorage.getItem(key()) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; } };
const save = st => { try { localStorage.setItem(key(), JSON.stringify(st)); } catch (e) { /* storage blocked: shown again next time */ } };
const seen = id => { const st = load(); st.s = Array.from(new Set((st.s || []).concat(id))); save(st); };
const fits = n => !n.fits || !!n.fits(App.opt || {});
const daysAgo = iso => (Date.parse(App.today()) - Date.parse(iso)) / 864e5;
/* what this person hasn't seen yet, newest first: not before they joined, not older than SHOW_DAYS */
const waiting = () => {
  const st = load(), done = new Set(st.s || []), me = App.me() || {}, joined = String(me.joined || '').slice(0, 10);
  return NEWS.filter(n => !done.has(n.id) && fits(n) && daysAgo(n.d) <= SHOW_DAYS && (!joined || n.d >= joined));
};
const goTo = n => { if (typeof n.go === 'function') n.go(); else if (n.go) location.hash = n.go; };

/* the window: one change at a time */
const show = (list, done) => {
  let i = 0, went = false;
  const d = App.bsheet({ title: '', cls: 'wn-sheet', focus: false, body: '<div data-wn></div>', onClose: () => done(went) });
  const host = d.querySelector('[data-wn]');
  const draw = () => {
    const n = list[i], last = i === list.length - 1;
    seen(n.id);                                                       // seen once it is on screen, even if the app is closed now
    host.innerHTML = '<div class="wn-k">New in RuPeace' + (list.length > 1 ? ' · ' + (i + 1) + ' of ' + list.length : '') + '</div>' +
      '<div class="wn-ic" style="--h:' + n.h + '">' + App.ico(n.ic, n.h) + '</div><h3 class="wn-t">' + esc(n.t) + '</h3>' +
      (n.x ? '<p class="wn-x">' + esc(n.x) + '</p>' : '') + (n.w ? '<span class="wn-w">' + esc(n.w) + '</span>' : '') +
      (list.length > 1 ? '<div class="wn-dots" aria-hidden="true">' + list.map((x, k) => '<i' + (k === i ? ' class="on"' : '') + '></i>').join('') + '</div>' : '') +
      '<div class="wn-btns">' + (n.go ? '<button type="button" class="btn" data-wn-go>Show me</button>' : '') +
        '<button type="button" class="btn primary" data-wn-next>' + (last ? 'Got it' : 'Next') + '</button></div>' +
      (!last ? '<button type="button" class="co-later" data-wn-skip>Skip all</button>' : '');
  };
  draw();
  host.addEventListener('click', e => {
    if (e.target.closest('[data-wn-go]')) { const n = list[i]; went = true; d.close2(); setTimeout(() => goTo(n), 220); return; }   // the rest come on the next open
    if (e.target.closest('[data-wn-skip]')) { list.slice(i).forEach(n => seen(n.id)); d.close2(); return; }
    if (e.target.closest('[data-wn-next]')) { if (i < list.length - 1) { i++; draw(); } else d.close2(); }
  });
  return d;
};

let tried = false, due = false, queue = [];                         // once per app open; due: decided to show, not closed yet
const busy = () => !!document.querySelector('#rpSplash:not(.out), .rp-lock, .hx, .gx, ' + App.OPEN) || !!(App.updateWaiting && App.updateWaiting()) || !!(App.helper && App.helper.busy());   // nor while the helper points at something
const onHome = () => /^#\/(home)?$|^$/.test(location.hash);
/* closed: what waited comes next, on Home (Show me went elsewhere: they wait for the next open) */
const finish = went => { due = false; const q = queue; queue = []; if (!went) q.forEach((f, k) => setTimeout(() => { if (onHome()) f(); }, 400 + k * 50)); };
App.news = {
  /** after Home draws (core/phone.js): the news waiting for this person, if nothing else is on screen */
  home() {
    if (tried || !App.me()) return;
    tried = true;
    if (App.guide && App.guide.isNew && App.guide.isNew()) { NEWS.forEach(n => seen(n.id)); return; }   // new here: the welcome tells it all
    const list = waiting(); if (!list.length) return;
    due = true;                                                      // from now on the others wait for it
    let tries = 0;
    const go = () => {                                               // after the splash, the lock and an app update
      if (!onHome() || tries > 240) return finish(true);              // left Home first: all of it next time
      if (busy()) { tries++; return setTimeout(go, 500); }
      show(list, finish);
    };
    setTimeout(go, 450);
  },
  /** someone who has just set up a new family: nothing here is new to them (core/phone-guide.js setupFinished) */
  old() { NEWS.forEach(n => seen(n.id)); },
  /** true while What's new is waiting to show or on screen */
  due: () => due,
  /** run f once What's new is closed (now, if there is none) */
  after(f) { if (due) queue.push(f); else f(); },
};
})();
