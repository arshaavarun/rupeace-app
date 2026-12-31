/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: a payment waiting in Transaction alerts, drawn the way Activity will show it once it is added (owner's pick, 29 Dec 2026):
   its category's picture with the mark of where it came from, the category and the time, who it is for, the shop and the last four
   digits; on the right the amount, how it was paid and the bank. Part of Bank messages (M = App.pm).
     M.via(it)      'sms', 'mail', or 'both' (one payment, told by a text and by an email)
     M.top(it, o)   the entry. o, only what differs: name, sub (instead of the shop), amt, per (under the amount), cls, pic, tag, time (false: none),
                    bare (no digits, no bank: the line under the name already says it),
                    mark (false: none, where a text and an email are both shown below it) */
(function () {
  const App = window.App, M = App.pm, { esc, acct, cat, srcOf, catIco } = M;
  M.via = it => (it.both || (it.ask && srcOf(it) !== srcOf({ key: it.ask })) ? 'both' : srcOf(it) === 'mail' ? 'mail' : 'sms');
  M.clock = ts => new Date(ts).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  /* what the entry will be. A refund, an autopay or a foreign spend is not saved as it stands: only its account is known */
  const entry = it => {
    const me = App.me(), e = it.kind || M.isBack(it) ? { type: it.type, amount: it.amount, account_id: it.account_id } : M.bodyOf(it);
    const ev = e.event_id && M.EVS.find(x => x.id === e.event_id);
    return Object.assign({}, e, { person_id: e.person_id && !(me && me.id === e.person_id) ? e.person_id : null, event: ev ? ev.name : '' });   // the payer only when it isn't this phone's owner
  };
  M.top = (it, o) => {
    o = o || {}; const P = App.ph, e = entry(it), a = acct(it.account_id), c = cat(it.category_id), t = it.type, cash = !!a && a.kind === 'cash';
    const name = o.name || (t === 'transfer' ? it.cat || 'Transfer' : c ? c.name : 'Pick a category');
    const no = o.bare || cash || !it.last4 ? '' : '••' + it.last4;
    const sub = o.sub != null ? o.sub : [it.payee, !a && no ? (it.card ? 'card' : 'account') : '', a && !no && !cash && !o.bare ? a.name : ''].filter(Boolean).join(' · ');   // no digits: the account's own name says which
    const T = x => (x ? '<span class="t">' + esc(x) + '</span>' : ''), D = x => (x ? '<span class="dc4">' + esc(x) + '</span>' : ''), cut = !no && /^(.*?)\s*(••\w+)\s*(.*)$/.exec(sub);   // digits inside a line of its own: they aren't cut either
    const forM = o.sub == null && t === 'expense' && !it.kind && !M.isBack(it) ? P.forMark(e) : '';
    const when = o.time === false ? '' : M.whenOf(it);
    const tags = o.per ? '<span class="sm-per">' + esc(o.per) + '</span>' : o.bare || (t === 'transfer' && !(e.account_id && e.to_account_id)) ? '' : P.entryTags(e);
    return App.row({ cls: 'sm-row', pic: o.pic || catIco(it), source: it.key && o.mark !== false ? M.via(it) : false, name,      // the marks as in Activity: the email on top, the text below
      more: (o.tag || '') + (o.bare ? '' : P.tagsFor({ type: t, amount: 1, event: e.event })) + (when ? '<span class="sm-when">' + esc(when) + '</span>' : ''),
      sub: forM || sub || no ? forM + (cut ? T(cut[1]) + D(cut[2]) + T(cut[3]) : T(sub) + D(no)) : '',
      amt: o.amt || (t === 'income' ? '+' : '') + App.inr(it.amount), amtCls: o.cls != null ? o.cls : t === 'income' ? 'in' : t === 'transfer' ? 'mv' : t === 'savings' ? 'sav' : '', under: tags });
  };
  /* the time; the day instead where there is no day heading and it is not from today. An email that names an earlier day and no time: no time is made up */
  M.whenOf = it => (it.at && !it.timed && App.ymd(new Date(it.at)) !== it.date ? (M.days ? '' : App.dm(it.date)) : it.date === App.today() || M.days ? M.clock(it.ts) : App.dm(App.ymd(new Date(it.ts))));
  /* Several days waiting: a heading for each, as in Activity, with what was spent. Only today's: no heading */
  M.byDay = (list, card, extra) => {
    const days = [...new Set(list.map(x => x.date))].sort().reverse(), today = App.today();
    M.days = days.some(x => x !== today); if (!M.days) return list.map(card).join('') + (extra || '');
    if (extra && days[0] !== today) days.unshift(today);
    return days.map((dy, i) => { const l = list.filter(x => x.date === dy), n = l.reduce((s, x) => s + (x.type === 'expense' && !x.kind && !M.isBack(x) ? Math.round(Number(x.amount) * 100) || 0 : 0), 0) / 100;
      return '<div class="ph-day"><span>' + esc(App.ph.dayLabel(dy)) + '</span>' + (n ? '<span>Spent ' + esc(App.inr(n)) + '</span>' : '') + '</div>' + l.map(card).join('') + (i ? '' : extra || ''); }).join('');
  };
})();
