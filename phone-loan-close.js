/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* Loans: Part-pay, Close loan (Release gold), the closed loan's screen with its After closing list, "Last EMI paid", the
   closed loans folded away, and Call it settled for family money (the owner's pick 2026-12-21, previews/loan-close and
   loan-close2). Feature 'loanclose' (core/features.js); off: none of it shows (the engine still counts a closed loan right).
     App.loanClose.on()                      is it on
     App.loanClose.prep(L)                   before a loan's screen: its After closing ticks (async)
     App.loanClose.buttons(L, s)             a bank loan's screen, under its payment card: Part-pay and Close loan
     App.loanClose.hero(L, s)                a closed bank loan's top card (in place of Principal pending), or ''
     App.loanClose.todo(L, s)                a closed loan's After closing list, or ''
     App.loanClose.settle(L, s)              family money: Call it settled, beside Pay back
     App.loanClose.click(e, L, s, sch)       their taps; true when handled
     App.loanClose.list(loans)               the Loans page: {ask, fold, hide}: "Last EMI paid" cards, the closed fold, ids to leave out
     App.loanClose.listClick(e, loans)       their taps; true when handled
   Closing = the closing payment as a prepayment (the Add sheet's box mode, phone-add.js), then the loan's closed_on and
   its Recurring rows ended that month. The engine (loan-math.js) counts what is above the balance as closing interest
   and charges and clears what our count still had (google/test/loans_close.js). */
(function () {
'use strict';
const App = window.App;
const esc = App.esc;
const on = () => !!(App.features && App.features.on('loanclose'));
const today = () => App.today();
const isGold = L => L.kind === 'gold';                             // gold to release and collect
const noEmi = L => isGold(L) || L.repay === 'bullet';              // any loan with its principal at the end: payments, not EMIs
const byInterest = L => !!L.repay && L.repay !== 'emi';             // interest each month, for now or to the end: no EMI to keep
const closedBy = s => !!(s && s.closed_on);                       // closed through this module (a day saved)
const paidOff = s => !!s && s.status === 'closed' && !s.closed_on;   // ₹0 left by our count, not closed yet: ask once
/* paid in all, as the loan table's In all has it (before the app too, fees and charges in); family: what was given back */
const inAll = s => { const p = s && s.paid_left; return p ? p.paid[0] + p.paid[1] + (Number(p.charges) || 0) : Number(s && (s.given_back != null ? s.given_back : s.paid_total)) || 0; };

/* ---- After closing: each kind's list; ticks kept per loan for the family (setting lclose.<id>) ---- */
const DEBIT = ['debit', L => (noEmi(L) ? 'Stop the auto-debit' : 'Stop the EMI auto-debit'), (L, a) => 'Ask ' + (L.lender || 'the bank') + ' to cancel the mandate' + (a ? ' on ' + a : '')];
const CIBIL = ['cibil', 'Check your credit report', () => 'It should show the loan closed'];
const TODO = {
  home: [DEBIT, ['papers', 'Collect your property papers', () => 'All originals; the bank has 30 days to return them'],
    ['noc', 'Get the No Objection Certificate', () => 'And the final interest certificate for your taxes'],
    ['charge', 'Get the bank’s charge removed', L => (L.lender || 'The bank') + ' clears it from the property records'], CIBIL],
  car: [DEBIT, ['noc', 'Get the No Objection Certificate', L => 'From ' + (L.lender || 'the bank') + ', usually within a few weeks'],
    ['rc', 'Take the bank off the car’s RC', () => 'At the RTO, with the NOC'], CIBIL],
  gold: [['gold', 'Collect your gold', () => 'Check pieces and weight against the pledge receipt before you sign'],
    ['receipt', 'Get the release receipt', () => 'Hand back the pledge card; keep the receipt'],
    ['debit', 'Stop the auto-debit', (L, a) => 'If interest was set to come out of ' + (a || 'your bank')]],
  education: [DEBIT, ['noc', 'Get the No Objection Certificate', () => 'And the final interest certificate for your taxes'],
    ['security', 'Take back what was pledged', () => 'Any papers, FD or policy given as security'], CIBIL],
  other: [DEBIT, ['noc', 'Get the closure letter (NOC)', L => 'From ' + (L.lender || 'the bank')], CIBIL],
};
const listOf = L => (L.kind === 'family' ? [] : TODO[isGold(L) ? 'gold' : L.kind] || TODO.other);
let ticks = {};                                                      // loan id -> Set of done keys
const loadTicks = async id => {
  try { const v = (await App.api.get('/api/settings/lclose.' + id)).value; ticks[id] = new Set(v ? JSON.parse(v) : []); }
  catch (e) { ticks[id] = ticks[id] || new Set(); }
  return ticks[id];
};
const left = L => listOf(L).filter(t => !(ticks[L.id] || new Set()).has(t[0])).length;

/* the account the EMI came out of, for "cancel the mandate on HDFC savings" */
let acctOf = {};
const prep = async (L, sch) => {
  if (!on()) return;
  const r = ((sch && sch.recs) || []).find(x => x.account_id);
  acctOf[L.id] = r ? App.nameOf('accounts', r.account_id) : '';
  await loadTicks(L.id);
};

/* ---- the sheets: Part-pay and Close are the Add sheet, set to this loan ---- */
const catId = async () => {
  const cats = ((App.opt && App.opt.categories) || []).filter(c => c.type === 'loan' && c.active !== 0);
  const c = cats.find(x => /prepay|part.?pay|foreclos/i.test(x.name));
  return c ? c.id : App.ensureCategory('Prepayment', 'loan');
};
const presetOf = async (L, sch) => {
  if (!App.opt) await App.loadOptions();
  const r = ((sch && sch.recs) || []).find(x => x.account_id) || {};
  return { type: 'loan', loan_id: L.id, loan_part: 'prepay', category_id: await catId(), account_id: r.account_id || null,
    method: 'Bank transfer', person_id: L.borrower_id || r.person_id || null, date: today() };
};
const days = (a, b) => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 864e5));
/* interest since the last payment, roughly: what the bank adds to the closing figure */
const sinceLast = (L, s) => {
  const from = s.last_paid || L.start_date; if (!from) return { d: '', amt: 0 };
  const n = Math.min(62, days(from, today()));
  return { d: from, amt: Math.round((s.outstanding || 0) * (Number(s.rate_now) || Number(L.rate) || 0) * n / 36500) };
};
/* what closing early may cost, from the loan's kind and fixed or floating (RBI, 2026: no charge on a floating-rate loan
   taken for yourself; research 2026-12-21, loan-porting-research.md) */
const costNote = L => {
  if (isGold(L)) return '';
  if (L.rate_type === 'floating') return ' A floating-rate loan taken for yourself can’t be charged for closing early (RBI rule).';
  if (L.rate_type === 'fixed') return L.kind === 'personal' || L.kind === 'other' ? ' Fixed-rate loans often carry a closing charge, 2–5% of what is left plus GST; it is in your loan papers.' : ' Fixed-rate loans can carry a closing charge; it is in your loan papers.';
  return ' Floating rate? The bank can’t charge for closing early (RBI rule). Fixed-rate loans may.';
};
const closeSheet = async (L, s, sch) => {
  const { d, amt } = sinceLast(L, s), owed = Math.round((s.outstanding || 0) * 100) / 100;
  const word = isGold(L) ? 'Release ' : 'Close ';
  return App.quickAdd({
    preset: await presetOf(L, sch), amount: Math.round(owed + amt), head: word + L.name, desc: L.name + (isGold(L) ? ' released' : ' closed'),
    box: a => 'Left to pay ' + esc(App.inr(owed)) + (amt > 0 ? ' + interest since ' + esc(App.dm(d)) + ' ≈ ' + esc(App.inr(amt)) : '') + '. ' +
      '<b>Type the figure on the bank’s closure letter</b>: anything over the loan is saved as closing interest and charges.' +
      (a > 0 && a < owed - 0.5 ? ' ' + esc(App.inr(owed - a)) + ' less than our count: the loan closes all the same.' : '') + esc(costNote(L)),
    onSaved: b => { closeIt(L, sch, b.date, word.trim() === 'Release' ? L.name + ' released' : L.name + ' closed'); },
  });
};
/* closed: the day, and its Recurring rows end that month (the engine leaves out rows waiting from then on) */
const closeIt = async (L, sch, date, msg) => {
  try {
    await App.api.put('/api/setup/loans/' + L.id, { closed_on: date });
    const ym = date.slice(0, 7);
    for (const r of ((sch && sch.recs) || []).filter(x => x.active !== 0)) {
      if (r.start_month && r.start_month > ym) await App.api.put('/api/setup/recurring/' + r.id, { active: 0 });
      else if (!r.end_month || r.end_month > ym) await App.api.put('/api/setup/recurring/' + r.id, { end_month: ym });
    }
    await App.loadOptions();                                          // the + asks there whether it is still open (core/phone-have.js)
    App.toast(msg); App.refresh();
  } catch (e) { App.fail(e); }
};
const reopen = async (L, s) => {
  if (!(await App.confirm((noEmi(L) ? 'Its payments are' : 'Its EMI payment is') + ' set up again from today. The closing payment stays; delete it in Activity if it was a mistake.', { title: 'Reopen ' + L.name + '?', okLabel: 'Reopen' }))) return;
  try { await App.api.put('/api/setup/loans/' + L.id, { closed_on: '' }); await App.loadOptions(); App.toast('Reopened'); App.refresh(); setTimeout(() => App.loanPay.check(L.id, null, false), 600); }
  catch (e) { App.fail(e); }
};
const partSheet = async (L, s, sch) => {
  const emi = Math.round(s.emi || 0), io = byInterest(L);
  let t = null;
  return App.quickAdd({
    preset: await presetOf(L, sch), head: 'Part-pay ' + L.name, desc: 'Part-payment',
    box: a => {
      if (!(a > 0)) return io ? 'Money paid on top of the monthly interest. It brings down what is left, so each month’s interest gets smaller.' : 'Money paid on top of the EMI. The EMI stays ' + esc(App.inr(emi)) + ' and the loan ends sooner.';
      if (a >= (s.outstanding || 0) - 0.5) return 'That is all that is left. To close the loan, use <b>' + (isGold(L) ? 'Release gold' : 'Close loan') + '</b>.';
      clearTimeout(t);
      return new Promise(res => { t = setTimeout(() => App.api.get('/api/loans/' + L.id + '/schedule?' + App.qs({ extra: a, extra_once: 1 })).then(x => {
        const w = x && x.whatif; if (!w) return res('');
        if (io) return res((w.months_sooner > 0 && w.loan_free_after ? 'The loan ends about <b>' + App.plural(w.months_sooner, 'month') + ' sooner</b>, in ' + esc(App.month(w.loan_free_after)) + '. '
          : w.loan_free_after ? 'The loan still ends ' + esc(App.month(w.loan_free_after)) + '. ' : '') +
          (L.repay === 'bullet' ? 'The monthly interest and the last payment get smaller' : 'The monthly interest gets smaller') +
          (w.loan_free_after && w.interest_saved > 0.5 ? ', ≈ <b>' + esc(App.inr(Math.round(w.interest_saved))) + ' less interest</b> in all.' : '.'));
        res('The EMI stays ' + esc(App.inr(emi)) + ' and the loan ends sooner: ' + (w.months_sooner > 0 ? 'about <b>' + App.plural(w.months_sooner, 'EMI') + ' fewer</b>' +
          (w.loan_free_after && w.loan_free_before ? ' (last one ' + esc(App.month(w.loan_free_after)) + ' instead of ' + esc(App.month(w.loan_free_before)) + ')' : '') : 'the last EMI is smaller') +
          ', ≈ <b>' + esc(App.inr(Math.round(w.interest_saved))) + ' less interest</b>.');
      }).catch(() => res('')), 350); });
    },
  });
};

/* ---- a loan's screen ---- */
const buttons = (L, s) => (!on() || L.kind === 'family' || closedBy(s) || L.active === 0 || !(s.released > 0) || !(s.outstanding > 0.5) ? '' :
  '<div class="so-acts"><button type="button" class="pss-pill" data-lcpart>' + App.ico('plus') + 'Part-pay</button>' +
  '<button type="button" class="pss-pill" data-lcclose>' + App.ico('check') + (isGold(L) ? 'Release gold' : 'Close loan') + '</button></div>');

const took = (L, s) => {
  const N = Number(s.tenure_months || L.tenure_months) || 0, ym = s.emi_start || (L.start_date ? String(L.start_date).slice(0, 7) : null);
  if (!N || !ym || !s.closed_on) return '—';
  return Math.max(0, Math.min(N, App.mIx(s.closed_on.slice(0, 7)) - App.mIx(ym) + 1)) + '/' + N;
};
const hero = (L, s) => {
  if (!on() || L.kind === 'family' || !closedBy(s)) return '';
  const early = s.paid_to_close > 0.5, word = isGold(L) ? 'release' : 'close';
  const from = acctOf[L.id];
  const saved = Number(s.interest_saved_prepaid) || 0;
  return '<section class="ph-hero"><div class="lbl"><span>' + (early ? 'Paid to ' + word + ' · ' + esc(App.dm(s.closed_on)) : 'Paid off · ' + esc(App.dm(s.closed_on))) + '</span><span>Closed</span></div>' +
    '<div class="big">' + App.money(early ? s.paid_to_close : inAll(s)) + '</div>' +
    '<div class="note">' + esc([App.label(L.kind), L.lender, App.ps.personName(L.borrower_id), early && from ? 'from ' + from : early ? '' : 'paid in all'].filter(Boolean).join(' · ')) + '</div>' +
    '<div class="trio lt"><div>Closed<b>' + esc(s.emis_early > 0 ? (noEmi(L) || byInterest(L) ? App.plural(s.emis_early, 'month') : App.plural(s.emis_early, 'EMI')) + ' early' : s.loan_free_plan ? 'On time' : '—') + '</b></div>' +
    '<div>Took<b>' + esc(took(L, s)) + '</b></div>' +
    (saved > 0.5 ? '<div>Interest saved<b class="pos">' + App.money(saved) + '</b></div>' : '<div>Interest paid<b>' + App.money(s.interest_paid_to_date || 0) + '</b></div>') + '</div></section>';
};
const todo = (L, s) => {
  if (!on() || !closedBy(s)) return '';
  const items = listOf(L); if (!items.length) return '';
  const done = ticks[L.id] || new Set(), a = acctOf[L.id];
  return '<div class="ph-card lc-todo"><div class="hd"><div><h3>After closing</h3></div><small>' + items.filter(t => done.has(t[0])).length + ' of ' + items.length + ' done</small></div>' +
    items.map(([k, t, sub]) => '<button type="button" class="lc-ti' + (done.has(k) ? ' on' : '') + '" data-lctodo="' + k + '" aria-pressed="' + done.has(k) + '"><i aria-hidden="true">' + (done.has(k) ? App.ico('check') : '') + '</i>' +
      '<span><b>' + esc(typeof t === 'function' ? t(L) : t) + '</b><small>' + esc(sub(L, a)) + '</small></span></button>').join('') +
    '<button type="button" class="lc-reopen" data-lcreopen>Not closed? Reopen</button></div>';
};
const settle = (L, s) => (!on() || L.kind !== 'family' || L.active === 0 || closedBy(s) || !(s.outstanding > 0.5) ? '' :
  '<button type="button" class="pss-pill" data-lcsettle>' + App.ico('check') + 'Call it settled</button>');

const click = (e, L, s, sch) => {
  if (!on()) return false;
  if (e.target.closest('[data-lcpart]')) { partSheet(L, s, sch); return true; }
  if (e.target.closest('[data-lcclose]')) { closeSheet(L, s, sch); return true; }
  if (e.target.closest('[data-lcreopen]')) { reopen(L, s); return true; }
  const t = e.target.closest('[data-lctodo]');
  if (t) {
    const set = ticks[L.id] = ticks[L.id] || new Set(), k = t.dataset.lctodo;
    if (set.has(k)) set.delete(k); else set.add(k);
    const box = t.closest('.lc-todo'); if (box) box.outerHTML = todo(L, s);
    App.api.put('/api/settings/lclose.' + L.id, { value: JSON.stringify([...set]) }).catch(ex => App.fail(ex));
    return true;
  }
  if (e.target.closest('[data-lcsettle]')) {
    (async () => {
      if (!(await App.confirm(L.name + ' let the rest go? It closes with ' + App.inr(s.outstanding) + ' marked as let go, not as money you paid.', { title: 'Call it settled?', okLabel: 'Call it settled' }))) return;
      closeIt(L, sch, today(), 'Settled with ' + L.name);
    })();
    return true;
  }
  return false;
};

/* ---- the Loans page: "Last EMI paid" asks once; closed loans fold away under the list ---- */
const list = loans => {
  const out = { ask: '', fold: '', hide: new Set() };
  if (!on()) return out;
  const ask = loans.filter(l => l.kind !== 'family' && l.active !== 0 && paidOff(l));
  const shut = loans.filter(l => l.active !== 0 && (closedBy(l) || (l.kind === 'family' && l.status === 'closed')));
  ask.concat(shut).forEach(l => out.hide.add(l.id));
  out.ask = ask.map(l => '<div class="ph-card ph-stat" data-lcask="' + l.id + '"><div class="hd"><div><h3>' + esc(l.name) + ': last ' + (noEmi(l) ? 'payment' : 'EMI') + ' paid' + (l.last_paid ? ' on ' + esc(App.dm(l.last_paid)) : '') + '</h3>' +
    '<small>₹0 left by our count · anything more with the bank?</small></div><span class="ph-tag good">Paid off</span></div>' +
    '<div class="so-btns"><button type="button" class="pss-pill on" data-lcallpaid>All paid, close it</button><button type="button" class="pss-pill" data-lcmore>Bank wants more</button></div></div>').join('');
  if (shut.length) {
    out.fold = '<details class="pss-hid lc-fold"><summary>Closed loans · ' + shut.length + '</summary><div class="ph-card ph-list">' + shut.map(l => {
      const n = closedBy(l) ? listOf(l).length : 0;
      const sub = (l.kind === 'family' ? 'Settled' : isGold(l) ? 'Released' : l.paid_to_close > 0.5 ? 'Closed' : 'Paid off') + (l.closed_on ? ' ' + App.dm(l.closed_on) : '');
      return '<a class="ph-row" href="#/settings?s=loan&id=' + l.id + '"><span class="ic" style="--h:var(--good)">' + App.ico('check') + '</span><span class="nm"><b>' + esc(l.name) + '</b><span>' + esc(sub) + (n ? ' · <span data-lcleft="' + l.id + '">' + n + ' to-dos</span>' : '') + '</span></span>' +
        '<span class="am"><span class="amt">' + App.money(inAll(l)) + '</span><small>' + (l.kind === 'family' ? 'given back' : 'paid in all') + '</small></span></a>';
    }).join('') + '</div></details>';
    shut.filter(closedBy).forEach(l => loadTicks(l.id).then(() => {   // "3 to-dos left" once the ticks are in
      const el = document.querySelector('[data-lcleft="' + l.id + '"]'); if (!el) return;
      const k = left(l); el.textContent = k ? k + ' to-do' + (k > 1 ? 's' : '') + ' left' : 'all done';
    }));
  }
  return out;
};
const listClick = (e, loans) => {
  if (!on()) return false;
  const c = e.target.closest('[data-lcask]'); if (!c) return false;
  const l = loans.find(x => String(x.id) === c.dataset.lcask); if (!l) return true;
  (async () => {
    try {
      const [st, sch] = await Promise.all([App.api.get('/api/setup/loans'), App.api.get('/api/loans/' + l.id + '/schedule')]);
      const L = ((st && st.rows) || []).find(x => x.id === l.id); if (!L) return;
      if (e.target.closest('[data-lcallpaid]')) { await closeIt(L, sch, l.last_paid || today(), L.name + ' closed'); location.hash = '#/settings?s=loan&id=' + L.id; return; }
      if (e.target.closest('[data-lcmore]')) closeSheet(L, sch.summary || {}, sch);
    } catch (ex) { App.fail(ex); }
  })();
  return true;
};

App.loanClose = { on, prep, buttons, hero, todo, settle, click, list, listClick };
})();
