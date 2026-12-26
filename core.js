/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — shared core of the app's screens (window.App): formatting, API, dialogs, theme, bottom sheet, router.
   Beside it: core-icons.js (line icons), core-places.js (going back), core-motion.js (screen changes, rolling numbers), core-away.js (put away).
   The screens themselves are in the phone*.js files (shared parts in phone.js); paid features are listed in features.js. */
(function () {
'use strict';
const App = window.App = {};
// a photo that won't load is taken away (img data-gone); no inline handlers, so the page's CSP allows no inline code
document.addEventListener('error', e => { const t = e.target; if (t && t.tagName === 'IMG' && t.hasAttribute('data-gone')) t.remove(); }, true);
const pages = {};
let current = null, wanted = null;                        // the page asked for last: its name and its address

/* ---------- formatting ---------- */
const MN = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
App.MN = MN;
App.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* an amount exactly as entered: whole rupees as ₹2,033, with paise always two places, ₹2,033.05 (never rounded away) */
App.num2 = v => { const r = Math.round((Number(v) || 0) * 100) / 100, a = Math.abs(r), f = Math.abs(a - Math.round(a)) > 0.004;
  return a.toLocaleString('en-IN', { minimumFractionDigits: f ? 2 : 0, maximumFractionDigits: 2 }); };
App.inr = v => { const r = Math.round((Number(v) || 0) * 100) / 100; return (r < 0 ? '−' : '') + '₹' + App.num2(r); };
/* Indian grouping on a typed amount: '1250000' -> '12,50,000', '-4500.5' -> '-4,500.5' (two decimals at most) */
const groupIn = i => (i.length <= 3 ? i : i.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + i.slice(-3));
App.groupINR = s => {
  s = String(s == null ? '' : s); const neg = /^\s*[-−]/.test(s); s = s.replace(/[^\d.]/g, '');
  const k = s.indexOf('.'); let i = k < 0 ? s : s.slice(0, k); const f = k < 0 ? null : s.slice(k + 1).replace(/\./g, '').slice(0, 2);
  i = i.replace(/^0+(?=\d)/, '');
  const out = (i ? groupIn(i) : f !== null ? '0' : '') + (f !== null ? '.' + f : '');
  return (neg ? '-' : '') + out;
};
/* a typed amount as a number: '1,250 ₹' -> 1250, '−₹4,500' (as App.inr prints it) -> -4500; NaN when empty or not a number */
App.amt = s => { const t = String(s == null ? '' : s).replace(/[,₹\s]/g, '').replace(/−/g, '-'); const n = t === '' ? NaN : Number(t); return isFinite(n) ? n : NaN; };
/* every box for an amount (data-money) gets its commas as you type, the cursor staying where it was */
document.addEventListener('input', e => {
  const i = e.target;
  if (!(i instanceof HTMLInputElement) || !i.hasAttribute('data-money')) return;
  const pos = i.selectionStart == null ? i.value.length : i.selectionStart, before = i.value.slice(0, pos).replace(/[^\d.\-]/g, '').length;
  const v = App.groupINR(i.value);
  if (v === i.value) return;
  i.value = v;
  let n = 0, p = 0; while (p < v.length && n < before) { if (/[\d.\-]/.test(v[p])) n++; p++; }
  try { i.setSelectionRange(p, p); } catch (ex) { /* not a text box */ }
}, true);
App.lakh = (v, dp = 2) => { v = Number(v) || 0; if (Math.abs(v) < 1e5) return App.inr(v); const a = Math.abs(v); return (v < 0 ? '−' : '') + '₹' + (a >= 1e7 ? (a / 1e7).toFixed(2) + ' Cr' : (a / 1e5).toFixed(dp) + 'L'); };
/* highlights and totals: ₹7,500 · ₹12.47L · ₹1.53 Cr. Where the detail matters (entries, Activity, a bucket's entries,
   the entry screen) amounts use App.inr: in full, paise included. */
/* whole rupees, the same above and below zero: Math.round alone makes −33,710.5 into −33,710 but 33,710.5 into 33,711 */
App.whole = v => { const n = Number(v) || 0; return n < 0 ? -Math.round(-n) || 0 : Math.round(n); };
App.money = v => (Math.abs(Number(v) || 0) >= 1e5 ? App.lakh(v) : App.inr(App.whole(v)));   // short: whole rupees (tiles cut ₹16,645.54 off)
App.dmy = iso => { if (!iso) return ''; const [y, m, d] = iso.slice(0, 10).split('-'); return d + '-' + m + '-' + y; };
App.date = iso => { if (!iso) return ''; const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return d + ' ' + MN[m - 1] + ' ' + y; };
App.month = ym => { if (!ym) return ''; const [y, m] = ym.split('-').map(Number); return MN[m - 1] + ' ' + y; };
App.dm = iso => { if (!iso) return ''; const [, m, d] = String(iso).slice(0, 10).split('-').map(Number); return d + ' ' + MN[m - 1]; };   // '5 Mar', read from the string (no time zone)
App.mIx = ym => Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1;   // 'YYYY-MM' (or a date) as a month count, for month maths
App.monthsBetween = (a, b) => App.mIx(b) - App.mIx(a);              // whole months from a to b ('2026-03', '2026-12' -> 9)
App.plural = (n, one, many) => n + ' ' + (n === 1 ? one : (many || one + 's'));   // '1 entry' · '3 entries'
/* a JSON value kept on this phone: the default when missing or unreadable; set to null (or undefined) removes it */
App.jget = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
App.jset = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } };
App.today = () => (App.opt && App.opt.today) || new Date().toISOString().slice(0, 10);
/* p100: the app left open (or in the background) past midnight: today moves on, and the screen shows the new day.
   Today is India's date, as the family's data counts it (google/client/engine/shim.js TZ). */
