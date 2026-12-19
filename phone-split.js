/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* The split drop-down (Dec 2026, approved preview P1 with the tabs at the bottom). A module: feature 'splits'
   (core/features.js); engine part google/server/splits.js. Off: the add sheet keeps its older split list.
   On a shared trip, the split line under the note opens this panel downward over the categories. One table holds
   everything: a tick for who is in it, their shares (− ×2 +), what each one paid and each one's share. The kind of
   split (Equally, By shares, Amounts) is at the bottom, near the thumb, with Not split and Done.
   Money is worked out in paise, so the parts always add up to the bill. What the others typed they paid stays; the
   main payer (Us, or whoever the spend says paid) pays the rest. In Amounts, a typed amount stays and the people not
   typed share what is left, by their shares.
     App.splitPanel.on()                    is the feature on
     App.splitPanel.open({ d, anchor, tev, sp, whole, onChange, onClose })   opens it under anchor in sheet d;
                                            onChange(sp) on every change (sp as phone-add.js keeps it; {by, none:true}
                                            for Not split), onClose() once it has gone
     App.splitPanel.close()                 closes it (animated)
     App.splitPanel.isOpen()
     App.splitPanel.state(sp, tev) / .spec(st)   the panel's working state from a split and back (google/test/split_panel.js) */
