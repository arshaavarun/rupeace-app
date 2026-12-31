/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: Bank messages, wallets (p106): money into a wallet, a wallet's own texts, adding a wallet, its balance.
   Part of Bank messages (phone-sms.js and phone-sms-*.js share M = App.pm). */
(function () {
  const M = App.pm;
  const { esc, smsUpdate, ls, acct, pkey, NOTEXT, wcount, learnt, pushContext } = M;

  /* ---------- p106 wallets: money into a wallet, a wallet's own texts, adding a wallet, its balance ----------
     The phone's reader sorts each bank debit by its payee (a top-up, a shop paid through a wallet company, a person,
     or only the brand) and pairs a bank debit with the wallet's own "added" text on the same phone: one top-up. Whose
     wallet: this phone's person's, unless the wallet's text came to another family member's phone (wt.<person id>,
     amount, time and wallet only). Never remembered by brand: two people may have the same wallet. */
  const WRE = { PhonePe: /\bphone ?pe\b/i, 'Amazon Pay': /\bamazon ?pay\b/i, MobiKwik: /\bmobi ?kwik\b/i, Freecharge: /\bfree ?charge\b/i, PayZapp: /\bpay ?zapp\b/i,
    Paytm: /\bpaytm\b/i, Pluxee: /\b(pluxee|sodexo)\b/i, 'Ola Money': /\bola ?money\b/i, 'Airtel Money': /\bairtel\b/i, JioMoney: /\bjio ?money\b/i,
    'Zomato Money': /\bzomato\b/i, 'Swiggy Money': /\bswiggy\b/i, FamApp: /\bfam ?(app|x|pay)\b/i, CRED: /\bcred\b/i, FASTag: /\bfas ?tag\b/i };
  const wName = it => it.wallet || 'wallet';
  const wRe = n => WRE[n] || new RegExp(String(n || '').replace(/[^a-z0-9 ]/gi, ''), 'i');
  const walletsOf = n => (App.opt.accounts || []).filter(a => a.kind === 'wallet' && a.active !== 0 && wRe(n).test(a.name + ' ' + (a.provider || '')));
  const mine = a => { const me = App.me(); return !a.owner_id || (me && Number(a.owner_id) === me.id); };
  const whoseW = a => (mine(a) ? 'Mine' : App.nameOf('people', a.owner_id) + '’s ' + (a.provider || a.name));
  const isW = it => /^(load|brand|wcredit|wspend|wback)$/.test(it.wkind || '');
  /* the balance a wallet had before the text (the account's opening balance, on the text's day) */
  const openingOf = it => {
    const b = it.wbal != null ? Number(it.wbal) : it.bal != null && /^(wspend|wcredit|wback)$/.test(it.wkind) ? Number(it.bal) : null;
    if (b == null || isNaN(b)) return null;
    return Math.max(0, Math.round((it.wkind === 'wspend' ? b + Number(it.amount) : b - Number(it.amount)) * 100) / 100);
  };
  const upd = it => { try { smsUpdate(JSON.stringify(it)); } catch (e) { /* older app */ } M.ctxSent = ''; pushContext(); };
  /* into this wallet: a move of money, not a spend */
  const toWallet = (it, a) => {
    if (it.wkind === 'wspend' || it.wkind === 'wback') { it.account_id = a.id; if (it.flag === 'newwallet' || it.flag === 'wpick') it.flag = null; return upd(it); }
    it.type = 'transfer'; it.to_account_id = a.id; if (it.wkind !== 'wcredit') it.wkind = 'load';
    it.category_id = null; it.cat = '→ ' + a.name; it.wfam = null;
    it.flag = it.wkind === 'wcredit' && !it.account_id ? 'from' : null;
    upd(it);
  };
  /* not a wallet top-up after all: a spend (or money to someone) with a category to pick */
  const asSpend = it => {
    it.type = 'expense'; it.to_account_id = null; it.wkind = 'shop'; it.cat = ''; it.flag = null; it.wfam = null;
    const R = learnt()[pkey(it.payee)], fb = App.catFallback('expense');
    it.category_id = R && R.d && R.d[0] === 'expense' ? R.d[1] : fb ? fb.id : null;
    upd(it);
  };
  /* Add wallet: the usual account form, filled in; the opening balance from the wallet's own text */
  const addWallet = (it, owner, after, sheet) => {
    if (!App.newAccount) return App.toast('Add it in Account › Accounts and cards', 'info');
    const n = wName(it), me = App.me(), b = (App.BANKS || []).find(x => x.kind === 'wallet' && wRe(n).test(x.name));
    const ob = openingOf(it), pre = { kind: 'wallet', name: n === 'wallet' ? 'Wallet' : n, provider: b ? b.name : n === 'wallet' ? '' : n, owner_id: owner || (me ? me.id : null), opening_date: it.date };
    if (ob != null) pre.opening_balance = ob;
    if (sheet) sheet.close2();
    setTimeout(() => M.tie(it, App.newAccount(pre, row => { if (row && row.id) { toWallet(it, row); App.toast((row.name || n) + ' added. The ' + M.word(it) + ' now goes into it.'); } if (after) after(); })), sheet ? 230 : 0);
  };
  /* which wallet, when the family has more than one of this brand (or none is this person's) */
  const pickWallet = (it, after) => {
    const ws = walletsOf(wName(it));
    const d = App.bsheet({ title: 'Whose ' + wName(it) + '?', cls: 'qa sm-pick', focus: false, body:
      '<div class="ph-card ph-list">' + ws.map(a => '<button type="button" class="ph-row" data-wto="' + a.id + '"><span class="ic" style="--h:#2b8a9a">' + App.ico('wallet') + '</span><span class="nm"><b>' + esc(whoseW(a)) + '</b><span>' + esc(a.name) + '</span></span></button>').join('') +
      '<button type="button" class="ph-row" data-wspend><span class="ic" style="--h:#dd7272">' + App.ico('people') + '</span><span class="nm"><b>Someone else</b><span>A payment to them, not a top-up</span></span></button></div>' });
    M.tie(it, d);
    d.addEventListener('click', e => {
      const w = e.target.closest('[data-wto]'), s = e.target.closest('[data-wspend]'); if (!w && !s) return;
      if (w) toWallet(it, acct(w.dataset.wto)); else asSpend(it);
      d.close2(); if (after) setTimeout(after, 220);
    });
  };
  /* the wallet's "added" text that came to another family member's phone: amount and time only, kept 3 days */
  let WT = {}, wtAt = 0, wtSent = '';
  const wtMine = () => M.Q.filter(x => (x.wkind === 'wcredit' || (x.wkind === 'load' && x.paired)) && Date.now() - x.ts < 3 * 864e5).map(x => [Number(x.ts), Number(x.amount), x.wallet || '']).slice(0, 30);
  const wtSync = async () => {
    const me = App.me(); if (!me || !(me.id > 0)) return;
    const v = wtMine(), t = JSON.stringify(v);
    if (t !== wtSent && (v.length || wtSent)) { try { await App.api.put('/api/settings/wt.' + me.id, { value: v }); wtSent = t; } catch (e) { /* next time */ } }
    if (Date.now() - wtAt < 5 * 60e3) return;
    const out = {};
    for (const p of (App.opt.people || []).filter(p => p.id > 0 && p.id !== me.id && p.active !== 0)) {
      try { const r = (await App.api.get('/api/settings/wt.' + p.id)).value; if (Array.isArray(r)) out[p.id] = r; } catch (e) { /* not there */ }
    }
    WT = out; wtAt = Date.now();
  };
  const famTopup = it => {
    if (it.paired || !/^(load|brand)$/.test(it.wkind || '')) return 0;
    for (const [pid, l] of Object.entries(WT)) if (l.some(([ts, am, w]) => Math.abs(am - it.amount) < 0.01 && Math.abs(ts - it.ts) < 2 * 3600e3 && (!it.wallet || !w || wRe(it.wallet).test(w)))) return Number(pid);
    return 0;
  };
  /* the balance check: the wallet's own text says what is left; RuPeace has more: some payments sent no text */
  const loadBals = async () => { try { const t = App.today(), r = await App.api.get('/api/ledger?' + App.qs({ from: t, to: t })); M.BALS = r.balances || []; M.balsAt = Date.now(); } catch (e) { M.BALS = M.BALS || []; } return M.BALS; };
  const balOn = () => !!(App.features && App.features.on('textbal'));   // core/features.js 'textbal': a text's balance is kept, shown only when on
  const chkOn = () => !!(App.features && App.features.on('walletcheck'));   // core/features.js 'walletcheck': the wallet balance check
  const balChecks = () => {
    if (!M.BALS || !chkOn()) return [];
    const seen = ls.get('rp.sms.wbalSeen', {}), out = [];
    (App.opt.accounts || []).filter(a => a.kind === 'wallet' && a.active !== 0).forEach(a => {
      const on = x => Number(x.account_id) === a.id || (Number(x.to_account_id) === a.id && x.type === 'transfer');
      if (M.Q.some(x => x.state === 'new' && on(x))) return;               // a text still waiting would change it
      const hit = M.Q.filter(x => x.state === 'done' && on(x) && (x.wkind === 'wspend' || x.wkind === 'wback' || x.wkind === 'wcredit' || x.paired) && (x.wbal != null || x.bal != null) && Date.now() - x.ts < 10 * 864e5).sort((x, y) => y.ts - x.ts)[0];
      if (!hit || seen[a.id] === hit.key) return;
      const said = Number(hit.wbal != null ? hit.wbal : hit.bal), b = M.BALS.find(x => x.id === a.id), has = b ? Number(b.balance) : null;
      if (has == null || isNaN(said)) return;
      const gap = Math.round((has - said) * 100) / 100;
      if (gap > 0.99 && gap <= has) out.push({ a, said, has, gap, key: hit.key });
    });
    return out;
  };
  /* a wallet text that needs an answer before it can be added */
  const wNoAcct = it => !acct(/^(wspend|wback)$/.test(it.wkind) ? it.account_id : it.to_account_id);
  const wAsk = it => {
    if (!isW(it)) return '';
    const n = wName(it), ws = walletsOf(n), to = acct(it.to_account_id);
    if (famTopup(it)) return 'fam';
    if (it.flag === 'newwallet' || (!ws.length && it.wkind !== 'brand' && wNoAcct(it))) return 'new';
    if (it.flag === 'wpick') return 'pick';
    if (it.wkind === 'load' && to && NOTEXT.test(to.name + ' ' + (to.provider || '')) && !wcount()[to.id]) return 'once';
    if (it.wkind === 'wcredit' && !it.account_id) return 'from';
    return '';
  };
  const smallCat = () => (App.opt.categories || []).find(c => c.type === 'expense' && c.active !== 0 && /small spend/i.test(c.name)) || App.catFallback('expense');


  Object.assign(M, { addWallet, asSpend, balChecks, balOn, chkOn, famTopup, isW, loadBals, mine, pickWallet, smallCat,
    toWallet, wAsk, wName, walletsOf, wtSync });
})();
