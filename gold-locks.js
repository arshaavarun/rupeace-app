/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — where Gold's locks go (Dec 2026; every screen and word: docs/gold/decisions.md). A lock only hides a part of a
   screen or a "new" button; no sum changes, and a money warning is never locked. Each place has its own switch in
   core/features.js (gold: true); App.gold.has() says whether this person has it, and until Gold is public everyone does.
     App.goldLocks.page(name, el)   after a page is made, before it shows (core/core.js)
     App.goldLocks.cut(d)           Next 12 months for a free family: this month and next as they are, the later months
                                    without their real figures (null: nothing to cut)
     App.goldLocks.months(el) / .chart(host, d)   the curtain over the later months, and over their part of the chart
     App.goldLocks.tiles(d)         the Ahead chooser: a tiny coin on what is full
     App.goldLocks.full(id)         is this Ahead item's free count used up */
(function () {
'use strict';
const App = window.App;
const locked = id => !!(App.gold && App.goldLook && App.goldLook.on() && App.features.on(id) && !App.gold.has(id));
const FREE_MONTHS = 2;

/* ---------- Next 12 months ---------- */
const cut = d => {
  if (!d || !locked('goldahead') || (d.months || []).length <= FREE_MONTHS) return null;
  const last = d.months[FREE_MONTHS - 1];
  const months = d.months.map((m, k) => (k < FREE_MONTHS ? m : Object.assign({}, m, { start: last.end, end: last.end, in: last.in, out: last.out, events: [], lines: [], status: 'ok' })));
  return Object.assign({}, d, { months, through: last.month, lowest: { month: last.month, end: last.end, events: [], status: 'ok' } });   // d.short stays: running short is always said
};
const months = el => {
  const rows = [...el.querySelectorAll('.ph-months .ph-row')]; if (rows.length <= FREE_MONTHS) return;
  const list = rows[0].parentElement, rest = document.createElement('div'), n = rows.length - FREE_MONTHS, d = rows[rows.length - 1].querySelector('.nm b').textContent;
  rest.className = 'gld-wrap'; const inn = document.createElement('div');
  rows.slice(FREE_MONTHS).forEach(r => inn.appendChild(r));
  /* the months keep their names so it is plain what is there; every amount is gone */
  inn.querySelectorAll('.nm span,.amt').forEach(x => { x.textContent = x.textContent.replace(/\d/g, '•'); });
  inn.setAttribute('aria-hidden', 'true'); inn.inert = true; inn.style.userSelect = 'none';
  rest.appendChild(inn);
  rest.insertAdjacentHTML('beforeend', '<div class="gld-more" role="button" tabindex="0" data-gld="goldahead" style="top:0">' + App.goldLook.coin(62) + '<em>RUPEACE GOLD</em><strong class="gld-text">' + App.plural(n, 'more month') + ' ahead</strong>' +
    '<p>Every month to ' + App.esc(d) + ',<br>and the ones where money runs short</p><span class="gld-btn gld-metal" style="font-size:15px;padding:13px 26px">Try Gold free</span></div>');
  list.classList.add('gld-all'); list.appendChild(rest);
};
const chart = (host, d, left) => {                          // left: where it begins, when the drawing knows (core/phone-coaster.js)
  const svg = host.querySelector('svg'); if (!svg || !locked('goldahead')) return;
  const n = (d.past || []).length + d.months.length, at = (d.past || []).length + FREE_MONTHS - 1, W = svg.getBoundingClientRect().width || host.clientWidth;
  host.style.position = 'relative';
  host.insertAdjacentHTML('beforeend', '<button type="button" class="gld-veil" data-gld="goldahead" style="left:' + (left || Math.round(12 + (W - 26) * (at + 0.25) / (n - 1))) + 'px">' + App.goldLook.coin(38) + '<span class="gld-text">The rest of the year<br>with Gold</span></button>');
};

/* ---------- the Ahead counts ---------- */
let counts = null;
const PAGE = { loans: 'loans', savings: 'savings', events: 'events', bombs: 'bombs', planned: 'bombs' };
const full = id => { const it = counts && counts.on && locked('goldcount') && counts.items && counts.items[id]; return !!it && it.left !== null && it.left <= 0; };
const count = async () => { if (locked('goldcount')) counts = await App.features.limits(true); };
const tiles = async d => {
  if (!locked('goldcount')) return;
  await count(); if (!d.isConnected) return;
  d.querySelectorAll('[data-aps]').forEach(s => { const i = s.closest('.ap-t').querySelector('.ap-i'); if (full(s.dataset.aps) && !i.querySelector('.gc3')) i.insertAdjacentHTML('beforeend', App.goldLook.coin(19)); });
};

/* ---------- the cards ---------- */
const PIE = { by: ['See who paid what', 'Who spent the most?'], for: ['See who it was for', 'Most spent for whom?'] };
const C = (card, after, l1, l2, topic) => { if (card && after) App.goldLook.curtain(card, after, l1, l2, topic); };
const on = {
  home(el) {
    if (locked('goldahead')) { const c = el.querySelector('.hm-ahead'); if (c) C(c, c.querySelector('.hm-verdict'), 'See all 12 months', 'Which months run tight?', 'goldahead'); }
    if (locked('goldpie')) {
      const c = el.querySelector('[data-pie]'), t = c && c.querySelector('[data-pview][aria-checked="true"]'), w = t && PIE[t.dataset.pview];
      if (w && !c.querySelector('.hp-empty')) C(c, c.querySelector('.hp-seg'), w[0], w[1], 'goldpie');
    }
  },
  ahead(el) { if (locked('goldahead')) months(el); },
  worth(el) {
    if (!locked('goldworth')) return;
    const a = el.querySelector('.wr-mix'), b = el.querySelector('.wr-loans');
    [a, b].forEach(x => { const s = x && x.querySelector('.hd small'); if (s) App.goldLook.mask(s); });
    if (a) C(a, a.querySelector('.hd'), 'See your money mix', 'Is it spread well?', 'goldworth');
    if (b) C(b, b.querySelector('.hd'), 'When each loan ends', 'Debts cleared off', 'goldworth');
  },
  settings(el) {
    if (!locked('goldloan') || !/[?&]s=loan(&|$)/.test(location.hash)) return;
    const t = el.querySelector('.lc-pl'), r = t && t.closest('.ph-card'), b = el.querySelector('.lc-card');
    if (r) C(r, r.querySelector('.hd'), 'See your interest', 'Bank’s Interest Plan vs Prepayment Interest Savings', 'goldloan');
    if (b) C(b, b.querySelector('.hd'), 'See your loan’s path', 'Ahead of plan or behind?', 'goldloan');
  },
};
async function page(name, el) {
  if (App.goldPlan) App.goldPlan.page(name, el);                   // the coin on Account, a payment that failed, a gift
  if (!App.gold || !App.goldLook) return;
  if (on[name]) on[name](el);
  const s = (location.hash.match(/[?&]s=([a-z_]+)/) || [])[1], id = name === 'settings' ? (s === 'recurring' ? 'recurring' : PAGE[s] || '') : PAGE[name] || '';
  if (id && locked('goldcount')) await count();
  App.goldLook.plus(!!id && full(id) && !(name === 'events' && /[?&]id=/.test(location.hash)), id);
}
App.goldLocks = { FREE_MONTHS, page, cut, months, chart, tiles, full, locked };
})();
