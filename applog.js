/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — the app log and health reports (Dec 2026, after a tester lost entries on a road trip).

   What the app did on this phone since the last report went (kept 8 days at most, so nothing falls out before the weekly report goes): syncs, errors, how bank texts moved, opens and updates. Never an
   amount, a balance, a name, a payee, a note, message text or account / card digits: lines are counts, states, dates
   and times and short codes, and any text that comes from an error is scrubbed (quoted words dropped, digits as #).

   Every line has a severity: S (severe: sent at once), M (medium) and L (low) (both sent once a week). Health reports
   go to RuPeace's own Google script (main.js report_, a "reports" tab in its Sheet) when the switch is on (on by
   default; asked once with a short sheet). What a report sent is cleared from the phone once Google says it is saved.
   The person can also send the log to support themself (Account › App log › Send to Support), which clears it the same way.

   App.applog: log(kind, data, sev) · fromSync(kind, data) · texts(keys, state) · page(el, top) · consent() · tick() */
(function () {
'use strict';
const CTX = 12, CTX_MS = 6 * 3600e3;                                    // a serious report: up to 12 lines from the 6 h before it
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
  if (!st) st = { id: rid(), l: [], on: true, asked: false, last: 0, next: now() + WEEK, sd: '', sn: 0, fresh: 1 };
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
  sync: { s: 'L', ic: 'check', h: '#3fb58a', t: 'Synced', sub: n => [n.c > 1 ? n.c + ' times' : '', (n.applied || 0) + ' saved', n.del ? n.del + ' entries deleted here' : '', n.waiting ? n.waiting + ' waiting' : '', n.ms ? (n.ms / 1000).toFixed(1) + ' s' : ''].filter(Boolean).join(' · ') },
  syncfail: { s: 'M', ic: 'wifi', h: '#e0a24f', t: 'Sync failed', sub: (n, x) => [n.c > 1 ? n.c + ' times' : '', n.waiting != null ? n.waiting + ' waiting' : '', x].filter(Boolean).join(' · ') },
  turn: { s: 'L', ic: 'wifi', h: '#8c959c', t: 'Waited to sync', sub: (n, x) => [n.c > 1 ? n.c + ' times' : '', x, n.ms != null ? (n.ms / 1000).toFixed(1) + ' s' : ''].filter(Boolean).join(' · ') },
  gold: { s: 'L', ic: 'check', h: '#c9a227', t: 'Gold', sub: (n, x) => x },
  buy: { s: 'L', ic: 'check', h: '#c9a227', t: 'Gold purchase', sub: (n, x) => [n.c > 1 ? n.c + ' times' : '', x, n.code != null ? 'Google’s code ' + n.code : ''].filter(Boolean).join(' · ') },
  buybad: { s: 'S', ic: 'bomb', h: '#dd7272', t: 'Gold paid for, but not on', sub: (n, x) => [n.c > 1 ? n.c + ' times' : '', x, n.code != null ? 'Google’s code ' + n.code : ''].filter(Boolean).join(' · ') },
  refused: { s: 'S', ic: 'bomb', h: '#dd7272', t: 'Google refused a change', sub: (n, x) => [n.c > 1 ? n.c + ' times' : '', (n.count || 1) + ' kept on the phone', x].filter(Boolean).join(' · ') },
  held: { s: 'S', ic: 'bomb', h: '#dd7272', t: 'Entries held to check', sub: n => n.held + ' held · ' + (n.put || 0) + ' put back' },
  restore: { s: 'L', ic: 'back', h: '#3fb58a', t: 'Set-aside changes put back', sub: n => n.put + ' put back' },
  stuck: { s: 'S', ic: 'bomb', h: '#dd7272', t: 'Changes not reaching Google', sub: n => n.waiting + ' waiting for ' + n.hours + ' h' },
  conflict: { s: 'M', ic: 'repeat', h: '#e0a24f', t: 'Two phones changed the same thing', sub: n => (n.count || 1) + ' to sort out' },
  copy: { s: 'S', ic: 'bomb', h: '#dd7272', t: 'The copy on this phone couldn’t be read', sub: (n, x) => [x, n.waiting ? n.waiting + ' waiting kept' : ''].filter(Boolean).join(' · ') },
  savefail: { s: 'S', ic: 'bomb', h: '#dd7272', t: 'RuPeace couldn’t save on this phone', sub: (n, x) => [n.waiting != null ? n.waiting + ' waiting' : '', n.backup ? 'kept in the backup' : 'no backup', x].filter(Boolean).join(' · ') },
  memstore: { s: 'S', ic: 'bomb', h: '#dd7272', t: 'The phone’s storage wouldn’t open', sub: (n, x) => x },
  layout: { s: 'L', ic: 'phone', h: '#8c959c', t: 'A screen measured itself twice', sub: (n, x) => [x, n.c > 1 ? n.c + ' times' : ''].filter(Boolean).join(' · ') },
  crash: { s: 'S', ic: 'bomb', h: '#dd7272', t: 'A screen stopped with an error', sub: (n, x) => x },
  signin: { s: 'M', ic: 'lock', h: '#e0a24f', t: 'Google asked to sign in again', sub: n => (n.c > 1 ? n.c + ' times' : '') },
  backup: { s: 'M', ic: 'save', h: '#e0a24f', t: 'A Drive backup failed', sub: (n, x) => x },
  more: { s: 'L', ic: 'plus', h: '#3aaea3', t: 'More changes', sub: (n, x) => [n.more ? n.more + ' at once' : '', x].filter(Boolean).join(' · ') },
  remind: { s: 'L', ic: 'calendar', h: '#8b6cd9', t: 'Reminder', sub: (n, x) => x, cw: 'reminder', dy: 'due' },
  notify: { s: 'L', ic: 'phone', h: '#8c959c', t: 'Notifications', sub: (n, x) => [x, n.days ? n.days + ' days before' : ''].filter(Boolean).join(' · ') },
  ids: { s: 'L', ic: 'check', h: '#8c959c', t: 'Saved to Google', sub: n => n.more ? 'and ' + n.more + ' more' : '' },
  others: { s: 'L', ic: 'family', h: '#4e9fd1', t: 'From another phone', sub: (n, x) => x },
  open: { s: 'L', ic: 'phone', h: '#4e9fd1', t: 'App opened', sub: (n, x) => [x, n.c > 1 ? n.c + ' times today' : ''].filter(Boolean).join(' · ') },
  update: { s: 'L', ic: 'sparkle', h: '#3aaea3', t: 'App updated', sub: (n, x) => x },
  text: { s: 'L', ic: 'phone', h: '#3fb58a', t: 'Bank text', sub: (n, x) => x },
  textsave: { s: 'M', ic: 'phone', h: '#e0a24f', t: 'An approved text didn’t save', sub: (n, x) => x },
  logread: { s: 'M', ic: 'phone', h: '#e0a24f', t: 'The phone’s own log', sub: (n, x) => [n.c ? n.c + ' ' : '', x].join('') },
  textread: { s: 'M', ic: 'phone', h: '#e0a24f', t: 'A bank text couldn’t be read', sub: (n, x) => x },
  textq: { s: 'S', ic: 'bomb', h: '#dd7272', t: 'The bank text list couldn’t be read', sub: (n, x) => x },
  missing: { s: 'S', ic: 'bomb', h: '#dd7272', t: 'Added texts whose entry was missing', sub: n => n.texts + ' of ' + n.checked + ' back to review' },
  famfile: { s: 'L', ic: 'family', h: '#4e9fd1', t: 'Family opened on this phone', sub: (n, x) => [FAM_HOW[x] || x, n.files > 1 ? n.files + ' family files in this Google account' : '', (n.entries || 0) + ' entries', n.people ? n.people + ' people' : ''].filter(Boolean).join(' · ') },
  restored: { s: 'M', ic: 'sparkle', h: '#e0a24f', t: 'A Drive backup was restored', sub: (n, x) => [x ? x + ' backup' : '', (n.entries || 0) + ' entries in it', 'replaced ' + (n.was || 0)].filter(Boolean).join(' · ') },
  restoredfile: { s: 'M', ic: 'sparkle', h: '#e0a24f', t: 'A copy from a file was restored', sub: n => (n.entries || 0) + ' entries in it · replaced ' + (n.was || 0) },
  reset: { s: 'M', ic: 'sparkle', h: '#e0a24f', t: 'The family was reset', sub: n => [(n.was || 0) + ' entries emptied', n.backup ? 'backup saved first' : 'no backup'].join(' · ') },
  sms: { s: 'L', ic: 'phone', h: '#8c959c', t: 'Bank texts', sub: (n, x) => x },
  addr: { s: 'L', ic: 'mail', h: '#8c959c', t: 'Bank email address added', sub: (n, x) => x },   // gmail-hook
  gone: { s: 'L', ic: 'check', h: '#e0a24f', t: 'Entries removed by another phone', sub: n => (n.count || 0) + ' entries' },
  fresh: { s: 'L', ic: 'phone', h: '#e0a24f', t: 'A new app log on this phone', sub: n => n.texts ? n.texts + ' bank texts were already on the phone: the app’s own storage was cleared' : 'a new phone, or the app’s storage was cleared' },
  nomissing: { s: 'L', ic: 'check', h: '#3fb58a', t: 'Added texts checked', sub: n => 'all ' + n.checked + ' have their entry' },
  snap: { s: 'S', ic: 'chart', h: '#4e9fd1', t: 'Health check after the update', sub: n => [n.waiting + ' waiting', n.dropped + ' set aside or held', n.conflicts + ' clashes'].join(' · ') },
  sent: { s: 'L', ic: 'check', h: '#8c959c', t: 'Report sent', sub: (n, x) => [x, n.lines ? n.lines + ' line' + (n.lines > 1 ? 's' : '') + ' sent and cleared from this phone' : ''].filter(Boolean).join(' · ') },
  look: { s: 'M', ic: 'check', h: '#e0a24f', t: 'Saved rows looked over', sub: n => [n.repaired ? n.repaired + ' repaired (a number or date typed as text)' : '', n.count ? n.count + ' need a look' : ''].filter(Boolean).join(' · ') },
};
const MERGE = { buy: 600e3, buybad: DAY, layout: DAY, notify: 60e3, sync: 3600e3, turn: 3600e3, syncfail: 3600e3, open: DAY, signin: DAY, restore: 3600e3, savefail: 3600e3, memstore: DAY, refused: DAY };   // kinds that repeat: one line per this long
/* kinds merged only when they say the same thing: one change Google refuses again at every sync is one line that
   counts (a 2.6.9 phone sent 18 lines for one loan_recs change, 21 Dec 2026); a different refusal is a line of its own */
const SAME_X = { buy: 1, buybad: 1, refused: 1, turn: 1, notify: 1, layout: 1 };
/* why a bank text may have come back to review (core/phone-sms-home.js recoverMissing) */
const HINT = { day: 'an entry that day with another amount', week: 'the same amount within a week', none: 'nothing near it' };
/* the trail: every row this phone changes (google/client/engine/local.js trail), one line each, titled by what it is */
const REC = { entries: 'Entry', recurring: 'Recurring payment', planned_items: 'Bomb', loans: 'Loan', loan_stages: 'Loan stage',
  loan_rates: 'Loan rate', savings_places: 'Saving', savings_values: 'Saving value', accounts: 'Account', debit_cards: 'Debit card',
  categories: 'Category', people: 'Person', events: 'Event', settings: 'Setting' };
Object.keys(REC).forEach(t => { KINDS['r:' + t] = { s: 'L', ic: 'plus', h: '#3aaea3', t: REC[t], sub: (n, x) => x, dy: 'dated' }; });
const BY = { you: 'by you', app: 'by the app', notification: 'from its notification', review: 'after review in the app' };
const FIELD = { last4: 'card digits', tenure_months: 'tenure', emi_amount: 'EMI', emi_day: 'EMI day', emi_start: 'EMI start', event_id: 'event',
  category_id: 'category', account_id: 'account', to_account_id: 'to account', pays_to: 'payments go to', person_id: 'person', for_id: 'for whom', loan_id: 'loan',
  savings_id: 'saving', refund_of: 'refund of', card_id: 'card', owner_id: 'owner', borrower_id: 'borrower', place_id: 'saving' };
const field = f => FIELD[f] || String(f).replace(/_/g, ' ').replace(/\d/g, '').trim();
const WORDY = /^[a-z_]{2,16}$/;
/** a row's short code: the same row, the same code, on every line (a person's matches the header's "person"). A row made
 *  on this phone has a minus number until Google gives it its own: the 'ids' line says which became which. */
const rc = (table, id) => code((table === 'people' ? 'person' : table) + ':' + Number(id));
const SET = /^(co|cc|nudge)\.(\d+)$/, SETW = { co: 'account close-off', cc: 'card close-off', nudge: 'close-off reminder' };
const STATE = { m: 'matched', f: 'fixed with an adjustment' };
const REF = { rec: 'for a recurring payment due', one: 'for a Bomb', loan: 'for a loan payment' };   // entries.source_ref: what due it pays
let hints = {};                                                      // from the screens, for the next line of that table (hint())
/** a screen says what the next change of `table` had in it that the app filled in: hint('entries', {event: 'filled in'}) */
function hint(table, h) { hints[table] = Object.assign({}, hints[table], h); setTimeout(() => { delete hints[table]; }, 5000); }
/** what the screens are doing for the trail: as('notification', fn) runs fn with its saves marked so (default: a save is
 *  'you', a read that changes something is 'app') */
let curHow = '';
async function as(how, fn) { const was = curHow; curHow = how; try { return await fn(); } finally { curHow = was; } }
function trailLine(d) {
  if (d.more) return log('more', { more: d.more, x: BY[d.how] || '' });
  if (!REC[d.table]) return;
  const lk = Array.isArray(d.links) ? d.links.filter(x => Array.isArray(x) && FIELD[x[0]] && REC[x[1]]) : [];
  const linked = new Set(lk.map(x => x[0]));
  const fs = (Array.isArray(d.fields) ? d.fields : []).filter(f => /^[a-z][a-z0-9_]{0,29}$/.test(f) && !linked.has(f)).map(field).filter(Boolean);
  // where each link points: the other row's code (an entry → its event, category, account…): a map, never a name
  const to = lk.filter(x => x[2] == null || (Number.isInteger(Number(x[2])) && Number(x[2]) !== 0)).map(x => [FIELD[x[0]], x[2] == null ? '-' : rc(x[1], x[2])]);
  // a screen's note goes with the change that has its field (event → event_id), and only once
  const has = k => (Array.isArray(d.fields) && (d.fields.indexOf(k) >= 0 || d.fields.indexOf(k + '_id') >= 0)) || lk.some(x => x[0] === k + '_id');
  let h = hints[d.table];
  if (h && d.act !== 'deleted') { h = Object.keys(h).filter(has).reduce((o, k) => Object.assign(o, { [k]: h[k] }), {}); if (Object.keys(h).length) delete hints[d.table]; }
  const said = h && d.act !== 'deleted' ? Object.keys(h).filter(k => /^[a-z ]{2,20}$/.test(k) && /^[a-z ]{2,30}$/.test(h[k])).map(k => k + ' ' + h[k]) : [];
  const parts = [d.act + ' ' + (BY[d.how] || 'by you'), WORDY.test(String(d.type || '')) ? String(d.type).replace(/_/g, ' ') : '',
    d.set ? 'setting ' + d.set : '', d.source === 'sms' ? 'from a bank text' : d.source === 'mail' ? 'from a bank email' : d.source === 'both' ? 'from a bank text and email' : '', REF[d.ref] || '', fs.length ? fs.join(', ') : ''].concat(said);
  const k = Number(d.key);
  const st = SET.exec(String(d.set || ''));                          // co.12 / cc.4 / nudge.3: a close-off of that account
  if (st) {
    parts[2] = SETW[st[1]] + (STATE[d.state] ? ' · ' + STATE[d.state] : st[1] !== 'nudge' && !d.state ? ' · undone' : '');
    return log('r:settings', { x: parts.filter(Boolean).join(' · '), row: rc('accounts', st[2]) });
  }
  log('r:' + d.table, { x: parts.filter(Boolean).join(' · '), day: DAYRE.test(String(d.day || '').slice(0, 10)) ? String(d.day).slice(0, 10) : '',
    month: d.month, row: k ? rc(d.table, k) : '', to }, d.how === 'app' && d.act === 'deleted' ? 'M' : 'L');
}
/* what other phones of the family changed since this phone's last sync (google/client/engine/local.js othersTrail) */
function othersLine(d) {
  const t = d.tables || {}, rows = [];
  Object.keys(t).forEach(k => { if (!REC[k]) return; const v = t[k] || {}; rows.push([REC[k], Number(v.added) || 0, Number(v.changed) || 0, Number(v.deleted) || 0]); });
  if (!rows.length) return;
  const me = App.me && App.me(), p = d.person === '' || d.person == null ? '' : String(d.person);
  log('others', { x: !p ? 'someone (deleted rows don’t say whose)' : me && String(me.id) === p ? 'your other phone' : 'a family member', who: p ? rc('people', p) : '', o: rows });
}
/* Google gave rows made on this phone their own numbers: which code became which, so a row can be followed past its first sync */
function idsLine(d) {
  const pairs = [];
  Object.keys(d.map || {}).forEach(t => { if (!REC[t]) return; Object.keys(d.map[t] || {}).forEach(o => { if (Number(o) && Number(d.map[t][o])) pairs.push([rc(t, o), rc(t, d.map[t][o])]); }); });
  if (!pairs.length) return;
  log('ids', { ids: pairs.slice(0, 30), more: Math.max(0, pairs.length - 30) });
}
/* how a phone came to its family file (google/client/bridge-signin.js): after a reinstall the phone has no note of its
   file and opens the first one this Google account has, so the log says which (a reinstall lost 18 entries, 20 Dec 2026) */
const FAM_HOW = { had: 'the file this phone used before', only: 'the only family file found', first: 'the first of the family files found',
  invite: 'joined from an invite', code: 'joined with a join code', new: 'a new family', moved: 'followed to the new locked file' };
const DAYRE = /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;    // a real day (never 2026-13-45)
const day1 = x => Number(x.slice(8)) + ' ' + MN[Number(x.slice(5, 7)) - 1];

/** Adds a line. kind: a key of KINDS (or anything: shown as it is); data: counts (numbers only) and x (scrubbed). */
function log(kind, data, sev) {
  const s = load(), d = data || {}, K = KINDS[kind] || {};
  const line = { t: now(), s: sev || d.sev || K.s || 'L', k: String(kind).slice(0, 20), n: nums(d) };
  if (d.x) line.x = scrub(d.x);
  // app versions as they are (2.6.8 → 2.6.9): x turns every digit into #, which left "App updated · #.#.# → #.#.#"
  const vs = [].concat(d.ver || []).map(String).filter(x => /^\d{1,3}\.\d{1,3}(\.\d{1,3})?$/.test(x)).slice(0, 2);
  if (vs.length) line.v = vs;
  if (/^[0-9a-z]{4,6}$/.test(d.code || '')) line.c = d.code;
  if (/^[0-9a-z]{4,6}$/.test(d.file || '')) line.f = d.file;                    // the family file's short code: the same file or another
  if (DAYRE.test(d.day || '')) line.dy = d.day;                                  // a date the line is about (a backup's, an entry's)
  if (/^20\d\d-(0[1-9]|1[0-2])$/.test(d.month || '')) line.mo = d.month;                   // a month (a Bomb's)
  if (/^[0-9a-z]{4,6}$/.test(d.row || '')) line.r = d.row;                       // the row's short code: the same row from line to line
  if (/^[0-9a-z]{4,6}$/.test(d.who || '')) line.p = d.who;                       // a person's short code (never their name)
  if (kind === 'gold' && /^(none|Gold (One|Family))[\w ·,]{0,110}$/.test(d.gold || '')) line.x = d.gold;   // goldNow()'s own words, dates as they are
  if (/^R[A-Z2-9]{6}$/.test(d.rep || '')) line.rp = d.rep;                       // another phone's report code (whose sync this one waited for)
  if (/^[a-z]{2,20}( [a-z]{2,20})?$/.test(d.page || '')) line.pg = d.page;       // the screen it happened on (screenNow)
  if (Array.isArray(d.to)) {                                           // where a row's links point: [field word, row code | + new | - removed]
    const fw = Object.values(FIELD), to = d.to.filter(x => Array.isArray(x) && fw.indexOf(x[0]) >= 0 && /^([0-9a-z]{4,6}|[+-])$/.test(x[1])).slice(0, 8);
    if (to.length) line.to = to.map(x => [x[0], x[1]]);
  }
  if (Array.isArray(d.ids)) {
    const ids = d.ids.filter(x => Array.isArray(x) && /^[0-9a-z]{4,6}$/.test(x[0]) && /^[0-9a-z]{4,6}$/.test(x[1])).slice(0, 30);
    if (ids.length) line.ids = ids.map(x => [x[0], x[1]]);
  }
  if (Array.isArray(d.o)) {                                            // other phones' changes: [what, added, changed, deleted]
    const o = d.o.filter(x => Array.isArray(x) && Object.values(REC).indexOf(x[0]) >= 0).slice(0, 14).map(x => [x[0], x[1] | 0, x[2] | 0, x[3] | 0]);
    if (o.length) line.o = o;
  }
  if (Array.isArray(d.days)) {                                         // entries by their date: [YYYY-MM-DD, count]
    const g = d.days.filter(x => Array.isArray(x) && DAYRE.test(x[0]) && Number(x[1]) > 0).slice(0, 15).map(x => [x[0], Math.round(Number(x[1]))]);
    if (g.length) line.g = g;
  }                    // a bank text's short code (kept as it is)
  if (/^[\w-]{1,30}\.js:\d{1,6}( < [\w-]{1,30}\.js:\d{1,6}){0,2}$/.test(d.where || '')) line.w = d.where;   // where in the app's code an error came from (3 steps)
  if (Array.isArray(d.items)) {                                        // bank texts by short code: [code, day, hint]
    const it = d.items.filter(x => Array.isArray(x) && /^[0-9a-z]{4,6}$/.test(x[0]) && /^\d{4}-\d{2}-\d{2}$/.test(x[1])).slice(0, 20)
      .map(x => [x[0], x[1], HINT[x[2]] ? x[2] : '']);
    if (it.length) line.m = it;
  }
  if (kind === 'addr' && /^[a-z0-9._+-]{1,40}@[a-z0-9.-]{4,60}$/.test(d.addr || '')) line.a = d.addr;   // gmail-hook: the address itself, so the next version knows it (owner, 28 Dec 2026)
  let last = null;                                                   // the latest line of the same kind, among the last few
  for (let i = s.l.length - 1; i >= Math.max(0, s.l.length - 30); i--) if (s.l[i].k === line.k) { last = s.l[i]; break; }
  // the same thing again soon after: one line that counts (a sync every minute, or failing all through a road trip, is
  // one line an hour, not sixty); saved counts add up, the rest is the latest
  const span = MERGE[kind];
  const merge = span && last && last.k === line.k && line.s === last.s && line.t - last.t < span && !last.sent && (!SAME_X[kind] || ((last.x || '') === (line.x || '') && (last.r || '') === (line.r || '') && (last.p || '') === (line.p || '') && (last.rp || '') === (line.rp || '') && (last.pg || '') === (line.pg || '')));
  if (merge) {
    const c = (last.n.c || 1) + 1, ap = (last.n.applied || 0) + (line.n.applied || 0), dl = (last.n.del || 0) + (line.n.del || 0);
    last.n = Object.assign({}, last.n, line.n, { c }); if (kind === 'sync') { last.n.applied = ap; if (dl) last.n.del = dl; }
    last.t = line.t; if (line.x) last.x = line.x; if (line.v) last.v = line.v;
    if (kind === 'syncfail') ['p', 'rp'].forEach(k => { if (line[k]) last[k] = line[k]; else delete last[k]; });   // the phone it waited for the last time
    s.l.splice(s.l.indexOf(last), 1); s.l.push(last);                // moved to now, so the list stays in time order
  } else s.l.push(line);
  save();
  if (line.s === 'S' && !merge) { clearTimeout(soon); soon = setTimeout(tick, 20000); }   // a burst goes as one report; a repeat only counts
  return merge ? last : line;
}
let soon = null;

/* from the phone's copy (google/client/engine/local.js opts.log) */
function fromSync(kind, d) {
  d = d || {};
  if (kind === 'sync') {
    log('sync', { applied: d.applied, waiting: d.waiting, ms: d.ms, del: d.deleted });
    if (d.gone) log('gone', { count: d.gone, days: d.goneDays }, d.gone >= 5 ? 'M' : 'L');
    if (d.refused) log('refused', { count: d.refused, x: d.error });
    if (d.conflicts) log('conflict', { count: d.conflicts });
    if (d.oldest && d.waiting && now() - d.oldest > DAY) stuckCheck(d);
  } else if (kind === 'syncfail') { const t = (!d.offline && d.turn) || {}; log('syncfail', { waiting: d.waiting, x: d.offline ? 'no internet' : d.error, who: t.own ? '' : t.who, rep: t.own ? '' : t.rep }); }
  else if (kind === 'turn') log('turn', { ms: d.ms, x: (d.own ? 'this phone' : 'another phone') + (d.left ? ', left unfinished' : ''), who: d.own ? '' : d.who, rep: d.own ? '' : d.rep });   // whose sync stood in the way
  else if (kind === 'trail') trailLine(d);
  else if (kind === 'others') othersLine(d);
  else if (kind === 'ids') idsLine(d);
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
/* how an added text was taken in (core/phone-sms.js calls this just before the text is marked): Add on its
   notification marks it approved on the Android side, and the app saves it when it next opens; otherwise the person
   added it from the review list in the app */
const HOW = { approved: 'from its notification', new: 'after review in the app', unread: 'after review in the app' };
/* why: what the person tapped in the app (core/phone-sms-review.js); a skip on a notification is noted on the Android
   side (SmsAction.java: "notification: left out …") and comes in through takeAndroid */
const WHY = { dup: 'already in RuPeace', skip: 'skipped', self: 'to add it by hand', learn: 'sent to learn', drop: 'ignored', both: 'payment and refund both', bankoff: 'its bank is turned off' };
function texts(keys, state, why) {
  let list = keys; try { if (typeof keys === 'string') list = JSON.parse(keys); } catch (e) { list = []; }
  let was = {};
  if (state === 'done') {
    try { const A = window.RuPeaceAndroid; (JSON.parse(A.smsQueue()).queue || []).forEach(it => { if (it && it.key) was[it.key] = it.state; }); } catch (e) { was = {}; }
  }
  const how = k => state === 'done' ? (HOW[was[k]] ? ' ' + HOW[was[k]] : '') : state === 'ignored' ? ' in the app' + (WHY[why] ? ' · ' + WHY[why] : '') : '';
  (Array.isArray(list) ? list : [list]).slice(0, 20).forEach(k => {
    log('text', { code: code(k), x: (WORD[state] || state) + how(k) });
    if (state !== 'done') return;
    // the entry it made was saved just before (its trail line, "from a bank text"): that line gets the text's code too
    const s = load(), cut = now() - 15000;
    for (let i = s.l.length - 2; i >= 0 && s.l[i].t >= cut; i--) {
      const l = s.l[i];
      if (l.k === 'r:entries' && !l.c && /from a bank text/.test(l.x || '')) { l.c = code(k); save(); break; }
    }
  });
}
/* what the Android side noted (SmsLog.java): texts arriving, ones it couldn't read, a list it couldn't read */
function takeAndroid() {
  const A = window.RuPeaceAndroid;
  if (!A || typeof A.logTake !== 'function') return;
  // a damaged list (not JSON, not a list, odd rows) is said once, never a crash; each row is checked as a line from here would be
  let rows = [], bad = 0;
  try { rows = JSON.parse(A.logTake() || '[]'); } catch (e) { rows = null; }
  if (!Array.isArray(rows)) { log('logread', { x: 'could not be read: its lines are lost' }, 'M'); return; }
  if (!rows.length) return;
  const s = load(), lo = Date.UTC(2024, 0, 1), hi = now() + 400 * 864e5;     // a phone clock set wrong is kept; 2099 is not
  rows.forEach(r => {
    const t = r && Number(r.t);
    if (!r || typeof r !== 'object' || !(t >= lo && t <= hi) || !/^[a-z]{2,20}$/.test(String(r.k || ''))) { bad++; return; }
    const l = { t, s: /^[SML]$/.test(r.s) ? r.s : 'L', k: r.k, n: nums(r.n), x: scrub(typeof r.x === 'string' ? r.x : '') };
    if (/^[0-9a-z]{4,6}$/.test(r.c || '')) l.c = r.c;
    if (DAYRE.test(r.d || '')) l.dy = r.d;
    s.l.push(l);
  });
  if (bad) s.l.push({ t: now(), s: 'M', k: 'logread', n: { c: bad }, x: 'lines that could not be read, left out' });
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
const famCode = () => (App.famCode ? App.famCode.get() : '');
/* what the person said OK to: 0 nothing yet, 1 (true before 2026-12-23) reports without the family code, 2 with it,
   3 with the trail of changes too (TRAIL). Anything else (damaged, a minus, text) is 0: asked again, nothing sent. */
const CODE = 2, ASK = 3;
/* ASK_TRAIL: set true before RuPeace goes live to the public. While false (testing, the owner's call on 23 Dec 2026),
   someone who said OK before the trail is not asked again and their reports carry it; level 1 is only asked about the
   family code, as before. Any OK on a sheet that explains the trail saves level 3, so they are not asked at go-live. */
const ASK_TRAIL = false;
/** the level a sheet asks for now */
const askNow = () => (ASK_TRAIL ? ASK : codeOn() ? CODE : 1);
const okd = s => (s.asked === true ? 1 : [1, 2, 3].indexOf(s.asked) >= 0 ? s.asked : 0);
const codeOn = () => !!App.famCode && (!App.features || App.features.on('famcode'));
const codeOk = s => codeOn() && okd(s) >= CODE && !s.nocode;          // nocode: said OK while the sheet showed no code
const trailOk = s => !ASK_TRAIL || okd(s) >= ASK;
const goldOk = (kind, s) => (kind !== 'weekly' && kind !== 'severe') || trailOk(s);   // what the person shares themself says it all
/* lines added with the trail (23 Dec 2026): in a health report only once the person said OK to the sheet that says so.
   Until then they stay on the phone (shown on the App log page, whose Send to Support the person reads and taps), are never
   cleared by a report, and drop off after KEEP days like any line. */
const HELD = { gold: 1, buy: 1, buybad: 1, others: 1, ids: 1, more: 1, remind: 1, notify: 1 };
const held = l => /^r:/.test(l.k) || !!HELD[l.k];
/** which sheet was last shown to someone who had said OK before: 2 (the family code; was true/1 before the trail) or 3 */
const againAt = s => (s.again === 1 || s.again === true ? CODE : [2, 3].indexOf(s.again) >= 0 ? s.again : 0);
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
  sub = [l.c ? (K.cw || 'text') + ' ' + l.c : '', Array.isArray(l.v) ? 'app ' + l.v.join(' → ') : '', l.w || '', sub, l.f ? 'file ' + l.f : '', l.dy ? (K.dy || 'from') + ' ' + day1(l.dy) : ''].filter(Boolean).join(' · ');
  if (Array.isArray(l.g) && l.g.length) sub += ' · by date: ' + l.g.map(x => day1(x[0]) + ' ' + x[1]).join(', ');
  if (l.mo) sub += ' · for ' + MN[Number(l.mo.slice(5)) - 1] + ' ' + l.mo.slice(0, 4);
  if (l.p) sub += ' · person ' + l.p;
  if (l.rp) sub += ' · report ' + l.rp;
  if (Array.isArray(l.o)) sub += ' · ' + l.o.map(x => x[0] + ': ' + [x[1] ? x[1] + ' added' : '', x[2] ? x[2] + ' changed' : '', x[3] ? x[3] + ' deleted' : ''].filter(Boolean).join(', ')).join(' · ');
  if (Array.isArray(l.to)) sub += ' · ' + l.to.map(x => x[0] + (x[1] === '-' ? ' removed' : x[1] === '+' ? ' → a new one' : ' → ' + x[1])).join(' · ');
  if (Array.isArray(l.ids)) sub = 'new rows got their own codes: ' + l.ids.map(x => x[0] + ' → ' + x[1]).join(', ') + (sub ? ' · ' + sub : '');
  if (l.r) sub += ' · row ' + l.r;
  if (l.a) sub += ' · ' + l.a;   // gmail-hook
  if (l.pg) sub += (sub ? ' · ' : '') + 'screen: ' + l.pg;
  if (Array.isArray(l.m) && l.m.length) sub += ' · ' + l.m.map(x => 'text ' + x[0] + ' ' + Number(x[1].slice(8)) + ' ' + MN[Number(x[1].slice(5, 7)) - 1] + (HINT[x[2]] ? ' (' + HINT[x[2]] + ')' : '')).join(', ');
  if (Array.isArray(l.d) && l.d.length) sub += ' · entries per day, here/Google: ' + l.d.map(x => x[0].slice(8) + ' ' + MN[Number(x[0].slice(5, 7)) - 1] + ' ' + x[1] + '/' + x[2]).join(', ');
  return { title: K.t, sub };
}
/* ctx: lines from before a serious one, sent with it to show what led up to it. Indented, so the Google script
   (main.js reportLine_) never counts them: they are counted once, with the weekly report that also carries them.
   fam: the family code goes in, just under the first line (core/family-code.js): always in a log the person shares
   themself, in a health report only once they said OK to it (codeOk). */
function reportText(lines, kind, ctx, fam) {
  const s = load(), p = phoneState(), goldLine = goldNow();
  const head = ['RuPeace app log · report ' + s.id + ' · ' + when(now()) + (kind ? ' · ' + kind : '')].concat(fam && famCode() ? ['Family code: ' + famCode()] : [], [
    'App ' + (appVer() || '?') + ' · screens ' + screens() + ' · ' + android() + ' · ' + where(),
    'Phone: ' + (App.me && App.me() ? 'person ' + code('person:' + App.me().id) + ' · ' : '') + p.waiting + ' waiting · ' + p.dropped + ' set aside or to check · ' + p.conflicts + ' clashes · last sync ' + (p.lastSync ? when(p.lastSync) : 'never'),
    'Bank texts: ' + (p.sms ? 'on · ' + p.q.new + ' to review · ' + p.q.unread + ' unread · ' + p.q.done + ' done' : 'off')], goldLine && goldOk(kind, s) ? ['Gold: ' + goldLine] : [], ['--']);
  const one = l => { const x = lineText(l); return when(l.t) + ' ' + l.s + ' ' + x.title + (x.sub ? ' · ' + x.sub : ''); };
  const body = lines.map(one), before = (ctx || []).map(l => '  ' + one(l));
  const join = () => head.concat(body, before.length ? ['', 'Before it (sent again with the weekly report):'].concat(before) : []).join('\n');
  let out = join();
  while (out.length > CAP && before.length) { before.shift(); out = join(); }
  while (out.length > CAP && body.length) { body.shift(); out = head.concat(['(older lines left out)'], body).join('\n'); }
  return out;
}

/* ---------- sending: severe ones at once (a few a day at most), everything once a week; cleared once saved ---------- */
let sending = false;
async function send(kind) {
  const s = load();
  if (sending || !s.on || !okd(s) || typeof App.postReport !== 'function') return false;   // never without the person's OK
  const may = l => trailOk(s) || !held(l);                             // the trail only once they said OK to it
  const lines = kind === 'severe' ? s.l.filter(l => l.s === 'S' && !l.sent && may(l)) : s.l.filter(l => !l.sent && may(l));
  if (!lines.length && kind === 'severe') return false;
  sending = true;
  try {
    const cnt = { S: 0, M: 0, L: 0 }; lines.forEach(l => { cnt[l.s] = (cnt[l.s] || 0) + 1; });
    const first = lines.length ? lines[0].t : 0, lastT = lines.length ? lines[lines.length - 1].t : 0;
    const ctx = kind === 'severe' ? s.l.filter(l => !l.sent && l.s !== 'S' && may(l) && l.t >= first - CTX_MS && l.t <= lastT).slice(-CTX) : null;
    const fam = codeOk(s); if (fam) await App.famCode.ready();
    const t0 = now();
    const r = await App.postReport({ id: s.id, kind, app: appVer(), sev: cnt, text: reportText(lines, kind, ctx, fam) });
    if (!r || !r.ok) return false;
    const today = new Date().toDateString();
    if (kind === 'severe') { if (s.sd !== today) { s.sd = today; s.sn = 0; } s.sn++; }
    else { s.last = now(); s.next = now() + WEEK; }
    cleared(lines, kind === 'severe' ? 'serious ones, at once' : 'weekly', kind !== 'severe', t0);
    return true;
  } catch (e) { return false; } finally { sending = false; }
}
/** saved on Google: those lines are cleared here, and a line says when and why. A weekly report or a log sent to support
 *  also clears the earlier "Report sent" lines, so its own is the first line: the next report sends only what came after. */
function cleared(lines, why, all, t0) {
  const s = load(), gone = new Set(lines);
  s.l = s.l.filter(l => !gone.has(l) && !(all && l.k === 'sent'));
  s.l.push({ t: t0 || now(), s: 'L', k: 'sent', n: { lines: lines.length }, x: why, sent: true });   // t0: before anything that came in meanwhile
  s.l.sort((a, b) => a.t - b.t);
  save();
}
/* once per phone after this update, after a sync: where things stand (counts only). Sent at once only when something
   is off (changes set aside or clashing, or days whose entries on the phone and in Google differ by more than the
   changes still waiting can explain), so a phone that lost something is seen even if no one says so; all good, it goes
   with the weekly report. A change merely waiting is not off (an entry typed a moment ago waits for the next sync; one
   waiting over a day has its own severe line, stuckCheck): it made a clean phone serious (2.6.5, 18 Dec 2026). */
function snapshot() {
  const s = load();
  if (s.snap1 || !App.sync || !App.sync.status) return;
  const st = App.sync.status();
  if (!st.lastSync || Date.parse(st.lastSync) < OPENED) return;
  const got = App.sync.dayCounts ? App.sync.dayCounts(10) : null;
  const days = Array.isArray(got) ? got.filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x[0])).map(x => [x[0], Number(x[1]) || 0, Number(x[2]) || 0]).slice(-10) : null;
  const n = { waiting: st.pending || 0, dropped: st.dropped || 0, conflicts: st.conflicts || 0 };
  const gap = (days || []).reduce((t, x) => t + Math.abs(x[1] - x[2]), 0);
  const off = n.dropped > 0 || n.conflicts > 0 || gap > n.waiting;
  const line = log('snap', n, off ? 'S' : 'L');
  if (days) line.d = days;
  s.snap1 = 1;
  save();
}
/* a new app log (a new report id): a new phone, or the screens' storage cleared while the Android side kept its bank
   texts (a 2.6.4 phone's texts were checked again on 18 Dec 2026 under a new id). Medium when texts were kept. */
