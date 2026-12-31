/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: Bank messages, what is open for a text. A form or list opened from a bank text belongs to it: when the text is
   dealt with somewhere else (✓ Add on its notification, a second way in), it goes, so nothing old is left on the screen
   and a payment can't be saved twice (owner, 23 Dec 2026). Part of Bank messages (they share M = App.pm).
     M.tie(it, d)   d (a sheet, or a promise of one) is open for the text `it`; gives d back
     M.setList(d, draw)   From messages is open; draw() draws it again
     M.tidyList()   From messages shows what still waits, and goes when nothing does
     M.tidy()       the same, and every form whose text no longer waits goes
     M.clear()      a notification was tapped: all of them make way; true when any did */
(function () {
  const M = App.pm;
  let tied = [], list = null;
  const live = d => !!d && d.isConnected !== false && !d.dataset.closing;
  const tie = (it, d) => {
    Promise.resolve(d).then(x => { if (x && x.close2 && live(x)) tied.push({ d: x, key: it.key }); }).catch(() => {});
    return d;
  };
  const setList = (d, draw) => { list = { d, draw }; };
  const tidyList = () => {
    if (!list || !live(list.d)) { list = null; return; }
    M.read();
    if (M.waiting().length || M.unread().length || (M.balChecks && M.balChecks().length)) list.draw(); else list.d.close2();
  };
  const tidy = () => {
    M.read();
    tied = tied.filter(t => live(t.d));
    let parked = false;
    tied.forEach(t => {
      const q = M.Q.find(x => x.key === t.key); if (q && q.state === 'new') return;
      if (t.d.dataset.parked) { parked = true; return; }              // put aside while Activity picks its purchase
      t.d.close2();
    });
    tied = tied.filter(t => live(t.d));
    if (parked && App.pickCancel && App.pickCancel()) setTimeout(tidy, 400);   // out of the picking first: the form is back, then it goes
    tidyList();
  };
  const clear = () => {
    const all = tied.filter(t => live(t.d) && !t.d.dataset.parked).map(t => t.d).concat(list && live(list.d) ? [list.d] : []);
    const picking = !!list && live(list.d) && !!list.d.dataset.parked;   // put aside while Activity picks a refund's purchase
    all.forEach(d => d.close2()); tied = tied.filter(t => live(t.d)); list = null;
    if (picking && App.pickCancel) App.pickCancel();
    return all.length > 0;
  };
  Object.assign(M, { tie, setList, tidyList, tidy, clear, listOpen: () => !!list && live(list.d) });
})();
