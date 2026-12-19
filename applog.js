/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — the app log and health reports (Dec 2026, after a tester lost entries on a road trip).

   What the app did on this phone in the last 7 days (kept 8, so nothing falls out before the weekly report goes): syncs, errors, how bank texts moved, opens and updates. Never an
   amount, a balance, a name, a payee, a note, message text or account / card digits: lines are counts, states and short
   codes, and any text that comes from an error is scrubbed (quoted words dropped, digits as #).

   Every line has a severity: S (severe: sent at once), M (medium) and L (low) (both sent once a week). Health reports
   go to RuPeace's own Google script (main.js report_, a "reports" tab in its Sheet) when the switch is on (on by
   default; asked once with a short sheet). What a report sent is cleared from the phone once Google says it is saved.
   The person can also share the log themself (Account › App log › Share).

   App.applog: log(kind, data, sev) · fromSync(kind, data) · texts(keys, state) · page(el, top) · consent() · tick() */
(function () {
'use strict';
const KEY = 'rp.applog', DAY = 864e5, KEEP = 8 * DAY, WEEK = 7 * DAY, MAX = 500, SEVERE_A_DAY = 3, CAP = 38000;
const esc = s => App.esc(s);
const now = () => Date.now();
const rid = () => {                                                 // a random report id: R + 6 letters, nothing about the person
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = new Uint8Array(6);
  try { crypto.getRandomValues(b); } catch (e) { for (let i = 0; i < 6; i++) b[i] = Math.floor(Math.random() * 256); }
  return 'R' + Array.from(b, x => A[x % A.length]).join('');
};

let st = null;
const load = () => {
  if (st) return st;
  try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && Array.isArray(v.l) && v.id) st = v; } catch (e) { st = null; }
  if (!st) st = { id: rid(), l: [], on: true, asked: false, last: 0, next: now() + WEEK, sd: '', sn: 0 };
  return st;
};
const save = () => {
  const s = load(), cut = now() - KEEP;
  s.l = s.l.filter(x => x && x.t >= cut).slice(-MAX);
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { s.l = s.l.slice(-100); try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e2) { /* storage full */ } }
};

/* never a name, a payee or digits: words in quotes go, every digit becomes # */
const scrub = v => String(v == null ? '' : v)
  .replace(/“[^”]{0,120}”|‘[^’]{0,120}’|"[^"]{0,120}"|'[^']{0,120}'/g, '…')
  .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '…')
  .replace(/\d/g, '#').replace(/\s+/g, ' ').trim().slice(0, 160);
/* a bank text's short code: the same on the Android side (SmsLog.code: Java's String.hashCode) */
const code = key => { let h = 0; const s = String(key || ''); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return ((h >>> 0) & 0xfffff).toString(36).padStart(4, '0'); };
const nums = d => { const o = {}; Object.keys(d || {}).forEach(k => { const v = d[k]; if (typeof v === 'number' && isFinite(v)) o[k] = Math.round(v * 10) / 10; }); return o; };