function freshLine(s) {
  delete s.fresh;
  let n = 0; try { const A = window.RuPeaceAndroid; if (A && A.smsQueue) n = (JSON.parse(A.smsQueue()).queue || []).length; } catch (e) { n = 0; }
  log('fresh', { texts: n }, n ? 'M' : 'L');
}
/* bank messages switched on or off (here, in Android's settings, or by a reinstall, which starts with them off): a line
   when it changes, and the state once when this log begins */
function smsSeen(s) {
  if (!window.RuPeaceAndroid || !App.sms || !App.sms.on) return;
  const on = !!App.sms.on();
  if (s.sms === on) return;
  const first = s.sms == null;
  s.sms = on;
  log('sms', { x: first ? (on ? 'on' : 'off') + ' when this log began' : on ? 'turned on' : 'turned off' });
}
/* RuPeace Gold: which plan covers this person, and how (31 Dec 2026). In words and dates only: never the purchase, a price,
   who pays by name, or a gift's message. In a health report as the trail is: see ASK_TRAIL. */
const GOLD_ST = { renews: 'renews', ends: 'cancelled, ends', retry: 'payment failed, ends' };
function goldNow() {
  let g = null; try { g = App.gold && App.gold.state ? App.gold.state() : null; } catch (e) { g = null; }
  if (!g || !g.shown) return '';
  const m = g.now, p = { one: 'Gold One', family: 'Gold Family' }[g.plan];
  if (!p || !m) return 'none' + (Array.isArray(g.had) && g.had.length ? ', someone here had it before' : '');
  const day = DAYRE.test(m.until || '') ? ' ' + day1(m.until) + ' ' + m.until.slice(0, 4) : '';
  if (m.k !== 'paid') return p + ' · gift' + (day ? ' until' + day : '');
  return p + ' · bought by ' + (App.me && App.me() && Number(m.pay) === Number(App.me().id) ? 'this person' : 'person ' + code('person:' + m.pay)) + (GOLD_ST[m.st] && day ? ' · ' + GOLD_ST[m.st] + day : '') +
    ({ one: ', then Gold One', family: ', then Gold Family' }[m.nx] || '');
}
/* a purchase, step by step (31 Dec 2026): the plan, how it ended and why not, never the purchase itself or a price.
   why: the sentence the person saw, and the code Google gave (Google Play's own, or what it told RuPeace's script) */
