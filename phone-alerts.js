/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — Transaction alerts (feature 'alerts'; Account › This phone › Transaction alerts, owner's pick of 28 Dec 2026,
   previews/look-and-get-it/transaction-alerts-one-card-2.png): one page for every place a payment is read from, and for each
   of the person's own banks and wallets which of them to use.
     card 1   a switch for each source (Texts; more can plug in)
     card 2   the banks and wallets, four at a time with Home's dots; the picked one's sources stand under it
     card 3   what a source adds, and "What RuPeace reads"
   Texts is built in here. Another source plugs itself in from its own files and this page knows nothing about it:
     App.alerts.source({ id, name, hue, icon(), here(), state(), turn(on), isOn(bank), set(bank, on), below(bank), rows(), reads(), tap(what, arg, bank), look() })
       state()  { on, button, warn }: button = words of a button in place of the switch (it isn't set up); warn = what is wrong
       set()    false: it asks for something first, so nothing is on yet
       below()  what stands under the picked bank; rows() lines of the last card; reads() its part of What RuPeace reads
       tap()    a tap on something of its own ([data-ta-do="<id>:<what>:<arg>"]); look(): asks again, resolves true when something changed
   The choices stay on this phone (localStorage), never in the family file. Off (core/features.js): the Bank messages pop-up. */
(function () {
'use strict';
const App = window.App;
if (!App.features || !App.features.on('alerts') || !App.ps) return;
const { S, I, top } = App.ps, esc = App.esc;

/* ---------- the person's own banks and wallets ---------- */
/** two short lines at most under a round: State Bank of India is SBI, AU Small Finance Bank is AU Bank */
const short = b => { const n = b.name.replace(/ Payments Bank$/, '').replace(/ Small Finance Bank$/, ' Bank').replace(/ Mahindra Bank$/, ' Bank').replace(/^(Union|Central) Bank of India$/, '$1 Bank').replace(/ \(.*\)$/, ''); return n.length <= 14 ? n : b.short.length <= 4 ? b.short : n.replace(/ Bank$/, ''); };
/** one for each bank or wallet: { id, name, wallet, accounts, ask: true when nobody said which bank it is } */
const banks = () => {
  const me = App.me && App.me(), mine = a => !me || me.id == null || a.owner_id == null || Number(a.owner_id) === Number(me.id);   // a joint account is theirs too
  const ORD = { bank: 1, wallet: 2, card: 3 }, out = [], by = {};
  ((App.opt && App.opt.accounts) || []).filter(a => a && a.active !== 0 && ORD[a.kind] && mine(a)).sort((x, y) => ORD[x.kind] - ORD[y.kind]).forEach(a => {
    const b = App.bankOf ? App.bankOf(a.provider, a.name, a.kind) : null, typed = String(a.provider || '').trim();
    const id = b ? b.id : typed ? 'x:' + typed.toLowerCase() : 'a:' + a.id;
    if (by[id]) { by[id].accounts.push(a.id); return; }
    out.push(by[id] = { id, name: b ? short(b) : typed || a.name, wallet: a.kind === 'wallet' || !!(b && b.kind === 'wallet'), accounts: [a.id], ask: !b && !typed ? a : null });
  });
  return out;
};

/* ---------- Texts ---------- */
/* each bank's own names on its texts (google/client/sms-rules.json › banks has the same ones, the app's reader (SmsParser.MORE, 2.7.6) the rest); one not here is known by the first text read for its accounts, and remembered (FROM) */
const SENDERS = { hdfc: 'HDFCBK HDFCBN', sbi: 'SBIINB SBIUPI SBMSMS CBSSBI ATMSBI SBICRD SBINB SBIPSG', icici: 'ICICIB ICICIT', axis: 'AXISBK AXISBN AXSBKT AXSBKS', kotak: 'KOTAKB KOTAKM KOTAKD', pnb: 'PNBSMS PNBCCD', boi: 'BOIIND', bob: 'BOBTXN BOBSMS', canara: 'CANBNK', union: 'UNIONB',
  idfc: 'IDFCFB', indusind: 'INDUSB INDUSIND', yes: 'YESBNK', au: 'AUBANK', federal: 'FEDBNK FEDSMS FEDSCP', iob: 'IOBCHN', idbi: 'IDBIBK WLIDBI', central: 'CENTBK', uco: 'UCOBNK', sc: 'SCBANK', citi: 'CITIBK', hsbc: 'HSBCIN HSBC', amex: 'AMEXIN', rbl: 'RBLBNK', dbs: 'DBSBNK',
  jupiter: 'JUPITR JTEDGE', fi: 'FIMONY', onecard: 'ONECRD', slice: 'SLCEIT SLICEIT SLICE SLCBNK', kvb: 'KVBANK', tmb: 'TMBANK', cub: 'CUBANK CUBLTD', sib: 'SIBSMS', ktk: 'KARBNK', ippb: 'IPBMSG', equitas: 'EQUTAS', ujjivan: 'UJJIVN', bandhan: 'BDNSMS', utkarsh: 'UTKSPR', jio: 'JIOPBS',
  paytm: 'PAYTMB', paytmpb: 'PAYTMB', airtelpb: 'AIRBNK' };
const OFF = 'rp.alerts.textsoff';
const offs = () => { const l = App.jget(OFF, []); return Array.isArray(l) ? l.filter(x => typeof x === 'string') : []; };
const FROM = 'rp.alerts.from', SINCE = 'rp.alerts.offsince';           // {bank: [its senders]} seen on texts; {bank: when it was turned off}
const notes = k => { const x = App.jget(k, {}); return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; };
const NAMED = new Set(Object.values(SENDERS).join(' ').split(' '));
const seen = (id, all) => { const l = (all || notes(FROM))[id]; return Array.isArray(l) ? l.filter(x => typeof x === 'string' && x) : []; };
const textsHere = () => !!(App.sms && App.sms.available());
/** the senders whose texts are left alone: those of the banks turned off, never one that a bank still on writes from too */
const skip = () => {
  const off = new Set(offs()); if (!off.size) return [];
  const all = banks(), Q = (App.pm && App.pm.Q) || [];
  const of = b => (SENDERS[b.id] || '').split(' ').concat(seen(b.id), Q.filter(it => it && it.core && !it.what && !NAMED.has(it.core) && b.accounts.includes(Number(it.account_id))).map(it => it.core)).filter(Boolean);
  const on = new Set(all.filter(b => !off.has(b.id)).flatMap(of));
  return [...new Set(all.filter(b => off.has(b.id)).flatMap(of))].filter(c => !on.has(c));
};
/** the accounts of the banks turned off: the phone (app 2.7.5) leaves a text of theirs alone even when nobody knows its sender yet */
const off = () => { const l = new Set(offs()); return l.size ? [...new Set(banks().filter(b => l.has(b.id)).flatMap(b => b.accounts))] : []; };
/** the texts just read from the phone: notes who writes for which bank, and gives those to leave out: of a bank that is off, come since then.
 *  The phone's reader lets a bank's first text through when nobody knows its sender yet (Deploy found it, 28 Dec 2026) */
const own = it => /^w/.test(it.wkind || '') && it.wallet !== 'FASTag';   // a wallet's own text: judged by the wallet, though a bank sends it (PayZapp's come from HDFC)
const leave = q => {
  const all = banks(), off = new Set(offs()), from = notes(FROM), at = notes(SINCE), t0 = Date.now(); let news = false, tell = false, timed = false;
  const bankOf = it => all.find(b => b.accounts.includes(Number(it.account_id)));
  q.forEach(it => { const b = it && it.core && it.account_id && !NAMED.has(it.core) && bankOf(it); if (!b || seen(b.id, from).includes(it.core)) return; from[b.id] = seen(b.id, from).concat(it.core); news = true; if (off.has(b.id)) tell = true; });
  if (news) App.jset(FROM, from);
  if (!off.size) return [];
  off.forEach(id => { if (!(at[id] > 0)) { at[id] = t0; timed = true; } }); if (timed) App.jset(SINCE, at);
  if (tell) setTimeout(() => App.sms.push(), 0);                      // the phone leaves this sender alone from now on
  const no = new Set(skip()), first = c => Math.min(...all.filter(b => off.has(b.id) && (SENDERS[b.id] || '').split(' ').concat(seen(b.id)).includes(c)).map(b => at[b.id]));
  return q.filter(it => { if (!it || !/^(new|unread)$/.test(it.state)) return false; const b = bankOf(it);
    if (b && off.has(b.id) && (own(it) || !NAMED.has(it.core) || (SENDERS[b.id] || '').split(' ').includes(it.core))) return it.ts > at[b.id];
    return !b && no.has(it.core) && it.wallet !== 'FASTag' && it.ts > first(it.core); });   // a toll paid from the FASTag is the tag's own
};
const TEXTS = {
  id: 'texts', name: 'Texts', hue: '#4f9fd8', icon: () => App.sms.icon(), here: textsHere,
  state: () => ({ on: App.sms.on(), quiet: App.sms.quiet() }),
  turn: on => { if (on) App.sms.settings({ done: changed }); else if (App.sms.off()) changed(); },   // on: all that is read is said first (Google Play), and only Agree is a yes
  isOn: b => !offs().includes(b.id),
  set: (b, on) => { const l = offs().filter(x => x !== b.id); const s = notes(SINCE); delete s[b.id]; if (!on) { l.push(b.id); s[b.id] = Date.now(); } else { const f = notes(FROM); delete f[b.id]; App.jset(FROM, f); } App.jset(OFF, l); App.jset(SINCE, s); App.sms.push(); if (App.applog) App.applog.log('sms', { x: on ? 'a bank turned on' : 'a bank turned off' }); },   // which bank stays on the phone
  below: () => '', rows: () => '', reads: () => App.sms.facts(), tap() {}, look: async () => false,
};
const SRC = [TEXTS];
const sources = () => SRC.filter(s => { try { return !!s.here(); } catch (e) { return false; } });

/* ---------- the page ---------- */
const TICK = '<u><svg viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 12.5 4 4 8-9"/></svg></u>';
const ic = (hue, x) => '<span class="ic" style="--h:' + hue + '">' + x + '</span>';
/** a line of the last card; what = "<source>:<what>:<arg>" */
const line = (hue, icon, name, what) => '<button type="button" class="ta-r" data-ta-do="' + esc(what) + '">' + ic(hue, icon) + '<span class="n">' + esc(name) + '</span>' + I.right + '</button>';
let at = { bank: '', page: 0 };                                       // the picked bank and the four in view: kept while on the page
window.addEventListener('hashchange', () => { if (!/[?&]s=(alerts|sms)\b/.test(location.hash)) at = { bank: '', page: 0 }; });

const main = src => '<div class="ta-box">' + src.map(s => { const x = s.state();
  return '<div class="ta-r">' + ic(s.hue, s.icon()) + '<span class="n" id="ta_' + s.id + '">' + esc(s.name) + '</span>' + (x.button ? '<button type="button" class="ta-set" data-ta-main="' + s.id + '">' + esc(x.button) + '</button>'
    : '<button type="button" class="pss-sw" role="switch" aria-checked="' + !!x.on + '" aria-labelledby="ta_' + s.id + '" data-ta-main="' + s.id + '"><i></i></button>') + '</div>'; }).join('') + '</div>' +
  src.map(s => s.state()).map(x => (x.quiet ? '<div class="sm-warn"><b>Notifications are off</b>, so texts wait on Home. Turn them on in the phone’s settings › Apps › RuPeace › Notifications.</div>' : '') + (x.warn ? '<div class="sm-warn" role="alert">' + esc(x.warn) + '</div>' : '')).join('');

const card = (src, list) => {
  const k = Math.max(0, list.findIndex(b => b.id === at.bank)), b = list[k], pages = []; at.bank = b.id;
  for (let i = 0; i < list.length; i += 4) pages.push(list.slice(i, i + 4));
  const round = x => '<button type="button" class="ta-b" data-ta-bank="' + esc(x.id) + '" aria-pressed="' + (x === b) + '"><i style="--h:' + (x.wallet ? '#e0a24f' : '#4f9fd8') + '">' + App.ico(x.wallet ? 'wallet' : 'bank') + '</i><span>' + esc(x.name) + '</span></button>';
  const tile = s => { const on = !!s.state().on && s.isOn(b); return '<button type="button" class="ta-t" aria-pressed="' + on + '" style="--h:' + s.hue + '" data-ta-tile="' + s.id + '">' + s.icon() + esc(s.name) + (on ? TICK : '') + '</button>'; };
  const row = list.length > 1, below = b.ask ? '' : src.map(s => s.below(b)).join('');
  return '<div class="ta-one' + (row ? '' : ' solo') + '" style="--px:calc(6px + (100% - 12px) * ' + ((k % 4) * 2 + 1) / 8 + ')">' +
    (row ? (pages.length > 1 ? '<div class="wl-dots" aria-hidden="true">' + pages.map((_, i) => '<i' + (i === at.page ? ' class="on"' : '') + '></i>').join('') + '</div>' : '') +
      '<div class="wl-pages" data-ta-pages>' + pages.map(p => '<div class="wl-page">' + p.map(round).join('') + '</div>').join('') + '</div>' : '') +
    '<div class="ta-in"><h3>' + esc(b.name) + '</h3>' + (b.ask ? '<button type="button" class="ta-l add" data-ta-ask="' + b.ask.id + '">' + App.ico(b.wallet ? 'wallet' : 'bank') + '<span>Pick the ' + (b.wallet ? 'wallet' : 'bank') + '</span></button>'
      : '<div class="ta-ts' + (src.length > 1 ? '' : ' single') + '">' + src.map(tile).join('') + '</div>' + (below ? '<div class="ta-ls">' + below + '</div>' : '')) + '</div></div>';
};
const last = src => '<div class="ta-box">' + src.map(s => s.rows()).join('') + line('#c678ab', App.ico('lock'), 'What RuPeace reads', 'page:reads') + '</div>';
/** the cards under the title (the page, and the setup step) */
const html = () => { const src = sources(), list = banks(), any = src.some(s => s.state().on); return main(src) + (any && list.length ? card(src, list) : '') + last(src); };

let host = null, busy = false;
function paint() {
  if (!host || !host.isConnected) return;
  const box = host.querySelector('[data-ta]'); if (!box) return;
  box.innerHTML = html(); settle(box);
}
/** a source went on or off: the setup step has its own bar to draw again */
function changed() { if (/[?&]su=/.test(location.hash)) App.refresh(); else paint(); }
/** the four the picked bank is in, without a slide; the dots follow the finger */
function settle(box) {
  const p = box.querySelector('[data-ta-pages]'); if (!p) return;
  const dots = [...box.querySelectorAll('.wl-dots i')], go = p.children[at.page];
  const tall = () => { const x = p.children[at.page]; if (x && x.offsetHeight) p.style.height = x.offsetHeight + 6 + 'px'; };   // as tall as the four in view: a long name on another page leaves no gap here
  if (go && at.page) p.scrollTo({ left: go.offsetLeft - p.children[0].offsetLeft, behavior: 'instant' });
  p.addEventListener('scroll', () => { const step = p.children[1] ? p.children[1].offsetLeft - p.children[0].offsetLeft : 1; at.page = Math.max(0, Math.min(p.children.length - 1, Math.round(p.scrollLeft / Math.max(1, step)))); dots.forEach((d, i) => d.classList.toggle('on', i === at.page)); tall(); }, { passive: true });
  tall();
}
const reads = () => { const src = sources(); App.bsheet({ title: 'What RuPeace reads', cls: 'qa cf-sheet', focus: false, body: src.map(s => (src.length > 1 ? '<div class="ph-cap"><span>' + esc(s.name) + '</span></div>' : '') + s.reads()).join('') +
  '<div class="qa-foot"><button type="button" class="btn primary" data-bs-close>Done</button></div>' }); };
/** the bank of an account that has none: the account's own page has the list */
const ask = id => { App.ps.openAcct = id; location.hash = '#/settings?s=accounts'; };

async function tap(e) {
  const t = e.target.closest('[data-ta-main],[data-ta-bank],[data-ta-tile],[data-ta-ask],[data-ta-do]'); if (!t || busy) return;
  const d = t.dataset, find = id => sources().find(s => s.id === id), b = banks().find(x => x.id === at.bank);
  busy = true;
  try {
    if (d.taBank) { at.bank = d.taBank; paint(); const n = host.querySelector('[data-ta-bank][aria-pressed="true"]'); if (n) n.focus({ preventScroll: true }); }
    else if (d.taAsk) ask(d.taAsk);
    else if (d.taMain) { const s = find(d.taMain); if (s) await s.turn(!s.state().on); }
    else if (d.taTile) { const s = find(d.taTile); if (s && b) {
      if (s.state().on) { const r = s.set(b, !s.isOn(b)); paint(); if (await r !== false) paint(); }                   // shown at once, and as it is once it is saved
      else if (s.isOn(b) || await s.set(b, true) !== false) await s.turn(true); } }                  // the source itself is off: turning it on comes first
    else if (d.taDo === 'page:reads') reads();
    else { const [id, what, ...rest] = d.taDo.split(':'), s = find(id); if (s) await s.tap(what, rest.join(':'), b); }
  } catch (x) { App.fail(x); paint(); } finally { busy = false; }
}
/** the parts under the title of a page: el gets them, stays up to date and answers taps */
const put = el => {
  host = el; const box = document.createElement('div'); box.className = 'ta'; box.dataset.ta = ''; box.innerHTML = html(); el.appendChild(box);
  (window.requestAnimationFrame || setTimeout)(() => settle(box));      // the page is drawn before it is on the screen
  el.addEventListener('click', tap);
  const look = () => sources().forEach(s => Promise.resolve(s.look()).then(ch => { if (ch && host === el) paint(); }).catch(() => {}));
  const back = () => { if (!el.isConnected) document.removeEventListener('visibilitychange', back); else if (!document.hidden) { paint(); look(); } };
  look(); setTimeout(() => document.addEventListener('visibilitychange', back));
};
/** someone who joined a family has no setup steps, so they are asked once, after their first look round Home (core/phone-guide.js).
 *  Never on top of something else, never when it is on already or this phone can read nothing. Nothing is on by the answer: it only opens the page */
const ASKED = 'rp.alerts.asked';
const joined = tries => {
  if (App.jget(ASKED, 0) || !sources().length || sources().some(s => s.state().on)) return;
  if (document.querySelector('dialog[open]:not([data-closing])') || !/^#?\/?(home)?$/.test(location.hash.split('?')[0])) { if ((tries || 0) < 40) setTimeout(() => joined((tries || 0) + 1), 1500); return; }
  App.jset(ASKED, Date.now());
  App.confirm(App.alerts.say(), { title: 'Transaction alerts', okLabel: 'Choose', cancelLabel: 'Not now' }).then(yes => { if (yes) location.hash = '#/settings?s=alerts'; });
};
S.alerts = async el => { if (!sources().length) { App.swap('#/account'); return; } el.innerHTML = top('Transaction alerts', '#/account'); put(el); };

App.alerts = { source: s => { if (!SRC.some(x => x.id === s.id)) SRC.push(s); }, here: () => sources().length > 0, on: () => sources().some(s => s.state().on), banks, skip, off, leave, put, paint, changed, line, joined,
  icon: () => (App.sms ? App.sms.icon() : App.ico('mail')), say: () => (sources().length > 1 ? 'Turn on texts, emails or both.' : 'Turn on texts.') + ' Your spending is then filled in for you to confirm.' };
})();
