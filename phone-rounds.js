/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: the round buttons of a setup form, and how they open one after another. Used by New loan and Borrowed money (core/phone-loan-form.js) and by
   New savings place, New event and New bomb (core/phone-ring-forms.js); New recurring keeps its own (core/phone-rec-form.js), made of the same pieces.
   What is typed is a line; what is picked is a round, always at the bottom of the form (owner, 25 Dec 2026: "that would become a standard everywhere").
   A round's choices open under it, inside the card, and the other row makes room; or it opens the form's own list, or the calendar.
   On a new one a pick opens the next round by itself, once each, in the order of the form's chain (owner, 25 Dec 2026: "I don't have to keep clicking again
   and again"), the lists and the calendar too; back to one already done, or changing one that is there, it only closes; a tap anywhere else stops it.
     App.rounds.mount(host, v, redraw, cfg, quiet)   draws them for the form's values v. quiet: the fields they stand for. cfg:
         R        {key: {tip, face(v, ctx, field) -> [round, name, full name], by: 'list' | 'date' | none for choices under it, look(v): where an empty calendar opens}}
         rows(v, shown) -> [[key...]...]    chain [key...]    panel(key, v, year, field) -> its choices    month(key, v): the month its year starts at
         wants(key, v): still to be filled in, in yellow    pass(key, v): not opened by itself    picked(key, v)    num [keys kept as numbers]    clear [keys a second tap empties]    wrap: names on two lines
     App.rounds.next(cfg, key, v, seen, field)       the round that opens after a pick on key, or null
     App.rounds.listPick(field)                      goes on a field that opens its own list */