const BUY = { open: 'Google Play opened', on: 'paid, Gold is on', closed: 'closed without paying', wait: 'Google is still waiting for the payment', no: 'did not go through',
  bad: 'Google took the purchase, RuPeace could not confirm it', found: 'found at Google Play, Gold is on', notyet: 'still not confirmed', check: 'Google could not be asked about it, it stays as it was', prices: 'Google Play gave no prices' };
function buyLine(plan, how, e) {
  if (!Object.prototype.hasOwnProperty.call(BUY, how)) return;
  const p = { one: 'Gold One', family: 'Gold Family' }[String(plan || '').replace('gold_', '')], why = String((e && e.why) || ''), said = String((e && e.message) || '').replace(/\.$/, '');
  const c = e && typeof e.code === 'number' ? e.code : /^play \d{3}$/.test(why) ? Number(why.slice(5)) : undefined;
  log(how === 'bad' ? 'buybad' : 'buy', { x: [p, BUY[how], said].filter(Boolean).join(' · '), code: c }, how === 'no' || how === 'notyet' ? 'M' : undefined);
}
/** a line when the plan, how it was got or how it stands changes (never each month's new date), and once when this log begins */
function goldSeen(s) {
  const t = goldNow(); if (!t) return;
  const same = t.replace(/ \d{1,2} [A-Z][a-z]{2} \d{4}/g, '');
  if (s.gold === same) return;
  const first = s.gold == null; s.gold = same;
  log('gold', { gold: t + (first ? ' when this log began' : '') });
}
if (document.addEventListener) document.addEventListener('gold', () => { try { goldSeen(load()); } catch (e) { /* never stops the app */ } });
const OPENED = now();
const dueAt = s => Number(s.next) || 0;                               // a damaged date counts as due, never as “never”
async function tick() {
  const s = load();
  takeAndroid();
  try { smsSeen(s); } catch (e) { /* never stops the app */ }
  try { goldSeen(s); } catch (e) { /* never stops the app */ }
  try { snapshot(); } catch (e) { /* a health check never stops the app */ }
  if (!s.on || !okd(s) || navigator.onLine === false) return;   // nothing leaves the phone until the person answered the sheet
  const today = new Date().toDateString();
  if (s.l.some(l => l.s === 'S' && !l.sent) && !(s.sd === today && s.sn >= SEVERE_A_DAY)) await send('severe');
  if (now() >= dueAt(s)) await send('weekly');
}

