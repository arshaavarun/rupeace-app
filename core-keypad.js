/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — the one money keypad, for every screen that takes an amount (the Add sheet, a card or account close-off):
   4 columns, ⌫ + = ✓ down the right, and how a key changes what is typed. "120+200" adds up; at most 9 digits and 2
   decimals a part. Loaded right after core-motion.js. (Owner 2026-12-21: the close-off keypad had drifted from the
   entry screen's; one keypad, one logic.) */
(function () {
'use strict';
const App = window.App;
const KEYS = ['1', '2', '3', 'del', '4', '5', '6', '+', '7', '8', '9', '=', '.', '0', '00', 'ok'];
const LABEL = { del: '⌫', ok: '✓' };
const ARIA = { del: 'Delete digit', '.': 'Decimal point', '+': 'Add another amount', '=': 'Add them up', '00': 'Double zero', ok: 'Save' };
const total = s => Math.round(String(s || '').split('+').reduce((t, x) => t + (Number(x) || 0), 0) * 100) / 100;   // "120+200" -> 320
const fmt = s => { if (!s) return '0'; const [i, f] = s.split('.'); return Number(i || 0).toLocaleString('en-IN') + (f !== undefined ? '.' + f : ''); };
/* the keys; `attr` goes on the box (e.g. ' data-keys'); ✓ carries data-save */
const html = attr => '<div class="qa-keys qa-keys4"' + (attr || '') + '>' + KEYS.map(k => '<button type="button" data-key="' + k + '"' +
  (/^(del|\+|=|ok)$/.test(k) ? ' class="op' + (k === 'ok' ? ' ok" data-save="' : '') + '"' : '') + ' aria-label="' + (ARIA[k] || k) + '">' + (LABEL[k] || k) + '</button>').join('') + '</div>';
/* what is typed after key k (typing at the end; ✓ is the screen's own) */
const type = (s, k) => {
  s = s || '';
  const last = s.split('+').pop();
  if (k === '00') return type(type(s, '0'), '0');
  if (k === 'del') return s.slice(0, -1);
  if (k === '+') return s && !/[+.]$/.test(s) ? s + '+' : s;
  if (k === '=') { const t = total(s); return t ? String(t) : ''; }
  if (k === '.') return last.includes('.') ? s : s + (last ? '' : '0') + '.';
  if (/^\d$/.test(k)) {
    const [i, f] = last.split('.');
    if (f !== undefined ? f.length >= 2 : (i || '').replace(/^0+/, '').length >= 9) return s;
    return last === '0' ? s.slice(0, -1) + k : s + k;
  }
  return s;
};
App.keypad = { KEYS, html, type, total, fmt };
})();
