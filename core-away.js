/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — put away: every amount turns to ₹₹₹₹ while the app is in the background or the phone app says so
   (window.RuPeaceAway). App.away(on), App.isAway(). Loaded right after core.js. */
(function () {
'use strict';
const App = window.App;

// Put away (recent apps, another app, the shade pulled down): every amount reads ₹₹₹₹ and card numbers ••••,
// so the recent-apps card shows no money. Names, categories and dates stay. Back on screen: all of it as it was.
// The phone tells us the moment its window loses focus (RuPeaceAway); a browser tab uses visibilitychange.
const AWAY = (() => {
  const AMT = /([−-]\s?)?₹\s?[\d,]+(\.\d+)?(\s?(?:L|K|Cr)\b)?/g;
  const BARE = /^(\s*)[−+-]?\s?\d[\d,]*(?:\.\d+)?(?:\s?(?:L|Cr))?(\s*)$/;    // a figure on its own, beside a separate ₹
  const GROUP = /(?<![\d₹.])\d{1,3}(?:,\d{2,3})+(?:\.\d+)?(?:\s?(?:L|K|Cr)\b)?/g;   // 18,000 · 1,42,674 with no ₹ beside
  const LAKH = /(?<![\d₹.])\d+(?:\.\d+)?\s?(?:L|Cr)\b/g;                            // 1.25L · 2 Cr with no ₹ beside
  const YEAR = /^\s*(19|20)\d\d\s*$/;
  const CARD = /(••|\*\*|[xX]{2,})\s?\d{3,4}\b/g;
  const settle = () => {             // a figure mid-roll is one piece per digit: put it back together first
    const ps = new Set();
    document.querySelectorAll('.rl').forEach(r => { ps.add(r.parentNode); r.replaceWith(r.firstChild ? r.firstChild.textContent : ''); });
    ps.forEach(p => p && p.normalize());
  };
  const kept = new Map();            // text node -> { o: what it said, m: what we put }
  let on = false, mo = null;
  const hide = t => {
    const p = t.parentNode, v = t.nodeValue;
    if (!p || !v || !/\d/.test(v) || /^(SCRIPT|STYLE|TEXTAREA|TITLE)$/.test(p.nodeName)) return;
    const was = kept.get(t);
    if (was && was.m === v) return;
    let m = v.replace(CARD, '••••').replace(AMT, '₹₹₹₹').replace(GROUP, '₹₹₹₹').replace(LAKH, '₹₹₹₹');
    const prev = t.previousSibling, rupee = prev && /₹\s*$/.test(prev.textContent || '');       // <span>₹</span>50
    if (m === v && BARE.test(m) && (rupee || /\d[\d,]{2,}/.test(m)) && !YEAR.test(m)) m = m.replace(BARE, '$1₹₹₹₹$2');   // 500 on its own
    if (m === v) { kept.delete(t); return; }
    kept.set(t, { o: v, m });
    t.nodeValue = m;
  };
  // A figure drawn in pieces (keypad digits, a rolling number, ₹ in its own tag): the smallest few tags whose text, all
  // together, is just a figure. It is hidden as one: its first digits become ₹₹₹₹ and the other digit pieces go blank.
  const FIG = /^\s*([−+-]\s?)?₹?\s?[−-]?\s?\d[\d,]*(\.\d+)?\s?(L|K|Cr)?\s*$/;
  const figs = new Set(), INLINE = /^(SPAN|B|I|SMALL|SUP|SUB|EM|STRONG|tspan)$/;
  const figOf = t => {
    let best = null;
    for (let e = t.parentElement, i = 0; e && e !== document.body && i < 5; e = e.parentElement, i++) {
      const tx = e.textContent;
      if (tx.length > 30 || [...e.querySelectorAll('*')].some(c => !INLINE.test(c.nodeName))) break;   // pieces drawn inline only:
                                                                                                 // not keys, not chart labels
      if (FIG.test(tx) && !YEAR.test(tx)) best = e;
    }
    if (!best) return null;
    let n = 0; const w = document.createTreeWalker(best, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) if (w.currentNode.nodeValue.trim()) n++;
    return n > 1 ? best : null;
  };
  const put = (t, m) => { if (m !== t.nodeValue) { kept.set(t, { o: t.nodeValue, m }); t.nodeValue = m; } };
  const fig = el => {
    figs.add(el);
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), ts = [];
    while (w.nextNode()) ts.push(w.currentNode);
    let first = true;
    ts.forEach(t => {
      const v = t.nodeValue;
      if (first && /\d/.test(v)) { put(t, v.replace(/[\d,]+(\.\d+)?\s?(L|K|Cr)?/, '₹₹₹₹')); first = false; }
      else if (!first && /^[\s\d,.]*(L|K|Cr)?\s*$/.test(v) && /\S/.test(v)) put(t, '');
    });
  };
  const hostOf = t => { for (const f of figs) if (f.contains(t)) return f; return null; };
  const sweep = root => {
    const ts = [];
    if (root.nodeType === 3) ts.push(root);
    else { const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); while (tw.nextNode()) ts.push(tw.currentNode); }
    ts.forEach(t => {
      if (!t.parentNode || !/\d/.test(t.nodeValue || '')) return;
      const f = hostOf(t) || figOf(t);                            // (a hidden figure that got new digits: again)
      if (f) fig(f); else hide(t);
    });
  };
  const set = want => {
    want = !!want;
    if (want === on) return;
    on = want;
    document.documentElement.classList.toggle('rp-away', on);
    if (on) {
      settle();
      sweep(document.body);
      mo = new MutationObserver(() => sweep(document.body));       // anything drawn while away is hidden too
      
      mo.observe(document.body, { subtree: true, childList: true, characterData: true });
    } else {
      if (mo) { mo.disconnect(); mo = null; }
      kept.forEach((k, t) => { if (t.nodeValue === k.m) t.nodeValue = k.o; });
      kept.clear(); figs.clear();
    }
  };
  document.addEventListener('visibilitychange', () => set(document.visibilityState === 'hidden'));
  window.RuPeaceAway = b => set(b);
  return { set, get on() { return on; } };
})();
App.away = AWAY.set;
App.isAway = () => AWAY.on;
})();