/* ---------- screens ---------- */
const cap = t => '<div class="ph-cap"><span>' + t + '</span></div>';
const short = t => { const d = new Date(t); return d.getDate() + ' ' + MN[d.getMonth()]; };
const switchSub = s => s.on ? 'Once a week, next on ' + short(Math.max(dueAt(s), now())) + '. Serious problems at once.' : 'Off';
const TICKS = ['No amounts or balances', 'No names, payees or notes', 'No bank messages, no account or card digits'];
const ticks = list => '<ul class="al-ticks">' + list.map(t => '<li>' + App.ico('check') + '<span>' + esc(t) + '</span></li>').join('') + '</ul>';
/** the log as the person sends it (App log › Send to Support, Support › Email us): what is on the phone, 7 days at most.
 *  What a report took is cleared (cleared()), so this is what came since the last one, below its "Report sent" line */
const supportLines = () => load().l.filter(l => l.t >= now() - 7 * DAY);
const shareText = () => reportText(supportLines(), 'support', null, true);
/** what the next health report would hold: the lines not sent yet */
const nextText = () => reportText(load().l.filter(l => !l.sent || l.k === 'sent'), '', null, codeOk(load()));
/** App log › Send to Support: the log, as shown, straight to RuPeace's own script (google/main.js report_, kind
 *  'support'), which keeps it with the health reports and emails it to the developer at once. No other app, no email
 *  address of the developer's on the phone; the person gets the report code to quote. */
