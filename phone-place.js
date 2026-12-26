/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: a savings place's own page (owner's pick, 25 Dec 2026, previews/look-and-get-it/clear-7-place.png). Each figure is said once: one card with what it is
   worth, what went in and the gain; this month's target in a small card of its own; one History, where a value update opens to change it. Its owner is not named
   (owner's words): only what somebody else put in says who.
     App.placePage.hero(P, x, o)      the top card; P: the place's row, x: its figures (google/server/savings.js), o: {kind, shut, today, matured}
     App.placePage.month(x)           'This month', or nothing when no target runs
     App.placePage.history(rows, owner)      the list by year; owner: a name that is not repeated on each line
     App.placePage.value(id, rows, vs)       the value update a row opens (vs: those as set up), or null */
(function () {
'use strict';
const App = window.App, esc = App.esc;
const num = v => { const n = Number(v); return isFinite(n) ? n : 0; };
const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);

/* the gain: known once the place has a value update (or money came out); before that worth is only what went in, so there is none to show */
const gain = (P, x) => {
  const g = num(x.gain);
  if (g) return (g > 0 ? '+' : '−') + App.money(Math.abs(g));
  return x.value_source === 'put_in' && num(x.put_in_total) > 0 && P.active !== 0 ? null : App.money(0);
};
const hero = (P, x, o = {}) => {
  x = x || {};
  const g = gain(P, x), shut = o.shut, note = shut && shut.note ? shut.note : x.value_as_of ? 'Last updated on ' + App.date(x.value_as_of) : '';
  // under the two boxes: the opening value, then matured with its date, and nothing else (owner's words, 25 Dec 2026)
  const end = P.maturity_date && P.maturity_date < (o.today || App.today()) ? ('matured ' + App.date(P.maturity_date)).replace(/ /g, '\u00a0') : '';   // never split over two lines
  const foot = [num(P.opening_value) ? 'opening value ' + App.money(P.opening_value) : '', end].filter(Boolean).map((t, i) => {
    const s = esc(i ? t : cap1(t)); return t === end && o.matured ? '<b class="pp-due">' + s + '</b>' : s; }).join(' · ');
  return '<section class="ph-hero"><div class="lbl"><span>Worth now</span><span>' + esc(shut ? shut.label : (o.kind || '') + (P.active === 0 ? ' · hidden' : '')) + '</span></div>' +
    '<div class="big">' + App.money(x.value_now || 0) + '</div>' + (note ? '<div class="note">' + esc(note) + '</div>' : '') +
    '<div class="trio pp-two"><div>Put in<b>' + App.money(x.put_in_total || 0) + '</b></div><div>Gain<b' + (g === null ? ' class="pp-ask">Add its value to see' : '>' + g) + '</b></div></div>' +
    (foot ? '<div class="pp-foot">' + foot + '</div>' : '') + '</section>';
};

const month = x => {
  const t = num(x && x.monthly_target), m = num(x && x.this_month);
  if (!(t > 0)) return '';
  return '<div class="ph-card ph-stat"><div class="hd"><div><h3>This month</h3><small>' + App.money(m) + ' of ' + App.money(t) + ' put in</small></div>' +
    (x.target_met ? '<span class="ph-tag good">Target met</span>' : '<span class="ph-tag warn">' + App.money(Math.max(0, t - m)) + ' to go</span>') + '</div>' +
    '<div class="ph-bar' + (x.target_met ? ' good' : '') + '"><i style="width:' + Math.max(0, Math.min(100, m / t * 100)).toFixed(1) + '%"></i></div></div>';
};

const pic = (k, hue) => '<span class="ic" style="--h:var(--' + hue + ')">' + k + '</span>';
const line = (b, bits) => '<span class="nm"><b>' + esc(b) + '</b><span>' + esc(bits.filter(Boolean).join(' · ')) + '</span></span>';
const history = (rows, owner) => {
  if (!rows || !rows.length) return '<div class="ph-card ph-empty">Nothing here yet. Savings you add to this place show up here.</div>';
  let y = null, out = '';
  rows.forEach(h => {
    const yr = String(h.date || '').slice(0, 4) || 'No date'; if (yr !== y) { y = yr; out += '<div class="ph-day"><span>' + esc(yr) + '</span><span></span></div>'; }
    if (h.value != null) {                                           // a value update: opens to change it
      out += '<button type="button" class="ph-row" data-val="' + esc(String(h.key || '').slice(1)) + '">' + pic(App.ico('chart'), 'accent') +
        line('Worth ' + App.inr(h.value), [App.date(h.date), h.detail === 'Closed' ? h.detail : '']) + '<span class="go">' + App.ph.I.right + '</span></button>'; return;
    }
    out += '<div class="ph-row" style="cursor:default">' + pic(h.added < 0 ? App.ico('back') : App.ico('plus'), 'good') +
      line((h.what || '') + (h.added ? ' ' + App.inr(Math.abs(h.added)) : ''), [App.date(h.date), h.detail, h.by && h.by !== owner ? h.by : '']) +
      '<span class="am"><span class="amt pp-then">' + App.money(h.worth != null ? h.worth : 0) + '</span><small>' + (h.status === 'pending' ? 'to confirm' : 'worth then') + '</small></span></div>';
  });
  return '<div class="ph-card ph-list">' + out + '</div>';
};
/* the row as set up; when that list did not come, what History knows of it */
const value = (id, rows, vs) => {
  const v = (vs || []).find(r => String(r.id) === String(id)); if (v) return v;
  const h = (rows || []).find(r => r.value != null && r.key === 'v' + id);
  return h ? { id: Number(id), date: h.date, value: h.value, note: h.detail || '' } : null;
};
App.placePage = { hero, month, history, value };
})();