App.todayCheck = () => {
  if (!App.opt || !App.opt.today || document.visibilityState === 'hidden') return;
  const now = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  if (now > App.opt.today) { App.opt.today = now; App.events = null; if (App.refresh) App.refresh(); }
};
document.addEventListener('visibilitychange', () => App.todayCheck());
setInterval(() => App.todayCheck(), 60000);
App.ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
App.monthStart = iso => iso.slice(0, 7) + '-01';
App.monthEnd = iso => { const [y, m] = iso.split('-').map(Number); return App.ymd(new Date(y, m, 0)); };
App.addMonths = (ym, n) => { const [y, m] = ym.split('-').map(Number); const i = y * 12 + m - 1 + n; return Math.floor(i / 12) + '-' + String(i % 12 + 1).padStart(2, '0'); };
App.label = s => String(s || '').replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
/* When in the month a recurring row comes (its "day"): 1-31 a fixed day, 32 the last day, 40 the first working day,
   41 the last working day (Monday to Friday), 100 + n*10 + w the n-th weekday w (n 1-4, 5 = last; w 0 Sun .. 6 Sat).
   The same codes as google/server/ledger.js recDayOf_. App.dayRule.mount(host, code, onChange) draws the picker. */
const WDS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], WDL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const NTH = ['', 'first', 'second', 'third', 'fourth', 'last'], NTHS = ['', '1st', '2nd', '3rd', '4th', 'Last'];
const drParse = c => {
  c = Math.round(Number(c)) || 1;
  if (c >= 1 && c <= 31) return { k: 'day', d: c };
  if (c === 32) return { k: 'end' };
  if (c === 40) return { k: 'fwd' };
  if (c === 41) return { k: 'lwd' };
  const n = Math.floor((c - 100) / 10), w = c % 10;
  if (c > 100 && n >= 1 && n <= 5 && w <= 6) return { k: 'wk', n, w };
  return { k: 'day', d: 1 };
};
const drCode = r => (r.k === 'day' ? Math.min(31, Math.max(1, Math.round(Number(r.d) || 1))) : r.k === 'end' ? 32 : r.k === 'fwd' ? 40 : r.k === 'lwd' ? 41 : 100 + (r.n || 1) * 10 + (r.w == null ? 1 : r.w));
App.dayRule = {
  parse: drParse, code: drCode,
  /** 'on day 5' · 'on the last working day' · 'on the first Tuesday' */
  label: c => { const r = drParse(c); return r.k === 'day' ? 'on day ' + r.d : r.k === 'end' ? 'on the last day' : r.k === 'fwd' ? 'on the first working day' : r.k === 'lwd' ? 'on the last working day' : 'on the ' + NTH[r.n] + ' ' + WDL[r.w]; },
  /** the day of the month it falls on in month mo (1-12) of year y */
  dayIn: (c, y, mo) => {
    const dim = new Date(y, mo, 0).getDate(), dow = d => new Date(y, mo - 1, d).getDay(), r = drParse(c);
    if (r.k === 'day') return Math.min(r.d, dim);
    if (r.k === 'end') return dim;
    if (r.k === 'fwd' || r.k === 'lwd') { let d = r.k === 'fwd' ? 1 : dim; while (dow(d) === 0 || dow(d) === 6) d += r.k === 'fwd' ? 1 : -1; return d; }
    if (r.n === 5) { let d = dim; while (dow(d) !== r.w) d--; return d; }
    let d = 1; while (dow(d) !== r.w) d++;
    return Math.min(d + (r.n - 1) * 7, dim);
  },
  mount(host, code, onChange) {
    let r = drParse(code);
    const chip = (attr, val, label, on) => '<button type="button" class="pchip" ' + attr + '="' + val + '" aria-pressed="' + !!on + '">' + label + '</button>';
    const draw = () => {
      host.innerHTML = '<div class="ph-wrap dr-kinds">' + [['day', 'A fixed day'], ['fwd', 'First working day'], ['lwd', 'Last working day'], ['end', 'Last day'], ['wk', 'A weekday']]
        .map(([k, l]) => chip('data-drk', k, l, r.k === k)).join('') + '</div>' +
        (r.k === 'day' ? '<div class="dr-day"><span>Day</span><input type="text" inputmode="numeric" maxlength="2" data-drd value="' + r.d + '" aria-label="Day of the month"><span>of the month</span></div>' : '') +
        (r.k === 'wk' ? '<div class="ph-wrap dr-row">' + [1, 2, 3, 4, 5].map(n => chip('data-drn', n, NTHS[n], r.n === n)).join('') + '</div>' +
          '<div class="ph-wrap dr-row">' + [1, 2, 3, 4, 5, 6, 0].map(w => chip('data-drw', w, WDS[w], r.w === w)).join('') + '</div>' : '') +
        '<div class="dr-say">Comes ' + App.esc(App.dayRule.label(drCode(r))) + (r.k === 'fwd' || r.k === 'lwd' ? ' (Monday to Friday)' : '') + '</div>';
    };
    const set = x => { r = Object.assign(r, x); draw(); if (onChange) onChange(drCode(r)); };
    host.addEventListener('click', e => {
      const k = e.target.closest('[data-drk]'); if (k) return set(k.dataset.drk === 'wk' ? { k: 'wk', n: r.n || 1, w: r.w == null ? 1 : r.w } : k.dataset.drk === 'day' ? { k: 'day', d: r.d || 1 } : { k: k.dataset.drk });
      const n = e.target.closest('[data-drn]'); if (n) return set({ n: Number(n.dataset.drn) });
      const w = e.target.closest('[data-drw]'); if (w) return set({ w: Number(w.dataset.drw) });
    });
    host.addEventListener('input', e => {
      if (!e.target.matches('[data-drd]')) return;
      e.target.value = e.target.value.replace(/\D/g, '').slice(0, 2);
      const d = Number(e.target.value);
      if (d >= 1 && d <= 31) { r.d = d; host.querySelector('.dr-say').textContent = 'Comes ' + App.dayRule.label(drCode(r)); if (onChange) onChange(drCode(r)); }
    });
    draw();
    if (onChange) onChange(drCode(r));
    return { get code() { return drCode(r); } };
  },
};

