/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: the short form for a recurring entry (owner's pick, 25 Dec 2026). Name, amount and category are lines; the rest are round buttons, as on the + screen:
     Repeats · Day · Starts · Ends         when it comes. Its choices open right under them, inside the card, all laid out at once (nothing to scroll through)
     Paid by · Paid via · From · Paid for  each opens its own list. This row makes room while a choice above is open, so the card stays on one screen
   A pick shows on its button at once. On a new entry the next button then opens by itself, all the way to Paid for, once each (owner, 25 Dec 2026: "auto
   advanced whenever an option is clicked"); when changing an entry, or going back to one already done, the choices just close; a tap anywhere else stops it. The same form is used to change one, from a bank message, and on a loan's payment page
   (only some of the fields: core/loan-pay.js). It draws the fields of phone-settings.js F.recurring() another way and saves the very same values; the day keeps the
   codes of core/core.js App.dayRule. The switch is 'recform' in core/features.js; off: the long form with a line for each.
     App.recForm.fields(list)   the fields, ready for editSheet, or the same list back when switched off
     App.recForm.move(v, m)     a new first month; an end before it moves along, so one that ends never turns into one that does not */
(function () {
'use strict';
const App = window.App, esc = App.esc;
const on = () => !App.features || App.features.on('recform');
const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], NTH = ['', '1st', '2nd', '3rd', '4th', 'Last'];
const REP = [['monthly', 'Monthly'], ['quarterly', 'Quarterly'], ['yearly', 'Yearly']], isM = m => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(m || ''));
const ord = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
const mon = m => MN[Number(m.slice(5)) - 1] + ' ' + m.slice(0, 4);
const now = () => App.today().slice(0, 7);

/* ---------- when ---------- */
/** [the red strip, the word on the page, the name under it] for a day code */
const dayTile = code => { const r = App.dayRule.parse(code); return r.k === 'day' ? ['DAY', String(r.d), ord(r.d)] : r.k === 'end' ? ['LAST', 'DAY', 'Last day'] : r.k === 'fwd' ? ['1ST', 'WORK', '1st working'] : r.k === 'lwd' ? ['LAST', 'WORK', 'Last working']
  : [NTH[r.n].toUpperCase(), WD[r.w].toUpperCase(), NTH[r.n] + ' ' + WD[r.w]]; };
const move = (v, m) => {
  if (!isM(m)) return v;
  const s = isM(v.start_month) ? v.start_month : m, e = v.end_month;
  if (isM(e) && e < m) v.end_month = App.addMonths(m, Math.max(0, App.monthsBetween(s, e)));
  v.start_month = m; return v;
};
/** the button that opens by itself after a pick on k, or null. seen: the ones opened before on this form; have: the ones it shows */
const after = (k, seen, have, isNew) => { if (!isNew) return null; const i = have.indexOf(k), n = i < 0 ? null : have[i + 1]; return n && !seen.has(n) ? n : null; };
const SEEN = new WeakMap();                                           // kept with the form's values: picking a type or a category draws the buttons again
const rnd = (inner, cls, style) => '<span class="tk-o ' + (cls || '') + '"' + (style ? ' style="' + style + '"' : '') + '>' + inner + '</span>';
const page = (a, b) => rnd('<i>' + esc(a) + '</i><b' + (b.length > 2 ? ' class="s"' : '') + '>' + esc(b) + '</b>', 'cal');
const never = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12c-2-3-3.6-4-5.3-4a4 4 0 0 0 0 8c1.7 0 3.3-1 5.3-4s3.6-4 5.3-4a4 4 0 0 1 0 8c-1.7 0-3.3-1-5.3-4z"/></svg>';
const loop = '<svg class="ico rf-loop" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 0 1 13.7-5.6L20 9M20 4v5h-5M20 12a8 8 0 0 1-13.7 5.6L4 15M4 20v-5h5"/></svg>';
const WHEN = [['frequency', 'Repeats'], ['day', 'Day'], ['start_month', 'Starts'], ['end_month', 'Ends']];
const face = (k, v) => {
  if (k === 'frequency') return [rnd(loop, 'tint', '--ic:var(--accent-fg)'), (REP.find(x => x[0] === v.frequency) || REP[0])[1]];
  if (k === 'day') { const t = dayTile(v.day); return [page(t[0], t[1]), t[2]]; }
  const m = v[k]; if (isM(m)) return [page(m.slice(0, 4), MN[Number(m.slice(5)) - 1].toUpperCase()), mon(m)];
  return [rnd(never, 'rf-no'), k === 'end_month' ? 'No end' : 'Any month'];
};
const opt = (attr, label, onIt, cls, dis) => '<button type="button" class="rf-o' + (cls ? ' ' + cls : '') + '" ' + attr + ' aria-pressed="' + !!onIt + '"' + (dis ? ' disabled' : '') + '>' + label + '</button>';
const line = (n, html) => '<div class="rf-l" style="--n:' + n + '">' + html + '</div>';
/** a year of months. cur: the one set; from: the first that can be picked; none: the words for no month at all, when that is a choice */
const months = (cur, y, from, none) => (none ? line(1, opt('data-rfv=""', none, !isM(cur))) : '') +
  '<div class="rf-y"><button type="button" data-rfy="-1" aria-label="Year before"' + (y <= 1990 || (from && y <= Number(from.slice(0, 4))) ? ' disabled' : '') + '>' + App.ph.I.left + '</button><b>' + y + '</b><button type="button" data-rfy="1" aria-label="Year after"' + (y >= 2099 ? ' disabled' : '') + '>' + App.ph.I.right + '</button></div>' +
  line(4, MN.map((m, i) => { const x = y + '-' + String(i + 1).padStart(2, '0'); return opt('data-rfv="' + x + '"', m, cur === x, '', from && x < from); }).join(''));
/** the choices of one button. u: {tab, n, w (a weekday, maybe half picked), fresh (none was set before), y (the year looked at)} */
const panel = (k, v, u) => {
  if (k === 'frequency') return line(3, REP.map(x => opt('data-rfv="' + x[0] + '"', x[1], v.frequency === x[0])).join(''));
  if (k === 'day') {
    const r = App.dayRule.parse(v.day), tabs = [['day', 'Date'], ['wk', 'Weekday'], ['work', 'Working day']];
    return '<div class="tseg rf-seg" role="radiogroup" aria-label="Which day">' + tabs.map(t => '<button type="button" role="radio" data-rft="' + t[0] + '" aria-checked="' + (u.tab === t[0]) + '">' + t[1] + '</button>').join('') + '</div>' +
      (u.tab === 'wk' ? line(5, [1, 2, 3, 4, 5].map(n => opt('data-rfn="' + n + '"', NTH[n], u.n === n)).join('')) + line(7, [1, 2, 3, 4, 5, 6, 0].map(w => opt('data-rfw="' + w + '"', WD[w], u.w === w)).join(''))
        : u.tab === 'work' ? line(2, opt('data-rfv="40"', 'First working day', r.k === 'fwd') + opt('data-rfv="41"', 'Last working day', r.k === 'lwd'))
          : '<div class="rf-g">' + Array.from({ length: 31 }, (_, i) => opt('data-rfv="' + (i + 1) + '"', i + 1, r.k === 'day' && r.d === i + 1, 'd')).join('') + opt('data-rfv="32"', 'Last day', r.k === 'end', 'e') + '</div>');
  }
  const end = k === 'end_month';
  return months(v[k], u.y, end && isM(v.start_month) ? v.start_month : '', end ? 'No end date' : '');
};
const lookAt = (k, v) => {
  const r = App.dayRule.parse(v.day), s = isM(v.start_month) ? v.start_month : now(), m = isM(v[k]) ? v[k] : k === 'end_month' ? App.addMonths(s, 1) : s;
  return { tab: r.k === 'wk' ? 'wk' : r.k === 'fwd' || r.k === 'lwd' ? 'work' : 'day', n: r.k === 'wk' ? r.n : null, w: r.k === 'wk' ? r.w : null, fresh: r.k !== 'wk', y: Number(m.slice(0, 4)) };
};

/* ---------- who, how, from where ---------- */
const eq = (a, b) => a != null && a !== '' && String(a) === String(b), first = n => String(n || '').trim().split(/\s+/)[0];
const acct = id => (App.opt.accounts || []).find(a => eq(a.id, id));
const acctName = a => { const s = first(a.name); return a.last4 && (App.opt.accounts || []).some(x => x.id !== a.id && first(x.name) === s) ? '••' + a.last4 : s; };
const WAY = { person_id: v => (v.type === 'income' ? 'Got by' : 'Paid by'), method: v => (v.type === 'income' ? 'Got via' : 'Paid via'), account_id: v => (v.type === 'income' ? 'Into' : 'From'), to_account_id: () => 'To', savings_id: () => 'Into', for_id: () => 'Paid for' };
const DIM = { person_id: 'family', method: 'card', account_id: 'bank', to_account_id: 'bank', savings_id: 'piggy' };
/** [round, name, picked?] */
const pic = (k, v) => {
  const id = v[k], nm = kind => App.nameOf(kind, id);
  if (k === 'for_id') return id ? [App.face(id, 'tk-o'), first(nm('people')) || '?', nm('people')] : [rnd(App.familyIco(), 'tint', '--ic:#2f8f86'), 'Family', 'Family'];
  if (k === 'method' && id) return [rnd(App.payArt(id), 'pm'), App.payShort(id), id];
  if (k === 'person_id' && id && nm('people')) return [App.face(id, 'tk-o'), first(nm('people')), nm('people')];
  if (k === 'savings_id' && id && nm('savings')) return [rnd(App.ico('piggy'), 'tint', '--ic:#3fb58a'), first(nm('savings')), nm('savings')];
  const a = /account_id$/.test(k) && acct(id); if (a) return [App.acctRound(a, 'tk-o'), acctName(a), a.name];
  return [rnd(App.ico(DIM[k]), 'dim'), 'Pick one', ''];
};
const token = (attr, tip, p, warn, dis) => '<button type="button" class="tk' + (warn ? ' warn' : '') + '" ' + attr + ' aria-label="' + esc(tip + ': ' + (p[2] || p[1])) + '"' + (dis ? ' disabled' : '') + '><span class="tk-tip">' + esc(tip) + '</span>' + p[0] + '<span class="tk-nm' + (warn ? ' off' : '') + '">' + esc(p[1]) + '</span></button>';
const wayTok = (f, v) => {
  const p = pic(f.key, v), got = !!p[2], none = !got && !f.options(v).length;
  if (none) p[1] = 'None yet';
  if (got || f.key === 'for_id') p[0] = p[0].replace(/<\/span>$/, '<s aria-hidden="true"></s></span>');
  return token('data-ddk="' + f.key + '" aria-haspopup="true"', WAY[f.key](v), p, !got, none);
};

/* ---------- the rounds, on the form ---------- */
const mount = (host, v, fields) => {
  const has = k => fields.some(f => f.key === k), ways = ['person_id', 'method', 'account_id', 'to_account_id', 'savings_id', 'for_id'].map(k => fields.find(f => f.key === k)).filter(f => f && (!f.show || f.show(v)));
  const when = WHEN.filter(w => has(w[0])), solo = when.length === 1;   // a loan's payment page has only the day: it stands with the others, and nothing makes room
  if (has('day')) v.day = App.dayRule.code(App.dayRule.parse(v.day || 1));
  const wTok = w => { const p = face(w[0], v); return token('data-rfk="' + w[0] + '" aria-expanded="false"', w[1], p); }, wayHtml = ways.map(f => wayTok(f, v)).join('');
  const row = (n, h) => '<div class="qa-tk" style="--n:' + n + '">' + h + '</div>';
  host.innerHTML = '<div class="rf-top">' + (solo ? row(1 + ways.length, wTok(when[0]) + wayHtml) : when.length ? row(when.length, when.map(wTok).join('')) : '') + '</div>' +
    '<div class="rf-fold" data-rfp><div><div class="rf-pan"></div></div></div>' + (ways.length && !solo ? '<div class="rf-fold open" data-rfw><div>' + row(ways.length, wayHtml) + '</div></div>' : '');
  const fold = host.querySelector('[data-rfp]'), pan = host.querySelector('.rf-pan'), way = host.querySelector('.rf-fold[data-rfw]'), btn = k => host.querySelector('[data-rfk="' + k + '"]');
  const isNew = v.id == null, S = SEEN.get(v) || { seen: new Set(), from: null }, seen = S.seen; SEEN.set(v, S);
  const have = when.map(w => w[0]).concat(ways.filter(f => { const l = f.options(v); return l.length > 1 || (l.length === 1 && l[0].value !== '' && !v[f.key]); }).map(f => f.key));   // a list with nothing to choose between is passed over
  const dlg = host.closest && host.closest('dialog');
  let open = null, u = {}, timer = 0, auto = true;
  fold.inert = true;
  const show = () => {
    host.querySelectorAll('[data-rfk]').forEach(b => { const o = b.dataset.rfk === open; b.classList.toggle('open', o); b.setAttribute('aria-expanded', String(o)); });
    fold.classList.toggle('open', !!open); fold.inert = !open;
    if (way) { way.classList.toggle('open', !open); way.inert = !!open; }
  };
  /* another choice in the same place: its height glides instead of jumping */
  const fill = () => {
    const h0 = open && fold.classList.contains('open') ? pan.offsetHeight : 0; pan.innerHTML = panel(open, v, u);
    const h1 = h0 && pan.offsetHeight; if (h0 && h1 && h0 !== h1 && pan.animate && !App.reduced()) pan.animate([{ height: h0 + 'px', overflow: 'hidden' }, { height: h1 + 'px', overflow: 'hidden' }], { duration: 200, easing: 'cubic-bezier(.2,.8,.2,1)' });
  };
  const shut = () => { clearTimeout(timer); const k = open; if (!k) return; const back = pan.contains(document.activeElement); open = null; show(); if (back && btn(k)) btn(k).focus({ preventScroll: true }); };
  const go = k => {
    clearTimeout(timer); if (open === k) return shut();
    const a = document.activeElement; if (a && a.matches && a.matches('input')) a.blur();   // the phone's keyboard makes room
    u = lookAt(k, v); open = k; seen.add(k); fill(); show();
    setTimeout(() => { if (open && host.isConnected && fold.scrollIntoView) fold.scrollIntoView({ block: 'nearest', behavior: App.reduced() ? 'auto' : 'smooth' }); }, 260);
  };
  /* opens the next one as a tap would: its choices, or its own list once the row of lists is back */
  const step = k => {
    if (!k) return shut();
    if (btn(k)) return go(k);
    const w = open ? 340 : 60; shut(); auto = true;
    timer = setTimeout(() => { const b = host.isConnected && auto && host.querySelector('[data-ddk="' + k + '"]'); if (!b || b.disabled) return; seen.add(k); if (b.scrollIntoView) b.scrollIntoView({ block: 'nearest' }); b.click(); }, w);
  };
  if (dlg) dlg.onpointerdown = () => { auto = false; };               // another tap always wins
  /* the picks onto their buttons; the ones that changed give a small nod */
  const paint = (...ks) => ks.forEach(k => { const b = btn(k), w = WHEN.find(x => x[0] === k); if (!b) return; const p = face(k, v); b.setAttribute('aria-label', w[1] + ': ' + p[1]); b.innerHTML = '<span class="tk-tip">' + w[1] + '</span>' + p[0] + '<span class="tk-nm">' + esc(p[1]) + '</span>';
    const o = b.querySelector('.tk-o'); if (o.animate && !App.reduced()) o.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.09)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'ease-in-out' }); });
  const done = (...ks) => { fill(); paint(...ks); clearTimeout(timer); auto = true; const at = open; timer = setTimeout(() => { if (open !== at || !host.isConnected) return; step(auto ? after(at, seen, have, isNew) : null); }, App.reduced() ? 60 : 360); };
  host.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t || t.disabled) return;
    const d = t.dataset;
    if (d.ddk) { seen.add(d.ddk); return; }                          // its own list opens (phone-settings.js)
    if (d.rfk) return go(d.rfk);
    if (!open) return;
    if (d.rft) { clearTimeout(timer); u.tab = d.rft; return fill(); }
    if (d.rfy) { clearTimeout(timer); u.y += Number(d.rfy); return fill(); }
    if (d.rfn || d.rfw) {                                            // a weekday takes two taps, in any order; changing only one of them is one tap
      clearTimeout(timer); if (d.rfn) u.n = Number(d.rfn); else u.w = Number(d.rfw);
      if (u.n == null || u.w == null) return fill();
      v.day = App.dayRule.code({ k: 'wk', n: u.n, w: u.w });
      if (d.rfw || u.fresh) return done('day'); fill(); return paint('day');
    }
    if (d.rfv === undefined) return;
    if (open === 'frequency') { v.frequency = d.rfv; return done('frequency'); }
    if (open === 'day') { v.day = Number(d.rfv); return done('day'); }
    if (open === 'end_month') { v.end_month = d.rfv; return done('end_month'); }
    const was = v.end_month; move(v, d.rfv); done(...(was === v.end_month ? ['start_month'] : ['start_month', 'end_month']));
  });
  show();
  const n = S.from && after(S.from, seen, have, isNew); S.from = null; if (n) step(n);
};
/** a list tells the form when something was picked in it, so the next one opens */
const listPick = f => ({ onPick: v => { if (f.onPick) f.onPick(v); const S = SEEN.get(v); if (S) S.from = f.key; } });