(function () {
'use strict';
const App = window.App, esc = App.esc, K = App.recForm.kit, { token, isM } = K;
const num = x => { const n = App.amt(x); return isFinite(n) ? n : 0; };
const isD = d => /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(String(d || ''));
const blank = x => String(x == null ? '' : x).trim() === '';
const rnd = K.rnd, tint = (n, col) => rnd(App.ico(n), 'tint', '--ic:' + col), dim = n => rnd(App.ico(n), 'dim');
/** a day on the calendar's page; none: what stands there without one */
const dayFace = (d, none) => (isD(d) ? [K.page(K.MN[Number(d.slice(5, 7)) - 1].toUpperCase(), String(Number(d.slice(8)))), Number(d.slice(8)) + ' ' + K.mon(d.slice(0, 7))] : none ? [rnd(K.never, 'rf-no'), none] : [dim('calendar'), 'Pick one']);
const personFace = id => { const n = id && App.nameOf('people', id); return n ? [App.face(id, 'tk-o'), K.first(n), n] : [dim('family'), 'Pick one']; };

/* ---------- one after another ---------- */
/** the round that opens by itself after a pick on k, or null. seen: the ones opened before; field(k): the round if it shows. A list with nothing to choose between is passed over */
const none = (f, v) => { const l = f.options(v); return !l.length || (l.length === 1 && (l[0].value === '' || !blank(v[f.key]))); };
const next = (cfg, k, v, seen, field) => K.after(k, seen, cfg.chain.filter(x => { const f = field(x); return x === k || (f && !(cfg.R[x].by === 'list' && none(f, v)) && !(cfg.pass && cfg.pass(x, v))); }), v.id == null);
const ST = new WeakMap();                                             // kept with the form's values, as a pick can draw the form again: {seen, go: the round to open once drawn, from: picked in its own list}
const st = v => { if (!ST.has(v)) ST.set(v, { seen: new Set(), go: null, from: null }); return ST.get(v); };

/** a round that opens the form's own list tells the form when something was picked in it, so the next one can open */
const listPick = f => ({ onPick: v => { if (f.onPick) f.onPick(v); st(v).from = f.key; } });

const mount = (host, v, redraw, cfg, quiet) => {
  const { R } = cfg, c = cfg.ctx || {}, field = k => quiet.find(f => f.key === k && (!f.show || f.show(v))), wants = (k, x) => !!(cfg.wants && cfg.wants(k, x));
  const face = k => R[k].face(v, c, field(k)), tipOf = k => { const t = R[k].tip; return typeof t === 'function' ? t(c, v) : t; }, look = k => (R[k].look && R[k].look(v)) || '';
  const rows = cfg.rows(v, k => !!field(k));
  const caret = h => h.replace(/<\/span>$/, '<s aria-hidden="true"></s></span>');
  const tok = k => { const p = face(k), by = R[k].by, tip = tipOf(k), w = wants(k, v);
    if (by === 'date') return '<label class="tk tk-date' + (w ? ' warn' : '') + '" data-lfd="' + k + '"><span class="tk-tip">' + esc(tip) + '</span>' + p[0] + '<span class="tk-nm">' + esc(p[1]) + '</span>' + App.dateInput(' data-lfdate="' + k + '" data-view="' + esc(look(k)) + '" aria-label="' + esc(tip) + '"', v[k] || '') + '</label>';
    if (by === 'list') { const none = !field(k).options(v).length; return token('data-ddk="' + k + '" aria-haspopup="true"', tip, [none ? p[0] : caret(p[0]), none ? 'None yet' : p[1], p[2]], w, none); }
    return token('data-rfk="' + k + '" aria-expanded="false"', tip, p, w); };
  host.innerHTML = rows.map((r, i) => (r.length ? '<div class="rf-fold open' + (cfg.wrap ? ' rds-w' : '') + '" data-lfr="' + i + '"><div><div class="qa-tk' + (r.length === 2 ? ' lnf-two' : '') + '" style="--n:' + r.length + '">' + r.map(tok).join('') + '</div></div></div>' : '')).join('') +
    '<div class="rf-fold" data-rfp><div><div class="rf-pan"></div></div></div>';
  const fold = host.querySelector('[data-rfp]'), pan = host.querySelector('.rf-pan'), btn = k => host.querySelector('[data-rfk="' + k + '"]');
  const S = st(v), after = k => next(cfg, k, v, S.seen, field), dlg = host.closest('dialog');
  let open = null, y = 0, timer = 0, auto = true;
  fold.inert = true;
  const shape = () => cfg.rows(v, k => !!field(k)).join('|') + '|' + quiet.map(f => !!(!f.show || f.show(v))).join();
  let was = shape();
  const show = () => {
    host.querySelectorAll('[data-rfk]').forEach(b => { const o = b.dataset.rfk === open; b.classList.toggle('open', o); b.setAttribute('aria-expanded', String(o)); });
    fold.classList.toggle('open', !!open); fold.inert = !open;
    host.querySelectorAll('[data-lfr]').forEach(r => { const here = !open || !!r.querySelector('[data-rfk="' + open + '"]'); r.classList.toggle('open', here); r.inert = !here; });   // the other row makes room
  };
  const paint = nod => host.querySelectorAll('[data-rfk], [data-lfd]' + (cfg.live ? ', [data-ddk="' + cfg.live + '"]' : '')).forEach(b => {   // live: a list round whose picture goes by what is typed (a bank's colour)
    const k = b.dataset.rfk || b.dataset.lfd || b.dataset.ddk, p = face(k).slice(); if (b.dataset.ddk) p[0] = caret(p[0]);
    const w = wants(k, v), o = b.querySelector('.tk-o'), n = b.querySelector('.tk-nm');
    const inp = b.querySelector('[data-view]'); if (inp) inp.dataset.view = look(k);
    b.classList.toggle('warn', w); n.classList.toggle('off', w && !b.dataset.lfd);
    if (n.textContent === p[1] && o.outerHTML === K.html(p[0])) return;
    o.outerHTML = p[0]; n.textContent = p[1]; if (b.dataset.rfk) b.setAttribute('aria-label', tipOf(k) + ': ' + (p[2] || p[1]));
    const x = b.querySelector('.tk-o'); if (nod && x.animate && !App.reduced()) x.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.09)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'ease-in-out' });
  });
  const fill = () => { pan.innerHTML = cfg.panel(open, v, y, Object.assign({}, field(open), c)); };
  const shut = () => { clearTimeout(timer); const k = open; if (!k) return; const back = pan.contains(document.activeElement); open = null; show(); if (back && btn(k)) btn(k).focus({ preventScroll: true }); };
  const go = k => {
    clearTimeout(timer); if (open === k) return shut();
    if (shape() !== was) { S.go = k; return again(); }               // tapped before the last pick had settled
    const a = document.activeElement; if (a && a.matches && a.matches('input')) a.blur();   // the phone's keyboard makes room
    const m = cfg.month && cfg.month(k, v);
    y = Number((isM(m) ? m : App.today()).slice(0, 4));
    open = k; S.seen.add(k); fill(); show();
    const i = pan.querySelector('.lnf-amt input'); if (i) i.focus({ preventScroll: true });
    setTimeout(() => { if (open && host.isConnected && fold.scrollIntoView) fold.scrollIntoView({ block: 'nearest', behavior: App.reduced() ? 'auto' : 'smooth' }); }, 260);
  };
  /* a pick that brings other questions (Paying, Giving back, a loan's Kind) draws the form again; the box being typed in keeps its place */
  const again = () => { was = shape(); const a = document.activeElement, id = a && a.matches && a.matches('input') ? a.id : ''; redraw(); const b = id && document.getElementById(id); if (b) b.focus({ preventScroll: true }); };
  /* opens the next round as a tap would: its choices, its own list, or the calendar. The last two wait till the choices before them have closed */
  const step = k => {
    if (!R[k].by) return go(k);
    const w = open ? 320 : 60; shut(); auto = true;
    timer = setTimeout(() => {
      const b = host.isConnected && auto && host.querySelector(R[k].by === 'date' ? '[data-lfd="' + k + '"] input' : '[data-ddk="' + k + '"]'); if (!b || b.disabled) return;
      S.seen.add(k); if (b.scrollIntoView) b.scrollIntoView({ block: 'nearest' });
      if (R[k].by === 'date') b.focus({ preventScroll: true }); else b.click();
    }, w);
  };
  const settle = k => { clearTimeout(timer); auto = true; timer = setTimeout(() => {
    if (!host.isConnected) return; const n = auto ? after(k) : null;
    if (shape() !== was) { S.go = n; again(); } else if (n) step(n); else shut();
  }, App.reduced() ? 60 : 360); };
  const picked = () => { fill(); paint(true); if (redraw.head) redraw.head(); settle(open); };   // head: the picture above the form
  if (dlg) dlg.onpointerdown = () => { auto = false; };               // another tap always wins
  host.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) { const l = e.target.closest('[data-lfd]'); if (l) { S.seen.add(l.dataset.lfd); shut(); } return; }
    if (t.disabled) return;
    const d = t.dataset;
    if (d.ddk) { S.seen.add(d.ddk); return shut(); }                                        // its own list opens (phone-settings.js)
    if (d.rfk) return go(d.rfk);
    if (!open) return;
    if (d.rfy) { clearTimeout(timer); y += Number(d.rfy); return fill(); }
    if (d.rfv === undefined) return;
    v[open] = cfg.clear && cfg.clear.includes(open) && String(v[open]) === d.rfv ? '' : d.rfv !== '' && cfg.num && cfg.num.includes(open) ? Number(d.rfv) : d.rfv;   // clear: a tap on the one that is set takes it away
    const f = field(open); if (f && f.onPick) f.onPick(v);
    if (cfg.picked) cfg.picked(open, v);
    picked();
  });
  host.addEventListener('change', e => { const k = e.target.dataset.lfdate; if (!k) return; v[k] = App.toIso(e.target.value); paint(true); if (isD(v[k])) settle(k); });
  host.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.lnf-amt input')) { e.preventDefault(); if (open && num(v[open]) > 0) settle(open); else shut(); } });
  const ff = host.closest('[data-ff]'); if (ff) ff.oninput = () => setTimeout(() => { if (host.isConnected) paint(); }, 0);   // the tenure moves Due in; an event's name moves its Kind; the amount typed shows on its round
  show();
  const n = S.go || (S.from && after(S.from)); S.go = S.from = null; if (n) step(n);
};

App.rounds = { mount, next, listPick, tint, dim, dayFace, personFace, num, isD, blank };
})();
