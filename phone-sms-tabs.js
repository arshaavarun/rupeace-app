/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: Bank messages, the three tabs of Transaction alerts (owner, 29 Dec 2026): Questions, then Duplicates, then Ready. An
   answer adds nothing by itself: the payment moves on to Ready, where everything is looked at once more and added together or one
   by one. Part of Bank messages (they share M = App.pm).
     M.groupOf(it)       'q' (it asks something), 'dup' (maybe the same payment twice) or 'ok' (ready to add)
     M.allBar(cur, n)    Reject all, Skip all and Add all under the list, on every tab (owner, 29 Dec 2026). Reject: left out for good.
                         Skip: left waiting for another time; it goes on to the next tab, after the last one the list closes
     M.rejectAll(cur, keys, more) · M.nextTab(cur, n) · M.clearAll(keys)     what they do; keys: the ones on screen when it was tapped
     M.tabs(n, picked)   n: how many of each; { cur, html }: the tab to show and the tabs; none when all are of one kind */
(function () {
  const M = App.pm;
  const { ready, isDup, isBack, buyFor, tripAsk, wAsk } = M;
  const TABS = [['q', 'Questions'], ['dup', 'Duplicates'], ['ok', 'Ready']];
  M.groupOf = it => {
    if (it.ask && M.Q.some(x => x.key === it.ask)) return 'dup';
    if ((isDup(it) || it.lost) && !wAsk(it)) return 'dup';
    if (!ready(it) || tripAsk(it)) return 'q';
    if (isBack(it)) { const m = buyFor(it); if (m.failed || m.failedText) return 'q'; }   // Cancel both or Keep both
    return 'ok';
  };
  let was = {};
  M.tabs = (n, picked) => {
    const on = TABS.filter(([k]) => n[k] > 0), cur = n[picked] > 0 ? picked : on.length ? on[0][0] : 'ok';   // the first one that still has something
    const html = on.length < 2 ? '' : '<div class="sm-tabs"><div class="tseg" role="radiogroup" aria-label="Kind">' + on.map(([k, l]) =>
      '<button type="button" role="radio" data-smtab="' + k + '" aria-checked="' + (k === cur) + '">' + l + '<b class="' + k + (was[k] != null && n[k] > was[k] ? ' up' : '') + '">' + n[k] + '</b></button>').join('') + '</div></div>';
    was = Object.assign({}, n);
    return { cur, html };
  };
  /* no Add all on Questions: they can't be added before they are answered */
  M.allBar = (cur, n) => (n[cur] < 2 ? '' : '<div class="sm-all"><button type="button" class="btn no" data-rejectall>Reject all</button><button type="button" class="btn" data-skipall>Skip all</button>' +
    (cur === 'q' ? '' : '<button type="button" class="btn primary" data-all>Add all ' + n[cur] + '</button>') + '</div>');
  /** Skip all: the next tab with something in it, or '' after the last one */
  M.nextTab = (cur, n) => { const i = TABS.findIndex(([k]) => k === cur), x = TABS.slice(i + 1).find(([k]) => n[k] > 0); return x ? x[0] : ''; };
  const now = key => { M.read(); const it = M.Q.find(x => x.key === key); return it && it.state === 'new' && !it.held ? it : null; };   // as it is on the phone at this moment
  const other = it => (it.ask && M.Q.find(x => x.key === it.ask)) || null, hand = (it, o) => M.keeper(it.key) || M.keeper(o.key);
  /** Reject all: asks once, then leaves out what was on screen in that tab. "Same payment?" is never lost: it is one payment, and goes to Ready. Resolves how many, or null when not wanted */
  M.rejectAll = async (cur, keys, more) => {
    const its = keys.map(now).filter(Boolean), pairs = its.filter(other).length, out = its.length - pairs + (more || 0), N = pairs + out; if (!N) return 0;
    const say = [out ? (out === 1 ? '1 payment' : out + ' payments') + ' won’t be added, and won’t show up here again.' : '',
      pairs ? (pairs === 1 ? 'The one that came as a text and an email counts once and moves to Ready.' : pairs + ' that came as a text and an email count once each and move to Ready.') : ''].filter(Boolean).join(' ');
    if (!(await App.confirm(say, { title: 'Reject all ' + N + '?', okLabel: 'Reject all', danger: true }))) return null;
    const why = { skip: [], dup: [] };
    keys.forEach(k => { const it = now(k); if (!it || M.groupOf(it) !== cur) return;   // dealt with in its notification meanwhile, or no longer of this kind
      const o = other(it), s = o && hand(it, o); if (s) s.same(it, o); else if (!o) why[M.isDup(it) ? 'dup' : 'skip'].push(k); });
    Object.keys(why).forEach(w => { if (why[w].length) M.smsMark(JSON.stringify(why[w]), 'ignored', w); });
    return N;
  };
  /** not duplicates, any of them: each is a payment of its own and moves to Ready; nothing is added yet. How many moved */
  M.clearAll = keys => keys.filter(k => {
    for (let i = 0; i < 6; i++) {
      const it = now(k); if (!it) return false; if (M.groupOf(it) !== 'dup') return true;
      const o = other(it), s = o && hand(it, o); if (o) { if (!s) return false; s.two(it, o); continue; }
      const x = Object.assign({}, it); delete x.match; delete x.lost; M.smsUpdate(JSON.stringify(x));
    }
    return false;
  }).length;
  M.tabsNew = () => { was = {}; };                                      // the list was opened afresh: no count has grown yet
})();
