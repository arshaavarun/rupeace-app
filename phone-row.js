/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* One transaction in a list, wherever it is shown (owner, 30 Dec 2026: every place shares one row, so a change is made once).
   Every part has one fixed place, and everything starts on one line and ends on one line (the sizes: .ph-row.en in core/app.css):
     picture · where it came from (core/phone-source.js) · name, and under it who it is for and the shop · amount, and under it who paid, how and the bank
   Used by Activity and Home (phone.js entryRow), the Due box (phone-activity.js), Home's list under a chart (phone-home.js), an event's Spends
   (phone-worth.js) and Transaction alerts (phone-sms-row.js). A new list of transactions uses it too.
     App.row({
       cls, attrs     more classes; the row's own attributes, ready to print
       button         true: a <button>, not a <div>
       hue, pic       the picture's colour and markup
       lead           instead of the picture, its own markup (the day, in Home's list)
       source         'sms', 'mail', 'both': its marks. Anything else: the same tiles, faint. false: no place at all
       name, more     the name (plain text) and what follows it (markup: event pill, time)
       sub            under the name (markup), or a plain line: { t: 'text' }
       amt, amtCls    the amount (plain text) and its colour class
       under          under the amount (markup: tags, a button)
     }) */
(function () {
'use strict';
const App = window.App;
App.row = o => {
  const esc = App.esc, tag = o.button ? 'button' : 'div', sub = o.sub && typeof o.sub === 'object' ? (o.sub.t ? '<span class="t">' + esc(o.sub.t) + '</span>' : '') : o.sub || '';
  return '<' + tag + (o.button ? ' type="button"' : '') + ' class="ph-row en' + (o.cls ? ' ' + o.cls : '') + '"' + (o.attrs ? ' ' + o.attrs : '') + '>' +
    (o.lead || '<span class="ic"' + (o.hue ? ' style="--h:' + o.hue + '"' : '') + '>' + (o.pic || '') + '</span>') +
    (o.source === false || !App.source ? '' : App.source.place({ source: o.source })) +
    '<span class="nm"><b class="nm-t"><i class="nm-n">' + esc(o.name) + '</i>' + (o.more || '') + '</b>' + (sub ? '<span class="nm-s">' + sub + '</span>' : '') + '</span>' +
    '<span class="am"><span class="amt' + (o.amtCls ? ' ' + o.amtCls : '') + '">' + esc(o.amt) + '</span>' + (o.under || '') + '</span></' + tag + '>';
};
})();