/* what each kind of line says, its icon and colour, and its usual severity */
const KINDS = {
  sync: { s: 'L', ic: 'check', h: '#3fb58a', t: 'Synced', sub: n => [n.c > 1 ? n.c + ' times' : '', (n.applied || 0) + ' saved', n.waiting ? n.waiting + ' waiting' : '', n.ms ? (n.ms / 1000).toFixed(1) + ' s' : ''].filter(Boolean).join(' · ') },
  syncfail: { s: 'M', ic: 'wifi', h: '#e0a24f', t: 'Sync failed', sub: (n, x) => [n.c > 1 ? n.c + ' times' : '', n.waiting != null ? n.waiting + ' waiting' : '', x].filter(Boolean).join(' · ') },
  refused: { s: 'S', ic: 'bomb', h: '#dd7272', t: 'Google refused a change', sub: (n, x) => [(n.count || 1) + ' kept on the phone', x].filter(Boolean).join(' · ') },
  held: { s: 'S', ic: 'bomb', h: '#dd7272', t: 'Entries held to check', sub: n => n.held + ' held · ' + (n.put || 0) + ' put back' },
  restore: { s: 'L', ic: 'back', h: '#3fb58a', t: 'Set-aside changes put back', sub: n => n.put + ' put back' },
  stuck: { s: 'S', ic: 'bomb', h: '#dd7272', t: 'Changes not reaching Google', sub: n => n.waiting + ' waiting for ' + n.hours + ' h' },
  conflict: { s: 'M', ic: 'repeat', h: '#e0a24f', t: 'Two phones changed the same thing', sub: n => (n.count || 1) + ' to sort out' },
  copy: { s: 'S', ic: 'bomb', h: '#dd7272', t: 'The copy on this phone couldn’t be read', sub: (n, x) => [x, n.waiting ? n.waiting + ' waiting kept' : ''].filter(Boolean).join(' · ') },
  savefail: { s: 'S', ic: 'bomb', h: '#dd7272', t: 'RuPeace couldn’t save on this phone', sub: (n, x) => [n.waiting != null ? n.waiting + ' waiting' : '', n.backup ? 'kept in the backup' : 'no backup', x].filter(Boolean).join(' · ') },
  memstore: { s: 'S', ic: 'bomb', h: '#dd7272', t: 'The phone’s storage wouldn’t open', sub: (n, x) => x },
  crash: { s: 'S', ic: 'bomb', h: '#dd7272', t: 'A screen stopped with an error', sub: (n, x) => x },
  signin: { s: 'M', ic: 'lock', h: '#e0a24f', t: 'Google asked to sign in again', sub: n => (n.c > 1 ? n.c + ' times' : '') },
  backup: { s: 'M', ic: 'save', h: '#e0a24f', t: 'A Drive backup failed', sub: (n, x) => x },
  open: { s: 'L', ic: 'phone', h: '#4e9fd1', t: 'App opened', sub: (n, x) => [x, n.c > 1 ? n.c + ' times today' : ''].filter(Boolean).join(' · ') },
  update: { s: 'L', ic: 'sparkle', h: '#3aaea3', t: 'App updated', sub: (n, x) => x },
  text: { s: 'L', ic: 'phone', h: '#3fb58a', t: 'Bank text', sub: (n, x) => x },
  textsave: { s: 'M', ic: 'phone', h: '#e0a24f', t: 'An approved text didn’t save', sub: (n, x) => x },
  textread: { s: 'M', ic: 'phone', h: '#e0a24f', t: 'A bank text couldn’t be read', sub: (n, x) => x },
  textq: { s: 'S', ic: 'bomb', h: '#dd7272', t: 'The bank text list couldn’t be read', sub: (n, x) => x },
  missing: { s: 'S', ic: 'bomb', h: '#dd7272', t: 'Added texts whose entry was missing', sub: n => n.texts + ' of ' + n.checked + ' back to review' },
  nomissing: { s: 'L', ic: 'check', h: '#3fb58a', t: 'Added texts checked', sub: n => 'all ' + n.checked + ' have their entry' },
  snap: { s: 'S', ic: 'chart', h: '#4e9fd1', t: 'Health check after the update', sub: n => [n.waiting + ' waiting', n.dropped + ' set aside or held', n.conflicts + ' clashes'].join(' · ') },
  sent: { s: 'L', ic: 'check', h: '#8c959c', t: 'Health report sent', sub: (n, x) => x },
  look: { s: 'M', ic: 'check', h: '#e0a24f', t: 'Saved rows looked over', sub: n => [n.repaired ? n.repaired + ' repaired (a number or date typed as text)' : '', n.count ? n.count + ' need a look' : ''].filter(Boolean).join(' · ') },
};
const MERGE = { sync: 3600e3, syncfail: 3600e3, open: DAY, signin: DAY, restore: 3600e3, savefail: 3600e3, memstore: DAY };   // kinds that repeat: one line per this long
const SEV_WORD = { S: 'Severe', M: 'Medium', L: 'Low' };
const SEV_HUE = { S: '#dd7272', M: '#e0a24f', L: '#8c959c' };

