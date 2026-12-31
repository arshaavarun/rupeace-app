/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* Ways of paying and banks as small pictures: App.payArt, App.payTag, App.cashTag, App.acctTag, App.acctRound,
   App.payShort. Drawn for RuPeace, no official logos. Used on Activity rows, Home, the add sheet and Settings. */
(function () {
'use strict';
const App = window.App;
const esc = App.esc;

/* ways of paying as little pictures (#28, style C): drawn for RuPeace, no official logos (UPI, card networks) */
const PM_KEY = { 'UPI': 'upi', 'Bank transfer': 'bt', 'Debit card': 'dc', 'Credit card': 'cc', 'Cash': 'cash', 'Auto-debit': 'ad', 'Cheque': 'chq', 'Other': 'oth' };
const PM_SHORT = { 'Bank transfer': 'Transfer', 'Debit card': 'Debit', 'Credit card': 'Credit', 'Auto-debit': 'Auto' };
const RING = ' style="stroke:var(--pm-ring)"';
const RUP = (x, y, size, fill) => '<text x="' + x + '" y="' + y + '" text-anchor="middle" font-family="Segoe UI,Roboto,Inter,sans-serif" font-weight="800" font-size="' + size + '" fill="' + fill + '">₹</text>';
const AD_LOOP = '<path d="M31 15.5a9 9 0 0 0-15.6 3"/><path d="M15 13.5v5.2h5.2"/><path d="M17 27.5a9 9 0 0 0 15.6-3"/><path d="M33 29.5v-5.2h-5.2"/>';
const PM_ART = {
  upi: '<g transform="translate(24 24) scale(1.2) translate(-24 -24)"><rect x="9.5" y="9.5" width="29" height="29" rx="4" fill="#fff"/><rect x="12" y="12" width="8" height="8" rx="1.6" fill="#1f2937"/><rect x="13.7" y="13.7" width="4.6" height="4.6" rx=".8" fill="#fff"/><rect x="14.8" y="14.8" width="2.4" height="2.4" fill="#1f2937"/><rect x="28" y="12" width="8" height="8" rx="1.6" fill="#1f2937"/><rect x="29.7" y="13.7" width="4.6" height="4.6" rx=".8" fill="#fff"/><rect x="30.8" y="14.8" width="2.4" height="2.4" fill="#1f2937"/><rect x="12" y="28" width="8" height="8" rx="1.6" fill="#1f2937"/><rect x="13.7" y="29.7" width="4.6" height="4.6" rx=".8" fill="#fff"/><rect x="14.8" y="30.8" width="2.4" height="2.4" fill="#1f2937"/>' +
    '<g fill="#1f2937"><rect x="22.2" y="12.4" width="2.4" height="2.4"/><rect x="22.2" y="16.4" width="2.4" height="2.4"/><rect x="12.4" y="22.2" width="2.4" height="2.4"/><rect x="16.4" y="22.2" width="2.4" height="2.4"/><rect x="31" y="22.4" width="2.4" height="2.4"/><rect x="33.4" y="30.6" width="2.4" height="2.4"/><rect x="29.4" y="33.4" width="2.4" height="2.4"/><rect x="22.4" y="31.4" width="2.4" height="2.4"/></g>' +
    '<rect x="19" y="19" width="10" height="10" rx="2.6" fill="#16a34a" stroke="#fff" stroke-width="1.2"/>' + RUP(24, 27.3, 8.5, '#fff') + '</g>',
  bt: '<path d="M11 5h26a2 2 0 0 1 2 2v33l-3.4-2.4-3.3 2.4-3.3-2.4-3.3 2.4-3.4-2.4-3.3 2.4-3.3-2.4L9 40V7a2 2 0 0 1 2-2Z" fill="#fff" stroke="#94a3b8" stroke-width="1.3" stroke-linejoin="round"/><path d="M11 5h26a2 2 0 0 1 2 2v6H9V7a2 2 0 0 1 2-2Z" fill="#0ea5e9"/><text x="24" y="11.6" text-anchor="middle" font-family="Inter,Segoe UI,Roboto,sans-serif" font-weight="800" font-size="5.6" fill="#fff">NEFT</text><path d="M13.5 19h15M13.5 24h11M13.5 29h13" stroke="#cbd5e1" stroke-width="1.8" stroke-linecap="round"/><circle cx="36" cy="35" r="8.5" fill="#16a34a" stroke-width="2"' + RING + '/><path d="M31.9 35.3l3 2.9 5.2-5.6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',   // a NEFT transfer slip with a tick (#29)
  dc: '<defs><linearGradient id="gdc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#38bdf8"/><stop offset="1" stop-color="#2563eb"/></linearGradient></defs><rect x="4" y="11" width="40" height="26" rx="4.5" fill="url(#gdc)"/><rect x="9" y="18" width="8.5" height="6.5" rx="1.6" fill="#fcd34d"/><path d="M9 21.2h8.5M13.2 18v6.5" stroke="#d4a017" stroke-width=".8"/><g fill="#e0f2fe"><circle cx="10" cy="31" r="1.1"/><circle cx="13" cy="31" r="1.1"/><circle cx="16" cy="31" r="1.1"/><rect x="20" y="30" width="10" height="2" rx="1"/></g><text x="39" y="17.5" text-anchor="end" font-family="Inter,Segoe UI,Roboto,sans-serif" font-weight="800" font-size="5.5" fill="#e0f2fe">DEBIT</text>',
  cc: '<defs><linearGradient id="gcc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fb7185"/><stop offset="1" stop-color="#9333ea"/></linearGradient></defs><rect x="4" y="11" width="40" height="26" rx="4.5" fill="url(#gcc)"/><rect x="9" y="18" width="8.5" height="6.5" rx="1.6" fill="#fcd34d"/><path d="M9 21.2h8.5M13.2 18v6.5" stroke="#d4a017" stroke-width=".8"/><path d="M26 29a3 3 0 0 1 0 4.2M28.6 27.8a5.2 5.2 0 0 1 0 6.6" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/><g fill="#fde7f3"><rect x="9" y="30" width="14" height="2.2" rx="1.1"/></g><text x="39.5" y="17.3" text-anchor="end" font-family="Inter,Segoe UI,Roboto,sans-serif" font-weight="800" font-size="5" letter-spacing="-.1" fill="#fff">CREDIT</text>',
  cash: '<rect x="6" y="9" width="36" height="20" rx="2.5" fill="#15803d" transform="rotate(-8 24 19)"/><rect x="4" y="15" width="40" height="22" rx="2.5" fill="#22c55e"/><rect x="6.5" y="17.5" width="35" height="17" rx="1.5" fill="none" stroke="#bbf7d0" stroke-width="1"/><circle cx="24" cy="26" r="6.5" fill="#dcfce7"/><text x="24" y="29.5" text-anchor="middle" font-family="Segoe UI,Roboto,Inter,sans-serif" font-weight="800" font-size="10" fill="#15803d">₹</text><circle cx="11" cy="26" r="2" fill="#bbf7d0"/><circle cx="37" cy="26" r="2" fill="#bbf7d0"/>',
  ad: '<defs><linearGradient id="gau" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6366f1"/><stop offset="1" stop-color="#4338ca"/></linearGradient></defs><rect x="5" y="5" width="38" height="38" rx="10" fill="url(#gau)"/>' +
    '<g fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">' + AD_LOOP + '</g>' + RUP(24, 25.6, 9, '#c7d2fe') +
    '<text x="24" y="39.6" text-anchor="middle" font-family="Inter,Segoe UI,Roboto,sans-serif" font-weight="800" font-size="6.4" letter-spacing=".4" fill="#e0e7ff">AUTO</text>',
  chq: '<rect x="2.5" y="12" width="38" height="22" rx="2" fill="#fdf4dc" stroke="#e2c98d" stroke-width="1"/><rect x="2.5" y="12" width="38" height="5" rx="2" fill="#93c5fd"/><path d="M6 22h13M6 26.5h9" stroke="#60a5fa" stroke-width="1.4" stroke-linecap="round"/><rect x="27" y="20" width="10" height="5" rx="1" fill="#fff" stroke="#93c5fd" stroke-width="1"/><path d="M20 30c1.4-2.2 2.6-2.2 3 0 .4 1.6 1.4 1.6 2.4 0 .7-1.1 1.4-1.1 2 .2" fill="none" stroke="#1e3a8a" stroke-width="1.3" stroke-linecap="round"/>' +
    '<g transform="rotate(-40 38 30)"><rect x="35.5" y="18" width="5" height="18" rx="1.2" fill="#1f2937"/><path d="M35.5 36h5l-2.5 5Z" fill="#fbbf24"/><rect x="35.5" y="18" width="5" height="3" fill="#ef4444"/></g>',
  oth: '<circle cx="13" cy="24" r="5" fill="#f472b6"/><circle cx="24" cy="24" r="5" fill="#60a5fa"/><circle cx="35" cy="24" r="5" fill="#34d399"/>',
};
let pmN = 0;
App.payArt = m => { const n = ++pmN; return '<svg class="pm-art" viewBox="2 2 44 44" aria-hidden="true">' + PM_ART[PM_KEY[m] || 'oth'].replace(/#?\bg(dc|cc|au|up)\b/g, x => x + n) + '</svg>'; };
App.payShort = m => PM_SHORT[m] || m || '';
/* on Activity rows (#29) every way of paying and every bank is a tag of one size (TAG_W x 22), so they line up row
   after row. Pictures that are rectangles already (the cards, the cheque, the cash note) keep their own design, drawn
   to that size; the others are a small picture and the word where both fit, else the word alone */
const TAG_W = 38;
const tagSvg = (id, c1, c2, inner, n) => '<svg class="et-pr" viewBox="0 0 ' + TAG_W + ' 22" width="' + TAG_W + '" height="22" aria-hidden="true"><defs><linearGradient id="' + id + n + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/></linearGradient></defs><rect width="' + TAG_W + '" height="22" rx="5" fill="url(#' + id + n + ')"/>' + inner + '</svg>';
const tagWord = (x, w, size, fill) => '<text x="' + x + '" y="' + (11 + size * 0.36).toFixed(2) + '" text-anchor="middle" font-family="Inter,Segoe UI,Roboto,sans-serif" font-weight="800" font-size="' + size + '" letter-spacing=".1" fill="' + (fill || '#fff') + '">' + w + '</text>';
const tagArt = (art, n) => '<svg class="et-pr" viewBox="0 0 ' + TAG_W + ' 22" width="' + TAG_W + '" height="22" aria-hidden="true">' + art.replace(/#?gt(dc|cc)/g, x => x + n) + '</svg>';
const CARD_W = (id, c1, c2, inner) => '<defs><linearGradient id="gt' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/></linearGradient></defs><rect width="38" height="22" rx="4" fill="url(#gt' + id + ')"/>' +
  '<rect x="4.3" y="6.6" width="7.4" height="6" rx="1.5" fill="#fcd34d"/><path d="M4.3 9.6h7.4M8 6.6v6" stroke="#d4a017" stroke-width=".7"/>' + inner;
const TAG_ART = {
  dc: CARD_W('dc', '#38bdf8', '#2563eb', '<g fill="#e0f2fe"><circle cx="5.3" cy="17" r="1"/><circle cx="8" cy="17" r="1"/><circle cx="10.7" cy="17" r="1"/><rect x="13.4" y="16.1" width="8.5" height="1.8" rx=".9"/></g><text x="34.6" y="8.2" text-anchor="end" font-family="Inter,Segoe UI,Roboto,sans-serif" font-weight="800" font-size="4.9" fill="#e0f2fe">DEBIT</text>'),
  cc: CARD_W('cc', '#fb7185', '#9333ea', '<rect x="4.3" y="16" width="12" height="1.9" rx=".95" fill="#fde7f3"/><path d="M19 14.9a2.6 2.6 0 0 1 0 3.6M21.3 13.8a4.5 4.5 0 0 1 0 5.8" fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round"/><text x="34.9" y="8" text-anchor="end" font-family="Inter,Segoe UI,Roboto,sans-serif" font-weight="800" font-size="4.7" letter-spacing="-.1" fill="#fff">CREDIT</text>'),
  chq: '<rect x=".5" y=".5" width="37" height="21" rx="3" fill="#fdf4dc" stroke="#e2c98d"/><path d="M.5 5V3.5a3 3 0 0 1 3-3h31a3 3 0 0 1 3 3V5Z" fill="#93c5fd"/><path d="M4.3 10h11M4.3 14.2h7.5" stroke="#60a5fa" stroke-width="1.3" stroke-linecap="round"/><rect x="24" y="8" width="10" height="5" rx="1" fill="#fff" stroke="#93c5fd"/><path d="M19.5 18c1.4-2.2 2.6-2.2 3 0 .4 1.6 1.4 1.6 2.4 0 .7-1.1 1.4-1.1 2 .2" fill="none" stroke="#1e3a8a" stroke-width="1.2" stroke-linecap="round"/>',
  cash: '<rect width="38" height="22" rx="3" fill="#22c55e"/><rect x="2.5" y="2.5" width="33" height="17" rx="1.6" fill="none" stroke="#bbf7d0"/><circle cx="19" cy="11" r="6" fill="#dcfce7"/>' + RUP(19, 14.3, 9, '#15803d') + '<circle cx="7.5" cy="11" r="2" fill="#bbf7d0"/><circle cx="30.5" cy="11" r="2" fill="#bbf7d0"/>',
};
App.cashTag = () => '<span class="et-pw" title="Cash">' + tagArt(TAG_ART.cash, ++pmN) + '</span>';
const PM_TILE = {
  upi: ['#22c55e', '#0f766e', '<circle cx="8.5" cy="11" r="4.4" fill="#fbbf24"/>' + RUP(8.5, 14.1, 6.6, '#92400e') + tagWord(24.6, 'UPI', 9.2)],
  ad: ['#6366f1', '#4338ca', '<g transform="translate(7.8 11) scale(.37) translate(-24 -21.5)" fill="none" stroke="#fff" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round">' + AD_LOOP + '</g>' + tagWord(24.8, 'AUTO', 7)],
  bt: ['#0ea5e9', '#0369a1', '<path d="M5 5h7.5v12l-1.25-.9-1.25.9-1.25-.9-1.25.9-1.25-.9L5 17Z" fill="#fff"/><path d="M6.6 8.3h4.3M6.6 10.8h3.2M6.6 13.3h3.8" stroke="#7dd3fc" stroke-width=".9" stroke-linecap="round"/>' + tagWord(25.2, 'NEFT', 7.4)],
  oth: ['#64748b', '#334155', tagWord(19, 'OTHER', 8)],
};
App.payTag = m => {
  if (TAG_ART[PM_KEY[m]]) return tagArt(TAG_ART[PM_KEY[m]], ++pmN);
  const k = PM_TILE[PM_KEY[m]] ? PM_KEY[m] : 'oth', t = PM_TILE[k];
  return tagSvg('gt' + k, t[0], t[1], t[2], ++pmN);
};
/* an account as a small round: its bank's letters on the bank's / card's own colours (no logos); cash is the cash picture */
/* a bank in words on its own colour (Activity rows, #29): plain, the card's pattern left out */
App.acctTag = a => {
  if (!a) return '';
  if (a.kind === 'cash') return App.cashTag();
  const lk = App.cardLook ? App.cardLook(a) : null;
  let t = String((lk && lk.bankShort) || '').split(' ')[0];
  if (!t || t.length > 8) t = String(a.name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w.charAt(0)).join('').toUpperCase() || '?';
  const bs = String((lk && lk.bg) || ''), base = bs.slice(Math.max(0, bs.lastIndexOf('linear-gradient(')));   // the bottom layer is the card's own colour; the layers above are light spots and stripes
  const bg = lk && (base.match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/i) || bs.match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/i) || [])[0];
  return '<span class="et-b l' + Math.max(4, t.length) + '" title="' + App.esc(a.name) + '"' + (bg ? ' style="background:' + bg + ';color:' + (lk.ink || (lk.light ? '#1b1f22' : '#fff')) + '"' : '') + '>' + App.esc(t) + '</span>';
};
App.acctRound = (a, cls) => {
  if (!a) return '';
  if (a.kind === 'cash') return '<span class="' + cls + ' pm">' + App.payArt('Cash') + '</span>';
  const lk = App.cardLook ? App.cardLook(a) : null;
  let t = String((lk && lk.bankShort) || '').split(' ')[0];
  const own = String(a.provider || '').trim(), typed = !!own && !!App.bankOf && !App.bankOf(own, '', a.kind);   // a bank or wallet typed by hand: its first letters, not a long word squeezed in
  if (typed && t.length > 4) t = '';
  if (!t || t.length > 6) t = String((typed && own) || a.name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w.charAt(0)).join('').toUpperCase() || '?';
  const st = lk ? 'background:' + lk.bg + ';color:' + (lk.ink || (lk.light ? '#1b1f22' : '#fff')) : '';
  return '<span class="' + cls + ' bank l' + Math.max(2, t.length) + '" style="' + st + '">' + App.esc(t) + '</span>';
};
})();