/* ---------- API ---------- */
/* App.transport(method, url, body) -> Promise<data>: set by google/client/bridge.js (the copy on this phone, synced with Google). */
App.transport = null;
async function call(method, url, body) {
  if (!App.transport) throw new Error('The app is still starting. Try again in a moment.');
  const d = await App.transport(method, url, body);
  if (method !== 'GET') App.changed();
  return d;
}
/* something was saved on this phone, or a sync brought changes (google/client/bridge.js): 'rp-data' on window, for
   what keeps watch on the data (the Notifications page's wallet alerts and 7 am list, phone-notify.js) */
App.changed = () => { try { window.dispatchEvent(new Event('rp-data')); } catch (e) { /* ignore */ } };
App.api = { get: u => call('GET', u), post: (u, b) => call('POST', u, b || {}), put: (u, b) => call('PUT', u, b || {}), del: u => call('DELETE', u) };
App.qs = o => Object.entries(o).filter(([, v]) => v !== '' && v != null).map(([k, v]) => encodeURIComponent(k) + '=' + encodeURIComponent(v)).join('&');

/* ---------- lookups (people, accounts, categories, loans, savings places) ---------- */
let catsAsked = false;
App.loadOptions = async () => {
  App.opt = await App.api.get('/api/options');
  if (!catsAsked && App.opt.settings && App.opt.settings.cats_ready === false) {   // ready-to-use categories, once per family
    catsAsked = true;
    try { const r = await App.api.post('/api/categories/defaults', {}); if (r && r.added) App.opt = await App.api.get('/api/options'); }
    catch (e) { /* next time the app opens */ }
  }
  if (App.gold) await App.gold.load();                              // who has Gold (core/gold.js): the page drawn next needs to know
  if (App.sharePhoto) setTimeout(App.sharePhoto, 2000);
  return App.opt;
};
const lst = (arr, pick, lab) => (arr || []).filter(x => x.active !== 0 && (!pick || pick(x))).map(x => ({ value: x.id, label: lab ? lab(x) : x.name }));
App.people = () => lst(App.opt.people);
/* who can pay or receive money: the people marked as earning (Family › Earns). Someone who doesn't earn (a child, say)
   is never offered as "Paid by", only as "Paid for". Everyone when nobody is marked. */
App.payers = () => { const all = ((App.opt && App.opt.people) || []).filter(p => p.active !== 0), e = all.filter(p => p.earns); return e.length ? e : all; };
App.isPayer = id => App.payers().some(p => String(p.id) === String(id));
App.accounts = pick => lst(App.opt.accounts, pick, a => a.name);
App.cards = () => App.accounts(a => a.kind === 'card');
App.categories = type => lst(App.opt.categories, c => !type || c.type === type);
App.loans = () => lst(App.opt.loans);
App.choices = name => (App.opt.choices[name] || []).map(v => ({ value: v, label: App.label(v) }));
App.nameOf = (kind, id) => { const x = (App.opt[kind] || []).find(r => r.id === Number(id)); return x ? x.name : ''; };
App.ensureCategory = async (name, type) => { const r = await App.api.post('/api/categories/ensure', { name, type }); if (r.created) await App.loadOptions(); return r.row.id; };

/* ---------- toast / confirm / form dialog ---------- */
let toastT;
App.toast = (msg, bad) => { const t = document.getElementById('toast'); t.innerHTML = '<span class="t-i" aria-hidden="true">' + (bad ? '!' : '✓') + '</span><span>' + App.esc(msg) + '</span>'; t.classList.toggle('bad', !!bad); t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), bad ? 3600 : 2400); };
App.fail = e => App.toast(e && e.message ? e.message : String(e), true);
/* Questions and small forms are bottom sheets like everything else (never the browser's own grey boxes).
   App.confirm(message, { okLabel, danger, title }) -> Promise<boolean> */
App.confirm = (message, { okLabel = 'OK', danger = false, title = 'Are you sure?', cancelLabel = 'Cancel' } = {}) => new Promise(resolve => {
  let yes = false;
  const d = App.bsheet({ title, cls: 'qa cf-sheet', focus: false, onClose: () => resolve(yes),
    body: '<p class="cf-msg">' + App.esc(message) + '</p>' +
      '<div class="qa-foot"><button type="button" class="btn" data-bs-close>' + App.esc(cancelLabel) + '</button>' +
      '<button type="button" class="btn ' + (danger ? 'danger' : 'primary') + '" data-ok>' + App.esc(okLabel) + '</button></div>' });
  d.querySelector('[data-ok]').onclick = () => { yes = true; d.close2(); };
});
/* Hints on form fields (#hints): an (i) by the label; a tap shows the hint as a bubble over the form, which fades by itself
   (a few seconds, longer for a longer hint) or at the next tap or scroll. Nothing in the form moves. The text is kept in the
   field's hidden .hint (a live hint is redrawn there as you type), read when the (i) is tapped. */
