/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* Where an entry came from, as small marks (owner's pick F, 2026-12-19; P and B2, 2026-12-30; feature 'srcmark' in core/features.js).
   Two small square tiles in a place of their own between a row's picture and its name, as tall as the picture together: the email always on top, the
   bank text always below. The one that told of the payment is solid; the one that didn't is faint, and only where the family has bank emails at all.
   Added by hand: the same tiles, all faint, never an empty place (owner, 30 Dec 2026).
   The tile and its drawing are made here only; core/phone-row.js puts them in every list, and the Duplicates cards use one tile on its own.
   One line per source: a later one is one more line in SOURCES, or added from that feature's own module.
     App.source.place(e)          the marks in their place; '' when the family has no bank texts or emails at all. e.source: 'sms', 'mail', or 'both'
     App.source.mark(e)           the marks alone, or '' (no known source, or the switch is off)
     App.source.tile(id)          one source's tile, solid; also with the switch off (the Duplicates cards tell the two apart by it)
     App.source.label(e)          'From a bank text', or ''
     App.source.add(id, {tile, t, on, used}) a new source (tile: its drawing, 21 x 21 like the tile itself, its body in the very middle (10.5);
                                  on(): only when true; used(): this phone has it, so its faint tile may show) */
(function () {
'use strict';
const App = window.App;
const SOURCES = { sms: { t: 'From a bank text', used: () => !!App.sms && App.sms.on(),
  tile: '<path fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" d="M7.1 5.9h6.8a2.6 2.6 0 0 1 2.6 2.6v4a2.6 2.6 0 0 1-2.6 2.6H9.7L7.1 17.3V15.1a2.6 2.6 0 0 1-2.6-2.6v-4.00a2.6 2.6 0 0 1 2.6-2.6z"/><path fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" d="M7.6 9.15H13.4M7.6 11.85H11.3"/><path fill="currentColor" d="M7.1 14.7h2.6L7.1 17.3z"/>' } };
const yes = f => { try { return !!f(); } catch (x) { return false; } };
const get = id => (Object.prototype.hasOwnProperty.call(SOURCES, id) && (!App.features || App.features.on('srcmark')) && (!SOURCES[id].on || yes(SOURCES[id].on)) ? SOURCES[id] : null);
const told = e => (!e || typeof e.source !== 'string' ? [] : e.source === 'both' ? ['mail', 'sms'] : [e.source]).filter(get);      // in their order: email, text
/** the family has bank emails: an entry came from one (options.js), or they are on on this phone */
const pair = () => !!get('mail') && (!!(App.opt && App.opt.emails) || (!!SOURCES.mail.used && yes(SOURCES.mail.used)));
/** the family has marks at all: an entry has one (options.js), or bank texts or emails are on on this phone */
const any = () => (!App.features || App.features.on('srcmark')) && (!!(App.opt && App.opt.marks) || Object.keys(SOURCES).some(id => get(id) && !!SOURCES[id].used && yes(SOURCES[id].used)));
/** the drawing is as large as the tile, so the two are never rounded apart to different pixels */
const one = (id, faint) => '<i class="src-b' + (id === 'sms' ? ' src-t' : '') + (faint ? ' src-no" aria-hidden="true"' : '" title="' + SOURCES[id].t + '"') + '><svg class="ico" viewBox="0 0 21 21" aria-hidden="true">' + SOURCES[id].tile + '</svg></i>';
/** nothing told of it: the tiles this family has, all faint */
const none = () => (pair() ? ['mail', 'sms'] : ['sms']).map(id => one(id, true)).join('');
App.source = {
  mark: e => {
    const l = told(e); if (!l.length) return '';
    return (l.length < 2 && /^(mail|sms)$/.test(l[0]) && pair() ? ['mail', 'sms'] : l).map(id => one(id, !l.includes(id))).join('');
  },
  place: e => { const m = App.source.mark(e) || (any() ? none() : ''); return m ? '<span class="src-c">' + m + '</span>' : ''; },
  tile: id => (Object.prototype.hasOwnProperty.call(SOURCES, id) ? one(id) : ''),
  label: e => { const l = told(e); return l.length > 1 ? 'From a bank text and a bank email' : l.length ? get(l[0]).t : ''; },
  add: (id, s) => { if (id && s && s.tile) SOURCES[id] = { tile: s.tile, t: s.t || '', on: s.on, used: s.used }; },
};
})();
