/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* The app's paid and free features in one table, for Gold (Dec 2026): a feature is switched on, off or limited here.
   The Ahead items (Events, Bombs, Loans, Savings places, Recurring) have a free count for life. The engine keeps the
   same table and the counts (google/server/limits.js, GET /api/limits); google/test/limits.js checks the two agree.
   Bank messages stay free; Download family data is Gold only.
     App.features.on(id)         is it in this app at all
     App.features.ahead()        the Ahead chooser's tiles: [id, tile] of the features that are on
     App.features.gold(id)       does it need Gold (when Gold is on)
     App.features.limits()       {on, gold, items: {id: {free, used, left}}} from the engine (cached for a minute)
     App.features.stop(table, row)  before a "new" sheet opens (phone-settings.js openSetup, phone-ahead-setup.js
                                 openBomb): true, with the reason on screen, when the free ones are used up
   Until Gold is public the engine's limits are off for everyone but the app owner: stop() never stops anything and
   nothing on screen changes. */
(function () {
'use strict';
const App = window.App;

/* table: where its rows are (a limited feature counts them). ahead: a tile in the Ahead chooser (in this order): title,
   page, icon, colour. off: true leaves a feature out. */
const FEATURES = {
  loans: { name: 'Loans', one: 'loan', table: 'loans', free: 1, ahead: { title: 'Loans', go: '#/loans', icon: 'bank', hue: '#dd7272' } },
  savings: { name: 'Savings places', table: 'savings_places', free: 2, ahead: { title: 'Savings', go: '#/savings', icon: 'piggy', hue: '#3fb58a' } },
  recurring: { name: 'Recurring', table: 'recurring', free: 3, ahead: { title: 'Recurring', go: '#/settings?s=recurring', icon: 'repeat', hue: '#9a7fd8' } },
  events: { name: 'Events', one: 'event', table: 'events', free: 1, ahead: { title: 'Events', go: '#/events', icon: 'paperplane', hue: '#e0a24f' } },
  bombs: { name: 'Bombs', one: 'Bomb', table: 'planned_items', free: 1, ahead: { title: 'Bombs', go: '#/bombs', icon: 'bomb', hue: '#3aaea3' } },
  sms: { name: 'Bank messages' },
  alerts: { name: 'Transaction alerts: one page for texts and more, picked for each bank' },   // core/phone-alerts.js (owner's pick, 2026-12-28); off: the Bank messages pop-up, every bank read
  download: { name: 'Download family data', gold: true },
  autobudget: { name: 'Auto budgets', gold: true },    // core/phone-budgets.js + google/server/budgets.js (BUDGETS_FEATURE_)
  splits: { name: 'Split drop-down, several payers' },    // core/phone-split.js + google/server/splits.js; may become Gold
  faces: { name: 'Family photos in notifications', gold: true },  // android SmsFaces (2.6.7+): each one's Google photo in a bank text's notification; off: initials
  famlearn: { name: 'Family-wide learning' },          // core/phone-sms.js guessOf: a shop's guess is the family's newest pick; off: this person's own first
  cattop: { name: 'Your most-used categories' },     // core/phone-cattop.js: tiles by this person's own use, Misc last; off: the family's use
  textbal: { name: 'Balance from bank texts', off: true },   // the reader keeps a text's balance (it.bal, on the phone); off (owner, 2026-12-19): shown nowhere, not in the month close-off (App.sms.lastBal), the wallet "₹X left" lines or the notification (ctx.textbal)
  walletcheck: { name: 'Wallet balance check' },   // core/phone-sms-wallets.js balChecks (p106): a wallet's text says less is left than RuPeace has: add the gap as small spends? Not part of 'textbal' (owner, 2026-12-19)
  srcmark: { name: 'Where an entry came from (bank-text mark)' },   // core/phone-source.js: a small mark on an Activity row's icon (owner's pick F, 2026-12-19); off: no mark
  logofill: { name: 'Logo fills with water while loading' },   // core/logo-fill.js (owner's pick, locked 2026-12-19): the Update sheet's logo fills with water as it downloads; off: the logo tile stays still in its own colours, the % text shows progress
  helper: { name: 'The helper: play, one line, Help, it points' },   // core/phone-helper.js + phone-bubble.js + water-tank.js (owner, 2026-12-30); off: Help shows only the version, nobody is shown anything
  monthswap: { name: 'Another month: the page stays, its figures change' },   // core/month-swap.js (owner's pick B, 2027-01-01); off: the page slides in as before
  monthboat: { name: 'Home: This month as a boat on water' },   // core/phone-month.js (owner's pick J, 2026-12-23); off: the same figures on the plain card
  closescales: { name: 'Close-off: a pair of scales' },   // core/phone-weigh.js (owner's pick, 2026-12-25), free for everyone; off: the plain "RuPeace says" line
  worthscales: { name: 'Worth: a pair of scales' },   // core/phone-scales.js; this and the next three (owner's picks, 2026-12-24): core/phone-scene.js, free for everyone; off: that page keeps its plain top card
  loanboats: { name: 'Loans: boats sailing to the lighthouse' },   // core/phone-lighthouse.js, and the tiny boat on each loan's bar
  savepiggy: { name: 'Savings: a piggy that fills with the month\'s money' },   // core/phone-piggy.js
  aheadcoaster: { name: 'Next 12 months: a roller coaster' },   // core/phone-coaster.js, in place of the chart "Cash at each month end"; off: the plain card and that chart
  emptycards: { name: 'A resting picture on pages with nothing yet' },   // core/phone-empty.js (owner, 2026-12-24); off: one line of words
  eventcards: { name: 'Events: a picture for each kind of event' },   // core/phone-event-card.js + phone-event-art.js (owner, 2026-12-24): what is left of the budget, on an event's page and on top of Events; free for everyone; off: the plain card, and no Kind in the form
  rectrain: { name: 'Recurring: a train with the month\'s payments' },   // core/phone-train.js (owner's pick, 2026-12-24): what is paid comes off at the station, the next one waits; free for everyone; off: the plain figures
  recform: { name: 'Recurring: the short form with round buttons' },   // core/phone-rec-form.js (owner's pick, 2026-12-25): name, amount, category, then rounds; off: the long form with a line for each
  loanform: { name: 'New loan and Borrowed money: the short forms with round buttons' },   // core/phone-loan-form.js (owner's picks, 2026-12-25); off: the long forms with a line for each
  ringforms: { name: 'The setup forms (savings place, event, bomb, account, rate change, stage, value, category, person): short, with round buttons' },   // core/phone-ring-forms.js (owner's picks, 2026-12-25); off: the long forms with a line for each
  personform: { name: 'Family: the short person form' },   // core/phone-ring-forms.js people (owner OK 2026-12-26)
  bombrun: { name: 'Bombs: a run through the year' },   // core/phone-run.js (owner's idea, 2026-12-24): over the dangers, into the surprises; free for everyone; off: only the list
  playupdate: { name: 'Updates from Google Play' },   // core/phone-update.js + android play Updater (2.6.8+): Play's in-app update, offered in the Update sheet; off: the Play copy shows nothing
  notify: { name: 'Notifications: payment reminders and low wallet alerts' },   // core/phone-notify.js + android Remind (2.6.9+): 7 am reminders for your own dues, instant low wallet alerts; off: no page, nothing sent
  savout: { name: 'Savings: take out, close, matured' },
  acctclose: { name: 'Accounts: a proper close, and open again' },   // core/phone-acct-close.js + google/server/acct-close.js (owner, 2026-12-25): the money and payments move, then it is closed; off: an account can only be hidden
  loanbomb: { name: 'Loans: a one-time payment shows in Bombs' },   // core/loan-bomb.js: a gold loan's last payment listed in Bombs (locked) and not in Recurring; off: it shows in Recurring as before
  bombevent: { name: 'Bombs: part of an event\'s budget' },   // core/bomb-event.js + google/server/bomb-events.js: pick the event a Bomb belongs to, so the same money is not counted twice; off: nothing to pick
  loanlock: { name: 'Loans: their payments locked outside the loan' },   // core/loan-lock.js: a loan's Recurring rows open as a read-only card with Open <loan> anywhere but the loan's screen; off: they open to change everywhere
  cardstmt: { name: 'Card close-off: the bank\'s statement text' },   // core/card-stmt.js + android SmsParser/Remind (code 38+): a card's statement text read on the phone fills its close-off and tells its owner at once; off: the close-off and its reminder come the day after the statement day
  loanclose: { name: 'Loans: part-pay, close, after closing' },   // core/phone-loan-close.js: Part-pay and Close loan on a loan, the closed screen and its After closing list, Last EMI paid, closed loans folded, Call it settled, fixed or floating; off: none of it shows (the engine still counts a closed loan right)   // core/phone-savings-out.js: Take out and Close on a place, the matured-place question, the yearly return; off: none of it shows (the engine still counts take-outs right)
  support: { name: 'Support: Email us' },   // core/phone-support.js: the first section on the Account page, free for everyone; off: no section
  famcode: { name: 'Family code' },   // core/family-code.js: 12 letters to send to RuPeace (Family page, App log, Email us, health reports once agreed to); off: none of it shows or is sent
  gold: { name: 'Gold: who has it' },               // core/gold.js + google/server/gold.js + google/gold.js: signed marks, asked of the script; off: nobody has Gold and nothing is asked
  goldlook: { name: 'Gold: the look' },             // core/gold-look.js: coin, curtain, black card, gold +; off: no lock shows (the free counts still say no with a plain message)
  goldbtn: { name: 'Gold: the coin on Account and its sheets' },   // core/gold-plan.js: Get Gold, your plan, gifts, a payment that failed
  demo: { name: 'App owner: Demo mode' },          // google/client/demo-seal.js, demo.js, demo-data.js, bridge-demo.js: a made-up family to show RuPeace to others, only on the app owner's own Google account; off: no row, and a demo that was on ends
  gmail: { name: 'App owner: Bank emails' },   // gmail-hook
  goldgive: { name: 'Gold: App owner, Give Gold' }, // core/gold-give.js: only on the app owner's own Google account
  /* what Gold unlocks (core/gold-locks.js). They lock only once Gold is public (LIMITS_.on in the engine), and before
     that only for the app owner; off here: that part is free for everyone */
  goldahead: { name: 'Next 12 months after next month', gold: true },
  goldcount: { name: 'The coin and gold + on a full Ahead item', gold: true },
  goldworth: { name: 'Worth: where your money is, upcoming milestones', gold: true },
  goldpie: { name: 'Spending: Paid by, Paid for', gold: true },
  goldloan: { name: 'A loan: repayment, balance chart', gold: true },
  pickclip: { name: 'Joining: the clip of Google\u2019s pages' },   // google/client/bridge-clip.js on "You're invited" (owner, 2026-12-30); off: the same in words
  noteevent: { name: 'Notification cards: pick the event' },   // core/sms-event.js + android SmsEvent (2.7.4+): a box beside the note while an event is on (owner's pick C, 2026-12-26); off: the event is only named, as before
  notecards: { name: 'Notification cards' },             // android SmsCard + core/phone-sms.js ctx.cards (2 = the no-box card, app 2.6.6+; 2.6.5 drew only for 1, so it keeps the plain notification); phone only, no engine part; may become Gold. On again with 2.6.6 (2026-12-19)
};

let cache = null, at = 0;
const limits = async (fresh) => {
  if (!fresh && cache && Date.now() - at < 60000) return cache;
  try { cache = await App.api.get('/api/limits'); at = Date.now(); } catch (e) { cache = null; }   // an engine before limits: none
  return cache;
};

App.features = {
  list: FEATURES,
  on: id => !!FEATURES[id] && FEATURES[id].off !== true,
  gold: id => !!FEATURES[id] && !!FEATURES[id].gold,
  ahead: () => Object.keys(FEATURES).filter(id => FEATURES[id].ahead && FEATURES[id].off !== true).map(id => [id, FEATURES[id].ahead]),
  limits,
  /* the counts got last time, so the sheet opens at once; they are got again for next time, and the engine checks
     once more when the row is saved. An EMI or SIP tied to a loan or a savings place is not a Recurring one. */
  stop(table, row) {
    const id = Object.keys(FEATURES).find(k => FEATURES[k].table === table && FEATURES[k].free);
    if (!id || (table === 'recurring' && row && (row.loan_id || row.savings_id))) return false;
    const L = cache;
    if (!L || L.on) limits(true);                                       // limits off: nothing to count again
    const it = L && L.on && L.items && L.items[id];
    if (!it || it.left === null || it.left > 0) return false;
    if (App.gold && App.gold.offer && App.goldLook && App.goldLook.on() && App.features.on('goldcount')) { App.gold.offer(id); return true; }   // the Gold sheet says it better
    App.toast('Free RuPeace has ' + it.free + ' ' + (it.free === 1 && FEATURES[id].one || FEATURES[id].name.toLowerCase()) + '. Get Gold for more.', true);
    return true;
  },
};
})();
