/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* Savings: money taken out, closing a place, and the matured-place question (audit SAV-B1, SAV-B2, SAV-G4; the owner's
   pick 2026-12-21, previews/savings-out frames 1–5). Feature 'savout' (core/features.js); off: none of it shows.
     App.savOut.on()                 is it on
     App.savOut.buttons(P)           a place's screen: Take out and Close, under its card (open places only)
     App.savOut.click(e, P, x)       their taps; true when handled
     App.savOut.closed(P, x, hist)   a closed place: {label: 'FD · closed 30 Nov', note: '₹1,07,000 back in HDFC savings'} or null
     App.savOut.yearly(pct)          ' · 11.2% a year' (empty until the engine has a yearly return)
     App.savOut.matured(places)      the Savings page (async): {html, ids}, one card per matured place not answered yet (in place of its own card)
     App.savOut.maturedClick(e, places)  its three answers; true when handled
   The money moves as a savings entry with a minus amount (google/server/savings.js: back into the account, never income);
   the sheet is the Add sheet's take-out mode (phone-add.js App.quickAdd takeout). Closing = taking out what came back,
   worth ₹0 that day, and the place closed (hidden): it leaves the totals, Worth, Due and the forecast, its history stays. */
(function () {
'use strict';
const App = window.App;
const esc = App.esc;
const on = () => !!(App.features && App.features.on('savout'));
const today = () => App.today();
const past = d => !!d && d < today();

/* the savings category money out of place p uses: one named for its kind, else the first savings category */
const KIND_RE = { fd: /fixed|\bfd\b/i, rd: /recurring dep|\brd\b/i, ppf: /ppf/i, epf: /epf|provident/i, nps: /nps/i,
  mutual_fund: /sip|mutual|fund/i, stocks: /stock|share|equit/i, gold: /gold/i };
const catFor = p => {
  const cats = ((App.opt && App.opt.categories) || []).filter(c => c.type === 'savings' && c.active !== 0);
  const re = KIND_RE[p.kind];
  return ((re && cats.find(c => re.test(c.name))) || cats[0] || {}).id || null;
};

const takeOut = async (P, x, close) => {
  if (!App.opt) await App.loadOptions();
  const name = P.name, worth = Math.round(Number(x && x.value_now) || 0);
  const date = close && past(P.maturity_date) ? P.maturity_date : today();
  return App.quickAdd({
    takeout: P.id, head: close ? 'Close ' + name : 'Take out', amount: close && worth > 0 ? worth : null,
    desc: close ? name + ' closed' : 'Taken out', preset: { category_id: catFor(P), date },
    note: close ? '<b>What came back into your bank.</b> Saving it closes ' + esc(name) + ': worth ₹0, and anything over what went in shows as its gain.'
      : '<b>Money back into your bank</b> from ' + esc(name) + '. It isn’t income: it comes off its worth, and its gain stays right.',
    onSaved: close ? b => { (async () => {
      try {
        await App.api.post('/api/setup/savings_values', { place_id: P.id, date: b.date, value: 0, note: 'Closed' });
        await App.api.put('/api/setup/savings_places/' + P.id, { active: 0 }); await App.loadOptions();
        App.toast(name + ' closed'); App.refresh();
      } catch (e) { App.fail(e); }
    })(); } : null,
  });
};

const buttons = P => (!on() || P.active === 0 ? '' :
  '<div class="so-acts"><button type="button" class="pss-pill" data-sotake>' + App.ico('back') + 'Take out</button>' +
  '<button type="button" class="pss-pill" data-soclose>' + App.ico('check') + 'Close</button></div>');

const click = (e, P, x) => {
  if (!on()) return false;
  if (e.target.closest('[data-sotake]')) { takeOut(P, x, false); return true; }
  if (e.target.closest('[data-soclose]')) { takeOut(P, x, true); return true; }
  return false;
};

/* a place closed by Close: worth ₹0, hidden, with money taken out */
const closed = (P, x, hist) => {
  if (!on() || P.active !== 0 || !x || !(Number(x.taken_out_total) > 0) || Number(x.value_now) > 0.5) return null;
  const out = (hist || []).find(h => Number(h.added) < 0 && h.status === 'done');
  const when = x.last_taken_out || (out && out.date) || '';
  return { label: [x.kind_label, when ? 'closed ' + App.dm(when) : 'closed'].filter(Boolean).join(' · '),
    note: out ? App.inr(Math.abs(out.added)) + ' back' + (out.account ? ' in ' + out.account : '') : '' };
};

const yearly = pct => (on() && pct != null && isFinite(pct) ? ' · ' + String(Math.round(pct * 10) / 10).replace('-', '−') + '% a year' : '');

/* ---- the matured-place question on the Savings page: once per maturity date, for the whole family (setting
   mat.<place id> = the maturity date answered "Still there"; a new maturity date asks again) */
let answered = {};
const ripe = p => p.active !== 0 && past(p.maturity_date) && !(Number(p.value_now) <= 0.5 && Number(p.taken_out_total) > 0);
const loadAnswered = async places => {
  answered = {};
  await Promise.all(places.filter(ripe).map(async p => {
    try { const v = (await App.api.get('/api/settings/mat.' + p.id)).value; if (v) answered[p.id] = v; } catch (e) { /* not answered */ }
  }));
};
const due = places => places.filter(p => ripe(p) && answered[p.id] !== p.maturity_date);
const matured = async places => {
  if (!on() || !places.some(ripe)) return { html: '', ids: new Set() };
  await loadAnswered(places);
  const list = due(places);
  return { ids: new Set(list.map(p => p.id)), html: list.map(p => '<div class="ph-card so-mat" data-somat="' + p.id + '"><div class="hd"><div><h3>' + esc(p.name) + ' matured on ' + esc(App.dm(p.maturity_date)) + '</h3>' +
    '<small>' + App.inr(p.put_in_total || 0) + ' went in · what happened to it?</small></div><span class="ph-tag warn">Matured</span></div>' +
    '<div class="so-btns"><button type="button" class="pss-pill on" data-soback>Back in bank</button><button type="button" class="pss-pill" data-sorenew>Renewed</button>' +
    '<button type="button" class="pss-pill" data-sostill>Still there</button></div></div>').join('') };
};
const setupRow = async id => (((await App.api.get('/api/setup/savings_places')).rows || []).find(r => String(r.id) === String(id)));
const maturedClick = (e, places) => {
  if (!on()) return false;
  const card = e.target.closest('[data-somat]'); if (!card) return false;
  const p = places.find(x => String(x.id) === card.dataset.somat); if (!p) return true;
  (async () => {
    try {
      if (e.target.closest('[data-soback]')) { const P = await setupRow(p.id); if (P) takeOut(P, p, true); return; }
      if (e.target.closest('[data-sorenew]')) {                       // renewed: a new maturity date, then what it is worth now
        const P = await setupRow(p.id); if (!P) return;
        const { openSetup, F } = App.ps;
        openSetup({ table: 'savings_places', what: 'savings place', title: 'Renewed: new maturity date', row: P, fields: App.ringForm ? App.ringForm.fields('places', F.places()) : F.places(), name: r => r.name, noDel: true,
          after: () => { setTimeout(() => openSetup({ table: 'savings_values', what: 'value update', title: 'What ' + P.name + ' is worth now', fields: App.ringForm ? App.ringForm.fields('values', F.values()) : F.values(),
            params: { place_id: P.id }, defaults: () => ({ date: today() }), noDel: true }), 350); return 'Saved'; } });
        return;
      }
      if (e.target.closest('[data-sostill]')) {                       // still with the bank: stop asking for this date
        await App.api.put('/api/settings/mat.' + p.id, { value: p.maturity_date });
        card.remove(); App.toast('Kept as it is');
      }
    } catch (ex) { App.fail(ex); }
  })();
  return true;
};

App.savOut = { on, buttons, click, closed, yearly, matured, maturedClick, takeOut };
})();