/** the (i) of the whole app, one drawing: a ring with a slanted i in the middle, drawn (not a letter of the phone's font), so the same on every phone (its look: .hi-i and .ph-info, the house rules at the end of app.css) */
App.iMark = '<svg class="i-mk" viewBox="0 0 24 24" aria-hidden="true"><circle class="r" cx="12" cy="12" r="10"/><g transform="translate(-1.17 -.85) scale(1.08)"><circle cx="13.3" cy="7.3" r="1.45"/><path d="M9.9 11.1c1.2-.05 2.5-.35 3.5-.8.2-.1.4.05.35.25l-1.45 5.2c-.15.55.05.8.45.65.3-.1.55-.3.8-.55.2-.2.6.05.4.35-.75 1.1-1.75 1.75-2.75 1.75-1.15 0-1.6-.8-1.3-1.9l1.05-3.75c.1-.4-.05-.55-.4-.55h-.6c-.4 0-.4-.6-.05-.65z"/></g></svg>';
App.hintBtn = (label, hidden) => '<button type="button" class="hi-i" data-hint-btn aria-label="' + App.esc('About ' + label) + '"' + (hidden ? ' hidden' : '') + '>' + App.iMark + '</button>';
/* hidden hint texts stay readable to a screen reader: the field's box and its (i) are described by them */
/** a Google account too long for its box: a little smaller first (never under 13), then a line of its own under the label, so the whole address is seen */
App.fitMail = root => root.querySelectorAll('.pss-row > input[type=email]').forEach(i => {
  const row = i.parentElement, over = () => i.scrollWidth > i.clientWidth + 1, size = s => i.style.setProperty('font-size', s + 'px', 'important');
  i.style.removeProperty('font-size'); row.classList.remove('own');
  const full = Math.round(parseFloat(getComputedStyle(i).fontSize));
  for (let s = full - 1; s >= 13 && over(); s--) size(s);
  if (!over()) return;
  i.style.removeProperty('font-size'); row.classList.add('own');
  for (let s = full - 1; s >= 12 && over(); s--) size(s);
});
App.hintWire = root => {
  let n = 0;
  root.querySelectorAll('.hi-src').forEach(h => {
    const f = h.parentElement; if (!h.id) h.id = 'hi_' + Date.now().toString(36) + '_' + (n++);
    f.querySelectorAll('[data-hint-btn], input, select, .pss-dd, textarea').forEach(c => c.setAttribute('aria-describedby', h.id));
  });
};
(() => {
  let tip = null, timer = 0, owner = null, shownAt = 0;
  const hide = () => {
    clearTimeout(timer); if (!tip) return;
    const t = tip; tip = null; if (owner) owner.setAttribute('aria-expanded', 'false'); owner = null;
    t.classList.remove('on'); setTimeout(() => t.remove(), 180);
  };
  const place = () => {                                              // above the (i) if it fits, else below; never out of the sheet
    if (!tip || !owner || !owner.isConnected) return hide();
    const t = tip, host = t.parentElement, hr = host === document.body ? { left: 0, right: innerWidth, top: 0, bottom: innerHeight } : host.getBoundingClientRect();
    const br = owner.getBoundingClientRect(), pad = 12, gap = 10;
    const top0 = Math.max(hr.top, 0) + 8, bot0 = Math.min(hr.bottom, innerHeight) - 8;
    const tx = t.querySelector('.hi-tx'); tx.style.maxHeight = ''; tx.classList.remove('cut'); const w = t.offsetWidth; let hh = t.offsetHeight;
    let left = br.left + br.width / 2 - w / 2; left = Math.max(hr.left + pad, Math.min(left, hr.right - pad - w));
    const upRoom = br.top - gap - top0, downRoom = bot0 - br.bottom - gap;
    const above = hh <= upRoom || (hh > downRoom && upRoom >= downRoom);
    const room = above ? upRoom : downRoom;
    if (hh > room) { tx.style.maxHeight = Math.max(40, room - (hh - tx.offsetHeight)) + 'px'; tx.classList.add('cut'); hh = t.offsetHeight; }   // a long hint on a short screen: cut, not off the sheet
    t.classList.toggle('below', !above);
    const ox = host === document.body ? scrollX : -hr.left + host.scrollLeft, oy = host === document.body ? scrollY : -hr.top + host.scrollTop;
    t.style.left = Math.round(left + ox) + 'px';
    t.style.top = Math.round((above ? br.top - gap - hh : br.bottom + gap) + oy) + 'px';
    t.querySelector('i').style.left = Math.round(Math.max(10, Math.min(w - 22, br.left + br.width / 2 - left - 6))) + 'px';
  };
  const show = btn => {
    const src = btn.closest('.pss-f, .cf-f, .bs-head, .hi-f'), h = src && src.querySelector('.hi-src');
    const html = h ? h.innerHTML.trim() : '';
    if (!html) return;
    const host = btn.closest('dialog') || document.body;
    const t = document.createElement('div'); t.className = 'hi-tip'; t.setAttribute('role', 'tooltip'); t.innerHTML = '<div class="hi-tx">' + html + '</div><i></i>';
    host.appendChild(t);
    tip = t; owner = btn; shownAt = Date.now(); btn.setAttribute('aria-expanded', 'true');
    place();
    requestAnimationFrame(() => t.classList.add('on'));
    timer = setTimeout(hide, Math.min(16000, 2500 + t.textContent.length * 55));   // time to read it (about 18 letters a second), then it goes
  };
  // a tap on the (i) keeps the keyboard where it is: the box being typed in keeps its focus
  document.addEventListener('pointerdown', e => { const b = e.target.closest && e.target.closest('[data-hint-btn]'); if (b && document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) e.preventDefault(); }, true);
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-hint-btn]');
    if (b) { e.preventDefault(); e.stopPropagation(); const again = owner === b && tip; hide(); if (!again) show(b); return; }
    if (tip) hide();
    const lw = e.target.classList && e.target.classList.contains('hi-lw') && e.target.querySelector('label');   // the space beside a label still opens its box
    if (lw) { lw.click(); const c = lw.htmlFor && document.getElementById(lw.htmlFor); if (c && document.activeElement !== c && !c.disabled) c.focus(); }
  }, true);
  const moved = () => { if (!tip) return; if (Date.now() - shownAt < 900) place(); else hide(); };   // the keyboard closing just after a tap moves the sheet: follow it
  document.addEventListener('scroll', moved, true);
  window.addEventListener('resize', moved);
  if (window.visualViewport) visualViewport.addEventListener('resize', moved);
  document.addEventListener('keydown', e => {
    if (!tip) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); }   // Esc closes the bubble, not the sheet under it
    hide();
  }, true);
  document.addEventListener('close', () => { if (tip) hide(); }, true);
})();
/* A small form in a sheet. fields: [{name,label,type,value,options,required,full,hint}] -> Promise<values or null> */
App.form = ({ title, fields, submit = 'Save', onSubmit }) => new Promise(resolve => {
  let result = null;
  const body = fields.map(f => {
    const v = f.value == null ? '' : f.value, id = 'cf_' + f.name;
    const inp = f.type === 'select'
      ? '<select id="' + id + '" name="' + f.name + '">' + (f.required ? '' : '<option value=""></option>') + (f.options || []).map(o => '<option value="' + App.esc(o.value) + '"' + (String(o.value) === String(v) ? ' selected' : '') + '>' + App.esc(o.label) + '</option>').join('') + '</select>'
      : f.type === 'date' ? App.dateInput(' id="' + id + '" name="' + f.name + '"', v)
      : '<input id="' + id + '" name="' + f.name + '" type="text" autocomplete="off" placeholder="' + (f.type === 'money' ? '₹0' : 'Type here') + '"' + (f.type === 'money' ? ' inputmode="decimal" data-money' : '') + ' value="' + App.esc(f.type === 'money' && v !== '' ? App.groupINR(v) : v) + '">';
    const lab = '<label class="pss-rl" for="' + id + '">' + App.esc(f.label) + '</label>';   // a line like on every other form: the name on the left, what is typed on the right
    return '<div class="pss-f pss-row">' + (f.hint ? '<span class="hi-lw">' + lab + App.hintBtn(f.label) + '</span>' : lab) + inp + (f.hint ? '<div class="hint hi-src">' + App.esc(f.hint) + '</div>' : '') + '</div>';
  }).join('');
  const d = App.bsheet({ title, cls: 'qa cf-sheet', focus: false, onClose: () => resolve(result),
    body: '<form class="cf-form" novalidate><div class="pss-ff">' + body + '</div><div class="qa-err" role="alert" data-err></div>' +
      '<div class="qa-foot"><button type="button" class="btn" data-bs-close>Cancel</button><button type="submit" class="btn primary">' + App.esc(submit) + '</button></div></form>' });
  const form = d.querySelector('form'), err = d.querySelector('[data-err]');
  App.hintWire(form);
  form.onsubmit = async e => {
    e.preventDefault();
    const v = {};
    fields.forEach(f => { const el = form.elements[f.name], x = el ? el.value : '';
      v[f.name] = f.type === 'money' ? (String(x).trim() === '' ? '' : App.amt(x)) : f.type === 'date' ? App.toIso(x) : x; });
    const miss = fields.find(f => f.required && (v[f.name] === '' || v[f.name] == null || (typeof v[f.name] === 'string' && !v[f.name].trim())));
    if (miss) { err.textContent = miss.label + ' is required'; return; }
    const bad = fields.find(f => f.type === 'money' && v[f.name] !== '' && !isFinite(v[f.name]));
    if (bad) { err.textContent = bad.label + ' must be a number'; return; }
    try { const r = onSubmit ? await onSubmit(v) : undefined; result = r === undefined || r === null ? v : r; d.close2(); }
    catch (ex) { err.textContent = ex.message; }
  };
  form.addEventListener('input', () => { err.textContent = ''; });     // what was missing is being typed
  const first = form.querySelector('input:not([data-date]), select');
  if (first) setTimeout(() => first.focus(), 60);
});