/** Adds a line. kind: a key of KINDS (or anything: shown as it is); data: counts (numbers only) and x (scrubbed). */
function log(kind, data, sev) {
  const s = load(), d = data || {}, K = KINDS[kind] || {};
  const line = { t: now(), s: sev || d.sev || K.s || 'L', k: String(kind).slice(0, 20), n: nums(d) };
  if (d.x) line.x = scrub(d.x);
  if (/^[0-9a-z]{4,6}$/.test(d.code || '')) line.c = d.code;                    // a bank text's short code (kept as it is)
  if (/^[\w-]{1,30}\.js:\d{1,6}$/.test(d.where || '')) line.w = d.where;          // where in the app's code an error came from
  let last = null;                                                   // the latest line of the same kind, among the last few
  for (let i = s.l.length - 1; i >= Math.max(0, s.l.length - 30); i--) if (s.l[i].k === line.k) { last = s.l[i]; break; }
  // the same thing again soon after: one line that counts (a sync every minute, or failing all through a road trip, is
  // one line an hour, not sixty); saved counts add up, the rest is the latest
  const span = MERGE[kind];
  if (span && last && last.k === line.k && line.s === last.s && line.t - last.t < span && !last.sent) {
    const c = (last.n.c || 1) + 1, ap = (last.n.applied || 0) + (line.n.applied || 0);
    last.n = Object.assign({}, last.n, line.n, { c }); if (kind === 'sync') last.n.applied = ap;
    last.t = line.t; if (line.x) last.x = line.x;
    s.l.splice(s.l.indexOf(last), 1); s.l.push(last);                // moved to now, so the list stays in time order
  } else s.l.push(line);
  save();
  if (line.s === 'S') { clearTimeout(soon); soon = setTimeout(tick, 20000); }   // a burst goes as one report
  return line;
}
let soon = null;

/* from the phone's copy (google/client/engine/local.js opts.log) */
function fromSync(kind, d) {
  d = d || {};
  if (kind === 'sync') {
    log('sync', { applied: d.applied, waiting: d.waiting, ms: d.ms });
    if (d.refused) log('refused', { count: d.refused, x: d.error });
    if (d.conflicts) log('conflict', { count: d.conflicts });
    if (d.oldest && d.waiting && now() - d.oldest > DAY) stuckCheck(d);
  } else if (kind === 'syncfail') log('syncfail', { waiting: d.waiting, x: d.offline ? 'no internet' : d.error });
  else if (kind === 'restore') { if (d.held) log('held', { held: d.held, put: d.put }); else if (d.put) log('restore', { put: d.put }); }
  else log(kind, d);
}
function stuckCheck(d) {
  const s = load(), today = new Date().toDateString();
  if (s.stuck === today) return;
  s.stuck = today;
  log('stuck', { waiting: d.waiting, hours: Math.round((now() - d.oldest) / 3600e3) });
}
/* bank texts: what the person (or the app) did with them, by short code */
const WORD = { done: 'added', ignored: 'left out', approved: 'approved', merged: 'merged', new: 'back to review' };
function texts(keys, state) {
  let list = keys; try { if (typeof keys === 'string') list = JSON.parse(keys); } catch (e) { list = []; }
  (Array.isArray(list) ? list : [list]).slice(0, 20).forEach(k => log('text', { code: code(k), x: WORD[state] || state }));
}
/* what the Android side noted (SmsLog.java): texts arriving, ones it couldn't read, a list it couldn't read */
function takeAndroid() {
  const A = window.RuPeaceAndroid;
  if (!A || typeof A.logTake !== 'function') return;
  let rows = []; try { rows = JSON.parse(A.logTake() || '[]'); } catch (e) { rows = []; }
  if (!rows.length) return;
  const s = load();
  rows.forEach(r => { if (r && r.t && r.k) { const l = { t: Number(r.t), s: /^[SML]$/.test(r.s) ? r.s : 'L', k: String(r.k).slice(0, 20), n: nums(r.n), x: scrub(r.x) }; if (/^[0-9a-z]{4,6}$/.test(r.c || '')) l.c = r.c; s.l.push(l); } });
  s.l.sort((a, b) => a.t - b.t);
  save();
  if (rows.some(r => r && r.s === 'S')) { clearTimeout(soon); soon = setTimeout(tick, 20000); }
}