/** sends `text` (made from `lines` at t0) to support; once Google saved it, those lines are cleared here */
async function toSupport(lines, text, t0) {
  const s = load(), cnt = { S: 0, M: 0, L: 0 };
  lines.forEach(l => { if (!l.sent) cnt[l.s] = (cnt[l.s] || 0) + 1; });
  let r = null;
  try { r = typeof App.postReport === 'function' ? await App.postReport({ id: s.id, kind: 'support', app: appVer(), sev: cnt, text }) : null; } catch (e) { r = null; }
  if (r && r.ok) cleared(lines.filter(l => !l.sent), 'to support', true, t0);
  return r;
}
const mailOk = () => !!(App.support && App.support.open && (!App.features || App.features.on('support')));
/** "See an example" on the health-reports ask: what this phone would send now */
async function exampleSheet() {
  if (App.famCode) await App.famCode.ready();
  return App.bsheet({ title: 'What a report looks like', cls: 'al-sheet',
    body: '<p class="sy-intro">This is what this phone would send now. Nothing else goes.</p><pre class="al-pre">' + esc(nextText()) + '</pre>' +
      ticks(TICKS) + '<div class="sy-foot"><button type="button" class="btn primary" data-bs-close>Close</button></div>' });
}
/* what stays on the phone and what goes to support, as a picture with the two lists under it (owner's pick AB1, 27 Dec
   2026). Never say here that bank texts go "as short codes": it reads as if the messages were sent. */