/** the fields of the long form, as the short one: lines first, then the rounds; what a round stands for keeps its rules, only not drawn */
const fields = list => {
  if (!on() || !Array.isArray(list)) return list;
  const by = k => list.find(f => f.key === k), asLine = ['type', 'name', 'amount', 'category_id', 'loan_id', 'loan_part'], last = ['active'];
  const plain = (f, o) => { const x = Object.assign({}, f, o); delete x.sec; delete x.hint; return x; };
  const lines = asLine.map(by).filter(Boolean).map(f => plain(f, f.key === 'type' ? { seg: true, options: v => f.options(v).map(o => (o.value === 'loan' ? Object.assign({}, o, { label: 'Loan' }) : o)) } : f.key === 'loan_part' ? { list: true } : null));
  const quiet = list.filter(f => !asLine.includes(f.key) && !last.includes(f.key)).map(f => plain(f, Object.assign({ quiet: true }, WAY[f.key] ? Object.assign({ label: WAY[f.key] }, listPick(f)) : null)));
  if (!quiet.length) return list;
  return lines.concat(last.map(by).filter(Boolean).map(f => plain(f)), { key: '_rounds', type: 'mount', mount: (host, v) => mount(host, v, quiet) }, quiet);   // the rounds always at the bottom
};

/* the pieces the other forms with rounds are made of too (core/phone-rounds.js) */
const kit = { MN, rnd, page, opt, line, never, loop, months, isM, mon, first, acctName, token, after, html: h => { const t = document.createElement('div'); t.innerHTML = h; return t.innerHTML; } };
App.recForm = { on, fields, move, after, dayTile, ord, panel, kit };
})();
