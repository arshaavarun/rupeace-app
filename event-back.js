/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: "+ New event" from an entry's screen. The entry waits while the event is made, then its screen comes back as
   it was, linked to the new event: a bank text's entry still marks that text done, a saved entry is still that same entry
   (26 Dec 2026: both came back as a plain new entry, so the text could be added twice and an edited spend was copied).
   The event form closed without saving: nothing waits any more, so an event made later never brings an old entry back.
     App.eventBack.go(opts, now)   opts: what the screen was opened with (App.quickAdd), now: {v, amt, desc} as it is
     App.eventBack.take()          what waits, taken (null when nothing does)
     App.eventBack.open(r, id)     that screen again, on event id; false when its bank text was dealt with meanwhile */
(function () {
'use strict';
const App = window.App;
let waits = null;
const take = () => { const r = waits; waits = null; return r; };
const go = (opts, now) => {
  const r = waits = { opts: Object.assign({}, opts), now };
  const drop = () => { if (waits === r) waits = null; };
  location.hash = '#/events';
  setTimeout(() => {
    if (waits !== r) return;
    const d = App.phAdd && App.phAdd.event ? App.phAdd.event() : null;
    if (!d || !d.addEventListener) return drop();                     // it did not open (past the free limit)
    d.addEventListener('close', drop);
  }, 450);
};
const open = (r, id) => {
  if (!r || !id || !App.quickAdd) return false;
  const o = r.opts, n = r.now, v = Object.assign({}, n.v, { event_id: id });
  if (o.text && !o.text.waits()) return false;
  const p = App.quickAdd(o.entry ? Object.assign({}, o, { back: { v, amt: n.amt, desc: n.desc } })
    : Object.assign({}, o, { preset: Object.fromEntries(Object.entries(v).filter(x => x[1] != null)), amount: n.amt || null, desc: n.desc }));
  if (o.text) o.text.tie(p);
  return true;
};
App.eventBack = { go, take, open };
})();