/* ---------- the report: exactly what is shared or sent ---------- */
const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const two = n => String(n).padStart(2, '0');
const when = t => { const d = new Date(t); return d.getDate() + ' ' + MN[d.getMonth()] + ' ' + two(d.getHours()) + ':' + two(d.getMinutes()); };
const appVer = () => { const A = window.RuPeaceAndroid; try { return A && A.appVersion ? A.appVersion() : ''; } catch (e) { return ''; } };
const screens = () => { const s = document.querySelector('script[src*="core.js"]'); const m = s && /[?&]v=(\w+)/.exec(s.src); return m ? m[1] : 'dev'; };
const android = () => { const m = /Android ([\d.]+)/.exec(navigator.userAgent || ''); return m ? 'Android ' + m[1] : 'browser'; };
const where = () => { try { const A = window.RuPeaceAndroid, c = A && A.features ? JSON.parse(A.features()) : null; return c ? (c.store === 'play' ? 'Play' : 'sideload') : 'web'; } catch (e) { return 'web'; } };
function phoneState() {
  let s = {}; try { s = (App.sync && App.sync.status && App.sync.status()) || {}; } catch (e) { s = {}; }
  const q = { new: 0, unread: 0, done: 0 };
  try { const A = window.RuPeaceAndroid; if (A && A.smsQueue) JSON.parse(A.smsQueue()).queue.forEach(x => { if (x.state === 'new' || x.state === 'approved') q.new++; else if (x.state === 'unread') q.unread++; else q.done++; }); } catch (e) { /* none */ }
  const sms = !!(App.sms && App.sms.on && App.sms.on());
  return { waiting: s.pending || 0, dropped: s.dropped || 0, conflicts: s.conflicts || 0, lastSync: s.lastSync ? Date.parse(s.lastSync) : 0, sms, q };
}
function lineText(l) {
  const K = KINDS[l.k] || { t: l.k, sub: (n, x) => x };
  let sub = ''; try { sub = K.sub(l.n || {}, l.x || '') || ''; } catch (e) { sub = l.x || ''; }
  sub = [l.c ? 'text ' + l.c : '', l.w || '', sub].filter(Boolean).join(' · ');
  if (Array.isArray(l.d) && l.d.length) sub += ' · entries per day, here/Google: ' + l.d.map(x => x[0].slice(8) + ' ' + MN[Number(x[0].slice(5, 7)) - 1] + ' ' + x[1] + '/' + x[2]).join(', ');
  return { title: K.t, sub };
}
function reportText(lines, kind) {
  const s = load(), p = phoneState();
  const head = ['RuPeace app log · report ' + s.id + ' · ' + when(now()) + (kind ? ' · ' + kind : ''),
    'App ' + (appVer() || '?') + ' · screens ' + screens() + ' · ' + android() + ' · ' + where(),
    'Phone: ' + p.waiting + ' waiting · ' + p.dropped + ' set aside or to check · ' + p.conflicts + ' clashes · last sync ' + (p.lastSync ? when(p.lastSync) : 'never'),
    'Bank messages: ' + (p.sms ? 'on · ' + p.q.new + ' to review · ' + p.q.unread + ' unread · ' + p.q.done + ' done' : 'off'), '--'];
  const body = lines.map(l => { const x = lineText(l); return when(l.t) + ' ' + l.s + ' ' + x.title + (x.sub ? ' · ' + x.sub : ''); });
  let out = head.concat(body).join('\n');
  while (out.length > CAP && body.length) { body.shift(); out = head.concat(['(older lines left out)'], body).join('\n'); }
  return out;
}

