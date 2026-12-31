/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: Bank messages, the event picked in a text's notification (feature 'noteevent', owner 2026-12-26; android SmsEvent
   + SmsCard draw the box beside the note, app 2.7.4+). The phone writes what was picked on the text: ev_id, an event's id,
   or 0 for "No event". A text without ev_id has only what RuPeace puts on by itself (App.eventFor).
     App.smsEvent.list(events, nameOf, today)   the events a notification can offer (ctx.evlist)
     App.smsEvent.of(text, M, auto)             the event a text is saved on: the pick, else auto()
     App.smsEvent.none(text)                    "No event" was picked
     App.smsEvent.learn(text, saved, auto, shop) taken off a default event there: that shop stays off it, as with ✕ on + */
(function () {
  const on = () => !!(App.features && App.features.on('noteevent'));
  const DAY = /^\d{4}-\d{2}-\d{2}/;
  /** what was picked: null (nothing), 0 (no event) or the event's id, its real one once a row made offline has it */
  const picked = it => {
    if (!on() || !it || it.type !== 'expense' || it.ev_id === undefined || it.ev_id === null || it.ev_id === '') return null;
    const n = Number(it.ev_id); if (!Number.isInteger(n)) return null;
    return n < 0 && App.sync && App.sync.realId ? Number(App.sync.realId('events', n)) || n : n;
  };
  App.smsEvent = {
    on, picked,
    none: it => picked(it) === 0,
    /* not closed, and not over for more than a few days (a text read late is still on its trip); the phone leaves out those
       over before the text's own day, and shows the box only while one is on */
    list(events, nameOf, today) {
      if (!on()) return [];
      const d = new Date(today + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 5); const from = d.toISOString().slice(0, 10);
      return (events || []).filter(e => e && Number(e.id) && String(e.name || '').trim() && DAY.test(e.start_date || '') && e.state !== 'done' && !e.closed && (!e.end_date || e.end_date >= from))
        .slice(0, 20).map(e => ({ id: Number(e.id), name: String(e.name).replace(/\s+/g, ' ').trim(), start: e.start_date, end: e.end_date || '9999-12-31', for: (nameOf && nameOf(e.for_id)) || '', trip: App.trip && App.trip.of(e) ? 1 : 0 }));
    },
    /* a picked event that has since gone is no event; when the events could not be read, the pick itself is kept */
    of(it, M, auto) {
      const p = picked(it);
      if (p === null) return auto();
      if (p === 0) return null;
      return (M.EVS || []).find(e => Number(e.id) === p) || (M.evsRead ? null : { id: p });
    },
    learn(it, saved, auto, shop) {
      if (picked(it) !== 0 || !shop || !App.evOutAdd || (saved && saved.event_id)) return;
      const e = auto(); if (e && e.id) App.evOutAdd(e.id, shop);
    },
  };
})();
