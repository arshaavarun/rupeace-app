/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* Where an entry came from, as a small mark (owner's pick F, 2026-12-19; feature 'srcmark' in core/features.js).
   On the corner of a row's category icon (mark(e)), or after the name where a row has no icon (mark(e, true));
   used by core/phone.js entryRow / nameLine. Off: no mark anywhere, the row is the same otherwise.
   One line per source: a later one (a bank's email, an app's notification) is one more line in SOURCES, or
   App.source.add('mail', { ico: 'mail', t: 'From a bank email' }) from that feature's own module.
     App.source.mark(e, inline)   the mark's markup, or '' (no known source, or the switch is off)
     App.source.label(e)          'From a bank text', or ''
     App.source.add(id, {ico, t}) a new source (ico: a core/core-icons.js name) */
(function () {
'use strict';
const App = window.App;
const SOURCES = { sms: { ico: 'msg', t: 'From a bank text' } };
const on = () => !App.features || App.features.on('srcmark');
const of = e => (on() && e && SOURCES[e.source]) || null;
App.source = {
  mark: (e, inline) => { const s = of(e); return s ? '<i class="src-m' + (inline ? ' in' : '') + '" title="' + s.t + '">' + App.ico(s.ico) + '</i>' : ''; },
  label: e => { const s = of(e); return s ? s.t : ''; },
  add: (id, s) => { if (id && s && s.ico) SOURCES[id] = { ico: s.ico, t: s.t || '' }; },
};
})();