/* ---------- sending: severe ones at once (a few a day at most), everything once a week; cleared once saved ---------- */
let sending = false;
async function send(kind) {
  const s = load();
  if (sending || !s.on || !s.asked || typeof App.postReport !== 'function') return false;   // never without the person's OK
  const lines = kind === 'severe' ? s.l.filter(l => l.s === 'S' && !l.sent) : s.l.filter(l => !l.sent);
  if (!lines.length && kind === 'severe') return false;
  sending = true;
  try {
    const cnt = { S: 0, M: 0, L: 0 }; lines.forEach(l => { cnt[l.s] = (cnt[l.s] || 0) + 1; });
    const r = await App.postReport({ id: s.id, kind, app: appVer(), sev: cnt, text: reportText(lines, kind) });
    if (!r || !r.ok) return false;
    const gone = new Set(lines);
    s.l = s.l.filter(l => !gone.has(l));                              // saved on Google: cleared here
    const today = new Date().toDateString();
    if (kind === 'severe') { if (s.sd !== today) { s.sd = today; s.sn = 0; } s.sn++; }
    else { s.last = now(); s.next = now() + WEEK; }
    s.l.push({ t: now(), s: 'L', k: 'sent', n: { lines: lines.length }, x: kind === 'severe' ? 'serious ones, at once' : 'weekly', sent: true });
    save();
    return true;
  } catch (e) { return false; } finally { sending = false; }
}
/* once per phone after this update, after a sync: where things stand (counts only). Sent at once only when something
   is off (changes waiting, set aside or clashing, or a day whose entries on the phone and in Google differ), so a phone
   that lost something is seen even if no one says so; all good, it goes with the weekly report */
function snapshot() {
  const s = load();
  if (s.snap1 || !App.sync || !App.sync.status) return;
  const st = App.sync.status();
  if (!st.lastSync || Date.parse(st.lastSync) < OPENED) return;
  const got = App.sync.dayCounts ? App.sync.dayCounts(10) : null;
  const days = Array.isArray(got) ? got.filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x[0])).map(x => [x[0], Number(x[1]) || 0, Number(x[2]) || 0]).slice(-10) : null;
  const n = { waiting: st.pending || 0, dropped: st.dropped || 0, conflicts: st.conflicts || 0 };
  const off = n.waiting > 0 || n.dropped > 0 || n.conflicts > 0 || (days || []).some(x => x[1] !== x[2]);
  const line = log('snap', n, off ? 'S' : 'L');
  if (days) line.d = days;
  s.snap1 = 1;
  save();
}
const OPENED = now();
async function tick() {
  const s = load();
  takeAndroid();
  try { snapshot(); } catch (e) { /* a health check never stops the app */ }
  if (!s.on || !s.asked || navigator.onLine === false) return;   // nothing leaves the phone until the person answered the sheet
  const today = new Date().toDateString();
  if (s.l.some(l => l.s === 'S' && !l.sent) && !(s.sd === today && s.sn >= SEVERE_A_DAY)) await send('severe');
  if (now() >= (s.next || 0)) await send('weekly');
}