const PIC = { here: [['Milk', '₹60'], ['Fuel', '₹900'], ['Rent', '₹9,500'], ['Eggs', '₹84']], goes: [['Opened', '9:14'], ['Synced', '9:14'], ['1 added', '9:20'], ['Error', '9:31']] };
const STAYS = ['Bank messages', 'Amounts, balances', 'Names, payees, notes', 'Account, card digits'], GOES = ['What the app did', 'When it did it', 'Any errors'];
const LOCK = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9.500" rx="2.500"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const DONE = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>';
/** the two lists, side by side: what stays on the phone, and `goes` (App log, and the health-reports ask) */
const sides = goes => {
  const list = (ic, a) => '<ul class="al-two">' + a.map(t => '<li>' + ic + '<span>' + esc(t) + '</span></li>').join('') + '</ul>';
  return '<div class="al-half"><b>Stays here</b><b>Goes to support</b></div><div class="al-lists" style="--n:' + Math.max(STAYS.length, goes.length) + '">' + list(LOCK, STAYS) + list(DONE, goes) + '</div>';
};
function goesCard() {
  const row = (x, w, y, r) => '<text x="' + x + '" y="' + y + '">' + r[0] + '</text><text x="' + (x + w) + '" y="' + y + '" text-anchor="end">' + r[1] + '</text>';
  return '<div class="ph-card sl-card al-goes"><svg class="sl-pic" viewBox="0 0 320 134" aria-hidden="true">' +
    '<rect class="mob" x="29" y="4" width="92" height="126" rx="15"/><rect class="ear" x="64" y="12" width="22" height="4" rx="2"/>' +
    PIC.here.map((r, i) => (i ? '<path class="gr" d="M39 ' + (23.5 + i * 25) + 'h72"/>' : '') + row(39, 72, 40 + i * 25, r)).join('') +
    '<path class="way" d="M133 67h9M180 67h9"/><circle class="kc" cx="161" cy="67" r="16"/><path class="kl" d="M154 67h13M162 61.500l5.500 5.500-5.500 5.500"/>' +
    '<rect class="pap" x="199" y="9" width="108" height="114" rx="9"/><path class="hd" d="M199 22v-4a9 9 0 0 1 9-9h90a9 9 0 0 1 9 9v4z"/>' +
    PIC.goes.map((r, i) => (i ? '<path class="gr" d="M199 ' + (24 + i * 24) + 'h108"/>' : '') + row(208, 90, 42 + i * 24, r)).join('') + '</svg>' +
    sides(GOES.concat(famCode() ? ['Your family code'] : [], goldNow() ? ['Gold plan, purchases'] : [])) + '</div>';
}
/* Account › App log (owner 2026-12-23): the switch; while it is on, the log exactly as it would go and Send to Support
   at the end of it. Off: the switch alone. What is sent is the text on the screen, not a newer one.
   A sync that ends redraws the page (App.refresh), so what is going on lives in `visit`, not on the page: a send on its
   way stays one send, and "Sent" or an error stays until the person leaves the page. */