/* Remember the month picked on Home and Activity (for this session). */
App.range = (key, def) => { try { const r = JSON.parse(sessionStorage.getItem('ff.range.' + key) || 'null'); if (r && r.from) return r; } catch (e) { /* ignore */ } return def || { from: App.monthStart(App.today()), to: App.monthEnd(App.today()) }; };
App.saveRange = (key, r) => { try { sessionStorage.setItem('ff.range.' + key, JSON.stringify(r)); } catch (e) { /* ignore */ } };

/* ---------- savings kinds ---------- */
const SAV_KINDS = { mutual_fund: 'Mutual fund', ppf: 'PPF', epf: 'EPF', nps: 'NPS', stocks: 'Stocks', fd: 'FD', rd: 'RD', gold: 'Gold', other: 'Other' };
App.savingsKinds = () => Object.keys(SAV_KINDS).map(k => ({ value: k, label: SAV_KINDS[k] }));

/* ---------- extra Settings screens added by other files (bridge-pin.js: PINs) ---------- */
App.settingsTabs = [];
App.settingsTab = (id, def) => { App.settingsTabs.push({ id, ...def }); App.settingsTabs.sort((a, b) => (a.order || 50) - (b.order || 50)); if (current === 'settings') App.refresh(); };

/* ---------- theme: Light · Dark · Follow phone (localStorage ff.theme = light | dark | auto) ---------- */
const THEMES = [['light', 'Light'], ['dark', 'Dark'], ['auto', 'Follow phone']];
const mqDark = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
App.themePref = () => { try { const v = localStorage.getItem('ff.theme'); return THEMES.some(t => t[0] === v) ? v : 'auto'; } catch (e) { return 'auto'; } };
App.applyTheme = () => {
  const p = App.themePref(), t = p === 'auto' ? (mqDark && mqDark.matches ? 'dark' : 'light') : p, root = document.documentElement;
  root.dataset.theme = t; root.dataset.themePref = p;
  document.querySelectorAll('[data-theme-seg] button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.themeSet === p)));
};
App.setTheme = p => { try { localStorage.setItem('ff.theme', p); } catch (e) { /* ignore */ } App.applyTheme(); };
App.themeSeg = () => '<div class="tseg" role="radiogroup" aria-label="Theme" data-theme-seg>' + THEMES.map(([k, l]) =>
  '<button type="button" role="radio" data-theme-set="' + k + '" aria-checked="' + (App.themePref() === k) + '">' + l + '</button>').join('') + '</div>';
if (mqDark) { if (mqDark.addEventListener) mqDark.addEventListener('change', App.applyTheme); else mqDark.addListener(App.applyTheme); }
document.addEventListener('click', e => { const b = e.target.closest('[data-theme-set]'); if (b) App.setTheme(b.dataset.themeSet); });
App.applyTheme();

/* ---------- screens, avatar menu, bottom sheet ---------- */
/* App.phonePage(name, { title, render(el, ctx), after(el) }) — the screen for #/name. */
App.phonePage = (name, def) => { pages[name] = def; if (current === name) App.refresh(); };
/* a person's Google photo (#29): each phone saves its own to the family's Sheet after sign-in; the initial shows when there is none or it cannot load */
App.photoOf = id => {
  const p = ((App.opt && App.opt.people) || []).find(x => String(x.id) === String(id)), me = App.me();
  let ph = p && p.photo;
  if (!ph && me && String(me.id) === String(id) && App.profile) ph = App.profile.photo;
  return ph && /^https:\/\//.test(ph) ? '<img class="pf" src="' + App.esc(ph) + '" alt="" referrerpolicy="no-referrer" loading="lazy" data-gone>' : '';
};
/* a person as a round: the photo, else the initial on their colour (you: the app's colour) */
App.face = (id, cls) => {
  const p = ((App.opt && App.opt.people) || []).find(x => String(x.id) === String(id)), n = (p && p.name) || '?', me = App.me();
  return '<span class="' + (cls ? cls + ' ' : '') + 'face"' + (me && String(me.id) === String(id) ? '' : ' style="--av:' + App.hue(n) + '"') + '>' + App.esc(n.trim().charAt(0).toUpperCase()) + App.photoOf(id) + '</span>';
};
let photoSent = '';
App.sharePhoto = () => {                                             // my Google photo into my row of people, so the family sees it
  const me = App.me(), ph = App.profile && App.profile.photo;
  if (!me || !ph || me.photo === ph || photoSent === ph || !/^https:\/\//.test(ph)) return;
  photoSent = ph;
  App.api.post('/api/me/photo', { photo: ph }).then(() => { me.photo = ph; }).catch(() => { photoSent = ''; });
};
App.me = () => { const id = App.opt && App.opt.me && App.opt.me.person_id; return id ? (App.opt.people || []).find(p => p.id === Number(id)) || null : null; };
const USER_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>';
/* the round button top right: the Google account's photo when signed in with Google (App.profile, google/client/bridge.js),
   otherwise the first letter of this person's name */
App.profile = null;
App.avatar = () => {
  const p = App.me(), pr = App.profile, name = (pr && pr.name) || (p && p.name) || '';
  const letter = name ? App.esc(name.trim().charAt(0).toUpperCase()) : USER_SVG;
  return '<button type="button" class="ph-av" data-avatar aria-label="' + App.esc((name ? name + ': ' : '') + 'menu, settings and theme') + '" title="Settings and theme">' +
    (pr && pr.photo ? '<img src="' + App.esc(pr.photo) + '" alt="" referrerpolicy="no-referrer" data-gone>' : '') + '<span>' + letter + '</span></button>';
};
App.reduced = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
/* Bottom sheet (a <dialog>): App.bsheet({ title, body, cls, onClose, focus, dock }) -> dialog (d.close2() closes it). Tap outside or ✕ closes.
   dock: a sheet the + opened. It sits just above the bottom bar (not over it) and the + turns into its ✕.
   A closing sheet slides away for 0.2 s with data-closing set: look for open sheets with App.OPEN. */
App.OPEN = 'dialog[open]:not([data-closing])';
/* how new a row is, for "newest first": a row not synced yet has a temporary minus id and is the newest of all */
App.idAge = r => (Number(r.id) < 0 ? 1e15 - Number(r.id) : Number(r.id));
App.dockSync = () => { const b = document.querySelector('[data-bnav-add]'); if (!b) return; const x = !!document.querySelector('dialog.docked' + App.OPEN.slice(6)); b.classList.toggle('x', x); b.setAttribute('aria-label', x ? 'Close' : 'Add'); };
/* while any sheet is up the page behind it stays still: a drag on the dimmed part (or the sheet's top) must not scroll it */
App.sheetLock = () => document.documentElement.classList.toggle('sheet-lock', !!document.querySelector('dialog.bsheet[open]'));
/* every drop-down list in a sheet (setup forms, the + screen, Filter) opens the same way: right by the field tapped, only as
   wide as its longest item, below it when there is room (else above), lined up with the field's left or right edge, whichever
   side of the sheet it sits on. menu is already in host (the sheet). */
let over = null;                                                     // the list that is open
App.placeMenu = (menu, host, anchor) => {
  over = { menu, host, anchor };
  menu.style.position = ''; menu.style.width = 'max-content'; menu.style.left = '0px'; menu.style.top = '0px'; menu.style.maxHeight = '';
  const dr = host.getBoundingClientRect(), r = anchor.getBoundingClientRect();
  const w = Math.min(menu._w = menu._w || menu.offsetWidth + 1, dr.width - 20); menu.style.width = w + 'px';   // + 1: offsetWidth drops the part of a pixel, and the longest line would go on two
  const right = r.left + r.width / 2 > dr.left + dr.width / 2;
  const x = right ? r.right - dr.left - w : r.left - dr.left;
  menu.style.left = Math.max(10, Math.min(x, dr.width - w - 10)) + 'px';
  menu.style.transformOrigin = (right ? '90%' : '10%') + ' 0';
  const edge = Math.min(r.top, innerHeight - 4);                      // the field may be under the keyboard: then the list ends just above that
  const below = Math.min(dr.bottom, innerHeight) - r.bottom - 14, now = menu.scrollHeight, h = menu._h = Math.max(menu._h || 0, now), inside = edge - dr.top - 14,
    above = Math.max(inside, Math.min(h, edge - 54, innerHeight * .62));   // a list longer than a short sheet goes on over its top edge, as the calendar does
  menu._end = null;                                                  // h: the whole list, also while a search has made it short
  if (h <= below || below >= above) { menu.style.top = (r.bottom - dr.top + 6) + 'px'; menu.style.maxHeight = below + 'px'; }
  else { const hh = Math.min(now, above); menu.style.top = (edge - dr.top - 6 - hh) + 'px'; menu.style.maxHeight = above + 'px'; menu.style.transformOrigin = (right ? '90%' : '10%') + ' 100%';
    if (Math.min(h, above) > inside) {
                                                   // the sheet would cut it off: measured from the screen instead, put right by where it lands (the sheet may still be sliding)
      const at = () => ({ x: menu.offsetLeft, y: menu.offsetTop }), a = at(), bl = host.clientLeft, bt = host.clientTop, x0 = dr.left + bl + a.x, y0 = dr.top + bt + a.y;
      menu.style.position = 'fixed'; menu.style.left = x0 + 'px'; menu.style.top = y0 + 'px';
      const b = at(), dx = b.x - x0, dy = b.y - y0; if (Math.abs(dx) > 1 || Math.abs(dy) > 1) { menu.style.left = x0 - dx + 'px'; menu.style.top = y0 - dy + 'px'; }
    }
    menu._end = menu.offsetTop + menu.offsetHeight; if (!menu._ro) hold(menu); }
};
/* a list above its field stays right above it while a search makes it shorter or longer: its lower edge never moves */
const hold = menu => { if (typeof ResizeObserver !== 'function') return; menu._ro = new ResizeObserver(() => {
  if (!menu.isConnected) return menu._ro.disconnect();
  const by = menu._end == null ? 0 : menu._end - menu.offsetTop - menu.offsetHeight; if (by) menu.style.top = parseFloat(menu.style.top) + by + 'px';
}); menu._ro.observe(menu); };
/* the keyboard coming or going moves the sheet: the open list goes along, and never ends below what can be seen */
window.addEventListener('resize', () => { const o = over; if (!o) return; if (!o.menu.isConnected || !o.anchor.isConnected) { over = null; return; } const at = o.menu.scrollTop; App.placeMenu(o.menu, o.host, o.anchor); o.menu.scrollTop = at; });
/* was a calendar or a list open when the finger went down? Those close at that moment, before the tap's click comes (below) */
window.addEventListener('pointerdown', e => { const d = e.target.closest && e.target.closest('dialog.bsheet'); if (d) d._pop = !!d.querySelector('.dp, .qa-ddm'); }, true);
App.bsheet = ({ title, body, cls, onClose, focus, dock, hint }) => {   // hint: what the sheet is for, behind an (i) by its title
  const d = document.createElement('dialog');
  d.className = 'bsheet' + (cls ? ' ' + cls : '') + (dock ? ' docked' : '');
  d.innerHTML = '<div class="bs-in"><div class="bs-grab" aria-hidden="true"></div><div class="bs-head">' + (hint ? '<span class="hi-lw"><h2>' + App.esc(title) + '</h2>' + App.hintBtn(title) + '</span><div class="hint hi-src">' + hint + '</div>' : '<h2>' + App.esc(title) + '</h2>') +
    '<button type="button" class="bs-x" data-bs-close aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>' +
    '<div class="bs-body">' + body + '</div></div>';
  if (hint) App.hintWire(d);
  let scrim = null;
  if (dock) { scrim = document.createElement('div'); scrim.className = 'dock-scrim'; document.body.appendChild(scrim); }
  document.body.appendChild(d);
  let closed = false;
  d.close2 = () => {
    if (closed) return; closed = true;
    d.dataset.closing = '1';
    const gone = () => { try { d.close(); } catch (e) { /* already closed */ } d.remove(); if (scrim) scrim.remove(); App.sheetLock(); };
    if (App.reduced()) gone(); else { d.classList.add('out'); if (scrim) scrim.classList.add('out'); setTimeout(gone, 200); }
    App.dockSync();
    if (onClose) onClose();
  };
  d.addEventListener('click', e => {
    if (e.target === d && Date.now() - App.lastResize < 700) return;   // the keyboard just moved the screen: that tap was aimed at something else
    if (e.target === d) {                                            // a tap outside: an open calendar or list goes first, the sheet stays
      const pop = d.querySelector('.dp, .qa-ddm');
      if (pop) { if (pop._close) pop._close(); else pop.remove(); }   // its own close, so it opens again next time
      if (pop || d._pop) { d._pop = false; return; }
    }
    if (e.target === d || e.target.closest('[data-bs-close]')) d.close2();
  });
  d.addEventListener('cancel', e => { e.preventDefault(); d.close2(); });
  if (scrim) scrim.addEventListener('click', () => d.close2());
  if (dock) d.show(); else d.showModal();
  App.dockSync(); App.sheetLock();
  if (focus === false) { const a = document.activeElement; if (a && d.contains(a)) a.blur(); }
  return d;
};
/* a notification or reminder was tapped: pop-ups that only show something make way for it, so they are not found lying
   there afterwards; a form (anything to type in) and one busy working stay. How many went. */
App.clearSheets = () => {
  let n = 0;
  document.querySelectorAll('dialog.bsheet' + App.OPEN.slice(6)).forEach(d => {
    if (!d.close2 || d.querySelector('input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]), textarea, select, [contenteditable="true"], button[disabled], [aria-busy="true"], progress')) return;
    d.close2(); n++;
  });
  return n;
};
/* a tab tapped while a + or Ahead sheet is open: the sheet goes, also when it is the tab you are already on (the address
   does not change then, so there is no hashchange) */
const dockClose = () => document.querySelectorAll('dialog.docked' + App.OPEN.slice(6)).forEach(d => d.close2 && d.close2());
window.addEventListener('hashchange', dockClose);
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.bnav a[href]')) dockClose(); });
document.addEventListener('click', e => { if (e.target.closest('[data-avatar]')) { if (location.hash !== '#/account') location.hash = '#/account'; } });   // the Account page (core/phone-family.js)

/* ---------- router: #/home (#/ahead) · #/ledger (Activity) · #/worth · #/settings?s=… ---------- */
App.go = name => { location.hash = '#/' + name; };
// Ahead (the last button) covers loans, savings, recurring and planned, and their detail screens under Settings
const tabOf = name => /^(loans|savings|planned|events|bombs)$/.test(name) || (name === 'settings' && !/[?&]su=/.test(location.hash) && /[?&]s=(loan|place|loans|savings|oneoffs|recurring)(&|$)/.test(location.hash)) ? 'ahead'
  : /^(ahead|plan|welcome)$/.test(name) || /[?&]su=/.test(location.hash) ? 'home' : name === 'search' ? 'ledger' : name;
App.markTab = (tab, anim) => {
  if (!tab) tab = tabOf(location.hash.replace(/^#\/?/, '').split('?')[0] || 'home');
  document.querySelectorAll('.bnav a').forEach(a => a.setAttribute('aria-current', a.getAttribute('href') === '#/' + tab || a.dataset.tab === tab ? 'page' : 'false'));
  App.navBlob(anim);
};
App.refresh = async () => {
  const name = location.hash.replace(/^#\/?/, '').split('?')[0] || 'home', asked = location.hash;
  current = name; wanted = asked;
  const tab = tabOf(name);
  const was = App.lastTab();
  App.markTab(tab, was !== null && was !== tab);
  const main = document.getElementById('main');
  const def = pages[name] || pages.home;
  if (!def) { main.innerHTML = '<div class="empty">Loading…</div>'; return; }
  document.title = def.title + ' · RuPeace';
  try {
    if (!App.opt) await App.loadOptions();
    if (App.setupGuard && App.setupGuard(name)) return;     // first setup not finished: it opens at its step (core/phone-setup.js)
    const el = document.createElement('div');
    await def.render(el, { params: new URLSearchParams(location.hash.split('?')[1] || '') });
    if (current !== name || wanted !== asked) return;       // another page was opened while this one was being made
    el.querySelectorAll('.ph-hero .big').forEach(b => { const f = b.firstChild; if (f && f.nodeType === 3 && /^−?₹/.test(f.nodeValue)) { const m = f.nodeValue.match(/^(−?)₹/); f.nodeValue = f.nodeValue.slice(m[0].length); b.insertAdjacentHTML('afterbegin', m[1] + '<span class="cur">₹</span>'); } });
    if (App.goldLocks) await App.goldLocks.page(name, el);     // Gold: what a free family sees locked (core/gold-locks.js); nothing until Gold is on
    if (App.demo && name === 'account') App.demo.row(el);       // the app owner's Demo mode switch (google/client/bridge-demo.js)
    if (current !== name || wanted !== asked) return;
    App.motion(main, el, name, tab);
    if (def.after) def.after(el);
    if (App.guide && App.guide.page) App.guide.page(name);       // the first time this screen opens: a short guide (core/phone-guide.js)
  } catch (e) {
    console.error(e);
    main.innerHTML = '<div class="ph"><div class="ph-card ph-empty"><b>Could not open this screen.</b><br>' + App.esc(e.message) + '</div></div>';
  }
};
/* ---------- the phone's Back button ----------
   The Android app asks RuPeaceBack() what Back should do (android/.../MainActivity.java), instead of going back in
   browser history (which holds every tab switch and step). In order: stop a running tour; close the top sheet, pop-up
   or date picker; go up from a detail screen (its own ‹ button knows where); show this month again; go to Home from
   any other tab; on Home, leave the app. Returns 'handled' or 'exit'. */
App.backHooks = [];
const PARENT = { search: '#/ledger', ledger: '#/home', worth: '#/home', settings: '#/account', ahead: '#/home', plan: '#/home', welcome: '#/home', account: '#/home', loans: '#/home', savings: '#/home', planned: '#/home', events: '#/home', bombs: '#/home' };
/* A long press does nothing outside the boxes you type in: no word picking, no menu, no dragging a picture or link
   (core/app.css stops the picking too; this covers the phone's long-press menu and anything drawn later). */
const typing = t => !!(t && t.closest && t.closest('input, textarea, [contenteditable="true"]'));
['contextmenu', 'selectstart', 'dragstart'].forEach(ev => document.addEventListener(ev, e => { if (!typing(e.target)) e.preventDefault(); }, true));
window.RuPeaceBack = () => {
  try {
    if (document.querySelector('.rp-lock, .hx')) return 'exit';     // the lock or sign-in: Back puts the app away
    const sel = window.getSelection && getSelection();             // a long press picked some words: Back lets go of them first
    if (sel && sel.rangeCount && !sel.isCollapsed) { sel.removeAllRanges(); return 'handled'; }
    for (const f of App.backHooks) { const r = f(); if (r === 'exit') return 'exit'; if (r) return 'handled'; }   // a hook may also say: put the app away
    const dp = document.querySelector('.dp'); if (dp) { dp.remove(); return 'handled'; }
    const open = [...document.querySelectorAll(App.OPEN)], top = open[open.length - 1];
    if (top) {
      if (top.close2) top.close2();
      else if (top.dispatchEvent(new Event('cancel', { cancelable: true }))) top.close();
      return 'handled';
    }
    const main = document.getElementById('main');
    const page = main && main.lastElementChild, up = page && page.querySelector(App.BACK);      // the last one: the page before may still be sliding out
    if (up) { up.click(); return 'handled'; }
    const name = location.hash.replace(/^#\/?/, '').split('?')[0] || 'home';
    if (name === 'home') {
      const now = main && main.querySelector('[data-mnow]');
      if (now) { now.click(); return 'handled'; }
      return 'exit';
    }
    App.goUp(tabOf(name) === 'ahead' ? '#/home' : PARENT[name] || '#/home');   // Recurring is a Settings page by its address, but an Ahead one
    return 'handled';
  } catch (e) {
    return 'none';
  }
};

App.boot = () => {
  document.documentElement.classList.add('phone');
  window.addEventListener('hashchange', App.refresh);
  App.refresh();
};
})();
