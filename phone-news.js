/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: What's new (p105, approved preview previews/whats-new.html, C: one change at a time).
   After an update adds something, Home shows the new things one at a time: what it is, where it is, Show me (goes
   there) and Next. Each one is shown once per person on this phone; one not reached yet (Show me left early) comes on
   the next open. It is the first window when the app opens: only the splash, the lock and the app update come before
   it. The month welcome and the notifications ask wait for it (App.news.after) and come once it is closed; event
   questions wait while it is due (App.news.due). Someone new to the app gets the welcome instead and none of the older news.
   Account › What's new lists them all again.
   To announce a change: add one line at the top of NEWS. */
(function () {
'use strict';
const esc = App.esc;
/* id: never reused · d: the day it went out · ic / h: its icon and colour · t: what · x: two short lines on it ·
   w: where it is · go: a page to open, or a function · fits(opt): only for the people it is for */
const smsOn = () => !!(App.sms && App.sms.on && App.sms.on());
/* the Android app at least this version (its bank-text reader does the new part); waits, unseen, until it is */
const appAtLeast = v => { let c = ''; try { c = window.RuPeaceAndroid && window.RuPeaceAndroid.appVersion ? String(window.RuPeaceAndroid.appVersion()) : ''; } catch (e) { c = ''; }
  const p = x => String(x).split(/[^0-9]+/).filter(Boolean).map(Number), A = p(c), B = p(v);
  if (!A.length) return false;
  for (let i = 0; i < Math.max(A.length, B.length); i++) { const d = (A[i] || 0) - (B[i] || 0); if (d) return d > 0; }
  return true; };
const NEWS = [
  { id: 'my-tiles', d: '2026-12-19', ic: 'grid', h: '#0f9488', t: 'Your category tiles',
    x: 'Your category tiles: the categories you use most come first, with Misc always last.',
    w: 'Add › the category tiles', fits: () => !!(App.features && App.features.on('cattop')) },
  { id: 'family-learning', d: '2026-12-19', ic: 'tag', h: '#e0a24f', t: 'Smarter guesses',
    x: 'Smarter guesses: when anyone in the family picks a category for a shop, everyone’s phone learns it.',
    w: 'A bank message’s category', fits: () => smsOn() && !!(App.features && App.features.on('famlearn')) },
  { id: 'note-labels', d: '2026-12-19', ic: 'phone', h: '#2b6f66', t: 'Clearer bank notifications',
    x: 'Each row is named (Category, Paid for, Note), your family’s Google photos show instead of initials, and adding one notification leaves the others waiting.',
    w: 'A bank message’s notification › open it', fits: () => smsOn() && appAtLeast('2.6.7') && !!(App.features && App.features.on('faces')) },
  { id: 'note-cards', d: '2026-12-18', ic: 'phone', h: '#0d58a8', t: 'A new notification look',
    x: 'Bank messages: a new notification look with no box. Pick the category (the chosen one stands out), who it was for and the note right in the notification, then Add.',
    w: 'A bank message’s notification › open it', fits: () => smsOn() && appAtLeast('2.6.6') && !!(App.features && App.features.on('notecards')) },
  { id: 'split-dropdown', d: '2026-12-18', ic: 'paperplane', h: '#7c6bd6', t: 'Split it your way',
    x: 'Pick who’s in, who paid (even several people) and each share, all on one page. Not split is one tap.',
    w: 'Add › an expense on a shared trip › the split line', fits: () => !!(App.splitPanel && App.splitPanel.on()) },
  { id: 'auto-budgets', d: '2026-12-18', ic: 'repeat', h: '#3aaea3', t: 'Budgets that follow your spending',
    x: 'Each spending category’s budget can now follow what the family spent: last month, last quarter, 6 months or last year. Or type your own.',
    w: 'Account › Categories › Change', go: '#/settings?s=categories', fits: () => !!(App.budgets && App.budgets.on()) },
  { id: 'split-rest', d: '2026-12-18', ic: 'paperplane', h: '#7c6bd6', t: 'Splits work out the rest',
    x: 'Type one person’s amount in a split and everyone else’s share works itself out by their shares. A line shows what’s still to split.',
    w: 'Add › an expense on a shared trip', fits: () => true },
  { id: 'join-approve', d: '2026-12-17', ic: 'family', h: '#7c6bd6', t: 'Family Owner approves new phones',
    x: 'In a locked family, someone’s new phone now tells the Family Owner and waits. The Family Owner sees who it is and taps Approve.', w: 'Home', fits: () => true },
  { id: 'storage-full', d: '2026-12-17', ic: 'shield', h: '#3aaea3', t: 'Google storage full? Start anyway',
    x: 'Google storage full? You can now start on this phone, and RuPeace moves your data to Google Drive once there’s space. The family owner also gets a warning before it fills up.',
    w: 'Home', fits: () => true },
  { id: 'locked-bells', d: '2026-12-24', ic: 'family', h: '#e0a24f', t: 'Reminders when your data is locked',
    x: 'The bell now reaches your family’s phones even when your family data is locked. The notification says what to check; names stay locked.',
    w: 'Home › Close-off', fits: o => Date.now() >= Date.parse('2026-12-24T00:00:00+05:30') && appAtLeast('2.6.2') && (o.people || []).filter(p => p.active !== 0).length > 1 },
  { id: 'need-look', d: '2026-12-16', ic: 'check', h: '#e0a24f', t: 'Every change checked',
    x: 'Changes from other phones and from a backup now get the same checks as the Add screen. Anything saved earlier that doesn’t pass is listed on Home under Need a look, to fix or keep as it is.',
    w: 'Home', fits: () => true },
  { id: 'texts-kept-less', d: '2026-12-16', ic: 'shield', h: '#3aaea3', t: 'Bank texts kept for less time',
    x: 'Once you add or skip a bank text, its words are deleted from your phone within 3 days. Only the amount and date stay, for the close-off.',
    w: 'Home › From messages', fits: () => smsOn() && appAtLeast('2.6.2') },
  { id: 'data-lock', d: '2026-12-16', ic: 'lock', h: '#16a34a', t: 'Lock your family data',
    x: 'Scrambled in Google Drive, so only RuPeace on your family’s phones can open it. Changes made anywhere else are refused. The family’s owner turns it on.',
    w: 'Account › Security', go: '#/settings?s=security', fits: () => !!App.dataLock && appAtLeast('2.6.0') },
  { id: 'two-step', d: '2026-12-16', ic: 'shield', h: '#4e9fd1', t: '2-step verification',
    x: 'Turn it on for your Google account, so a stolen password isn’t enough to get to your family data.',
    w: 'Account › Security', go: '#/settings?s=security', fits: () => !!App.dataLock },
  { id: 'wallet-topups', d: '2026-12-16', ic: 'wallet', h: '#2b8a9a', t: 'Wallet top-ups, counted once',
    x: 'When your bank and PhonePe both text about the same money, RuPeace counts it once, as money into your wallet. Paid to PhonePe with no wallet text? One tap: Into my wallet.',
    w: 'Home › From messages', fits: () => smsOn() && appAtLeast('2.5.9') },
  { id: 'wallet-look', d: '2026-12-16', ic: 'wallet', h: '#6739b7', t: 'Wallets look like wallets',
    x: 'Wallet cards now have a flap and stitching, so they stand out from bank accounts.',
    w: 'Home and Account › Accounts and cards', go: '#/settings?s=accounts', fits: o => (o.accounts || []).some(a => a.active !== 0 && a.kind === 'wallet') },
  { id: 'wallet-balance', d: '2026-12-16', ic: 'wallet', h: '#3aaea3', t: 'Wallet balance check',
    x: 'When PhonePe says less is left than RuPeace shows, it offers to add the gap as small spends.',
    w: 'Home › From messages', fits: () => smsOn() && appAtLeast('2.5.9') },
  { id: 'smart-categories', d: '2026-12-16', ic: 'sparkle', h: '#e0a24f', t: 'Smarter categories',
    x: 'Bank texts from places like a Hotel, Bhavan, Mess, Medicals or Stores now go to the right category on their own.',
    w: 'Home › From messages', fits: smsOn },
  { id: 'card-owed', d: '2026-12-16', ic: 'card', h: '#c0504f', t: 'What you owe on a card',
    x: 'Adding a credit card? Type what you owe on it today. In credit? Put a minus in front.',
    w: 'Account › Accounts and cards › a credit card', go: '#/settings?s=accounts' },
  { id: 'addon-cards', d: '2026-12-16', ic: 'wallet', h: '#4e7fd1', t: 'Add-on cards',
    x: 'A credit card can now hold its add-on cards and a new number after a replacement. Texts with those digits go to that card, with “By” set to its holder.',
    w: 'Account › Accounts and cards › a credit card', go: '#/settings?s=accounts' },
  { id: 'joint-accounts', d: '2026-12-16', ic: 'family', h: '#3aaea3', t: 'Joint accounts',
    x: 'Pick “Joint (shared)” as an account’s owner for an account you both use.',
    w: 'Account › Accounts and cards › an account', go: '#/settings?s=accounts' },
  { id: 'close-account', d: '2026-12-16', ic: 'bank', h: '#e0a24f', t: 'Closing an account',
    x: 'Hiding an account now shows any money and regular items still on it, with a button to move each.',
    w: 'Account › Accounts and cards › an account', go: '#/settings?s=accounts' },
  { id: 'never-lost', d: '2026-12-15', ic: 'shield', h: '#3aaea3', t: 'Nothing you add gets lost',
    x: 'Entries that can’t reach Google yet now wait on your phone and keep trying. Anything an earlier version set aside is put back by itself. Ones that may already be in wait on Home for you to check.',
    w: 'Home' },
  { id: 'atm-cash', d: '2026-12-15', ic: 'money', h: '#3fb58a', t: 'ATM cash goes to Cash',
    x: 'Cash taken out at an ATM, by card or by UPI, is moved to Cash instead of counted as a spend.',
    w: 'Home › From messages', fits: smsOn },
  { id: 'sms-dups', d: '2026-12-15', ic: 'check', h: '#2dd4bf', t: 'Fewer false “already added”',
    x: 'Several texts for the same amount on the same day each count. Only an entry you typed yourself is flagged.',
    w: 'Home › From messages', fits: smsOn },
  { id: 'debit-cards', d: '2026-12-15', ic: 'card', h: '#4e7fd1', t: 'Debit cards for each person',
    x: 'Add each person’s debit card to their bank account. Card spends then go to that account, with “By” set to the card’s holder.',
    w: 'Account › Accounts and cards › a bank account', go: '#/settings?s=accounts',
    fits: o => (o.accounts || []).some(a => a.active !== 0 && (a.kind === 'bank' || a.kind === 'wallet')) },
  { id: 'default-event', d: '2026-12-14', ic: 'calendar', h: '#9a7fd8', t: 'Your own default event',
    x: 'Pick an event as yours and your new spends go on it until it’s closed. Each person has their own.',
    w: 'Ahead › Events', go: '#/events' },
  { id: 'shared-trips', d: '2026-12-12', ic: 'paperplane', h: '#e0a24f', t: 'Shared trips',
    x: 'Going with friends or relatives? Turn on Shared trip in an event to split its spends. Only your share counts as spending.',
    w: 'Ahead › Events › an event', go: '#/events' },
  { id: 'refunds', d: '2026-12-11', ic: 'back', h: '#36b3a8', t: 'Refunds',
    x: 'Money back on a purchase comes off that purchase and its category, instead of counting as income.',
    w: '+ › Refund', go: () => App.quickAdd({ refund: true }) },
];
const SHOW_DAYS = 60;                                                // older news is only in Account › What's new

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
      '<p class="wn-x">' + esc(n.x) + '</p><span class="wn-w">' + esc(n.w) + '</span>' +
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
const busy = () => !!document.querySelector('#rpSplash:not(.out), .rp-lock, .hx, .gx, ' + App.OPEN) || !!(App.updateWaiting && App.updateWaiting());
const onHome = () => /^#\/(home)?$|^$/.test(location.hash);
/* closed: what waited comes next, on Home (Show me went elsewhere: they wait for the next open) */
const finish = went => { due = false; const q = queue; queue = []; if (!went) q.forEach((f, k) => setTimeout(() => { if (onHome()) f(); }, 400 + k * 50)); };
App.news = {
  list: NEWS,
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
  /** true while What's new is waiting to show or on screen */
  due: () => due,
  /** run f once What's new is closed (now, if there is none) */
  after(f) { if (due) queue.push(f); else f(); },
  /** Account › What's new: everything, newest first */
  page(el, topHtml) {
    const day = iso => { const t = App.date(iso); return iso.slice(0, 4) === App.today().slice(0, 4) ? t.replace(/ \d{4}$/, '') : t; };
    el.innerHTML = topHtml + '<div class="ph-card ph-list wn-list">' + NEWS.filter(fits).map((n, k) =>
      '<button type="button" class="ph-row" data-wn-row="' + k + '"><span class="ic" style="--h:' + n.h + '">' + App.ico(n.ic, n.h) + '</span>' +
      '<span class="nm"><b>' + esc(n.t) + '</b><span>' + esc(n.x) + '</span><span class="wn-wl">' + esc(n.w) + '</span></span><span class="wn-d">' + esc(day(n.d)) + '</span></button>').join('') + '</div>';
    const rows = NEWS.filter(fits);
    el.addEventListener('click', e => { const r = e.target.closest('[data-wn-row]'); if (r) goTo(rows[Number(r.dataset.wnRow)]); });
  },
  latest: () => (NEWS.filter(fits)[0] || {}).t || '',
};
})();
