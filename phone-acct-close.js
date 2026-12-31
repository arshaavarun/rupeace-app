/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: closing an account or a card, and opening it again (owner, 25 Dec 2026: "a proper closing process", in place of the old
   "Shown in lists" switch and its yellow box). Feature 'acctclose' (core/features.js); off: an account can only be hidden, as before.
     App.acctClose.on()
     App.acctClose.form(a, fields)      (async) an account's form: {fields without the switch, noDel, alt: the Close button}; never used: Delete stays
     App.acctClose.open(a, info)        the Close sheet: the money left, what still uses it, then Money goes to · Payments go to · Closed on
     App.acctClose.shut(a)              a closed one's sheet: when, where its money and payments went, Open it again
     App.acctClose.tag(a)               ' · closed 25 Dec 2026' on its card (hidden the old way: ' · closed')
   The engine does it all in one step or not at all (google/server/acct-close.js), and says why when it can't. */
(function () {
'use strict';
const App = window.App, esc = App.esc, Rd = App.rounds, K = App.recForm.kit, { blank, dim } = Rd;
const on = () => !!(App.features && App.features.on('acctclose'));
const acct = id => (App.opt.accounts || []).find(a => String(a.id) === String(id));
const url = (a, what) => '/api/setup/accounts/' + a.id + '/' + what;
const wordOf = a => (a.kind === 'card' ? 'card' : 'account');
const amt = x => { const n = App.amt(x); return isFinite(n) ? n : 0; };
const small = html => (App.ringForm ? App.ringForm.head(html) : html);
const pic = a => () => (App.ps.bigCard ? small(App.ps.bigCard(a, 0)) : '');

const form = async (a, fields) => {
  if (!on() || !a) return { fields };
  const info = await App.api.get(url(a, 'close')), out = { fields: fields.filter(f => f.key !== 'active') };
  return info.used ? Object.assign(out, { noDel: true, alt: { label: 'Close ' + wordOf(a), danger: true, run: () => open(a, info) } }) : out;
};

/* ---------- which account may take a payment (the engine checks the same) ---------- */
const itself = (u, t) => u.other != null && String(u.other) === String(t.id);
const takes = (u, t) => !(u.into && t.kind === 'card') && !itself(u, t);
/** what a payment does when `to` is picked for all: that account's id, or 'stop' for a transfer that would go to itself */
const follow = (u, to) => { const t = acct(to); return !t ? '' : itself(u, t) ? 'stop' : t.id; };
const STOP = 'stop', A_YEAR = { quarterly: ' a quarter', yearly: ' a year' };
const same = (x, y) => String(x == null ? '' : x) === String(y == null ? '' : y);

const hintMoney = (a, i) => (i.owed ? 'Put what you actually paid to close it. If it differs from this, the difference is saved as interest and charges.'
  : a.kind === 'bank' ? 'Put what the bank actually paid out. If it differs from this, the difference is saved as interest or bank charges.'
    : 'Put what actually came out of it. If it differs from this, the difference is saved as a spend or as other income.');
const hintUses = 'They all go to the account you pick below. Tap one to send it somewhere else, or to stop it. This changes RuPeace only: tell your bank and employer too.';

const useRow = (u, v) => {
  const x = v['r' + u.id], stop = u.stop || x === STOP, own = stop || (!blank(x) && !same(x, v.pays_to));
  const say = own ? '<small>' + (stop ? 'Stopped' : 'Goes to ' + esc((acct(x) || {}).name || '')) + '</small>' : '', in1 = '<span><u>' + esc(u.name) + '</u>' + say + '</span><b>' + App.inr(u.amount) + (A_YEAR[u.frequency] || '') + '</b>';
  return u.stop ? '<div class="ac-r stop">' + in1 + '</div>' : '<button type="button" class="ac-r' + (stop ? ' stop' : '') + '" data-ddk="r' + u.id + '" aria-haspopup="true">' + in1 + App.ps.I.right + '</button>';
};

const fieldsOf = (a, i) => {
  const uses = i.uses || [], ask = uses.filter(u => !u.stop), money = i.left >= 1;
  const others = () => (App.opt.accounts || []).filter(t => t.active !== 0 && !same(t.id, a.id)), o = l => l.map(t => ({ value: t.id, label: t.name }));
  const list = (key, label, options, onPick) => ({ key, label, type: 'chips', list: true, quiet: true, options, onPick: onPick || (() => {}) });
  const q = [];
  if (money) q.push(list('to_id', i.owed ? 'Paid from' : 'Money goes to', () => o(others().filter(t => t.kind !== 'card'))));
  if (ask.length) q.push(list('pays_to', 'Payments move to', () => o(others().filter(t => !(t.kind === 'card' && ask.some(u => u.into)))), v => ask.forEach(u => { if (!v['_t' + u.id]) v['r' + u.id] = follow(u, v.pays_to); })));
  q.push({ key: 'date', label: 'Closed on', type: 'date', quiet: true });
  const quiet = q.map(f => (f.list ? Object.assign({}, f, Rd.listPick(f)) : f));
  const face = k => v => { const t = !blank(v[k]) && acct(v[k]); return t ? [App.acctRound(t, 'tk-o'), t.name] : [dim('bank'), 'Pick one']; };
  const cfg = { wrap: true, chain: q.map(f => f.key), rows: () => [q.map(f => f.key)], pass: k => k === 'date',
    wants: (k, v) => (k === 'to_id' ? blank(v.to_id) && amt(v.left) > 0 : k === 'pays_to' ? blank(v.pays_to) && ask.some(u => blank(v['r' + u.id])) : !Rd.isD(v.date)),
    R: { to_id: { tip: i.owed ? 'Paid from' : 'Money goes to', by: 'list', face: face('to_id') }, pays_to: { tip: 'Payments go to', by: 'list', face: face('pays_to') }, date: { tip: 'Closed on', by: 'date', face: v => Rd.dayFace(v.date) } } };
  const out = [];
  if (money) out.push({ key: 'left', label: i.owed ? 'Owed on it now' : 'Money left in it', type: 'money', hint: hintMoney(a, i) });
  if (uses.length) out.push({ key: '_uses', label: 'Payments on it', type: 'custom', cls: money ? 'ln' : '', hint: hintUses,
    html: v => '<div class="ac-close"><div class="qa-cap">Still using this ' + wordOf(a) + '</div>' + uses.map(u => useRow(u, v)).join('') + '</div>' });
  out.push({ key: '_rounds', type: 'mount', mount: (h, v, redraw) => Rd.mount(h, v, redraw, cfg, quiet) }, ...quiet);
  ask.forEach(u => out.push(list('r' + u.id, u.name, () => o(others().filter(t => takes(u, t))).concat(u.keep ? [] : [{ value: STOP, label: 'Stop this payment' }]), v => { v['_t' + u.id] = 1; })));
  return out;
};
/** what goes to the engine, from the sheet's values */
const bodyOf = (i, v) => {
  const moves = {};
  (i.uses || []).forEach(u => { const x = v['r' + u.id]; if (!u.stop && !blank(x) && !same(x, v.pays_to)) moves[u.id] = x; });
  return { date: v.date, amount: i.left >= 1 ? App.amt(v.left) : '', to_id: v.to_id, pays_to: v.pays_to, moves };
};

const open = async (a, info) => {
  try {
    await App.loadOptions();
    const i = info || await App.api.get(url(a, 'close'));
    if (!(App.opt.accounts || []).some(t => t.active !== 0 && !same(t.id, a.id)) && (i.left >= 1 || (i.uses || []).some(u => !u.stop))) return App.toast('Add the account its money and payments go to first', 'info');
    return App.ps.editSheet({ title: 'Close ' + a.name, isNew: true, saveLabel: 'Close ' + wordOf(a), head: pic(a), fields: fieldsOf(a, i), values: { left: i.below ? 0 : Math.round(i.left), date: App.today() },
      save: async (b, v) => {
        if (i.left >= 1 && String(v.left == null ? '' : v.left).trim() === '') throw new Error(i.owed ? 'Put what you paid to close it' : 'Put what was left in it');
        await App.api.post(url(a, 'close'), bodyOf(i, v)); await App.loadOptions(); return a.name + ' is closed';
      } });
  } catch (e) { return App.fail(e); }
};

/* ---------- a closed one ---------- */
const day = d => (Rd.isD(d) ? Number(d.slice(8)) + ' ' + K.MN[Number(d.slice(5, 7)) - 1] + ' ' + d.slice(0, 4) : '');
const tag = a => ' · closed' + (day(a.closed_on) ? ' ' + day(a.closed_on) : '');
const linesOf = i => [day(i.closed_on) && ['Closed on', day(i.closed_on)], i.moved && [i.moved.paid ? 'Paid off' : 'Money moved to', App.inr(i.moved.amount) + ' · ' + i.moved.name], i.pays_to && ['Payments moved to', i.pays_to.name]].filter(Boolean);
const shut = async a => {
  try {
    const i = await App.api.get(url(a, 'close')); if (!i.closed) return App.refresh();
    return App.ps.editSheet({ title: a.name, isNew: true, saveLabel: 'Open it again', head: pic(a), values: {},
      fields: linesOf(i).map((l, n) => ({ key: '_l' + n, label: l[0], type: 'custom', cls: n ? 'ln' : '', html: () => '<div class="ac-done"><span>' + esc(l[0]) + '</span><b>' + esc(l[1]) + '</b></div>' })),
      save: async () => { await App.api.post(url(a, 'reopen'), {}); await App.loadOptions(); return a.name + ' is open again'; } });
  } catch (e) { return App.fail(e); }
};
App.acctClose = { on, form, open, shut, tag, _: { fieldsOf, bodyOf, linesOf, takes, follow, useRow, day } };
})();