(function () {
'use strict';
const App = window.App;
const esc = s => App.esc(s);

const CSS = `
.sxp{position:absolute;left:10px;right:10px;z-index:21;display:flex;flex-direction:column;background:var(--surface);border:1px solid color-mix(in srgb,var(--accent) 45%,var(--grid));border-radius:18px;box-shadow:0 14px 34px rgba(0,0,0,.45);overflow:hidden;animation:sxp-in .28s cubic-bezier(.2,.8,.2,1) both}
.sxp.out{animation:sxp-out .2s cubic-bezier(.4,0,1,1) both;pointer-events:none}
@keyframes sxp-in{from{clip-path:inset(0 0 100% 0 round 18px);transform:translateY(-6px);opacity:.5}to{clip-path:inset(0 0 0 0 round 18px);transform:none;opacity:1}}
@keyframes sxp-out{from{clip-path:inset(0 0 0 0 round 18px);opacity:1}to{clip-path:inset(0 0 100% 0 round 18px);transform:translateY(-6px);opacity:0}}
.sxp-sc{flex:1;min-height:0;overflow-y:auto;padding:4px 12px 0;overscroll-behavior:contain}
.sxp-hd{display:flex;align-items:center;gap:8px;padding:6px 0 5px;border-bottom:1px solid var(--grid);font:800 10.5px/1.2 var(--font);letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
.sxp-hd .n{flex:1}.sxp-hd .p{width:72px;text-align:right}.sxp-hd .s{width:58px;text-align:right}
.sxp-hd.am .s{width:88px}
.sxp-in[data-am]{width:88px}
.sxp-r{display:flex;align-items:center;gap:6px;min-height:46px;border-bottom:1px solid var(--grid);animation:sxp-row .32s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--i,0) * 28ms + 60ms)}
@keyframes sxp-row{from{opacity:0;transform:translateY(-5px)}to{opacity:1;transform:none}}
.sxp-r:last-child{border-bottom:0}
.sxp-tk{flex:none;width:22px;height:22px;border-radius:7px;display:grid;place-items:center;background:var(--accent);color:#fff;font:800 13px/1 var(--font);border:0;padding:0;transition:background .15s,box-shadow .15s}
.sxp-tk::after{content:'✓'}
.sxp-r.off .sxp-tk{background:none;box-shadow:inset 0 0 0 1.5px var(--muted)}.sxp-r.off .sxp-tk::after{content:''}
.sxp-r .trip-face{width:24px;height:24px;font-size:11px;transition:opacity .15s}
.sxp-nm{flex:1;min-width:0;font:600 13.5px/1.2 var(--font);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;transition:opacity .15s}
.sxp-r.off .sxp-nm,.sxp-r.off .trip-face,.sxp-r.off .sxp-sh{opacity:.45}
.sxp-st{flex:none;display:inline-flex;align-items:center;border:1px solid var(--grid);border-radius:999px;height:26px}
.sxp-st button{width:19px;height:26px;border:0;background:none;color:var(--muted);font:500 16px/1 var(--font);padding:0}
.sxp-st i{font:700 12px/1 var(--font);font-style:normal;min-width:18px;text-align:center}
.sxp-in{width:72px;flex:none;box-sizing:border-box;text-align:right;padding:5px 7px;border-radius:9px;border:1px solid var(--grid);background:rgba(0,0,0,.12);color:inherit;font:700 13.5px/1.2 var(--font)}
.sxp-in:focus{outline:none;border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
.sxp-in::placeholder{color:var(--muted);font-weight:500}
.sxp-in.auto{color:var(--muted)}
.sxp-in.empty{border-style:dashed}
.sxp-sh{width:58px;flex:none;text-align:right;font:700 14px/1.2 var(--font);font-variant-numeric:tabular-nums}
.sxp-sum{display:flex;align-items:center;gap:7px;margin:8px 12px 0;padding:8px 11px;border-radius:12px;background:color-mix(in srgb,var(--accent) 14%,transparent);font:500 12.5px/1.3 var(--font)}
.sxp-sum b{margin-left:auto;color:var(--accent-fg);font-weight:700;white-space:nowrap}
.sxp-sum.warn{background:color-mix(in srgb,#e0a23a 16%,transparent)}.sxp-sum.warn b{color:#e0a23a}
.sxp-sum.shake{animation:sxp-shake .36s}
@keyframes sxp-shake{20%,60%{transform:translateX(-4px)}40%,80%{transform:translateX(4px)}}
.sxp-tabs{display:flex;gap:3px;margin:9px 12px 0;padding:3px;border-radius:12px;background:var(--grid)}
.sxp-tabs button{flex:1;border:0;background:none;padding:8px 0;border-radius:9px;color:var(--muted);font:600 13px/1 var(--font);transition:background .2s,color .2s}
.sxp-tabs button[aria-selected="true"]{background:var(--accent);color:#fff}
.sxp-ft{display:flex;gap:8px;padding:9px 12px 12px}
.sxp-ft button{flex:1;padding:12px;border-radius:13px;border:1px solid var(--grid);background:none;color:var(--muted);font:600 14px/1 var(--font)}
.sxp-ft button.ok{flex:2;background:var(--accent);border-color:var(--accent);color:#fff;font-weight:700}
.qa-split .ch{transition:transform .25s cubic-bezier(.2,.8,.2,1)}
.qa-split.open .ch{transform:rotate(-90deg)}
.sxp-host .qa-grid{visibility:hidden}
@media (prefers-reduced-motion: reduce){.sxp,.sxp.out,.sxp-r{animation:none}}
`;
const css = () => { if (!document.getElementById('sxp-css')) { const s = document.createElement('style'); s.id = 'sxp-css'; s.textContent = CSS; document.head.appendChild(s); } };

const P = x => Math.round((Number(x) || 0) * 100);              // rupees -> paise
const R = p => p / 100;
const num = s => { const x = Number(String(s == null ? '' : s).replace(/[,₹\s]/g, '')); return isFinite(x) && x > 0 ? x : 0; };
const MAXS = 20;

/* the working state from a split (as phone-add.js keeps it) */
const state = (sp, tev) => {
  const ppl = App.trip.people(tev), keys = ppl.map(p => p.k), s = sp && !sp.none ? sp : {};
  const sh = {}; ppl.forEach(p => { sh[p.k] = Math.max(1, Math.min(MAXS, Math.round(Number(s.w && s.w[p.k]) || p.s || 1))); });
  const inn = {};
  if (s.a) keys.forEach(k => { inn[k] = Number(s.a[k]) > 0; });
  else if (s.w) keys.forEach(k => { inn[k] = Number(s.w[k]) > 0; });
  else keys.forEach(k => { inn[k] = true; });
  const wIn = keys.filter(k => inn[k]).map(k => (s.w ? Number(s.w[k]) : sh[k]));
  const mode = s.a ? 'am' : wIn.length && wIn.every(x => x === wIn[0]) && (s.w || ppl.every(p => p.s === ppl[0].s)) ? 'eq' : 'sh';
  const a = {}; if (s.a) keys.forEach(k => { if (Number(s.a[k]) > 0) a[k] = P(s.a[k]); });
  const main = s.by && keys.indexOf(s.by) >= 0 ? s.by : 'us';
  const pay = {}; if (s.py) Object.keys(s.py).forEach(k => { if (k !== main && keys.indexOf(k) >= 0 && Number(s.py[k]) > 0) pay[k] = P(s.py[k]); });
  if (s.py && s.pf && Number(s.py[main]) > 0) pay[main] = P(s.py[main]);   // what the main payer paid was typed too (pf)
  const typedA = {}; if (s.a && Array.isArray(s.at)) s.at.forEach(k => { if (a[k] > 0) typedA[k] = true; });   // at: the amounts that were typed
  return { keys, ppl, sh, inn, mode, base: mode === 'am' ? (s.b === 'eq' ? 'eq' : 'sh') : mode, a, typedA, main, pay, at: Array.isArray(s.at) };
};
/* and back: the split phone-add.js keeps (py = what was typed; the main payer pays the rest) */
const spec = st => {
  const o = { by: st.main };
  const ins = st.keys.filter(k => st.inn[k]);
  if (st.mode === 'am') { o.a = {}; ins.forEach(k => { if (st.a[k] > 0) o.a[k] = R(st.a[k]); }); o.at = ins.filter(k => st.typedA[k]); if (st.base === 'eq') o.b = 'eq'; }
  else { o.w = {}; ins.forEach(k => { o.w[k] = st.mode === 'eq' ? 1 : st.sh[k]; }); }
  const pk = Object.keys(st.pay).filter(k => st.pay[k] > 0);
  if (pk.length) { o.py = {}; pk.forEach(k => { o.py[k] = R(st.pay[k]); }); if (st.pay[st.main] > 0) o.pf = true; }
  return o;
};
/* Amounts: the people in it and not typed share what is left of the bill, by their weights (paise; the last one takes
   the paise left by rounding) */
const rebalance = (st, T) => {
  const ins = st.keys.filter(k => st.inn[k]);
  st.keys.forEach(k => { if (!st.inn[k]) { delete st.a[k]; delete st.typedA[k]; } });
  const free = ins.filter(k => !st.typedA[k]), wt = k => (st.base === 'eq' ? 1 : st.sh[k]);
  const left = Math.max(0, T - ins.filter(k => st.typedA[k]).reduce((t, k) => t + (st.a[k] || 0), 0));
  const W = free.reduce((t, k) => t + wt(k), 0);
  let rest = left;
  free.forEach((k, i) => { const c = i === free.length - 1 ? rest : Math.round(left * wt(k) / W); st.a[k] = c; rest -= c; });
};
/* everything the table shows, for a bill of T paise */
const work = (st, tev, T) => {
  const sp = spec(st), r = App.trip.resolve(sp, R(T)) || sp;
  const pt = {}; const parts = App.trip.parts(R(T), sp, tev); Object.keys(parts).forEach(k => { pt[k] = P(parts[k]); });
  const paid = {}; const po = App.trip.payOf(r, R(T)); Object.keys(po).forEach(k => { paid[k] = P(po[k]); });
  const splitSum = Object.values(pt).reduce((x, y) => x + y, 0);
  return { sp, r, pt, paid, splitOff: st.mode === 'am' ? T - splitSum : 0, payOff: P(r.off || 0), mine: pt.us || 0, n: st.keys.filter(k => st.inn[k]).length };
};

let cur = null;                                                    // the open panel: {el, close}
const isOpen = () => !!cur;
const close = () => { if (cur) cur.close(); };

const open = ({ d, anchor, tev, sp, whole, onChange, onClose }) => {
  close(); css();
  const st = state(sp, tev), T = P(whole), inr = p => App.inr(R(p));
  const el = document.createElement('div');
  el.className = 'sxp'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'How this spend is split');
  let changed = false;
  const nm = k => (k === 'us' ? 'Us' : App.trip.nameOf(tev, k));

  const row = (k, i) => {
    const on = st.inn[k];
    const share = st.mode === 'am'
      ? '<input class="sxp-in" data-am="' + k + '" type="text" inputmode="decimal" enterkeyhint="done" aria-label="' + esc(nm(k)) + '’s share" placeholder="₹0"' + (on ? '' : ' disabled') + '>'
      : '<span class="sxp-sh" data-shv="' + k + '"></span>';
    const step = st.mode === 'sh' && on ? '<span class="sxp-st"><button type="button" data-st="-1" aria-label="Fewer shares for ' + esc(nm(k)) + '">−</button><i data-shn>×' + st.sh[k] + '</i><button type="button" data-st="1" aria-label="More shares for ' + esc(nm(k)) + '">+</button></span>' : '';
    return '<div class="sxp-r' + (on ? '' : ' off') + '" data-k="' + k + '" style="--i:' + i + '">' +
      '<button type="button" class="sxp-tk" data-tick role="checkbox" aria-checked="' + on + '" aria-label="' + esc(nm(k)) + ' is in this split"></button>' +
      App.trip.face(tev, k) + '<span class="sxp-nm">' + esc(nm(k)) + '</span>' + step +
      '<input class="sxp-in" data-pd="' + k + '" type="text" inputmode="decimal" enterkeyhint="done" aria-label="What ' + esc(nm(k)) + ' paid" placeholder="₹0">' + share + '</div>';
  };
  const TABS = [['eq', 'Equally'], ['sh', 'By shares'], ['am', 'Amounts']];
  const draw = anim => {
    el.innerHTML = '<div class="sxp-sc"><div class="sxp-hd' + (st.mode === 'am' ? ' am' : '') + '"><span class="n" data-cnt></span><span class="p">Paid</span><span class="s">Share</span></div>' +
      '<div class="sxp-rows">' + st.keys.map(row).join('') + '</div></div>' +
      '<div class="sxp-sum" data-sum role="status" aria-live="polite"></div>' +
      '<div class="sxp-tabs" role="tablist">' + TABS.map(([m, l]) => '<button type="button" role="tab" data-mode="' + m + '" aria-selected="' + (st.mode === m) + '">' + l + '</button>').join('') + '</div>' +
      '<div class="sxp-ft"><button type="button" data-none>Not split</button><button type="button" class="ok" data-done>Done</button></div>';
    if (!anim) el.querySelectorAll('.sxp-r').forEach(r => { r.style.animation = 'none'; });
    fill();
  };
  /* the numbers, in place (a box being typed in keeps its text) */
  const fill = () => {
    const w = work(st, tev, T), act = document.activeElement;
    el.querySelector('[data-cnt]').textContent = 'Between · ' + w.n + ' of ' + st.keys.length;
    st.keys.forEach(k => {
      const pd = el.querySelector('[data-pd="' + k + '"]');
      if (pd && pd !== act) {
        const typed = st.pay[k] > 0, v = w.paid[k] || 0;
        pd.value = v > 0 ? inr(v) : '';
        pd.classList.toggle('auto', !typed && v > 0); pd.classList.toggle('empty', !(v > 0));
      }
      const sv = el.querySelector('[data-shv="' + k + '"]'); if (sv) sv.textContent = st.inn[k] ? (T ? inr(w.pt[k] || 0) : '—') : '—';
      const am = el.querySelector('[data-am="' + k + '"]'); if (am && am !== act) am.value = st.inn[k] && st.a[k] > 0 ? inr(st.a[k]) : '';
    });
    const sum = el.querySelector('[data-sum]'), bad = problem(w);
    sum.classList.toggle('warn', !!bad);
    if (bad) sum.innerHTML = '<span aria-hidden="true">!</span><span>' + esc(bad) + '</span>';
    else if (!T) sum.innerHTML = '<span>Type the amount to see the shares</span>';
    else {
      const net = (w.paid.us || 0) - w.mine;
      sum.innerHTML = '<span aria-hidden="true">✓</span><span>All ' + esc(inr(T)) + ' paid</span><b>' + esc(net > 0 ? 'you get back ' + inr(net) : net < 0 ? 'you owe ' + inr(-net) : 'all square') + '</b>';
    }
    return w;
  };
  const problem = w => {
    if (!w.n) return 'Tick at least one person';
    if (!T) return '';
    if (w.splitOff > 0) return inr(w.splitOff) + ' still to split';
    if (w.splitOff < 0) return inr(-w.splitOff) + ' more than ' + inr(T) + ' split';
    if (w.payOff > 0) return inr(w.payOff) + ' of ' + inr(T) + ' not paid by anyone';
    if (w.payOff < 0) return 'Paid ' + inr(-w.payOff) + ' more than ' + inr(T);
    if (!(w.mine > 0) && !(w.paid.us > 0)) return 'Neither paid by you nor shared with you';
    return '';
  };
  const tell = () => { changed = true; const w = fill(); onChange(spec(st), w); anchor.classList.add('open'); };   // the sheet redraws its line (and drops 'open')

  el.addEventListener('click', e => {
    const t = e.target;
    const r = t.closest('.sxp-r'), k = r && r.dataset.k;
    if (t.closest('[data-tick]')) {
      st.inn[k] = !st.inn[k];
      if (st.inn[k] && st.mode === 'am') delete st.typedA[k];
      if (st.mode === 'am') rebalance(st, T);
      const keep = el.querySelector('.sxp-sc').scrollTop; draw(false); el.querySelector('.sxp-sc').scrollTop = keep; return tell();
    }
    const sb = t.closest('[data-st]');
    if (sb) { st.sh[k] = Math.max(1, Math.min(MAXS, st.sh[k] + Number(sb.dataset.st))); r.querySelector('[data-shn]').textContent = '×' + st.sh[k]; return tell(); }
    const tb = t.closest('[data-mode]');
    if (tb && tb.dataset.mode !== st.mode) {
      const m = tb.dataset.mode;
      if (m === 'am') { const w = work(st, tev, T); st.base = st.mode; st.a = Object.assign({}, w.pt); st.typedA = {}; }
      else st.base = m;
      st.mode = m; const keep = el.querySelector('.sxp-sc').scrollTop; draw(false); el.querySelector('.sxp-sc').scrollTop = keep; return tell();
    }
    if (t.closest('[data-none]')) { onChange({ by: 'us', none: true }); return shut(); }
    if (t.closest('[data-done]')) {
      const w = work(st, tev, T), bad = problem(w);
      if (bad) { const s = el.querySelector('[data-sum]'); s.classList.remove('shake'); void s.offsetWidth; s.classList.add('shake'); return; }
      if (!changed && sp && !sp.none) return shut();
      onChange(spec(st), w); return shut();
    }
  });
  el.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.pd) { const k = t.dataset.pd, v = P(num(t.value)); if (v > 0) st.pay[k] = v; else delete st.pay[k]; t.classList.toggle('auto', false); t.classList.toggle('empty', !(v > 0)); return tell(); }
    if (t.dataset.am) { const k = t.dataset.am; if (String(t.value).trim() === '') delete st.typedA[k]; else { st.typedA[k] = true; st.a[k] = P(num(t.value)); } rebalance(st, T); return tell(); }
  });
  el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) e.target.blur(); });
  /* a box the panel filled in empties when tapped (its amount stays as the hint), so typing replaces it; one you typed
     shows its plain number, all selected */
  el.addEventListener('focusin', e => {
    const t = e.target; if (!t.matches('input')) return;
    const k = t.dataset.pd || t.dataset.am, typed = t.dataset.pd ? st.pay[k] > 0 : !!st.typedA[k], v = num(t.value);
    t.classList.remove('auto');
    if (!typed) { t.placeholder = v ? inr(P(v)) : '₹0'; t.value = ''; }
    else { t.value = v ? String(v) : ''; setTimeout(() => { try { t.setSelectionRange(0, t.value.length); } catch (x) { /* fine */ } }, 0); }
  });
  el.addEventListener('focusout', e => { const t = e.target; if (t.matches('input')) { t.placeholder = '₹0'; setTimeout(() => { if (!gone) fill(); }, 0); } });

  /* placed right under the split line, as tall as the sheet below it allows (the table scrolls inside when it must) */
  const place = () => {
    const dr = d.getBoundingClientRect(), r = anchor.getBoundingClientRect();
    el.style.top = (r.bottom - dr.top + 4) + 'px';
    el.style.height = Math.max(260, dr.bottom - r.bottom - 12) + 'px';
  };
  let gone = false;
  const shut = () => {
    if (gone) return; gone = true;
    anchor.classList.remove('open'); anchor.setAttribute('aria-expanded', 'false');
    if (cur && cur.el === el) cur = null;
    const end = () => { el.remove(); d.classList.remove('sxp-host'); window.removeEventListener('resize', place); if (onClose) onClose(); };
    if (App.reduced()) end(); else { el.classList.add('out'); setTimeout(end, 190); }
  };
  if (st.mode === 'am' && st.at) rebalance(st, T);                   // typed amounts stay; the rest fits the bill (an older split: as saved)
  draw(true);
  d.appendChild(el); d.classList.add('sxp-host'); place();
  window.addEventListener('resize', place);
  el._close = shut;                                                 // a tap outside the sheet closes it the proper way (core/core.js bsheet)
  anchor.classList.add('open'); anchor.setAttribute('aria-expanded', 'true');
  cur = { el, close: shut };
  return cur;
};

App.splitPanel = { on: () => !!(App.features && App.features.on('splits')), open, close, isOpen, state, spec, rebalance, work };
})();
