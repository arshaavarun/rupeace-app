/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — the made-up family of demo mode (demo-seal.js says what demo mode is). Every name, amount and number here is
   invented. All dates are counted from today, so the demo looks current whenever it is opened, and the amounts come from
   one fixed row of "random" numbers, so it is the same family each time.
     RPDemoData.tables(today)       the family's data, in the shape of a RuPeace export (POST /api/import)
     RPDemoData.texts(today, now)   three bank texts waiting for a tap (core/phone-sms.js)
     RPDemoData.lock(), .family     what the Security page and the Account page show */
(function (root) {
'use strict';
const pad = n => String(n).padStart(2, '0');
const mi = d => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7)) - 1;
const ym = i => Math.floor(i / 12) + '-' + pad(i % 12 + 1);
const dim = i => new Date(Date.UTC(Math.floor(i / 12), i % 12 + 1, 0)).getUTCDate();
const on = (i, d) => ym(i) + '-' + pad(Math.min(d, dim(i)));
const plus = (day, n) => new Date(Date.parse(day + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const r2 = v => Math.round(v * 100) / 100;
const emiOf = (p, rate, n) => { const r = rate / 1200, k = Math.pow(1 + r, n); return Math.round(p * r * k / (k - 1)); };
/** what is still owed after k payments */
const leftOf = (p, rate, emi, k) => { let b = p; for (let i = 0; i < k; i++) b = b + b * rate / 1200 - emi; return Math.round(b); };

const FAMILY = { id: 'demo-family-made-up-0000000000', name: 'Demo family', email: 'arjun@example.com', gname: 'Arjun' };
const BACK = 6;                                                      // whole months before this one

function tables(today) {
  let seed = 20261225; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const cur = mi(today), S = cur - BACK, open = on(S, 1), pick = l => l[Math.floor(rnd() * l.length)], amt = (a, b, step) => Math.round((a + rnd() * (b - a)) / (step || 1)) * (step || 1);
  const T = { people: [], accounts: [], debit_cards: [], categories: [], loans: [], loan_stages: [], loan_rates: [], savings_places: [], savings_values: [], entries: [], recurring: [], planned_items: [], events: [], settings: [] };
  const add = (t, o) => { const id = T[t].length + 1; T[t].push(Object.assign({ id }, o)); return id; };

  /* ---------- people, accounts, categories ---------- */
  const joined = plus(open, -20);
  const me = add('people', { name: 'Arjun', relation: 'Self', earns: 1, active: 1, sort: 1, email: FAMILY.email, joined });
  const wife = add('people', { name: 'Meera', relation: 'Spouse', earns: 1, active: 1, sort: 2, email: 'meera@example.com', joined });
  const kid = add('people', { name: 'Kavya', relation: 'Child', earns: 0, active: 1, sort: 3 });
  const mum = add('people', { name: 'Lakshmi', relation: 'Parent', earns: 0, active: 1, sort: 4 });
  const acc = o => add('accounts', Object.assign({ active: 1, opening_date: open, opening_balance: 0, sort: T.accounts.length + 1 }, o));
  const bank = acc({ name: 'HDFC Savings', kind: 'bank', provider: 'HDFC Bank', owner_id: me, last4: '4821', opening_balance: 142000 });
  const salary = acc({ name: 'SBI Salary', kind: 'bank', provider: 'SBI', owner_id: wife, last4: '7306', opening_balance: 96000 });
  const card = acc({ name: 'HDFC Millennia', kind: 'card', provider: 'HDFC Bank', owner_id: me, last4: '6027', credit_limit: 300000, statement_day: 14, due_day: 3, network: 'mc' });
  const card2 = acc({ name: 'ICICI Amazon Pay', kind: 'card', provider: 'ICICI Bank', owner_id: wife, last4: '9145', credit_limit: 200000, statement_day: 18, due_day: 6, network: 'visa' });
  const cash = acc({ name: 'Cash', kind: 'cash', opening_balance: 6500 });
  const wallet = acc({ name: 'Paytm', kind: 'wallet', provider: 'Paytm', owner_id: me, opening_balance: 1240 });
  const dcard = add('debit_cards', { account_id: bank, last4: '3390', person_id: me, old: 0 });
  const C = {}, cat = (name, type, budget) => { C[name] = add('categories', { name, type, budget: budget || 0, active: 1, sort: T.categories.length + 1 }); };
  [['Groceries', 16000], ['Milk & dairy', 3000], ['Food', 9000], ['Fuel', 6000], ['Cab & auto', 2500], ['Electricity', 3000], ['Internet', 1200], ['Phone', 1300], ['Society maintenance', 3500], ['House help', 4500], ['School fees', 9500],
    ['Kids', 5000], ['Medical', 3000], ['Medicines', 2000], ['Insurance', 0], ['Shopping', 8000], ['Clothing', 4000], ['Personal care', 2000], ['Entertainment', 3000], ['Subscriptions', 1500], ['Car maintenance', 2000], ['Travel', 0],
    ['Gifts & festivals', 0], ['Miscellaneous', 2000]].forEach(c => cat(c[0], 'expense', c[1]));
  ['Salary', 'Freelance', 'Interest', 'Refunds & cashback', 'Gifts received', 'Other income'].forEach(n => cat(n, 'income'));
  ['SIP', 'PPF', 'Recurring deposit', 'Fixed deposit', 'Gold'].forEach(n => cat(n, 'savings'));
  ['EMI', 'Loan'].forEach(n => cat(n, 'loan'));

  /* ---------- loans: a home and a car on EMI, and money from a brother ---------- */
  const EH = emiOf(4200000, 8.4, 240), EC = emiOf(650000, 9.1, 60);
  const homeAgo = 31, carAgo = 23;                                   // payments made before the app
  const home = add('loans', { name: 'Home loan', kind: 'home', lender: 'SBI', borrower_id: me, principal: 4200000, rate: 8.4, tenure_months: 240, start_date: on(S - homeAgo - 1, 5), emi_start: ym(S - homeAgo), emi_day: 5, emi_amount: EH, disbursal: 'full',
    prepay_plan: 'none', repay: 'emi', active: 1, rate_type: 'floating', track_from: open, track_balance: leftOf(4200000, 8.4, EH, homeAgo) });
  const car = add('loans', { name: 'Car loan', kind: 'car', lender: 'HDFC Bank', borrower_id: wife, principal: 650000, rate: 9.1, tenure_months: 60, start_date: on(S - carAgo - 1, 10), emi_start: ym(S - carAgo), emi_day: 10, emi_amount: EC, disbursal: 'full',
    prepay_plan: 'none', repay: 'emi', active: 1, rate_type: 'fixed', track_from: open, track_balance: leftOf(650000, 9.1, EC, carAgo) });
  const fam = add('loans', { name: 'Vikram', kind: 'family', lender: 'family', borrower_id: me, principal: 150000, rate: 0, tenure_months: 0, start_date: on(S, 4), emi_day: 8, disbursal: 'full', prepay_plan: 'none', active: 1, give_back: 'monthly', pay_monthly: 10000,
    account_id: bank, given_before: 0 });

  /* ---------- savings ---------- */
  const place = o => add('savings_places', Object.assign({ active: 1, opening_date: open, monthly_target: 0 }, o));
  const sip = place({ name: 'Flexi cap fund', kind: 'mutual_fund', provider: 'Groww', owner_id: me, opening_value: 340000, monthly_target: 15000 });
  const ppf = place({ name: 'PPF', kind: 'ppf', provider: 'SBI', owner_id: wife, opening_value: 420000, monthly_target: 5000 });
  const epf = place({ name: 'EPF', kind: 'epf', owner_id: me, opening_value: 610000 });
  const rd = place({ name: 'School trip RD', kind: 'rd', provider: 'HDFC Bank', owner_id: wife, opening_value: 0, monthly_target: 4000, maturity_date: on(cur + 6, 12) });
  const fd = place({ name: 'Emergency FD', kind: 'fd', provider: 'SBI', owner_id: me, opening_value: 200000, opening_date: on(S - 6, 12), maturity_date: on(cur + 4, 12) });
  const gold = place({ name: 'Gold coins', kind: 'gold', owner_id: mum, opening_value: 210000 });
  const worth = (p, i, v) => add('savings_values', { place_id: p, date: on(i, 28) < today ? on(i, 28) : today, value: v, note: '' });
  worth(sip, S + 2, 398600); worth(sip, cur - 1, 451300); worth(gold, S + 3, 226500); worth(gold, cur - 1, 243000); worth(epf, cur - 1, 688400); worth(fd, cur - 1, 212400);

  /* ---------- what comes every month ---------- */
  const rec = o => add('recurring', Object.assign({ frequency: 'monthly', start_month: ym(S), active: 1 }, o));
  const R = [
    { name: 'Salary', type: 'income', category_id: C.Salary, amount: 104000, person_id: me, account_id: bank, day: 1, method: 'Bank transfer' },
    { name: 'Salary', type: 'income', category_id: C.Salary, amount: 71000, person_id: wife, account_id: salary, day: 1, method: 'Bank transfer' },
    { name: 'Home loan EMI', type: 'loan', category_id: C.EMI, amount: EH, person_id: me, account_id: bank, loan_id: home, loan_part: 'emi', day: 5, method: 'Auto-debit' },
    { name: 'House help', type: 'expense', category_id: C['House help'], amount: 4500, person_id: wife, account_id: cash, day: 5, method: 'Cash' },
    { name: 'Society maintenance', type: 'expense', category_id: C['Society maintenance'], amount: 3400, person_id: me, account_id: bank, day: 7, method: 'UPI' },
    { name: 'SIP', type: 'savings', category_id: C.SIP, amount: 15000, person_id: me, account_id: bank, savings_id: sip, day: 7, method: 'Auto-debit' },
    { name: 'Back to Vikram', type: 'loan', category_id: C.Loan, amount: 10000, person_id: me, account_id: bank, loan_id: fam, loan_part: 'emi', day: 8, method: 'UPI', start_month: ym(S + 1) },
    { name: 'Car loan EMI', type: 'loan', category_id: C.EMI, amount: EC, person_id: wife, account_id: salary, loan_id: car, loan_part: 'emi', day: 10, method: 'Auto-debit' },
    { name: 'School fees', type: 'expense', category_id: C['School fees'], amount: 9500, person_id: wife, account_id: salary, day: 10, method: 'UPI', for_id: kid },
    { name: 'RD', type: 'savings', category_id: C['Recurring deposit'], amount: 4000, person_id: wife, account_id: salary, savings_id: rd, day: 12, method: 'Auto-debit' },
    { name: 'Broadband', type: 'expense', category_id: C.Internet, amount: 1062, person_id: me, account_id: card, day: 13, method: 'Credit card' },
    { name: 'PPF', type: 'savings', category_id: C.PPF, amount: 5000, person_id: wife, account_id: salary, savings_id: ppf, day: 15, method: 'Bank transfer' },
    { name: 'Mobile plans', type: 'expense', category_id: C.Phone, amount: 1197, person_id: me, account_id: bank, day: 17, method: 'UPI' },
    { name: 'Netflix', type: 'expense', category_id: C.Subscriptions, amount: 649, person_id: wife, account_id: card2, day: 19, method: 'Credit card' },
    { name: 'Electricity', type: 'expense', category_id: C.Electricity, amount: 2350, person_id: me, account_id: bank, day: 21, method: 'UPI' },
    { name: 'Dance class', type: 'expense', category_id: C.Kids, amount: 1800, person_id: wife, account_id: salary, day: 27, method: 'UPI', for_id: kid },
    { name: 'Milk', type: 'expense', category_id: C['Milk & dairy'], amount: 2480, person_id: wife, account_id: salary, day: 28, method: 'UPI' },
    { name: 'Car insurance', type: 'expense', category_id: C.Insurance, amount: 14800, person_id: wife, account_id: card2, day: 16, method: 'Credit card', frequency: 'yearly', start_month: ym(cur + 2) },
  ].map(o => Object.assign({ id: rec(o) }, o));

  /* ---------- the entries ---------- */
  const E = [], put = o => { if (o.date <= today) E.push(Object.assign({ status: 'done', source: 'manual', method: 'UPI', note: '', created_at: o.date + ' 20:15:00' }, o)); return o; };
  const n0 = id => R.find(r => r.id === id), counts = { [home]: homeAgo, [car]: carAgo, [fam]: 0 };
  for (let i = S; i <= cur; i++) R.forEach(r => {
    if (r.frequency === 'yearly' || i < mi(r.start_month || ym(S)) || on(i, r.day) > today) return;
    let desc = r.name; if (r.loan_id) { counts[r.loan_id] += 1; if (r.loan_id !== fam) desc = r.name + ' ' + counts[r.loan_id] + '/' + (r.loan_id === home ? 240 : 60); }
    put({ date: on(i, r.day), type: r.type, category_id: r.category_id, description: desc, amount: r.name === 'Electricity' ? amt(1900, 2900, 10) : r.amount, person_id: r.person_id, account_id: r.account_id, method: r.method, for_id: r.for_id || null,
      loan_id: r.loan_id || null, loan_part: r.loan_part || '', savings_id: r.savings_id || null, source: 'recurring', source_ref: 'rec:' + n0(r.id).id + ':' + ym(i) });
  });
  const spend = (date, c, description, amount, account_id, o) => put(Object.assign({ date, type: 'expense', category_id: C[c], description, amount, account_id, person_id: account_id === salary || account_id === card2 ? wife : me,
    method: account_id === card || account_id === card2 ? 'Credit card' : account_id === cash ? 'Cash' : 'UPI' }, o || {}));
  const WEEK = [['Groceries', ['DMart', 'BigBasket', 'More Supermarket', 'Reliance Fresh'], 1100, 3400, [card, salary, card2]], ['Groceries', ['Vegetables', 'Fruits'], 180, 520, [cash, wallet]], ['Food', ['Swiggy', 'Zomato', 'Saravana Bhavan', 'Udupi Cafe'], 260, 980, [card, card2]],
    ['Fuel', ['Indian Oil', 'HP Petrol'], 900, 1600, [card]]];
  const MONTH = [['Medicines', ['Apollo Pharmacy', 'MedPlus'], 320, 980, [salary], mum], ['Shopping', ['Amazon', 'Flipkart'], 900, 3800, [card2]], ['Personal care', ['Salon'], 450, 1200, [bank]], ['Entertainment', ['PVR Cinemas', 'BookMyShow'], 640, 1500, [card]],
    ['Cab & auto', ['Uber', 'Ola'], 160, 420, [wallet]], ['Cab & auto', ['Metro card'], 200, 500, [bank]], ['Kids', ['Toy shop', 'Story books'], 350, 1100, [card2], kid], ['Clothing', ['Myntra', 'Max Fashion'], 1100, 3200, [card2]], ['Miscellaneous', ['Key maker', 'Courier', 'Plumber'], 150, 700, [cash]]];
  for (let i = S; i <= cur; i++) {
    for (let w = 0; w < 4; w++) WEEK.forEach((x, k) => { spend(on(i, 2 + w * 7 + (k * 2 + Math.floor(rnd() * 2)) % 7), x[0], pick(x[1]), amt(x[2], x[3], 5), pick(x[4])); });
    MONTH.forEach((x, k) => { spend(on(i, 3 + (k * 3 + Math.floor(rnd() * 3)) % 26), x[0], pick(x[1]), amt(x[2], x[3], 5), pick(x[4]), x[5] ? { for_id: x[5] } : {}); });
    put({ date: on(i, 2), type: 'transfer', category_id: null, description: 'ATM', amount: 6000, account_id: bank, to_account_id: cash, person_id: me, method: 'Debit card', card_id: dcard });
    put({ date: on(i, 4), type: 'transfer', category_id: null, description: 'Paytm top-up', amount: 1500, account_id: bank, to_account_id: wallet, person_id: me });
    if ((i - S) % 2 === 1) put({ date: on(i, 20), type: 'income', category_id: C.Freelance, description: 'Design work', amount: 22000, account_id: bank, person_id: me, method: 'Bank transfer' });
    if ((i - S) % 3 === 2) put({ date: on(i, 24), type: 'income', category_id: C.Interest, description: 'Savings interest', amount: 1130, account_id: salary, person_id: wife, method: 'Bank transfer' });
  }
  spend(on(S + 2, 18), 'Medical', 'Dr. Rao, eye check', 1850, salary, { for_id: mum });
  spend(on(cur - 1, 22), 'Car maintenance', 'Car service', 6400, card);
  spend(on(cur - 2, 9), 'Gifts & festivals', 'Wedding gift', 5100, bank);

  /* ---------- events: a trip going on, a birthday coming, a festival that is over ---------- */
  const trip = add('events', { name: 'Goa trip', start_date: plus(today, -3), end_date: plus(today, 2), budget: 45000, kind: 'vacation', note: '', shared: JSON.stringify({ on: true, us: 3, p: [{ k: 'a', n: 'Rahul', s: 2 }], done: [] }), closed: '' });
  const bday = add('events', { name: 'Kavya’s birthday', start_date: plus(today, 24), end_date: plus(today, 24), budget: 15000, kind: 'birthday', note: '', for_id: kid, shared: '', closed: '' });
  const fest = add('events', { name: 'Diwali', start_date: plus(today, -52), end_date: plus(today, -46), budget: 20000, kind: 'festival', note: '', shared: '', closed: plus(today, -44) });
  const split = (n, what, c, t, a) => { const w = { us: 3, a: 2 };
    const o = spend(plus(today, -n), c, what, t, a, { event_id: trip, split: JSON.stringify({ by: 'us', t, w }), _k: what });
    put({ date: o.date, type: 'expense', category_id: o.category_id, description: what, amount: -r2(t * 2 / 5), account_id: null, person_id: o.person_id, method: o.method, event_id: trip, split: '{"k":"o"}', _of: what }); };
  split(3, 'Beach resort', 'Travel', 16500, card); split(2, 'Seafood dinner', 'Food', 3850, card2); split(1, 'Boat ride', 'Entertainment', 3000, card);
  spend(plus(today, -3), 'Fuel', 'Petrol for the trip', 2600, card, { event_id: trip }); spend(plus(today, -1), 'Shopping', 'Cashews and gifts', 1450, card2, { event_id: trip });
  [['Gifts & festivals', 'Sweets', 3200, bank], ['Clothing', 'New clothes', 8900, card2], ['Gifts & festivals', 'Crackers and lights', 2400, card], ['Gifts & festivals', 'Gifts for family', 3700, bank]].forEach((x, k) => spend(plus(today, -52 + k), x[0], x[1], x[2], x[3], { event_id: fest }));
  const back = spend(plus(today, -12), 'Shopping', 'Mixer grinder', 3499, card2, { _k: 'mixer' });
  put({ date: plus(today, -7), type: 'expense', category_id: back.category_id, description: 'Mixer grinder', amount: -3499, account_id: card2, person_id: wife, method: 'Credit card', _of: 'mixer' });

  /* ---------- Bombs: what is coming once ---------- */
  const bomb = o => add('planned_items', Object.assign({ person_id: null, note: '', day: 15, event_id: null }, o));
  const done = bomb({ month: ym(cur - 1), type: 'expense', category_id: C['Car maintenance'], description: 'New tyres', amount: 12500, day: 18 });
  spend(on(cur - 1, 18), 'Car maintenance', 'New tyres', 12800, bank, { source: 'recurring', source_ref: 'one:' + done });
  bomb({ month: plus(today, 24).slice(0, 7), type: 'expense', category_id: C['Gifts & festivals'], description: 'Birthday hall', amount: 9000, day: Number(plus(today, 24).slice(8)), event_id: bday });
  bomb({ month: ym(cur + 2), type: 'expense', category_id: C.Medical, description: 'Health check for all', amount: 11000, day: 10 });
  bomb({ month: ym(cur + 3), type: 'income', category_id: C['Other income'], description: 'Yearly bonus', amount: 140000, day: 28 });
  bomb({ month: ym(cur + 5), type: 'expense', category_id: C['School fees'], description: 'New school year', amount: 65000, day: 5 });
  bomb({ month: ym(cur + 7), type: 'expense', category_id: C.Travel, description: 'Family holiday', amount: 80000, day: 20 });

  /* ---------- card bills: each statement paid in full on its due day ---------- */
  [[card, bank, me], [card2, salary, wife]].forEach(([c, from, who]) => {
    const a = T.accounts[c - 1];
    for (let i = S; i < cur; i++) {
      const till = on(i, a.statement_day), pay = on(i + 1, a.due_day);
      const owed = r2(E.filter(e => e.date <= till && e.account_id === c).reduce((s, e) => s + e.amount, 0) - E.filter(e => e.date <= till && e.to_account_id === c).reduce((s, e) => s + e.amount, 0));
      if (owed > 0) put({ date: pay, type: 'transfer', category_id: null, description: 'Card bill', amount: owed, account_id: from, to_account_id: c, person_id: who, method: 'Bank transfer' });
    }
  });
  E.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const byK = {}; E.forEach((e, k) => { if (e._k) byK[e._k] = k + 1; });
  E.forEach(e => { if (e._of) e.refund_of = byK[e._of]; delete e._k; delete e._of; add('entries', e); });
  T.settings = [{ key: 'cats_ready', value: 3 }, { key: 'events', value: { v: 1, def: { [me]: trip }, asked: { [me]: [trip], [wife]: [trip] } } }]
    .concat([bank, salary, cash, wallet].map(id => ({ key: 'co.' + id, value: { ym: ym(cur - 1), s: 'm' } })));
  return T;
}

/** bank texts waiting on the phone */
function texts(today, now) {
  const T = tables(today), acct = n => T.accounts.find(a => a.name === n), cat = n => T.categories.find(c => c.name === n);
  const h = acct('HDFC Savings'), c = acct('HDFC Millennia'), s = acct('SBI Salary');
  const t = (n, o) => Object.assign({ key: 'demo:' + n, ts: now - n * 27 * 6e4, date: today, sender: 'AD-HDFCBK', core: 'HDFCBK', dir: 'out', state: 'new', via: 'learn' }, o);
  return [
    t(1, { body: 'Rs.480.00 spent on your card XX6027 at SWIGGY', amount: 480, last4: c.last4, card: true, payee: 'Swiggy', type: 'expense', account_id: c.id, category_id: cat('Food').id, cat: 'Food' }),
    t(2, { body: 'Rs.250.00 debited from A/c XX4821 to VPA auto@upi. UPI Ref 500000000001', amount: 250, last4: h.last4, payee: 'Auto', type: 'expense', account_id: h.id, category_id: cat('Cab & auto').id, cat: 'Cab & auto' }),
    t(3, { sender: 'AD-SBIINB', core: 'SBIINB', body: 'Rs.1,340.00 debited from A/c XX7306 to VPA bigbasket@upi. UPI Ref 500000000002', amount: 1340, last4: s.last4, payee: 'BigBasket', type: 'expense', account_id: s.id, category_id: cat('Groceries').id, cat: 'Groceries' }),
  ];
}

/** the family's lock, as the Security page asks for it (drive.js lockState) */
const lock = () => ({ locked: true, kid: 'demo', at: new Date(Date.now() - 90 * 864e5).toISOString(), owner: true, owner_name: 'Arjun', able: true, appdata: true, ready: true, old: null,
  people: [{ email: FAMILY.email, name: 'Arjun', ready: true }, { email: 'meera@example.com', name: 'Meera', ready: true }],
  phones: [{ device: 'demo-1', email: FAMILY.email, name: 'Arjun', in: true, me: true, since: '' }, { device: 'demo-2', email: 'meera@example.com', name: 'Meera', in: true, me: false, since: '' }] });

const api = { tables, texts, lock, family: FAMILY };
root.RPDemoData = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
