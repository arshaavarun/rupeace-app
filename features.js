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
   Until Gold ships the engine's limits are off: stop() never stops anything and nothing on screen changes. */
(function () {
'use strict';
const App = window.App;

/* table: where its rows are (a limited feature counts them). ahead: a tile in the Ahead chooser (in this order): title,
   page, icon, colour. off: true leaves a feature out. */
const FEATURES = {
  loans: { name: 'Loans', table: 'loans', free: 2, ahead: { title: 'Loans', go: '#/loans', icon: 'bank', hue: '#dd7272' } },
  savings: { name: 'Savings places', table: 'savings_places', free: 2, ahead: { title: 'Savings', go: '#/savings', icon: 'piggy', hue: '#3fb58a' } },
  recurring: { name: 'Recurring', table: 'recurring', free: 2, ahead: { title: 'Recurring', go: '#/settings?s=recurring', icon: 'repeat', hue: '#9a7fd8' } },
  events: { name: 'Events', table: 'events', free: 2, ahead: { title: 'Events', go: '#/events', icon: 'paperplane', hue: '#e0a24f' } },
  bombs: { name: 'Bombs', table: 'planned_items', free: 2, ahead: { title: 'Bombs', go: '#/bombs', icon: 'bomb', hue: '#3aaea3' } },
  sms: { name: 'Bank messages' },
  download: { name: 'Download family data', gold: true },
  autobudget: { name: 'Auto budgets' },                // core/phone-budgets.js + google/server/budgets.js; may become Gold
  splits: { name: 'Split drop-down, several payers' },    // core/phone-split.js + google/server/splits.js; may become Gold
  faces: { name: 'Family photos in notifications' },  // android SmsFaces (2.6.7+): each one's Google photo in a bank text's notification; off: initials
  famlearn: { name: 'Family-wide learning' },          // core/phone-sms.js guessOf: a shop's guess is the family's newest pick; off: this person's own first
  cattop: { name: 'Your most-used categories' },     // core/phone-cattop.js: tiles by this person's own use, Misc last; off: the family's use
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
    App.toast('Free RuPeace has ' + it.free + ' ' + FEATURES[id].name.toLowerCase() + '. Get Gold for more.', true);
    return true;
  },
};
})();
