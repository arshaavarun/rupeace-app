/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* Category tiles: which categories show as icon tiles and in what order (Dec 2026). A module: feature 'cattop'
   (core/features.js); no engine part. One logic for every place that shows category tiles or a "most used" list: the add
   sheet (core/phone-add.js), a bank text's notification (core/phone-sms.js ctx.top, drawn by android SmsCard), and the
   setup forms' "Most used" (core/phone-settings.js through App.catUse).
   On: ranked by this phone's person's own picks over the last 3 months, the family's picks only to break a tie (a new
   member), then the list order. Misc (Other income for money in) always takes the last tile, so n tiles are the n - 1
   most used and it. The picked (or guessed) one is always in, just before Misc.
   Off: the older way, the family's picks over the last 3 months, then the list order, no fixed last tile.
   The counts come from core/phone.js (App.catCounts: cat = the family's, catMe = this person's).
     App.catTops.on()                        is the feature on
     App.catMisc(type)                       the category kept last (null when off, or the family has none)
     App.catRank(type, list?, counts?)       every category of the type (or of list), most used first
     App.catTop(type, n, keep?, list?, counts?)   the n tiles */
(() => {
  'use strict';
  const on = () => !!(App.features && App.features.on('cattop'));
  const blank = { cat: {}, catMe: {} };
  App.catTops = { on };
  App.catMisc = t => !on() ? null : (App.opt.categories || []).find(c => c.type === t && c.active !== 0 && (t === 'income' ? /other income/i : /\bmisc|sundry/i).test(c.name)) || null;
  App.catRank = (t, list, u) => {
    u = u || App.catCounts() || blank;
    const me = on() ? (u.catMe || {}) : {}, all = u.cat || {};
    const cs = list || (App.opt.categories || []).filter(c => c.type === t && c.active !== 0);
    return cs.map((c, i) => ({ c, me: me[c.id] || 0, all: all[c.id] || 0, i })).sort((a, b) => b.me - a.me || b.all - a.all || a.i - b.i).map(x => x.c);
  };
  App.catTop = (t, n, keep, list, u) => {
    const all = App.catRank(t, list, u), misc = App.catMisc(t), mi = misc ? all.find(c => c.id === misc.id) : null;
    const rest = all.filter(c => c !== mi);
    let top = rest.slice(0, mi ? n - 1 : n);
    const k = keep == null || keep === '' ? null : rest.find(c => String(c.id) === String(keep));
    if (k && top.indexOf(k) < 0) top = top.slice(0, top.length - 1).concat([k]);
    return mi ? top.concat([mi]) : top;
  };
})();