/* ---------- screens ---------- */
const pill = s => '<span class="al-sev" style="--c:' + SEV_HUE[s] + '">' + SEV_WORD[s] + '</span>';
const dayWord = t => { const d = new Date(t), y = new Date(now() - DAY); return d.toDateString() === new Date().toDateString() ? 'Today' : d.toDateString() === y.toDateString() ? 'Yesterday' : d.getDate() + ' ' + MN[d.getMonth()]; };
const short = t => { const d = new Date(t); return d.getDate() + ' ' + MN[d.getMonth()]; };
const agoWord = t => { if (!t) return 'never'; const m = Math.round((now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : short(t); };
const switchSub = s => s.on ? 'Serious problems at once, the rest weekly. ' + (s.last ? 'Last sent ' + short(s.last) + ' · ' : '') + 'next ' + short(Math.max(s.next || 0, now())) : 'Off. You can still share the log yourself.';
const TICKS = ['No amounts or balances', 'No names, payees or notes', 'No message text, no account or card digits'];
const ticks = extra => '<ul class="al-ticks">' + TICKS.concat(extra || []).map(t => '<li>' + App.ico('check') + '<span>' + esc(t) + '</span></li>').join('') + '</ul>';
function shareSheet(example) {
  const s = load(), text = reportText(s.l.filter(l => !l.sent || l.k === 'sent'));
  const d = App.bsheet({ title: example ? 'What a report looks like' : 'Share app log', cls: 'al-sheet',
    body: '<p class="sy-intro">' + (example ? 'This is what this phone would send now. Nothing else goes.' : 'This is exactly what is sent. You pick the app (WhatsApp, Gmail…) next.') + '</p>' +
      '<pre class="al-pre">' + esc(text) + '</pre>' + ticks(['Bank texts and changes only by a short code']) +
      '<div class="sy-foot">' + (example ? '<button type="button" class="btn primary" data-bs-close>Close</button>' : '<button type="button" class="btn" data-al-copy>Copy</button><button type="button" class="btn primary" data-al-share>Share</button>') + '</div>' });
  const c = d.querySelector('[data-al-copy]'), sh = d.querySelector('[data-al-share]');
  if (c) c.onclick = async () => { App.toast(await App.copyText(text) ? 'Copied' : 'Couldn’t copy'); };
  if (sh) sh.onclick = () => App.share(text, 'RuPeace app log ' + s.id);
}
function page(el, top) {
  const s = load();
  takeAndroid();
  const draw = () => {
    const p = phoneState(), lines = s.l.filter(l => l.t >= now() - 7 * DAY).reverse();
    const groups = [];
    lines.forEach(l => { const w = dayWord(l.t); let g = groups[groups.length - 1]; if (!g || g.w !== w) groups.push(g = { w, l: [] }); g.l.push(l); });
    el.innerHTML = top +
      '<p class="al-lead">What RuPeace did on this phone in the last 7 days. No amounts, names, payees or message text.</p>' +
      '<div class="ph-card al-card"><button type="button" class="pss-sw" role="switch" data-al-on aria-checked="' + !!s.on + '"><span>Send health reports<small>' + esc(switchSub(s)) + '</small></span><i></i></button></div>' +
      '<div class="ph-card al-sum">' +
        '<div><b>This phone</b><span>App ' + esc(appVer() || '?') + '</span></div>' +
        '<div><span>Waiting to sync</span><b>' + p.waiting + '</b></div>' +
        '<div><span>Entries to check</span><b>' + p.dropped + '</b></div>' +
        '<div><span>Last sync</span><b>' + esc(agoWord(p.lastSync)) + '</b></div>' +
        (p.sms ? '<div><span>Texts to review</span><b>' + p.q.new + '</b></div>' : '') + '</div>' +
      (groups.length ? groups.map(g => '<h3 class="al-day">' + esc(g.w) + '</h3><div class="ph-card al-list">' + g.l.map(l => {
        const K = KINDS[l.k] || { ic: 'dot', h: '#8c959c' }, x = lineText(l), d = new Date(l.t);
        return '<div class="al-row"><span class="al-ic" style="--c:' + K.h + '">' + App.ico(K.ic, K.h) + '</span><span class="al-tx"><b>' + esc(x.title) + '</b>' + (x.sub ? '<span>' + esc(x.sub) + '</span>' : '') + '</span>' +
          '<span class="al-tm">' + two(d.getHours()) + ':' + two(d.getMinutes()) + pill(l.s) + '</span></div>';
      }).join('') + '</div>').join('') : '<p class="al-none">Nothing since the last report.</p>');
  };
  draw();
  el.onclick = e => {
    if (e.target.closest('[data-al-share]')) return shareSheet(false);
    const sw = e.target.closest('[data-al-on]');
    if (sw) { s.on = !s.on; s.asked = true; save(); draw(); App.toast(s.on ? 'Health reports on' : 'Health reports off'); if (s.on) tick(); }
  };
}
/* asked once, after an update or on a new phone: the switch is on; OK keeps whatever it shows */
function consent() {
  const s = load();
  if (s.asked || !App.me || !App.me()) return;
  const show = () => {
    if (!/^#\/(home)?$/.test(location.hash || '#/') || document.querySelector('dialog[open], .rp-lock, .gd-walk, .gx, .hx') || App.permAsking ||
        (App.guide && App.guide.quiet && !App.guide.quiet())) return setTimeout(show, 3000);   // after the welcome, its walk and the notifications ask
    const d = App.bsheet({ title: 'Help keep RuPeace working', cls: 'al-sheet',
      body: '<p class="sy-intro">RuPeace sends its maker a short health report: how syncs went, any errors, and how bank texts moved through. Serious problems go at once so they can be fixed fast; the rest once a week.</p>' +
        ticks(['Sent from this phone only, then cleared from it']) +
        '<div class="ph-card al-card"><button type="button" class="pss-sw" role="switch" data-al-on aria-checked="' + !!s.on + '"><span>Send health reports<small>Change it any time in Account › App log</small></span><i></i></button></div>' +
        '<div class="sy-foot"><button type="button" class="btn" data-al-ex>See an example</button><button type="button" class="btn primary" data-al-ok>OK</button></div>',
      onClose: () => { save(); } });                              // closed without OK: not an answer, asked again next open
    const sw = d.querySelector('[data-al-on]');
    sw.onclick = () => { s.on = !s.on; sw.setAttribute('aria-checked', String(s.on)); save(); };
    d.querySelector('[data-al-ex]').onclick = () => shareSheet(true);
    d.querySelector('[data-al-ok]').onclick = () => { s.asked = true; save(); d.close2(); if (s.on) tick(); };
  };
  if (App.news && App.news.after) App.news.after(() => setTimeout(show, 1500)); else setTimeout(show, 4000);
}

/* ---------- the app opening, updates and screen errors ---------- */
(function opened() {
  const s = load(), v = appVer();
  if (v && s.v && s.v !== v) log('update', { x: s.v + ' → ' + v });
  if (v) s.v = v;
  log('open', { x: v ? 'app ' + v : '' });
})();
const where1 = st0 => { const m = /([\w-]+\.js)[^:\s]*:(\d+)/.exec(String(st0 || '')); return m ? m[1] + ':' + m[2] : ''; };
let errs = 0;
window.addEventListener('error', e => {
  if (errs++ > 5 || !e || (!e.error && !e.message)) return;             // a loop of errors is one report, not hundreds
  if (/^Script error\.?$/.test(e.message || '')) return;                // another site's script: says nothing
  log('crash', { where: where1((e.error && e.error.stack) || (e.filename ? e.filename + ':' + e.lineno : '')), x: e.message });
});
window.addEventListener('unhandledrejection', e => {
  const r = e && e.reason;
  if (errs++ > 5 || !r || !(r instanceof Error) || /fetch|network|offline|reach Google/i.test(r.message || '')) return;
  log('crash', { where: where1(r.stack), x: r.message, sev: 'M' });
});
setInterval(() => { if (document.visibilityState === 'visible') tick(); }, 3600e3);
(function askOnce() { if (load().asked) return; if (App.me && App.me()) consent(); else setTimeout(askOnce, 3000); })();
setTimeout(tick, 30000);
setTimeout(tick, 120000);                                              // the health check, once a sync is in

App.applog = { log, fromSync, texts, page, consent, tick, send, scrub, code, state: () => load(), report: () => reportText(load().l) };
})();
