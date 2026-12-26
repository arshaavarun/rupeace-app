/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: the short setup forms (owner's picks, 25 Dec 2026): what is typed is a line, what is picked is a round at the bottom; what decides which questions come is a bar at the top.
     New savings place  Name, Provider, Opening value, Monthly target; then Kind · Owner · Opened · Maturity
     New event          Name, Budget, Shared trip; then Kind · From · Until · For
     New bomb           Going out / Coming in, What it is, Amount; then On · Category · Paid by, and Event when one is open (core/bomb-event.js)
     New account        Bank / Card / Cash / Wallet, Name, the digits, the amounts; then Bank · Owner · As of; a card: Bank · Card · Network · Owner, As of · Statement · Due
     Rate change        Rate per year; then Loan · From · Bank will      Value update  Value; then Savings place · Date      (Loan and Savings place not on their own page)
     Debit / add-on card  Card ends in; then Whose card · Replaces (a new one, when there is a card it can replace)
     Loan stage         Stage, Amount; then Due · Released on           Category, Person  a bar and lines, no rounds
   How the rounds open one after another: core/phone-rounds.js. They draw the fields of phone-settings.js F and phone-ahead-setup.js EVENT_FIELDS and
   BOMB_FIELDS another way, for a new one and to change one, and save the very same values. The switch is 'ringforms' in core/features.js; off: the long forms.
     App.ringForm.fields('places' | 'events' | 'bombs' | 'accounts' | 'cards' | 'rates' | 'stages' | 'values' | 'categories' | 'people', list)   the fields, ready for editSheet, or the same list back when switched off
     App.ringForm.cfg(what)                                     how its rounds are drawn and chained */
(function () {
'use strict';
const App = window.App, K = App.recForm.kit, Rd = App.rounds, { tint, dim, dayFace, personFace, blank, isD } = Rd;
const on = () => !App.features || App.features.on('ringforms');
const GREEN = '#3fb58a', find = (f, val) => (f ? f.options({}) : []).find(o => String(o.value) === String(val));
/** the bank's letters in the colours of the card above; one typed by hand: its own first letters, in that same colour */
const bankRound = v => { const h = App.acctRound({ kind: v.kind, provider: v.provider, name: v.provider }, 'tk-o'), k = App.cardLook && App.cardLook(v); return k && k.bg && !k.id ? h.replace(/background:[^;"]*/, 'background:' + k.bg) : h; };
/** the network: as picked, else the one the card above is known to have */
const netOf = v => { if (!blank(v.network) || !App.cardLook || !App.cardById) return v.network; const c = App.cardById(App.cardLook(v).id); return (c && c.net) || ''; };
const dayOf = x => { const n = Math.round(Number(x)); return n >= 1 && n <= 31 ? n : 0; };
const nth = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
const dayNo = x => { const n = dayOf(x); return n ? [K.page('DAY', String(n)), nth(n)] : [dim('calendar'), 'Pick one']; };
const grid = n => (k, v, y, f) => K.line(n, f.options(v).map(o => K.opt('data-rfv="' + App.esc(o.value) + '"', App.esc(o.label), String(o.value) === String(v[k]) && !(k === 'kind' && f.follow && noKind(v)))).join(''));

/* ---------- the pictures ---------- */
const SAV = { mutual_fund: 'trend', stocks: 'trend', ppf: 'bank', epf: 'bank', nps: 'bank', fd: 'bank', rd: 'bank', gold: 'coin' };
const EV = { vacation: ['plane', 'plane'], roadtrip: ['parking', 'car'], festival: ['sparkle', 'sparkle'], wedding: ['ring', 'heart'], birthday: ['bread', 'gift'], home: ['tool', 'tool'], hospital: ['hospital', 'medical'] };   // [the picture (core/cat-pics.js), the line icon without one]
const evPic = k => { const p = EV[k]; return p && App.pics && App.pics.has(p[0]) ? K.rnd(App.pics.img(p[0]), 'tint', '--ic:' + GREEN) : tint(p ? p[1] : 'tag', GREEN); };
/** an event whose kind nobody picked and whose name says nothing yet: still to pick, only while it is new */
const noKind = v => v.id == null && !v._kp && (!v.kind || v.kind === 'other');

/* ---------- the forms ---------- */
/** the savings that end on a date; the others pass over Maturity, and it can still be tapped */
const ENDS = ['fd', 'rd', 'ppf'];
const FORMS = {
  places: { lines: ['name', 'provider', 'opening_value', 'monthly_target'], rounds: ['kind', 'owner_id', 'opening_date', 'maturity_date'], panel: grid(3),
    pass: (k, v) => k === 'maturity_date' && !ENDS.includes(v.kind),
    R: {
      kind: { tip: 'Kind', face: (v, c, f) => { const o = find(f, v.kind); return [tint(SAV[v.kind] || 'piggy', v.kind === 'gold' ? '#e0b84f' : GREEN), o ? o.label : 'Pick one']; } },
      owner_id: { tip: 'Owner', by: 'list', face: v => personFace(v.owner_id) },
      opening_date: { tip: 'Opened', by: 'date', face: v => dayFace(v.opening_date, 'No date') },
      maturity_date: { tip: 'Maturity', by: 'date', look: v => v.opening_date, face: v => dayFace(v.maturity_date, 'No date') },
    } },
  events: { lines: ['name', 'budget', 'shared'], rounds: ['kind', 'start_date', 'end_date', 'for_id'], panel: grid(2), picked: (k, v) => { if (k === 'kind') v._kp = 1; },
    R: {
      kind: { tip: 'Kind', face: (v, c, f) => { const o = find(f, v.kind); return noKind(v) || !o ? [dim('tag'), 'Pick one'] : [evPic(v.kind), o.label]; } },
      start_date: { tip: 'From', by: 'date', face: v => dayFace(v.start_date) },
      end_date: { tip: 'Until', by: 'date', look: v => v.start_date, face: v => dayFace(v.end_date, 'No end') },
      for_id: { tip: 'For', by: 'list', face: v => (v.for_id ? personFace(v.for_id) : [K.rnd(App.familyIco(), 'tint', '--ic:#2f8f86'), 'Family']) },
    } },
  bombs: { lines: ['type', 'description', 'amount'], rounds: ['when', 'category_id', 'person_id', 'event_id'],
    R: {
      when: { tip: 'On', by: 'date', face: v => dayFace(v.when) },
      category_id: { tip: 'Category', by: 'list', face: v => { const n = !blank(v.category_id) && App.nameOf('categories', v.category_id); return n ? [K.rnd(App.iconFor(n, v.type), 'tint', '--ic:' + GREEN), n] : [dim('tag'), 'Pick one']; } },
      person_id: { tip: (c, v) => (v.type === 'income' ? 'Got by' : 'Paid by'), by: 'list', face: v => personFace(v.person_id) },
      event_id: { tip: 'Event', by: 'list', face: (v, c, f) => { const o = !blank(v.event_id) && find(f, v.event_id); return o ? [evPic(o.kind), o.label] : [K.rnd(K.never, 'rf-no'), 'None']; } },
    } },
  /* an account's day of the month can also be none; a tap on the network or the day that is set takes it away, as in the long form */
  accounts: { bar: 'kind', short: { bank: 'Bank', card: 'Card' }, lines: ['kind', 'name', 'last4', 'name_on_card', 'opening_balance', '_owed', 'credit_limit', '_cards', 'active'],
    rounds: ['provider', 'card_look', 'network', 'owner_id', 'opening_date', 'statement_day', 'due_day'], rows: v => (v.kind === 'card' ? [4, 7] : [7]),
    hints: { _owed: 'What you owe on the card on the “As of” day: the total due the card app shows. Spends after that day are added to it. In credit? Put a minus in front.' },
    num: ['statement_day', 'due_day'], clear: ['network', 'statement_day', 'due_day'], live: 'provider', pass: (k, v) => k === 'network' && !blank(netOf(v)), wants: (k, v) => k === 'provider' && blank(v.provider),
    panel: (k, v, y, f) => (k === 'network' ? grid(3)(k, Object.assign({}, v, { network: netOf(v) }), y, f) : '<div class="rf-g">' + Array.from({ length: 31 }, (_, i) => K.opt('data-rfv="' + (i + 1) + '"', i + 1, dayOf(v[k]) === i + 1, 'd')).join('') + K.opt('data-rfv=""', 'None', v.id != null && !dayOf(v[k]), 'e') + '</div>'),
    R: {
      provider: { tip: (c, v) => (v.kind === 'wallet' ? 'Wallet' : 'Bank'), by: 'list', face: v => (blank(v.provider) ? [dim(v.kind === 'wallet' ? 'wallet' : 'bank'), 'Pick one'] : [bankRound(v), v.provider]) },
      card_look: { tip: 'Card', by: 'list', face: (v, c, f) => { const o = !blank(v.card_look) && f && f.options(v).find(x => x.value === v.card_look); return [tint('card', '#6f9bf0'), o ? o.label : (App.cardLook && App.cardLook(Object.assign({}, v, { card_look: '' })).card) || 'Auto']; } },
      network: { tip: 'Network', face: (v, c, f) => { const o = find(f, netOf(v)); return o ? [tint('card', GREEN), o.label] : [dim('card'), 'Pick one']; } },
      owner_id: { tip: 'Owner', by: 'list', face: v => (blank(v.owner_id) ? [K.rnd(App.familyIco(), 'tint', '--ic:#2f8f86'), 'Joint'] : personFace(v.owner_id)) },
      opening_date: { tip: 'As of', by: 'date', face: v => dayFace(v.opening_date, 'No date') },
      statement_day: { tip: 'Statement', face: v => dayNo(v.statement_day) },
      due_day: { tip: 'Due', face: v => dayNo(v.due_day) },
    } },
  cards: { lines: ['_on', 'last4', 'old'], rounds: ['person_id', 'replaces'],
    R: {
      person_id: { tip: 'Whose card', by: 'list', face: v => personFace(v.person_id) },
      replaces: { tip: 'Replaces', by: 'list', face: (v, c, f) => { const o = !blank(v.replaces) && find(f, v.replaces); return o ? [tint('repeat', GREEN), o.label.replace(/^Replaces /, '')] : [K.rnd(App.ico('card'), 'rf-no'), 'None']; } },
    } },
  rates: { lines: ['rate'], own: { rate: { label: 'Rate per year', unit: '%' } },
    hints: { rate: 'Most banks keep the EMI and add months when the rate rises. If yours raised the EMI instead, pick <b>Change the EMI</b> under Bank will: RuPeace works out the new EMI so the loan still ends in the same month.' },
    rounds: ['loan_id', 'from_date', 'effect'], panel: grid(1), wants: (k, v) => (k === 'loan_id' && blank(v.loan_id)) || (k === 'from_date' && !isD(v.from_date)),
    R: {
      loan_id: { tip: 'Loan', by: 'list', face: (v, c, f) => { const o = !blank(v.loan_id) && find(f, v.loan_id), l = o && (App.opt.loans || []).find(x => String(x.id) === String(v.loan_id)); return o ? [App.loanForm.kindPic(l && l.kind), o.label] : [dim('bank'), 'Pick one']; } },
      from_date: { tip: 'From', by: 'date', face: v => dayFace(v.from_date) },
      effect: { tip: 'Bank will', face: v => [tint('repeat', GREEN), v.effect === 'emi' ? 'Change the EMI' : 'Keep the EMI'] },
    } },
  stages: { lines: ['label', 'amount'], rounds: ['due_date', 'released_date'], pass: k => k === 'released_date', wants: (k, v) => k === 'due_date' && !isD(v.due_date),   // released: only once the bank has paid
    hints: { label: 'One payment from the bank to the builder, say for the second floor. Leave <b>Released on</b> at Not yet until the bank has paid it.' },
    R: {
      due_date: { tip: 'Due', by: 'date', face: v => dayFace(v.due_date) },
      released_date: { tip: 'Released on', by: 'date', look: v => v.due_date, face: v => (isD(v.released_date) ? dayFace(v.released_date) : [dim('calendar'), 'Not yet']) },
    } },
  values: { lines: ['value'], rounds: ['place_id', 'date'], wants: (k, v) => (k === 'place_id' && blank(v.place_id)) || (k === 'date' && !isD(v.date)),
    R: {
      place_id: { tip: 'Savings place', by: 'list', face: (v, c, f) => { const o = !blank(v.place_id) && find(f, v.place_id), p = o && (App.opt.savings || []).find(x => String(x.id) === String(v.place_id)); return o ? [tint((p && SAV[p.kind]) || 'piggy', p && p.kind === 'gold' ? '#e0b84f' : GREEN), o.label] : [dim('piggy'), 'Pick one']; } },
      date: { tip: 'Date', by: 'date', face: v => dayFace(v.date) },
    } },
  categories: { bar: 'type', short: { loan: 'Loan' }, lines: ['type', 'name', 'budget', 'active'], keep: ['budget'], rounds: [] },
  people: { bar: 'relation', lines: ['relation', 'name', 'email', 'earns', '_inv', 'active'], keep: ['email'], rounds: [] },
};
const cfg = what => { const F = FORMS[what];
  const rows = (v, shown) => { const cut = F.rows ? F.rows(v) : [F.rounds.length]; return cut.map((n, i) => F.rounds.slice(i ? cut[i - 1] : 0, n).filter(shown)); };
  return { R: F.R, rows, chain: F.rounds, panel: F.panel, pass: F.pass, picked: F.picked, wants: F.wants, num: F.num, clear: F.clear, live: F.live, wrap: true }; };

const fields = (what, list) => {
  if (!on() || !Array.isArray(list) || !FORMS[what]) return list;
  const F = FORMS[what], own = F.own || {}, by = k => list.find(f => f.key === k), plain = (f, o) => { const x = Object.assign({}, f, o); delete x.sec; if (!(F.keep || []).includes(f.key)) delete x.hint; return x; };
  const at = F.lines.includes('active') ? F.lines : F.lines.concat('active');
  const barOf = f => ({ seg: v => blank(v[f.key]) || f.options(v).some(o => String(o.value) === String(v[f.key])),   // a relation typed on the laptop: the chips, which can show it
    options: v => f.options(v).map(o => ({ value: o.value, label: (F.short || {})[o.value] || o.label })) });
  const lines = at.map(by).filter(Boolean).map((f, i) => {
    const x = plain(f, Object.assign(f.key === 'type' ? { seg: true } : f.type === 'money' && !f.required ? { placeholder: '₹0' } : {}, F.bar === f.key ? barOf(f) : null, own[f.key], i && /^(check|custom)$/.test(f.type) ? { cls: 'ln' } : null));
    if ((F.hints || {})[f.key]) x.hint = F.hints[f.key];
    if (f.type === 'custom' && f.hint) x.hint = f.hint;
    return x;
  });
  const quiet = list.filter(f => !at.includes(f.key)).map(f => plain(f, Object.assign({ quiet: true }, F.R && F.R[f.key] && F.R[f.key].by === 'list' ? Rd.listPick(f) : null)));
  if (!F.rounds.length) return lines.concat(quiet);
  return lines.concat({ key: '_rounds', type: 'mount', mount: (host, v, redraw) => Rd.mount(host, v, redraw, cfg(what), quiet) }, quiet);
};
/** the account's picture above its form: smaller, so a card's form fits on one screen */
const head = html => (on() && html ? '<div class="lk-sm">' + html + '</div>' : html);
App.ringForm = { on, fields, cfg, head };
})();
