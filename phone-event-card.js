/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: the moving cards for events (owner, 24 Dec 2026). Each kind of event has its own picture, and what is in it is the money left (the drawings:
   core/phone-event-art.js). An event's own page shows its picture; the top of the Events page shows the open events side by side, up to three, the ones
   nearest to running out first in line; with one open event it is that event's own card. The switch is 'eventcards' in core/features.js; off: the plain
   card on an event's page, nothing on top of the list, no Kind in the form. The other cards: core/phone-scene.js.
     App.evKind.LIST              [[kind, its name]…], the same kinds as EVENT_KINDS_ in google/server/db.js
     App.evKind.guess(name)       the kind a name sounds like; 'other' when nothing in it says
     App.evKind.of(ev)            the kind it has: the one picked, or the guess (saved empty while it is only a guess, so a new name is guessed afresh)
     App.evKind.field()           Kind on the event form
     App.eventCard.one(ev, o)     an event's own card ('' switched off); o: {label, share, all} for a shared trip: our share, and what everyone spent
     App.eventCard.main(events)   the card on top of the Events page ('' with no open event) */
(function () {
'use strict';
const App = window.App, S = App.scene, E = App.eventArt, esc = App.esc;
const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0), clip = u => Math.max(0, Math.min(1, u)), ease = u => { u = clip(u); return u * u * (3 - 2 * u); };

/* ---------- the kinds ---------- */
const LIST = [['vacation', 'Vacation'], ['roadtrip', 'Road trip'], ['festival', 'Festival'], ['wedding', 'Wedding'], ['birthday', 'Birthday or party'], ['home', 'Home work'], ['hospital', 'Hospital or treatment'], ['other', 'Something else']];
const known = k => LIST.some(x => x[0] === k);
/* read from top to bottom, the first that fits; whole words only (Holi is not in "holiday", Eid not in "Reid") */
const w = s => new RegExp('(^| )(' + s + ')(?= |$)');
const WORDS = [
  ['hospital', w('hospitals?|hospitali[sz]ation|surger(y|ies)|operations?|treatments?|delivery|chemo(therapy)?|dialysis|therapy|physio(therapy)?|check ?ups?|medical|clinic|doctors?|dental|dentist|root canal|icu|maternity|ivf|fracture|cataract|transplant|scans?|braces')],
  ['birthday', w('birth ?days?|b ?days?|anniversar(y|ies)|baby showers?|house ?warming|farewell|reunion|get together|naming ceremony|cradle ceremony|half saree|thread ceremony|upanayanam|first year')],
  ['wedding', w('weddings?|marriages?|shaa?di|vivaha?m?|kalyanam|nikah|sangeet|mehe?ndi|haldi|engagement|reception|roka|baraat|muhurtham')],
  ['roadtrip', w('road ?trips?|road|long drive|drive|driving|self drive|bike (trip|ride)|car trip|ride|camper|caravan')],
  ['festival', w('festivals?|diwali|deepavali|divali|dhanteras|holi|pongal|sankranti?|onam|vishu|nava?rat(h)?ri|durga|pooja|puja|pujo|dussehra|dasara|dasra|ganesh|ganpati|vinayaka?|chaturthi|christmas|xmas|eid|ramzan|ramadan|ramadhan|bakrid|rakhi|raksha bandhan|ugadi|gudi padwa|lohri|baisakhi|vaisakhi|bihu|easter|new years?|janmashtami|krishnashtami|karwa chauth|chhath|bathukamma|bonalu|varalakshmi|shivratri|celebrations?')],
  ['birthday', w('party|parties')],
  ['vacation', w('vacations?|holidays?|trips?|tours?|travels?|beach|resort|honeymoon|weekend|cruise|trek(king)?|pilgrimage|yatra|tirupati|darshan|getaway|picnic|outing|staycation|safari|goa|kerala|munnar|ooty|coorg|kodaikanal|manali|shimla|kashmir|ladakh|leh|jaipur|udaipur|andaman|maldives|bali|dubai|singapore|thailand|sri lanka|europe')],
  ['home', w('renovations?|renovate|paint(ing)?|interiors?|repairs?|kitchen|bathroom|flooring|plumbing|tiles?|tiling|furniture|home work|house work|construction|water ?proofing|remodel(ing|ling)?|house shifting|shifting|moving|wardrobes?|false ceiling|roof|home|house|flat')],
];
const plain = name => ' ' + String(name == null ? '' : name).normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g, '').replace(/['’`]s?(?![a-z])/g, ' ').replace(/['’`]/g, '').replace(/[^a-z]+/g, ' ').trim() + ' ';
const VEHICLE = w('car|bike|scooter|cycle|laptop|phone|mobile|tv');
const guess = name => {
  const t = plain(name).slice(0, 200), hit = WORDS.find(([, re]) => re.test(t));
  if (!hit) return 'other';
  return hit[0] === 'home' && VEHICLE.test(t) ? 'other' : hit[0];       // "Car repair" is not work on the home
};
const kindOf = ev => (ev && known(ev.kind) ? ev.kind : guess(ev && ev.name));
const nameOf = k => (LIST.find(x => x[0] === k) || LIST[LIST.length - 1])[1];
/* on the form it follows the name until one is picked; picking what the name says anyway is not a pick */
const field = () => ({ key: 'kind', label: 'Kind', type: 'chips', required: true, list: true, follow: 'name', show: () => on(), options: () => LIST.map(([value, label]) => ({ value, label })),
  init: v => { v._kind = known(v.kind); v.kind = kindOf(v); }, onFollow: v => { if (!v._kind) v.kind = guess(v.name); }, onPick: v => { v._kind = v.kind !== guess(v.name); },
  hint: 'The picture on the event’s card. Picked from the name, change it if it is something else.' });
const toSave = b => (Object.prototype.hasOwnProperty.call(b, 'kind') ? Object.assign({}, b, { kind: b.kind === guess(b.name) || !known(b.kind) ? '' : b.kind }) : b);
App.evKind = { LIST, guess, of: kindOf, name: nameOf, label: ev => (kindOf(ev) === 'other' ? 'Event' : nameOf(kindOf(ev))), field, toSave };   // label: over the amount on its own page, whose title is its name

/* ---------- the pictures ---------- */
/* when the money changed since it was last seen, it moves from there to where it is now, once; after that the picture goes on gently. first seen: from full.
   Returns fn(ms): {lv, out, go} */
const TAIL = 7000;                                           // how long after running out the end of the story is
const moving = (id, d, still) => {
  const to = d.over ? 0 : d.lv, now = { lv: to, over: d.over };
  if (still) return () => ({ lv: to, out: d.over ? 60 : 0, go: 0 });
  const key = to.toFixed(3) + (d.over ? 'o' : ''), was = S.change('ev:' + id, key, now, 4600 + TAIL, { lv: 1, over: false }), a = was.from || now, gap = Math.abs(a.lv - to), ms = gap < .004 ? 0 : 1100 + 3200 * gap, t0 = Date.now() - was.gone, ran = d.over && a.over;
  return at => { const s = Math.max(0, at - t0), u = ms ? clip(s / ms) : 1, go = u < 1 ? Math.min(1, 7 * u, 7 * (1 - u)) : 0; return { lv: a.lv + (to - a.lv) * ease(u), out: d.over && u >= 1 ? (ran ? 60 : .001) + (s - ms) / 1000 : 0, go }; };
};
const HTML = bg => S.layer('scn-l', bg) + '<canvas style="position:absolute;left:0;top:-' + E.UP + 'px"></canvas>';
const put = (st, w, m, bg, fn) => {
  st.innerHTML = HTML(S.svg(w, E.H, bg(w)));
  m.paint(st.querySelector('canvas'), w, E.H + E.UP, (c, ms) => { c.save(); c.translate(0, E.UP); fn(c, ms == null ? 3 : ms / 1000 % 960, ms == null ? 0 : ms); c.restore(); });
};
/* closed: the end of the story, from its beginning each time the event is opened; drawn again while it is on screen (a sync comes in) it goes on */
const shown = {};
const since = (id, how) => { const now = Date.now(), s = shown[id]; if (!s || s.how !== how || now - s.last > 1500) shown[id] = { how, at: now, last: now }; return ms => { const q = shown[id]; q.last = Date.now(); return Math.max(0, ms - q.at) / 1000; }; };
S.add('eventone', { h: E.H, sw: 'eventcards', draw(st, w, d, m) {
  if (d.end && App.eventEnd) { const [bg, draw] = App.eventEnd[d.kind], e = m.still ? () => 60 : since(d.id, d.end); return put(st, w, m, bg, (c, t, ms) => draw(c, w, t, e(ms), d.end, d.lv)); }
  const [bg, draw] = E.one[d.kind], mv = moving(d.id, d, m.still);
  put(st, w, m, bg, (c, t, ms) => { const q = mv(ms); draw(c, w, t, q.lv, q.out, q.go); });
} });
const PLACE = { 1: [.5], 2: [.27, .73], 3: [.185, .5, .82] };
S.add('eventall', { h: E.H, sw: 'eventcards', draw(st, w, d, m) {
  const n = d.all.length, mv = d.all.map(e => moving('all' + e.id, e, m.still)), room = Math.min(1, w / 329);
  put(st, w, m, E.all, (c, t, ms) => {
    E.cloud(c, w * .36 + 5 * Math.sin(t * .2), 4, .55);
    d.all.forEach((e, i) => { const q = mv[i](ms); E.mini[e.kind](c, w * PLACE[n][i], E.size[e.kind] * (n === 2 ? 1.08 : 1) * room, t + i * 1.3, q.lv, q.out); });
  });
} });

/* ---------- the cards ---------- */
const on = () => !!E && S.on('eventone');
const over = ev => num(ev.budget) > 0 && num(ev.spent) - num(ev.budget) > .5;
const level = ev => (num(ev.budget) > 0 ? clip(1 - num(ev.spent) / num(ev.budget)) : 1);       // no budget: nothing to run out of
/* closed: left (some of it is left over), even (all of it spent, or there was no budget), over */
const endOf = ev => (ev.state !== 'done' ? '' : over(ev) ? 'over' : num(ev.budget) - num(ev.spent) > .5 && num(ev.budget) > 0 ? 'left' : 'even');
const shape = ev => ({ id: ev.id, kind: kindOf(ev), lv: level(ev), over: over(ev), end: endOf(ev) });
const pct = lv => (lv <= 0 ? '0%' : lv >= 1 ? '100%' : Math.max(1, Math.min(99, Math.round(lv * 100))) + '%');   // never 0% with money left, never 100% with some spent
const money = v => App.money(Math.max(0, num(v)));
const said = ev => (over(ev) ? [money(num(ev.spent) - num(ev.budget)), 'over'] : [money(num(ev.budget) - num(ev.spent)), 'left']);
const one = (ev, o = {}) => {
  if (!ev || !on()) return '';
  const data = shape(ev), end = data.end, label = esc(o.label == null ? ev.name || '' : o.label) + (end ? ' · closed' : '');
  if (!(num(ev.budget) > 0)) return S.card('eventone', { label, big: money(ev.spent), after: end ? 'spent' : 'spent so far', data, foot: [['Spends', num(ev.count)], ['Budget', 'Not set']] });
  const [big, after] = end === 'even' ? ['Right on budget', ''] : end ? [said(ev)[0], end === 'over' ? 'overspent' : 'left over'] : said(ev);
  return S.card('eventone', { label, big, after, words: end === 'even', data, foot: o.all != null ? [['Your share', money(ev.spent)], ['Spent by all', money(o.all)], ['Budget', money(ev.budget)]] : [['Spent', money(ev.spent)], ['Budget', money(ev.budget)], ['Left', pct(data.over ? 0 : data.lv)]] });
};
/* up to three, the ones nearest to running out, standing in the order of the list below */
const pick = open => { if (open.length <= 3) return open; const rank = open.map((ev, i) => [over(ev) ? -1 : level(ev), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 3).map(x => x[1]); return open.filter((ev, i) => rank.includes(i)); };
const main = events => {
  const open = (Array.isArray(events) ? events : []).filter(e => e && e.state !== 'done');
  if (!open.length || !on()) return '';
  if (open.length === 1) return one(open[0]);
  const set = open.filter(e => num(e.budget) > 0), sum = (l, k) => l.reduce((t, e) => t + num(e[k]), 0), now = open.filter(e => e.state === 'on').length, all = { budget: sum(set, 'budget'), spent: sum(set, 'spent') };
  const label = 'Events · ' + open.length + ' open', data = { all: pick(open).map(shape) };
  if (!set.length) return S.card('eventall', { label, big: money(sum(open, 'spent')), after: 'spent so far', data, foot: [['Spends', sum(open, 'count')], ['On now', now]] });
  const [big, after] = said(all);
  return S.card('eventall', { label, big, after, data, foot: [['Spent', money(all.spent)], ['Budget', money(all.budget)], ['On now', now]] });
};
App.eventCard = { one, main };
})();
