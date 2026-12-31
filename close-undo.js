/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: Undo in the close-offs (owner, 2027-01-01: "I accidentally entered an account during Close-Off as confirmed").
   Taking back a corrected one must also take back the entry the correction had added, or correcting again would leave two.
   The entry is known by everything the correction wrote: its day, account, amount, kind, words and note. An id is not kept for it:
   an entry's number can still change with the first sync. Changed by hand since (a new amount, a real name): it is the
   person's own entry by now, and it stays. core/phone-close.js draws. */
(function () {
  const ICON = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>';
  const button = a => '<button type="button" class="co-un" data-undo="' + a.id + '" aria-label="Undo ' + App.esc(a.name) + '">' + ICON + '</button>';
  const cents = v => Math.round((Number(v) || 0) * 100), WORDS = { expense: ['Untracked', 'Card charges'], income: ['Balance correction'] };
  const age = e => (Number(e.id) < 0 ? 1e15 - Number(e.id) : Number(e.id));      // not synced yet: a number below zero, newer than any other
  /* the entry a correction added (st: its mark, amt below zero = a spend), or null; the same one twice: the newest */
  const find = (entries, a, st, date, note) => {
    const amt = cents(st && st.amt); if (!amt || !a) return null;
    const type = amt < 0 ? 'expense' : 'income';
    return (entries || []).filter(e => e && e.status === 'done' && e.type === type && e.date === date && Number(e.account_id) === Number(a.id) && cents(e.amount) === Math.abs(amt) &&
      WORDS[type].includes(e.description) && String(e.note || '') === note).sort((x, y) => age(y) - age(x))[0] || null;
  };
  /* the account's balance once that entry is gone */
  const balance = (a, e) => Math.round((Number(a.balance) || 0) * 100 + (e.type === 'expense' ? 1 : -1) * cents(e.amount)) / 100;
  /* takes that entry back (none: a plain tick, or changed since) and gives the balance to show again */
  const take = async (a, st, date, note) => {
    if (!cents(st && st.amt)) return a.balance;
    const r = await App.api.get('/api/ledger?' + App.qs({ from: date, to: date })), e = find(r.entries, a, st, date, note);
    if (!e) return a.balance;
    await App.api.del('/api/ledger/' + e.id);
    return balance(a, e);
  };
  /* what was undone, for What was done (owner: "Make sure to log the undos also"): each {of: the month or statement it was for, by, at, amt:
     the tick as it was; ub, ua: who undid it, when; back: its entry went too}. The newest ten; another month's are left behind */
  const past = (v, of) => (v && Array.isArray(v.was) ? v.was : []).filter(x => x && of && x.of === of);
  const undone = (v, st, of, me, back) => past(v, of).concat({ of, by: st.by || null, at: st.at || '', amt: Number(st.amt) || 0, ub: me, ua: new Date().toISOString(), back: !!back }).slice(-10);
  /* the last tick was today or yesterday (this phone's days); no time on it: long ago */
  const fresh = (marks, today) => {
    const last = Math.max(0, ...marks.map(m => Date.parse(m && m.at) || 0)); if (!last) return false;
    return App.ymd(new Date(last)) >= new Date(Date.parse(today + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);
  };
  App.closeUndo = { button, find, balance, take, past, undone, fresh };
})();