let visit = { st: '', msg: '', scroll: 0 };                             // st: '' ready | busy | sent
const here = () => /[?&]s=applog\b/.test(location.hash);              // still on the App log: a late answer never draws over another page
let redraw = null;                                                     // draws the App log that is on the screen now
window.addEventListener('hashchange', () => { if (visit.st !== 'busy') visit = { st: '', msg: '', scroll: 0 }; });
async function sendShown(v, got) {
  if (v.st) return;                                                     // a second tap
  v.st = 'busy'; v.msg = ''; v.got = got; if (redraw && here()) redraw();
  const r = await toSupport(got.lines, got.text, got.t0);
  if (r && r.ok) v.st = 'sent';
  else { v.st = ''; v.msg = navigator.onLine === false ? 'No internet. Connect and try again.' : (r && r.error) || 'Couldn’t send just now. Try again in a little while.'; }
  if (redraw && here()) redraw();
}
function page(el, top) {
  const s = load();
  takeAndroid();
  let turn = 0;                                                      // which drawing is on the screen: a late one never replaces it
  const draw = redraw = async () => {
    const me = ++turn, v = visit;
    if (App.famCode && s.on) { try { await App.famCode.ready(); } catch (e) { /* sent without it */ } if (me !== turn || !here()) return; }
    const t0 = now(), lines = s.on ? supportLines() : [];
    const got = v.st === 'busy' ? v.got : { t0, lines, text: s.on && v.st !== 'sent' ? reportText(lines, 'support', null, true) : '' };
    const body = v.st === 'sent' ? '<div class="ph-card al-done"><b>Sent to RuPeace support.</b> Your report code is <b>' + esc(s.id) + '</b>. Quote it if you write to us.</div>'
      : cap('What goes and what stays') + goesCard() + cap('What support gets, word for word') +
        '<div class="ph-card al-log"><div class="al-box"><pre class="al-pre">' + esc(got.text) + '</pre></div><p class="al-say">Since the last report. Cleared once sent.</p>' +
        '<p class="al-err" role="alert">' + esc(v.msg) + '</p><button type="button" class="btn primary" data-al-send' + (v.st === 'busy' ? ' disabled>Sending…' : '>Send to Support') + '</button>' +
        (mailOk() ? '<button type="button" class="btn" data-al-mail>Email us with a screenshot</button>' : '') + '</div>';
    el.innerHTML = top +
      '<div class="ph-card al-card"><button type="button" class="pss-sw" role="switch" data-al-on aria-checked="' + !!s.on + '"><span>Send health reports<small>' + esc(switchSub(s)) + '</small></span><i></i></button></div>' +
      (s.on ? body : '');
    const go = el.querySelector('[data-al-send]'), em = el.querySelector('[data-al-mail]'), pre = el.querySelector('.al-pre');
    if (pre) {
      const more = () => { const b = pre.parentNode; if (b && b.classList) b.classList.toggle('more', pre.scrollHeight - pre.scrollTop - pre.clientHeight > 4); };   // faded while there is more below
      const place = () => { pre.scrollTop = v.scroll; more(); };
      place(); pre.onscroll = () => { v.scroll = pre.scrollTop; more(); };
      if (window.ResizeObserver) new ResizeObserver(place).observe(pre);   // a page is drawn before it is on the screen: placed once it is
    }
    if (em) em.onclick = () => App.support.open();                    // Support › Email us: their own email app, log ticked
    if (go) go.onclick = () => sendShown(v, got);
  };
  el.onclick = e => {
    if (!e.target.closest('[data-al-on]')) return;
    s.on = !s.on;
    const ask = s.on && okd(s) < askNow();                           // switched on, but never shown what a report holds now: show it
    if (!s.on) s.asked = Math.max(1, okd(s));
    save(); draw();
    if (ask) return consentSheet(draw);
    App.toast(s.on ? 'Health reports on' : 'Health reports off'); if (s.on) tick();
  };
  return draw();
}
/* asked once, after an update or on a new phone: the switch is on; OK keeps whatever it shows. Someone who said OK to
   less than a report now holds (the family code from 2.7.0, the trail of changes from 23 Dec 2026) sees "Health reports
   changed" once for each new level; until they tap OK there, their reports go without what is new. Not asked again if
   reports are off, or if they closed that sheet (switching reports off and on shows it again). */
