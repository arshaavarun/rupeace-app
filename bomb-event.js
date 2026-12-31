/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* A Bomb can belong to an Event (owner, 2026-12-25). Feature 'bombevent'. The hotel bill of the Goa trip is a Bomb, and the
   trip has a budget: picked on the Bomb, the event makes it part of that budget, so the months ahead count the money once,
   and paying it is a spend on the event. The counting is google/server/bomb-events.js; here is only what shows:
   - the Bomb's form: Event, for money going out, when there is an event to pick
   - Bombs: the event's name on the Bomb's line
   - the event's page: its Bombs still to come
   Off: nothing to pick and nothing extra shows; what was picked before keeps counting once.
     App.bombEvent.load(id)       the events to pick from: not closed, and the one it is on now
     App.bombEvent.field(list)    the form's field, or none
     App.bombEvent.name(x)        the event's name for a Bomb's line, or ''
     App.bombEvent.block(ev, row) the card on the event's page, or ''; row(b) draws one Bomb */
(function () {
'use strict';
const App = window.App, esc = App.esc;
const on = () => !!(App.features && App.features.on('bombevent'));
let names = {};
const get = async () => { try { const l = ((await App.api.get('/api/events')) || {}).events || []; names = {}; l.forEach(e => { names[e.id] = e.name; }); return l; } catch (e) { return []; } };
const load = async id => (on() ? (await get()).filter(e => e.state !== 'done' || (id != null && Number(e.id) === Number(id))) : []);
const field = list => (list && list.length ? [{ key: 'event_id', label: 'Event', type: 'chips', ref: true, show: v => v.type === 'expense',
  hint: 'Part of a trip or a festival with a budget? Pick it. The Bomb then comes out of that budget, not on top of it.',
  options: () => [{ value: '', label: 'None' }].concat(list.map(e => ({ value: e.id, label: e.name, kind: App.evKind ? App.evKind.of(e) : '' }))) }] : []);
const name = x => (on() && x && x.type === 'expense' && x.event_id != null && names[x.event_id]) || '';
const block = (ev, row) => {
  const l = (on() && ev && ev.bombs) || [], sum = l.reduce((t, b) => t + (Number(b.amount) || 0), 0), over = sum - (Number(ev && ev.left) || 0);
  if (!l.length) return '';
  const says = ev.state === 'done' ? 'The event is closed: they count on their own now' : over > .5 ? App.money(over) + ' more than what is left' : 'Part of the ' + App.money(ev.left) + ' left';
  return '<article class="ph-card ev-bombs"><div class="hd"><div><h3>Bombs still to come</h3><small>' + esc(says) + '</small></div></div><div class="ph-list">' + l.map(row).join('') + '</div></article>';
};
App.bombEvent = { on, load, field, name, block, names: get };
})();