const toAsk = s => { const n = askNow(); return !okd(s) || (okd(s) < n && s.on && againAt(s) < n); };
const NEW_TRAIL = 'reports now also carry a trail of changes, by field name only, never what it says.';
const NEW_CODE_ONLY = 'each report now also carries your family code, so a problem you report can be matched to your family.';
const NEW_CODE = NEW_CODE_ONLY.slice(0, -1) + '. And ';
/* everything a report holds, a line each (owner's pick B, 30 Dec 2026: two short lists in place of a long paragraph).
   A new kind of thing in a report goes here too, and in the privacy page: never behind an (i) */
const ASK_GOES = ['App opens, updates', 'How syncs went', 'Any errors', 'Texts added or not', 'What was changed', 'Reminders, settings'];
/** the sheet's words (also for the owner to read): first ask, or what is new since the person last said OK */
function sheetWords(s) {
  const was = okd(s), code = codeOn();
  return {
    title: was ? 'Health reports changed' : 'Help keep RuPeace working',
    news: !was ? '' : !ASK_TRAIL ? 'New: ' + NEW_CODE_ONLY + ' Reports also carry a trail of changes, by field name only, never what it says.'
      : 'New: ' + (code && was < CODE ? NEW_CODE + NEW_TRAIL : NEW_TRAIL.charAt(0).toUpperCase() + NEW_TRAIL.slice(1)) + ' Until you tap OK, your reports go without it.',
    goes: ASK_GOES.concat(code ? ['Your family code'] : [], goldNow() ? ['Gold plan, purchases'] : []),
    say: 'Changes go as “amount changed by you”, never the amount. Bank texts go as “added” or “left out”, never the words.' + (code ? ' The code doesn’t show who you are.' : ''),
  };
}
let asking = false;                                                    // a consent sheet is open
function consentSheet(done) {
  const s = load(), w = sheetWords(s);
  asking = true;
  if (okd(s)) { s.again = askNow(); save(); }
  const d = App.bsheet({ title: w.title, cls: 'al-sheet',
    body: (w.news ? '<p class="sy-intro al-new"><b>New:</b> ' + esc(w.news.slice(5)) + '</p>' : '') +
      '<div class="al-sides">' + sides(w.goes) + '</div><p class="sy-intro al-how">' + esc(w.say) + '</p>' +
      '<div class="ph-card al-card"><button type="button" class="pss-sw" role="switch" data-al-on aria-checked="' + !!s.on + '"><span>Send health reports<small>Once a week. Serious problems at once.</small></span><i></i></button></div>' +
      '<div class="sy-foot"><button type="button" class="btn" data-al-ex>See an example</button><button type="button" class="btn primary" data-al-ok>OK</button></div>',
    onClose: () => { asking = false; save(); if (done) done(); } });   // closed without OK: not an answer (a first ask comes back next open)
  const sw = d.querySelector('[data-al-on]');
  sw.onclick = () => { s.on = !s.on; sw.setAttribute('aria-checked', String(s.on)); save(); };
  d.querySelector('[data-al-ex]').onclick = () => exampleSheet();
  d.querySelector('[data-al-ok]').onclick = () => { asking = false; s.asked = ASK; if (codeOn()) delete s.nocode; else s.nocode = 1; save(); d.close2(); if (s.on) tick(); };
}
function consent() {
  const s = load();
  if (!toAsk(s) || !App.me || !App.me()) return;
  const show = () => {
    if (!/^#\/(home)?$/.test(location.hash || '#/') || document.querySelector('dialog[open], .rp-lock, .gx, .hx') || App.permAsking ||
        (App.guide && App.guide.quiet && !App.guide.quiet())) return setTimeout(show, 3000);   // after the welcome and the notifications ask
    if (asking || !toAsk(load())) return;                            // asked from two places at once: one sheet
    consentSheet();
  };
  if (App.news && App.news.after) App.news.after(() => setTimeout(show, 1500)); else setTimeout(show, 4000);
}

/* ---------- the app opening, updates and screen errors ---------- */
(function opened() {
  const s = load(), v = appVer();
  if (s.fresh) freshLine(s);
  if (v && s.v && s.v !== v) log('update', { ver: [s.v, v] });
  if (v) s.v = v;
  log('open', { ver: v });
})();
const where1 = st0 => {                                                // up to 3 steps of where an error came from, newest first
  const out = [], re = /([\w-]+\.js)[^:\s]*:(\d+)/g; let m;
  while ((m = re.exec(String(st0 || ''))) && out.length < 3) { const w = m[1].slice(-30) + ':' + m[2].slice(0, 6); if (out[out.length - 1] !== w) out.push(w); }
  return out.join(' < ');
};
/* the screen open now, by the app's own name for it ("settings categories"): the first word of the address and its s=, letters only;
   never the rest of it (a row's number, a search) */
const screenNow = () => { const m = /^#\/([a-z]{2,20})(?=[/?]|$)/.exec(location.hash || ''), s = /[?&]s=([a-z]{2,20})(?=&|$)/.exec(location.hash || ''); return m ? m[1] + (s ? ' ' + s[1] : '') : ''; };
let errs = 0, lays = 0;
window.addEventListener('error', e => {
  // the browser saying a screen changed size while it was being measured: it goes on by itself in the next frame and nothing stopped, so it is
  // a note (which screen, once a day), never "A screen stopped with an error" with an email at once (27 Dec 2026)
  if (e && !e.error && /^ResizeObserver loop /.test(e.message || '')) { if (lays++ < 20) log('layout', { page: screenNow() }); return; }
  if (errs++ > 5 || !e || (!e.error && !e.message)) return;             // a loop of errors is one report, not hundreds
  if (/^Script error\.?$/.test(e.message || '')) return;                // another site's script: says nothing
  log('crash', { where: where1((e.error && e.error.stack) || (e.filename ? e.filename + ':' + e.lineno : '')), x: e.message, page: screenNow() });
});
window.addEventListener('unhandledrejection', e => {
  const r = e && e.reason;
  if (errs++ > 5 || !r || !(r instanceof Error) || /fetch|network|offline|reach Google/i.test(r.message || '')) return;
  log('crash', { where: where1(r.stack), x: r.message, page: screenNow(), sev: 'M' });
});
setInterval(() => { if (document.visibilityState === 'visible') tick(); }, 3600e3);
(function askOnce() { if (!toAsk(load())) return; if (App.me && App.me()) consent(); else setTimeout(askOnce, 3000); })();
setTimeout(tick, 30000);
setTimeout(tick, 120000);                                              // the health check, once a sync is in

App.applog = { buy: (p, how, e) => { try { buyLine(p, how, e); } catch (x) { /* never stops a purchase */ } }, tag: () => (App.me && App.me() ? code('person:' + App.me().id) + '.' + load().id : ''), log, fromSync, texts, hint, as, ask: consentSheet, toAsk: () => toAsk(load()), sheetWords: () => sheetWords(load()), how: () => curHow, page, consent, tick, send, scrub, code, supportNow: async () => { const t0 = now(), l = supportLines(); return toSupport(l, reportText(l, 'support', null, true), t0); }, state: () => load(), report: () => reportText(load().l), shareText };
})();
