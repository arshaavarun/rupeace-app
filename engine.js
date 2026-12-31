/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* engine.js - written by google/client/engine/bundle.py. Do not edit: change google/server/*.js or google/client/engine/*.js and build again. */
(function (root) {
// ---- google/client/engine/shim.js
/* RuPeace local engine — browser versions of the Apps Script services google/server/*.js uses.
   Bundled by google/client/engine/bundle.py into engine.js, in one function scope with the server files, so the
   server code finds SpreadsheetApp, LockService, Session, Utilities, PropertiesService and CacheService here.
   Behaves like google/test/fakes.js where it matters: a string written into a cell that is not formatted '@'
   becomes a number / Date / boolean (as Sheets does), ranges outside the grid throw, setValues needs exact sizes.
   One spreadsheet per engine (RPShim_.use(...) picks the one the next call runs on). */

const RPShim_ = (function () {
  const NUMERIC = /^\s*[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?\s*$/;
  const ISO_DATE = /^\d{4}-\d{1,2}-\d{1,2}$/;
  const TZ = 'Asia/Kolkata';

  function Range(sheet, row, col, nr, nc) {
    if (row < 1 || col < 1 || nr < 1 || nc < 1) throw new Error('Bad range ' + [row, col, nr, nc].join(','));
    if (row + nr - 1 > sheet.maxRows || col + nc - 1 > sheet.maxCols) {
      throw new Error('The coordinates of the range are outside the dimensions of the sheet.');
    }
    this.sheet = sheet; this.row = row; this.col = col; this.nr = nr; this.nc = nc;
  }
  Range.prototype.getValues = function () {
    const out = [];
    for (let i = 0; i < this.nr; i++) {
      const src = this.sheet.data[this.row + i - 1] || [];
      const row = new Array(this.nc);
      for (let j = 0; j < this.nc; j++) {
        const v = src[this.col + j - 1];
        row[j] = v === undefined || v === null ? '' : (v instanceof Date ? new Date(v.getTime()) : v);
      }
      out.push(row);
    }
    return out;
  };
  Range.prototype.setValues = function (values) {
    if (!Array.isArray(values) || values.length !== this.nr) throw new Error('The number of rows in the data does not match the number of rows in the range.');
    for (let i = 0; i < this.nr; i++) {
      if (!Array.isArray(values[i]) || values[i].length !== this.nc) throw new Error('The number of columns in the data does not match the number of columns in the range.');
    }
    for (let i = 0; i < this.nr; i++) for (let j = 0; j < this.nc; j++) this.sheet.put(this.row + i - 1, this.col + j - 1, values[i][j]);
    return this;
  };
  Range.prototype.setNumberFormat = function (f) {            // formats are kept per column (all the server needs)
    for (let j = 0; j < this.nc; j++) this.sheet.formats[this.col + j - 1] = f;
    return this;
  };
  Range.prototype.setNumberFormats = function (fs) {
    if (fs.length !== this.nr || fs.some(r => r.length !== this.nc)) throw new Error('setNumberFormats: dimensions do not match');
    for (let j = 0; j < this.nc; j++) this.sheet.formats[this.col + j - 1] = fs[0][j];
    return this;
  };
  Range.prototype.getNumberFormats = function () {
    const out = [];
    for (let i = 0; i < this.nr; i++) {
      const row = [];
      for (let j = 0; j < this.nc; j++) row.push(this.sheet.formats[this.col + j - 1] || 'General');
      out.push(row);
    }
    return out;
  };
  Range.prototype.clearContent = function () {
    for (let i = 0; i < this.nr; i++) {
      const r = this.sheet.data[this.row + i - 1];
      if (r) for (let j = 0; j < this.nc; j++) r[this.col + j - 1] = '';
    }
    return this;
  };

  function Sheet(name) {
    this.name = name; this.maxRows = 1000; this.maxCols = 26; this.data = []; this.formats = [];
  }
  Sheet.prototype.getName = function () { return this.name; };
  Sheet.prototype.put = function (r, c, v) {                  // what Sheets does with a written value
    if (!this.data[r]) this.data[r] = [];
    const f = this.formats[c] || 'General';
    if (v === undefined || v === null) v = '';
    if (typeof v === 'string' && f !== '@' && v !== '') {
      if (NUMERIC.test(v)) v = Number(v);
      else if (ISO_DATE.test(v)) { const p = v.split('-').map(Number); v = new Date(p[0], p[1] - 1, p[2]); }
      else if (/^(TRUE|FALSE)$/i.test(v)) v = /^true$/i.test(v);
    }
    this.data[r][c] = v;
  };
  Sheet.prototype.getLastRow = function () {
    for (let r = this.data.length - 1; r >= 0; r--) {
      const row = this.data[r];
      if (row && row.some(v => v !== '' && v !== undefined && v !== null)) return r + 1;
    }
    return 0;
  };
  Sheet.prototype.getLastColumn = function () {
    let m = 0;
    this.data.forEach(row => {
      if (!row) return;
      for (let c = row.length - 1; c >= m; c--) if (row[c] !== '' && row[c] !== undefined && row[c] !== null) { m = c + 1; break; }
    });
    return m;
  };
  Sheet.prototype.getMaxRows = function () { return this.maxRows; };
  Sheet.prototype.getMaxColumns = function () { return this.maxCols; };
  Sheet.prototype.getDataRange = function () {
    return new Range(this, 1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn()));
  };
  Sheet.prototype.getRange = function (row, col, nr, nc) {
    if (typeof row === 'string') throw new Error('A1 notation is not supported by the local engine');
    return new Range(this, row, col, nr || 1, nc || 1);
  };
  Sheet.prototype.insertRowsAfter = function (after, n) {
    while (this.data.length < after) this.data.push([]);
    const rows = [];
    for (let i = 0; i < n; i++) rows.push([]);
    this.data.splice.apply(this.data, [after, 0].concat(rows));
    this.maxRows += n;
    return this;
  };
  Sheet.prototype.insertColumnsAfter = function (after, n) {
    this.data.forEach(row => { if (row && row.length > after) row.splice.apply(row, [after, 0].concat(new Array(n).fill(''))); });
    this.formats.splice.apply(this.formats, [after, 0].concat(new Array(n).fill(this.formats[after - 1] || 'General')));
    this.maxCols += n;
    return this;
  };
  Sheet.prototype.deleteRow = function (r) { return this.deleteRows(r, 1); };
  Sheet.prototype.deleteRows = function (r, n) {
    if (r < 1 || r + n - 1 > this.maxRows) throw new Error('deleteRows out of range');
    this.data.splice(r - 1, n);
    this.maxRows -= n;
    return this;
  };
  Sheet.prototype.setFrozenRows = function () { return this; };

  function Spreadsheet() { this.sheets = []; }
  Spreadsheet.prototype.getId = function () { return 'local-copy'; };
  Spreadsheet.prototype.getName = function () { return 'RuPeace (this device)'; };
  Spreadsheet.prototype.getSheets = function () { return this.sheets.slice(); };
  Spreadsheet.prototype.getSheetByName = function (n) { return this.sheets.find(s => s.name === n) || null; };
  Spreadsheet.prototype.insertSheet = function (n) {
    if (this.getSheetByName(n)) throw new Error('A sheet with the name "' + n + '" already exists.');
    const s = new Sheet(n);
    this.sheets.push(s);
    return s;
  };
  /** A tab filled straight from rows (no conversions): header, values, and a format per column. */
  Spreadsheet.prototype.fill = function (name, header, rows, formats) {
    const s = this.getSheetByName(name) || this.insertSheet(name);
    s.data = [header.slice()].concat(rows);
    s.formats = formats.slice();
    s.maxRows = Math.max(1000, s.data.length + 50);
    s.maxCols = Math.max(26, header.length);
    return s;
  };

  function formatDate(date, tz, pattern) {
    const parts = {};
    new Intl.DateTimeFormat('en-GB', { timeZone: tz || TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit',
      minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(date.getTime()))
      .forEach(p => { parts[p.type] = p.value; });
    return pattern.replace('yyyy', parts.year).replace('MM', parts.month).replace('dd', parts.day)
      .replace('HH', parts.hour).replace('mm', parts.minute).replace('ss', parts.second);
  }

  // SHA-256 of a UTF-8 string, as Apps Script's signed bytes (-128..127).
  const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98,
    0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6,
    0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3,
    0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e,
    0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116,
    0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814,
    0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  function utf8(s) {
    if (typeof TextEncoder !== 'undefined') return Array.from(new TextEncoder().encode(s));
    return Array.from(unescape(encodeURIComponent(s)), c => c.charCodeAt(0));
  }
  function sha256(text) {
    const bytes = utf8(String(text));
    const bitLen = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    for (let i = 7; i >= 0; i--) bytes.push(i > 3 ? 0 : (bitLen >>> (i * 8)) & 0xff);
    const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const w = new Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let o = 0; o < bytes.length; o += 64) {
      for (let i = 0; i < 16; i++) w[i] = (bytes[o + 4 * i] << 24) | (bytes[o + 4 * i + 1] << 16) | (bytes[o + 4 * i + 2] << 8) | bytes[o + 4 * i + 3];
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], k = h[7];
      for (let i = 0; i < 64; i++) {
        const t1 = (k + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
        const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        k = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0;
      h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + k) | 0;
    }
    const out = [];
    h.forEach(x => { for (let i = 3; i >= 0; i--) { const b = (x >>> (i * 8)) & 0xff; out.push(b > 127 ? b - 256 : b); } });
    return out;
  }
  function uuid() {
    const c = typeof crypto !== 'undefined' ? crypto : null;
    if (c && c.randomUUID) return c.randomUUID();
    const b = [];
    for (let i = 0; i < 16; i++) b.push(c && c.getRandomValues ? c.getRandomValues(new Uint8Array(1))[0] : Math.floor(Math.random() * 256));
    b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
    const hx = b.map(x => (x + 0x100).toString(16).slice(1)).join('');
    return hx.slice(0, 8) + '-' + hx.slice(8, 12) + '-' + hx.slice(12, 16) + '-' + hx.slice(16, 20) + '-' + hx.slice(20);
  }

  // the engine whose spreadsheet / properties / cache the next server call uses
  let cur = { ss: null, props: new Map(), cache: new Map() };
  const lock = { held: false, tryLock() { this.held = true; return true; }, waitLock() { this.held = true; },
    releaseLock() { this.held = false; }, hasLock() { return this.held; } };

  return {
    Spreadsheet, sha256, uuid, formatDate, TZ,
    use(state) { cur = state; },
    services: {
      SpreadsheetApp: { getActiveSpreadsheet: () => cur.ss, openById: () => cur.ss },
      LockService: { getScriptLock: () => lock, getUserLock: () => lock, getDocumentLock: () => lock },
      Session: {
        getScriptTimeZone: () => TZ,
        getActiveUser: () => ({ getEmail: () => '' }),
        getEffectiveUser: () => ({ getEmail: () => '' }),
      },
      Utilities: {
        formatDate,
        DigestAlgorithm: { SHA_256: 'sha256' },
        Charset: { UTF_8: 'utf8' },
        computeDigest: (alg, text) => sha256(text),
        getUuid: uuid,
        sleep: () => {},
      },
      CacheService: { getScriptCache: () => ({ get: k => (cur.cache.has(k) ? cur.cache.get(k) : null),
        put: (k, v) => { cur.cache.set(k, String(v)); }, remove: k => { cur.cache.delete(k); } }) },
      PropertiesService: { getScriptProperties: () => ({
        getProperty: k => (cur.props.has(k) ? cur.props.get(k) : null),
        setProperty: (k, v) => { cur.props.set(k, String(v)); },
        deleteProperty: k => { cur.props.delete(k); },
        getProperties: () => { const o = {}; cur.props.forEach((v, k) => { o[k] = v; }); return o; },
      }) },
      lock,
    },
  };
})();
const SpreadsheetApp = RPShim_.services.SpreadsheetApp;
const LockService = RPShim_.services.LockService;
const Session = RPShim_.services.Session;
const Utilities = RPShim_.services.Utilities;
const CacheService = RPShim_.services.CacheService;
const PropertiesService = RPShim_.services.PropertiesService;

// ---- google/server/acct-close.js
// google/server/acct-close.js — closing an account or a card (owner, 2026-12-25), all in one request, so it either happens whole
// or not at all: the money left goes to another account (a card: what is owed is paid), the regular payments that go through it
// move to another account or stop, and the account is closed with its day (accounts.closed_on). Its entries stay.
//   GET  /api/setup/accounts/<id>/close    what the Close sheet asks about: {left, owed, used, uses: [...]}; for a closed one: {closed_on, moved, pays_to}
//   POST /api/setup/accounts/<id>/close    {date, amount, to_id, pays_to, moves: {recurring id: account id | 'stop'}}
//   POST /api/setup/accounts/<id>/reopen   Open it again: only the account; what moved stays where it went
// accounts.pays_to: the account its payments went to. The entries made here have source 'close'. Screens: core/phone-acct-close.js.
// Before 2026-12-25 an account could only be hidden (active 0, no closed_on): those show as closed too, without a day.

const CLOSE_STOP_ = 'stop';
function acctCloseRoutes_() {
  return [
    ['GET', /^\/api\/setup\/accounts\/(-?\d+)\/close$/, acctCloseGet_, ['id']],
    ['POST', /^\/api\/setup\/accounts\/(-?\d+)\/close$/, acctClose_, ['id']],
    ['POST', /^\/api\/setup\/accounts\/(-?\d+)\/reopen$/, acctReopen_, ['id']],
  ];
}

function acctCloseRow_(ctx) {
  const a = ctx.db.get('accounts', Number(ctx.groups.id));
  if (!a) throw ApiError_('That account no longer exists');
  return a;
}
const acctOpen_ = a => !!a && a.active !== 0;
/** What it has on a day, by RuPeace's count */
function acctBalance_(db, id, day) { const a = balances_(db, day).filter(x => x.id === id)[0]; return a ? a.balance : 0; }

/** The regular payments still going through it: switched on, not over, not a closed loan's or savings place's */
function acctUses_(db, a) {
  const cur = mi_(today_());
  return orderBy_(db.rows('recurring').filter(r => r.active !== 0 && (r.account_id === a.id || r.to_account_id === a.id)
    && !(r.end_month && mi_(r.end_month) < cur)), [['day'], ['id']]).filter(r => {
    if (r.type === 'loan' && r.loan_id) { const l = db.get('loans', r.loan_id); return !!l && l.active !== 0 && !String(l.closed_on || '').trim(); }
    if (r.type === 'savings' && r.savings_id) { const p = db.get('savings_places', r.savings_id); return !!p && p.active !== 0; }
    return true;
  });
}
/** Its money comes in to the account being closed (a salary, a transfer into it)? A credit card can't take its place then. */
const useIn_ = (r, a) => r.type === 'income' || r.to_account_id === a.id;
/** May this payment go to account t instead? '' or why not */
function acctCantTake_(r, a, t) {
  if (useIn_(r, a) && t.kind === 'card') return r.name + ' is money coming in, so it can’t go to a credit card';
  if (r.type === 'transfer' && (r.account_id === a.id ? r.to_account_id : r.account_id) === t.id) return r.name + ' already goes ' + (r.account_id === a.id ? 'to ' : 'from ') + t.name;
  return '';
}
/** A loan's payment goes on as long as the loan does; one that pays the card being closed has nothing left to pay */
const useCantStop_ = r => r.type === 'loan' && !!r.loan_id;
const useMustStop_ = (r, a) => a.kind === 'card' && r.to_account_id === a.id;

function acctCloseGet_(ctx) {
  const db = ctx.db, a = acctCloseRow_(ctx);
  const day = String(a.closed_on || '');
  if (!acctOpen_(a)) {
    const mv = db.all_('entries').filter(e => e.source === 'close' && e.type === 'transfer' && e.status === 'done' && e.date === day &&
      (a.kind === 'card' && e.to_account_id === a.id || e.account_id === a.id)).pop();
    const o = mv && db.get('accounts', mv.account_id === a.id ? mv.to_account_id : mv.account_id), p = a.pays_to ? db.get('accounts', a.pays_to) : null;
    return { closed: true, closed_on: day, moved: mv && o ? { amount: mv.amount, account_id: o.id, name: o.name, paid: mv.account_id !== a.id } : null, pays_to: p ? { id: p.id, name: p.name } : null };
  }
  const b = acctBalance_(db, a.id, today_()), owed = a.kind === 'card' && b < 0;
  return { closed: false, left: pyRound_(Math.abs(b), 2), owed, below: b < 0 && !owed, used: acctUsed_(db, a.id),
    uses: acctUses_(db, a).map(r => ({ id: r.id, name: r.name, amount: r.amount, frequency: r.frequency || 'monthly', into: useIn_(r, a), other: r.type === 'transfer' ? (r.account_id === a.id ? r.to_account_id : r.account_id) : null,
      stop: useMustStop_(r, a), keep: useCantStop_(r) })) };
}
/** Is anything pointing at it? Then it can only be closed, never deleted. */
function acctUsed_(db, id) { return SETUP_REFS_.accounts.some(rc => db.all_(rc[0]).some(r => r[rc[1]] === id)); }

/** The last day something moved on it: it can't have closed before that */
function acctLastDay_(db, a) {
  let day = String(a.opening_date || '');
  db.all_('entries').forEach(e => { if (e.status === 'done' && (e.account_id === a.id || e.to_account_id === a.id) && String(e.date) > day) day = String(e.date); });
  db.all_('loans').forEach(l => { if (l.kind === 'family' && l.account_id === a.id && String(l.start_date || '') > day) day = String(l.start_date); });
  return day;
}
const closeDay_ = d => Number(d.slice(8)) + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(d.slice(5, 7)) - 1] + ' ' + d.slice(0, 4);

/** The account another one's money or payments go to: open, not itself */
function closeTarget_(db, a, v, what) {
  let id = null;
  try { id = refId_(v); } catch (e) { throw ApiError_(what); }
  if (!id) throw ApiError_(what);
  const t = db.get('accounts', id);
  if (!t) throw ApiError_('That account no longer exists');
  if (t.id === a.id) throw ApiError_('Pick another account: ' + a.name + ' is the one being closed');
  if (!acctOpen_(t)) throw ApiError_(t.name + ' is closed. Pick another account');
  return t;
}
/** How a payment is made from its new account, when the old way can't be */
function closeMethod_(r, t) {
  if (t.kind === 'card') return 'Credit card';
  if (t.kind === 'cash') return 'Cash';
  return r.method === 'Credit card' || r.method === 'Cash' ? (r.type === 'income' || r.type === 'transfer' ? 'Bank transfer' : 'UPI') : r.method || '';
}
function closeCat_(db, type, re, name) {
  const c = db.all_('categories').filter(x => x.type === type && x.active !== 0 && re.test(x.name))[0];
  return c ? c.id : categoryIdFor_(db, name, type);
}
function closeEntry_(db, body) {
  const data = Object.assign(ledgerClean_(db, body), { status: 'done', source: 'close' });
  rowRefuse_(db, 'entries', null, db.get('entries', db.insert('entries', data)), true);
}

function acctClose_(ctx) {
  const db = ctx.db, body = ctx.body || {}, a = acctCloseRow_(ctx), card = a.kind === 'card';
  if (!acctOpen_(a)) throw ApiError_(a.name + ' is already closed');
  const day = iso_(body.date, 'date');
  if (day > today_()) throw ApiError_('The closing day can’t be in the future');
  const last = acctLastDay_(db, a);
  if (day < last) throw ApiError_((last === String(a.opening_date || '') ? 'It starts in RuPeace on ' : 'There is an entry on it on ') + closeDay_(last) + ', so it can’t have closed before that');

  // the money: what our count has (owed: a card with something to pay), and what was really paid out or paid
  const bal = pyRound_(acctBalance_(db, a.id, day), 2), owed = card && bal < 0, count = owed ? -bal : bal;
  const typed = !isBlank_(body.amount);
  if (!typed && Math.abs(bal) >= 1) throw ApiError_(owed ? 'Put what you paid to close it' : 'Put what was left in it');
  let amt = typed ? pyRound_(num_(body.amount, 0, 'amount'), 2) : 0;
  if (!isFinite(amt) || amt < 0) throw ApiError_('The amount can’t be below zero');
  if (Math.abs(amt - count) < 1 && count > 0) amt = count;            // rupees typed, paise in our count: the same money
  const diff = pyRound_(amt - count, 2);
  const to = amt > 0 ? closeTarget_(db, a, body.to_id, owed ? 'Pick the account it was paid from' : 'Pick where the money goes') : null;
  if (to && to.kind === 'card') throw ApiError_(owed ? 'A card can’t be paid from another card' : 'The money can’t go to a credit card');

  // the payments: each to the account picked for all, or its own, or stopped
  const uses = acctUses_(db, a), moves = body.moves && typeof body.moves === 'object' ? body.moves : {};
  const all = isBlank_(body.pays_to) ? null : closeTarget_(db, a, body.pays_to, 'Pick where its payments go');
  const plan = new Map();
  uses.forEach(r => {
    const own = moves[r.id];
    if (own === CLOSE_STOP_) {
      if (useCantStop_(r)) throw ApiError_(r.name + ' goes on till the loan is closed. Pick another account for it');
      return plan.set(r.id, null);
    }
    if (useMustStop_(r, a)) return plan.set(r.id, null);
    if (isBlank_(own) && all && r.type === 'transfer' && acctCantTake_(r, a, all) && all.kind !== 'card') return plan.set(r.id, null);   // from an account to itself: nothing left to move
    const t = isBlank_(own) ? all : closeTarget_(db, a, own, 'Pick another account for ' + r.name);
    if (!t) throw ApiError_('Pick where its payments go');
    const no = acctCantTake_(r, a, t);
    if (no) throw ApiError_(no);
    plan.set(r.id, t);
  });

  const who = a.owner_id || (ctx.me && ctx.me.person_id) || null, note = 'When ' + a.name + ' was closed';
  if (to) closeEntry_(db, { date: day, type: 'transfer', amount: amt, account_id: owed ? to.id : a.id, to_account_id: owed ? a.id : to.id, person_id: who, method: to.kind === 'cash' || a.kind === 'cash' ? 'Cash' : 'Bank transfer',
    description: (owed ? 'Paid off ' : 'Moved out of ') + a.name });
  if (Math.abs(diff) >= 0.005 && (typed || Math.abs(bal) >= 1)) {
    // left: more than our count is interest, less is the bank's charges. Owed: more is interest and charges. Cash, a wallet, or a count below zero: just a correction
    const spend = owed ? diff > 0 : diff < 0, bank = a.kind === 'bank' && bal >= 0;
    const w = owed && spend ? ['Card charges', /bank charges|card charges|card fees/i, 'Bank charges'] : bank && spend ? ['Bank charges', /bank charges/i, 'Bank charges']
      : bank ? ['Interest', /^interest\b/i, 'Interest'] : spend ? ['Untracked', /\bmisc|sundry/i, 'Miscellaneous'] : ['Balance correction', /other income/i, 'Other income'];
    closeEntry_(db, { date: day, type: spend ? 'expense' : 'income', amount: Math.abs(diff), category_id: closeCat_(db, spend ? 'expense' : 'income', w[1], w[2]), account_id: a.id, person_id: who,
      method: spend ? (card ? 'Credit card' : a.kind === 'cash' ? 'Cash' : 'Other') : '', description: w[0], note });
  }

  let moved = 0, stopped = 0;
  const swap = (r, t) => { const from = r.account_id === a.id; return from ? { account_id: t.id, method: closeMethod_(r, t) } : { to_account_id: t.id }; };
  uses.forEach(r => { const t = plan.get(r.id); if (t) { db.update('recurring', r.id, swap(r, t)); moved++; } else { db.update('recurring', r.id, { active: 0 }); stopped++; } });
  // what is waiting in Due goes with its payment; anything else waiting on this account goes where the payments go
  db.all_('entries').filter(e => e.status === 'pending' && (e.account_id === a.id || e.to_account_id === a.id)).forEach(e => {
    const k = /^rec:(-?\d+):/.exec(e.source_ref || ''), id = k ? Number(k[1]) : null;
    const t = id !== null && plan.has(id) ? plan.get(id) : all;
    if (t && !(e.type === 'transfer' && (e.account_id === t.id || e.to_account_id === t.id))) db.update('entries', e.id, swap(e, t));
    else if (id !== null || e.type === 'transfer') db.remove('entries', e.id);
    else db.update('entries', e.id, { account_id: null });
  });

  const kept = uses.map(r => plan.get(r.id)).filter(Boolean);
  db.update('accounts', a.id, { active: 0, closed_on: day, pays_to: all && kept.some(t => t.id === all.id) ? all.id : kept.length ? kept[0].id : null });
  return { row: db.get('accounts', a.id), moved, stopped };
}

function acctReopen_(ctx) {
  const db = ctx.db, a = acctCloseRow_(ctx);
  if (acctOpen_(a)) throw ApiError_(a.name + ' is already open');
  acctDigitsCheck_(db, a.id, { active: 1, last4: a.last4, provider: a.provider });   // its digits may be another account's by now
  db.update('accounts', a.id, acctOpened_());
  return { row: db.get('accounts', a.id) };
}
const acctOpened_ = () => ({ active: 1, closed_on: '', pays_to: null });

/** The open account a payment goes through now: a closed one's payments went to its pays_to (and so on); null when there is none */
function acctNow_(db, id) {
  let a = id ? db.get('accounts', id) : null;
  for (let i = 0; a && !acctOpen_(a) && i < 20; i++) a = a.pays_to ? db.get('accounts', a.pays_to) : null;
  return acctOpen_(a) ? a.id : null;
}
/** A deleted account is nobody's pays_to any more */
function acctGone_(db, id) { db.all_('accounts').filter(x => x.pays_to === id).forEach(x => db.update('accounts', x.id, { pays_to: null })); }

// ---- google/server/auth.js
// google/server/auth.js — PIN sign-in in front of every request (the Google version only).
//
// The web app runs as the owner and opens without a Google sign-in (so phones with several Google accounts work).
// Instead, every person gets a PIN. Signing in with a PIN gives the device a token; every api() call must carry it.
//
// Stored in Script Properties (never in the Sheet, never in exports):
//   pin:<person_id>  {salt, hash}         the PIN, salted and hashed many times
//   tok:<sha256>     {pid, at}            a signed-in device (the token itself is only on the device)
//   fail:login / fail:setup  {n, until}   wrong tries; 5 wrong in a row locks that door for 15 minutes
// The one-time setup code (first PIN, or "forgot my PIN") is checked against SETUP_HASH: a Script Property if set,
// else the SETUP_HASH_ constant that google/build.py writes into config.js from google/.setup-code (not in git).
//
// api(method, url, body, token) and apiBatch(calls, token) are the only functions the page calls; everything else
// ends in _ (private).

const AUTH_ = { person: null };              // who is signed in for the current request (null outside one)
const AUTH_TRIES_ = 5;
const AUTH_LOCK_MS_ = 15 * 60 * 1000;
const AUTH_TOKEN_DAYS_ = 365;
const AUTH_ROUNDS_ = 400;

function authProps_() {
  return PropertiesService.getScriptProperties();
}

function authHex_(text) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(text), Utilities.Charset.UTF_8);
  return bytes.map(b => ((b < 0 ? b + 256 : b) + 0x100).toString(16).slice(1)).join('');
}

function authPinHash_(salt, pin) {
  let h = salt + ':' + pin;
  for (let i = 0; i < AUTH_ROUNDS_; i++) h = authHex_(h + ':' + salt);
  return h;
}

function authRead_(key) {
  const raw = authProps_().getProperty(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

function authWrite_(key, val) {
  if (val === null) authProps_().deleteProperty(key);
  else authProps_().setProperty(key, JSON.stringify(val));
}

function authSetupHash_() {
  let h = '';
  try {
    h = authProps_().getProperty('SETUP_HASH') || '';
  } catch (e) {
    h = '';
  }
  if (!h && typeof SETUP_HASH_ !== 'undefined') h = SETUP_HASH_;
  return String(h || '').toLowerCase();
}

function authNormCode_(code) {
  return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function authCleanPin_(pin) {
  const p = String(pin == null ? '' : pin).trim();
  if (!/^\d{4,8}$/.test(p)) throw ApiError_('A PIN is 4 to 8 digits');
  return p;
}

/** Removes every PIN except those of the given people (Reset data). */
function authDropPins_(keepIds) {
  const keep = keepIds.map(Number);
  authPinIds_().filter(id => keep.indexOf(id) < 0).forEach(id => authWrite_('pin:' + id, null));
}

function authPinIds_() {
  return Object.keys(authProps_().getProperties())
    .filter(k => k.indexOf('pin:') === 0)
    .map(k => Number(k.slice(4)))
    .filter(n => n > 0);
}

/** Person id whose PIN this is, or null. */
function authWhosePin_(pin) {
  const ids = authPinIds_();
  for (let i = 0; i < ids.length; i++) {
    const rec = authRead_('pin:' + ids[i]);
    if (rec && rec.salt && authPinHash_(rec.salt, pin) === rec.hash) return ids[i];
  }
  return null;
}

function authSetPin_(pid, pin) {
  const owner = authWhosePin_(pin);
  if (owner !== null && owner !== pid) throw ApiError_('Someone else already uses that PIN. Pick a different one.');
  const salt = Utilities.getUuid().replace(/-/g, '');
  authWrite_('pin:' + pid, { salt, hash: authPinHash_(salt, pin) });
}

/** Throws while a door is locked. */
function authCheckLock_(door) {
  const f = authRead_('fail:' + door);
  if (f && f.until && f.until > Date.now()) {
    const min = Math.max(1, Math.ceil((f.until - Date.now()) / 60000));
    throw ApiError_('Too many wrong tries. Try again in ' + min + ' minute' + (min > 1 ? 's' : '') + '.');
  }
}

/** Counts a wrong try; returns the sentence to show. */
function authFail_(door, what) {
  const f = authRead_('fail:' + door) || { n: 0, until: 0 };
  const n = (f.until && f.until <= Date.now() ? 0 : f.n || 0) + 1;
  if (n >= AUTH_TRIES_) {
    authWrite_('fail:' + door, { n: 0, until: Date.now() + AUTH_LOCK_MS_ });
    return 'Wrong ' + what + '. Too many wrong tries: locked for 15 minutes.';
  }
  authWrite_('fail:' + door, { n, until: 0 });
  const left = AUTH_TRIES_ - n;
  return 'Wrong ' + what + '. ' + left + ' tr' + (left > 1 ? 'ies' : 'y') + ' left.';
}

function authIssueToken_(pid) {
  const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  authWrite_('tok:' + authHex_(token), { pid, at: Date.now() });
  return token;
}

/** Person id for a token, or null (unknown, expired, or that person's PIN was removed). */
function authTokenPerson_(token) {
  if (!token || typeof token !== 'string' || token.length < 32) return null;
  const key = 'tok:' + authHex_(token);
  const rec = authRead_(key);
  if (!rec || !rec.pid) return null;
  if (Date.now() - (rec.at || 0) > AUTH_TOKEN_DAYS_ * 864e5 || !authRead_('pin:' + rec.pid)) {
    authWrite_(key, null);
    return null;
  }
  return rec.pid;
}

function authPerson_(db, pid) {
  const p = db.all_('people').filter(x => Number(x.id) === Number(pid))[0];
  return p ? { id: p.id, name: p.name } : { id: pid, name: '' };
}

/** The /api/auth/* routes. Returns data or throws ApiError_. */
function authRoute_(method, path, body, token) {
  if (method === 'GET' && path === '/api/auth/state') return { has_pins: authPinIds_().length > 0 };

  if (method === 'POST' && path === '/api/auth/login') {
    authCheckLock_('login');
    const pin = String(body.pin == null ? '' : body.pin).trim();
    const pid = /^\d{4,8}$/.test(pin) ? authWhosePin_(pin) : null;
    if (pid === null) throw ApiError_(authFail_('login', 'PIN'));
    authWrite_('fail:login', null);
    return { token: authIssueToken_(pid), person: authPerson_(Db.open(), pid) };
  }

  if (method === 'POST' && path === '/api/auth/setup') {
    authCheckLock_('setup');
    const want = authSetupHash_();
    if (!want) throw ApiError_('This app has no setup code yet. Rebuild and upload it from the laptop.');
    if (authHex_(authNormCode_(body.code)) !== want) throw ApiError_(authFail_('setup', 'setup code'));
    authWrite_('fail:setup', null);
    const name = String(body.name || '').trim();
    if (!name) throw ApiError_('Type your name');
    const pin = authCleanPin_(body.pin);
    const db = Db.open();
    let p = db.all_('people').filter(x => String(x.name || '').trim().toLowerCase() === name.toLowerCase())[0];
    let pid = p ? Number(p.id) : db.insert('people', { name, relation: '', earns: 0, email: '', active: 1, sort: 0 });
    pid = Number(pid && pid.id !== undefined ? pid.id : pid);
    authSetPin_(pid, pin);
    db.commit();
    return { token: authIssueToken_(pid), person: authPerson_(db, pid) };
  }

  // the rest need a signed-in device
  const me = authTokenPerson_(token);
  if (!me) throw Object.assign(ApiError_('Sign in with your PIN.'), { signin: true });

  if (method === 'GET' && path === '/api/auth/me') return { person: authPerson_(Db.open(), me) };

  if (method === 'POST' && path === '/api/auth/logout') {
    authWrite_('tok:' + authHex_(token), null);
    return { ok: true };
  }

  if (method === 'GET' && path === '/api/auth/pins') {
    const ids = authPinIds_();
    return { me, people: Db.open().all_('people').map(p => ({ id: p.id, name: p.name, active: p.active, has_pin: ids.indexOf(Number(p.id)) >= 0 })) };
  }

  const m = /^\/api\/auth\/pins\/(\d+)$/.exec(path);
  if (m && method === 'PUT') {
    const pid = Number(m[1]);
    if (!Db.open().all_('people').some(p => Number(p.id) === pid)) throw ApiError_('No such person');
    authSetPin_(pid, authCleanPin_(body.pin));
    return { ok: true };
  }
  if (m && method === 'DELETE') {
    const pid = Number(m[1]);
    if (pid === me) throw ApiError_("You can't remove your own PIN while signed in with it");
    authWrite_('pin:' + pid, null);
    return { ok: true };
  }
  throw ApiError_('Not found');
}

/**
 * The client entry (doPost in main.js calls it). Same as apiRoute_() in router.js, plus the PIN check:
 * /api/auth/* is handled here; every other call needs a valid token, else {ok: false, error, signin: true}.
 */
function api(method, url, body, token) {
  method = String(method || 'GET').toUpperCase();
  let path = String(url || '');
  path = path.split('#')[0].split('?')[0];
  if (path.indexOf('/api/auth/') === 0) {
    let b = body;
    if (typeof b === 'string') {
      try {
        b = b ? JSON.parse(b) : {};
      } catch (e) {
        return { ok: false, error: 'Bad JSON' };
      }
    }
    if (!b || typeof b !== 'object') b = {};
    let lock = null;
    try {
      if (method !== 'GET') {
        lock = LockService.getScriptLock();
        if (!lock.tryLock(30000)) {
          lock = null;
          return { ok: false, error: 'Someone else is saving right now. Try again in a moment.' };
        }
      }
      return { ok: true, data: authRoute_(method, path, b, token) };
    } catch (e) {
      if (e && e.apiError) return e.signin ? { ok: false, error: e.message, signin: true } : { ok: false, error: e.message };
      console.error((e && e.stack) || e);
      return { ok: false, error: 'Something went wrong: ' + ((e && e.message) || e) };
    } finally {
      if (lock) lock.releaseLock();
    }
  }
  let pid = null;
  try {
    pid = authTokenPerson_(token);
  } catch (e) {
    console.error((e && e.stack) || e);
    return { ok: false, error: 'Something went wrong: ' + ((e && e.message) || e) };
  }
  if (!pid) return { ok: false, error: 'Sign in with your PIN.', signin: true };
  AUTH_.person = pid;
  try {
    return apiRoute_(method, url, body);
  } finally {
    AUTH_.person = null;
  }
}

/**
 * Several calls in one trip (each trip to Apps Script costs ~2.5 s, so the page sends what it needs together).
 * calls: [{method, url, body}], run in order (a save first, then the reads that should see it). Returns one answer
 * per call, exactly what api() would. The calls share one read of the Sheet; a failed call drops it so the next
 * call reads the Sheet again (nothing half-done is seen).
 */
function apiBatch(calls, token) {
  if (!Array.isArray(calls)) return [];
  REQ_.shareDb = true;
  REQ_.db = null;
  try {
    return calls.slice(0, 40).map(c => {
      const r = api(c && c.method, c && c.url, c && c.body, token);
      if (!r || !r.ok) REQ_.db = null;
      return r;
    });
  } finally {
    REQ_.shareDb = false;
    REQ_.db = null;
  }
}

// ---- google/server/backup.js
// google/server/backup.js — backups in the owner's Google Drive, folder "RuPeace backups" (one .json per backup, the same
// file as Settings → Backup). Drive permission: only files this app creates (drive.file), through the Drive REST API.
// GET  /api/backups           -> {backups: [...newest first], last, folder_url, keep}
// GET  /api/backups/offer     -> {empty, backups}: on a fresh start with no data, the backups that could be restored
// POST /api/backups {kind}    -> {backup}: save one now
// POST /api/backups/restore {id, confirm: 'REPLACE'} -> {restored, signin_again}: the current data is backed up first
// A daily backup is made by the first sync of the day (bkMaybeDaily_ in sync.js); the newest 30 are kept.

const BK_API_ = 'https://www.googleapis.com/drive/v3/files';
const BK_UP_ = 'https://www.googleapis.com/upload/drive/v3/files';
const BK_KEEP_ = 30;
const BK_EVERY_MS_ = 20 * 3600 * 1000;      // a daily backup at most every 20 hours
const BK_RETRY_MS_ = 6 * 3600 * 1000;       // after Drive said no, wait before trying the daily one again
const BK_KINDS_ = ['manual', 'daily', 'before-reset', 'before-restore'];

function backupRoutes_() {
  return [
    ['GET', /^\/api\/backups$/, bkListRoute_],
    ['GET', /^\/api\/backups\/offer$/, bkOfferRoute_],
    ['POST', /^\/api\/backups$/, bkSaveRoute_],
    ['POST', /^\/api\/backups\/restore$/, bkRestoreRoute_],
  ];
}

const bkProps_ = () => PropertiesService.getScriptProperties();

function bkWhy_(msg) {
  return /authori|permission|scope|insufficient/i.test(String(msg || ''))
    ? 'Drive backups need a one-time OK from the owner: open the RuPeace script in Google and run authorizeDrive.'
    : 'Could not reach Google Drive. Try again in a moment.';
}

/** One call to the Drive API as the owner. null for 404; a plain ApiError_ for anything else that failed. */
function bkCall_(method, url, opt) {
  let r;
  try {
    r = UrlFetchApp.fetch(url, Object.assign({ method, muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } }, opt || {}));
  } catch (e) {
    throw ApiError_(bkWhy_(e && e.message));
  }
  const code = r.getResponseCode();
  if (code === 404) return null;
  if (code === 401 || code === 403) throw ApiError_(bkWhy_(r.getContentText() + ' permission'));
  if (code >= 300) throw ApiError_('Google Drive did not accept that (' + code + '). Try again in a moment.');
  return r;
}
const bkJson_ = r => JSON.parse(r.getContentText() || '{}');

/** The "RuPeace backups" folder (made the first time, found again by its id). */
function bkFolder_() {
  let id = bkProps_().getProperty('BACKUP_FOLDER_ID');
  if (id) {
    const r = bkCall_('get', BK_API_ + '/' + encodeURIComponent(id) + '?fields=id,trashed');
    if (r && !bkJson_(r).trashed) return id;
  }
  const r = bkCall_('post', BK_API_ + '?fields=id', { contentType: 'application/json',
    payload: JSON.stringify({ name: 'RuPeace backups', mimeType: 'application/vnd.google-apps.folder' }) });
  id = bkJson_(r).id;
  bkProps_().setProperty('BACKUP_FOLDER_ID', id);
  return id;
}

function bkShape_(f) {
  const a = f.appProperties || {};
  return { id: f.id, name: f.name, created: f.createdTime || '', size: Number(f.size || 0), kind: a.kind || 'manual',
    entries: Number(a.entries || 0), people: Number(a.people || 0), accounts: Number(a.accounts || 0), rows: Number(a.rows || 0) };
}

/** Is there nothing to lose? (no entries, no accounts, at most the one person who just signed in) */
function bkEmpty_(db) {
  return !db.all_('entries').length && !db.all_('accounts').length && db.all_('people').length <= 1;
}

/** Saves everything as one file in the folder; keeps the newest BK_KEEP_. */
function bkSave_(db, kind, prune) {
  const data = exportAll_({ db, q: { file: '1' } });
  const n = t => (data.tables[t] || []).length;
  const folder = bkFolder_();
  const k = BK_KINDS_.indexOf(kind) >= 0 ? kind : 'manual';
  const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Kolkata', 'yyyy-MM-dd HH.mm');
  const meta = { name: 'RuPeace backup ' + stamp + (k === 'manual' ? '' : ' (' + k + ')') + '.json', parents: [folder], mimeType: 'application/json',
    appProperties: { rupeace: '1', kind: k, entries: String(n('entries')), people: String(n('people')), accounts: String(n('accounts')),
      rows: String(Object.keys(data.tables).reduce((s, t) => s + n(t), 0)) } };
  const b = 'rupeace' + Utilities.getUuid().replace(/-/g, '');
  const body = '--' + b + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(meta) + '\r\n--' + b +
    '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(data) + '\r\n--' + b + '--';
  const r = bkCall_('post', BK_UP_ + '?uploadType=multipart&fields=id,name,createdTime,size,appProperties',
    { contentType: 'multipart/related; boundary=' + b, payload: body });
  bkProps_().setProperty('BACKUP_LAST', String(Date.now()));
  bkProps_().deleteProperty('BACKUP_FAILED');
  const saved = bkShape_(bkJson_(r));
  if (prune !== false) bkList_(folder).slice(BK_KEEP_).forEach(f => { try { bkCall_('delete', BK_API_ + '/' + encodeURIComponent(f.id)); } catch (e) { /* next time */ } });
  return saved;
}

function bkList_(folder) {
  const q = encodeURIComponent("'" + folder + "' in parents and trashed = false");
  const r = bkCall_('get', BK_API_ + '?q=' + q + '&orderBy=createdTime%20desc&pageSize=100&fields=files(id,name,createdTime,size,appProperties)');
  return r ? (bkJson_(r).files || []).filter(f => f.appProperties && f.appProperties.rupeace === '1').map(bkShape_) : [];
}

/** The first sync of the day saves a backup (never on an empty sheet; quiet when Drive is not set up yet). */
function bkMaybeDaily_(db) {
  const p = bkProps_(), now = Date.now();
  if (now - Number(p.getProperty('BACKUP_LAST') || 0) < BK_EVERY_MS_) return;
  if (now - Number(p.getProperty('BACKUP_FAILED') || 0) < BK_RETRY_MS_) return;
  if (bkEmpty_(db)) return;
  try { bkSave_(db, 'daily'); } catch (e) { p.setProperty('BACKUP_FAILED', String(now)); }
}

// ---------------------------------------------------------------- routes
function bkListRoute_() {
  const folder = bkFolder_();
  return { backups: bkList_(folder), last: Number(bkProps_().getProperty('BACKUP_LAST') || 0) || null,
    folder_url: 'https://drive.google.com/drive/folders/' + folder, keep: BK_KEEP_ };
}

function bkOfferRoute_(ctx) {
  if (!bkEmpty_(ctx.db)) return { empty: false, backups: [] };
  try {
    const id = bkProps_().getProperty('BACKUP_FOLDER_ID');
    return { empty: true, backups: id ? bkList_(bkFolder_()).filter(f => f.entries || f.accounts || f.people > 1).slice(0, 6) : [] };
  } catch (e) {
    return { empty: true, backups: [], error: e.message };
  }
}

function bkSaveRoute_(ctx) {
  return { backup: bkSave_(ctx.db, (ctx.body || {}).kind) };
}

function bkRestoreRoute_(ctx) {
  const db = ctx.db, b = ctx.body || {};
  if (b.confirm !== 'REPLACE') throw ApiError_('Confirm that this backup should replace everything.');
  const r = bkCall_('get', BK_API_ + '/' + encodeURIComponent(String(b.id || '')) + '?alt=media');
  if (!r) throw ApiError_('That backup is no longer in Google Drive.');
  let data;
  try { data = JSON.parse(r.getContentText()); } catch (e) { data = null; }
  if (!data || data.version !== 1 || !data.tables) throw ApiError_("That file isn't a RuPeace backup.");
  if (!bkEmpty_(db)) bkSave_(db, 'before-restore');            // nothing is lost: what is here now is kept in Drive
  // PINs belong to people: remember whose they are, so a PIN never ends up on someone else after the restore
  const nameOf = id => { const p = db.get('people', id); return p ? String(p.name).trim().toLowerCase() : null; };
  const holders = authPinIds_().map(id => [id, nameOf(id)]);
  const me = AUTH_.person, myName = me ? nameOf(me) : null;
  const res = importAll_({ db, body: { version: 1, tables: data.tables, confirm: 'REPLACE' } });
  holders.forEach(([id, was]) => {
    if (nameOf(id) === was) return;
    const rec = authRead_('pin:' + id);
    authWrite_('pin:' + id, null);
    // ids keep climbing after a reset, so the same person can come back under an older row number: one row with their
    // name and no PIN of its own gets theirs (a name that is not there, or twice, gets none)
    const same = was ? db.all_('people').filter(p => String(p.name).trim().toLowerCase() === was) : [];
    if (rec && same.length === 1 && !authRead_('pin:' + same[0].id)) authWrite_('pin:' + same[0].id, rec);
  });
  return { restored: res.imported, signin_again: !me || nameOf(me) !== myName };
}

// ---- google/server/bomb-events.js
// google/server/bomb-events.js — a Bomb can belong to an Event (planned_items.event_id; owner, 2026-12-25): the hotel bill
// of the Goa trip. It is then part of the event's budget, never counted on top of it, and paying it is a spend on the event.
// Only money going out. A closed or deleted event holds no budget any more: the Bomb then counts on its own again.

/** The event a Bomb belongs to, or null: none picked, money coming in, or the event was deleted. */
function bombEvent_(db, o) {
  return o && o.type === 'expense' && !isBlank_(o.event_id) ? db.get('events', Number(o.event_id)) || null : null;
}

/** What the payment of a Bomb takes from its event: the event, and who the event is for when it is for one person (as a
 *  spend added by hand does). was: the row as it is now; taken off that event, its Paid for goes back to Family. */
function bombEventFields_(db, o, was) {
  const ev = bombEvent_(db, o), out = { event_id: ev ? ev.id : null };
  if (ev && Number(ev.for_id) > 0) out.for_id = ev.for_id;
  else if (was && !isBlank_(was.event_id) && was.event_id !== out.event_id) out.for_id = null;
  return out;
}

/** A spend that turned out to be a Bomb's payment (added by hand, or from a bank text) goes on the Bomb's event, unless
 *  it is on one already. Returns only what changes. */
function bombEventFill_(db, o, e) {
  const f = bombEventFields_(db, o), ch = {};
  if (!f.event_id || !e || e.type !== 'expense' || !isBlank_(e.event_id)) return ch;
  ch.event_id = f.event_id;
  if (f.for_id && isBlank_(e.for_id)) ch.for_id = f.for_id;
  return ch;
}

/** The Bombs of each event still to be paid, from this month on: event id -> [{id, description, category_id, amount,
 *  month, day}], soonest first. The amount is its row's once that is made (it can be changed there). One confirmed, or
 *  whose row was deleted, is not to come any more. One left unconfirmed in an earlier month is told apart by late: true:
 *  the forecast does not count it, so the event's budget still holds its money. */
function bombEventsAhead_(db) {
  const cur = mi_(today_()), out = new Map(), dismissed = dismissedSet_(db), rows = new Map();
  db.all_('entries').forEach(e => { if (/^one:/.test(e.source_ref || '')) rows.set(e.source_ref, e); });
  db.rows('planned_items').forEach(o => {
    const ev = bombEvent_(db, o), ref = oneRef_(o.id), row = rows.get(ref);
    if (!ev || !(o.amount > 0) || (row ? row.status === 'done' : dismissed.has(ref) || mi_(o.month) < cur)) return;
    if (!out.has(ev.id)) out.set(ev.id, []);
    out.get(ev.id).push({ id: o.id, description: o.description || '', category_id: o.category_id || null, amount: row ? row.amount : o.amount,
      month: o.month, day: o.day || null, late: mi_(o.month) < cur });
  });
  out.forEach(l => l.sort((a, b) => (a.month + pad_(a.day || 1, 2) < b.month + pad_(b.day || 1, 2) ? -1 : 1)));
  return out;
}

/** What an event still holds in the months ahead: what is left of its budget, less its Bombs, which are counted in their
 *  own months. Never below 0: Bombs worth more than what is left simply count whole. */
function eventHolds_(left, bombs) {
  return Math.max(0, left - pySum_((bombs || []).filter(b => !b.late).map(b => b.amount)));
}

// ---- google/server/budgets.js
// google/server/budgets.js — auto budgets (p107): a spending category's monthly budget can follow what the family
// spent, as a monthly average over a range of whole months: last month, last quarter (India's financial-year quarters,
// Apr–Jun, Jul–Sep, Oct–Dec, Jan–Mar), the last 6 months or the last year (the default). Or the family types its own.
//
// Kept in settings, never in the category row, so every phone works out the same amount from the same entries:
//   budgets      {r: '1m' | 'q' | '6m' | '12m' | 'own'}   the family's choice for categories with no choice of their own
//   bud.<cat id> {m: 'auto' | 'own', r: '' | '1m' | 'q' | '6m' | '12m'}   one category's own choice ('' r: the family's)
// A category with no choice of its own follows the family's, except one that already has an amount typed in
// (categories.budget > 0): that keeps its amount. The range uses whole months only, so an amount changes on the 1st.
// Left out of the average, by the same rule as the 12-month forecast (dayToDayOf_, money.js): spends on an event and
// Bombs (their row, or a spend that paid one).
// Refunds and others' shares (minus amounts) are taken off. Needs 2 whole months since the family's first spend.

// A module (feature 'autobudget', core/features.js; screens core/phone-budgets.js). BUDGETS_FEATURE_.on false: budgets are
// only what was typed, as before. gold true: only a Gold family gets them once Gold is switched on (limits.js LIMITS_.on).
const BUDGETS_FEATURE_ = { on: true, gold: true };
const budgetsOn_ = db => featureOn_(BUDGETS_FEATURE_, db);   // limits.js

const BUD_RANGES_ = ['1m', 'q', '6m', '12m'];
const BUD_MIN_MONTHS_ = 2;

/** the months (indexes) a range covers, the last whole ones before month `cur` */
function budWindow_(r, cur) {
  if (r === '1m') return [cur - 1];
  if (r === 'q') { const qs = cur - (cur % 12) % 3; return [qs - 3, qs - 2, qs - 1]; }   // the last whole quarter
  const n = r === '6m' ? 6 : 12, out = [];
  for (let i = n; i >= 1; i--) out.push(cur - i);
  return out;
}

/** rounded the way a person writes a budget: to ₹100 (₹100 at least when anything was spent) */
const budRound_ = v => (v > 0 ? Math.max(100, Math.round(v / 100) * 100) : 0);

const budSetting_ = (db, k) => { const v = db.getSetting(k, null); return v && typeof v === 'object' ? v : null; };

/** one category's budget when the family's way is famR: {m, r, ok, amt}. own: its own choice (bud.<id>), typed: its typed amount */
function budPick_(famR, own, typed, avg, have) {
  const m = own.m === 'auto' || own.m === 'own' ? own.m : typed > 0 || famR === 'own' ? 'own' : 'auto';
  const r = BUD_RANGES_.indexOf(own.r) >= 0 ? own.r : famR === 'own' ? '12m' : famR;
  const ok = have >= BUD_MIN_MONTHS_ && avg[r] != null;
  return { m, r, ok, amt: m === 'auto' ? (ok ? budRound_(avg[r]) : 0) : typed };
}

/** every expense category's budget: {r, first, labels, total, cats: {id: {m, r, amt, own, ok, avg, months, now}}}.
    total: what all the budgets in use add up to under each of the family's choices ('own' too), for the Auto budgets sheet */
function budgetsOf_(db, locked) {
  const cur = mi_(today_());
  const fam = (locked ? { r: 'own' } : budSetting_(db, 'budgets')) || {};
  const famR = fam.r === 'own' || BUD_RANGES_.indexOf(fam.r) >= 0 ? fam.r : '12m';
  // spent per category per month
  const by = new Map();
  let firstDay = '';
  const daily = dayToDayOf_(db);                 // the shared rule (money.js), the forecast's too
  db.all_('entries').forEach(e => {
    if (e.status !== 'done' || e.type !== 'expense') return;
    if (!firstDay || String(e.date) < firstDay) firstDay = String(e.date);
    if (!e.category_id || !daily(e)) return;
    const m = mi_(e.date);
    if (m < cur - 12 || m > cur) return;
    let row = by.get(e.category_id); if (!row) { row = new Map(); by.set(e.category_id, row); }
    row.set(m, (row.get(m) || 0) + (Number(e.amount) || 0));
  });
  // the first whole month: the month of the first spend, or the next one when that spend came after the 7th
  const first = firstDay ? mi_(firstDay) + (Number(firstDay.slice(8, 10)) > 7 ? 1 : 0) : cur;
  const have = Math.max(0, cur - first);                                     // whole months with data before this one
  const labels = {};
  BUD_RANGES_.forEach(r => { const w = budWindow_(r, cur); labels[r] = w.length === 1 ? ms_(w[0]) : ms_(w[0]) + '|' + ms_(w[w.length - 1]); });
  const cats = {}, total = {};
  BUD_RANGES_.concat('own').forEach(k => { total[k] = 0; });
  db.rows('categories').forEach(c => {
    if (c.type !== 'expense') return;
    const row = by.get(c.id) || new Map(), avg = {};
    BUD_RANGES_.forEach(r => {
      const w = budWindow_(r, cur).filter(m => m >= first);
      avg[r] = w.length ? w.reduce((s, m) => s + (row.get(m) || 0), 0) / w.length : null;
    });
    const own = (!locked && budSetting_(db, 'bud.' + c.id)) || {};
    const typed = Number(c.budget) || 0, p = budPick_(famR, own, typed, avg, have);
    if (c.active !== 0) Object.keys(total).forEach(k => { total[k] += budPick_(k, own, typed, avg, have).amt; });
    const months = [];
    for (let i = 12; i >= 1; i--) months.push(r2_(row.get(cur - i)));
    cats[c.id] = { m: p.m, r: p.r, ownR: BUD_RANGES_.indexOf(own.r) >= 0, own: typed, ok: p.ok, amt: p.amt,
      avg: Object.fromEntries(BUD_RANGES_.map(k => [k, have >= BUD_MIN_MONTHS_ && avg[k] != null ? budRound_(avg[k]) : null])),
      months, now: r2_(row.get(cur)) };
  });
  return { r: famR, locked: !!locked, cur: ms_(cur), first: first < cur ? ms_(first) : '', have, min: BUD_MIN_MONTHS_, labels, total, cats };
}

/** the categories with each spending category's budget as it is this month (auto or typed in) */
function budgetedCats_(db) {
  if (!budgetsOn_(db)) return db.rows('categories');
  const b = budgetsOf_(db).cats;
  return db.rows('categories').map(c => (b[c.id] && b[c.id].m === 'auto' ? Object.assign({}, c, { budget: b[c.id].amt }) : c));
}

/** GET /api/budgets. Free family, Gold on: every budget as typed (locked: true), with what was spent; their auto choices
    stay saved for when Gold is back */
function budgetsGet_(ctx) {
  if (!BUDGETS_FEATURE_.on) throw ApiError_('Auto budgets are not on for this family');
  return budgetsOf_(ctx.db, !budgetsOn_(ctx.db));
}

// ---- google/server/categories.js
// google/server/categories.js — the ready-to-use categories (POST /api/categories/defaults) and a category
// made on the fly when someone types a new one (POST /api/categories/ensure).

/* Ready-to-use categories: every family starts with these (settings key cats_ready = the list version it has).
   A family made with an older list gets only the names added since, once. One that was hidden or deleted later is
   not brought back, nothing is renamed, and a new name is skipped when the family already has one like it
   (CATEGORY_LIKE_: "Milk" stands for "Milk & dairy"). core/phone-settings.js SUGGEST offers the same names.
   List 3 (owner, 2026-12-22): Vehicle upkeep became Car maintenance and Bike maintenance, Medical gained Medicines,
   Jewellery came in, Donations went out, Eating out is now Food. A family that had list 1 or 2 also gets catSplit3_ once (below). */
const CATS_VER_ = 3;
const DEFAULT_CATEGORIES_ = {
  expense: ['Rent', 'Society maintenance', 'Electricity', 'Water', 'Cooking gas', 'Internet', 'Phone', 'Groceries', 'Milk & dairy', 'Food',
    'House help', 'Fuel', 'Cab & auto', 'Car maintenance', 'Bike maintenance', 'Medical', 'Medicines', 'Insurance', 'School fees', 'Kids',
    'Personal care', 'Shopping', 'Clothing', 'Jewellery', 'Entertainment', 'Subscriptions', 'Travel', 'Gifts & festivals', 'Miscellaneous'],
  income: ['Salary', 'Business income', 'Freelance', 'Rent received', 'Interest', 'Dividends', 'Refunds & cashback', 'Gifts received', 'Other income'],
  savings: ['SIP', 'Stocks', 'PPF', 'NPS', 'Fixed deposit', 'Recurring deposit', 'Gold', 'Chit fund', 'Emergency fund'],
};
const DEFAULT_CATEGORIES_V1_ = {
  expense: ['Rent', 'Groceries', 'Electricity', 'Internet', 'Phone', 'Fuel', 'Eating out', 'Travel', 'School fees', 'Insurance', 'Maid', 'Medical', 'Shopping'],
  income: ['Salary', 'Business income', 'Rent received', 'Interest', 'Other income'],
  savings: ['SIP', 'PPF', 'Fixed deposit', 'Gold'],
};
const DEFAULT_CATEGORIES_V2_ = {
  expense: ['Rent', 'Society maintenance', 'Electricity', 'Water', 'Cooking gas', 'Internet', 'Phone', 'Groceries', 'Milk & dairy', 'Eating out',
    'House help', 'Fuel', 'Cab & auto', 'Vehicle upkeep', 'Medical', 'Insurance', 'School fees', 'Kids', 'Personal care', 'Shopping', 'Clothing',
    'Entertainment', 'Subscriptions', 'Travel', 'Gifts & festivals', 'Donations', 'Miscellaneous'],
  income: ['Salary', 'Business income', 'Freelance', 'Rent received', 'Interest', 'Dividends', 'Refunds & cashback', 'Gifts received', 'Other income'],
  savings: ['SIP', 'Stocks', 'PPF', 'NPS', 'Fixed deposit', 'Recurring deposit', 'Gold', 'Chit fund', 'Emergency fund'],
};
const CATEGORY_LIKE_ = {
  'Food': /\bfood|eating|restaurant|dining|\bhotels?\b|tiffin/,
  'Society maintenance': /society|maint/, 'Water': /\bwater/, 'Cooking gas': /\bgas\b|\blpg\b|cylinder/, 'Milk & dairy': /\bmilk|dairy/,
  'House help': /\bmaids?\b|house ?help|\bcook\b|\bdriver|\bhelp\b/, 'Cab & auto': /\bcabs?\b|\btaxi|\bauto\b|uber|\bola\b|transport/,
  'Car maintenance': /\bcars?\b/, 'Bike maintenance': /\bbikes?\b|scoot|two.?wheeler/, 'Medicines': /medicin|pharma|chemist|\bmeds?\b/,
  'Jewellery': /jewel/, 'Kids': /\bkids?\b|\bchild|\bbaby/, 'Personal care': /personal|salon|parlou?r|groom/,
  'Clothing': /cloth|\bdress/, 'Entertainment': /entertain|movie|cinema|outing/, 'Subscriptions': /subscri|\bott\b|netflix/,
  'Gifts & festivals': /\bgift|festival/, 'Miscellaneous': /\bmisc|sundry|^others?$/,
  'Freelance': /freelanc/, 'Dividends': /dividend/, 'Refunds & cashback': /refund|cashback/, 'Gifts received': /\bgift/,
  'Stocks': /\bstocks?\b|\bshares?\b|equity/, 'NPS': /\bnps\b/, 'Recurring deposit': /\brd\b|recurring/, 'Chit fund': /\bchit/, 'Emergency fund': /emergency/,
};
const catsVer_ = db => { const v = db.getSetting('cats_ready', false); return v === true ? 1 : Number(v) || 0; };
/** POST /api/categories/defaults -> {added}: makes the ready-to-use categories a family does not have yet. */
function categoryDefaults_(ctx) {
  const db = ctx.db, ver = catsVer_(db);
  if (ver >= CATS_VER_) return { added: 0 };
  const all = db.all_('categories');
  let sort = nextSort_(db, 'categories') - 1, added = 0;
  Object.keys(DEFAULT_CATEGORIES_).forEach(typ => DEFAULT_CATEGORIES_[typ].forEach(name => {
    if (categoryFind_(db, name, typ)) return;
    if (ver >= 1 && DEFAULT_CATEGORIES_V1_[typ].indexOf(name) >= 0) return;          // had it in the first list: deleted on purpose
    if (ver >= 2 && DEFAULT_CATEGORIES_V2_[typ].indexOf(name) >= 0) return;          // or in the second
    const like = CATEGORY_LIKE_[name];
    if (like && all.some(c => c.type === typ && like.test(lowerAscii_(c.name)))) return;   // has one like it already
    db.insert('categories', { name, type: typ, sort: ++sort });
    added += 1;
  }));
  const moved = ver >= 1 && ver < 3 ? catSplit3_(db) : 0;
  db.setSetting('cats_ready', CATS_VER_);
  return { added, moved };
}

/* List 3 for a family that had an older list, once: a Vehicle upkeep row that names a car or a bike (its description,
   note or name) moves to Car maintenance or Bike maintenance, and a Medical one that names medicines to Medicines.
   Rows that say neither, or both, stay where they are. Vehicle upkeep and Donations are hidden only when nothing
   uses them any more and they have no budget; a family's own categories of these kinds (a "Car service" it made) are used as they are. */
const SPLIT_CAR_ = /\bcars?\b|four.?wheeler|\bsuv\b|sedan|hatchback|maruti|suzuki|hyundai|toyota|\bkia\b|mahindra|tata motors|\bswift\b|\bcreta\b|\binnova\b|car wash/;
const SPLIT_BIKE_ = /\bbikes?\b|motor ?bike|motorcycle|scoot(y|er)|two.?wheeler|activa|splendor|pulsar|royal enfield|\bbullet\b|\btvs\b|\bhero\b|\bktm\b|yamaha|\bather\b|\bola electric/;
const SPLIT_MEDS_ = /medicin|pharma|chemist|druggist|\btablets?\b|\bcapsules?\b|\bsyrup|\bmeds?\b|\b1 ?mg\b|netmeds|pharmeasy|medplus|apollo pharmacy/;
function catSplit3_(db) {
  const find = (name, typ) => {
    const c = categoryFind_(db, name, typ); if (c) return c;
    const like = CATEGORY_LIKE_[name];
    return like ? db.all_('categories').filter(x => x.type === typ && like.test(lowerAscii_(x.name)))[0] : undefined;
  };
  const vu = categoryFind_(db, 'Vehicle upkeep', 'expense'), car = find('Car maintenance', 'expense'), bike = find('Bike maintenance', 'expense');
  const med = categoryFind_(db, 'Medical', 'expense'), meds = find('Medicines', 'expense');
  const rules = [];
  if (vu && car) rules.push([vu.id, car.id, SPLIT_CAR_, SPLIT_BIKE_]);
  if (vu && bike) rules.push([vu.id, bike.id, SPLIT_BIKE_, SPLIT_CAR_]);
  if (med && meds) rules.push([med.id, meds.id, SPLIT_MEDS_, null]);
  let moved = 0;
  [['entries', ['description', 'note']], ['recurring', ['name']], ['planned_items', ['description', 'note']]].forEach(([table, cols]) => {
    db.all_(table).forEach(r => {
      const words = lowerAscii_(cols.map(c => r[c] || '').join(' '));
      const hit = rules.find(([from, , yes, no]) => r.category_id === from && yes.test(words) && !(no && no.test(words)));
      if (hit) { db.update(table, r.id, { category_id: hit[1] }); moved += 1; }
    });
  });
  const used = id => ['entries', 'recurring', 'planned_items'].some(t => db.all_(t).some(r => r.category_id === id));
  [vu, categoryFind_(db, 'Donations', 'expense')].forEach(c => { if (c && c.active !== 0 && !(Number(c.budget) > 0) && !used(c.id)) db.update('categories', c.id, { active: 0 }); });
  return moved;
}

/** Create a category on the fly when someone types a new one in a sheet. */
function categoryEnsure_(ctx) {
  const db = ctx.db, body = ctx.body;
  const name = (pyTruthy_(body.name) ? pyStr_(body.name) : '').trim();
  const typ = choice_(body.type, TYPES_, 'type');
  if (!name) throw ApiError_('Category name is required');
  const r = categoryFind_(db, name, typ);
  if (r) {
    const row = Object.assign({}, r);
    if (!r.active) db.update('categories', r.id, { active: 1 });
    return { row, created: false };
  }
  return { row: db.get('categories', categoryIdFor_(db, name, typ)), created: true };
}

/** a category name as the unique rule compares it (db.js uniqKey_): "Food ", "food" and "FOOD" are one name */
function catKey_(name) { return uniqKey_(String(name === null || name === undefined ? '' : name)); }
/** the family's category of this name and type (hidden ones too), or undefined */
function categoryFind_(db, name, typ) {
  const k = catKey_(name);
  return db.all_('categories').filter(c => c.type === typ && catKey_(c.name) === k)[0];
}
/** the id of the category of this name and type, made at the end of the list when there is none (a hidden one is used as it is) */
function categoryIdFor_(db, name, typ) {
  const c = categoryFind_(db, name, typ);
  return c ? c.id : db.insert('categories', { name, type: typ, sort: nextSort_(db, 'categories') });
}

// ---- google/server/db.js
// google/server/db.js — the Sheet table layer.
// One tab per table, header row = column names, text columns formatted '@' so Sheets never turns '2026-11-23' into a
// date. Each request opens a DbConn_: a tab is read once (getDataRange) on first use and cached; writes change the
// cache and are written to the Sheet by commit() at the end of a successful request (single rows with setValues,
// deletions with deleteRows, new rows in one block). A request that fails writes nothing, like the SQLite rollback.

const TYPES_ = ['income', 'expense', 'savings', 'loan', 'transfer'];
const METHODS_ = ['UPI', 'Bank transfer', 'Debit card', 'Credit card', 'Cash', 'Auto-debit', 'Cheque', 'Other'];
const ACCOUNT_KINDS_ = ['bank', 'card', 'cash', 'wallet'];
const LOAN_KINDS_ = ['home', 'car', 'personal', 'education', 'gold', 'other', 'family'];   // family: borrowed from family or friends
const LOAN_PARTS_ = ['emi', 'pre_emi', 'prepay', 'charges'];
const SAVINGS_KINDS_ = ['mutual_fund', 'ppf', 'epf', 'nps', 'stocks', 'fd', 'rd', 'gold', 'other'];
const EVENT_KINDS_ = ['vacation', 'roadtrip', 'festival', 'wedding', 'birthday', 'home', 'hospital', 'other'];   // which picture its card has (core/phone-event-card.js)
const FREQUENCIES_ = ['monthly', 'quarterly', 'yearly'];

// [column, kind, default]. kind: id | int | real | text | key. Number columns without a default are NULL-able.
// Same columns and order as the SQLite schema (people.email, entries/recurring.for_id, loans.repay/interest_until
// last, as ALTER TABLE added them). No tz_invoices.
const SCHEMA_ = {
  people: [['id', 'id'], ['name', 'text'], ['relation', 'text'], ['earns', 'int', 0], ['active', 'int', 1],
    ['sort', 'int', 0], ['email', 'text'], ['photo', 'text'], ['invited', 'text'], ['joined', 'text']],   // photo: their Google picture's address (#29), saved by their own phone; invited / joined: when they were invited to the app and when they joined
  accounts: [['id', 'id'], ['name', 'text'], ['kind', 'text', 'bank'], ['provider', 'text'], ['owner_id', 'int'],
    ['last4', 'text'], ['opening_balance', 'real', 0], ['opening_date', 'text'], ['credit_limit', 'real', 0],
    ['active', 'int', 1], ['note', 'text'], ['sort', 'int', 0], ['statement_day', 'int', 0], ['due_days', 'int', 0],   // cards: their statement day, and (old) days to pay after it
    ['card_look', 'text'], ['network', 'text'], ['name_on_card', 'text'], ['due_day', 'int', 0],   // how it looks (#16): the card picked ('' = found from the name), visa|mc|rupay|amex|diners
    ['closed_on', 'text'], ['pays_to', 'int']],   // the day it was closed, and the account its payments went to (acct-close.js)
  // p104: the debit cards on a bank account (or a wallet): each holder's card, and old ones a renewal or replacement
  // took over (old = 1; the new card's `replaces` names it), kept so the old texts still find the account. A spend on a card
  // posts to its account (entries.card_id); bank texts naming any of these digits go there too.
  debit_cards: [['id', 'id'], ['account_id', 'int'], ['last4', 'text'], ['person_id', 'int'], ['old', 'int', 0], ['replaces', 'int']],
  categories: [['id', 'id'], ['name', 'text'], ['type', 'text'], ['budget', 'real', 0], ['active', 'int', 1],
    ['sort', 'int', 0]],
  loans: [['id', 'id'], ['name', 'text'], ['kind', 'text', 'other'], ['lender', 'text'], ['borrower_id', 'int'],
    ['principal', 'real', 0], ['rate', 'real', 0], ['tenure_months', 'int', 0], ['start_date', 'text'],
    ['emi_start', 'text'], ['emi_day', 'int', 5], ['emi_amount', 'real', 0], ['disbursal', 'text', 'full'],
    ['prepay_plan', 'text', 'none'], ['prepay_amount', 'real', 0], ['reserve', 'real', 0], ['active', 'int', 1],
    ['note', 'text'], ['track_from', 'text'], ['track_balance', 'real', 0], ['repay', 'text', 'emi'],
    ['interest_until', 'text'], ['pay_monthly', 'real', 0],   // pay_monthly: an interest-only loan paid with more than the interest
    // kind 'family' (borrowed from family or friends): lender = family/friend/other, give_back = whenever/monthly/by_date,
    // back_by = the month to give it back by, account_id = the account the money came into, given_before = given back before the app
    ['give_back', 'text', 'whenever'], ['back_by', 'text'], ['account_id', 'int'], ['given_before', 'real', 0],
    // closed_on: the day it was closed (Close loan, "All paid", Call it settled; loan-math.js); rate_type: floating / fixed
    ['closed_on', 'text'], ['rate_type', 'text']],
  loan_stages: [['id', 'id'], ['loan_id', 'int'], ['label', 'text'], ['due_date', 'text'], ['amount', 'real', 0],
    ['released_date', 'text']],
  // effect: what the bank did when the rate changed. 'months' (or empty) = the EMI stays and the number of months moves;
  // 'emi' = a new EMI so the loan still ends in the same month
  loan_rates: [['id', 'id'], ['loan_id', 'int'], ['from_date', 'text'], ['rate', 'real'], ['note', 'text'], ['effect', 'text', 'months']],
  savings_places: [['id', 'id'], ['name', 'text'], ['kind', 'text', 'other'], ['provider', 'text'], ['owner_id', 'int'],
    ['opening_value', 'real', 0], ['opening_date', 'text'], ['monthly_target', 'real', 0], ['maturity_date', 'text'],
    ['active', 'int', 1], ['note', 'text']],
  savings_values: [['id', 'id'], ['place_id', 'int'], ['date', 'text'], ['value', 'real'], ['note', 'text']],
  entries: [['id', 'id'], ['date', 'text'], ['type', 'text'], ['category_id', 'int'], ['description', 'text'],
    ['amount', 'real'], ['person_id', 'int'], ['method', 'text'], ['account_id', 'int'], ['to_account_id', 'int'],
    ['loan_id', 'int'], ['loan_part', 'text'], ['savings_id', 'int'], ['status', 'text', 'done'],
    ['source', 'text', 'manual'], ['source_ref', 'text'], ['note', 'text'], ['created_at', 'text', '', 'now'],
    ['for_id', 'int'], ['event_id', 'int'], ['refund_of', 'int'],   // refund_of: a refund (an expense with a minus amount) names the purchase it came back on (p94)
    // split (p99, a shared trip): JSON. A spend: {by: 'us' or a trip person's key, t: the whole bill, w: {key: shares} or
    // a: {key: amount}}; the others' part of a spend you paid: {k: 'o'} (an expense with a minus amount, no account,
    // refund_of = the spend); a settle-up: {set: key} (a transfer with only the family's side: money in or out)
    ['split', 'text'],
    ['card_id', 'int']],   // p104: the debit card it was paid with (debit_cards); always one on the entry's own account
  recurring: [['id', 'id'], ['name', 'text'], ['type', 'text'], ['category_id', 'int'], ['amount', 'real', 0],
    ['person_id', 'int'], ['method', 'text'], ['account_id', 'int'], ['to_account_id', 'int'], ['loan_id', 'int'],
    ['loan_part', 'text'], ['savings_id', 'int'], ['frequency', 'text', 'monthly'], ['day', 'int', 1],
    ['start_month', 'text'], ['end_month', 'text'], ['active', 'int', 1], ['for_id', 'int']],
  planned_items: [['id', 'id'], ['month', 'text'], ['type', 'text'], ['category_id', 'int'], ['description', 'text'],
    ['amount', 'real', 0], ['person_id', 'int'], ['note', 'text'], ['day', 'int'],
    ['event_id', 'int']],   // the event it belongs to (bomb-events.js)
  // Events (a trip, a festival): a rough budget for some dates; spends are linked to one by entries.event_id
  events: [['id', 'id'], ['name', 'text'], ['start_date', 'text'], ['end_date', 'text'], ['budget', 'real', 0],
    ['note', 'text'], ['for_id', 'int'],
    ['shared', 'text'], ['closed', 'text'], ['kind', 'text']],   // kind: one of EVENT_KINDS_, empty = the app goes by the name; closed (p100): the day someone closed it (empty = still open, even after its last day); shared (p99): JSON {us: our shares, p: [{k, n: name, s: shares}], done: [{f, t, a, d}]} (settled between the others); empty = not shared
    // for_id (p98): who the event is for; its spends take that person as Paid for (empty = Family)
  settings: [['key', 'key'], ['value', 'text']],
};
const UNIQUE_ = { people: [['name']], accounts: [['name']], categories: [['name', 'type']], loans: [['name']],
  savings_places: [['name']], debit_cards: [['account_id', 'last4']] };
// Hidden row metadata for offline sync (OFFLINE.md): _at = ISO UTC time of the row's last change, _by = person id
// (or ''). They live in the Sheet only: never in rows()/get()/all_() or any API answer, kept as they are on writes,
// stamped by commit() on every row it changes. A tab gets them once sync is switched on (Script Property SYNC_ON,
// set by the first POST /api/sync); before that the Sheet looks exactly as it always did.
const META_COLS_ = ['_at', '_by'];
/** a name as the unique rules compare it: "Food", "food " and "FOOD" are one name */
function uniqKey_(v) { return typeof v === 'string' ? v.trim().toLowerCase() : v; }

const Db = {
  /** Opens the data Sheet: Script Property SHEET_ID, else the spreadsheet the script is bound to. */
  open(spreadsheet) {
    // inside apiBatch(): one connection (one read of each tab) serves every call of the trip
    if (!spreadsheet && REQ_.shareDb && REQ_.db) return REQ_.db;
    let ss = spreadsheet || null;
    if (!ss) {
      const id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
      ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
    }
    if (!ss) throw ApiError_('The data sheet was not found. Set the SHEET_ID script property.');
    const conn = new DbConn_(ss);
    if (!spreadsheet && REQ_.shareDb) REQ_.db = conn;
    return conn;
  },
};

function isNumKind_(kind) {
  return kind === 'id' || kind === 'int' || kind === 'real';
}

function colDefault_(col) {
  if (col[3] === 'now') return nowUtc_();
  if (col[1] === 'text' || col[1] === 'key') return col[2] === undefined ? '' : col[2];
  return col[2] === undefined ? null : col[2];
}

function decodeCell_(col, v) {   // Sheet cell -> value as SQLite would hand it back
  if (!isNumKind_(col[1])) {
    if (v === '' || v === null || v === undefined) return '';
    if (isDate_(v)) return Utilities.formatDate(v, Session.getScriptTimeZone() || 'Asia/Kolkata', 'yyyy-MM-dd');
    return String(v);
  }
  if (v === '' || v === null || v === undefined) return col[2] === undefined ? null : col[2];
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  const s = String(v).trim();
  if (/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s)) return Number(s);
  return s === '' ? (col[2] === undefined ? null : col[2]) : String(v);
}

const CELL_MAX_ = 50000;          // Google Sheets refuses a cell over 50,000 characters, and with it the whole write (every sync)
function coerceVal_(col, v) {    // value written by code -> stored value (SQLite column affinity)
  if (v === undefined || v === null) return colDefault_(col[3] === 'now' ? [col[0], col[1], ''] : col);
  if (!isNumKind_(col[1])) {
    if (typeof v === 'boolean') return v ? '1' : '0';
    if (isDate_(v)) return Utilities.formatDate(v, Session.getScriptTimeZone() || 'Asia/Kolkata', 'yyyy-MM-dd');
    const s = typeof v === 'string' ? v : String(v);
    if (s.length > CELL_MAX_) throw ApiError_(label_(col[0] === 'value' ? 'setting' : col[0]) + ' is too long');
    return s;
  }
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'string' && /^\s*[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?\s*$/.test(v)) return Number(v);
  return v;
}

function encodeCell_(col, v) {   // stored value -> Sheet cell
  if (isNumKind_(col[1])) return v === null || v === undefined ? '' : v;
  return v === null || v === undefined ? '' : String(v);
}

function integrityError_(msg) {
  const e = new Error('IntegrityError: ' + msg);
  e.integrity = true;
  return e;
}

class DbConn_ {
  constructor(ss) {
    this.ss = ss;
    this.tabs = null;
    this.cache = {};
  }

  // ---------------------------------------------------------------- tabs
  sheet_(name) {
    if (!this.tabs) {
      this.tabs = {};
      this.ss.getSheets().forEach(s => { this.tabs[s.getName()] = s; });
    }
    return this.tabs[name] || null;
  }

  makeTab_(name) {
    const sh = this.ss.insertSheet(name);
    this.sheet_(name);
    this.tabs[name] = sh;
    this.fixHeader_(sh, name, []);
    sh.setFrozenRows(1);
    return sh;
  }

  /** Adds the schema columns missing from a tab's header (at the end) and formats them. */
  fixHeader_(sh, name, header) {
    const cols = SCHEMA_[name];
    const missing = cols.filter(c => header.indexOf(c[0]) < 0);
    if (META_COLS_.some(m => header.indexOf(m) < 0) && this.metaOn_()) {
      META_COLS_.forEach(m => { if (header.indexOf(m) < 0) missing.push([m, 'text']); });
    }
    if (!missing.length) return false;
    let used = header.length;
    while (used > 0 && header[used - 1] === '') used--;
    const need = used + missing.length;
    if (sh.getMaxColumns() < need) sh.insertColumnsAfter(sh.getMaxColumns(), need - sh.getMaxColumns());
    sh.getRange(1, used + 1, 1, missing.length).setValues([missing.map(c => c[0])]);
    const rows = sh.getMaxRows();
    missing.forEach((c, k) => {
      sh.getRange(1, used + 1 + k, rows, 1).setNumberFormat(isNumKind_(c[1]) ? 'General' : '@');
    });
    return true;
  }

  /** Creates missing tabs and header columns for every table. Safe to run again. */
  ensureSchema() {
    Object.keys(SCHEMA_).forEach(name => {
      const sh = this.sheet_(name);
      if (!sh) {
        this.makeTab_(name);
      } else {
        const header = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(h => String(h).trim());
        this.fixHeader_(sh, name, header);
      }
      delete this.cache[name];
    });
  }

  /** Is offline sync switched on (Script Property SYNC_ON)? Read once per connection. */
  metaOn_() {
    if (this.meta === undefined) {
      let v = null;
      try {
        v = PropertiesService.getScriptProperties().getProperty('SYNC_ON');
      } catch (e) {
        v = null;
      }
      this.meta = v === '1';
    }
    return this.meta;
  }

  /** Switches sync on (first POST /api/sync): every tab gets its _at/_by columns. Call before any write. */
  enableMeta_() {
    if (!this.metaOn_()) {
      PropertiesService.getScriptProperties().setProperty('SYNC_ON', '1');
      this.meta = true;
    }
    Object.keys(SCHEMA_).forEach(name => {
      const t = this.cache[name];
      if (t && t.atIdx >= 0 && t.byIdx >= 0) return;
      if (t && t.dirty) throw new Error('enableMeta_() after a write to ' + name);
      delete this.cache[name];
      this.table_(name);                                     // reads the tab and adds the columns
    });
  }

  table_(name) {
    if (this.cache[name]) return this.cache[name];
    const cols = SCHEMA_[name];
    if (!cols) throw new Error('Unknown table: ' + name);
    let sh = this.sheet_(name);
    if (!sh) sh = this.makeTab_(name);                      // lazy schema: a missing tab is made on first use
    let values = sh.getDataRange().getValues();
    let header = (values[0] || []).map(h => String(h).trim());
    if (this.fixHeader_(sh, name, header)) {
      values = sh.getDataRange().getValues();
      header = values[0].map(h => String(h).trim());
    }
    const idx = cols.map(c => header.indexOf(c[0]));
    const items = [];
    for (let i = 1; i < values.length; i++) {
      const raw = values[i];
      const key = raw[idx[0]];
      if (key === '' || key === null || key === undefined) continue;    // blank line in the tab
      const rec = {};
      cols.forEach((c, j) => { rec[c[0]] = decodeCell_(c, raw[idx[j]]); });
      const k = rec[cols[0][0]];                                         // a key typed by hand that is no key ('x7', spaces):
      if (cols[0][1] === 'id' ? !(typeof k === 'number' && isFinite(k)) : !String(k).trim()) continue;   // left as it is, unread
      items.push({ rec, orig: rec, raw, r: i + 1, changed: false });     // orig: the row as read (update() never
    }                                                                        // changes a rec in place)
    if (cols[0][1] === 'id') items.sort((a, b) => a.rec.id - b.rec.id);
    const t = { name, sh, cols, header, idx, width: header.length, items, byKey: null, deleted: [],
      dirty: false, replaced: false, loaded: items.slice(), atIdx: header.indexOf('_at'), byIdx: header.indexOf('_by') };
    this.cache[name] = t;
    return t;
  }

  /** the highest id this table ever handed out (Script Property ID_TOP_<table>), so a deleted row's id is not used again */
  idTop_(t) {
    if (t.top === undefined) {
      let v = 0;
      try { v = Number(PropertiesService.getScriptProperties().getProperty('ID_TOP_' + t.name)) || 0; } catch (e) { v = 0; }
      t.top = v > 0 && isFinite(v) ? v : 0;
    }
    return t.top;
  }

  keyOf_(t, v) {
    return t.cols[0][1] === 'id' ? Number(v) : String(v);
  }

  find_(t, key) {
    if (!t.byKey) {
      t.byKey = new Map();
      t.items.forEach(it => t.byKey.set(it.rec[t.cols[0][0]], it));
    }
    return t.byKey.get(this.keyOf_(t, key)) || null;
  }

  checkUnique_(t, rec, self) {
    (UNIQUE_[t.name] || []).forEach(cols => {
      // names that differ only in capitals or spaces clash too; a pair that is already there (from before this rule,
      // or a restored backup: looseUnique_) stays usable, as long as a name is not changed into the clash
      const key = r => JSON.stringify(cols.map(c => uniqKey_(r[c]))), mine = key(rec);
      const loose = this.looseUnique_ || (self && key(self.rec) === mine);
      const clash = t.items.some(it => it !== self && (cols.every(c => it.rec[c] === rec[c]) || (!loose && key(it.rec) === mine)));
      if (clash) throw integrityError_('UNIQUE constraint failed: ' + t.name + '.' + cols.join(', ' + t.name + '.'));
    });
  }

  // ---------------------------------------------------------------- reads
  /** All rows of a table (copies), in id order (settings: sheet order). */
  rows(table) {
    return this.table_(table).items.map(it => Object.assign({}, it.rec));
  }

  /** The cached rows themselves — read-only, for loops over big tables. */
  all_(table) {
    return this.table_(table).items.map(it => it.rec);
  }

  get(table, id) {
    const it = this.find_(this.table_(table), id);
    return it ? Object.assign({}, it.rec) : null;
  }

  // ---------------------------------------------------------------- writes
  /** Inserts a row (missing columns get their defaults, id = max + 1 unless given). Returns the new id. */
  insert(table, obj) {
    const t = this.table_(table);
    const keyCol = t.cols[0];
    const rec = {};
    t.cols.forEach(c => {
      if (c === keyCol) return;
      rec[c[0]] = has_(obj, c[0]) ? coerceVal_(c, obj[c[0]]) : colDefault_(c);
    });
    let key;
    if (keyCol[1] === 'id') {
      const last = t.items.length ? t.items[t.items.length - 1].rec.id : 0;
      const given = has_(obj, 'id') && obj.id !== null && obj.id !== '';
      if (given) key = Number(obj.id);
      else if (REQ_.localIds) {                                     // temporary; never one the phone already mapped to a real id
        const floor = REQ_.localIds.floor && Number(REQ_.localIds.floor[table]) || 0;
        key = Math.min(0, t.items.length ? Number(t.items[0].rec.id) || 0 : 0, floor) - 1;
      }
      else key = Math.max(Number(last) || 0, this.idTop_(t)) + 1;       // never an id a deleted row had (another phone
    } else {                                                          // may still have a change waiting for that row)
      key = String(obj[keyCol[0]]);
    }
    if (this.find_(t, key)) throw integrityError_('UNIQUE constraint failed: ' + t.name + '.' + keyCol[0]);
    const full = {};
    full[keyCol[0]] = key;
    Object.keys(rec).forEach(k => { full[k] = rec[k]; });
    this.checkUnique_(t, full, null);
    if (keyCol[1] === 'id' && key > this.idTop_(t)) { t.top = key; t.topDirty = true; }
    const it = { rec: full, raw: null, r: 0, changed: true };
    if (keyCol[1] === 'id' && t.items.length && key < t.items[t.items.length - 1].rec.id) {
      let pos = t.items.findIndex(x => x.rec.id > key);
      t.items.splice(pos, 0, it);
    } else {
      t.items.push(it);
    }
    t.byKey.set(key, it);
    t.dirty = true;
    return key;
  }

  /** Changes some columns of one row. Unknown ids are ignored (like UPDATE ... WHERE id=?). */
  update(table, id, patch) {
    const t = this.table_(table);
    const it = this.find_(t, id);
    if (!it || !patch) return 0;
    const rec = Object.assign({}, it.rec);
    let any = false;
    t.cols.forEach(c => {
      if (c === t.cols[0] || !has_(patch, c[0])) return;
      rec[c[0]] = coerceVal_(c, patch[c[0]]);
      any = true;
    });
    if (!any) return 0;
    this.checkUnique_(t, rec, it);
    it.rec = rec;
    it.changed = true;
    t.dirty = true;
    return 1;
  }

  remove(table, id) {
    const t = this.table_(table);
    const it = this.find_(t, id);
    if (!it) return 0;
    this.drop_(t, [it]);
    return 1;
  }

  /** Deletes every row for which pred(row) is true. Returns how many. */
  removeWhere(table, pred) {
    const t = this.table_(table);
    const gone = t.items.filter(it => pred(it.rec));
    if (gone.length) this.drop_(t, gone);
    return gone.length;
  }

  drop_(t, gone) {
    this.find_(t, -1);                                               // builds t.byKey
    const set = new Set(gone);
    t.items = t.items.filter(it => !set.has(it));
    gone.forEach(it => {
      if (it.r) t.deleted.push(it.r);
      t.byKey.delete(it.rec[t.cols[0][0]]);
    });
    t.dirty = true;
  }

  /** Replaces every row of a table (ids kept). */
  replaceAll(table, rows) {
    const t = this.table_(table);
    t.items = [];
    t.byKey = new Map();
    t.deleted = [];
    t.replaced = true;
    t.dirty = true;
    if (this.idTop_(t) > 1e9) { t.top = 0; t.topDirty = true; }      // everything replaced (a reset, a restore): ids keep
                                                                     // climbing, so an old id on another phone never means a new row
    this.looseUnique_ = true;                                        // a backup is put back as it was
    try { (rows || []).forEach(r => this.insert(table, r)); } finally { this.looseUnique_ = false; }
  }

  getSetting(key, dflt) {
    const it = this.find_(this.table_('settings'), key);
    if (!it) return dflt === undefined ? null : dflt;
    try {
      return JSON.parse(it.rec.value);
    } catch (e) {
      return dflt === undefined ? null : dflt;
    }
  }

  setSetting(key, value) {
    const text = JSON.stringify(value === undefined ? null : value);
    if (this.find_(this.table_('settings'), key)) this.update('settings', key, { value: text });
    else this.insert('settings', { key: String(key), value: text });
  }

  // ---------------------------------------------------------------- row metadata (sync)
  metaOfItem_(t, it) {
    const cell = i => (i >= 0 && it.raw && it.raw[i] !== undefined && it.raw[i] !== null ? it.raw[i] : '');
    let at = cell(t.atIdx);
    if (isDate_(at)) at = at.toISOString();
    const b = cell(t.byIdx);
    const by = b === '' ? '' : /^\s*\d+\s*$/.test(String(b)) ? Number(b) : String(b);
    return { at: String(at), by };
  }

  /** {at, by} of a row as it was read from the Sheet ('' when unknown), or null if there is no such row. */
  rowMeta_(table, key) {
    const t = this.table_(table);
    const it = this.find_(t, key);
    return it ? this.metaOfItem_(t, it) : null;
  }

  /** Rows with their metadata: [{row (read-only), at, by}], in table order. */
  rowsWithMeta_(table) {
    const t = this.table_(table);
    return t.items.map(it => { const m = this.metaOfItem_(t, it); return { row: it.rec, at: m.at, by: m.by }; });
  }

  /** What this request really changed in a table: [{key, before, after, it}] (no-op updates left out). */
  diff_(t) {
    const kn = t.cols[0][0];
    const live = new Set(t.items);
    const same = (a, b) => t.cols.every(c => a[c[0]] === b[c[0]]);
    const out = [], matched = new Set();
    t.loaded.forEach(old => {
      const key = old.orig[kn];
      let now = live.has(old) ? old : (t.byKey && t.byKey.get(key)) || null;
      if (now && !live.has(now)) now = null;
      if (now) matched.add(now);
      if (now && same(old.orig, now.rec)) return;
      out.push({ key, before: old.orig, after: now ? now.rec : null, it: now });
    });
    t.items.forEach(it => { if (!matched.has(it)) out.push({ key: it.rec[kn], before: null, after: it.rec, it }); });
    return out;
  }

  // ---------------------------------------------------------------- commit
  rowOut_(t, it) {
    const raw = it.raw ? it.raw.slice() : [];
    while (raw.length < t.width) raw.push('');
    t.cols.forEach((c, j) => { raw[t.idx[j]] = encodeCell_(c, it.rec[c[0]]); });
    if (this.stamp && this.stamp.items.has(it)) {
      if (t.atIdx >= 0) raw[t.atIdx] = this.stamp.at;
      if (t.byIdx >= 0) raw[t.byIdx] = this.stamp.by;
    }
    return raw;
  }

  formats_(t) {
    const f = [];
    for (let i = 0; i < t.width; i++) f.push('General');
    t.cols.forEach((c, j) => { if (!isNumKind_(c[1])) f[t.idx[j]] = '@'; });
    if (t.atIdx >= 0) f[t.atIdx] = '@';
    if (t.byIdx >= 0) f[t.byIdx] = '@';
    return f;
  }

  /** SYNC_SEQ + 1, and remember when (SYNC_SEQ_LOG: the last 200 [seq, ISO time]). */
  bumpSeq_(at) {
    const p = PropertiesService.getScriptProperties();
    const seq = (Number(p.getProperty('SYNC_SEQ')) || 0) + 1;
    let log = [];
    try {
      log = JSON.parse(p.getProperty('SYNC_SEQ_LOG') || '[]');
    } catch (e) {
      log = [];
    }
    if (!Array.isArray(log)) log = [];
    log.push([seq, at]);
    if (log.length > 200) log = log.slice(log.length - 200);
    p.setProperty('SYNC_SEQ', String(seq));
    p.setProperty('SYNC_SEQ_LOG', JSON.stringify(log));
    this.seq = seq;
    return seq;
  }

  writeBlock_(t, startRow, items) {
    if (!items.length) return;
    const sh = t.sh;
    const need = startRow + items.length - 1;
    if (sh.getMaxRows() < need) sh.insertRowsAfter(sh.getMaxRows(), need - sh.getMaxRows() + 50);
    const fmt = this.formats_(t);
    const rg = sh.getRange(startRow, 1, items.length, t.width);
    rg.setNumberFormats(items.map(() => fmt));
    rg.setValues(items.map(it => this.rowOut_(t, it)));
  }

  /** Writes this request's changes to the Sheet. Called by api() after the handler succeeded. */
  commit() {
    const at = new Date().toISOString();
    const by = typeof AUTH_ !== 'undefined' && AUTH_.person ? String(AUTH_.person) : '';
    const capture = Array.isArray(REQ_.capture) ? REQ_.capture : null;
    let wrote = false;
    Object.keys(this.cache).forEach(name => {
      const t = this.cache[name];
      if (!t.dirty) return;
      // first, also when nothing is left to write: a row made and deleted in one request had a number too, and a phone whose
      // answer was lost still means that row by it. Given out again, it would point at somebody else's entry
      if (t.topDirty) { try { PropertiesService.getScriptProperties().setProperty('ID_TOP_' + name, String(t.top)); t.topDirty = false; } catch (e) { /* next insert */ } }
      const changes = this.diff_(t);
      if (!changes.length && !t.replaced) {                          // only no-op updates: nothing to write
        t.dirty = false;
        t.items.forEach(it => { it.changed = false; });
        return;
      }
      wrote = true;
      if (capture) {
        changes.forEach(c => capture.push({ table: name, key: c.key, before: c.before ? Object.assign({}, c.before) : null,
          after: c.after ? Object.assign({}, c.after) : null }));
      }
      const touched = new Set();
      changes.forEach(c => { if (c.it) touched.add(c.it); });
      t.items.forEach(it => { if (!it.r) touched.add(it); });
      this.stamp = { at, by, items: touched };
      const sh = t.sh;
      if (t.replaced && !t.items.length && !t.loaded.length) {         // emptied, and it was empty: nothing to write
        this.stamp = null; delete this.cache[name]; return;
      }
      if (t.replaced) {
        const last = sh.getLastRow();
        if (last > 1) sh.getRange(2, 1, last - 1, Math.max(t.width, sh.getLastColumn())).clearContent();
        this.writeBlock_(t, 2, t.items);
      } else {
        t.items.forEach(it => {                                      // changed rows, one setValues each
          if (it.changed && it.r && touched.has(it)) sh.getRange(it.r, 1, 1, t.width).setValues([this.rowOut_(t, it)]);
        });
        const del = t.deleted.slice().sort((a, b) => b - a);         // bottom up, runs of rows at once
        for (let i = 0; i < del.length;) {
          let j = i;
          while (j + 1 < del.length && del[j + 1] === del[j] - 1) j++;
          sh.deleteRows(del[j], j - i + 1);
          i = j + 1;
        }
        this.writeBlock_(t, sh.getLastRow() + 1, t.items.filter(it => !it.r));
      }
      this.stamp = null;
      delete this.cache[name];                                       // row numbers changed: read again if needed
    });
    if (wrote) this.bumpSeq_(at);
    return wrote;
  }
}

// ---- google/server/events.js
// google/server/events.js — Events: a rough budget for a trip or a festival, with the spends linked to it.
// GET /api/events -> {events: [{id, name, start_date, end_date, budget, note, closed, spent, count, left, over, state, bombs, def}], today, def, asked, v}
// state (p100): 'coming' (before its start), 'on' (from its start till its Until date; no Until: till it is closed),
// 'ended' (past its Until date but not closed yet: its last spends can still go on it), 'done' (closed).
// def (p100, per person since p101): each person has their own default event (settings 'events'); their new spends go on
// it for them while it is on. A family event can be anyone's default; an event For one person only that person's.
// def is the asking person's; defBy lists everyone it is the default of.
// The rows themselves are added, changed and deleted through /api/setup/events (setup.js).

function eventsRoutes_() {
  return [['GET', /^\/api\/events$/, eventsList_]];
}

function eventState_(ev, t) {
  if (ev.closed) return 'done';
  if (t < ev.start_date) return 'coming';
  return ev.end_date && t > ev.end_date ? 'ended' : 'on';
}

/* settings 'events': {v, def: {<person id>: event id}, asked: {<person id>: [event ids]}}. Before p101 def was one
   number and asked one list, for the whole family: read as '*' (everyone who has not picked their own). */
function eventsSet_(raw) {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const def = {}, asked = {};
  if (o.def && typeof o.def === 'object' && !Array.isArray(o.def)) Object.keys(o.def).forEach(k => { def[k] = Number(o.def[k]) || 0; });
  else if (Number(o.def)) def['*'] = Number(o.def);
  if (Array.isArray(o.asked)) asked['*'] = o.asked.map(Number);
  else if (o.asked && typeof o.asked === 'object') Object.keys(o.asked).forEach(k => { asked[k] = Array.isArray(o.asked[k]) ? o.asked[k].map(Number) : []; });
  return { v: Number(o.v) || 0, def, asked };
}
/** Can this event be this person's default? A family event: anyone's; one For someone: only theirs. */
function eventFits_(ev, pid) { return !(Number(ev.for_id) > 0) || Number(ev.for_id) === Number(pid); }
/** The id of this person's default event (0: none), and the events they were asked about. */
function eventDefOf_(set, pid) { const k = pid ? String(pid) : '*'; return Object.prototype.hasOwnProperty.call(set.def, k) ? set.def[k] : (set.def['*'] || 0); }
function eventAskedOf_(set, pid) { const l = (pid ? set.asked[String(pid)] || [] : []).concat(set.asked['*'] || []); return l.filter((x, i) => l.indexOf(x) === i); }

/** per event id: spent = its done expenses added up, count = how many spends. A settle-up on a shared trip (p99, a
 *  transfer) is not spending (the 12-month forecast, projection.js, uses this too), and the others' part of a shared spend is
 *  not a spend of its own (counted in spent, not in count). */
function eventSpent_(db) {
  const spent = new Map(), count = new Map();
  db.all_('entries').forEach(e => {
    if (!e.event_id || e.status !== 'done' || e.type !== 'expense') return;
    mapAdd_(spent, e.event_id, e.amount);
    if (!/"k":"o"/.test(e.split || '')) mapAdd_(count, e.event_id, 1);
  });
  return { spent, count };
}

function eventsList_(ctx) {
  const db = ctx.db, t = today_();
  const es = eventSpent_(db), spent = es.spent, count = es.count;
  const set = eventsSet_(db.getSetting('events')), me = (ctx.me && ctx.me.person_id) || null;
  const people = db.all_('people').filter(p => p.active !== 0).map(p => p.id);
  const bombs = bombEventsAhead_(db);
  const rows = db.rows('events').map(ev => {
    const s = r2_(mapGet_(spent, ev.id, 0.0)), b = ev.budget || 0;
    const state = eventState_(ev, t);
    // a temporary (negative) id counts too: made on this phone, not synced yet
    const isDef = pid => state !== 'done' && eventFits_(ev, pid) && eventDefOf_(set, pid) === ev.id && ev.id !== 0;
    return Object.assign({}, ev, { spent: s, count: mapGet_(count, ev.id, 0), left: r2_(Math.max(0, b - s)), over: r2_(Math.max(0, s - b)), state,
      bombs: bombs.get(ev.id) || [], def: isDef(me), defBy: people.filter(isDef) });
  });
  const rank = { ended: 0, on: 1, coming: 2, done: 3 };
  rows.sort((a, b) => rank[a.state] - rank[b.state] || (a.state === 'done' ? (b.start_date < a.start_date ? -1 : 1) : (a.start_date < b.start_date ? -1 : a.start_date > b.start_date ? 1 : a.id - b.id)));
  const def = rows.find(e => e.def);
  return { events: rows, today: t, me, def: def ? def.id : 0, asked: eventAskedOf_(set, me), v: set.v };
}

// ---- google/server/export-ids.js
// google/server/export-ids.js — a copy put back into a family file (importAll_, export.js). Rows a phone made and had not
// sent yet carry temporary ids (below 0), and a copy saved just then has them; so has every copy of a family kept only on
// a phone. In the family file they would be taken for another phone's unsent rows, so each gets a real id here, and
// everything that points at it follows: links, repeats, Bombs, and the settings named after a row.

/** settings named after a row: 'bud.<category id>'… (setup.js SETUP_SETTING_PREFIXES_; a nudge's id is its own) */
const IMPORT_KEY_OF_ = { co: 'accounts', cc: 'accounts', learn: 'people', wt: 'people', bud: 'categories', mat: 'savings_places', lclose: 'loans' };

/** {table: rows} of a copy -> the same with real ids only (the very same object when there is nothing to do) */
function importRealIds_(db, tabs) {
  const rowsOf = t => (Array.isArray(tabs[t]) ? tabs[t] : []);
  const temp = r => !!r && typeof r === 'object' && Number(r.id) < 0;
  const list = EXPORT_TABLES_.filter(t => t !== 'settings');
  if (!list.some(t => rowsOf(t).some(temp))) return tabs;
  const idmap = {}, st = { db, idmap };
  list.forEach(t => {
    let top = rowsOf(t).reduce((m, r) => Math.max(m, (r && Number(r.id)) || 0), db.idTop_(db.table_(t)));
    idmap[t] = {};
    // the newest made has the lowest: -1 was first, so it is first again
    rowsOf(t).filter(temp).map(r => Number(r.id)).sort((a, b) => b - a).forEach(id => { if (!idmap[t][syncIdKey_(id)]) idmap[t][syncIdKey_(id)] = ++top; });
  });
  const out = Object.assign({}, tabs);
  list.forEach(t => {
    out[t] = rowsOf(t).map(r => {
      if (!r || typeof r !== 'object') return r;
      const x = syncMapRow_(st, t, r);
      if (temp(r)) x.id = idmap[t][syncIdKey_(r.id)];
      return x;
    }).sort((a, b) => ((a && Number(a.id)) || 0) - ((b && Number(b.id)) || 0));
  });
  out.settings = rowsOf('settings').map(r => {
    if (!r || typeof r !== 'object') return r;
    const m = /^([a-z]+)\.(-\d+)$/.exec(String(r.key)), to = m && IMPORT_KEY_OF_[m[1]] ? (idmap[IMPORT_KEY_OF_[m[1]]] || {})[syncIdKey_(m[2])] : 0;
    if (to) return Object.assign({}, r, { key: m[1] + '.' + to });
    if (r.key !== 'events' && r.key !== LEDGER_DISMISSED_) return r;
    // these two hold ids in their value: the sync's own way of putting them right, which takes the value as text
    return { key: r.key, value: syncParse_(syncMapRow_(st, 'settings', { key: r.key, value: JSON.stringify(r.value === undefined ? null : r.value) }).value, r.value) };
  });
  return out;
}

// ---- google/server/export.js
// google/server/export.js — the whole family as one file: GET /api/export (the backup), POST /api/reset,
// POST /api/import (a restore). The free limits never refuse a restore or a reset (limits.js).

/** GET /api/export -> {version: 1, exported, tables: {table: rows}} — the backup file with ?file=1 (Gold is left out of
 *  it: it belongs to this family's file, not to a copy); without, every table for a phone's own copy. */
function exportAll_(ctx) {
  const db = ctx.db;
  const tables = {};
  EXPORT_TABLES_.forEach(t => {
    tables[t] = t === 'settings'
      ? orderBy_(db.rows('settings'), [['key']]).filter(r => !(ctx.q && ctx.q.file && r.key === 'gold')).map(r => {
        let v = null;
        try { v = JSON.parse(r.value); } catch (e) { v = r.value; }
        return { key: r.key, value: v };
      })
      : db.rows(t);
  });
  return { version: 1, exported: today_(), tables };
}

/** the family's Gold as it is now, kept through a reset or a restore: [the settings row] or [] */
function goldRow_(db) {
  const r = db.get('settings', 'gold');
  return r ? [{ key: 'gold', value: r.value }] : [];
}

/** POST /api/reset {confirm: 'RESET'} -> Settings → Backup and reset → Reset data: a clean slate. Every table is
 *  emptied (family included) and every PIN and sign-in goes; the app then starts like a fresh install, with the setup
 *  code. Nobody added later can inherit an old PIN. */
function resetAll_(ctx) {
  const db = ctx.db;
  if (!ctx.body || ctx.body.confirm !== 'RESET') throw ApiError_('Type RESET to confirm.');
  // {backup: true}: the backup to Google Drive in the same request (one trip; the tabs are read once, for both).
  // If Drive says no, nothing is erased and the app saves a file on the phone instead, then asks again.
  let backup = null;
  if (ctx.body.backup && !bkEmpty_(db)) {
    try { backup = bkSave_(db, 'before-reset', false); }
    catch (e) { throw ApiError_('The backup to Google Drive did not work, so nothing was erased (' + e.message + ').'); }
  }
  EXPORT_TABLES_.forEach(t => db.replaceAll(t, t === 'settings' ? goldRow_(db) : []));   // Gold stays with the family
  authDropPins_([]);
  return { reset: true, backup };
}

/** POST /api/import {version, tables, confirm} -> replaces all data, ids kept. */
function importAll_(ctx) {
  const db = ctx.db, body = ctx.body;
  let tabs = body.tables;
  if (body.version !== 1 || !tabs || typeof tabs !== 'object' || Array.isArray(tabs)) {
    throw ApiError_("That file isn't a RuPeace export");
  }
  const has = db.all_('people').length + db.all_('entries').length;
  if (has && body.confirm !== 'REPLACE') {
    throw ApiError_('There is already data here. Confirm that you want to replace all of it.');
  }
  if (!REQ_.localIds) tabs = importRealIds_(db, tabs);            // into the family file: real ids only (export-ids.js)
  const counts = {};
  EXPORT_TABLES_.forEach(t => {
    let list = Array.isArray(tabs[t]) ? tabs[t] : [];
    if (t === 'settings') list = list.filter(r => r && String(r.key) !== 'gold');   // Gold never comes back from a file
    const cols = SCHEMA_[t].map(c => c[0]), keepGold = t === 'settings' ? goldRow_(db) : [];   // the Gold it has now stays
    const rows = list.map(r => {
      if (t === 'settings') return { key: String(r.key), value: JSON.stringify(r.value === undefined ? null : r.value) };
      const keep = {};
      Object.keys(r || {}).forEach(k => { if (cols.indexOf(k) >= 0) keep[k] = r[k]; });
      return keep;
    });
    db.replaceAll(t, rows.concat(keepGold));
    counts[t] = rows.length;
  });
  // nothing in the file is refused (it is the family's own data): the sure repairs are made, and the rest is listed
  // under Need a look (rowcheck.js)
  const repaired = lookRepair_(db);
  return { imported: counts, repaired };
}

// ---- google/server/gold.js
// google/server/gold.js — who has Gold (Dec 2026). Gold is a list of small signed pieces ("marks") kept with the
// family's own data, in settings 'gold' {marks: [text], left: {mark id: day}}. The Google script signs them
// (google/gold.js) with a key only it has; every phone checks the signature here, with the public half of that key
// (GOLD_KEYS_), and that the mark is for this family. So a mark that was typed, changed or copied from another family is
// worth nothing, and it is safe for a phone to send marks through the ordinary sync (goldMerge_).
//
// A mark: base64url(JSON) + '.' + base64url(signature). The JSON:
//   v 1 · id · i when it was signed (ms) · x trusted until (ms) · f the family code, or '*' for everyone
//   k 'gift' one family's gift · 'all' a gift for everyone · 'paid' bought in Google Play
//     'gone' takes back every mark with the id in `g` signed up to its own `i`
//     'see'  this person sees Gold before it is public (the app owner)   'had' this account had Gold: no second free trial
//     'def'  a gift for everyone already moved this payer's next charge (was, u: the two dates)
//   p 'family' | 'one' · who the person it is for ('one', 'see') · u its last day, yyyy-mm-dd ('' no end) · m the gift's
//     message {k, t} · paid: pay the payer, t the purchase token, s the subscription, st renews | ends | retry, nx the plan
//     it changes to when it renews
//
//   GET  /api/gold            -> goldState_: what the screens show (core/gold.js); ?marks=1 -> {marks: [text]}
//   POST /api/gold {marks}    -> the same, with these marks added (only the ones that are right)
// Offline: a mark is trusted until its own `x`, with no internet.

// the public keys (base64url numbers), newest first (goldSetup, 23 Dec 2026): safe for anyone to see, they only check
const GOLD_KEYS_ = ['qIRZwB3R5ra8OcA6L7xl5wTqfePHADzHQW8dyxGyK3QUJgG9VqBMyCSLYPdtRpyjYRd3hB2SgtpSbTQC7289Wq0PAwEWSn3PkwU1VaqyPFJuuxSFRfxuafEgSsApu3CVD1PoqyBxNL543Hh84ZxuUu7TxMAUztuzobjc1W7-6_FjBS4fjNMGZeO3RabsXMmHz8xrV-w3jJ8kyEJfc7JwMTmA8wwy98HYzFkQ4cAXqu1hvAUJV1vjMlACZplfdgrZjlYhoS_jDD7YiF-p0iJrnbVYUbSK_rftBmq5NOcSylyfqPoMPIkLOWHO_MV55bdNDKBx-Yg0BymQ_yQ_p91HKQ'];
let GOLD_WHO_ = 'cab20023';        // the app owner's Google account, scrambled, first 8 letters (the script's sync gives the same `o`): their phone knows itself by it
const GOLD_ENV_ = { file: '' };   // the family file's id (main.js of the engine sets it for each request)
const GOLD_SEEN_ = {};            // mark text -> its fields, or null: checked once per run
const GOLD_MAX_ = 40;

function goldRoutes_() {
  return [['GET', /^\/api\/gold$/, goldGet_], ['POST', /^\/api\/gold$/, goldPost_]];
}

const goldBytes_ = t => Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t, Utilities.Charset.UTF_8).map(b => b & 255);

/** The family code of a file id: the same sum as core/family-code.js (12 letters, 5 bits each). */
function goldCode_(file) {
  if (!file) return '';
  if (GOLD_ENV_.of === file) return GOLD_ENV_.code;
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = goldBytes_('rupeace-family:' + file);
  let bits = 0, n = 0, out = '';
  for (let i = 0; out.length < 12; i++) {
    bits = (bits << 8) | b[i]; n += 8;
    while (n >= 5 && out.length < 12) { n -= 5; out += abc[(bits >> n) & 31]; }
    bits &= (1 << n) - 1;
  }
  GOLD_ENV_.of = file;
  return (GOLD_ENV_.code = out.slice(0, 4) + '-' + out.slice(4, 8) + '-' + out.slice(8));
}

// ------------------------------------------------------------------ the signature (RSA 2048, SHA-256, PKCS #1 v1.5)
const GOLD_B64_ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function goldUnB64_(s) {
  const out = [];
  let bits = 0, n = 0;
  for (let i = 0; i < s.length; i++) {
    const v = GOLD_B64_.indexOf(s[i]);
    if (v < 0) return null;
    bits = (bits << 6) | v; n += 6;
    if (n >= 8) { n -= 8; out.push((bits >> n) & 255); bits &= (1 << n) - 1; }
  }
  return out;
}
const goldHexOf_ = bytes => bytes.map(b => (b + 256).toString(16).slice(1)).join('');
const goldText_ = bytes => decodeURIComponent(bytes.map(b => '%' + (b + 256).toString(16).slice(1)).join(''));

function goldSigned_(text, sig, key) {
  const n = goldUnB64_(key), s = goldUnB64_(sig);
  if (!n || !s || s.length !== n.length) return false;
  const N = BigInt('0x' + goldHexOf_(n)), S = BigInt('0x' + goldHexOf_(s));
  if (S >= N) return false;
  let r = S;
  for (let i = 0; i < 16; i++) r = r * r % N;                    // S^65537
  r = r * S % N;
  const tail = '003031300d060960864801650304020105000420' + goldHexOf_(goldBytes_(text));
  const want = '0001' + 'ff'.repeat(n.length - 2 - tail.length / 2) + tail;
  return r.toString(16) === want.replace(/^0+/, '');
}

/** A mark's fields when the script signed it, else null. */
function goldRead_(text) {
  if (typeof text !== 'string' || text.length > 6000) return null;
  if (Object.prototype.hasOwnProperty.call(GOLD_SEEN_, text)) return GOLD_SEEN_[text];
  let m = null;
  try {
    const p = text.split('.');
    if (p.length === 2 && typeof BigInt !== 'undefined' && GOLD_KEYS_.some(k => goldSigned_(p[0], p[1], k))) m = JSON.parse(goldText_(goldUnB64_(p[0])));
  } catch (e) { m = null; }
  if (!m || typeof m !== 'object' || !m.id || !m.k) m = null;
  if (Object.keys(GOLD_SEEN_).length > 300) Object.keys(GOLD_SEEN_).forEach(k => { delete GOLD_SEEN_[k]; });
  return (GOLD_SEEN_[text] = m);
}

// ------------------------------------------------------------------ the family's marks
/** The marks worth keeping out of these: right, this family's (or everyone's), not over, the newest of each id, and not
 *  taken back. [{text, m}], in a fixed order, so two phones end with the same list. */
function goldKeep_(texts) {
  const now = Date.now(), code = goldCode_(GOLD_ENV_.file), by = {};
  (Array.isArray(texts) ? texts : []).forEach(text => {
    const m = goldRead_(text);
    if (!m || !(m.f === '*' || (code && m.f === code) || m.k === 'had') || (m.x && m.x < now)) return;
    const was = by[m.id];
    if (!was || m.i > was.m.i || (m.i === was.m.i && text > was.text)) by[m.id] = { text, m };
  });
  const all = Object.keys(by).sort().map(id => by[id]);
  const gone = {};
  all.forEach(o => { if (o.m.k === 'gone') gone[o.m.g] = Math.max(gone[o.m.g] || 0, o.m.i); });
  return all.filter(o => !(gone[o.m.id] >= o.m.i)).slice(-GOLD_MAX_);
}
function goldBox_(db) {
  const v = db.getSetting('gold', null);
  return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
}
const goldMarks_ = db => goldKeep_(goldBox_(db).marks).map(o => o.m);

/** This copy cannot check a signature (no key in it yet, or a very old phone browser): marks then count for nothing here,
 *  but are passed on as they are, so such a phone never wipes the Gold of a family */
const goldBlind_ = () => !GOLD_KEYS_.length || typeof BigInt === 'undefined';
const goldLike_ = t => typeof t === 'string' && t.length < 6000 && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(t);

/** Adds marks to the family's (from the script, or from another phone by sync). Never takes one away but by the rules of
 *  goldKeep_. True when something changed. */
function goldMerge_(db, texts) {
  const box = goldBox_(db), had = Array.isArray(box.marks) ? box.marks : [];
  const both = had.concat((Array.isArray(texts) ? texts : []).slice(0, 200));
  const next = goldBlind_() ? both.filter((t, i) => goldLike_(t) && both.indexOf(t) === i).slice(-GOLD_MAX_) : goldKeep_(both).map(o => o.text);
  if (JSON.stringify(next) === JSON.stringify(had)) return false;
  db.setSetting('gold', Object.assign({}, box, { marks: next }));
  return true;
}

/** Gold Family goes with whoever pays for it: when they are no longer in the family, it lasts to the end of that day here.
 *  The day is written down once, by whichever phone sees it first (called before every save, limitsAfter_). */
function goldLeft_(db) {
  const box = goldBox_(db), left = Object.assign({}, box.left || {});
  if (goldBlind_() || !Array.isArray(box.marks) || !box.marks.length) return;
  let changed = false;
  const ids = {};
  goldKeep_(box.marks).forEach(({ m }) => {
    if (m.k !== 'paid') return;
    ids[m.id] = 1;
    const p = db.get('people', Number(m.pay)), here = !!p && p.active !== 0;
    if (here && left[m.id]) { delete left[m.id]; changed = true; }
    if (!here && !left[m.id]) { left[m.id] = today_(); changed = true; }
  });
  Object.keys(left).forEach(id => { if (!ids[id]) { delete left[id]; changed = true; } });
  if (changed) db.setSetting('gold', Object.assign({}, box, { left }));
}

/** The Gold that covers a person: the best of the family's marks, or null. A paid one before a gift, the later end first. */
function goldFor_(db, pid) {
  const box = goldBox_(db), left = box.left || {}, day = today_();
  const on = goldMarks_(db).filter(m => (m.k === 'gift' || m.k === 'all' || m.k === 'paid') &&
    (m.p === 'family' || Number(m.who) === Number(pid)) && !(left[m.id] && left[m.id] < day));
  const rank = m => (m.p === 'family' ? 4 : 0) + (m.k === 'paid' ? 2 : 0) + (m.k === 'gift' ? 1 : 0);
  on.sort((a, b) => rank(b) - rank(a) || (b.u ? b.x : Infinity) - (a.u ? a.x : Infinity) || (a.id < b.id ? -1 : 1));
  return on[0] || null;
}

/** Does this person see Gold's screens and limits now? Everyone once it is public (LIMITS_.on); before that only the
 *  app owner's own person. */
function goldShown_(db, pid) {
  return LIMITS_.on || (pid != null && goldMarks_(db).some(m => m.k === 'see' && Number(m.who) === Number(pid)));
}

const goldOut_ = m => ({ id: m.id, k: m.k, p: m.p, until: m.u || '', x: m.x || 0, who: m.who || null, pay: m.pay || null,
  st: m.st || '', nx: m.nx || '', m: m.m || null, i: m.i || 0 });
/** GET /api/gold -> {public, see, plan 'none' | 'one' | 'family', now: the mark that covers me, gift: a gift running now,
 *  paid: every purchase in the family (with its token, for the daily check; left: the day its payer left), alls: the
 *  Everyone gifts running, def, had: [scrambled accounts], ids} */
function goldState_(db) {
  const pid = me_(db).person_id, all = goldMarks_(db), now = goldFor_(db, pid), box = goldBox_(db);
  const gift = all.filter(m => m.k === 'gift').concat(all.filter(m => m.k === 'all'))[0] || null;
  return {
    ready: !goldBlind_(), o: GOLD_WHO_, code: goldCode_(GOLD_ENV_.file), public: LIMITS_.on, see: goldShown_(db, pid) && !LIMITS_.on, me: pid,
    plan: now ? now.p : 'none', now: now ? goldOut_(now) : null, gift: gift ? goldOut_(gift) : null,
    leaves: now && (box.left || {})[now.id] ? box.left[now.id] : '',
    paid: all.filter(m => m.k === 'paid').map(m => Object.assign(goldOut_(m), { t: m.t, s: m.s, left: (box.left || {})[m.id] || '' })),
    alls: all.filter(m => m.k === 'all').map(m => m.id),
    def: all.filter(m => m.k === 'def').map(m => ({ g: m.g, was: m.was || '', u: m.u || '' })),
    had: all.filter(m => m.k === 'had').map(m => m.h), ids: all.map(m => m.id),
    cover: now ? (Array.isArray(box.marks) ? box.marks : []).filter(t => (goldRead_(t) || {}).id === now.id)[0] || '' : '',
  };
}
/** ?marks=1: the signed texts themselves, for the person's own copy in Drive and a move to a new file */
function goldGet_(ctx) {
  return ctx.q && ctx.q.marks ? { marks: goldBox_(ctx.db).marks || [] } : goldState_(ctx.db);
}
function goldPost_(ctx) {
  goldMerge_(ctx.db, (ctx.body || {}).marks);
  return goldState_(ctx.db);
}

// ---- google/server/ledger-due.js
// google/server/ledger-due.js — rows to confirm, made month by month from recurring items and from Bombs
// (planned_items). Used by ledger.js.

// --- the rows' source_refs: 'rec:<recurring id>:<YYYY-MM>' and 'one:<Bomb id>'
function recRef_(id, m) { return 'rec:' + id + ':' + ms_(m); }   // m = month index
function oneRef_(id) { return 'one:' + id; }
/** the source_refs of rows the user deleted (settings ledger_dismissed, ledger.js): never made again */
function dismissedList_(db) { const v = db.getSetting(LEDGER_DISMISSED_, []); return Array.isArray(v) ? v : []; }
function dismissedSet_(db) { return new Set(dismissedList_(db)); }

// --- recurring -> pending rows
/** Is recurring item `r` due in month index m? The one rule for the ledger, the plan and the projection (plan.js
 *  planDue_). Not when it is switched off, before its start or after its end; quarterly / yearly count from the start
 *  month (no start: from index 0, so quarterly Jan/Apr/Jul/Oct and yearly in January). */
function ledgerDue_(r, m) {
  if (!r.active) return false;
  if (r.start_month && m < mi_(r.start_month)) return false;
  if (r.end_month && m > mi_(r.end_month)) return false;
  const base = r.start_month ? mi_(r.start_month) : 0;
  const step = r.frequency === 'quarterly' ? 3 : r.frequency === 'yearly' ? 12 : 1;
  return (((m - base) % step) + step) % step === 0;
}

/* recurring.day: 1-31 a fixed day (the month's last day when it is shorter); 32 the last day; 40 the first working day;
   41 the last working day (working = Monday to Friday); 100 + n*10 + w the n-th weekday w (n 1-4, 5 = the last one;
   w 0 Sunday .. 6 Saturday), e.g. 112 = the first Tuesday. core/core.js App.dayRule reads and writes the same codes. */
function recDayOf_(code, y, mo) {          // mo 1..12 -> day of the month
  const dim = daysIn_(y, mo), dow = d => new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
  const c = pyInt_(code || 1);
  if (c >= 1 && c <= 31) return Math.min(c, dim);
  if (c === 32) return dim;
  if (c === 40 || c === 41) {
    let d = c === 40 ? 1 : dim;
    while (dow(d) === 0 || dow(d) === 6) d += c === 40 ? 1 : -1;
    return d;
  }
  const n = Math.floor((c - 100) / 10), w = c % 10;
  if (c > 100 && n >= 1 && n <= 5 && w <= 6) {
    if (n === 5) { let d = dim; while (dow(d) !== w) d--; return d; }
    let d = 1; while (dow(d) !== w) d++;
    return Math.min(d + (n - 1) * 7, dim);
  }
  return 1;
}

function ledgerRecDay_(rec, m) {
  const y = Math.floor(m / 12), mo = (m % 12) + 1;
  return ms_(m) + '-' + pad_(recDayOf_(rec.day, y, mo), 2);
}

function ledgerRecFields_(rec, m) {
  const typ = rec.type;
  return {
    date: ledgerRecDay_(rec, m), type: typ, category_id: rec.category_id, description: rec.name, amount: rec.amount,
    person_id: rec.person_id, method: rec.method || '', account_id: rec.account_id,
    to_account_id: typ === 'transfer' ? rec.to_account_id : null,
    loan_id: typ === 'loan' ? rec.loan_id : null, loan_part: typ === 'loan' ? (rec.loan_part || 'emi') : '',
    savings_id: typ === 'savings' ? rec.savings_id : null,
    for_id: typ === 'expense' ? (rec.for_id === undefined ? null : rec.for_id) : null,
  };
}

/** Create pending rows for active recurring items due in months overlapping [frm, to], never after this month. */
function makeRecurring_(db, frm, to) {
  const cur = mi_(today_());
  const m0 = mi_(frm), m1 = Math.min(mi_(to), cur);
  if (m0 > m1) return 0;
  loanRecsReady_(db);
  const recs = db.rows('recurring').filter(r => r.active === 1);
  if (!recs.length) return 0;
  const seen = dismissedSet_(db);
  db.all_('entries').forEach(e => { if (lowerAscii_(e.source_ref).indexOf('rec:') === 0) seen.add(e.source_ref); });
  let made = 0;
  const seenRows = db.all_('entries').filter(e => e.status === 'pending' && /^rec:/.test(e.source_ref || ''));
  const byId = new Map(recs.map(r => [r.id, r]));
  db.all_('entries').forEach(e => {                              // loan rows already waiting, made before the count: counted now
    const k = e.status === 'pending' && /^rec:(-?\d+):(\d{4}-\d{2})$/.exec(e.source_ref || ''), rec = k && byId.get(Number(k[1]));
    if (rec && rec.type === 'loan' && rec.loan_id && String(e.description || '') === String(rec.name || '')) {
      const nm = loanRecNote_(db, rec, mi_(k[2])); if (nm !== e.description) db.update('entries', e.id, { description: nm });
    }
  });
  recs.forEach(rec => {
    if (!rec.start_month) {                       // no start: it starts the month it is first seen
      rec.start_month = ms_(cur);
      db.update('recurring', rec.id, { start_month: rec.start_month });
    }
    if (!rec.amount || rec.amount <= 0) return;
    const ln = rec.type === 'loan' && rec.loan_id ? db.get('loans', rec.loan_id) : null;
    if (rec.type === 'loan' && rec.loan_id && (!ln || ln.active === 0)) return;     // a loan deleted or switched off: nothing more
    // a loan closed (closed_on): from its closing month on, nothing more, and rows waiting from then go (the closing paid them)
    const lcm = ln && /^\d{4}-\d{2}/.test(String(ln.closed_on || '')) ? mi_(String(ln.closed_on)) : null;
    if (lcm !== null) {
      seenRows.forEach(e => {
        const k = /^rec:(-?\d+):(\d{4}-\d{2})$/.exec(e.source_ref || '');
        if (k && Number(k[1]) === rec.id && e.status === 'pending' && mi_(k[2]) >= lcm && db.get('entries', e.id)) db.remove('entries', e.id);
      });
    }
    if (rec.type === 'savings' && !isBlank_(rec.savings_id)) {                     // a savings place closed or matured: no rows
      seenRows.forEach(e => {                                                       // those months, and waiting ones go
        const k = /^rec:(-?\d+):(\d{4}-\d{2})$/.exec(e.source_ref || '');
        if (k && Number(k[1]) === rec.id && e.status === 'pending' && recPlaceShut_(db, rec, mi_(k[2]))) db.remove('entries', e.id);
      });
    }
    let over = null;
    for (let m = Math.max(m0, mi_(rec.start_month)); m <= m1; m++) {
      if (lcm !== null && m >= lcm) break;
      const ref = recRef_(rec.id, m);
      if (seen.has(ref) || !ledgerDue_(rec, m) || recPlaceShut_(db, rec, m)) continue;
      const row = ledgerRecFields_(rec, m);
      const paid = recPaidIn_(db, row);                                 // paid already (by hand, a bank text; early too): that payment is this row
      if (paid) { db.update('entries', paid.id, Object.assign({ source_ref: ref }, ln && isBlank_(paid.description) ? { description: loanRecNote_(db, rec, m) } : {})); seen.add(ref); continue; }
      if (ln) {
        if (over === null) over = loanOver_(db, ln);
        if (over) break;                                               // the loan is paid off: no more EMIs
      }
      if (ln) row.description = loanRecNote_(db, rec, m);              // its Note: 'Car loan EMI 18/60'
      row.status = 'pending';
      row.source = 'recurring';
      row.source_ref = ref;
      db.insert('entries', row);
      seen.add(ref);
      made += 1;
    }
  });
  return made;
}

// --- a loan's payments come only from its Recurring rows (owner, 2026-12-20): Due, Home and the confirm-a-row flow see a
// loan through them, and the loan's projection uses the Recurring EMI (loan-math.js recEmi).
const LOAN_REGULAR_ = ['emi', 'pre_emi'];
const loanRegular_ = part => LOAN_REGULAR_.indexOf(part || 'emi') >= 0;
function loanRecsOf_(db, loanId) { return db.all_('recurring').filter(r => r.type === 'loan' && r.loan_id === loanId); }
/** The loan's Recurring EMI amount in force: this month's, else the next one to start; null when there is none. */
function loanRecOf_(db, loanId, part) {
  const cur = mi_(today_()), st = r => (r.start_month ? mi_(r.start_month) : cur);
  const list = loanRecsOf_(db, loanId).filter(r => r.active !== 0 && (r.loan_part || 'emi') === (part || 'emi') && r.amount > 0 &&
    (!r.end_month || mi_(r.end_month) >= cur)).sort((a, b) => st(a) - st(b));
  const now = list.filter(r => st(r) <= cur).pop();
  return now ? now.amount : list.length ? list[0].amount : null;
}
/* ---------- which payment is a Recurring row's (audit RD-02/03/04, 2026-12-21): one rule for every row ----------
   A payment answers a row when it is the same kind of money (a regular EMI or pre-EMI on the same loan, never a
   part-payment or a charge; the same savings place; the same account a transfer goes to; else the same category), the
   amount is within 10% of the row's, and it is in the row's month or within 7 days of its day (an EMI paid early, at
   the end of the month before, or a few days late). A Bomb (one-off) row uses the same check, within 7 days of its day. */
const REC_NEAR_DAYS_ = 7;
function recPaidBy_(row, e) {
  if (!row || !e || e.type !== row.type) return false;
  const a = Number(row.amount) || 0, b = Number(e.amount) || 0;
  if (!(a > 0) || Math.abs(b - a) > a * 0.1 + 0.5) return false;
  if (row.type === 'loan') return !isBlank_(row.loan_id) && Number(e.loan_id) === Number(row.loan_id) && loanRegular_(e.loan_part) && loanRegular_(row.loan_part);
  if (row.type === 'savings' && !isBlank_(row.savings_id)) return Number(e.savings_id) === Number(row.savings_id);
  if (row.type === 'transfer' && !isBlank_(row.to_account_id)) return Number(e.to_account_id) === Number(row.to_account_id);
  return !isBlank_(row.category_id) && Number(e.category_id) === Number(row.category_id);
}
const recDays_ = (a, b) => (Date.parse(String(a).slice(0, 10)) - Date.parse(String(b).slice(0, 10))) / 864e5;
const recNear_ = (row, e) => String(row.date).slice(0, 7) === String(e.date).slice(0, 7) || Math.abs(recDays_(e.date, row.date)) <= REC_NEAR_DAYS_;
/** A payment no row has claimed yet that is this row's (when the row is made): the nearest in time */
function recPaidIn_(db, row) {
  return db.all_('entries').filter(e => e.status === 'done' && isBlank_(e.source_ref) && recPaidBy_(row, e) && recNear_(row, e))
    .sort((x, y) => Math.abs(recDays_(x.date, row.date)) - Math.abs(recDays_(y.date, row.date)))[0] || null;
}
/** The waiting row a new payment pays (when the payment is added): the nearest in time */
function recWaitingFor_(db, e) {
  return db.all_('entries').filter(x => x.status === 'pending' && /^rec:/.test(x.source_ref || '') && recPaidBy_(x, e) && recNear_(x, e))
    .sort((x, y) => Math.abs(recDays_(x.date, e.date)) - Math.abs(recDays_(y.date, e.date)))[0] || null;
}
/** Is the loan paid off (released, nothing owed, nothing still to come)? */
function loanOver_(db, l) {
  const L = new Loan_(db, l);
  L.plan();
  const a = L.actual(), released = pySum_([...L.actRel.values()]) + (L.trackFrom ? L.trackBalance : 0.0);
  return released > 0.5 && a[2] <= 0.5 && !L.pending.length;
}
/** The Recurring row for one line of a loan's payment plan (loans.js loanPayPlan_). Who pays, from where and how come
 *  from the loan's last regular payment when there is one; else the borrower, and Auto-debit (UPI for family). */
function loanRecRow_(db, l, p, last) {
  const fam = l.kind === 'family';
  return { name: p.name, type: 'loan', amount: p.amount, loan_id: l.id, loan_part: p.loan_part,
    category_id: last && last.category_id ? last.category_id : categoryIdFor_(db, fam ? 'Pay back' : 'EMI', 'loan'),
    person_id: (last && last.person_id) || l.borrower_id || null, method: (last && last.method) || (fam ? 'UPI' : 'Auto-debit'),
    account_id: acctNow_(db, last && last.account_id), to_account_id: null, savings_id: null, for_id: null, frequency: 'monthly',
    day: p.day, start_month: p.start_month, end_month: p.end_month || '', active: 1 };
}
/** One row per payment (owner, 2026-12-21): two phones making a loan's rows at the same time, each from what it had then,
 *  leave two rows for the same payment, often with different amounts and months (a gold loan's interest ₹6,000 from Dec
 *  and ₹5,504 from Jan, its last payment twice), and Recurring and Due count both. Rows of one loan for the same part
 *  whose months overlap are one payment (a one-time last payment only with another one-time one): the first made stays,
 *  over all their months, with the amount nearest to what was last paid on the loan (a gold loan's last payment: to what
 *  it works out to now); every phone keeps the same row, so two phones cleaning up at once never take out both. Months
 *  the other row has paid move to the one kept; its waiting Due rows go. */
function loanRecsDedupe_(db) {
  const recs = db.all_('recurring').filter(r => r.type === 'loan' && r.loan_id && r.active !== 0)
    .sort((a, b) => ((a.id < 0) - (b.id < 0)) || Math.abs(a.id) - Math.abs(b.id));   // synced first; not yet synced (-1, -2, ..): in the order made
  const once = r => !!r.start_month && r.start_month === r.end_month;
  const span = r => [r.start_month ? mi_(r.start_month) : -Infinity, r.end_month ? mi_(r.end_month) : Infinity];
  const groups = [];
  recs.forEach(r => {
    const [s, e] = span(r);
    const g = groups.find(x => x.loan === r.loan_id && x.part === (r.loan_part || 'emi') && x.once === once(r) && s <= x.e && x.s <= e);
    if (g) { g.list.push(r); g.s = Math.min(g.s, s); g.e = Math.max(g.e, e); }
    else groups.push({ loan: r.loan_id, part: r.loan_part || 'emi', once: once(r), s, e, list: [r] });
  });
  let gone = 0;
  groups.forEach(g => {
    if (g.list.length < 2) return;
    const l = db.get('loans', g.loan), keep = g.list[0];
    let amt = keep.amount;
    if (l) {
      const fin = g.once ? loanBulletLast_(db, l) : null, last = g.once ? null : loanLastPay_(db, l), ref = last ? Number(last.amount) : null;
      if (fin) amt = fin.amount;                                     // a gold loan's last payment: as it works out now
      else if (ref !== null) amt = g.list.slice().sort((a, b) => Math.abs(a.amount - ref) - Math.abs(b.amount - ref))[0].amount;
    }
    const fix = {};
    if (Math.abs(amt - keep.amount) >= 0.5) fix.amount = amt;
    const st = g.s === -Infinity ? '' : ms_(g.s), en = g.e === Infinity ? '' : ms_(g.e);
    if ((keep.start_month || '') !== st) fix.start_month = st;
    if ((keep.end_month || '') !== en) fix.end_month = en;
    if (Object.keys(fix).length) db.update('recurring', keep.id, fix);
    const mine = 'rec:' + keep.id + ':', ents = db.all_('entries');
    const has = new Set(ents.filter(e => String(e.source_ref || '').indexOf(mine) === 0).map(e => e.source_ref.slice(mine.length)));
    if (fix.amount !== undefined) ents.filter(e => e.status === 'pending' && String(e.source_ref || '').indexOf(mine) === 0).forEach(e => db.update('entries', e.id, { amount: fix.amount }));
    g.list.slice(1).forEach(r => {
      const pre = 'rec:' + r.id + ':';
      db.all_('entries').filter(e => String(e.source_ref || '').indexOf(pre) === 0).forEach(e => {
        const m = e.source_ref.slice(pre.length);
        if (e.status === 'pending') db.remove('entries', e.id);
        else if (!has.has(m)) { db.update('entries', e.id, { source_ref: mine + m }); has.add(m); }    // paid: now the kept row's
      });
      db.remove('recurring', r.id);
      gone += 1;
    });
  });
  return gone;
}
const LOAN_RECS_KEY_ = 'loan_recs';
/** Loans from before the Recurring EMI get theirs once, from the EMI worked out (owner, 2026-12-20). Two phones doing it
 *  at the same time make the same rows twice: the extra ones go (same loan, part, start, amount and day). */
/** The loan's last regular payment: who paid it, from where and how fill in its Recurring rows. */
function loanLastPay_(db, l) {
  return db.all_('entries').filter(e => e.type === 'loan' && e.loan_id === l.id && e.status === 'done' && loanRegular_(e.loan_part))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id))[0] || null;
}
/** The Note (description) on a loan's monthly row (owner, 2026-12-21): its name and which payment of the tenure it is, counted like the
 *  Tenure on the loan's top card: 'Car loan EMI 18/60' from the first EMI; a gold loan (interest, then the principal at the
 *  end) from its first payment; interest only from when it was taken. Just the name when there is no tenure to count
 *  (money from family, the interest before a home loan's EMIs) or the month is outside it. */
function loanRecNote_(db, rec, m) {
  const l = db.get('loans', rec.loan_id), name = String(rec.name || '').trim();
  let N = l ? pyInt_(l.tenure_months || 0) : 0;
  if (!l || l.kind === 'family' || N <= 0) return name;
  const L = new Loan_(db, l), part = rec.loan_part || 'emi';
  if (L.bulletEnd !== null) N = L.bulletEnd - L.first;            // a gold loan: as many payments as to its principal month (the loan page's Tenure)
  const from = L.repay === 'emi' ? (part === 'emi' ? L.es : null) : L.repay === 'bullet' ? L.first + 1 : L.first;
  const n = from === null ? 0 : m - from + 1;
  return n >= 1 && n <= N ? name + ' ' + n + '/' + N : name;
}
function loanRecsReady_(db) {
  loanRecsDedupe_(db);
  // 1: every loan has its rows (2026-12-20); 2: a gold loan also has its last payment, principal + interest (2026-12-21,
  // audit RD-01). Each step runs once per family: a row taken out by hand afterwards stays out.
  const done = Number(db.getSetting(LOAN_RECS_KEY_, 0)) || 0;
  if (done >= 2) return 0;
  const loans = db.all_('loans');
  if (!loans.length) return 0;                                  // a phone with nothing synced yet: not done, just not yet
  let made = 0;
  loans.forEach(l => {
    if (l.active === 0) return;
    const has = loanRecsOf_(db, l.id), last = loanLastPay_(db, l);
    if (!has.length) { if (done < 1) loanPayPlan_(db, l).forEach(p => { db.insert('recurring', loanRecRow_(db, l, p, last)); made += 1; }); return; }
    if (has.some(r => (r.loan_part || 'emi') === 'emi')) return;
    const fin = loanBulletLast_(db, l);
    if (fin) { db.insert('recurring', loanRecRow_(db, l, fin, last)); made += 1; }
  });
  db.setSetting(LOAN_RECS_KEY_, 2);
  return made;
}

/** After a recurring item is edited: bring this month's still-pending row in line with it (or remove it). */
function recurringSync_(ctx) {
  const db = ctx.db;
  const rec = db.get('recurring', Number(ctx.groups.id));
  if (!rec) throw ApiError_('That recurring item no longer exists');
  const cur = mi_(today_());
  const ref = recRef_(rec.id, cur);
  const pend = db.all_('entries').filter(e => e.source_ref === ref && e.status === 'pending')[0];
  if (!pend) return { updated: 0, removed: 0 };
  if (!rec.active || !rec.start_month || !ledgerDue_(rec, cur) || !rec.amount || rec.amount <= 0) {
    db.remove('entries', pend.id);
    return { updated: 0, removed: 1 };
  }
  db.update('entries', pend.id, Object.assign(ledgerRecFields_(rec, cur), rec.type === 'loan' && rec.loan_id ? { description: loanRecNote_(db, rec, cur) } : {}));
  return { updated: 1, removed: 0 };
}

// --- Bombs (planned_items: one exact amount, in or out, on a date) -> a row to confirm in its month, like a recurring
// bill. source_ref 'one:<id>'. The row follows the Bomb while it is still pending (amount, day, name), and goes when
// the Bomb is deleted. Once the row is confirmed, the Bomb itself goes (makeBombs_). A row the user deleted is remembered (ledger_dismissed) and never made again.
const BOMB_TYPES_ = ['income', 'expense'];
function bombDate_(o) {
  const m = mi_(o.month), y = Math.floor(m / 12), mo = (m % 12) + 1;
  return o.month + '-' + pad_(Math.min(Math.max(1, pyInt_(o.day || 1)), daysIn_(y, mo)), 2);
}
function bombFields_(db, o, was) {
  return Object.assign({ date: bombDate_(o), type: o.type, category_id: o.category_id, description: o.description || '', amount: o.amount,
    person_id: o.person_id, note: o.note || '' }, bombEventFields_(db, o, was));   // bomb-events.js: the event it belongs to
}
/* A Bomb is paid once. An entry already added for it (by hand, or from a bank text that could not be matched) takes the
   Bomb's place instead of a second row: money the same way (income / expense), the Bomb's category, the amount within
   10% and the date within 7 days of the Bomb's day, and not tied to anything else yet. Without a category, no guess. */
function bombPaidBy_(o, e) {
  if (!e || e.status !== 'done' || !isBlank_(e.source_ref) || isBlank_(o.category_id)) return false;
  return recPaidBy_({ type: o.type, category_id: o.category_id, amount: o.amount }, e) && Math.abs(recDays_(e.date, bombDate_(o))) <= REC_NEAR_DAYS_;
}
/** What will be due in months after this one, inside [frm, to], WITHOUT saving it (those rows are made when their month
 *  comes): Recurring and Bomb rows, the way makeRecurring_ / makeBombs_ would make them. For the 7 am reminders
 *  (core/phone-notify.js), which look up to 5 weeks ahead: on 28 Dec, the rent due on 2 Jan. Rows have no id. */
function dueAhead_(db, frm, to) {
  const cur = mi_(today_()), m0 = Math.max(mi_(frm), cur + 1), m1 = mi_(to), out = [];
  if (m0 > m1) return out;
  const seen = dismissedSet_(db);
  db.all_('entries').forEach(e => { if (!isBlank_(e.source_ref)) seen.add(e.source_ref); });
  const over = new Map();
  db.rows('recurring').filter(r => r.active === 1 && r.amount > 0).forEach(rec => {
    const ln = rec.type === 'loan' && rec.loan_id ? db.get('loans', rec.loan_id) : null;
    if (rec.type === 'loan' && rec.loan_id && (!ln || ln.active === 0)) return;
    if (ln) { if (!over.has(ln.id)) over.set(ln.id, loanOver_(db, ln)); if (over.get(ln.id)) return; }
    for (let m = Math.max(m0, rec.start_month ? mi_(rec.start_month) : cur); m <= m1; m++) {
      const ref = recRef_(rec.id, m);
      if (seen.has(ref) || !ledgerDue_(rec, m) || recPlaceShut_(db, rec, m)) continue;
      const row = ledgerRecFields_(rec, m);
      if (ln) row.description = loanRecNote_(db, rec, m);
      out.push(Object.assign(row, { id: null, status: 'pending', source: 'recurring', source_ref: ref }));
    }
  });
  db.rows('planned_items').forEach(o => {
    const ref = oneRef_(o.id), m = mi_(o.month);
    if (BOMB_TYPES_.indexOf(o.type) < 0 || !(o.amount > 0) || m < m0 || m > m1 || seen.has(ref)) return;
    out.push(Object.assign(bombFields_(db, o), { id: null, status: 'pending', source: 'oneoff', source_ref: ref }));
  });
  return out.filter(e => e.date >= frm && e.date <= to).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

function makeBombs_(db, frm, to) {
  const cur = mi_(today_());
  const m0 = mi_(frm), m1 = Math.min(mi_(to), cur);
  const items = new Map();
  db.rows('planned_items').forEach(o => items.set(o.id, o));
  const dismissed = dismissedSet_(db);
  const have = new Map();
  let made = 0;
  db.all_('entries').forEach(e => {
    const m = /^one:(-?\d+)$/.exec(e.source_ref || '');
    if (!m) return;
    const o = items.get(Number(m[1]));
    if (e.status === 'pending' && (!o || BOMB_TYPES_.indexOf(o.type) < 0 || !(o.amount > 0) || mi_(o.month) > cur)) { db.remove('entries', e.id); return; }
    have.set(e.source_ref, e);
    if (e.status === 'pending') {                                     // keep it in line with the Bomb
      const f = bombFields_(db, o, e), ch = {};
      Object.keys(f).forEach(k => { if (e[k] !== f[k]) ch[k] = f[k]; });
      if (Object.keys(ch).length) db.update('entries', e.id, ch);
    }
  });
  items.forEach(o => {
    const ref = oneRef_(o.id), m = mi_(o.month);
    if (BOMB_TYPES_.indexOf(o.type) < 0 || !(o.amount > 0) || m < m0 || m > m1 || have.has(ref) || dismissed.has(ref)) return;
    const paid = db.all_('entries').filter(e => bombPaidBy_(o, e))[0];
    if (paid) { db.update('entries', paid.id, Object.assign({ source_ref: ref }, bombEventFill_(db, o, paid))); have.set(ref, paid); return; }   // paid already (early, or added by hand)
    const row = bombFields_(db, o);
    row.status = 'pending'; row.source = 'oneoff'; row.source_ref = ref;
    db.insert('entries', row);
    made += 1;
  });
  // a Bomb that went off (its row confirmed, or a payment added for it) is done with (owner, 2026-12-21): it goes. The
  // payment stays in Activity as it is; its source_ref still says it paid a Bomb, so it is never counted as day-to-day.
  // Not before the Bomb has reached the family's sheet (a negative id is this phone's own, not yet synced): the payment's
  // source_ref would then point at an id Google never had, and lose its tie to the Bomb.
  have.forEach((e, ref) => {
    const id = Number(ref.slice(4));
    if (e.status === 'done' && id > 0 && items.has(id) && db.get('planned_items', id)) db.remove('planned_items', id);
  });
  return made;
}

// ---- google/server/ledger.js
// google/server/ledger.js — every entry, plus pending rows made from recurring items and Bombs (ledger-due.js).
// GET /api/ledger?from&to · POST / PUT / DELETE /api/ledger[/<id>] · POST .../confirm · POST /api/ledger/recurring/<id>/sync

const LEDGER_NEEDS_CATEGORY_ = ['income', 'expense', 'savings', 'loan'];
const LEDGER_DISMISSED_ = 'ledger_dismissed';   // settings key: source_refs the user deleted, never made again
const DISMISSED_MAX_ = 20000;                    // characters: the list is one Sheet cell (db.js CELL_MAX_)
/** The list kept short enough for its cell: refs of repeats and Bombs that are gone (gone: = true) go first, then the oldest. */
function dismissedTrim_(db, list, gone) {
  let out = Array.isArray(list) ? list.slice() : [];
  if (gone) {
    const rec = new Set(db.all_('recurring').map(r => String(r.id))), one = new Set(db.all_('planned_items').map(o => String(o.id)));
    out = out.filter(x => { const s = String(x), m = /^rec:(-?\d+):/.exec(s), b = /^one:(-?\d+)$/.exec(s); return m ? rec.has(m[1]) : b ? one.has(b[1]) : true; });
  }
  while (out.length && JSON.stringify(out).length > DISMISSED_MAX_) out = out.slice(Math.ceil(out.length / 10));
  return out;
}

function ledgerRoutes_() {
  return [
    ['GET', /^\/api\/ledger$/, ledgerList_, [], true],          // writes: makes pending recurring rows
    ['GET', /^\/api\/ledger\/ahead$/, ledgerAhead_],               // read only: next months' rows, not saved
    ['POST', /^\/api\/ledger$/, ledgerCreate_],
    ['PUT', /^\/api\/ledger\/(-?\d+)$/, ledgerUpdate_, ['id']],
    ['DELETE', /^\/api\/ledger\/(-?\d+)$/, ledgerDelete_, ['id']],
    ['POST', /^\/api\/ledger\/(-?\d+)\/confirm$/, ledgerConfirm_, ['id']],
    ['POST', /^\/api\/ledger\/recurring\/(-?\d+)\/sync$/, recurringSync_, ['id']],
  ];
}

function ledgerLookups_(db) {
  const m = t => {
    const x = new Map();
    db.all_(t).forEach(r => x.set(r.id, r));
    return x;
  };
  // refunds (p94): what came back on each purchase, and the purchase each refund names
  const back = new Map(), byId = new Map();
  db.all_('entries').forEach(e => {
    byId.set(e.id, e);
    if (e.refund_of && e.amount < 0) {
      const b = back.get(e.refund_of) || { sum: 0, last: '' };
      b.sum += -e.amount; if (String(e.date) > b.last) b.last = String(e.date);
      back.set(e.refund_of, b);
    }
  });
  return { categories: m('categories'), people: m('people'), accounts: m('accounts'), loans: m('loans'),
    savings: m('savings_places'), events: m('events'), cards: m('debit_cards'), back, entries: byId };
}

/** An entry with the names the SQL joins add (category, person, account, account_kind, to_account, loan, savings). */
function ledgerRow_(e, lk) {
  const o = Object.assign({}, e);
  const get = (map, id) => (id === null || id === undefined ? null : map.get(id) || null);
  const nm = r => (r ? r.name : null);
  const acc = get(lk.accounts, e.account_id);
  o.category = nm(get(lk.categories, e.category_id));
  o.person = nm(get(lk.people, e.person_id));
  o.account = nm(acc);
  o.account_kind = acc ? acc.kind : null;
  o.to_account = nm(get(lk.accounts, e.to_account_id));
  o.loan = nm(get(lk.loans, e.loan_id));
  o.savings = nm(get(lk.savings, e.savings_id));
  o.for_person = nm(get(lk.people, e.for_id));
  o.event = nm(get(lk.events, e.event_id));
  const dc = lk.cards ? get(lk.cards, e.card_id) : null;
  o.card = dc ? dc.last4 : null;                                         // p104: the debit card's last 4
  // a purchase: how much came back on it, and when last; a refund: the purchase it came back on
  const b = lk.back && e.amount > 0 ? lk.back.get(e.id) : null;
  o.refunded = b ? pyRound_(b.sum, 2) : 0;
  o.refunded_last = b ? b.last : null;
  const p = lk.entries && e.amount < 0 && e.refund_of ? lk.entries.get(e.refund_of) : null;
  o.refund_for = p ? { id: p.id, date: p.date, amount: p.amount, name: (p.description || '').trim() || nm(get(lk.categories, p.category_id)) || 'Purchase',
    account_id: p.account_id, refunded: pyRound_((lk.back.get(p.id) || { sum: 0 }).sum, 2) } : null;
  return o;
}

function ledgerGetEntry_(db, id) {
  const e = db.get('entries', id);
  if (!e) throw ApiError_('That row no longer exists');
  return ledgerRow_(e, ledgerLookups_(db));
}

function ledgerExists_(db, table, rid, what) {
  if (rid && !db.get(table, rid)) throw ApiError_('That ' + what + ' no longer exists');
  return rid;
}

/** Validate an entry. For an update, `old` is the saved row and body holds only the changed fields. */
function ledgerClean_(db, body, old) {
  const e = Object.assign({}, old || {});
  ['date', 'type', 'category_id', 'description', 'amount', 'person_id', 'method', 'account_id', 'to_account_id',
    'loan_id', 'loan_part', 'savings_id', 'note', 'for_id', 'event_id', 'refund_of', 'split', 'card_id'].forEach(k => { if (has_(body, k)) e[k] = body[k]; });
  const out = {
    date: iso_(e.date, 'date'),
    type: pyTruthy_(e.type) ? choice_(e.type, TYPES_, 'type') : null,
    description: (pyTruthy_(e.description) ? pyStr_(e.description) : '').trim(),
    amount: pyRound_(num_(e.amount, 0.0, 'amount'), 2),
    note: (pyTruthy_(e.note) ? pyStr_(e.note) : '').trim(),
  };
  if (!out.type) throw ApiError_('Type is required');
  const typ = out.type;
  // a refund (p94) is a spend with a minus amount: it comes off its category, and the money goes back into the account.
  // Money taken out of a savings place is a savings entry with a minus amount: back into the account, never income.
  if (out.amount === 0 || (out.amount < 0 && typ !== 'expense' && typ !== 'savings')) throw ApiError_('Amount must be more than zero');
  out.refund_of = null;
  if (out.amount < 0 && typ === 'expense') {
    const pid = refId_(e.refund_of), p = pid ? db.get('entries', pid) : null;
    if (pid && (!p || p.type !== 'expense' || !(p.amount > 0) || (old && old.id === pid))) throw ApiError_('That purchase no longer exists');
    if (p) {
      const others = db.all_('entries').filter(x => x.refund_of === p.id && x.amount < 0 && (!old || x.id !== old.id)).reduce((s, x) => s - x.amount, 0);
      const left = pyRound_(p.amount - others, 2);
      if (-out.amount > left + 0.005) throw ApiError_('That is more than what is left of the purchase (' + (left > 0 ? '₹' + left : 'nothing') + ' left)');
      out.refund_of = p.id;
    }
  }

  out.category_id = ledgerExists_(db, 'categories', refId_(e.category_id), 'category');
  if (typ === 'loan' && !out.category_id) {   // money given back to family or friends: its own "Pay back" category (made if needed)
    const fl = db.get('loans', refId_(e.loan_id));
    if (fl && fl.kind === 'family') {
      out.category_id = categoryIdFor_(db, 'Pay back', 'loan');
    }
  }
  if (LEDGER_NEEDS_CATEGORY_.indexOf(typ) >= 0 && !out.category_id) throw ApiError_('Category is required');
  if (out.category_id) {
    const cat = db.get('categories', out.category_id);
    if (cat.type !== typ) {
      // the type was changed: move to the same-named category of the new type (made if needed)
      out.category_id = categoryIdFor_(db, cat.name, typ);
    }
  }

  out.person_id = ledgerExists_(db, 'people', refId_(e.person_id), 'person');
  // who the money was spent on (expenses only): a person, or empty = the family as a whole
  out.for_id = typ === 'expense' ? ledgerExists_(db, 'people', refId_(e.for_id), 'person') : null;
  // p99: a shared trip's split, as JSON (only kept when it reads); a settle-up (a transfer) is linked to its trip too
  out.split = '';
  if (pyTruthy_(e.split)) { const s = pyStr_(e.split).trim(); try { if (s.length <= 4000 && JSON.parse(s) && typeof JSON.parse(s) === 'object') out.split = s; } catch (x) { /* not kept */ } }
  const settle = typ === 'transfer' && /"set"/.test(out.split);
  if (!out.refund_of && out.amount > 0) out.refund_of = splitsLink_(db, e, out, old);   // several paid (splits.js): our share still owed, linked to its spend
  out.event_id = typ === 'expense' || settle ? ledgerExists_(db, 'events', refId_(e.event_id), 'event') : null;
  out.method = pyTruthy_(e.method) ? choice_(e.method, METHODS_, 'paid via') : '';
  out.account_id = ledgerExists_(db, 'accounts', refId_(e.account_id), 'account');
  // p104: paid with a debit card: the money leaves (or comes back to) that card's own account, always. No account yet:
  // the card's. Another account or another way of paying picked since: it was not that card, so it is let go. A card on
  // a credit card (an add-on, an old number) works the same way, paid by credit card.
  out.card_id = null;
  const cid = isBlank_(e.card_id) ? 0 : Number(e.card_id);
  const card = Number.isInteger(cid) && cid ? db.get('debit_cards', cid) : null;
  const way = card && (db.get('accounts', card.account_id) || {}).kind === 'card' ? 'Credit card' : 'Debit card';
  if (card && (!out.method || out.method === way)) {
    if (!out.account_id) out.account_id = card.account_id;
    if (out.account_id === card.account_id) { out.card_id = card.id; if (!out.method && typ !== 'transfer') out.method = way; }
  }
  if (out.method === 'Credit card') {
    if (!out.account_id) throw ApiError_('Pick which credit card');
    if (db.get('accounts', out.account_id).kind !== 'card') throw ApiError_("Paid via credit card needs a card in 'Account / card'");
  }

  out.to_account_id = null;
  if (typ === 'transfer') {
    out.to_account_id = ledgerExists_(db, 'accounts', refId_(e.to_account_id), 'account');
    if (settle) { if (!out.account_id && !out.to_account_id) throw ApiError_('Pick the account'); }
    else {
      if (!out.account_id) throw ApiError_('Pick the account the money leaves from');
      if (!out.to_account_id) throw ApiError_("'To account' is required for a transfer");
    }
    if (out.to_account_id === out.account_id) throw ApiError_("'To account' must be different from the account it leaves");
  }

  // loan / savings: required, except when an existing row's type was just changed (the cell opens to fill in next)
  const typeChanged = !!old && has_(body, 'type') && body.type !== old.type;
  out.loan_id = null;
  out.loan_part = '';
  out.savings_id = null;
  if (typ === 'loan') {
    out.loan_id = ledgerExists_(db, 'loans', refId_(e.loan_id), 'loan');
    if (!out.loan_id) {
      const act = db.all_('loans').filter(l => l.active === 1);
      if (act.length === 1) out.loan_id = act[0].id;
      else if (!typeChanged) throw ApiError_('Pick which loan this payment is for');
    }
    out.loan_part = choice_(pyTruthy_(e.loan_part) ? e.loan_part : 'emi', LOAN_PARTS_, 'part');
  }
  if (typ === 'savings') {
    out.savings_id = ledgerExists_(db, 'savings_places', refId_(e.savings_id), 'savings place');
    if (!out.savings_id) {
      const act = db.all_('savings_places').filter(p => p.active === 1);
      if (act.length === 1) out.savings_id = act[0].id;
      else if (!typeChanged) throw ApiError_(out.amount < 0 ? 'Pick which savings place the money came out of' : 'Pick which savings place the money went into');
    }
    if (out.amount < 0 && !out.savings_id) throw ApiError_('Pick which savings place the money came out of');
  }
  return out;
}

// --- handlers
/** GET /api/ledger/ahead?from&to -> {entries}: what will be due in months after this one (ledger-due.js dueAhead_),
 *  shaped like /api/ledger's rows (no id). Nothing is saved. */
function ledgerAhead_(ctx) {
  const r = dateRange_(ctx.q), lk = ledgerLookups_(ctx.db);
  return { entries: dueAhead_(ctx.db, r[0], r[1]).map(e => ledgerRow_(e, lk)) };
}

const LATE_MONTHS_ = 2;   // how many months back an unpaid row still shows in Due
function ledgerList_(ctx) {
  const db = ctx.db;
  const r = dateRange_(ctx.q), frm = r[0], to = r[1];
  const made = makeRecurring_(db, frm, to) + makeBombs_(db, frm, to);
  const lk = ledgerLookups_(db);
  // newest day first; in a day, the newest first. A row not synced yet has a temporary minus id: it is the newest, so it
  // stays on top instead of dropping to the bottom until Google gives it its id
  const age = e => (Number(e.id) < 0 ? 1e15 - Number(e.id) : Number(e.id));
  const entries = db.all_('entries').filter(e => e.date >= frm && e.date <= to)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : age(b) - age(a)))
    .map(e => ledgerRow_(e, lk));
  const tot = {};
  TYPES_.forEach(t => { tot[t] = 0.0; });
  let pending = 0;
  entries.forEach(e => {
    if (e.status === 'done') tot[e.type] += e.amount;
    else pending += 1;
  });
  const totals = { income: tot.income, expense: tot.expense, savings: tot.savings, loan: tot.loan,
    transfer: tot.transfer, net: tot.income - tot.expense - tot.savings - tot.loan, pending };
  Object.keys(totals).forEach(k => { totals[k] = pyRound_(totals[k], 2); });
  const t = today_();
  const asOf = to < t ? to : t;
  // Bombs whose row was deleted ("not this month"): Home leaves them out of what is still to come
  const skipped = dismissedList_(db).filter(r => /^one:/.test(String(r)));
  // rows of the last months still not marked paid (a bill due on the 30th is still due on the 1st): the Due list has them
  // until they are marked paid or deleted (audit RD-07, 2026-12-23). Only with this month: a past month shows its own
  const first = t.slice(0, 7) + '-01', back = ms_(mi_(t) - LATE_MONTHS_) + '-01';
  const late = frm <= t && t <= to ? db.all_('entries').filter(e => e.status === 'pending' && e.date >= back && e.date < (frm < first ? frm : first))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id)).map(e => ledgerRow_(e, lk)) : [];
  return { from: frm, to, late, entries, totals, balances: balances_(db, asOf), balances_as_of: asOf, made, bills: cardBills_(db), skipped };
}

function ledgerCreate_(ctx) {
  const db = ctx.db;
  const data = ledgerClean_(db, ctx.body);
  data.status = 'done';
  data.source = ctx.body && /^(sms|mail|both)$/.test(ctx.body.source) ? String(ctx.body.source) : 'manual';   // read from a bank text (app 2.1), a bank email or both, and confirmed
  // the payment for a Bomb still waiting to be confirmed: this entry is that payment, so the waiting row goes (no double)
  const items = new Map(); db.rows('planned_items').forEach(o => items.set(o.id, o));
  const wait = db.all_('entries').filter(e => {
    const m = /^one:(-?\d+)$/.exec(e.source_ref || ''), o = m && items.get(Number(m[1]));
    return e.status === 'pending' && o && bombPaidBy_(o, Object.assign({}, data, { source_ref: '' }));
  }).sort((a, b) => Math.abs(Date.parse(a.date) - Date.parse(data.date)) - Math.abs(Date.parse(b.date) - Date.parse(data.date)))[0];
  if (wait) { data.source_ref = wait.source_ref; Object.assign(data, bombEventFill_(db, items.get(Number(wait.source_ref.slice(4))), data)); db.remove('entries', wait.id); }
  // the same for a row waiting in Due from Recurring (rent, a SIP, an EMI): this payment is it (ledger-due.js recPaidBy_)
  if (!wait && isBlank_(data.source_ref)) {
    const w = recWaitingFor_(db, data);
    if (w) { data.source_ref = w.source_ref; if (isBlank_(data.description)) data.description = w.description || ''; db.remove('entries', w.id); }   // and its Note: 'Car loan EMI 18/60'
  }
  const nid = db.insert('entries', data);
  rowRefuse_(db, 'entries', null, db.get('entries', nid), true);   // rowcheck.js: the same checks sync and restore use
  return { row: ledgerGetEntry_(db, nid) };
}

function ledgerUpdate_(ctx) {
  const id = Number(ctx.groups.id);
  const old = ledgerGetEntry_(ctx.db, id), was = ctx.db.get('entries', id);
  // the bank told of this payment a second time, the other way (a text and an email): only its mark changes, nothing else is looked at
  if (ctx.body && ctx.body.source === 'both' && Object.keys(ctx.body).length === 1) {
    if (/^(sms|mail)$/.test(was.source)) ctx.db.update('entries', id, { source: 'both' });
    return { row: ledgerGetEntry_(ctx.db, id) };
  }
  ctx.db.update('entries', id, ledgerClean_(ctx.db, ctx.body, old));
  const now = ctx.db.get('entries', id);
  rowRefuse_(ctx.db, 'entries', was, now, true);
  // a payment that took a Recurring row and is now something else (a part-payment, another loan or kind): it lets the row
  // go, and the row waits in Due again (audit RD-02)
  if (now.status === 'done' && /^rec:/.test(now.source_ref || '') && (now.type !== was.type ||
    (now.type === 'loan' && (Number(now.loan_id) !== Number(was.loan_id) || !loanRegular_(now.loan_part))) ||
    (now.type === 'savings' && Number(now.savings_id) !== Number(was.savings_id)))) ctx.db.update('entries', id, { source_ref: '' });
  return { row: ledgerGetEntry_(ctx.db, id) };
}

function ledgerDelete_(ctx) {
  const db = ctx.db, id = Number(ctx.groups.id);
  ledgerDeleteRow_(db, ledgerGetEntry_(db, id));
  return { deleted: true };
}
/* deletes entry e (here and from another phone's sync): a repeat or Bomb row is never made again; refunds let go */
function ledgerDeleteRow_(db, e) {
  const id = e.id;
  // a recent payment that had taken a Recurring row: the row waits in Due again (the bill is still there; audit RD-02).
  // A waiting row deleted ("not this month"), or an old payment, is never made again.
  const free = e.status === 'done' && /^rec:/.test(e.source_ref || '') && recDays_(e.date, today_()) >= -45;
  if (e.source_ref && !free) {
    const dis = dismissedList_(db);
    if (dis.indexOf(e.source_ref) < 0) db.setSetting(LEDGER_DISMISSED_, dismissedTrim_(db, dis, true).concat([e.source_ref]));
  }
  db.remove('entries', id);
  // a purchase that had refunds: they stay (the money did come back), no longer linked to it; the others' part of a
  // shared-trip spend (p99) goes with it
  db.all_('entries').filter(x => x.refund_of === id).forEach(x => { if (/"k":"o"/.test(x.split || '')) db.remove('entries', x.id); else db.update('entries', x.id, { refund_of: null }); });
}

function ledgerConfirm_(ctx) {
  const db = ctx.db, id = Number(ctx.groups.id), body = ctx.body;
  const old = ledgerGetEntry_(db, id);
  if (old.status !== 'pending') throw ApiError_('This row is already confirmed');
  const patch = {};
  ['amount', 'date', 'account_id', 'method'].forEach(k => { if (!isBlank_(body[k])) patch[k] = body[k]; });
  // paid or received before its planned day: the money moved today, so it is posted today (a date given is kept)
  if (isBlank_(body.date) && String(old.date || '') > today_()) patch.date = today_();
  const data = ledgerClean_(db, patch, old);
  data.status = 'done';
  if (/^(sms|mail|both)$/.test(body.source)) data.source = String(body.source);      // a bank text or email said it was paid: its mark in Activity, on every phone
  db.update('entries', id, data);
  return { row: ledgerGetEntry_(db, id) };
}

// ---- google/server/limits.js
// google/server/limits.js — the free limits of the Ahead items (Gold, Dec 2026), in one place.
// A family without Gold may make a few of each Ahead item (LIMITS_.items); Bank messages and everything else stay free.
// The check runs wherever rows are made: on the phone (engine.js runs this code on its copy) and again when the change
// syncs (drive.js runs it on the family's Sheet), so a phone with older screens cannot get past it.
//   apiRoute_ (router.js)  -> limitsAfter_(db, handler): after a request's handler, before anything is saved
//   syncInsert_ (sync.js)  -> limitsBeforeInsert_(db, table, row): each new row a phone sends; a refused one is set aside
//   GET /api/limits        -> {on, gold, items: {id: {name, table, free, used, left}}}: what the screens show and ask
//                             (core/features.js, App.features)
// Only open items count: closing, ending, paying or deleting one frees its slot. Nothing already made is ever refused.
// LIMITS_.on stays false until Gold is public: until then nothing is refused, except for the app owner's own person
// (goldShown_, gold.js). Who has Gold, a person or the whole family, is worked out in gold.js from signed marks.

const LIMITS_ = {
  on: false,
  items: {
    events: { name: 'Events', one: 'event', table: 'events', free: 1 },
    bombs: { name: 'Bombs', one: 'Bomb', table: 'planned_items', free: 1 },
    loans: { name: 'Loans', one: 'loan', table: 'loans', free: 1 },
    savings: { name: 'Savings places', table: 'savings_places', free: 2 },
    recurring: { name: 'Recurring', table: 'recurring', free: 3 },
  },
};

function limitsRoutes_() {
  return [['GET', /^\/api\/limits$/, limitsRoute_]];
}

/** Does this row use one of the free slots? An EMI or SIP tied to a loan or a savings place is not a Recurring one. */
function limitCounts_(table, row) {
  if (table === 'recurring') return !(row && (row.loan_id || row.savings_id));
  return true;
}

function limitItemOf_(table) {
  const ids = Object.keys(LIMITS_.items);
  for (let i = 0; i < ids.length; i++) if (LIMITS_.items[ids[i]].table === table) return ids[i];
  return null;
}

/** Is this row still open? A closed loan, a finished or closed event, a paid Bomb, a closed savings place and a Recurring
 *  row that ended or was turned off free their slot. */
function limitOpen_(db, table, r) {
  if (r.active === 0) return false;
  const day = today_();
  if (table === 'loans') return !String(r.closed_on || '').trim();
  if (table === 'events') return ['done', 'ended'].indexOf(eventState_(r, day)) < 0;
  if (table === 'recurring') return !r.end_month || String(r.end_month).slice(0, 7) >= day.slice(0, 7);
  if (table === 'planned_items') { const ref = oneRef_(r.id); return !db.all_('entries').some(e => e.source_ref === ref && e.status === 'done'); }
  return true;
}

/** Does Gold cover the person asking (the whole family's, or their own Gold One)? */
function limitGold_(db) {
  return !!goldFor_(db, me_(db).person_id);
}
/** Are the free limits and Gold's locks on for the person asking? */
function limitsOn_(db) {
  return goldShown_(db, me_(db).person_id);
}

/** Is a module's switch {on, gold} on for this family? on false: off for everyone; gold true: only a Gold family gets
 *  it once Gold is switched on (LIMITS_.on). Used by auto budgets (budgets.js) and shared spends (splits.js). */
function featureOn_(f, db) {
  return f.on && (!f.gold || !limitsOn_(db) || limitGold_(db));
}

/** How many slots a family has used: every open row of that kind. */
function limitUsed_(db, id) {
  const it = LIMITS_.items[id];
  return db.all_(it.table).filter(r => limitCounts_(it.table, r) && limitOpen_(db, it.table, r)).length;
}

function limitsRoute_(ctx) {
  const db = ctx.db, on = limitsOn_(db), gold = limitGold_(db), items = {};
  Object.keys(LIMITS_.items).forEach(id => {
    const it = LIMITS_.items[id], used = limitUsed_(db, id);
    const free = on && !gold ? it.free : null;                 // null: no limit
    items[id] = { name: it.name, table: it.table, free, used, left: free === null ? null : Math.max(0, free - used) };
  });
  return { on, gold, items };
}

function limitError_(id) {
  const it = LIMITS_.items[id];
  return Object.assign(ApiError_('Free RuPeace has ' + it.free + ' ' + (it.free === 1 && it.one ? it.one : it.name.toLowerCase()) + '. Get Gold for more.'), { limit: id });
}

/** Before a phone's new row goes in (sync): refused when it would use one slot too many. */
function limitsBeforeInsert_(db, table, row) {
  const id = limitItemOf_(table);
  if (!id || !limitCounts_(table, row) || !limitsOn_(db) || limitGold_(db)) return;
  if (limitUsed_(db, id) + 1 > LIMITS_.items[id].free) throw limitError_(id);
}

/** After a request's handler ran, before db.commit(): refused when it made rows past the free slots. A restored backup
    or a reset is never refused (those bring back what the family had). */
function limitsAfter_(db, handler) {
  goldLeft_(db);                                                 // Gold goes with whoever pays for it (gold.js)
  if (!limitsOn_(db) || (typeof importAll_ === 'function' && handler === importAll_) || (typeof resetAll_ === 'function' && handler === resetAll_)
    || (typeof syncRoute_ === 'function' && handler === syncRoute_)) return;      // sync: one row at a time (limitsBeforeInsert_)
  Object.keys(LIMITS_.items).forEach(id => {
    const table = LIMITS_.items[id].table, t = db.cache && db.cache[table];
    if (!t || !t.dirty) return;
    const made = db.diff_(t).filter(c => !c.before && c.after && limitCounts_(table, c.after)).length;
    if (made && !limitGold_(db) && limitUsed_(db, id) > LIMITS_.items[id].free) throw limitError_(id);
  });
}

// ---- google/server/loan-math.js
// google/server/loan-math.js — one loan worked out month by month (class Loan_): EMIs, rate changes, stages,
// prepayments. Used by loans.js (summaries, schedules, the Next 12 months).

/** A loan plus everything the simulators need, read once. */
class Loan_ {
  constructor(db, l) {
    this.family = l.kind === 'family';
    if (this.family) l = familyAsLoan_(l);
    this.l = l;
    this.id = l.id;
    const t = today_();
    this.today = t;
    this.cur = mi_(t);
    const stages = orderBy_(db.all_('loan_stages').filter(s => s.loan_id === this.id), [['due_date'], ['id']]);
    this.rates = orderBy_(db.all_('loan_rates').filter(r => r.loan_id === this.id), [['from_date'], ['id']])
      .map(r => [mi_(r.from_date), r.rate, String(r.effect || '').trim() === 'emi']);
    this.emiResets = new Set(this.rates.filter(x => x[2]).map(x => x[0]));   // months a rate change sets a new EMI
    const startM = l.start_date ? mi_(l.start_date) : this.cur;
    this.planRel = new Map();
    this.actRel = new Map();
    this.pending = [];      // [[month, amount]] not released yet
    this.relDates = [];     // [[month, date, amount]] actually released
    if (l.disbursal === 'stages' && stages.length) {
      stages.forEach(s => {
        const d = s.released_date || s.due_date;
        mapAdd_(this.planRel, mi_(d), s.amount);
        if (s.released_date && s.released_date <= t) {
          mapAdd_(this.actRel, mi_(s.released_date), s.amount);
          this.relDates.push([mi_(s.released_date), s.released_date, s.amount]);
        } else {
          this.pending.push([mi_(d), s.amount]);
        }
      });
    } else {
      this.planRel.set(startM, l.principal);
      if (l.start_date && l.start_date <= t) {
        this.actRel.set(startM, l.principal);
        this.relDates.push([startM, l.start_date, l.principal]);
      } else {
        this.pending.push([startM, l.principal]);
      }
    }
    // closed (Close loan, "All paid, close it", Call it settled; core/phone-loan-close.js): nothing after that month, stages
    // not released never come, and what our count still has left that month is cleared (actual())
    const co = String(l.closed_on || '').trim();
    this.closedM = /^\d{4}-\d{2}/.test(co) && mi_(co) <= this.cur ? mi_(co) : null;
    if (this.closedM !== null) this.pending = [];
    if (l.emi_start) this.es = mi_(l.emi_start);
    else if (l.disbursal === 'stages' && stages.length) this.es = maxOf_([...this.planRel.keys()]) + 1;
    else this.es = startM + 1;
    this.first = this.planRel.size ? minOf_([...this.planRel.keys()]) : startM;
    // the first EMI comes after the money does: an EMI month in the release month (nothing owed yet) counts as the month
    // after (owner's test 2026-12-20: start 1 Jan, first EMI January showed a ₹0 EMI, a 35-day February and a raised EMI)
    this.es = Math.max(this.es, this.first + 1);
    this.emiDay = Math.max(1, Math.min(31, pyInt_(l.emi_day || 5)));
    // Repayment: 'emi' = interest + principal; 'interest' = interest only until interest_until, or for as long as it
    // runs (see the top of this file)
    this.repay = String(l.repay || 'emi').trim() || 'emi';
    this.ioUntil = String(l.interest_until || '').trim();
    this.ioEnd = null;
    this.payMonthly = Number(l.pay_monthly || 0) || 0;
    this.bulletEnd = null;
    if (this.repay === 'bullet') {               // the principal with the last interest; no EMIs at all
      this.bulletEnd = this.ioUntil ? mi_(this.ioUntil) : this.first + (pyInt_(l.tenure_months || 0) || 12);
      this.es = this.bulletEnd + LOAN_HORIZON_ + 1;
    } else if (this.repay === 'interest') {
      if (this.ioUntil) {
        this.es = Math.max(this.es, mi_(this.ioUntil) + 1);
      } else {
        this.ioEnd = Math.max(this.cur + 12, this.first + (pyInt_(l.tenure_months || 0) || 12));
        if (this.family && this.payMonthly > 0) this.ioEnd = Math.max(this.ioEnd, this.cur + Math.ceil((Number(l.principal) || 0) / this.payMonthly) + 1);
        this.es = this.ioEnd + LOAN_HORIZON_ + 1;
      }
    }
    // the first payment: only the days from the start date to the first payment day (a loan released in one go)
    this.brokenM = null; this.brokenDays = 0;
    if (l.disbursal !== 'stages' && l.start_date && !String(l.track_from || '').trim()) {
      const fm = startM + 1, due = this.dueDate(fm);
      const days = Math.round((Date.parse(due + 'T00:00:00Z') - Date.parse(l.start_date.slice(0, 10) + 'T00:00:00Z')) / 864e5);
      // only a first period shorter than a month (released after the EMI day). A longer one (released before the EMI day)
      // is a whole month here: the bank takes those few days' interest on their own when it releases the loan
      if (days > 0 && days < daysIn_(Math.floor(startM / 12), (startM % 12) + 1)) { this.brokenM = fm; this.brokenDays = days; }
    }
    // Tracking: a loan already running before the app (see the top of this file)
    this.trackFrom = String(l.track_from || '').trim();
    this.trackBalance = Number(l.track_balance || 0.0);
    if (this.trackFrom) {
      const tm = mi_(this.trackFrom);
      this.walkStart = this.family || Number(this.trackFrom.slice(8, 10)) <= this.emiDay ? tm : tm + 1;
      this.walkRel = new Map();
      this.relDates.forEach(x => {
        if (x[1] > this.trackFrom) mapAdd_(this.walkRel, Math.max(x[0], this.walkStart), x[2]);
      });
    } else {
      this.walkStart = null;
      this.walkRel = new Map(this.actRel);
    }
    // payments: month -> {part: amount}; only those the walk can see (on/after track_from)
    this.entries = orderBy_(db.all_('entries').filter(e => e.type === 'loan' && e.loan_id === this.id && e.status === 'done'),
      [['date'], ['id']]).map(e => ({ date: e.date, amount: e.amount, loan_part: e.loan_part }));
    this.pays = new Map();
    this.entries.forEach(e => {
      const m = mi_(e.date);
      if (this.trackFrom && (e.date < this.trackFrom || m < this.walkStart)) return;
      const part = LOAN_PARTS_.indexOf(e.loan_part) >= 0 ? e.loan_part : 'emi';
      if (!this.pays.has(m)) this.pays.set(m, zeroPays_());
      this.pays.get(m)[part] += e.amount;
    });
    this.emiAmt = null;   // filled by plan(): the first EMI
    this.emiNow = null;   // filled by actual(): the EMI in force this month (a rate change may have set a new one)
    // the loan's Recurring EMI (ledger-due.js loanRecOf_): what the family really pays each month. The projection (chart,
    // next payment, loan-free month, Next 12 months) uses it, not the EMI worked out here (owner, 2026-12-20). A loan
    // from family paying each month: the same, as what is paid each month.
    // (a gold loan's 'emi' row is its last payment, the principal with the interest: never an EMI for the projection)
    this.recEmi = this.repay === 'bullet' ? null : loanRecOf_(db, this.id);
    // an interest-only bank loan: what its Recurring interest row pays each month; more than the interest goes to the
    // principal in the projection (the bank's plan stays interest only). Owner 2026-12-21: ₹6,000 a month on a gold loan
    this.recPay = !this.family && this.repay !== 'emi' ? loanRecOf_(db, this.id, 'pre_emi') : null;
    if (this.family && this.recEmi !== null && this.payMonthly > 0) this.payMonthly = this.recEmi;
  }

  /** Interest for month m: a whole month, or the first payment's days only */
  interestAt(m, opening, r) { return m === this.brokenM ? opening * r * this.brokenDays / 36500 : opening * r / 1200; }

  /** What an interest-only month asks: the interest, or what you pay each month (more goes to the principal), or at the
   *  end of a 'bullet' loan everything left */
  ioPay(m, opening, interest) {
    if (this.bulletEnd !== null && m >= this.bulletEnd) return opening + interest;
    if (this.repay !== 'emi' && this.payMonthly > interest && opening > 0.5) return Math.min(this.payMonthly, opening + interest);
    return interest;
  }

  /** The new EMI that repays `opening` by the last EMI month (null: no change), after a rate change that keeps the months, or
   *  the month after a stage is released once the EMIs have begun (rel = released the month before): the bank raises the
   *  EMI with each release (audit H-1, 2026-12-23). An EMI typed on the loan stays as typed. */
  emiReset(m, opening, r, rel) {
    const tenure = pyInt_(this.l.tenure_months || 0);
    const step = rel > 0.5 && m > this.es && this.l.disbursal === 'stages' && !this.l.emi_amount && !this.family;
    if (!(this.emiResets.has(m) || step) || m < this.es || tenure <= 0 || opening <= 0.5) return null;
    return emi_(opening, r, Math.max(1, this.es + tenure - m));
  }

  /** The EMI projected from a month the bank sets a new one: a family paying more than the bank asks (its Recurring
   *  amount) goes on paying that, unless the new EMI is higher still (audit RP-5); one within 1% of it is the bank's own */
  payAfterReset(reset) {
    const p = this.payRec; if (!p) return reset;
    if (p.rec > p.bank * 1.01 + 1) return Math.max(p.rec, reset);
    return Math.abs(p.rec - reset) <= reset * 0.01 ? p.rec : reset;
  }

  rateAt(m) {
    let r = this.l.rate;
    this.rates.forEach(x => { if (x[0] <= m) r = x[1]; });
    return r;
  }

  plannedPrepay(m) {
    if (m < this.es || !this.l.prepay_amount) return 0.0;
    const p = this.l.prepay_plan;
    if (p === 'fixed_monthly') return this.l.prepay_amount;
    if (p === 'surplus_quarterly' && LOAN_QUARTER_ENDS_.indexOf(m % 12) >= 0) return this.l.prepay_amount;
    return 0.0;
  }

  /** Month these rows repay the loan in (null: an interest-only loan still owed at the end). */
  closeMonth(rows) {
    if (!rows.length) return null;
    if (this.ioEnd !== null && rows[rows.length - 1].closing > 0.5) return null;
    return rows[rows.length - 1].m;
  }

  dueDate(m) {
    const y = Math.floor(m / 12), mo = (m % 12) + 1;
    return ms_(m) + '-' + pad_(Math.min(this.emiDay, daysIn_(y, mo)), 2);
  }

  /** The last EMI of the tenure (or later) takes the few rupees an EMI rounded to the rupee leaves (up to 1% of it, at
   *  least ₹1), as the bank's last instalment does: in the projection (audit F-3) and in what was really paid (a loan
   *  paid with rounded EMIs ends at ₹0, not ₹0.51, so it shows paid off). */
  lastRupees(m, left, emi) {
    const tenure = pyInt_(this.l.tenure_months || 0);
    return tenure > 0 && m >= this.es + tenure - 1 && left > 0 && left <= Math.max(1.0, (emi || 0) * 0.01);
  }

  /** Month by month from `start` with opening balance `bal` until the loan is closed (or `until`). */
  simulate(start, bal, releases, prepayFn, emiAmt, until) {
    if (emiAmt === undefined) emiAmt = null;
    if (until === undefined) until = null;
    const out = [];
    const lastRel = maxOf_([...releases].filter(x => x[1] > 0).map(x => x[0]), start);
    const tenure = pyInt_(this.l.tenure_months || 0);
    let m = start, firstEmi = emiAmt;
    while (m <= start + LOAN_HORIZON_) {
      const rel = mapGet_(releases, m, 0.0);
      const r = this.rateAt(m);
      const opening = bal;
      const interest = this.interestAt(m, opening, r);
      let kind, pay;
      if (m < this.es) {
        kind = this.bulletEnd !== null && m >= this.bulletEnd ? 'emi' : 'pre_emi';
        pay = this.ioPay(m, opening, interest);
      } else {
        kind = 'emi';
        if (emiAmt === null) firstEmi = emiAmt = this.l.emi_amount || emi_(opening || pySum_([...releases.values()]), r, tenure);
        const reset = this.emiReset(m, opening, r, mapGet_(releases, m - 1, 0.0) || (m === start ? mapGet_(this.walkRel, m - 1, 0.0) : 0.0));
        if (reset !== null) emiAmt = this.payAfterReset(reset);
        if (opening > 0.5 && emiAmt <= interest + 0.5) {   // rate rose so far the EMI no longer covers interest
          emiAmt = emi_(opening, r, Math.max(12, tenure - (m - this.es)));
        }
        pay = Math.min(emiAmt, opening + interest);
        // the last EMI of the tenure takes the few rupees an EMI rounded to the rupee leaves (under 1% of it), as the bank's
        // last instalment does: no ₹10 payment a month later, no loan-free a month late (audit F-3, 2026-12-21)
        const left = opening + interest - pay;
        if (left > 0.5 && this.lastRupees(m, left, emiAmt)) pay = opening + interest;
      }
      const after = opening + interest - pay;
      // money released this month is owed before a part-payment the same month comes off it (audit RP-7, 2026-12-21)
      const pp = Math.min(prepayFn(m), Math.max(0.0, after + rel));
      bal = Math.max(0.0, after + rel - pp);
      out.push({ month: ms_(m), m, kind, released: rel, rate: r, opening, interest, payment: pay, prepay: pp,
        principal: pay - interest + pp, closing: bal });
      if (until !== null && m >= until) break;
      if (until === null && this.ioEnd !== null && m >= this.ioEnd) break;
      if (bal <= 0.5 && m >= lastRel && (out[out.length - 1].payment > 0 || pp > 0 || m >= this.es)) break;
      m += 1;
    }
    if (emiAmt !== null) this.emiAmt = this.emiAmt !== null ? this.emiAmt : firstEmi !== null ? firstEmi : emiAmt;   // the first EMI
    return out;
  }

  /** The bank's plan: planned releases, pre-EMI, EMI. The family's own prepay plan is not in it (audit RP-13, 2026-12-23):
   *  it is theirs to change, and the projection has it. */
  plan() {
    const rows = this.simulate(this.first, 0.0, this.planRel, () => 0.0);
    // the EMI the plan is at when a loan already running is first counted (raised by then with each stage released)
    if (this.walkStart !== null && this.walkStart > this.es) { const w = rows.filter(x => x.m === this.walkStart && x.closing > 0.5)[0]; this.emiWalk = w && this.l.disbursal === 'stages' ? w.payment : null; }
    if (this.emiAmt === null) {   // loan closed before EMI started (odd setup) — still report an EMI
      this.emiAmt = this.l.emi_amount || emi_(pySum_([...this.planRel.values()]), this.rateAt(this.es),
        pyInt_(this.l.tenure_months || 0));
    }
    return rows;
  }

  /** Walk the real balance up to this month. Returns [rows, projStart, projBal].
   *  noExtra: the same months as if nothing above the EMI had been paid (no prepayments, no more than the EMI),
   *  for "interest saved by pre-payments"; missed and short months stay as they were. */
  actual(noExtra) {
    const out = [];
    let first, bal, releasedBefore;
    if (this.walkStart !== null) {
      first = this.walkStart;
      bal = releasedBefore = this.trackBalance;
      if (first > this.cur) return [out, this.cur + 1, bal];
    } else {
      const months = [...this.walkRel.keys(), ...this.pays.keys()];
      if (!months.length) return [out, Math.max(this.cur, this.first), 0.0];   // a loan starting later: nothing before it
      first = Math.min(minOf_(months), this.first);
      bal = releasedBefore = 0.0;
    }
    let emi = this.emiWalk || this.emiAmt || 0.0;   // the EMI in force; a rate change with effect 'emi' sets a new one
    const tol = x => Math.max(10.0, x * 0.03);   // bank's daily-interest bills never match ours to the rupee
    let projStart = this.cur + 1, projBal = null;
    const day = Number(this.today.slice(8, 10));
    const cm = noExtra ? null : this.closedM;   // the replay with nothing extra paid runs on past the closing
    const last = cm !== null ? Math.min(this.cur, cm) : this.cur;
    for (let m = first; m <= last; m++) {
      const rel = mapGet_(this.walkRel, m, 0.0);
      const p = this.pays.get(m) || zeroPays_();
      let regular = p.emi + p.pre_emi, prepay = p.prepay;
      const charges = p.charges;
      const r = this.rateAt(m);
      const opening = bal;
      const interest = this.interestAt(m, opening, r);
      const reset = this.emiReset(m, opening, r, mapGet_(this.walkRel, m - 1, 0.0));
      if (reset !== null) emi = reset;
      const emiAmt = emi;
      let expected = m < this.es ? this.ioPay(m, opening, interest) : Math.min(emiAmt, opening + interest);
      if (expected < 1) expected = 0.0;
      if (noExtra) { prepay = 0.0; regular = Math.min(regular, expected); }
      let status = '';
      if (m === this.cur && regular === 0 && expected > 0 && m !== cm) {
        // this month, not paid yet: don't book it; the projection starts here
        status = day <= this.emiDay ? 'due' : 'overdue';
        out.push({ m, month: ms_(m), released: rel, opening, interest: 0.0, expected, paid: 0.0, prepaid: prepay,
          charges, closing: null, status });
        projStart = m;
        projBal = opening;
        projBal = Math.max(0.0, opening + rel - prepay);   // released this month, less a prepayment made this month (RP-7)
        break;
      }
      const pre = m < this.es;
      if (expected === 0 && regular === 0) status = prepay > 0 ? 'early' : '';
      else if (regular === 0) status = 'missed';
      else if (regular < expected - (pre ? expected * 0.5 : tol(expected))) status = 'short';
      // more than due counts as extra in interest-only / pre-EMI months too: the part above the interest already goes to the
      // principal below, so it must also count as a pre-payment for 'Saved by prepaying' (owner's gold loan, 2026-12-20)
      else if (prepay > 0 || regular > expected + tol(expected)) status = 'early';
      else status = 'paid';
      if (opening <= 0.5 && rel === 0 && regular === 0 && prepay === 0 && releasedBefore > 0) status = 'closed';
      // the release first, then what was paid comes off it (RP-7: a part-payment in the month of a release was lost)
      if (pre && regular > 0) bal = Math.max(0.0, opening + rel - Math.max(0.0, regular - interest) - prepay);   // interest first, more to the principal
      else bal = Math.max(0.0, opening + rel + interest - regular - prepay);
      if (!pre && regular > 0 && this.lastRupees(m, bal, emiAmt)) bal = 0.0;
      // the month it was closed: paid above what was owed = closing interest and charges (close_extra, not principal);
      // still owed by our count = cleared (the bank's closure figure was lower, or family let the rest go)
      let closeExtra = 0.0, cleared = 0.0;
      if (m === cm) {
        const owed = pre && regular > 0 ? Math.max(0.0, opening + rel - Math.max(0.0, regular - interest)) : Math.max(0.0, opening + rel + interest - regular);
        if (prepay > owed + 0.5) { closeExtra = prepay - owed; prepay = owed; }
        cleared = bal > 0.5 ? bal : 0.0;
        bal = 0.0;
        if (!status || status === 'missed') status = 'closed';
      }
      releasedBefore += rel;
      out.push({ m, month: ms_(m), released: rel, opening, interest, expected, paid: regular, prepaid: prepay,
        charges: charges + closeExtra, closing: bal, status, close_extra: closeExtra, cleared });
    }
    if (projBal === null) projBal = bal;
    this.emiNow = emi;
    return [out, projStart, projBal];
  }

  pendingReleases(start) {
    const rel = new Map();
    this.pending.forEach(x => mapAdd_(rel, Math.max(x[0], start), x[1]));
    return rel;
  }

  projection(start, bal, withPlanPrepay, extra, extraFrom, extraOnce, until) {
    if (withPlanPrepay === undefined) withPlanPrepay = true;
    extra = extra || 0.0;
    if (extraFrom === undefined) extraFrom = null;
    if (until === undefined) until = null;
    const ef = Math.max(extraFrom !== null ? extraFrom : start, start);
    const fn = m => {
      let v = withPlanPrepay ? this.plannedPrepay(m) : 0.0;
      if (extra && (extraOnce ? m === ef : m >= ef)) v += extra;
      return v;
    };
    if (bal <= 0.5 && !this.pending.length) return [];
    const emi = this.recEmi !== null && !this.family ? this.recEmi : this.emiNow !== null ? this.emiNow : this.emiAmt;
    const pm = this.payMonthly;
    if (this.recPay !== null) this.payMonthly = this.recPay;
    this.payRec = this.recEmi !== null && !this.family ? { rec: this.recEmi, bank: (this.emiNow !== null && this.emiNow > 0 ? this.emiNow : this.emiAmt) || 0.0 } : null;
    try { return this.simulate(start, bal, this.pendingReleases(start), fn, emi, until); } finally { this.payMonthly = pm; this.payRec = null; }
  }
}

// ---- google/server/loans.js
// google/server/loans.js — loans, inquiry only. The plan comes from Settings (loans, loan_stages, loan_rates); the actual
// comes from done ledger rows of type 'loan' (loan_id + loan_part emi / pre_emi / prepay / charges). Nothing here writes.
//
// Month rule (one simple rule for every loan): the payment made in month m covers the interest on the balance held during
// the month before, i.e. interest(m) = opening balance(m) x rate / 1200. Money released in month m earns interest from
// month m+1. Before the first EMI month you pay only that interest (pre-EMI); from then on a fixed EMI covers interest
// and principal. A rate change keeps the EMI and lets the number of months move (as most Indian banks do), or, when
// its effect is 'emi', sets a new EMI from that month so the loan still ends in its last EMI month. Tenure = number
// of EMIs from the first EMI month. A loan running before the app sets track_from + track_balance: the actual side
// starts from that balance on that date. Repayment 'interest' = interest only, until interest_until (then the EMI) or
// for as long as it runs (the schedule then shows the tenure, or at least the next 12 months). Repayment 'bullet' =
// interest only, and the principal left is paid with the last interest (interest_until, or the tenure): no EMIs. With
// pay_monthly ("I pay each month") an interest-only loan pays that much: above the interest goes to the principal.
// The first payment of a loan released in one go covers only the days from its start date to the first payment day.
// GET /api/loans?from&to · GET /api/loans/<id>/schedule?from&to&extra&extra_from&extra_once

const LOAN_HORIZON_ = 720;               // never simulate more than 60 years
const LOAN_QUARTER_ENDS_ = [2, 5, 8, 11]; // Mar, Jun, Sep, Dec (month index % 12)

function loansRoutes_() {
  return [
    ['GET', /^\/api\/loans$/, apiLoans_],
    ['GET', /^\/api\/loans\/(-?\d+)\/schedule$/, apiSchedule_, ['id']],
  ];
}

function zeroPays_() {
  return { emi: 0.0, pre_emi: 0.0, prepay: 0.0, charges: 0.0 };
}

/** Money borrowed from family or friends, as the loan the simulators know: no interest, released on the day it was
 *  borrowed; 'whenever' = owed with nothing due (never missed), 'monthly' = pay_monthly on the payment day until it is
 *  given back, 'by_date' = everything left in the back_by month. given_before (given back before the app) starts the
 *  walk from what was still owed on the day it was borrowed. */
function familyAsLoan_(l) {
  const gb = l.give_back || 'whenever', given = Math.max(0.0, Number(l.given_before) || 0.0);
  const byDate = gb === 'by_date' && String(l.back_by || '').trim();
  return Object.assign({}, l, {
    rate: 0.0, tenure_months: 0, emi_start: '', emi_amount: 0.0, disbursal: 'full', prepay_plan: 'none', prepay_amount: 0.0,
    repay: byDate ? 'bullet' : 'interest', interest_until: byDate ? String(l.back_by).trim() : '',
    pay_monthly: gb === 'monthly' ? Number(l.pay_monthly) || 0.0 : 0.0, emi_day: gb === 'monthly' ? (l.emi_day || 1) : 31,
    track_from: given > 0 ? l.start_date : '', track_balance: given > 0 ? Math.max(0.0, (Number(l.principal) || 0.0) - given) : 0.0,
  });
}

// ---------------------------------------------------------------- per-loan summary
function loanAnalyse_(db, l, frm, to) {
  const L = new Loan_(db, l);
  const plan = L.plan();
  const a = L.actual(), act = a[0], ps = a[1], pb = a[2];
  const proj = L.projection(ps, pb);
  const projNone = L.projection(ps, pb, false);
  const released = pySum_([...L.actRel.values()]);
  const pays = [...L.pays.values()];
  // closed (L.closedM): paid above what was owed that month is closing interest and charges; what our count still had
  // left is cleared (family: let go, not given back)
  const closeExtra = pySum_(act.map(r => r.close_extra || 0.0)), cleared = pySum_(act.map(r => r.cleared || 0.0));
  const paidRegular = pySum_(pays.map(p => p.emi + p.pre_emi));
  const paidPrepay = pySum_(pays.map(p => p.prepay)) - closeExtra;
  const paidCharges = pySum_(pays.map(p => p.charges)) + closeExtra;
  const outstanding = pb;
  const principalPaid = Math.max(0.0, released - outstanding - (L.family ? cleared : 0.0));
  // interest = what was paid (since tracking) minus the principal it repaid (since tracking)
  const walkPrincipal = (L.trackFrom ? L.trackBalance : 0.0) + pySum_([...L.walkRel.values()]) - outstanding - cleared;
  const interestPaid = Math.max(0.0, paidRegular + paidPrepay - walkPrincipal);
  const futureInterest = pySum_(proj.map(r => r.interest));
  // interest really paid: each month's interest up to what was paid that month. A missed or short month's interest is
  // added to what is owed (the bank still charges it, so it stays in the bank's total) but it is not paid (regression 2026-12-20:
  // an education loan with no payments showed its unpaid interest as paid)
  const interestPaidReal = pySum_(act.filter(r => r.closing !== null).map(r => Math.min(r.interest, r.paid + r.prepaid)));
  // interest before the app tracked this loan: as per the plan (nothing real to go on)
  const interestBefore = L.walkStart !== null ? pySum_(plan.filter(r => r.m < L.walkStart).map(r => r.interest)) : 0.0;
  // interest saved by pre-payments: the same months replayed with nothing above the EMI, then the same future
  let savedPrepaid = 0.0;
  if (act.some(x => x.prepaid > 0.5 || x.status === 'early')) {
    const emiKeep = L.emiNow;
    const c = L.actual(true), projCf = L.projection(c[1], c[2]);
    L.emiNow = emiKeep;
    const sumI = rows => pySum_(rows.map(r => r.interest || 0));
    savedPrepaid = Math.max(0.0, (sumI(c[0]) + sumI(projCf)) - (sumI(act) + futureInterest));
  }
  const nxt = proj.filter(r => r.payment > 0.5)[0] || null;
  const planClose = L.closeMonth(plan);
  let projClose;
  if (proj.length) projClose = L.closeMonth(proj);
  else if (act.length) projClose = maxOf_(act.filter(x => x.paid || x.prepaid || x.released).map(x => x.m), act[act.length - 1].m);
  else projClose = planClose;
  const missed = act.filter(x => x.status === 'missed' || x.status === 'overdue').length;
  const status = L.closedM !== null || (!proj.length && released > 0) ? 'closed'
    : released === 0 && !L.pays.size ? 'not started' : ps < L.es ? (L.repay !== 'emi' ? 'interest only' : 'pre-EMI') : 'EMI';
  let inRange = 0.0;
  if (frm && to) inRange = pySum_(L.entries.filter(e => frm <= e.date && e.date <= to).map(e => e.amount));
  const s = {
    id: l.id, name: l.name, kind: l.kind, lender: l.lender, borrower_id: l.borrower_id,
    active: l.active, disbursal: l.disbursal, prepay_plan: l.prepay_plan, prepay_amount: l.prepay_amount,
    principal: l.principal, released: r2_(released), rate_now: L.rateAt(L.cur), emi: r2_(L.recEmi !== null && !L.family ? L.recEmi : L.emiNow !== null && L.emiNow > 0 ? L.emiNow : L.emiAmt),
    emi_calc: r2_(L.emiNow !== null && L.emiNow > 0 ? L.emiNow : L.emiAmt), rec_emi: L.recEmi,
    emi_start: L.ioEnd !== null || L.bulletEnd !== null ? null : ms_(L.es), first_due: ms_(L.first + 1), emi_calculated: !l.emi_amount, tenure_months: l.tenure_months,
    status, repay: L.repay, interest_until: L.ioUntil, pay_monthly: r2_(L.payMonthly), bullet_end: L.bulletEnd !== null ? ms_(L.bulletEnd) : null, track_from: L.trackFrom, track_balance: r2_(L.trackBalance),
    paid_range: r2_(inRange), paid_total: r2_(paidRegular + paidPrepay + paidCharges),
    paid_prepay: r2_(paidPrepay), paid_charges: r2_(paidCharges),
    principal_paid: r2_(principalPaid), interest_paid: r2_(interestPaid),
    outstanding: r2_(outstanding),
    next_due: nxt ? { date: L.dueDate(nxt.m), amount: r2_(nxt.payment), kind: nxt.kind, prepay: r2_(nxt.prepay) } : null,
    missed,
    loan_free: projClose !== null ? ms_(projClose) : null,
    loan_free_plan: planClose !== null ? ms_(planClose) : null,
    months_ahead: planClose !== null && projClose !== null ? planClose - projClose : 0,
    interest_total: r2_(interestPaid + futureInterest),
    interest_plan: r2_(pySum_(plan.map(r => r.interest))),
    // the loan card's three figures: the bank's whole interest as it stands, what is paid so far, what pre-payments saved
    interest_before_tracking: r2_(interestBefore),
    interest_paid_to_date: r2_(interestBefore + Math.min(interestPaid, interestPaidReal)),
    interest_expected_total: r2_(interestBefore + interestPaid + futureInterest),
    interest_saved_prepaid: r2_(savedPrepaid),
    interest_saved_by_plan: r2_(pySum_(projNone.map(r => r.interest)) - futureInterest),
    loan_free_no_prepay: projNone.length ? (L.closeMonth(projNone) !== null ? ms_(L.closeMonth(projNone)) : null)
      : (projClose !== null ? ms_(projClose) : null),
    // what this loan takes out of a normal month now: the next regular payment if it falls this month or next
    this_month: r2_(nxt && nxt.m <= L.cur + 1 ? nxt.payment : 0.0),
    // closing (core/phone-loan-close.js): the day, what was paid that month on top of the EMI (prepayment + closing
    // interest and charges), the part of it above what was owed, what was cleared (family: let go), the last payment's
    // day, and how many EMIs (months, for a loan not on EMIs) before the plan's last one
    closed_on: L.closedM !== null ? String(l.closed_on).slice(0, 10) : '',
    paid_to_close: r2_(L.closedM !== null && L.pays.has(L.closedM) ? L.pays.get(L.closedM).prepay + L.pays.get(L.closedM).charges : 0.0),
    close_extra: r2_(closeExtra), cleared: r2_(cleared),
    last_paid: maxOf_(L.entries.filter(e => e.amount > 0).map(e => e.date), null),
    emis_early: L.closedM !== null && planClose !== null ? Math.max(0, planClose - L.closedM) : 0,
  };
  if (L.ioEnd !== null || L.bulletEnd !== null) s.emi = s.next_due ? s.next_due.amount : 0.0;   // interest only: the payment is the interest; a gold loan's last: principal + interest (audit G-2)
  // the loan page's "Paid and left" table, [loan, interest] per row (owner's design, 2026-12-20): the bank's plan (the
  // amount and the plan's interest), paid so far, and left to pay: the amount not yet repaid (any part not released yet
  // included) and the interest still to come. Unpaid interest added to what is owed counts once, as interest, not as loan.
  // In all = paid + left; saved = the plan's total - in all.
  s.paid_left = {
    plan: [r2_(Number(l.principal) || 0.0), s.interest_plan],
    paid: [s.principal_paid, s.interest_paid_to_date],
    left: L.closedM !== null ? [0.0, 0.0] : [r2_(Math.max(0.0, Math.max(Number(l.principal) || 0.0, released) - principalPaid)),
      r2_(Math.max(0.0, s.interest_expected_total - s.interest_paid_to_date))],
    charges: r2_(paidCharges),   // fees and closing charges paid: counted in In all (loan-chart.js)
  };
  if (L.family) {                        // borrowed from family or friends
    Object.assign(s, { status: released > 0 && outstanding <= 0.5 ? 'closed' : released > 0 ? 'owed' : 'not started',
      let_go: r2_(cleared), give_back: l.give_back || 'whenever', back_by: l.back_by || '', account_id: l.account_id || null,
      given_before: r2_(l.given_before || 0), given_back: r2_(principalPaid), start_date: l.start_date,
      emi: r2_(L.payMonthly), rate_now: 0, interest_total: 0, interest_plan: 0, interest_saved_by_plan: 0,
      interest_before_tracking: 0, interest_paid_to_date: 0, interest_expected_total: 0, interest_saved_prepaid: 0, paid_left: null });
    if (s.give_back === 'whenever') s.missed = 0;
  }
  return { L, plan, act, proj, s, ps, pb };
}

function loanWhatif_(L, ps, pb, proj, extra, extraFrom, extraOnce) {
  const alt = L.projection(ps, pb, true, extra, extraFrom, extraOnce);
  const baseClose = L.closeMonth(proj);
  const newClose = L.closeMonth(alt);
  const baseInt = pySum_(proj.map(r => r.interest));
  const newInt = pySum_(alt.map(r => r.interest));
  const ef = Math.max(extraFrom !== null ? extraFrom : ps, ps);
  return [alt, {
    extra, from: ms_(ef), once: !!extraOnce,
    loan_free_before: baseClose !== null ? ms_(baseClose) : null,
    loan_free_after: newClose !== null ? ms_(newClose) : null,
    months_sooner: baseClose !== null && newClose !== null ? baseClose - newClose : 0,
    interest_before: r2_(baseInt), interest_after: r2_(newInt), interest_saved: r2_(baseInt - newInt),
    extra_paid: r2_(pySum_(alt.map(r => r.prepay)) - pySum_(proj.map(r => r.prepay))),
  }];
}

function byMonth_(list) {
  const m = new Map();
  list.forEach(r => m.set(r.m, r));
  return m;
}

/** One row per month from the first release to closure: plan, actual (past), projection (future), what-if. */
function loanSchedule_(db, loanId, extraPrepay, extraFrom, extraOnce, frm, to) {
  const l = db.get('loans', loanId);
  if (!l) throw ApiError_('Loan not found');
  loanRecsReady_(db);                                           // loans from before: their Recurring rows first, so recs below is true
  const ef = extraFrom ? mi_(extraFrom) : null;
  const A = loanAnalyse_(db, l, frm, to);
  const L = A.L;
  let whatif = null, alt = [];
  if (extraPrepay) {
    const w = loanWhatif_(L, A.ps, A.pb, A.proj, Number(extraPrepay), ef, extraOnce);
    alt = w[0];
    whatif = w[1];
  }
  const P = byMonth_(A.plan), Ac = byMonth_(A.act), J = byMonth_(A.proj), W = byMonth_(alt);
  const all = [...P.keys(), ...Ac.keys(), ...J.keys(), ...W.keys()];
  let out = [];
  if (all.length) {
    const maxW = maxOf_([...W.keys()], null);
    for (let m = minOf_(all); m <= maxOf_(all); m++) {
      const p = P.get(m) || null, a = Ac.get(m) || null, j = J.get(m) || null, w = W.get(m) || null;
      let interest, balAct, projected;
      if (a && a.closing !== null) {
        interest = a.interest; balAct = a.closing; projected = false;
      } else if (j) {
        interest = j.interest; balAct = j.closing; projected = true;
      } else if (m > L.cur) {
        interest = 0.0; balAct = 0.0; projected = true;
      } else {
        interest = 0.0; balAct = a ? a.opening : null; projected = false;
        if (!a && L.trackFrom && m === mi_(L.trackFrom)) balAct = L.trackBalance;   // the balance entered for that day
      }
      let status = a ? a.status : '';
      if (!a && m < L.cur && p && p.payment > 0.5 && (L.actRel.size || L.pays.size)
        && (L.walkStart === null || m >= L.walkStart)) status = 'missed';
      const pj = p || j;
      out.push({
        month: ms_(m),
        kind: pj ? pj.kind : (m >= L.es ? 'emi' : 'pre_emi'),
        released: r2_(p ? p.released : 0.0),
        released_actual: r2_(mapGet_(L.actRel, m, 0.0)),
        rate: pj ? pj.rate : L.rateAt(m),
        plan_payment: r2_(p ? p.payment : 0.0),
        due: r2_(a ? a.expected : (j ? j.payment : 0.0)),
        paid: r2_(a ? a.paid : 0.0),
        plan_prepay: r2_(projected ? (j ? j.prepay : 0.0) : m < L.cur && p && p.closing > 0.5 ? L.plannedPrepay(m) : 0.0),   // the family's own prepay plan
        prepaid: r2_(a ? a.prepaid : 0.0),
        charges: r2_(a ? a.charges : 0.0),
        interest: r2_(interest),
        plan_balance: r2_(p ? p.closing : 0.0),
        actual_balance: balAct === null ? null : r2_(balAct),
        projected,
        proj_payment: r2_(j ? j.payment : 0.0),
        proj_prepay: r2_(j ? j.prepay : 0.0),
        whatif_balance: extraPrepay ? (w ? r2_(w.closing) : (m > (maxW === null ? m : maxW) ? 0.0 : null)) : null,
        status,
        past: m < L.cur, current: m === L.cur,
      });
    }
  }
  if (frm || to) {
    const fm = frm ? frm.slice(0, 7) : '0000-00';
    const tm = to ? to.slice(0, 7) : '9999-99';
    out = out.filter(r => fm <= r.month && r.month <= tm);
  }
  // pay_plan: what the loan works out to pay each month, each line with its Recurring row filled in (preset) for the loan
  // form's Next page (core/loan-pay.js); recs: the loan's Recurring rows as they are
  const last = loanLastPay_(db, l);
  return { loan: l, rows: out, summary: A.s, whatif, pay_plan: loanPayPlan_(db, l).map(p => Object.assign({}, p, { preset: loanRecRow_(db, l, p, last) })),
    recs: loanRecsOf_(db, l.id) };
}

/** What a loan asks each month from now on, worked out from the loan alone (its Recurring EMI left out), as the
 *  Recurring rows that pay it: [{name, loan_part, amount, day, start_month, end_month}]. A pre-EMI or interest-only
 *  stretch and the EMIs are a row each; end_month '' = no end yet (interest only for as long as it runs). Used by the
 *  loan form's Next page (a loan added or changed) and for loans from before the Recurring EMI (ledger-due.js). Not
 *  for family money given back whenever / by a date. A 'bullet' loan's last payment (the principal with the last
 *  interest) is a row of its own for that one month, so Due and Home's month end show it (audit RD-01, 2026-12-21). */
function loanPayPlan_(db, l) {
  const fam = l.kind === 'family';
  if (fam && (l.give_back || 'whenever') !== 'monthly') return [];
  const L = new Loan_(db, l);
  L.recEmi = null; L.recPay = null;                                // the worked-out figures, not what Recurring pays
  if (fam) L.payMonthly = Number(l.pay_monthly) || 0.0;
  L.plan();
  const a = L.actual(), proj = L.projection(a[1], a[2]);
  const out = [], rows = proj.filter(r => r.payment > 0.5 && (L.bulletEnd === null || r.m < L.bulletEnd));   // not a bullet's principal in one go
  let cur = null;
  rows.forEach((r, i) => {
    const part = fam || r.kind === 'emi' ? 'emi' : 'pre_emi';
    // EMIs: a new row when the EMI changes (a rate change that sets a new EMI); the loan's short last payment stays with
    // the row before it. Pre-EMI interest is one row at today's interest: it grows as stages are released, and marking a
    // stage released is a change to the loan, which asks to update it (owner, 2026-12-20)
    const same = cur && cur.loan_part === part && (part === 'pre_emi' || Math.abs(r.payment - cur.pays[0]) <= Math.max(1, cur.pays[0] * 0.01) || i === rows.length - 1);
    if (!same) { cur = { loan_part: part, pays: [], start: r.m, end: r.m }; out.push(cur); }
    cur.pays.push(r2_(r.payment)); cur.end = r.m;
  });
  const open = L.ioEnd !== null && !L.ioUntil && !fam;                      // interest only with no end date
  const fin = loanBulletLast_(db, l);
  return out.map(x => {
    const n = new Map(); x.pays.forEach(v => n.set(v, (n.get(v) || 0) + 1));
    // whole rupees, as banks charge it
    const amount = x.loan_part === 'pre_emi' ? x.pays[0] : [...n.entries()].sort((p, q) => q[1] - p[1] || q[0] - p[0])[0][0];   // today's interest; the usual EMI (not a short last one)
    const name = fam ? 'Pay back ' + l.name : x.loan_part === 'emi' ? l.name + ' EMI' : l.name + (L.repay !== 'emi' ? ' interest' : ' pre-EMI interest');
    return { name, loan_part: x.loan_part, amount: Math.round(amount), day: L.emiDay, start_month: ms_(x.start),
      end_month: open && x.loan_part === 'pre_emi' ? '' : ms_(x.end) };
  }).concat(fin ? [fin] : []);
}
/** A gold loan's last payment as a Recurring line: {name, loan_part 'emi', amount, day, start_month = end_month}, from the
 *  loan's own projection (what its Recurring interest row pays counts: paying more each month leaves less at the end).
 *  null for any other loan, or when it is paid already. */
function loanBulletLast_(db, l) {
  if (l.kind === 'family' || l.repay !== 'bullet') return null;
  const L = new Loan_(db, l);
  if (L.bulletEnd === null) return null;
  L.plan();
  const a = L.actual(), r = L.projection(a[1], a[2]).filter(x => x.m === L.bulletEnd && x.payment > 0.5)[0];
  if (!r) return null;
  return { name: l.name + ' principal + interest', loan_part: 'emi', last: true, amount: Math.round(r.payment), day: L.emiDay,
    start_month: ms_(L.bulletEnd), end_month: ms_(L.bulletEnd) };
}

/** Map loan_id -> [{month, payment, prepay, interest, outstanding, kind, released, paid}] for every active loan,
 *  from today's actual position to `untilMonth` or closure. For the Plan page. */
function loansProjection_(db, untilMonth, withPlanPrepay) {
  if (withPlanPrepay === undefined) withPlanPrepay = true;
  const until = untilMonth ? mi_(untilMonth) : null;
  const res = new Map();
  db.rows('loans').filter(l => l.active === 1).forEach(l => {
    const L = new Loan_(db, l);
    L.plan();
    const a = L.actual(), ps = a[1], pb = a[2];
    const proj = L.projection(ps, pb, withPlanPrepay, 0.0, null, false, until);
    const out = proj.filter(r => until === null || r.m <= until).map(r => ({
      month: r.month, payment: r2_(r.payment), prepay: r2_(r.prepay), interest: r2_(r.interest),
      outstanding: r2_(r.closing), kind: r.kind, released: r2_(r.released), paid: false }));
    if (proj.length && ps > L.cur) {
      // this month's payment is already in the ledger: still give a row so every loan starts at this month
      out.unshift({ month: ms_(L.cur), payment: 0.0, prepay: 0.0, interest: 0.0, outstanding: r2_(pb),
        kind: L.cur >= L.es ? 'emi' : 'pre_emi', released: 0.0, paid: true });
    }
    res.set(l.id, out);
  });
  return res;
}

// ---------------------------------------------------------------- API
function apiLoans_(ctx) {
  const db = ctx.db;
  const r = dateRange_(ctx.q), frm = r[0], to = r[1];
  const loans = [], free = [];
  let famOut = 0.0, famMonth = 0.0, famSaved = 0.0, borOut = 0.0, borN = 0;
  orderBy_(db.rows('loans'), [['active', true], ['id']]).forEach(l => {
    const s = loanAnalyse_(db, l, frm, to).s;
    loans.push(s);
    if (l.active) {
      famOut += s.outstanding;
      famMonth += s.this_month;
      if (s.status !== 'not started') famSaved += s.interest_saved_by_plan;   // a loan not taken yet has saved nothing (#28: ₹2 Cr on an unstarted home loan)
      if (l.kind === 'family' && s.outstanding > 0.5) { borOut += s.outstanding; borN += 1; }
      if (s.status !== 'closed' && s.loan_free) free.push(s.loan_free);
    }
  });
  const nexts = loans.filter(s => s.active && s.next_due)
    .map(s => Object.assign({}, s.next_due, { loan: s.name, loan_id: s.id }));
  nexts.sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
  return {
    from: frm, to, today: today_(),
    loans,
    family: { outstanding: r2_(famOut), monthly: r2_(famMonth), debt_free: free.length ? maxOf_(free) : null,
      interest_saved: r2_(famSaved), next: nexts.length ? nexts[0] : null,
      borrowed: r2_(borOut), borrowed_count: borN, banks: r2_(famOut - borOut) },
    pie: loans.filter(s => s.active && s.outstanding > 0.5).map(s => ({ label: s.name, value: s.outstanding })),
  };
}

function apiSchedule_(ctx) {
  const q = ctx.q;
  const frm = iso_(q.from, 'from', false) || null;
  const to = iso_(q.to, 'to', false) || null;
  const extra = num_(q.extra, 0.0, 'extra');
  if (extra < 0) throw ApiError_("Extra prepayment can't be negative");
  const ef = monthStr_(q.extra_from, 'extra_from', false) || null;
  const once = ['1', 'true', 'yes'].indexOf(q.extra_once) >= 0;
  return loanSchedule_(ctx.db, Number(ctx.groups.id), extra, ef, once, frm, to);
}

// ---- google/server/money.js
// google/server/money.js — how entries move money: entryEffect_, card bills and account balances, shared by
// the ledger, the plan and the projection.

// ---------------------------------------------------------------- money helpers shared by every module
/** The money a family can spend from: bank, cash and wallet; withCards: credit cards too (a balance owed is negative).
    The plan (plan.js) and the 12-month forecast (projection.js) both count it this way. */
const CASH_KINDS_ = ['bank', 'cash', 'wallet'];
function cashKind_(a, withCards) { return CASH_KINDS_.indexOf(a.kind) >= 0 || (!!withCards && a.kind === 'card'); }
/** accounts with their balance (balances_): what they hold together */
function cashTotal_(accts, withCards) { return pySum_(accts.filter(a => cashKind_(a, withCards)).map(a => a.balance)); }

/** Day-to-day money: the one rule for which done entries an average may count. Never an event's spend, never a Bomb's
    (its row, or a spend or income that paid one, even one never linked to it: a Bomb is never repeated), and with
    opts.recurring false never a recurring row's either (counted on its own). opts.type: 'expense' (default) or
    'income'. Auto budgets (budgets.js) and the 12-month forecast (projection.js) both average only these, so a change
    here changes both (owner, 2026-12-20). Returns a test for one entry. */
function dayToDayOf_(db, opts) {
  const type = (opts && opts.type) || 'expense', noRec = !!opts && opts.recurring === false;
  const bombs = db.rows('planned_items').filter(o => BOMB_TYPES_.indexOf(o.type) >= 0);
  return e => !!e && e.status === 'done' && e.type === type && !e.event_id && e.source !== 'oneoff' && !/^one:/.test(e.source_ref || '') &&
    !(noRec && (e.source === 'recurring' || /^rec:/.test(e.source_ref || ''))) && !bombs.some(o => bombPaidBy_(o, e));
}

/** How a done entry moves money: [[account_id, signed amount]]. Pending entries move nothing. */
function entryEffect_(e) {
  if ((e.status === undefined ? 'done' : e.status) !== 'done') return [];
  const a = e.amount;
  // a settle-up on a shared trip (p99): a transfer with one side outside the family (money from or to the others)
  if (e.type === 'transfer') return (e.account_id ? [[e.account_id, -a]] : []).concat(e.to_account_id ? [[e.to_account_id, a]] : []);
  if (!e.account_id) return [];
  if (e.type === 'income') return [[e.account_id, a]];
  return [[e.account_id, -a]];
}

/** Each credit card's latest bill: the statement on its statement day, due on its due day (the next one after the
 *  statement; or, for cards set up before due_day, statement + due_days), what the card owed that day, and what is
 *  left after what was paid to the card since. Cards with nothing owed on the statement have no bill. A card hidden
 *  (closed) while it still owed keeps its bill until it is paid: the bank still wants the money. */
function cardBills_(db, asOf) {
  const t = asOf || today_();
  const ymd = (y, m, d) => y + '-' + pad_(m, 2) + '-' + pad_(Math.min(d, daysIn_(y, m)), 2);
  const out = [];
  db.rows('accounts').filter(a => a.kind === 'card' && a.statement_day > 0 && (a.due_day > 0 || a.due_days > 0)).forEach(a => {
    let y = Number(t.slice(0, 4)), m = Number(t.slice(5, 7)), st = ymd(y, m, a.statement_day);
    if (st > t) { m -= 1; if (m < 1) { m = 12; y -= 1; } st = ymd(y, m, a.statement_day); }
    if (a.opening_date && a.opening_date > st) return;              // the app does not know what it owed then
    let due;
    if (a.due_day > 0) {
      let dy = Number(st.slice(0, 4)), dm = Number(st.slice(5, 7));
      due = ymd(dy, dm, a.due_day);
      if (due <= st) { dm += 1; if (dm > 12) { dm = 1; dy += 1; } due = ymd(dy, dm, a.due_day); }
    } else {
      due = new Date(Date.parse(st + 'T00:00:00Z') + a.due_days * 864e5).toISOString().slice(0, 10);
    }
    const b = balances_(db, st).filter(x => x.id === a.id)[0];
    const owed = b ? -b.balance : 0;
    if (owed <= 0.5) return;
    let paid = 0.0;
    db.all_('entries').filter(e => e.date > st && e.date <= t && e.status === 'done').forEach(e => {
      entryEffect_(e).forEach(x => { if (x[0] === a.id && x[1] > 0) paid += x[1]; });
    });
    const left = Math.max(0, owed - paid);
    out.push({ account_id: a.id, statement: st, due, amount: pyRound_(owed, 2), paid: pyRound_(paid, 2), left: pyRound_(left, 2),
      late: due < t && left > 0.5 });
  });
  return out;
}

/** Balance of every account on a date (default today): opening balance + done entries. */
function balances_(db, asOf) {
  asOf = asOf || today_();
  const accts = orderBy_(db.rows('accounts'), [['sort'], ['id']]);
  const bal = new Map();
  accts.forEach(a => bal.set(a.id, (a.opening_date || '') <= asOf ? a.opening_balance : 0.0));
  const byId = new Map(accts.map(a => [a.id, a]));
  // the opening balance is the balance on its opening date, so money that moved before that date is already in it
  const before = (id, date) => { const a = byId.get(id); return !!(a && a.opening_date && date < a.opening_date); };
  const es = db.all_('entries').filter(e => e.date <= asOf && e.status === 'done');
  orderBy_(es, [['date']]).forEach(e => {
    entryEffect_(e).forEach(x => { if (!before(x[0], e.date)) bal.set(x[0], mapGet_(bal, x[0], 0.0) + x[1]); });
  });
  // money borrowed from family or friends lands in the account it came into (not income); one borrowed before the
  // account's opening date is already in its opening balance
  db.all_('loans').forEach(l => {
    const a = l.kind === 'family' && l.account_id ? byId.get(l.account_id) : null;
    if (a && l.start_date && l.start_date <= asOf && (a.opening_date || '') <= l.start_date) bal.set(a.id, mapGet_(bal, a.id, 0.0) + (Number(l.principal) || 0));
  });
  accts.forEach(a => { a.balance = pyRound_(mapGet_(bal, a.id, 0.0), 2); });
  return accts;
}

// ---- google/server/options.js
// google/server/options.js — what the screens start from: who I am (me_), GET /api/options (the lists to pick
// from), debit cards, close-offs and reminders, and the family settings (GET / PUT /api/settings/<key>).

function pick_(rows, cols) {
  return rows.map(r => {
    const o = {};
    cols.forEach(c => { o[c] = r[c]; });
    return o;
  });
}

/** The signed-in Google account and the person whose email matches it (case-insensitive). */
function me_(db) {
  // Signed in with a PIN (auth.js): that person. Otherwise (tests, or a Google sign-in deployment): match the email.
  if (typeof AUTH_ !== 'undefined' && AUTH_.person) return { email: '', person_id: Number(AUTH_.person) };
  let email = '';
  try {
    email = String(Session.getActiveUser().getEmail() || '');
  } catch (e) {
    email = '';
  }
  const want = email.trim().toLowerCase();
  const p = want ? db.all_('people').filter(x => String(x.email || '').trim().toLowerCase() === want)[0] : null;
  return { email, person_id: p ? p.id : null };
}

/** The signed-in person's Google photo (#29): their own phone saves it, so everyone in the family sees it. Only a Google picture address. */
function mePhoto_(ctx) {
  const pid = ctx.me && ctx.me.person_id;
  if (!pid || !ctx.db.get('people', pid)) throw ApiError_('Sign in first');
  const ph = String((ctx.body || {}).photo || '').trim();
  if (ph && (ph.length > 600 || !/^https:\/\/[a-z0-9-]+\.(googleusercontent|ggpht|google)\.com\//i.test(ph))) throw ApiError_('Not a Google photo');
  ctx.db.update('people', Number(pid), { photo: ph });
  return { ok: true };
}

function options_(ctx) {
  const db = ctx.db;
  return {
    today: today_(),
    people: pick_(orderBy_(db.rows('people'), [['sort'], ['id']]), ['id', 'name', 'relation', 'earns', 'email', 'active', 'photo', 'invited', 'joined']),
    accounts: pick_(orderBy_(db.rows('accounts'), [['sort'], ['id']]),
      ['id', 'name', 'kind', 'provider', 'last4', 'owner_id', 'active', 'statement_day', 'due_days', 'due_day', 'closed_on']),
    categories: pick_(orderBy_(budgetedCats_(db), [['type'], ['sort'], ['name']]), ['id', 'name', 'type', 'budget', 'active']),   // budget: this month's, auto or typed in (budgets.js)
    debit_cards: debitCards_(db),
    loans: pick_(db.rows('loans'), ['id', 'name', 'kind', 'lender', 'active', 'closed_on']),
    savings: pick_(db.rows('savings_places'), ['id', 'name', 'kind', 'provider', 'active']),
    choices: setupChoices_(),
    marks: db.all_('entries').some(e => e.source === 'sms' || e.source === 'mail' || e.source === 'both'),   // a payment told by a bank text or a bank email: every row keeps the marks' place free (core/phone-source.js)
    emails: db.all_('entries').some(e => e.source === 'mail' || e.source === 'both'),   // a payment told by a bank email: both places show on a row's picture (core/phone-source.js)
    settings: Object.assign({ plan: db.getSetting('plan', {}), cats_ready: catsVer_(db) >= CATS_VER_, close_off: db.getSetting('close_off', null) }, setupDotted_(db)),
    me: ctx.me,
  };
}

/** p104: every debit card, with the day its last spend was on (used: '' when none) */
function debitCards_(db) {
  const used = new Map();
  db.all_('entries').forEach(e => { if (e.card_id && String(e.date || '') > (used.get(e.card_id) || '')) used.set(e.card_id, String(e.date)); });
  return orderBy_(db.rows('debit_cards'), [['old'], ['id']]).map(c => Object.assign({}, c, { used: used.get(c.id) || '' }));
}

/** settings.co: {account id: its close-off}; settings.nudges: reminders of the last 30 days (newest first) */
function setupDotted_(db) {
  const co = {}, cc = {}, nudges = [], cut = new Date(Date.now() - 30 * 864e5).toISOString();
  db.rows('settings').forEach(r => {
    const k = String(r.key || '');
    if (k.indexOf('co.') !== 0 && k.indexOf('cc.') !== 0 && k.indexOf('nudge.') !== 0) return;
    let v = null; try { v = JSON.parse(r.value); } catch (e) { return; }
    if (!v) return;
    if (k.indexOf('co.') === 0) co[k.slice(3)] = v;
    else if (k.indexOf('cc.') === 0) cc[k.slice(3)] = v;
    else if (String(v.at || '') >= cut) nudges.push(Object.assign({ id: k.slice(6) }, v));
  });
  nudges.sort((a, b) => (String(b.at) > String(a.at) ? 1 : -1));
  return { co, cc, nudges };
}

function settingsGet_(ctx) {
  if (!settingAllowed_(ctx.groups.key)) throw ApiError_('Unknown setting');
  return { key: ctx.groups.key, value: ctx.db.getSetting(ctx.groups.key) };
}

function settingsPut_(ctx) {
  if (!settingAllowed_(ctx.groups.key)) throw ApiError_('Unknown setting');
  ctx.db.setSetting(ctx.groups.key, has_(ctx.body, 'value') ? ctx.body.value : null);
  return { ok: true };
}

// ---- google/server/plan.js
// google/server/plan.js — month by month, plan next to actual and the cash left at each month end.
// GET /api/plan?from&to (default: this month + 23 = 24 months)

const PLAN_BUCKETS_ = ['income', 'spending', 'savings', 'loans'];
const PLAN_TYPE_BUCKET_ = { income: 'income', expense: 'spending', savings: 'savings', loan: 'loans' };
const PLAN_TYPE_ORDER_ = ['income', 'expense', 'savings', 'loan'];

function planRoutes_() {
  return [['GET', /^\/api\/plan$/, planRoute_]];
}

function planRange_(q) {
  const cur = mi_(today_());
  const frm = iso_(q.from, 'from', false) || monthStart_(cur);
  const to = iso_(q.to, 'to', false) || monthEnd_(cur + 23);
  if (to < frm) throw ApiError_("'To' is before 'From'");
  return [mi_(frm), mi_(to)];
}

function planDue_(r, m) {        // is a recurring row due in month index m? (one rule: ledger-due.js ledgerDue_)
  return ledgerDue_(r, m);
}

/** Map 'YYYY-MM' -> {payment, outstanding, loans: Map loan_id -> payment, paid: Set} from loans.js, or [null, why]. */
function planLoanProjection_(db, until) {
  let raw;
  try {
    raw = loansProjection_(db, until);
  } catch (e) {
    return [null, 'Loan projection could not be worked out (' + e.message + '); using Recurring rows of type Loan.'];
  }
  const out = new Map();
  raw.forEach((sched, lid) => {
    sched.forEach(r => {
      const k = String(r.month).slice(0, 7);
      if (!out.has(k)) out.set(k, { payment: 0.0, outstanding: 0.0, loans: new Map(), paid: new Set() });
      const mo = out.get(k);
      if (r.paid) mo.paid.add(lid);      // already paid this month: the plan takes the ledger's actual instead
      const pay = Number(r.payment || 0) + Number(r.prepay || 0);
      mo.payment += pay;
      mapAdd_(mo.loans, lid, pay);
      mo.outstanding += Number(r.outstanding || 0);
    });
  });
  return [out, ''];
}

function planKey_(kind, id) {
  return kind + ':' + (id === null || id === undefined ? 'None' : id);
}

function planRoute_(ctx) {
  const db = ctx.db;
  const rg = planRange_(ctx.q), m0 = rg[0], m1 = rg[1];
  const t = today_();
  const cur = mi_(t);
  const h1 = Math.max(m1, cur + 12);              // always project far enough for the "in 12 months" chip
  const months = [];
  for (let m = Math.min(m0, cur); m <= h1; m++) months.push(m);

  const cats = new Map(), places = new Map(), loans = new Map();
  budgetedCats_(db).forEach(c => cats.set(c.id, c));   // auto budgets as they are this month (budgets.js)
  db.rows('savings_places').forEach(p => places.set(p.id, p));
  db.rows('loans').forEach(x => loans.set(x.id, { id: x.id, name: x.name }));
  const recs = db.rows('recurring');
  const ones = db.rows('planned_items');
  // this month's rows made from them: their amount is what is planned now (it can be changed on the row); a row
  // that was deleted (and is not there) means not this month - as on Home and in the next 12 months
  const byRef = new Map(), dismissed = dismissedSet_(db);
  db.all_('entries').forEach(e => { if (e.source_ref) byRef.set(e.source_ref, e); });
  const fromRow = (ref, amount) => { const e = byRef.get(ref); return e ? e.amount : dismissed.has(ref) ? 0 : amount; };
  const budgetCat = new Set(), targetPlace = new Set();
  cats.forEach((c, cid) => { if (c.active && (c.budget || 0) > 0) budgetCat.add(cid); });
  places.forEach((p, pid) => { if (p.active && (p.monthly_target || 0) > 0) targetPlace.add(pid); });
  const lp = planLoanProjection_(db, ms_(h1)), proj = lp[0], loansNote = lp[1];
  const nameOr = (map, id, dflt) => (map.has(id) ? map.get(id).name : dflt);

  // ---- planned amount per line per month. key = 'kind:id'; kind: cat | place | loan | rec | loans | one
  const planned = new Map();   // key -> Map(m -> amount)
  const meta = new Map();      // key -> [label, type]
  const add = (kind, id, m, amount, label, typ) => {
    if (!amount) return;
    const key = planKey_(kind, id);
    if (!planned.has(key)) planned.set(key, new Map());
    const per = planned.get(key);
    mapAdd_(per, m, amount);
    if (!meta.has(key)) meta.set(key, [label, typ]);
  };

  months.forEach(m => {
    ones.forEach(o => {
      if (mi_(o.month) !== m || !has_(PLAN_TYPE_BUCKET_, o.type)) return;
      const amt = fromRow(oneRef_(o.id), o.amount);
      if (cats.has(o.category_id)) {      // joins that category's line, so it's compared with what you log there
        const c = cats.get(o.category_id);
        add('cat', o.category_id, m, amt, c.name, c.type);
      } else {
        add('one', o.id, m, amt, o.description || 'One-off', o.type);
      }
    });
    budgetCat.forEach(cid => {
      const c = cats.get(cid);
      if (PLAN_TYPE_ORDER_.indexOf(c.type) >= 0) add('cat', cid, m, c.budget, c.name, c.type);
    });
    targetPlace.forEach(pid => {
      const p = places.get(pid);
      if (!placeOpenIn_(p, m) || placeFromSalary_(p)) return;   // savings.js: closed that month, or cut from salary (EPF)
      add('place', pid, m, p.monthly_target, p.name, 'savings');
    });
    const mkey = ms_(m);
    if (proj !== null && proj.has(mkey)) {
      const pm = proj.get(mkey);
      if (pm.loans.size) {
        pm.loans.forEach((amt, lid) => add('loan', lid, m, amt, nameOr(loans, lid, 'Loan ' + lid), 'loan'));
        const rest = pm.payment - pySum_([...pm.loans.values()]);
        if (rest > 0.5) add('loans', 0, m, rest, 'Loans (other)', 'loan');
      } else {
        add('loans', 0, m, pm.payment, 'Loan payments', 'loan');
      }
    }
    recs.forEach(rec => {
      if (!has_(PLAN_TYPE_BUCKET_, rec.type) || !planDue_(rec, m)) return;
      const r = m === cur ? Object.assign({}, rec, { amount: fromRow(recRef_(rec.id, m), rec.amount) }) : rec;
      const typ = r.type;
      if (typ === 'loan') {
        if (proj !== null && proj.has(mkey)) return;    // the Loans projection already has it
        if (r.loan_id) add('loan', r.loan_id, m, r.amount, nameOr(loans, r.loan_id, r.name), 'loan');
        else add('rec', r.id, m, r.amount, r.name, 'loan');
      } else if (typ === 'savings') {
        const sid = r.savings_id;
        if (targetPlace.has(sid) || recPlaceShut_(places, r, m)) return;   // its target covers it, or the place is closed
        if (sid) add('place', sid, m, r.amount, nameOr(places, sid, r.name), 'savings');
        else if (budgetCat.has(r.category_id)) return;
        else add('rec', r.id, m, r.amount, r.name, 'savings');
      } else {
        const cid = r.category_id;
        if (budgetCat.has(cid)) return;                // the category's monthly plan already covers it
        if (cid && cats.has(cid)) add('cat', cid, m, r.amount, cats.get(cid).name, typ);
        else add('rec', r.id, m, r.amount, r.name, typ);
      }
    });
  });

  // ---- actual: done entries, months up to the end of the range (and this month)
  const aFrom = monthStart_(Math.min(m0, cur)), aTo = monthEnd_(Math.max(m1, cur));
  const actual = new Map();
  const doneRows = orderBy_(db.all_('entries').filter(e => e.status === 'done' && PLAN_TYPE_ORDER_.indexOf(e.type) >= 0
    && e.date >= aFrom && e.date <= aTo), [['date']]);
  doneRows.forEach(e => {
    const m = mi_(e.date);
    const typ = e.type;
    let kind, id, label;
    if (typ === 'savings') {
      const sid = e.savings_id;
      if (sid) { kind = 'place'; id = sid; } else if (budgetCat.has(e.category_id)) { kind = 'cat'; id = e.category_id; }
      else { kind = 'place'; id = null; }
      label = sid ? (places.has(sid) ? places.get(sid).name : null) : null;
    } else if (typ === 'loan') {
      const lid = e.loan_id;
      if (lid) { kind = 'loan'; id = lid; } else if (budgetCat.has(e.category_id)) { kind = 'cat'; id = e.category_id; }
      else { kind = 'loan'; id = null; }
      label = lid ? (loans.has(lid) ? loans.get(lid).name : null) : null;
    } else {
      kind = 'cat';
      id = e.category_id;
      label = cats.has(id) ? cats.get(id).name : null;
    }
    if (kind === 'cat' && cats.has(id)) label = cats.get(id).name;
    const key = planKey_(kind, id);
    if (!meta.has(key)) {
      meta.set(key, [label || ({ savings: 'Savings (no place)', loan: 'Loan payments (no loan)' }[typ] || '(no category)'), typ]);
    }
    if (!actual.has(key)) actual.set(key, new Map());
    const per = actual.get(key);
    mapAdd_(per, m, e.amount);
  });

  // a loan whose payment for this month is already done shows 0 in the projection: plan = what was paid
  const pmCur = proj !== null && proj.has(ms_(cur)) ? proj.get(ms_(cur)) : null;
  (pmCur ? [...pmCur.paid] : []).forEach(lid => {
    const per = actual.get(planKey_('loan', lid));
    const paid = per ? mapGet_(per, cur, 0.0) : 0.0;
    if (paid) add('loan', lid, cur, paid, nameOr(loans, lid, 'Loan ' + lid), 'loan');
  });

  const bucketSum = (src, m) => {
    const out = { income: 0.0, spending: 0.0, savings: 0.0, loans: 0.0 };
    src.forEach((per, key) => { out[PLAN_TYPE_BUCKET_[meta.get(key)[1]]] += mapGet_(per, m, 0.0); });
    return out;
  };

  // ---- cash
  const accts = balances_(db);
  const cashNow = cashTotal_(accts);                       // money.js
  const cardNow = pySum_(accts.filter(a => a.kind === 'card').map(a => a.balance));
  const cashAt = day => cashTotal_(balances_(db, day), true);

  const table = [];
  let cash = null;
  months.forEach(m => {
    const p = bucketSum(planned, m), a = bucketSum(actual, m);
    const pLeft = p.income - p.spending - p.savings - p.loans;
    const aLeft = a.income - a.spending - a.savings - a.loans;
    let when, left;
    if (m < cur) {
      when = 'past'; left = aLeft; cash = cashAt(monthEnd_(m));
    } else if (m === cur) {
      const rem = {};
      PLAN_BUCKETS_.forEach(b => { rem[b] = Math.max(0.0, p[b] - a[b]); });
      left = aLeft + rem.income - rem.spending - rem.savings - rem.loans;
      cash = cashAt(monthEnd_(m)) + rem.income - rem.spending - rem.savings - rem.loans;
      when = 'now';
    } else {
      when = 'future'; left = pLeft; cash = cash + pLeft;
    }
    const pm = proj !== null && proj.has(ms_(m)) ? proj.get(ms_(m)) : null;
    const row = { month: ms_(m), when, left_plan: pyRound_(pLeft, 2), left: pyRound_(left, 2), cash_end: pyRound_(cash, 2),
      loans_outstanding: pm ? pm.outstanding : null };
    PLAN_BUCKETS_.forEach(b => {
      row[b + '_plan'] = pyRound_(p[b], 2);
      row[b + '_actual'] = when === 'future' ? null : pyRound_(a[b], 2);
    });
    table.push(row);
  });

  const inRange = table.filter(r => m0 <= mi_(r.month) && mi_(r.month) <= m1);
  let ahead = inRange.filter(r => r.when !== 'past');
  if (!ahead.length) ahead = inRange;
  let low = null;
  ahead.forEach(r => { if (low === null || r.cash_end < low.cash_end) low = r; });
  const in12 = table.filter(r => mi_(r.month) === cur + 12)[0] || null;
  const over = inRange.filter(r => r.when !== 'future' && (r.spending_actual || 0) > r.spending_plan + 0.5).map(r => r.month);

  // ---- per line plan vs actual for the range
  const keys = [...planned.keys()];
  actual.forEach((v, k) => { if (!planned.has(k)) keys.push(k); });
  const sortKey = k => [PLAN_TYPE_ORDER_.indexOf(meta.get(k)[1]), String(meta.get(k)[0]).toLowerCase()];
  const ordered = keys.map((k, i) => [k, sortKey(k), i]).sort((x, y) => {
    if (x[1][0] !== y[1][0]) return x[1][0] - y[1][0];
    if (x[1][1] !== y[1][1]) return x[1][1] < y[1][1] ? -1 : 1;
    return x[2] - y[2];
  }).map(x => x[0]);
  const soFarEnd = Math.min(m1, cur);
  const lines = [];
  ordered.forEach(key => {
    const label = meta.get(key)[0], typ = meta.get(key)[1];
    const pl = planned.get(key) || new Map(), ac = actual.get(key) || new Map();
    const pv = [...pl];
    const planRange = pySum_(pv.filter(x => m0 <= x[0] && x[0] <= m1).map(x => x[1]));
    const planSoFar = pySum_(pv.filter(x => m0 <= x[0] && x[0] <= soFarEnd).map(x => x[1]));
    const act = pySum_([...ac].filter(x => m0 <= x[0] && x[0] <= m1).map(x => x[1]));
    if (!planRange && !act) return;
    lines.push({ key, label, type: typ, plan: pyRound_(planRange, 2), plan_so_far: pyRound_(planSoFar, 2),
      actual: pyRound_(act, 2), diff: pyRound_(act - planSoFar, 2),
      used_pct: planSoFar ? pyRound_(act / planSoFar * 100, 1) : null });
  });
  const pie = lines.filter(x => x.type === 'expense' && x.plan > 0).map(x => ({ label: x.label, value: x.plan }));

  return {
    from: monthStart_(m0), to: monthEnd_(m1), this_month: ms_(cur), today: t,
    cash_now: pyRound_(cashNow, 2), card_now: pyRound_(cardNow, 2), start_cash: pyRound_(cashNow + cardNow, 2),
    months: inRange, lines, pie,
    summary: { cash_in_12: in12 ? { month: in12.month, cash: in12.cash_end } : null,
      lowest: low ? { month: low.month, cash: low.cash_end } : null,
      over_months: over, over_count: over.length,
      has_loans: proj !== null, loans_note: loansNote },
  };
}

// ---- google/server/projection.js
// google/server/projection.js — the next 12 months, read-only: where the money in bank and cash is heading, worked out only
// from what is already in the app. Nothing here is a plan someone types; nothing here writes.
// GET /api/projection?months=12  (1 to 36 months after this one)
//
// Start: bank, cash and wallet balances today plus credit cards (a card balance owed is negative).
// Each month: + recurring income (salary …); + income with no recurring row, only when it came in at least 2 of the last
// 3 full months (a family with one whole month of use so far: that month), at its lowest of those months (a one-off,
// like a bonus, is never repeated); − day-to-day spending per
// expense category = what was spent per day over the days the family has really used RuPeace (from the day it began, at
// most the last 3 full months plus this month so far) × the days in that month, or that category's monthly plan when it
// has nothing spent and no recurring bill; fewer than 7 days: an early projection. Never in the day-to-day figure:
// recurring rows, Bombs (their row, or a spend that paid one) and event spends, each counted once on its own;
// − recurring bills;
// − loan payments from the loan schedules (EMI or interest only; nothing after a loan ends); − savings (each place's
// monthly target, plus recurring savings rows for other places); ± planned one-offs (goals) in their month; events
// not closed yet: what is left of their budget (spent beyond the budget: nothing more), until someone closes them.
// One logic for everyone, no switch (owner, 2026-12-20: review #8).
// This month counts only what has not happened yet (rows still to confirm, targets not met, spending below average).

function projectionRoutes_() {
  return [['GET', /^\/api\/projection$/, projectionRoute_]];
}

function projectionRoute_(ctx) {
  const db = ctx.db;
  const n = Math.max(1, Math.min(36, pyInt_(num_(ctx.q.months, 12, 'months'))));
  const today = today_(), cur = mi_(today), last = cur + n;
  const thisYm = ms_(cur);

  const cats = new Map(), places = new Map(), loans = new Map();
  budgetedCats_(db).forEach(c => cats.set(c.id, c));   // auto budgets as they are this month (budgets.js)
  db.rows('savings_places').forEach(p => places.set(p.id, p));
  db.rows('loans').forEach(l => loans.set(l.id, l));
  const recs = db.rows('recurring').filter(r => r.active);
  const ones = db.rows('planned_items');
  const entries = db.all_('entries');
  const dismissed = dismissedSet_(db);                 // ledger-due.js
  const byRef = new Map();
  entries.forEach(e => { if (e.source_ref) byRef.set(e.source_ref, e); });
  const catName = id => (cats.has(id) ? cats.get(id).name : 'Other');

  // ---- the day the family began: the first bank, cash or card account opened, or its first entry
  const cashKind = a => cashKind_(a, true);           // money.js
  const began = db.rows('accounts').filter(a => cashKind(a) && a.opening_date).map(a => String(a.opening_date).slice(0, 10))
    .concat(entries.filter(e => e.status === 'done' && e.date).map(e => String(e.date).slice(0, 10))).sort()[0] || null;
  // ---- what is counted on its own, never in the day-to-day figure: recurring rows, Bombs (their row, or a spend that
  // paid one, even one never linked to it) and event spends
  // the same rule as auto budgets (dayToDayOf_, money.js), with recurring rows left out too: they come in their own lines
  const daily = { expense: dayToDayOf_(db, { recurring: false }), income: dayToDayOf_(db, { type: 'income', recurring: false }) };
  const day = d => Math.round(Date.parse(String(d).slice(0, 10) + 'T00:00:00Z') / 864e5);
  // ---- day-to-day spending: per day, from the day the family began (at most the last 3 full months), up to today
  const winFrom = monthStart_(cur - 3);
  const from = began && began > winFrom ? (began > today ? today : began) : winFrom;
  const span = Math.max(1, day(today) - day(from) + 1);        // days of use, today included
  const early = span < 7;
  const sumBy = (type, pick) => {
    const out = new Map();
    entries.forEach(e => {
      if (!daily[type](e) || !pick(e)) return;
      const k = e.category_id || 0;
      out.set(k, mapGet_(out, k, 0.0) + e.amount);
    });
    return out;
  };
  const inWin = e => { const d = String(e.date).slice(0, 10); return d >= from && d <= today; };
  const spentWin = sumBy('expense', inWin);
  const now = { expense: sumBy('expense', e => mi_(e.date) === cur), income: sumBy('income', e => mi_(e.date) === cur) };
  const dim = m => daysIn_(Math.floor(m / 12), (m % 12) + 1);
  const recCats = { expense: new Set(), income: new Set() };
  recs.forEach(r => { if (recCats[r.type]) recCats[r.type].add(r.category_id || 0); });
  const spendNote = early ? 'Early projection based on ' + span + (span === 1 ? ' day' : ' days') : 'per day over ' + span + ' days';

  // per expense category: { perDay } from what was spent, or { monthly } from its plan when nothing was spent
  const spendCats = [];
  const cidsSpend = new Set(spentWin.keys());
  cats.forEach((c, cid) => { if (c.type === 'expense' && c.active && (c.budget || 0) > 0) cidsSpend.add(cid); });
  cidsSpend.forEach(cid => {
    const perDay = mapGet_(spentWin, cid, 0.0) / span, c = cats.get(cid);
    if (perDay * 30 > 0.5) spendCats.push({ id: cid, label: catName(cid), perDay, how: early ? 'early' : 'per day' });
    else if (c && (c.budget || 0) > 0 && !recCats.expense.has(cid)) spendCats.push({ id: cid, label: catName(cid), monthly: c.budget, how: 'monthly plan' });
  });
  const spendIn = (c, m) => (c.monthly !== undefined ? c.monthly : c.perDay * dim(m));
  // income with no recurring row: only what came in at least 2 of the last 3 full months, at its lowest month
  const incByMonth = new Map();          // cid -> Map(month -> total)
  entries.forEach(e => {
    if (!daily.income(e)) return;
    const m = mi_(e.date);
    if (m < cur - 3 || m > cur - 1) return;
    const k = e.category_id || 0;
    if (!incByMonth.has(k)) incByMonth.set(k, new Map());
    incByMonth.get(k).set(m, mapGet_(incByMonth.get(k), m, 0.0) + e.amount);
  });
  // a family with only one whole month of use so far (it began on the 1st of it, or before): that month is enough;
  // none yet: nothing is repeated (setup asks for regular money in as a recurring row)
  const fullMonths = [cur - 3, cur - 2, cur - 1].filter(m => !began || began <= monthStart_(m)).length;
  const need = Math.min(2, fullMonths);
  const incCats = [], incOnce = [];
  incByMonth.forEach((byM, cid) => {
    if (recCats.income.has(cid)) return;
    const v = [...byM.values()].filter(x => x > 0.5);
    if (need > 0 && v.length >= need) incCats.push({ id: cid, label: catName(cid), monthly: Math.min(...v), how: v.length === 1 ? 'as last month' : 'lowest of ' + v.length + ' months' });
    else if (v.length) incOnce.push({ label: catName(cid), amount: r2_(pySum_(v)) });
  });

  // ---- loans: the schedules from today's real position (projectionRoute_ never pays a loan twice: recurring rows
  // of type loan for a loan with a schedule are left out)
  let loanSched = new Map();
  try { loanSched = loansProjection_(db, ms_(last)); } catch (e) { loanSched = new Map(); }
  const loanEnds = new Map();           // month index -> [names]: the month of a loan's last payment
  loanSched.forEach((rows, lid) => {
    const paying = rows.filter(r => r.payment + r.prepay > 0.5);
    const lastRow = paying[paying.length - 1];
    if (lastRow && lastRow.outstanding <= 0.5) {
      const m = mi_(lastRow.month);
      if (!loanEnds.has(m)) loanEnds.set(m, []);
      loanEnds.get(m).push({ name: (loans.get(lid) || {}).name || 'A loan', amount: lastRow.payment, family: (loans.get(lid) || {}).kind === 'family' });
    }
  });

  // ---- a recurring row in month m: its amount, or null (already done this month, skipped, or not due)
  const recIn = (r, m) => {
    if (!planDue_(r, m)) return null;
    if (m === cur) {
      const ref = recRef_(r.id, cur), e = byRef.get(ref);
      if (e) return e.status === 'done' ? null : e.amount;   // this month's row (a row that is there was not deleted)
      return dismissed.has(ref) ? null : r.amount;
    }
    return r.amount;
  };
  const doneThisMonth = (type, pick) => pySum_(entries.filter(e => e.status === 'done' && e.type === type && mi_(e.date) === cur && pick(e)).map(e => e.amount));

  const evSpent = eventSpent_(db).spent;             // events.js: done spends only, never a settle-up transfer
  const evBombs = bombEventsAhead_(db);              // bomb-events.js: its Bombs count in their own months, out of its budget
  const evs = db.rows('events').map(ev => {
    if (ev.closed) return null;                                       // p100: closed by someone: nothing more to come
    // not closed yet, even after its end date: what is left of its budget still counts (owner, 2026-12-20); spent beyond
    // the budget: the spends are already in the balance, so nothing more
    const spent = mapGet_(evSpent, ev.id, 0.0);
    return { name: ev.name, m: Math.max(cur, mi_(ev.start_date)), left: eventHolds_(Math.max(0, (ev.budget || 0) - spent), evBombs.get(ev.id)) };
  }).filter(Boolean);
  const today0 = balances_(db), start = cashTotal_(today0, true);
  const cardDue = pySum_(today0.filter(a => a.kind === 'card' && a.balance < 0).map(a => -a.balance));   // already inside start; the screens say so
  const months = [];
  let cash = start;
  for (let m = cur; m <= last; m++) {
    const lines = [];        // {group, label, amount (signed), note}
    const add = (group, label, amount, note) => { if (Math.abs(amount) > 0.5) lines.push({ group, label, amount: r2_(amount), note: note || '' }); };
    const first = m === cur;
    // money in
    recs.filter(r => r.type === 'income').forEach(r => { const a = recIn(r, m); if (a) add('in', r.name, a, 'recurring'); });
    incCats.forEach(c => add('in', c.label, first ? Math.max(0, c.monthly - mapGet_(now.income, c.id, 0.0)) : c.monthly, c.how));
    // day-to-day spending
    let spend = 0.0;
    const spendParts = [];
    spendCats.forEach(c => {
      const v = first ? Math.max(0, spendIn(c, m) - mapGet_(now.expense, c.id, 0.0)) : spendIn(c, m);
      if (v > 0.5) { spend += v; spendParts.push({ label: c.label, amount: r2_(v), how: c.how }); }
    });
    if (spend > 0.5) lines.push({ group: 'spend', label: 'Day-to-day spending', amount: r2_(-spend), note: spendParts.every(p => p.how === 'monthly plan') ? 'monthly plan' : spendNote, parts: spendParts });
    // bills
    recs.filter(r => r.type === 'expense').forEach(r => { const a = recIn(r, m); if (a) add('bills', r.name, -a, 'recurring'); });
    // loans
    loanSched.forEach((rows, lid) => {
      const row = rows.filter(x => mi_(x.month) === m && !x.paid)[0];
      if (row) add('loans', (loans.get(lid) || {}).name || 'Loan', -(row.payment + row.prepay), (loans.get(lid) || {}).kind === 'family' ? 'pay back' : row.kind === 'pre_emi' ? 'interest' : 'EMI');
    });
    recs.filter(r => r.type === 'loan' && !(r.loan_id && loanSched.has(r.loan_id))).forEach(r => { const a = recIn(r, m); if (a) add('loans', r.name, -a, 'recurring'); });
    // savings
    places.forEach((p, pid) => {
      if (!p.active || !(p.monthly_target > 0)) return;
      if (!placeOpenIn_(p, m) || placeFromSalary_(p)) return;   // savings.js: closed that month, or cut from salary (EPF)
      const v = first ? Math.max(0, p.monthly_target - doneThisMonth('savings', e => e.savings_id === pid && e.amount > 0)) : p.monthly_target;
      add('savings', p.name, -v, 'monthly target');
    });
    recs.filter(r => r.type === 'savings' && !(r.savings_id && places.has(r.savings_id) && places.get(r.savings_id).monthly_target > 0))
      .forEach(r => { if (recPlaceShut_(places, r, m)) return; const a = recIn(r, m); if (a) add('savings', r.name, -a, 'recurring'); });
    // Bombs: until confirmed (their row to confirm, if made, holds the amount); events: what is left of the budget
    ones.filter(o => mi_(o.month) === m).forEach(o => {
      const ref = oneRef_(o.id), row = byRef.get(ref);
      if (row ? row.status === 'done' : dismissed.has(ref)) return;
      let v = row ? row.amount : o.amount;
      if (first && o.category_id && !row && BOMB_TYPES_.indexOf(o.type) < 0) v = Math.max(0, v - doneThisMonth(o.type, e => e.category_id === o.category_id));
      const label = o.description || catName(o.category_id);
      if (o.type === 'income') add('in', label, v, 'planned');
      else add(o.type === 'expense' ? 'goals' : o.type === 'loan' ? 'loans' : 'savings', label, -v, 'planned');
    });
    evs.forEach(ev => { if (ev.m === m && ev.left > 0.5) add('goals', ev.name, -ev.left, 'event budget'); });
    const total = pySum_(lines.map(l => l.amount));
    const startM = cash;
    cash = cash + total;
    const outNormal = -pySum_(lines.filter(l => l.amount < 0 && l.group !== 'goals').map(l => l.amount));
    const events = lines.filter(l => l.group === 'goals').map(l => ({ kind: 'goal', label: l.label, amount: -l.amount }));
    (loanEnds.get(m) || []).forEach(x => events.push({ kind: 'loan_end', label: x.name + (x.family ? ' all given back' : ' ends'), amount: x.amount }));
    months.push({ month: ms_(m), first, start: r2_(startM), end: r2_(cash), in: r2_(pySum_(lines.filter(l => l.amount > 0).map(l => l.amount))),
      out: r2_(-pySum_(lines.filter(l => l.amount < 0).map(l => l.amount))),
      status: cash < -0.5 ? 'short' : cash < outNormal * 0.5 ? 'tight' : 'ok', lines, events });
  }
  let lowest = null;
  months.forEach(x => { if (lowest === null || x.end < lowest.end) lowest = x; });
  const short = months.filter(x => x.status === 'short')[0] || null;
  // the chart's short history: bank and cash (less card dues) at the end of each of the last 3 months, only from when
  // the family started (the first account opened or entry made), never a row of zeros from before the app was used
  const past = [];
  for (let m = cur - 3; m < cur; m++) {
    if (!began || monthEnd_(m) < began) continue;
    past.push({ month: ms_(m), end: r2_(pySum_(balances_(db, monthEnd_(m)).filter(cashKind).map(a => a.balance))) });
  }
  return {
    today, start: r2_(start), card_due: r2_(cardDue), months, past,
    lowest: lowest ? { month: lowest.month, end: lowest.end, status: lowest.status, events: lowest.events } : null,
    short: short ? { month: short.month, end: short.end } : null,
    through: months.length ? months[months.length - 1].month : thisYm,
    basis: { days: span, from, early, spending: spendCats.map(c => ({ label: c.label, monthly: r2_(spendIn(c, cur + 1)), how: c.how })), once: incOnce },
  };
}

// ---- google/server/router.js
// google/server/router.js — routes every /api/... call: apiRoute_(method, url, body). The page reaches it only
// through api() in auth.js, which checks the PIN sign-in first.
// Every /api route of the app. Returns {ok: true, data} or {ok: false, error}.

function routes_() {
  return [].concat(acctCloseRoutes_(), setupRoutes_(), ledgerRoutes_(), loansRoutes_(), savingsRoutes_(), planRoutes_(), projectionRoutes_(), backupRoutes_(), eventsRoutes_(),
    limitsRoutes_(), goldRoutes_(), syncRoutes_(), lookRoutes_());
}

function parseQuery_(qs) {       // like urllib.parse.parse_qs(...) first values; blank values are dropped
  const q = {};
  String(qs || '').split('&').forEach(part => {
    const i = part.indexOf('=');
    if (i < 0) return;
    const dec = s => {
      try {
        return decodeURIComponent(s.replace(/\+/g, ' '));
      } catch (e) {
        return s;
      }
    };
    const k = dec(part.slice(0, i)), v = dec(part.slice(i + 1));
    if (v === '' || has_(q, k)) return;
    q[k] = v;
  });
  return q;
}

/**
 * Runs one request (called by api() in auth.js once the PIN token is checked). method: GET|POST|PUT|DELETE,
 * url: '/api/...?...', body: object.
 * Writes (and GET /api/ledger, which makes recurring rows) run under the script lock; the Sheet is only written
 * when the handler succeeds.
 */
function apiRoute_(method, url, body) {
  REQ_.today = null;
  method = String(method || 'GET').toUpperCase();
  let u = String(url || '');
  const hash = u.indexOf('#');
  if (hash >= 0) u = u.slice(0, hash);
  const qi = u.indexOf('?');
  const path = qi < 0 ? u : u.slice(0, qi);
  const q = parseQuery_(qi < 0 ? '' : u.slice(qi + 1));
  if (typeof body === 'string') {
    try {
      body = body ? JSON.parse(body) : {};
    } catch (e) {
      return { ok: false, error: 'Bad JSON' };
    }
  }
  if (body === null || body === undefined || typeof body !== 'object') body = {};

  let route = null, mt = null;
  const all = routes_();
  for (let i = 0; i < all.length; i++) {
    if (all[i][0] !== method) continue;
    mt = all[i][1].exec(path);
    if (mt) {
      route = all[i];
      break;
    }
  }
  if (!route) return { ok: false, error: 'Not found' };
  const groups = {};
  (route[3] || []).forEach((name, i) => { groups[name] = mt[i + 1]; });

  const writes = method !== 'GET' || route[4] === true;
  let lock = null;
  try {
    if (writes) {
      lock = LockService.getScriptLock();
      if (!lock.tryLock(30000)) {
        lock = null;
        return { ok: false, error: 'Someone else is saving right now. Try again in a moment.' };
      }
    }
    const db = Db.open();
    let me;
    const ctx = { body, q, groups, db, get me() { if (me === undefined) me = me_(db); return me; } };
    const data = route[2](ctx);
    limitsAfter_(db, route[2]);                                  // the free limits (limits.js): before anything is saved
    db.commit();
    return { ok: true, data };
  } catch (e) {
    if (e && e.apiError) return { ok: false, error: e.message };
    console.error((e && e.stack) || e);
    return { ok: false, error: 'Something went wrong: ' + ((e && e.message) || e) };
  } finally {
    if (lock) lock.releaseLock();
  }
}

// ---- google/server/rowcheck.js
// google/server/rowcheck.js — one check of a whole row, the same wherever it comes from: the screens' routes, another
// phone's changes (sync.js), a restore (export.js), and the look over every row already saved (GET /api/look).
// rowProblems_(db, table, row) -> [{f: field, why: plain words, hard: bool, fix: what would fix it}]
//   hard: the row itself is wrong (a date that isn't one, a type RuPeace doesn't know, an amount of 0, a transfer to
//         the same account). No phone running RuPeace makes such a row: sync refuses one, and so do the routes.
//   soft: it points at something that is gone, or a refund is more than its purchase. Two phones offline can make
//         that between them, so it is never refused (nothing typed is lost): it is listed in Need a look instead.
// The rule for a change: refused only when it adds a hard problem the row did not have (rowWorse_), so an old row
// with a problem can still be edited, and a phone with an older RuPeace never gets stuck.

/* (table, column) -> the table it points at */
let ROW_REFS_ = null;
function rowRefs_() {
  if (ROW_REFS_) return ROW_REFS_;
  const out = ROW_REFS_ = {};
  const add = (t, c, to) => { (out[t] = out[t] || {})[c] = to; };
  Object.keys(SETUP_REFS_).forEach(to => SETUP_REFS_[to].forEach(rc => add(rc[0], rc[1], to)));
  Object.keys(SETUP_CHILDREN_).forEach(to => SETUP_CHILDREN_[to].forEach(rc => add(rc[0], rc[1], to)));
  add('entries', 'event_id', 'events'); add('planned_items', 'event_id', 'events'); add('entries', 'card_id', 'debit_cards'); add('entries', 'refund_of', 'entries');
  add('recurring', 'to_account_id', 'accounts'); add('debit_cards', 'replaces', 'debit_cards');
  return out;
}
const ROW_WHAT_ = { people: 'person', accounts: 'account', categories: 'category', loans: 'loan', savings_places: 'savings place',
  events: 'event', debit_cards: 'debit card', entries: 'entry' };
const rowBad_ = (fn) => { try { fn(); return false; } catch (e) { return true; } };
const rowNum_ = v => typeof v === 'number' && isFinite(v);

function rowProblems_(db, table, row) {
  const out = [];
  const hard = (f, why, fix) => out.push({ f, why, hard: true, fix: fix || 'open' });
  const soft = (f, why, fix) => out.push({ f, why, hard: false, fix: fix || 'open' });
  if (!row) return out;
  const spec = SETUP_TABLES_[table];
  if (spec) {                                                    // a Settings row: its own fields, as setupClean_ takes them
    const ch = setupChoices_();
    spec.fields.forEach(s => {
      const f = s[0], kind = s[1], req = s[2], v = row[f];
      if (req && (isBlank_(v) || (typeof v === 'string' && !v.trim()))) return hard(f, reqLabel_(f) + ' is missing');
      if (isBlank_(v)) return;
      if (kind === 'date' && rowBad_(() => iso_(v, f, false)) ) return hard(f, label_(f) + ' isn’t a date');
      if (kind === 'date' && iso_(v, f, false) !== v) return hard(f, label_(f) + ' isn’t written as a date RuPeace reads', 'repair');
      if (kind === 'month' && rowBad_(() => monthStr_(v, f, false))) return hard(f, label_(f) + ' isn’t a month');
      if ((kind === 'num' || kind === 'int') && !rowNum_(v)) return hard(f, label_(f) + ' isn’t a number', rowNum_(rowNumOf_(v)) ? 'repair' : 'open');
      if (kind.indexOf('choice:') === 0 && ch[kind.slice(7)].indexOf(v) < 0) return hard(f, label_(f) + ' “' + v + '” isn’t one RuPeace knows');
    });
  }
  if (table === 'entries') rowEntry_(db, row, hard, soft);
  if (table === 'events' && row.end_date && row.start_date && row.end_date < row.start_date) hard('end_date', 'It ends before it starts');
  if (table === 'recurring' && row.type === 'transfer' && row.account_id && row.account_id === row.to_account_id) hard('to_account_id', 'It moves money from an account to the same account');
  // what it points at must still be there (inactive is fine)
  const refs = rowRefs_()[table] || {};
  Object.keys(refs).forEach(c => {
    const v = row[c];
    if (isBlank_(v) || v === 0) return;
    if (!db.get(refs[c], Number(v))) soft(c, 'Its ' + (c === 'refund_of' ? 'purchase' : c === 'for_id' ? 'Paid for person' : c === 'to_account_id' ? 'To account' : ROW_WHAT_[refs[c]] || label_(c)) + ' was deleted',
      /account/.test(c) ? 'account' : c === 'category_id' ? 'category' : 'open');
  });
  return out;
}

/* an entry: the rules of ledgerClean_ (ledger.js) on the saved row */
function rowEntry_(db, e, hard, soft) {
  if (isBlank_(e.date) || rowBad_(() => iso_(e.date, 'date'))) return hard('date', 'Its date isn’t a date');
  if (iso_(e.date, 'date') !== e.date) hard('date', 'Its date isn’t written as a date RuPeace reads', 'repair');
  if (TYPES_.indexOf(e.type) < 0) return hard('type', 'Its type “' + e.type + '” isn’t one RuPeace knows');
  if (['done', 'pending'].indexOf(e.status) < 0) hard('status', 'It is neither done nor waiting to confirm');
  if (!rowNum_(e.amount)) return hard('amount', 'Its amount isn’t a number', rowNum_(rowNumOf_(e.amount)) ? 'repair' : 'open');
  if (e.amount === 0 && e.status === 'done') hard('amount', 'Its amount is 0');
  if (e.amount < 0 && e.type !== 'expense' && e.type !== 'savings') hard('amount', 'Only a refund or money taken out of savings can be a minus amount');
  if (!isBlank_(e.method) && METHODS_.indexOf(e.method) < 0) hard('method', 'Its payment method “' + e.method + '” isn’t one RuPeace knows');
  if (e.type === 'loan' && !isBlank_(e.loan_part) && LOAN_PARTS_.indexOf(e.loan_part) < 0) hard('loan_part', 'Its loan part isn’t one RuPeace knows');
  if (e.type !== 'transfer' && !isBlank_(e.to_account_id)) hard('to_account_id', 'Only a transfer has a To account');
  if (e.type === 'transfer') {
    const settle = /"set"/.test(String(e.split || ''));
    if (!settle && (isBlank_(e.account_id) || isBlank_(e.to_account_id))) hard('account_id', 'A transfer needs a From and a To account', 'account');
    if (!isBlank_(e.account_id) && e.account_id === e.to_account_id) hard('to_account_id', 'It moves money from an account to the same account', 'account');
  }
  if (e.status !== 'done') return;                              // a row waiting to confirm is filled in when it is confirmed
  if (e.type !== 'transfer' && isBlank_(e.category_id)) soft('category_id', 'It has no category', 'category');
  if (e.type === 'loan' && isBlank_(e.loan_id)) soft('loan_id', 'It doesn’t say which loan it pays');
  if (e.type === 'savings' && isBlank_(e.savings_id)) soft('savings_id', 'It doesn’t say which savings place it goes to');
  const c = !isBlank_(e.category_id) && db.get('categories', Number(e.category_id));
  if (c && c.type !== e.type) soft('category_id', 'Its category “' + c.name + '” is for ' + c.type + ', not ' + e.type, 'category');
  if (e.amount < 0 && !isBlank_(e.refund_of)) {                 // a refund: not more than what is left of its purchase
    const p = db.get('entries', Number(e.refund_of));
    if (p && p.amount > 0) {
      const back = db.all_('entries').filter(x => x.refund_of === p.id && x.id !== e.id && x.amount < 0).reduce((s, x) => s - x.amount, 0);
      if (-e.amount > p.amount - back + 0.005) soft('amount', 'The refund is more than what is left of its ₹' + p.amount + ' purchase');
    }
  }
}

/* a number typed as text in the Sheet ("1,234.50", "₹500"): the number, or NaN */
function rowNumOf_(v) {
  if (typeof v === 'number') return v;
  try { return num_(v, NaN, 'n'); } catch (e) { return NaN; }
}

/* a change makes the row worse: a hard problem the row didn't have before (by field and words) */
function rowWorse_(db, table, before, after) {
  const was = new Set(rowProblems_(db, table, before).filter(p => p.hard).map(p => p.f + '|' + p.why));
  return rowProblems_(db, table, after).filter(p => p.hard && !was.has(p.f + '|' + p.why));
}
/* refuses the change if it adds a problem: a hard one always; with links (the screens), also a link to something
   gone, since the person is right there to pick another (sync never refuses those: two phones offline make them) */
function rowRefuse_(db, table, before, after, links) {
  let w = rowWorse_(db, table, before, after);
  if (links) {
    const was = new Set(rowProblems_(db, table, before).map(p => p.f + '|' + p.why));
    w = w.concat(rowProblems_(db, table, after).filter(p => !p.hard && / was deleted$/.test(p.why) && !was.has(p.f + '|' + p.why)));
  }
  if (w.length) throw ApiError_(w[0].why + (w.length > 1 ? ' (and ' + (w.length - 1) + ' more)' : ''));
}

// ------------------------------------------------------------------ Need a look: every saved row, looked over
const LOOK_KEPT_ = 'look_kept';            // settings: the problems someone chose to keep as they are ("table:id:field|why")
const LOOK_TABLES_ = ['entries', 'recurring', 'planned_items', 'accounts', 'debit_cards', 'categories', 'loans', 'loan_stages',
  'loan_rates', 'savings_places', 'savings_values', 'events', 'people'];
const lookKey_ = (t, id, p) => t + ':' + id + ':' + p.f + '|' + p.why;

/* the sure repairs: a number typed as text ("1,200"), a date typed dd-mm-yyyy. Nothing else is ever changed. */
function lookRepair_(db) {
  let n = 0;
  LOOK_TABLES_.forEach(t => {
    const kinds = {};
    SCHEMA_[t].forEach(c => { kinds[c[0]] = c[1]; });
    db.all_(t).forEach(r => {
      const patch = {};
      rowProblems_(db, t, r).filter(p => p.fix === 'repair').forEach(p => {
        const v = r[p.f];
        if (isNumKind_(kinds[p.f])) { const x = rowNumOf_(v); if (rowNum_(x)) patch[p.f] = kinds[p.f] === 'int' ? pyInt_(x) : x; }
        else { try { patch[p.f] = iso_(v, p.f, false); } catch (e) { /* not sure: left */ } }
      });
      if (Object.keys(patch).length) { db.update(t, r.id, patch); n++; }
    });
  });
  return n;
}

function lookTitle_(db, t, r) {
  const nm = (tb, id) => ((id && db.get(tb, Number(id))) || {}).name || '';
  if (t === 'entries') return r.description || nm('categories', r.category_id) || label_(r.type || 'entry');
  if (t === 'loan_stages' || t === 'loan_rates') return nm('loans', r.loan_id) || 'A loan';
  if (t === 'savings_values') return nm('savings_places', r.place_id) || 'A savings place';
  if (t === 'debit_cards') return 'Card ••' + (r.last4 || '');
  if (t === 'planned_items') return r.description || nm('categories', r.category_id) || 'A one-off';
  return r.name || label_(t);
}
const LOOK_WHAT_ = { entries: '', recurring: 'Recurring', planned_items: 'One-off', accounts: 'Account', debit_cards: 'Debit card',
  categories: 'Category', loans: 'Loan', loan_stages: 'Loan stage', loan_rates: 'Loan rate', savings_places: 'Savings place',
  savings_values: 'Savings value', events: 'Event', people: 'Person' };

/* POST /api/look: makes the sure repairs, then lists what still needs a look (not what someone kept as it is) */
function lookRoute_(ctx) {
  const db = ctx.db;
  const repaired = lookRepair_(db);
  const kept = new Set(db.getSetting(LOOK_KEPT_, []) || []);
  const items = [];
  LOOK_TABLES_.forEach(t => db.all_(t).forEach(r => {
    const ps = rowProblems_(db, t, r).filter(p => p.fix !== 'repair' && !kept.has(lookKey_(t, r.id, p)));
    if (!ps.length) return;
    const p = ps[0];
    items.push({ table: t, id: r.id, key: lookKey_(t, r.id, p), title: lookTitle_(db, t, r), what: LOOK_WHAT_[t] || '',
      type: t === 'entries' ? r.type : (t === 'recurring' || t === 'planned_items' ? r.type : ''),
      amount: t === 'entries' || t === 'recurring' || t === 'planned_items' ? (rowNum_(r.amount) ? r.amount : null) : null,
      date: t === 'entries' ? r.date : '', why: p.why + (ps.length > 1 ? ' (and ' + (ps.length - 1) + ' more)' : ''), fix: p.fix,
      loan_id: r.loan_id || null, place_id: r.place_id || null });
  }));
  return { items: items.slice(0, 200), count: items.length, repaired };
}

/* POST /api/look/keep {key}: keep it as it is (it is no longer listed, on any phone) */
function lookKeep_(ctx) {
  const db = ctx.db, key = String((ctx.body || {}).key || '');
  if (!key || key.length > 300) throw ApiError_('Nothing to keep');
  const list = (db.getSetting(LOOK_KEPT_, []) || []).filter(k => { const t = String(k).split(':')[0]; return LOOK_TABLES_.indexOf(t) >= 0 && db.get(t, Number(String(k).split(':')[1])); });
  if (list.indexOf(key) < 0) list.push(key);
  db.setSetting(LOOK_KEPT_, list.slice(-500));
  return { kept: true };
}

function lookRoutes_() {
  return [
    ['POST', /^\/api\/look$/, lookRoute_],
    ['POST', /^\/api\/look\/keep$/, lookKeep_],
  ];
}

// ---- google/server/savings.js
// google/server/savings.js — every savings place with what was put in, what it is worth now
// and the gain. GET /api/savings?from&to · GET /api/savings/<id>

const SAVINGS_KIND_LABELS_ = { mutual_fund: 'Mutual fund', ppf: 'PPF', epf: 'EPF', nps: 'NPS', stocks: 'Stocks', fd: 'FD',
  rd: 'RD', gold: 'Gold', other: 'Other' };

function savingsRoutes_() {
  return [
    ['GET', /^\/api\/savings$/, savingsList_],
    ['GET', /^\/api\/savings\/(-?\d+)$/, savingsDetail_, ['id']],
  ];
}

function groupBy_(rows, key) {
  const out = new Map();
  rows.forEach(r => {
    if (!out.has(r[key])) out.set(r[key], []);
    out.get(r[key]).push(r);
  });
  return out;
}

// kinds whose last instalment comes before the maturity month (an RD of n months takes n instalments and matures n
// months after opening; PPF and SSY take their last deposit before maturity): closed in the maturity month itself
const SAVINGS_ENDS_BEFORE_MATURITY_ = ['rd', 'ppf', 'ssy'];
// kinds paid from salary before it reaches the bank (the employer cuts it): tracked, but never out of bank and cash
const SAVINGS_FROM_SALARY_ = ['epf'];

/** Is savings place p taking money in month index m? The one rule (audit SAV-B3, B4, B6): not when it is closed or
 *  hidden, not before its opening month, not after its maturity month (rd, ppf, ssy: not in it either). Its monthly
 *  target (the Savings page, the plan, the 12-month forecast) and its Recurring rows (Due) count only then. */
function placeOpenIn_(p, m) {
  if (!p || p.active === 0) return false;
  if (p.opening_date && m < mi_(p.opening_date)) return false;
  if (p.maturity_date) {
    const mm = mi_(p.maturity_date);
    if (SAVINGS_ENDS_BEFORE_MATURITY_.indexOf(p.kind) >= 0 ? m >= mm : m > mm) return false;
  }
  return true;
}

/** Does a Recurring row put money into a place that is closed in month m? Such a row makes no Due row and no forecast
 *  line that month. places: Map id -> place (or the db, to look it up). */
function recPlaceShut_(placesOrDb, rec, m) {
  if (!rec || rec.type !== 'savings' || isBlank_(rec.savings_id)) return false;
  const id = Number(rec.savings_id);
  const p = placesOrDb instanceof Map ? placesOrDb.get(id) : placesOrDb.get('savings_places', id);
  return !!p && !placeOpenIn_(p, m);
}

/** Is a place's money cut from salary (EPF), so not paid from bank and cash? */
function placeFromSalary_(p) { return !!p && SAVINGS_FROM_SALARY_.indexOf(p.kind) >= 0; }

/** Savings places with the owner's name (SELECT s.*, pe.name owner ...). */
function savingsPlaces_(db) {
  const people = new Map();
  db.all_('people').forEach(p => people.set(p.id, p));
  return db.rows('savings_places').map(p => {
    const o = people.get(p.owner_id);
    p.owner = o ? o.name : null;
    return p;
  });
}

/** A yearly return (XIRR) from dated money: flows [[date, amount]], minus = money put in, plus = money back or worth now.
 *  null until the first money is about a year old (a shorter run says little), or when there is no answer. */
function savingsXirr_(flows, t) {
  const fl = flows.filter(f => f[0] && Math.abs(f[1]) > 0.005);
  if (!fl.length || !fl.some(f => f[1] < 0) || !fl.some(f => f[1] > 0)) return null;
  const d0 = fl.reduce((a, f) => (f[0] < a ? f[0] : a), fl[0][0]);
  if (recDays_(t, d0) < 365) return null;
  const yrs = fl.map(f => [recDays_(f[0], d0) / 365, f[1]]);
  const npv = r => yrs.reduce((s, f) => s + f[1] / Math.pow(1 + r, f[0]), 0);
  let lo = -0.99, hi = 10, flo = npv(lo), fhi = npv(hi);
  if (!isFinite(flo) || !isFinite(fhi) || flo * fhi > 0) return null;
  for (let i = 0; i < 200 && hi - lo > 1e-9; i++) {
    const mid = (lo + hi) / 2, fm = npv(mid);
    if (fm * flo > 0) { lo = mid; flo = fm; } else hi = mid;
  }
  return pyRound_((lo + hi) / 2 * 100, 2);
}

/** One place's money as dated flows for savingsXirr_: the opening value and each amount put in (minus), each amount
 *  taken out (plus) and what it is worth today (plus). null when the place has no value update (no return is known)
 *  or an opening value with no date. */
function savingsFlows_(p, contribs, values, valueNow, t) {
  if (!values.length || (p.opening_value && !p.opening_date)) return null;
  const out = p.opening_value ? [[p.opening_date, -p.opening_value]] : [];
  contribs.forEach(e => out.push([e.date, -e.amount]));
  out.push([t, valueNow]);
  return out;
}

/** A place's numbers. Money put in is the opening value and the plus savings entries; money taken out is the minus
 *  ones (back into an account, never income). Gain = worth now + taken out - put in, so taking money out or closing
 *  a place (taken out, then worth 0) is never shown as a loss. */
function savingsPlaceStatus_(p, contribs, values, frm, to, t) {
  const opening = p.opening_value || 0.0;
  const ins = contribs.filter(e => e.amount > 0), outs = contribs.filter(e => e.amount < 0);
  const putInTotal = opening + pySum_(ins.map(e => e.amount));
  const takenOut = -pySum_(outs.map(e => e.amount));
  const inRange = pySum_(ins.filter(e => frm <= e.date && e.date <= to).map(e => e.amount));
  const thisM = t.slice(0, 7);
  const thisMonth = pySum_(ins.filter(e => e.date.slice(0, 7) === thisM).map(e => e.amount));
  const last = Math.min(mi_(to), mi_(t));                 // months of the range that have started
  const nMonths = last >= mi_(frm) ? Math.max(1, last - mi_(frm) + 1) : 1;
  let valueNow, valueAsOf, valueSource;
  if (values.length) {
    const lv = values[values.length - 1];
    const addedAfter = pySum_(contribs.filter(e => e.date > lv.date).map(e => e.amount));
    valueNow = Math.max(0.0, lv.value + addedAfter);
    valueAsOf = lv.date;
    valueSource = 'update';
  } else {
    valueNow = Math.max(0.0, putInTotal - takenOut);
    valueAsOf = '';
    valueSource = 'put_in';
  }
  const gain = valueNow + takenOut - putInTotal;
  const target = placeOpenIn_(p, mi_(t)) ? (p.monthly_target || 0.0) : 0.0;   // no target once it has matured or closed
  const flows = savingsFlows_(p, contribs, values, valueNow, t);
  return {
    id: p.id, name: p.name, kind: p.kind, kind_label: has_(SAVINGS_KIND_LABELS_, p.kind) ? SAVINGS_KIND_LABELS_[p.kind] : p.kind,
    provider: p.provider, owner_id: p.owner_id, owner: p.owner || '',
    opening_value: pyRound_(opening, 2), opening_date: p.opening_date,
    put_in_total: pyRound_(putInTotal, 2), put_in_range: pyRound_(inRange, 2),
    taken_out_total: pyRound_(takenOut, 2), last_taken_out: outs.length ? outs[outs.length - 1].date : '',
    monthly_avg: pyRound_(inRange / nMonths, 2),
    last_added: ins.length ? ins[ins.length - 1].date : '',
    value_now: pyRound_(valueNow, 2), value_as_of: valueAsOf, value_source: valueSource,
    gain: pyRound_(gain, 2), gain_pct: putInTotal ? pyRound_(gain / putInTotal * 100, 2) : null,
    xirr_pct: flows ? savingsXirr_(flows, t) : null,
    monthly_target: pyRound_(target, 2), this_month: pyRound_(thisMonth, 2),
    target_met: target > 0 ? thisMonth >= target - 0.5 : null,
    maturity_date: p.maturity_date, active: p.active, note: p.note,
    _flows: flows,
  };
}

function savingsList_(ctx) {
  const db = ctx.db;
  const r = dateRange_(ctx.q), frm = r[0], to = r[1];
  const t = today_();
  const entries = db.all_('entries');
  const contribs = groupBy_(orderBy_(entries.filter(e => e.type === 'savings' && e.status === 'done'
    && e.savings_id !== null && e.date <= t), [['date'], ['id']]), 'savings_id');
  const values = groupBy_(orderBy_(db.all_('savings_values').filter(v => v.date <= t), [['date'], ['id']]), 'place_id');
  const places = orderBy_(savingsPlaces_(db), [['active', true], ['id']])
    .map(p => savingsPlaceStatus_(p, contribs.get(p.id) || [], values.get(p.id) || [], frm, to, t));
  // totals and the kind mix: places in use only (a hidden or closed place is no longer the family's money)
  const act = places.filter(p => p.active !== 0);
  const tot = {};
  ['value_now', 'put_in_total', 'put_in_range', 'taken_out_total', 'gain', 'monthly_target', 'this_month', 'opening_value'].forEach(k => {
    tot[k] = pyRound_(pySum_(act.map(p => p[k])), 2);
  });
  tot.gain_pct = tot.put_in_total ? pyRound_(tot.gain / tot.put_in_total * 100, 2) : null;
  // the yearly return in all: only when every place with money in it has a value update (else part of it is unknown)
  const withMoney = act.filter(p => p.put_in_total > 0 || p.value_now > 0);
  tot.xirr_pct = withMoney.length && withMoney.every(p => p._flows) ? savingsXirr_([].concat(...withMoney.map(p => p._flows)), t) : null;
  places.forEach(p => { delete p._flows; });
  const byKind = new Map();
  act.forEach(p => mapAdd_(byKind, p.kind_label, Math.max(0, p.value_now)));
  // money put in per month of the range (all places, done entries; money taken out is not put in)
  const inRange = orderBy_(entries.filter(e => e.type === 'savings' && e.status === 'done' && e.date >= frm && e.date <= to),
    [['date']]);
  const per = new Map();
  groupBy_(inRange.filter(e => e.amount > 0).map(e => ({ m: e.date.slice(0, 7), amount: e.amount })), 'm')
    .forEach((list, m) => per.set(m, pySum_(list.map(x => x.amount))));
  const months = [];
  for (let i = mi_(frm); i <= mi_(to); i++) months.push({ month: ms_(i), put_in: pyRound_(mapGet_(per, ms_(i), 0.0), 2) });
  const unlinked = inRange.filter(e => e.savings_id === null);
  return {
    from: frm, to, today: t, places, totals: tot,
    pie: [...byKind].sort((a, b) => b[1] - a[1]).map(x => ({ label: x[0], value: pyRound_(x[1], 2) })),
    months, unlinked: { count: unlinked.length, amount: pyRound_(unlinked.length ? pySum_(unlinked.map(e => e.amount)) : 0, 2) },
  };
}

function savingsDetail_(ctx) {
  const db = ctx.db, id = Number(ctx.groups.id);
  const p = savingsPlaces_(db).filter(x => x.id === id)[0];
  if (!p) throw ApiError_('Savings place not found');
  const t = today_();
  const lk = ledgerLookups_(db);
  const nm = (map, k) => (k === null || k === undefined ? null : (map.get(k) || {}).name || null);
  const contribs = orderBy_(db.all_('entries').filter(e => e.type === 'savings' && e.savings_id === id), [['date'], ['id']])
    .map(e => ({ id: e.id, date: e.date, amount: e.amount, description: e.description, method: e.method, note: e.note,
      status: e.status, category: nm(lk.categories, e.category_id), person: nm(lk.people, e.person_id),
      account: nm(lk.accounts, e.account_id) }));
  const vals = orderBy_(db.rows('savings_values').filter(v => v.place_id === id), [['date'], ['id']]);
  const timeline = [];
  if (p.opening_value) {
    timeline.push({ key: 'o', date: p.opening_date || '', what: 'Opening value', added: p.opening_value, value: null,
      detail: 'From Settings', by: p.owner || '', account: '', status: 'done', _o: 0 });
  }
  contribs.forEach(e => {
    const what = e.amount < 0 ? 'Taken out' : 'Added';
    timeline.push({ key: 'e' + e.id, date: e.date, what: e.status === 'done' ? what : what + ' (pending)',
      added: e.amount, value: null,
      detail: [e.description, e.category, e.method, e.note].filter(x => pyTruthy_(x)).join(' · '),
      by: e.person || '', account: e.account || '', status: e.status, _o: 1 });
  });
  vals.forEach(v => {
    timeline.push({ key: 'v' + v.id, date: v.date, what: 'Value update', added: null, value: v.value,
      detail: v.note, by: '', account: '', status: 'done', _o: 2 });
  });
  const sorted = timeline.map((r, i) => [r, i]).sort((x, y) => {
    const a = x[0], b = y[0];
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    if (a._o !== b._o) return a._o - b._o;
    return x[1] - y[1];
  }).map(x => x[0]);
  let putIn = 0.0, lastVal = null, putInAtVal = 0.0;
  sorted.forEach(r => {
    if (r.added && r.status === 'done') putIn += r.added;
    if (r.value !== null) {
      lastVal = r.value;
      putInAtVal = putIn;
    }
    r.put_in_so_far = pyRound_(putIn, 2);
    // worth on that date: last statement value + money added after it (or just what was put in)
    r.worth = pyRound_(Math.max(0.0, lastVal === null ? putIn : lastVal + putIn - putInAtVal), 2);
    delete r._o;
  });
  const status = savingsPlaceStatus_(p, contribs.filter(e => e.status === 'done' && e.date <= t),
    vals.filter(v => v.date <= t), t.slice(0, 8) + '01', t, t);
  delete status._flows;
  return { place: status, rows: sorted.reverse() };
}

// ---- google/server/setup-checks.js
// google/server/setup-checks.js — the rules a Settings row must keep beyond its own fields: an event's dates,
// debit cards, an account's kind and last digits, a card's bill days, borrowed money. Used by setup.js.

/** An event's Until is not before its From (p100: past its Until it shows as Ended). */
function eventDatesCheck_(ev) {
  if (ev.end_date && ev.start_date && String(ev.end_date) < String(ev.start_date)) throw ApiError_('Until is before From');
}

/** p104: a debit card is 4 digits on a bank account (or a wallet), not already another account's or card's number, and
 *  stays on the account its spends were posted to. Returns the card a new card replaces (to be marked old). A card on a
 *  credit card (the accounts review) is an add-on card, or its old number after a replacement: the same rules. */
function debitCardCheck_(db, c, old) {
  const l4 = String(c.last4 || '').trim();
  if (!/^\d{4}$/.test(l4)) throw ApiError_('Type the last 4 digits of the card');
  c.last4 = l4;
  const a = c.account_id ? db.get('accounts', c.account_id) : null;
  if (!a) throw ApiError_('That account no longer exists');
  if (a.kind !== 'bank' && a.kind !== 'wallet' && a.kind !== 'card') throw ApiError_('A card goes on a bank account or a credit card');
  if (c.person_id && !db.get('people', c.person_id)) throw ApiError_('That person no longer exists');
  const id = old ? old.id : null;
  if (old && old.account_id !== c.account_id && db.all_('entries').some(e => e.card_id === id)) {
    throw ApiError_('This card has spends on ' + ((db.get('accounts', old.account_id) || {}).name || 'its account') + '. Add the new number as a card of its own.');
  }
  const cards = db.all_('debit_cards').filter(x => x.id !== id);
  if (cards.some(x => x.account_id === c.account_id && x.last4 === l4)) throw ApiError_('••' + l4 + ' is already on this account');
  if (!c.old) {                                                          // an old card only finds old texts
    const onCard = cards.filter(x => !x.old && x.last4 === l4).map(x => db.get('accounts', x.account_id)).filter(x => x && x.active !== 0)[0];
    const acct = db.all_('accounts').filter(x => x.id !== c.account_id && x.active !== 0 && String(x.last4 || '').trim() === l4)[0];
    const where = onCard ? (onCard.kind === 'card' ? 'a card on ' : 'a debit card on ') + onCard.name : acct ? (acct.kind === 'card' ? acct.name : acct.name + '’s number') : '';
    if (where) throw ApiError_('••' + l4 + ' is already ' + where + ', so texts with it would go there');
  }
  if (!c.replaces) return null;
  const rp = db.get('debit_cards', c.replaces);
  if (!rp || rp.account_id !== c.account_id || rp.id === id) throw ApiError_('The card it replaces is not on this account');
  return old ? null : rp;
}

/** p104: an account with debit cards stays a bank account or a wallet; a credit card with add-on or old cards stays a
 *  credit card (a card's spends are paid by debit card on the one, by credit card on the other). */
function acctKindCheck_(db, id, data) {
  const was = db.get('accounts', id);
  if (!has_(data, 'kind') || !was || !db.all_('debit_cards').some(x => x.account_id === id)) return;
  if (was.kind === 'card' && data.kind !== 'card') throw ApiError_('It has add-on or old cards. Delete them first, or keep it a credit card.');
  if (was.kind !== 'card' && data.kind !== 'bank' && data.kind !== 'wallet') throw ApiError_('It has debit cards. Delete them first, or keep it a bank account.');
}

/** An account's or card's last digits: 3 or 4 numbers (some banks print only 3, "XX094"), typed with or without dots,
 *  X's or spaces. Not a debit card's in use on another account, and not another account's at the same bank: bank texts
 *  find an account by these digits, so they could not tell the two apart (texts from two banks are told apart by the
 *  sender). Checked only when the digits or the bank are changed. */
function acctDigitsCheck_(db, id, data) {
  if (!has_(data, 'last4') && !has_(data, 'provider')) return;
  if (has_(data, 'last4')) {
    const raw = String(data.last4 || '').trim(), d = raw.replace(/[\s•.*xX-]/g, '');
    if (raw && !/^\d{3,4}$/.test(d)) throw ApiError_('Type the last 3 or 4 digits of its number');
    data.last4 = d;
  }
  const a = Object.assign({}, id ? db.get('accounts', id) : {}, data);
  const l4 = String(a.last4 || '').trim();
  if (!l4 || a.active === 0) return;
  const live = x => x && x.active !== 0;
  const card = db.all_('debit_cards').filter(c => !c.old && c.last4 === l4 && c.account_id !== id).map(c => db.get('accounts', c.account_id)).filter(live)[0];
  if (card) throw ApiError_('••' + l4 + ' is already a ' + (card.kind === 'card' ? 'card' : 'debit card') + ' on ' + card.name + ', so texts with it would go there');
  const bank = x => String(x || '').toLowerCase().replace(/[^a-z]/g, '');
  const same = bank(a.provider) && db.all_('accounts').filter(x => x.id !== id && live(x) && String(x.last4 || '').trim() === l4 && bank(x.provider) === bank(a.provider))[0];
  if (same) throw ApiError_('••' + l4 + ' is already ' + same.name + ' at the same bank, so bank texts couldn’t tell them apart');
}

/** A card's statement day and due day are days of the month. */
function cardDaysCheck_(a) {
  [['statement_day', 'Statement day'], ['due_day', 'Due day']].forEach(x => {
    const v = Number(a[x[0]] || 0);
    if (v && (v < 1 || v > 31)) throw ApiError_(x[1] + ' must be a day of the month (1 to 31)');
  });
}

/** Money borrowed from family or friends: what its plan needs, and no more given back before than was borrowed. */
function familyLoanCheck_(db, l) {
  if (l.kind !== 'family') return;
  const gb = l.give_back || 'whenever';
  if (gb === 'monthly' && !(Number(l.pay_monthly) > 0)) throw ApiError_('How much each month is required');
  if (gb === 'by_date' && !String(l.back_by || '').trim()) throw ApiError_('Give back by is required');
  if (Number(l.given_before || 0) > Number(l.principal || 0) + 0.005) throw ApiError_('Given back so far is more than was borrowed');
  if (l.account_id && !db.get('accounts', l.account_id)) throw ApiError_('That account no longer exists');
}

/** Numbers that can't be right (negative-input tests, 2026-12-23): a loan with a rate or an amount below zero was saved
 *  and its interest came out below zero. Only what is typed now is checked, and only when it changed, so an older row
 *  with an odd number can still be edited; sync and restore take rows as they are (rowcheck.js). */
const NUM_RULES_ = {   // [least, most]
  loans: { principal: [0], rate: [0, 100], tenure_months: [0, 1200], emi_amount: [0], prepay_amount: [0], reserve: [0], pay_monthly: [0], given_before: [0], track_balance: [0], emi_day: [0, 31] },
  loan_rates: { rate: [0, 100] }, loan_stages: { amount: [0] },
  recurring: { amount: [0], day: [0] }, planned_items: { amount: [0], day: [0, 31] },
  accounts: { credit_limit: [0] }, categories: { budget: [0] }, events: { budget: [0] },
  savings_places: { opening_value: [0], monthly_target: [0] }, savings_values: { value: [0] },
};
/** A recurring day is 1-31 or one of the codes of ledger-due.js recDayOf_: the last day, a working day, a weekday. The
 *  limit of 31 above refused those (2026-12-23 to 25). 0 or empty: day 1. */
function recDayOk_(v) {
  if (v !== Math.round(v)) return false;
  const n = Math.floor((v - 100) / 10);
  return (v >= 0 && v <= 32) || v === 40 || v === 41 || (v > 100 && n >= 1 && n <= 5 && v % 10 <= 6);
}
function numbersCheck_(table, data, was) {
  const R = NUM_RULES_[table] || {};
  Object.keys(R).forEach(f => {
    if (!has_(data, f) || (was && was[f] === data[f])) return;
    const v = Number(data[f] || 0);
    if (v < R[f][0]) throw ApiError_(label_(f) + ' can’t be less than zero');
    if (table === 'recurring' && f === 'day' && !recDayOk_(v)) throw ApiError_('Pick a day of the month');
    if (R[f].length > 1 && v > R[f][1]) throw ApiError_(label_(f) + ' can’t be more than ' + R[f][1]);
  });
}
/** What a savings place was worth is known today or for a day gone by: one with a later day was saved, then counted
 *  nowhere until that day came (owner's review, 2026-12-26). Closing a place says so with its own row, on any day. */
function valueDayCheck_(data, was) {
  if (!has_(data, 'date') || (was && was.date === data.date) || String(data.note || (was && was.note) || '') === 'Closed') return;
  if (String(data.date || '') > today_()) throw ApiError_('Pick today or an earlier day');
}
/** A loan's stage is money the bank pays the builder: some money, and released only today or on a day gone by. One with a
 *  later day read Released though nothing had been paid (owner's review, 2026-12-26). Only what is typed now is checked. */
function stageCheck_(data, was) {
  const typed = k => has_(data, k) && !(was && was[k] === data[k]);
  if (typed('amount') && !(Number(data.amount) > 0)) throw ApiError_('Amount must be more than zero');
  if (typed('released_date') && String(data.released_date || '') > today_()) throw ApiError_('Released on: pick today or an earlier day');
}
/** A category in use keeps its type: with another one, its entries, Recurring rows and planned one-offs would sit in a
 *  category meant for something else (owner's review, 2026-12-26). Back to the type its rows have is always allowed. */
function categoryTypeCheck_(db, data, was) {
  if (!has_(data, 'type') || data.type === was.type) return;
  if (SETUP_REFS_.categories.some(rc => db.all_(rc[0]).some(r => r[rc[1]] === was.id && r.type !== data.type))) {
    throw ApiError_('It is already in use, so its type can’t change. Add a new category instead.');
  }
}
/** the category that already has this name and type is a hidden one: the form says where to find it */
function categoryHidden_(db, c) { const x = categoryFind_(db, c.name, c.type); return !!x && x.active === 0; }
/** A person's Google account is a whole address, and nobody else's: RuPeace knows who is adding an entry by it. One saved before stays as it is. */
function personCheck_(db, data, was) {
  const low = s => String(s || '').trim().toLowerCase(), m = low(data.email);
  if (!has_(data, 'email') || !m || (was && m === low(was.email))) return;
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)) throw ApiError_('Type the whole Google account, like name@gmail.com');
  const x = db.all_('people').filter(p => low(p.email) === m && !(was && p.id === was.id))[0];
  if (x) throw ApiError_(x.name + ' already has this Google account' + (x.active === 0 ? '. Look under Hidden.' : ''));
}
/** the name that is taken belongs to a hidden category or person: the form says where to find it */
function nameHidden_(db, table, c) {
  if (table === 'categories') return categoryHidden_(db, c);
  const n = String(c.name || '').trim().toLowerCase();
  return table === 'people' && db.all_('people').some(p => p.active === 0 && String(p.name || '').trim().toLowerCase() === n);
}
/** A recurring payment's last month is not before its first (it would never come, without a word). */
function recurringMonthsCheck_(r) {
  if (r.start_month && r.end_month && String(r.end_month) < String(r.start_month)) throw ApiError_('The last month is before the first');
}

// ---- google/server/setup.js
// google/server/setup.js — Settings rows: GET / POST / PUT / DELETE /api/setup/<table>, and the routes of options.js,
// categories.js and export.js. The rules beyond a row's own fields are in setup-checks.js.

function setupChoices_() {
  return { types: TYPES_, methods: METHODS_, account_kinds: ACCOUNT_KINDS_, loan_kinds: LOAN_KINDS_,
    loan_parts: LOAN_PARTS_, savings_kinds: SAVINGS_KINDS_, event_kinds: EVENT_KINDS_, frequencies: FREQUENCIES_,
    disbursal: ['full', 'stages'], prepay_plan: ['none', 'surplus_quarterly', 'fixed_monthly'],
    planned_types: ['income', 'expense', 'savings', 'loan'], repay: ['emi', 'interest', 'bullet'], rate_effect: ['months', 'emi'],
    give_back: ['whenever', 'monthly', 'by_date'], rate_type: ['floating', 'fixed'] };
}

// field: [name, kind, required]. kinds: text int num bool date month ref choice:<list-name>
const SETUP_TABLES_ = {
  people: { order: [['sort'], ['id']], fields: [['name', 'text', true], ['relation', 'text', false],
    ['earns', 'bool', false], ['email', 'text', false], ['active', 'bool', false], ['invited', 'text', false], ['joined', 'text', false]] },
  accounts: { order: [['sort'], ['id']], fields: [['name', 'text', true], ['kind', 'choice:account_kinds', true],
    ['provider', 'text', false], ['owner_id', 'ref', false], ['last4', 'text', false], ['opening_balance', 'num', false],
    ['opening_date', 'date', false], ['credit_limit', 'num', false], ['active', 'bool', false], ['note', 'text', false],
    ['statement_day', 'int', false], ['due_days', 'int', false], ['card_look', 'text', false], ['network', 'text', false], ['name_on_card', 'text', false],
    ['due_day', 'int', false], ['closed_on', 'date', false], ['pays_to', 'ref', false]] },
  // p104: debit cards on a bank account. `replaces`: the card on the same account it took over (a renewal); that one is
  // marked old when the new card is added. The link is on the new card, so a phone offline makes one new row, never a
  // change to an old row that points at a row the Sheet doesn't have yet.
  debit_cards: { order: [['old'], ['id']], parent: 'account_id', fields: [['account_id', 'ref', true], ['last4', 'text', true],
    ['person_id', 'ref', false], ['old', 'bool', false], ['replaces', 'ref', false]] },
  categories: { order: [['type'], ['sort'], ['name']], fields: [['name', 'text', true], ['type', 'choice:types', true],
    ['budget', 'num', false], ['active', 'bool', false]] },
  loans: { order: [['active', true], ['id']], fields: [['name', 'text', true], ['kind', 'choice:loan_kinds', true],
    ['lender', 'text', false], ['borrower_id', 'ref', false], ['principal', 'num', true], ['rate', 'num', true],
    ['tenure_months', 'int', true], ['start_date', 'date', true], ['emi_start', 'month', false],
    ['emi_day', 'int', false], ['emi_amount', 'num', false], ['disbursal', 'choice:disbursal', false],
    ['prepay_plan', 'choice:prepay_plan', false], ['prepay_amount', 'num', false], ['reserve', 'num', false],
    ['active', 'bool', false], ['note', 'text', false], ['track_from', 'date', false], ['track_balance', 'num', false],
    ['repay', 'choice:repay', false], ['interest_until', 'month', false], ['pay_monthly', 'num', false],
    ['give_back', 'choice:give_back', false], ['back_by', 'month', false], ['account_id', 'ref', false], ['given_before', 'num', false],
    ['closed_on', 'date', false], ['rate_type', 'choice:rate_type', false]] },
  loan_stages: { order: [['due_date'], ['id']], parent: 'loan_id', fields: [['loan_id', 'ref', true],
    ['label', 'text', false], ['due_date', 'date', true], ['amount', 'num', true], ['released_date', 'date', false]] },
  loan_rates: { order: [['from_date'], ['id']], parent: 'loan_id', fields: [['loan_id', 'ref', true],
    ['from_date', 'date', true], ['rate', 'num', true], ['note', 'text', false], ['effect', 'choice:rate_effect', false]] },
  savings_places: { order: [['active', true], ['id']], fields: [['name', 'text', true],
    ['kind', 'choice:savings_kinds', true], ['provider', 'text', false], ['owner_id', 'ref', false],
    ['opening_value', 'num', false], ['opening_date', 'date', false], ['monthly_target', 'num', false],
    ['maturity_date', 'date', false], ['active', 'bool', false], ['note', 'text', false]] },
  savings_values: { order: [['date', true], ['id', true]], parent: 'place_id', fields: [['place_id', 'ref', true],
    ['date', 'date', true], ['value', 'num', true], ['note', 'text', false]] },
  recurring: { order: [['active', true], ['day'], ['id']], fields: [['name', 'text', true], ['type', 'choice:types', true],
    ['category_id', 'ref', false], ['amount', 'num', true], ['person_id', 'ref', false], ['method', 'choice:methods', false],
    ['account_id', 'ref', false], ['to_account_id', 'ref', false], ['loan_id', 'ref', false],
    ['loan_part', 'choice:loan_parts', false], ['savings_id', 'ref', false], ['frequency', 'choice:frequencies', false],
    ['day', 'int', false], ['start_month', 'month', false], ['end_month', 'month', false], ['active', 'bool', false],
    ['for_id', 'ref', false]] },
  planned_items: { order: [['month'], ['id']], fields: [['month', 'month', true], ['type', 'choice:planned_types', true],
    ['category_id', 'ref', false], ['description', 'text', false], ['amount', 'num', true], ['person_id', 'ref', false],
    ['note', 'text', false], ['day', 'int', false], ['event_id', 'ref', false]] },
  events: { order: [['start_date', true], ['id']], fields: [['name', 'text', true], ['start_date', 'date', true],
    ['end_date', 'date', false], ['budget', 'num', true], ['note', 'text', false], ['for_id', 'ref', false], ['shared', 'text', false], ['closed', 'date', false], ['kind', 'choice:event_kinds', false]] },
};
// deleting one of these unlinks what points at it (the spends of a deleted event stay, just not linked)
const SETUP_UNLINK_ = { events: [['entries', 'event_id'], ['planned_items', 'event_id']],
  debit_cards: [['entries', 'card_id'], ['debit_cards', 'replaces']] };   // a deleted card: its spends stay on the account
// what refers to what, for "can I delete this?"
const SETUP_REFS_ = {
  people: [['entries', 'person_id'], ['accounts', 'owner_id'], ['recurring', 'person_id'], ['loans', 'borrower_id'],
    ['savings_places', 'owner_id'], ['planned_items', 'person_id'], ['entries', 'for_id'], ['recurring', 'for_id'], ['events', 'for_id'],
    ['debit_cards', 'person_id']],
  accounts: [['entries', 'account_id'], ['entries', 'to_account_id'], ['recurring', 'account_id'], ['recurring', 'to_account_id'], ['loans', 'account_id']],
  categories: [['entries', 'category_id'], ['recurring', 'category_id'], ['planned_items', 'category_id']],
  loans: [['entries', 'loan_id'], ['recurring', 'loan_id']],
  savings_places: [['entries', 'savings_id'], ['recurring', 'savings_id']],
};
const SETUP_CHILDREN_ = { loans: [['loan_stages', 'loan_id'], ['loan_rates', 'loan_id']], accounts: [['debit_cards', 'account_id']],
  savings_places: [['savings_values', 'place_id']] };
const SETUP_ALLOWED_SETTINGS_ = ['plan', 'close_off', 'events', 'budgets'];   // budgets (p107): how spending budgets are set, budgets.js   // events (p100): {def: the family's default event for new spends (0 = none), asked: [events whose first day was asked about], v: 1 once older events were sorted out}
/* keys with a part after a dot: 'co.<account id>' one account's month close-off {ym, s: 'm'|'f', by, at, amt} (each its own
   row, so two phones marking different accounts never clash); 'nudge.<id>' a reminder for one person {to, from, kind,
   ym, accts, title, body, at} that their phone shows as a notification (android NudgeJob) */
const SETUP_SETTING_PREFIXES_ = ['co', 'cc', 'nudge', 'learn', 'wt', 'bud', 'mat', 'lclose'];   // mat.<place id>: the maturity date the family answered "Still there" for (core/phone-savings-out.js); lclose.<loan id>: the After closing ticks of a closed loan (core/phone-loan-close.js)
   // bud.<category id>: that category's own way of setting its budget (budgets.js)   // learn.<person id>: what that person's bank messages taught RuPeace (sync.js syncMergeLearn_); wt.<person id>: the wallet top-ups their phone was texted (amount, time, wallet), for the other phones (p106)
// cc.<card id>: that card's close-off for one statement {stmt, s, by, at, amt}
const settingAllowed_ = k => SETUP_ALLOWED_SETTINGS_.indexOf(k) >= 0 || SETUP_SETTING_PREFIXES_.some(p => String(k).indexOf(p + '.') === 0);   // close_off: the month-start check, {ym, ok: {account id: 'm' matched | 'f' fixed}, done} (core/phone-close.js)
const EXPORT_TABLES_ = ['people', 'accounts', 'debit_cards', 'categories', 'loans', 'loan_stages', 'loan_rates', 'savings_places',
  'savings_values', 'events', 'entries', 'recurring', 'planned_items', 'settings'];

function setupRoutes_() {
  const T = '([a-z_]+)';
  return [
    ['GET', /^\/api\/options$/, options_],
    ['GET', new RegExp('^/api/setup/' + T + '$'), setupList_, ['table']],
    ['POST', new RegExp('^/api/setup/' + T + '$'), setupCreate_, ['table']],
    ['PUT', new RegExp('^/api/setup/' + T + '/(-?\\d+)$'), setupUpdate_, ['table', 'id']],
    ['DELETE', new RegExp('^/api/setup/' + T + '/(-?\\d+)$'), setupDelete_, ['table', 'id']],
    ['POST', /^\/api\/me\/photo$/, mePhoto_],
    ['POST', /^\/api\/categories\/ensure$/, categoryEnsure_],
    ['POST', /^\/api\/categories\/defaults$/, categoryDefaults_],
    ['GET', /^\/api\/budgets$/, budgetsGet_],
    ['GET', /^\/api\/settings\/([a-z_]+(?:\.[A-Za-z0-9_-]+)?)$/, settingsGet_, ['key']],
    ['PUT', /^\/api\/settings\/([a-z_]+(?:\.[A-Za-z0-9_-]+)?)$/, settingsPut_, ['key']],
    ['GET', /^\/api\/export$/, exportAll_],
    ['POST', /^\/api\/import$/, importAll_],
    ['POST', /^\/api\/reset$/, resetAll_],
  ];
}

function setupClean_(table, body, partial) {
  const ch = setupChoices_();
  const out = {};
  SETUP_TABLES_[table].fields.forEach(spec => {
    const f = spec[0], kind = spec[1], req = spec[2];
    if (!has_(body, f)) {
      if (req && !partial) throw ApiError_(reqLabel_(f) + ' is required');
      return;
    }
    const v = body[f];
    if (req && isBlank_(v)) throw ApiError_(reqLabel_(f) + ' is required');
    if (kind === 'text') out[f] = (pyTruthy_(v) ? pyStr_(v) : '').trim();
    else if (kind === 'int') out[f] = pyInt_(num_(v, 0, f));
    else if (kind === 'num') out[f] = num_(v, 0.0, f);
    else if (kind === 'bool') out[f] = [true, 1, '1', 'true', 'yes', 'Yes'].indexOf(v) >= 0 ? 1 : 0;
    else if (kind === 'date') out[f] = iso_(v, f, req);
    else if (kind === 'month') out[f] = monthStr_(v, f, req);
    else if (kind === 'ref') out[f] = refId_(v);
    else if (kind.indexOf('choice:') === 0) out[f] = isBlank_(v) ? '' : choice_(v, ch[kind.slice(7)], f);
  });
  return out;
}

function setupCheck_(table) {
  if (!has_(SETUP_TABLES_, table)) throw ApiError_('Unknown list');
}

function sqlIntArg_(v) {         // a query/path value compared with an INTEGER column
  const s = String(v).trim();
  return /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s) ? Number(s) : s;
}

function setupList_(ctx) {
  const table = ctx.groups.table;
  setupCheck_(table);
  const t = SETUP_TABLES_[table];
  let rows = ctx.db.rows(table);
  if (t.parent && ctx.q[t.parent]) {
    const want = sqlIntArg_(ctx.q[t.parent]);
    rows = rows.filter(r => r[t.parent] === want);
  }
  return { rows: orderBy_(rows, t.order) };
}

function setupCreate_(ctx) {
  const table = ctx.groups.table;
  setupCheck_(table);
  const db = ctx.db;
  const data = setupClean_(table, ctx.body, false);
  numbersCheck_(table, data, null);
  if (table === 'savings_values') valueDayCheck_(data, null);
  if (table === 'loan_stages') stageCheck_(data, null);
  if (table === 'loans') familyLoanCheck_(db, data);
  if (table === 'people') personCheck_(db, data, null);
  if (table === 'recurring') recurringMonthsCheck_(data);
  if (table === 'accounts') { cardDaysCheck_(data); acctDigitsCheck_(db, null, data); }
  if (table === 'events') eventDatesCheck_(data);
  if (table === 'planned_items' && data.type !== 'expense') data.event_id = null;   // only money going out is on an event
  const replaces = table === 'debit_cards' ? debitCardCheck_(db, data, null) : null;
  if (SCHEMA_[table].some(c => c[0] === 'sort')) data.sort = nextSort_(db, table);
  let id;
  try {
    id = db.insert(table, data);
  } catch (e) {
    if (e.integrity) throw ApiError_("'" + (has_(data, 'name') ? data.name : '') + "' already exists" + (nameHidden_(db, table, data) ? '. Look under Hidden.' : ''));
    throw e;
  }
  if (replaces && !replaces.old) db.update('debit_cards', replaces.id, { old: 1 });
  rowRefuse_(db, table, null, db.get(table, id), true);          // rowcheck.js: the same checks sync and restore use
  return { row: db.get(table, id) };
}

function setupUpdate_(ctx) {
  const table = ctx.groups.table, id = ctx.groups.id;
  setupCheck_(table);
  const db = ctx.db;
  const was = db.get(table, id);
  if (!was) throw ApiError_('Not found');
  try {
    const data = setupClean_(table, ctx.body, true);
    numbersCheck_(table, data, was);
    if (table === 'savings_values') valueDayCheck_(data, was);
    if (table === 'loan_stages') stageCheck_(data, was);
    if (table === 'categories') categoryTypeCheck_(db, data, was);
    if (table === 'people') personCheck_(db, data, was);
    if (table === 'loans') familyLoanCheck_(db, Object.assign({}, db.get(table, id), data));
    if (table === 'recurring' && ['start_month', 'end_month'].some(f => has_(data, f) && data[f] !== was[f])) recurringMonthsCheck_(Object.assign({}, was, data));
    if (table === 'accounts') { cardDaysCheck_(data); acctKindCheck_(db, Number(id), data); acctDigitsCheck_(db, Number(id), data); if (data.active === 1 && was.active === 0) Object.assign(data, acctOpened_()); }   // acct-close.js
    if (table === 'debit_cards') {
      const was = db.get(table, id), m = Object.assign({}, was, data);
      debitCardCheck_(db, m, was, null);
      data.last4 = m.last4; if (has_(data, 'replaces')) data.replaces = m.replaces;
    }
    if (table === 'planned_items' && Object.assign({}, was, data).type !== 'expense') data.event_id = null;
    if (table === 'events' && (has_(data, 'start_date') || has_(data, 'end_date'))) eventDatesCheck_(Object.assign({}, db.get(table, id), data));
    db.update(table, Number(id), data);
  } catch (e) {
    if (e.integrity) throw ApiError_('That name already exists' + (nameHidden_(db, table, Object.assign({}, was, setupClean_(table, ctx.body, true))) ? '. Look under Hidden.' : ''));
    throw e;
  }
  rowRefuse_(db, table, was, db.get(table, id), true);
  return { row: db.get(table, id) };
}

/** A loan being deleted takes its Recurring rows with it (they pay nothing else), and their rows still waiting to be
 *  confirmed. A loan with payments is only switched off: its Recurring rows are switched off too. */
function loanRecsDrop_(db, id) {
  const recs = loanRecsOf_(db, id), refs = recs.map(r => 'rec:' + r.id + ':');
  db.all_('entries').filter(e => e.status === 'pending' && refs.some(p => String(e.source_ref || '').indexOf(p) === 0)).forEach(e => db.remove('entries', e.id));
  const paid = db.all_('entries').some(e => e.loan_id === id);
  recs.forEach(r => { if (paid) db.update('recurring', r.id, { active: 0 }); else db.remove('recurring', r.id); });
}

function setupDelete_(ctx) {
  const table = ctx.groups.table, id = Number(ctx.groups.id);
  setupCheck_(table);
  const db = ctx.db;
  if (table === 'loans') loanRecsDrop_(db, id);
  (SETUP_UNLINK_[table] || []).forEach(rc => db.all_(rc[0]).forEach(r => { if (r[rc[1]] === id) db.update(rc[0], r.id, { [rc[1]]: null }); }));
  if (table === 'planned_items') db.all_('entries').forEach(e => { if (e.source_ref === oneRef_(id) && e.status === 'pending') db.remove('entries', e.id); });
  let used = 0;
  (SETUP_REFS_[table] || []).forEach(rc => {
    used += db.all_(rc[0]).filter(r => r[rc[1]] === id).length;
  });
  if (used) {
    if (SETUP_TABLES_[table].fields.some(f => f[0] === 'active')) {
      db.update(table, id, { active: 0 });
      return { archived: true, message: 'In use, so it was made inactive instead of deleted.' };
    }
    throw ApiError_("This is in use and can't be deleted");
  }
  (SETUP_CHILDREN_[table] || []).forEach(ch => db.removeWhere(ch[0], r => r[ch[1]] === id));
  if (table === 'accounts') acctGone_(db, id);
  db.remove(table, id);
  return { deleted: true };
}

// ---- google/server/splits.js
// Several people paid one shared-trip spend (Dec 2026). A module: feature 'splits' (core/features.js), screens in
// core/phone-split.js. SPLITS_FEATURE_.on false (or Gold-only for a family without Gold): only one payer, as before.
//
// The spend's split JSON may carry py = {key: what each paid} when two or more paid; t is the whole bill. The spend's own
// row is what WE paid (the bank matches it), on our account. Its linked "others' part" row (split {k:'o'}, no account,
// refund_of = the spend) makes our spending equal our share:
//   we paid more than our share: a minus row (the others owe us), as before;
//   we paid less than our share: a plus row ("our share, paid by others"), which this module lets keep its link.
// When we paid nothing, the row is our share with no account, as when one other person paid.

const SPLITS_FEATURE_ = { on: true, gold: false };
const splitsOn_ = db => featureOn_(SPLITS_FEATURE_, db);     // limits.js

/** A plus "our share, paid by others" row may stay linked to its spend: the id it links to, or null. */
function splitsLink_(db, e, out, old) {
  if (!splitsOn_(db) || !(out.amount > 0) || out.type !== 'expense' || !/"k":"o"/.test(out.split || '')) return null;
  const pid = refId_(e.refund_of), p = pid ? db.get('entries', pid) : null;
  if (!p || p.type !== 'expense' || !(p.amount > 0) || (old && old.id === pid)) return null;
  return p.id;
}

// ---- google/server/sync.js
// google/server/sync.js — offline sync (OFFLINE.md, Contract 1). Each phone keeps a copy of every table, works on it
// offline and sends what it changed as row changes {cid, at, table, key, before, after}; this file merges them into
// the Sheet row by row and answers with what happened plus a fresh copy of everything.
//
//   POST /api/sync      {device, since, changes}   -> {seq, idmap, applied, conflicts, duplicates, errors, tables}
//
// Rules (in the order the changes come, all in one request = one lock, one commit):
// - temporary ids: new rows made offline have negative ids. A negative key, or a negative *_id field, means "the row
//   this request inserted with that temporary id"; it is replaced by the real id (idmap). A source_ref
//   'rec:<negative>:<month>' (a recurring row made offline) is remapped the same way.
// - insert: a row that already exists (same unique name, or same entries.source_ref) is the same row: the temporary
//   id maps to it and blanks in it are filled from the phone's row (nothing of the other person's is overwritten).
//   Otherwise the row is inserted. A new entry that looks like one the other person added since the phone last
//   synced (same date, type, amount, category, and the same account and name) is reported as a possible duplicate.
// - update: three-way merge per field (before = what the phone started from, after = the phone's, current = the
//   Sheet's). Fields only one side changed merge by themselves; a field both changed differently is a conflict.
//   A row the other person deleted is a conflict too.
// - delete: refused (conflict) when the other person changed the row since; otherwise deleted the way
//   DELETE /api/setup/... does (a row in use is made inactive instead).
// - settings rows are keyed by `key`; 'ledger_dismissed' (a list) merges as a set and never conflicts.
// - a change sent again (the answer to an earlier sync never reached the phone) is recognised by its cid and not
//   applied twice (Script Property syncdev:<device> remembers the inserts of the last sync of each device).
// - order does not matter (Dec 2026, a tester lost entries): a change that names a temporary id made by a LATER change
//   of this request waits until that row is in, then goes. A temporary id nobody can map any more (its row never
//   reached Google) never costs the row that names it: that link is left empty (a category, an account, a purchase
//   refunded, a Bomb paid…) and the row goes in; an edit of such a row puts the row in as it is now.
// - a payment for a repeat or a Bomb (a done row) that meets the row still waiting for it (same source_ref) takes that
//   row's place with everything it says; it is never squeezed into the waiting row's blanks.
// - a change that can't be applied at all (unknown table, a name clash) is listed in `errors` [{cid, error}] and left
//   alone; the phone keeps it and tries again (it is never thrown away there).

const SYNC_REFS_ = { category_id: 'categories', account_id: 'accounts', to_account_id: 'accounts', pays_to: 'accounts', person_id: 'people',
  owner_id: 'people', borrower_id: 'people', loan_id: 'loans', savings_id: 'savings_places',
  place_id: 'savings_places', for_id: 'people', event_id: 'events', refund_of: 'entries',
  card_id: 'debit_cards', replaces: 'debit_cards' };
const SYNC_DEVICE_KEEP_ = 250;          // inserts remembered per device for "sent again"
const SYNC_DEVICE_MAX_CHARS_ = 8500;    // a Script Property value holds 9 kB

function syncRoutes_() {
  return [
    ['POST', /^\/api\/sync$/, syncRoute_],
  ];
}

function syncProps_() {
  return PropertiesService.getScriptProperties();
}

function syncSeqNow_() {
  return Number(syncProps_().getProperty('SYNC_SEQ')) || 0;
}

/** ISO time at which SYNC_SEQ reached `since` ('' = before anything we remember: every row counts as newer). */
function syncSinceTime_(since) {
  if (!(since > 0)) return '';
  let log = [];
  try {
    log = JSON.parse(syncProps_().getProperty('SYNC_SEQ_LOG') || '[]');
  } catch (e) {
    log = [];
  }
  let at = '';
  (Array.isArray(log) ? log : []).forEach(x => { if (Array.isArray(x) && x[0] <= since) at = String(x[1] || ''); });
  return at;
}

function syncDeviceKey_(device) {
  const d = String(device || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
  return d ? 'syncdev:' + d : '';
}

function syncDeviceRead_(key) {
  if (!key) return [];
  try {
    const rec = JSON.parse(syncProps_().getProperty(key) || 'null');
    return rec && Array.isArray(rec.ins) ? rec.ins : [];
  } catch (e) {
    return [];
  }
}

function syncDeviceWrite_(key, old, ins) {
  if (!key || (!old.length && !ins.length)) return;
  let list = ins.slice(Math.max(0, ins.length - SYNC_DEVICE_KEEP_));
  let text = JSON.stringify({ at: new Date().toISOString(), ins: list });
  while (text.length > SYNC_DEVICE_MAX_CHARS_ && list.length) {
    list = list.slice(Math.ceil(list.length / 4));
    text = JSON.stringify({ at: new Date().toISOString(), ins: list });
  }
  if (!list.length) syncProps_().deleteProperty(key);
  else syncProps_().setProperty(key, text);
}

// ------------------------------------------------------------------ helpers
function syncCol_(table, f) {
  return SCHEMA_[table].filter(c => c[0] === f)[0] || null;
}

function syncIdKey_(v) {
  return String(Number(v));
}

/** Real id for a temporary (negative) one, from this request's inserts. Other values pass through. A temporary id a
 *  later change of this request inserts: an error marked `later` (the change waits for it). soft: one nobody knows is
 *  null (a link to a row that never reached Google) instead of an error. */
function syncMapId_(st, table, v, soft) {
  if (v === null || v === undefined || v === '' || typeof v === 'boolean') return v;
  const n = Number(v);
  if (!(n < 0)) return v;
  const m = st.idmap[table] && st.idmap[table][syncIdKey_(n)];
  if (m !== undefined) return m;
  if (st.coming && st.coming.has(table + ':' + syncIdKey_(n))) { const e = ApiError_('Temporary id ' + n + ' in ' + table + ' comes later'); e.later = true; throw e; }
  if (soft) { st.loose = (st.loose || 0) + 1; return null; }
  throw ApiError_('Unknown temporary id ' + n + ' in ' + table);
}

/** settings 'events' (p100, per person p101): the default events and the ones asked about may be events made offline.
 *  An event that never reached Google (made and deleted offline) is dropped rather than stopping the sync. */
function syncMapEventsSetting_(st, text) {
  const raw = syncParse_(text, null);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return text;
  const v = eventsSet_(raw);
  const one = x => { if (!(Number(x) < 0)) return x; try { return syncMapId_(st, 'events', x); } catch (e) { if (e.later) throw e; return null; } };
  Object.keys(v.def).forEach(k => { v.def[k] = one(v.def[k]) || 0; });
  Object.keys(v.asked).forEach(k => { v.asked[k] = v.asked[k].map(one).filter(x => x !== null); });
  return JSON.stringify(v);
}

function syncMapDismissed_(st, list) {
  return (Array.isArray(list) ? list : []).map(x => {
    const m = /^rec:(-\d+):(.*)$/.exec(String(x)), b = /^one:(-\d+)$/.exec(String(x));
    const r = m ? syncMapId_(st, 'recurring', m[1], true) : b ? syncMapId_(st, 'planned_items', b[1], true) : 0;
    return m ? (r === null ? null : 'rec:' + r + ':' + m[2]) : b ? (r === null ? null : oneRef_(r)) : x;
  }).filter(x => x !== null);
}

function syncParse_(text, dflt) {
  try {
    return JSON.parse(text);
  } catch (e) {
    return dflt;
  }
}

/** A row from the phone with its references remapped (a copy; `id` is left alone). */
function syncMapRow_(st, table, row) {
  if (!row || typeof row !== 'object') return null;
  const out = Object.assign({}, row);
  Object.keys(SYNC_REFS_).forEach(f => {
    if (has_(out, f)) out[f] = syncMapId_(st, SYNC_REFS_[f], out[f], true);
  });
  if (table === 'entries' && typeof out.source_ref === 'string') {
    const m = /^rec:(-\d+):(.*)$/.exec(out.source_ref);
    if (m) { const r = syncMapId_(st, 'recurring', m[1], true); out.source_ref = r === null ? '' : 'rec:' + r + ':' + m[2]; }
    const b = /^one:(-\d+)$/.exec(out.source_ref);
    if (b) { const r = syncMapId_(st, 'planned_items', b[1], true); out.source_ref = r === null ? '' : oneRef_(r); }
  }
  if (table === 'settings' && String(out.key) === LEDGER_DISMISSED_ && typeof out.value === 'string') {
    const list = syncParse_(out.value, null);
    if (Array.isArray(list)) out.value = JSON.stringify(syncMapDismissed_(st, list));
  }
  if (table === 'settings' && String(out.key) === 'events' && typeof out.value === 'string') out.value = syncMapEventsSetting_(st, out.value);
  return out;
}

function syncRemember_(st, table, temp, real) {
  if (temp === null || temp === undefined || temp === '') return;
  if (!st.idmap[table]) st.idmap[table] = {};
  st.idmap[table][syncIdKey_(temp)] = real;
}

function syncTheirs_(st, table, key, kind, cid, extra) {
  const m = st.db.rowMeta_(table, key) || { at: '', by: '' };
  return Object.assign({ cid, kind, table, key, theirs: st.db.get(table, key), theirs_at: m.at, theirs_by: m.by },
    extra || {});
}

// ------------------------------------------------------------------ one change
/** settings a phone may send: what the screens may write (setup.js settingAllowed_) and the ones the engine writes
 *  itself (loan_recs: older loans' Recurring EMIs made, ledger-due.js; refused until 2026-12-21, which left the change
 *  waiting on every phone). 'gold' is one, but only its signed marks are taken, each checked (gold.js). Anything else is
 *  refused and stays waiting on the phone that sent it. */
const syncSettingAllowed_ = k => k === 'gold' || (settingAllowed_(k) || k === 'cats_ready' || k === LEDGER_DISMISSED_ || k === LOOK_KEPT_ || k === LOAN_RECS_KEY_);

function syncOne_(st, ch, cid) {
  const table = String(ch.table || '');
  if (!has_(SCHEMA_, table) || EXPORT_TABLES_.indexOf(table) < 0) throw ApiError_('Unknown table: ' + table);
  const keyed = SCHEMA_[table][0][1] === 'key';
  if (table === 'settings') {                                    // only the settings the app itself writes
    const k = String(ch.key != null ? ch.key : ((ch.after || ch.before || {}).key || ''));
    if (!syncSettingAllowed_(k)) throw ApiError_("This setting can't be changed from a phone: " + k);
    if (k === 'gold') { const v = syncParse_((ch.after || {}).value, ch.after && ch.after.value); goldMerge_(st.db, v && v.marks); return {}; }   // never by hand: only marks the script signed
  }
  const before = ch.before ? syncMapRow_(st, table, ch.before) : null;
  const after = ch.after ? syncMapRow_(st, table, ch.after) : null;
  if (!before && !after) throw ApiError_('A change needs a before or an after');
  if (after) SCHEMA_[table].forEach(c => {                         // a number no family has (1e308): refused, never stored
    const v = after[c[0]];
    if (isNumKind_(c[1]) && typeof v === 'number' && (!isFinite(v) || Math.abs(v) > NUM_MAX_)) throw ApiError_(label_(c[0]) + ' is too large');
  });
  if (!before) return syncInsert_(st, cid, table, keyed, ch.key, after);
  const rawKey = ch.key !== undefined && ch.key !== null ? ch.key : (keyed ? before.key : before.id);
  if (!keyed && Number(rawKey) < 0 && syncMapId_(st, table, rawKey, true) === null) {
    // a row made on the phone whose insert never reached Google: an edit puts it in as it is now; a delete is done
    if (!after) return {};
    return syncInsert_(st, cid, table, keyed, rawKey, after);
  }
  const key = keyed ? String(rawKey) : Number(syncMapId_(st, table, rawKey));
  if (!keyed && !(key > 0)) throw ApiError_('Bad key ' + rawKey + ' in ' + table);
  const kn = SCHEMA_[table][0][0];
  before[kn] = key;                                              // a temporary id in the row itself -> the real one
  if (after) after[kn] = key;
  if (!after) return syncDelete_(st, cid, table, key, before);
  return syncUpdate_(st, cid, table, key, before, after);
}

function syncInsert_(st, cid, table, keyed, rawKey, after) {
  const db = st.db;
  const cols = SCHEMA_[table];
  if (keyed) {                                                   // settings: by key
    const key = String(rawKey !== undefined && rawKey !== null ? rawKey : after.key);
    if (!key) throw ApiError_('A setting needs a key');
    if (!db.get(table, key)) {
      const obj = Object.assign({}, after, { key });
      db.insert(table, obj);
      return {};
    }
    return syncUpdate_(st, cid, table, key, { key, value: null }, Object.assign({}, after, { key }));
  }
  const temp = rawKey !== undefined && rawKey !== null ? rawKey : after.id;
  const norm = f => coerceVal_(syncCol_(table, f), after[f]);
  let same = null;
  (UNIQUE_[table] || []).forEach(u => {
    if (same || !u.every(f => has_(after, f))) return;
    same = db.all_(table).filter(r => u.every(f => uniqKey_(r[f]) === uniqKey_(norm(f))))[0] || null;   // "Food" and "food": one row
  });
  if (!same && table === 'entries' && !isBlank_(after.source_ref)) {
    same = db.all_('entries').filter(r => r.source_ref === norm('source_ref'))[0] || null;
  }
  if (same && table === 'entries' && same.status === 'pending' && norm('status') === 'done') {
    // the phone paid it (a repeat confirmed, a Bomb paid) while the row waiting for it was made here too: the payment
    // takes the waiting row's place, with everything the phone says (amount, day, account…), never only its blanks
    syncRemember_(st, table, temp, same.id);
    const patch = {};
    cols.forEach(c => { const f = c[0]; if (c !== cols[0] && has_(after, f)) patch[f] = norm(f); });
    rowRefuse_(db, table, same, Object.assign({}, same, patch));   // the checks of rowcheck.js: never a row made worse
    db.update(table, same.id, patch);
    return {};
  }
  if (same) {                                                    // made on both phones: one row
    syncRemember_(st, table, temp, same.id);
    const patch = {};
    cols.forEach(c => {
      const f = c[0];
      if (c === cols[0] || !has_(after, f)) return;
      const v = norm(f);
      if (isBlank_(same[f]) && !isBlank_(v)) patch[f] = v;
    });
    if (has_(after, 'active') && norm('active') === 1 && same.active === 0) patch.active = 1;
    rowRefuse_(db, table, same, Object.assign({}, same, patch));
    if (Object.keys(patch).length) db.update(table, same.id, patch);
    return {};
  }
  const obj = Object.assign({}, after);
  delete obj.id;
  const row = {};                                                // as it would be stored: refused if it isn't a row RuPeace makes
  cols.forEach(c => { if (c !== cols[0]) row[c[0]] = coerceVal_(c, obj[c[0]]); });
  rowRefuse_(db, table, null, row);
  limitsBeforeInsert_(db, table, obj);                           // the free limits (limits.js): refused, it is set aside
  const id = db.insert(table, obj);
  syncRemember_(st, table, temp, id);
  st.inserted.push([cid, table, temp === undefined ? null : temp, id]);
  if (table === 'entries') st.newEntries.push(id);
  const res = {};
  if (table === 'entries') {
    const e = db.get('entries', id);
    const me = String(st.me || '');
    const dup = db.rowsWithMeta_('entries').filter(x => x.row.id !== id && x.by !== '' && String(x.by) !== me &&
      x.at > st.sinceAt && x.row.date === e.date && x.row.type === e.type && x.row.amount === e.amount &&
      x.row.category_id === e.category_id && syncSameSpend_(x.row, e))[0];
    if (dup) res.duplicate = { cid, table, key: id, of: dup.row.id, of_by: dup.by, of_at: dup.at };
  }
  return res;
}
// two people's rows look like the same spend only if the account and the name agree too (a name left empty, or one
// inside the other like "Dinner" and "dinner out", agrees): a ₹20 tea and a ₹20 auto the same day are two spends
function syncSameSpend_(a, b) {
  const acc = x => (isBlank_(x.account_id) ? 0 : Number(x.account_id));
  if (acc(a) && acc(b) && acc(a) !== acc(b)) return false;
  const nm = x => lowerAscii_(String(x.description || '')).replace(/[^a-z0-9]+/g, ' ').trim();
  const x = nm(a), y = nm(b);
  return !x || !y || x.indexOf(y) >= 0 || y.indexOf(x) >= 0;
}

/** a setting that is a JSON list used as a set: the Sheet's list (cur) with what this phone added since `before` put in
 *  and what it dropped taken out. Anything that is not a list reads as empty. */
function syncMergeSet_(before, after, cur) {
  const arr = v => { const x = syncParse_(v, []); return Array.isArray(x) ? x : []; };
  const b = arr(before.value), a = arr(after.value);
  const next = arr(cur.value).filter(x => !(b.indexOf(x) >= 0 && a.indexOf(x) < 0));
  a.forEach(x => { if (b.indexOf(x) < 0 && next.indexOf(x) < 0) next.push(x); });
  return next;
}

function syncUpdate_(st, cid, table, key, before, after) {
  const db = st.db;
  const cols = SCHEMA_[table];
  const cur = db.get(table, key);
  if (!cur) return { conflict: { cid, kind: 'deleted_theirs', table, key, mine: after, theirs: null, theirs_at: '', theirs_by: '' } };
  if (table === 'settings' && String(key).indexOf('learn.') === 0) return syncMergeLearn_(db, key, before, after, cur);
  if (table === 'settings' && key === 'events') return syncMergeEvents_(db, before, after, cur);
  if (table === 'settings' && key === LEDGER_DISMISSED_) {      // a set: add what they added, drop what they dropped
    const text = JSON.stringify(dismissedTrim_(db, syncMergeSet_(before, after, cur), false));
    if (text !== cur.value) db.update(table, key, { value: text });
    return {};
  }
  if (table === 'settings' && key === LOOK_KEPT_) {             // what was kept as it is: a set too (rowcheck.js)
    const text = JSON.stringify(syncMergeSet_(before, after, cur).slice(-500));
    if (text !== cur.value) db.update(table, key, { value: text });
    return {};
  }
  const patch = {}, fields = [];
  cols.forEach(c => {
    const f = c[0];
    if (c === cols[0] || !has_(after, f)) return;
    const mine = coerceVal_(c, after[f]);
    const was = coerceVal_(c, has_(before, f) ? before[f] : undefined);
    if (mine === was) return;                            // the phone didn't change it
    if (cur[f] === was) patch[f] = mine;                 // only the phone changed it
    else if (cur[f] === mine) return;                    // both made the same change
    else fields.push({ name: f, before: has_(before, f) ? before[f] : null, mine: after[f], theirs: cur[f] });
  });
  if (Object.keys(patch).length) {
    if (table !== 'settings') rowRefuse_(db, table, cur, Object.assign({}, cur, patch));   // the row as it would be after
    db.update(table, key, patch);
  }
  if (fields.length) return { conflict: syncTheirs_(st, table, key, 'field', cid, { fields }) };
  return {};
}

/* settings 'events' (p100; per person p101) {v, def: {person: id}, asked: {person: [ids]}}: two phones answering the event
   questions never conflict. Each person's default the phone changed wins, the rest stay; asked is a set per person (what
   either asked about stays asked); v only goes up. */
function syncMergeEvents_(db, before, after, cur) {
  const obj = x => eventsSet_(typeof x === 'string' ? syncParse_(x, null) : x);
  const b = obj(before.value), a = obj(after.value), c = obj(cur.value);
  const def = Object.assign({}, c.def);
  Object.keys(a.def).forEach(k => { if (a.def[k] !== b.def[k]) def[k] = a.def[k]; });
  Object.keys(b.def).forEach(k => { if (!Object.prototype.hasOwnProperty.call(a.def, k)) delete def[k]; });
  const asked = {};
  Object.keys(c.asked).concat(Object.keys(a.asked)).forEach(k => {
    const l = (c.asked[k] || []).slice(); (a.asked[k] || []).forEach(x => { if (l.indexOf(x) < 0) l.push(x); }); asked[k] = l.slice(-60);
  });
  const text = JSON.stringify({ v: Math.max(a.v, c.v), def, asked });
  if (text !== cur.value) db.update('settings', 'events', { value: text });
  return {};
}

/* learn.<person id> {c: {payee: [type, category id, savings id]}, a: {card digits: account id}}: what one person's bank
   messages taught RuPeace, so a new phone starts knowing it. Merged entry by entry (a person may have two phones): what
   the phone added or changed wins, what it dropped goes, the rest stays. Never a conflict. Each part keeps its newest
   SYNC_LEARN_MAX_ entries, so the cell stays far below the Sheet's 50,000 characters. */
const SYNC_LEARN_MAX_ = 600;
function syncMergeLearn_(db, key, before, after, cur) {
  const obj = v => { const o = typeof v === 'string' ? syncParse_(v, null) : v; return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; };
  const b = obj(before.value), a = obj(after.value), c = obj(cur.value), next = {};
  ['c', 'a', 'f', 'e'].forEach(part => {   // f: payee -> who its last 4 spends were for; e: "<event id>|<payee>" taken off that event (p97)
    const bp = obj(b[part]), ap = obj(a[part]), out = Object.assign({}, obj(c[part]));
    Object.keys(bp).forEach(k => { if (!has_(ap, k)) delete out[k]; });
    Object.keys(ap).forEach(k => { if (!has_(bp, k) || JSON.stringify(ap[k]) !== JSON.stringify(bp[k])) { delete out[k]; out[k] = ap[k]; } });
    const ks = Object.keys(out);
    ks.slice(0, Math.max(0, ks.length - SYNC_LEARN_MAX_)).forEach(k => delete out[k]);
    next[part] = out;
  });
  const text = JSON.stringify(next);
  if (text !== cur.value) db.update('settings', key, { value: text });
  return {};
}

function syncDelete_(st, cid, table, key, before) {
  const db = st.db;
  const cur = db.get(table, key);
  if (!cur) return {};                                           // already gone
  const changed = SCHEMA_[table].some(c => has_(before, c[0]) && coerceVal_(c, before[c[0]]) !== cur[c[0]]);
  if (changed) return { conflict: syncTheirs_(st, table, key, 'edited_theirs', cid) };
  if (has_(SETUP_TABLES_, table)) {                              // same rules as DELETE /api/setup/<table>/<id>
    setupDelete_({ groups: { table, id: String(key) }, db, body: {}, q: {} });
  } else if (table === 'entries') {                              // same as DELETE /api/ledger/<id>: never made again, refunds let go
    ledgerDeleteRow_(db, cur);
  } else {
    db.remove(table, key);
  }
  return {};
}

// ------------------------------------------------------------------ the route
function syncRoute_(ctx) {
  const db = ctx.db, body = ctx.body;
  db.enableMeta_();                                              // first sync: every tab gets _at/_by
  const since = Number(body.since) || 0;
  const changes = Array.isArray(body.changes) ? body.changes : [];
  const devKey = syncDeviceKey_(body.device);
  const old = syncDeviceRead_(devKey);
  const done = new Map(old.map(x => [x[0], x]));
  const st = { db, idmap: {}, inserted: [], newEntries: [], sinceAt: syncSinceTime_(since),
    me: typeof AUTH_ !== 'undefined' ? AUTH_.person : null };
  const out = { applied: [], conflicts: [], duplicates: [], errors: [] };
  // the temporary ids this request inserts, so a change naming one before its row is in can wait for it
  st.coming = new Set();
  changes.forEach(ch => {
    if (!ch || typeof ch !== 'object' || ch.before || !ch.after || !has_(SCHEMA_, String(ch.table || ''))) return;
    const k = ch.key !== undefined && ch.key !== null ? ch.key : ch.after.id;
    if (Number(k) < 0) st.coming.add(String(ch.table) + ':' + syncIdKey_(k));
  });
  const one = ch => {
    const cid = String(ch.cid || '');
    const prev = cid ? done.get(cid) : null;
    if (prev) {                                                  // applied by an earlier sync: not twice
      syncRemember_(st, prev[1], prev[2], prev[3]);
      st.inserted.push(prev);
      out.applied.push(cid);
      if (prev[2] !== null && prev[2] !== undefined) st.coming.delete(prev[1] + ':' + syncIdKey_(prev[2]));
      return true;
    }
    try {
      const r = syncOne_(st, ch, cid);
      if (r.conflict) out.conflicts.push(r.conflict);
      else out.applied.push(cid);
      if (r.duplicate) out.duplicates.push(r.duplicate);
    } catch (e) {
      if (e && e.later) return false;                            // waits for a row a later change of this request makes
      if (!(e && (e.apiError || e.integrity))) console.error((e && e.stack) || e);
      const msg = e && e.integrity ? 'That name already exists' : String((e && e.message) || e);
      out.errors.push({ cid, error: msg });
    }
    if (!ch.before && ch.after && Number(ch.key) < 0) st.coming.delete(String(ch.table) + ':' + syncIdKey_(ch.key));   // in, or refused: nobody waits for it
    return true;
  };
  let wait = changes.filter(ch => ch && typeof ch === 'object');
  for (let pass = 0; wait.length && pass < 50; pass++) {
    const next = wait.filter(ch => !one(ch));
    if (next.length === wait.length) { st.coming = new Set(); }    // waiting on each other: links nobody can map stay empty
    wait = next;
  }
  // a repeat or Bomb row this phone made offline, still to confirm, that was deleted on another phone meanwhile is not
  // made again by this phone's older copy (one it confirmed is real money and stays)
  const dismissed = dismissedSet_(db);
  st.newEntries.forEach(id => {
    const e = db.get('entries', id);
    if (e && e.status === 'pending' && e.source_ref && dismissed.has(e.source_ref)) db.remove('entries', id);
  });
  const by = syncWhoChanged_(db, st);                            // before commit stamps this request's own rows
  const snapshot = exportAll_({ db }).tables;                    // from memory, before commit drops the cache
  db.commit();
  if (typeof bkMaybeDaily_ === 'function' && typeof UrlFetchApp !== 'undefined') bkMaybeDaily_(db);   // the first sync of the day saves a backup in Drive (not on a phone: it backs up itself)
  syncDeviceWrite_(devKey, old, st.inserted.filter(x => x[0]));
  const seq = syncSeqNow_();
  return { seq, idmap: st.idmap, applied: out.applied, conflicts: out.conflicts, duplicates: out.duplicates,
    errors: out.errors, tables: seq !== since || out.applied.length ? snapshot : null, by };
}
/** the rows another person's phone changed since this phone's last sync: [[table, key, person id]] (at most 400), so the
 *  app log can say whose phone changed what (core/applog.js "others"). Ids only: names stay on the phones. */
function syncWhoChanged_(db, st) {
  if (!st.sinceAt) return [];
  const out = [];
  try {
    Object.keys(SCHEMA_).forEach(t => {
      if (out.length >= 400) return;
      db.rowsWithMeta_(t).forEach(x => {
        if (out.length >= 400 || !x.at || x.at <= st.sinceAt || x.by === '' || x.by == null) return;   // the person's own other phone too
        out.push([t, x.row.id != null ? x.row.id : x.row.key, x.by]);
      });
    });
  } catch (e) { /* who changed what is a nicety: never stops a sync */ }
  return out;
}

// ---- google/server/util.js
// google/server/util.js — small helpers (values, dates, rounding) shared by the server code.
// Apps Script concatenates every server file into one global scope: only declarations live at the top level, and
// every name ends in "_" so it can't be called from outside (api() in auth.js is the only entry).

// per-request memo; shareDb/db: one Sheet read per batch (apiBatch).
// Local mode (the phone's engine, OFFLINE.md): localIds -> new rows get temporary negative ids; capture = [] -> every
// commit pushes {table, key, before, after} per row it really changed. Both are off on the server.
const REQ_ = { today: null, shareDb: false, db: null, localIds: false, capture: null };

function ApiError_(message) {   // like fin.db.ApiError: a plain sentence the user should read
  const e = new Error(message);
  e.apiError = true;
  return e;
}

function today_() {
  if (!REQ_.today) {
    const tz = Session.getScriptTimeZone() || 'Asia/Kolkata';
    REQ_.today = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  }
  return REQ_.today;
}

function nowUtc_() {            // SQLite CURRENT_TIMESTAMP: 'YYYY-MM-DD HH:MM:SS' in UTC
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

function pad_(n, w) {
  let s = String(n);
  while (s.length < w) s = '0' + s;
  return s;
}

function has_(obj, k) {
  return obj !== null && obj !== undefined && Object.prototype.hasOwnProperty.call(obj, k);
}

function isBlank_(v) {          // Python: v in (None, "")
  return v === null || v === undefined || v === '';
}

function isDate_(v) {
  return Object.prototype.toString.call(v) === '[object Date]';
}

function pyTruthy_(v) {
  if (Array.isArray(v)) return v.length > 0;
  if (v instanceof Map || v instanceof Set) return v.size > 0;
  if (v && typeof v === 'object') return Object.keys(v).length > 0;
  return !!v;
}

function pyStr_(v) {            // Python str() for the values a JSON body can hold
  if (v === true) return 'True';
  if (v === false) return 'False';
  if (v === null || v === undefined) return 'None';
  return String(v);
}

function cap_(s) {              // Python str.capitalize()
  s = String(s);
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

function label_(field) {        // field.replace('_', ' ').capitalize()
  return cap_(String(field).replace(/_/g, ' '));
}

function lowerAscii_(s) {       // SQLite lower(): ASCII only
  return String(s === null || s === undefined ? '' : s).replace(/[A-Z]/g, c => c.toLowerCase());
}

function pyInt_(x) {            // Python int() of a float
  if (typeof x !== 'number') x = Number(x);
  if (x !== x) throw new Error('ValueError: cannot convert float NaN to integer');
  if (!isFinite(x)) throw new Error('OverflowError: cannot convert float infinity to integer');
  return Math.trunc(x);
}

// --- values: num iso month_str need choice ref_id
const NUM_MAX_ = 1e12;            // ₹1 lakh crore: no family's number is bigger; anything past it is a typo or junk
function num_(v, dflt, field) {
  if (isBlank_(v)) return dflt;
  const s = pyStr_(v).replace(/,/g, '').replace(/₹/g, '').trim();
  // "nan" and "inf" are numbers to Python but not to money: one of them turned every total and balance into nothing
  if (!/^[+-]?(\d(_?\d)*(\.(\d(_?\d)*)?)?|\.\d(_?\d)*)([eE][+-]?\d(_?\d)*)?$/.test(s)) {
    throw ApiError_(label_(field || 'value') + ' must be a number');
  }
  const n = Number(s.replace(/_/g, ''));
  if (!isFinite(n) || Math.abs(n) > NUM_MAX_) throw ApiError_(label_(field || 'value') + ' is too large');
  return n;
}

function daysIn_(y, m) {        // m = 1..12
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function iso_(v, field, required) {
  field = field || 'date';
  if (required === undefined) required = true;
  if (isBlank_(v)) {
    if (required) throw ApiError_(label_(field) + ' is required');
    return '';
  }
  let s = pyStr_(v).trim();
  const m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(s);    // dd-mm-yyyy typed in the sheet
  if (m) s = m[3] + '-' + pad_(Number(m[2]), 2) + '-' + pad_(Number(m[1]), 2);
  s = s.slice(0, 10);
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s) || /^(\d{4})(\d{2})(\d{2})$/.exec(s);
  if (d) {
    const y = Number(d[1]), mo = Number(d[2]), dd = Number(d[3]);
    if (y >= 1 && mo >= 1 && mo <= 12 && dd >= 1 && dd <= daysIn_(y, mo)) {
      if (y < 1900 || y > 2200) throw ApiError_(label_(field) + ' must be between 1900 and 2200');
      return d[1] + '-' + d[2] + '-' + d[3];
    }
  }
  throw ApiError_(label_(field) + ' must be a date (dd-mm-yyyy)');
}

function monthStr_(v, field, required) {
  field = field || 'month';
  if (required === undefined) required = true;
  if (isBlank_(v)) {
    if (required) throw ApiError_(label_(field) + ' is required');
    return '';
  }
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(pyStr_(v))) throw ApiError_(label_(field) + ' must be a month (YYYY-MM)');
  const y = Number(pyStr_(v).slice(0, 4));
  if (y < 1900 || y > 2200) throw ApiError_(label_(field) + ' must be between 1900 and 2200');
  return pyStr_(v);
}

function reqLabel_(k) {         // k.replace('_id', '').replace('_', ' ').capitalize()
  return cap_(String(k).split('_id').join('').replace(/_/g, ' '));
}

function choice_(v, allowed, field) {
  if (allowed.indexOf(v) < 0) throw ApiError_(label_(field) + ' must be one of: ' + allowed.join(', '));
  return v;
}

function refId_(v) {            // int(v) if v not in (None, "", 0, "0") else None
  if (isBlank_(v) || v === 0 || v === '0' || v === false) return null;
  if (v === true) return 1;
  if (typeof v === 'number') return pyInt_(v);
  const s = String(v).trim();
  if (/^[+-]?\d(_?\d)*$/.test(s)) return parseInt(s.replace(/_/g, ''), 10);
  throw new Error("ValueError: invalid literal for int() with base 10: '" + v + "'");
}

// --- months: index = year * 12 + month - 1
function mi_(s) {
  return Number(String(s).slice(0, 4)) * 12 + Number(String(s).slice(5, 7)) - 1;
}

function ms_(i) {
  return pad_(Math.floor(i / 12), 4) + '-' + pad_((i % 12) + 1, 2);
}

function monthStart_(i) {
  return ms_(i) + '-01';
}

function monthEnd_(i) {
  return ms_(i) + '-' + pad_(daysIn_(Math.floor(i / 12), (i % 12) + 1), 2);
}

function emi_(principal, rate, n) {
  const i = rate / 1200;
  if (n <= 0) return 0.0;
  if (i === 0) return principal / n;
  const f = Math.pow(1 + i, n);
  return principal * i * f / (f - 1);
}

function dateRange_(q) {        // from/to from the query string (dd-mm-yyyy or ISO); defaults to this month
  const cur = mi_(today_());
  const frm = iso_(q.from, 'from', false) || monthStart_(cur);
  const to = iso_(q.to, 'to', false) || monthEnd_(cur);
  if (to < frm) throw ApiError_("'To' is before 'From'");
  return [frm, to];
}

// --- numbers exactly like Python
function pyRound_(x, n) {       // round(x, n): correctly rounded, ties to even
  if (typeof x !== 'number' || !isFinite(x)) return x;
  const ax = Math.abs(x);
  if (ax >= 1e21) return x;
  const s = ax.toFixed(100);
  const dot = s.indexOf('.');
  const tail = s.slice(dot + 1 + n);
  let r;
  if (/^50*$/.test(tail)) {
    const digits = Number(s.slice(0, dot) + s.slice(dot + 1, dot + 1 + n));
    r = (digits % 2 === 0 ? digits : digits + 1) / Math.pow(10, n);
  } else {
    r = Number(ax.toFixed(n));
  }
  return x < 0 ? -r : r;
}

function pySum_(xs) {           // Python 3.12+ sum() of floats (Neumaier); also SQLite SUM() on REAL columns
  let s = 0, c = 0;
  for (const x of xs) {
    const t = s + x;
    if (Math.abs(s) >= Math.abs(x)) c += (s - t) + x;
    else c += (x - t) + s;
    s = t;
  }
  if (c && isFinite(c)) s += c;
  return s;
}

function r2_(v) {               // money to 2 places; empty reads as 0
  return pyRound_(v || 0.0, 2);
}

function mapAdd_(map, k, v) {
  map.set(k, (map.has(k) ? map.get(k) : 0.0) + v);
}

function mapGet_(map, k, dflt) {
  return map.has(k) ? map.get(k) : dflt;
}

// --- SQLite ORDER BY: NULL < numbers < text; text compares by code unit (BINARY)
function sqlCmp_(a, b) {
  const rank = v => (v === null || v === undefined ? 0 : typeof v === 'number' ? 1 : 2);
  const ra = rank(a), rb = rank(b);
  if (ra !== rb) return ra - rb;
  if (ra === 0) return 0;
  return a < b ? -1 : a > b ? 1 : 0;
}

function orderBy_(rows, keys) {  // keys: [[col], [col, true = DESC], ...]; ties keep the input order
  return rows.map((r, i) => [r, i]).sort((x, y) => {
    for (const k of keys) {
      const c = sqlCmp_(x[0][k[0]], y[0][k[0]]);
      if (c) return k[1] ? -c : c;
    }
    return x[1] - y[1];
  }).map(x => x[0]);
}

function maxOf_(xs, dflt) {
  let m = null;
  xs.forEach(x => { if (m === null || x > m) m = x; });
  return m === null ? dflt : m;
}

/** the next free place at the end of a table's list: the biggest sort + 1 */
function nextSort_(db, table) {
  return (maxOf_(db.all_(table).map(r => r.sort), 0) || 0) + 1;
}

function minOf_(xs, dflt) {
  let m = null;
  xs.forEach(x => { if (m === null || x < m) m = x; });
  return m === null ? dflt : m;
}

// ---- google/client/engine/main.js
/* RuPeace local engine — the end of engine.js (after shim.js and every google/server/*.js).
   RPEngine.create(tables, {person, localIds}) runs the server's own code on a copy of all tables kept on this device:
     .api(method, url, body) -> {ok: true, data, changes} | {ok: false, error}
        changes: the rows this call inserted, changed or deleted, [{table, key, before, after}] (from REQ_.capture)
     .tables() -> every table, in the shape of GET /api/export (and of the snapshot POST /api/sync answers)
   New rows get temporary negative ids (REQ_.localIds) so two phones never hand out the same id. */

// Rows created on this device have negative ids until Google gives them real ones; the routes must accept them.
// The server's routes say (-?\d+) already; this only catches a route added later with a plain (\d+).
const RP_SERVER_ROUTES_ = routes_;
let RP_ROUTES_ = null;
routes_ = function () {
  if (!RP_ROUTES_) {
    RP_ROUTES_ = RP_SERVER_ROUTES_().map(r => {
      const src = r[1].source.split('(\\d+)').join('(-?\\d+)');
      return [r[0], src === r[1].source ? r[1] : new RegExp(src, r[1].flags)].concat(r.slice(2));
    });
  }
  return RP_ROUTES_;
};

const RPEngine_ = (function () {
  const clone = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  // the hooks google/server/db.js has for local mode (Contract 1); without them local mode is not safe
  const hooks = {
    localIds: /localIds/.test(String(DbConn_.prototype.insert)),
    capture: /capture/.test(String(DbConn_.prototype.commit)),
    sync: typeof routes_ === 'function' && RP_SERVER_ROUTES_().some(r => r[1].test('/api/sync')),
  };

  /** Builds the in-memory spreadsheet from export-shaped tables (settings values are JSON, like /api/import). */
  function fill(ss, tables) {
    Object.keys(SCHEMA_).forEach(name => {
      const cols = SCHEMA_[name];
      const header = cols.map(c => c[0]);
      const formats = cols.map(c => (isNumKind_(c[1]) ? 'General' : '@'));
      const list = (tables && Array.isArray(tables[name])) ? tables[name] : [];
      const rows = list.map(r => cols.map(c => {
        let v = r ? r[c[0]] : undefined;
        if (name === 'settings' && c[0] === 'value') v = JSON.stringify(v === undefined ? null : v);
        if (v === undefined || v === null) return '';
        if (isNumKind_(c[1])) return typeof v === 'number' ? v : (v === '' ? '' : (isFinite(Number(v)) ? Number(v) : String(v)));
        return String(v);
      }));
      ss.fill(name, header, rows, formats);
    });
  }

  /* the family file this phone's copy belongs to: Gold is for one family (google/server/gold.js) */
  let familyFile = '';

  function create(tables, opts) {
    opts = opts || {};
    const state = { ss: new RPShim_.Spreadsheet(), props: new Map(), cache: new Map() };
    fill(state.ss, tables);
    const localIds = opts.localIds !== false;
    let person = opts.person == null ? null : Number(opts.person);

    /* floor: {table: lowest temp id already used} (RPLocal: ids a recent sync turned into real ones), so new rows go below */
    function api(method, url, body, floor) {
      RPShim_.use(state);
      GOLD_ENV_.file = familyFile;
      REQ_.shareDb = false;
      REQ_.db = null;
      REQ_.localIds = localIds && floor ? { floor } : localIds;
      REQ_.capture = [];
      AUTH_.person = person;
      try {
        const res = apiRoute_(method, url, clone(body));
        if (!res || !res.ok) return { ok: false, error: (res && res.error) || 'Something went wrong' };
        return { ok: true, data: res.data, changes: clone(REQ_.capture || []) };
      } catch (e) {
        return { ok: false, error: 'Something went wrong: ' + ((e && e.message) || e) };
      } finally {
        REQ_.capture = null;
        REQ_.localIds = false;
        AUTH_.person = null;
        RPShim_.services.lock.held = false;
      }
    }

    return {
      api,
      tables() {
        const r = api('GET', '/api/export');
        return r.ok ? r.data.tables : null;
      },
      setPerson(p) { person = p == null ? null : Number(p); },
      hooks,
    };
  }

  /** The family's Sheet itself, tab by tab ({tab: [[header…], [row…]…]}, hidden _at/_by columns and all) and its
      properties ({key: value}), for a phone that is the server for one sync (google/client/drive.js).
      .api() as above; .grids() and .props() give the Sheet back after the call. */
  function createRaw(grids, props, opts) {
    opts = opts || {};
    const state = { ss: new RPShim_.Spreadsheet(), props: new Map(), cache: new Map() };
    Object.keys(props || {}).forEach(k => state.props.set(k, String(props[k])));
    Object.keys(grids || {}).forEach(name => {
      const g = grids[name] || [];
      const header = (g[0] || []).map(h => String(h == null ? '' : h));
      const cols = SCHEMA_[name] || [];
      const formats = header.map(h => { const c = cols.find(x => x[0] === h); return c && isNumKind_(c[1]) ? 'General' : '@'; });
      const rows = g.slice(1).map(r => header.map((_, j) => (r && r[j] !== undefined && r[j] !== null ? r[j] : '')));
      state.ss.fill(name, header, rows, formats);
    });
    let person = opts.person == null ? null : Number(opts.person);
    function api(method, url, body) {
      RPShim_.use(state);
      GOLD_ENV_.file = opts.file || familyFile;
      REQ_.shareDb = false; REQ_.db = null; REQ_.localIds = false; REQ_.capture = null;
      AUTH_.person = person;
      try {
        const res = apiRoute_(method, url, clone(body));
        if (!res || !res.ok) return { ok: false, error: (res && res.error) || 'Something went wrong' };
        return { ok: true, data: res.data };
      } catch (e) {
        return { ok: false, error: 'Something went wrong: ' + ((e && e.message) || e) };
      } finally {
        AUTH_.person = null;
        RPShim_.services.lock.held = false;
      }
    }
    function gridsOut() {
      const out = {};
      state.ss.getSheets().forEach(sh => {
        const lr = sh.getLastRow(), lc = sh.getLastColumn();
        out[sh.getName()] = lr && lc ? sh.getRange(1, 1, lr, lc).getValues() : [];
      });
      return out;
    }
    function propsOut() { const o = {}; state.props.forEach((v, k) => { o[k] = v; }); return o; }
    return { api, grids: gridsOut, props: propsOut };
  }

  return { create, createRaw, hooks, setFamily(id) { familyFile = String(id || ''); }, sha256Hex: t => RPShim_.sha256(t).map(b => ((b < 0 ? b + 256 : b) + 0x100).toString(16).slice(1)).join('') };
})();

root.RPEngine = RPEngine_;
if (typeof module !== 'undefined' && module.exports) module.exports.RPEngine = RPEngine_;
})(typeof window !== 'undefined' ? window : globalThis);

// ---- google/client/engine/store.js
/* RuPeace local engine — where this device keeps its copy (IndexedDB database "rupeace", object store "kv").
   Keys: meta {person, seq, lastSync, device}, synced (all tables as Google last sent them), pending (changes not yet
   confirmed by Google), conflicts (changes waiting for a person's decision), wv (the number of the last save of the
   waiting changes, see withBackup). Each key is written on its own, so a save after a quick entry writes only the
   short pending list, not every table.
   RPStore.idb() for the browser; RPStore.memory() for tests and when IndexedDB is blocked (private windows);
   RPStore.withBackup(store, localStorage) keeps a second copy of what has not reached Google yet. */
(function (root) {
'use strict';
const KEYS = ['meta', 'synced', 'pending', 'conflicts', 'wv'];

function memory(seed) {
  let data = seed ? JSON.parse(JSON.stringify(seed)) : {};
  return {
    kind: 'memory',
    async load() { return KEYS.some(k => data[k] !== undefined) ? JSON.parse(JSON.stringify(data)) : null; },
    async save(parts) { Object.keys(parts).forEach(k => { data[k] = JSON.parse(JSON.stringify(parts[k])); }); },
    async clear() { data = {}; },
    dump() { return JSON.parse(JSON.stringify(data)); },
  };
}

function idb(name) {
  name = name || 'rupeace';
  let dbp = null;
  const open = () => {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      let req;
      try { req = indexedDB.open(name, 1); } catch (e) { reject(e); return; }
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains('kv')) req.result.createObjectStore('kv'); };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => { db.close(); dbp = null; };
        resolve(db);
      };
      req.onerror = () => reject(req.error || new Error('IndexedDB would not open'));
      req.onblocked = () => reject(new Error('IndexedDB is blocked by another tab'));
    });
    dbp.catch(() => { dbp = null; });
    return dbp;
  };
  const tx = async (mode, fn) => {
    const db = await open();
    return new Promise((resolve, reject) => {
      const t = db.transaction('kv', mode);
      const st = t.objectStore('kv');
      const out = fn(st);
      t.oncomplete = () => resolve(out && out.result !== undefined ? out : out);
      t.onerror = () => reject(t.error || new Error('IndexedDB error'));
      t.onabort = () => reject(t.error || new Error('IndexedDB write was cancelled (storage full?)'));
    });
  };
  return {
    kind: 'idb',
    async load() {
      const reqs = {};
      await tx('readonly', st => { KEYS.forEach(k => { reqs[k] = st.get(k); }); });
      const out = {};
      let any = false;
      KEYS.forEach(k => { if (reqs[k].result !== undefined) { out[k] = reqs[k].result; any = true; } });
      return any ? out : null;
    },
    async save(parts) {
      await tx('readwrite', st => { Object.keys(parts).forEach(k => st.put(parts[k], k)); });
    },
    async clear() {
      await tx('readwrite', st => st.clear());
    },
    /** opens and reads one small key: the store works here (load reads every table; once is enough when the app opens) */
    async probe() {
      await tx('readonly', st => st.get('meta'));
    },
  };
}

const wait = ms => new Promise(r => setTimeout(r, ms));

/** IndexedDB if it works here, else memory (the app still works, it just can't keep its copy between visits; the
 *  memory store says so: fallback, openError). IndexedDB that fails to open is tried three times first (Dec 2026:
 *  a phone that gave up at once kept a whole visit's entries in memory only). */
async function best(name) {
  if (typeof indexedDB === 'undefined') return memory();
  const s = idb(name);
  let err = null;
  for (let i = 0; i < 3; i++) {
    try { await s.probe(); return s; } catch (e) { err = e; if (i < 2) await wait(250 * (i + 1)); }
  }
  const m = memory();
  m.fallback = true;
  m.openError = String((err && err.message) || err || 'IndexedDB would not open').slice(0, 120);
  return m;
}

/** A second, small copy of what has not reached Google yet: the waiting changes, the clashes, the set-aside ones and
 *  the temp->real ids, as one localStorage item (`key`). It is written at once, before each save to the main store
 *  (which can be full, fail to open, or be read wrong once), and each such save gets a number (wv) kept in both. At
 *  load the waiting changes come from whichever is newer; when the main store can't be read at all, load gives just
 *  the backup's (no synced tables), and RPLocal.pull keeps them on top of a fresh copy from Google. The synced tables
 *  are never in the backup: they come back from Google. health() says how saving goes. */
function withBackup(inner, ls, key) {
  key = key || 'rp.wait';
  let v = 0, read0 = false, saveError = null, backupOk = true, cache = null;
  const read = () => { try { const t = ls && ls.getItem(key); const o = t ? JSON.parse(t) : null; return o && typeof o === 'object' && !Array.isArray(o) ? o : null; } catch (e) { return null; } };
  const write = o => { try { if (!ls) throw new Error('no localStorage'); ls.setItem(key, JSON.stringify(o)); backupOk = true; } catch (e) { backupOk = false; } };
  const start = () => { if (read0) return; read0 = true; cache = read(); v = Math.max(v, (cache && Number(cache.v)) || 0); };
  const samePerson = (a, b) => a == null || b == null || Number(a) === Number(b);
  return {
    kind: inner.kind,
    fallback: !!inner.fallback,
    openError: inner.openError || null,
    health: () => ({ saveError, backup: backupOk, memory: !!inner.fallback, openError: inner.openError || null }),
    async load() {
      let got = null, err = null;
      for (let i = 0; i < 3; i++) {                                   // a read that fails once often works a moment later
        try { got = await inner.load(); err = null; break; } catch (e) { err = e; if (i < 2) await wait(150 * (i + 1)); }
      }
      read0 = true;
      cache = read();
      const m = cache, mv = (m && Number(m.v)) || 0;
      v = Math.max(v, mv, (got && Number(got.wv)) || 0);
      if (m && Array.isArray(m.pending) && (!got || !got.meta || (Number(got.wv) || 0) <= mv)) {
        if (got && got.meta) {
          if (samePerson(m.person, got.meta.person)) {
            got.pending = m.pending;
            got.conflicts = Array.isArray(m.conflicts) ? m.conflicts : [];
            if (Array.isArray(m.dropped)) got.meta.dropped = m.dropped;
            if (m.ids && typeof m.ids === 'object') got.meta.ids = m.ids;
          }
          return got;
        }
        if (m.pending.length || (m.conflicts || []).length || (m.dropped || []).length) {
          return { meta: { person: m.person == null ? null : m.person, device: m.device || null, dropped: Array.isArray(m.dropped) ? m.dropped : [],
            ids: m.ids || null, backup: true }, pending: m.pending, conflicts: Array.isArray(m.conflicts) ? m.conflicts : [] };
        }
      }
      if (err) throw err;
      return got;
    },
    async save(parts) {
      start();
      const out = Object.assign({}, parts);
      if (parts.pending !== undefined || parts.conflicts !== undefined || parts.meta) {
        const m = cache || (cache = {});
        if (parts.pending !== undefined) m.pending = parts.pending;
        if (parts.conflicts !== undefined) m.conflicts = parts.conflicts;
        if (parts.meta) { m.person = parts.meta.person == null ? null : parts.meta.person; m.device = parts.meta.device || null;
          m.dropped = parts.meta.dropped || []; m.ids = parts.meta.ids || null; }
        m.v = out.wv = ++v;
        write(m);
      }
      try { await inner.save(out); saveError = null; }
      catch (e) { saveError = String((e && e.message) || e || 'could not save').slice(0, 120); throw e; }
    },
    async clear() {
      cache = null; v = 0; read0 = true;
      try { if (ls) ls.removeItem(key); } catch (e) { /* gone with the store below */ }
      await inner.clear();
    },
  };
}

const api = { memory, idb, best, withBackup, KEYS };
root.RPStore = api;
if (typeof module !== 'undefined' && module.exports) module.exports.RPStore = api;
})(typeof window !== 'undefined' ? window : globalThis);

// ---- google/client/engine/local.js
/* RuPeace local engine — this device's copy, its waiting changes, and the sync with the Google Sheet (OFFLINE.md,
   Contract 2). No DOM here: google/client/bridge.js wires it to the page, google/test/engine.js to the server code.

   RPLocal.create({store, engine: RPEngine, send, isOnline, autoSync, onChange, onSynced, onSignIn})
     send(body) -> Promise<{ok, data | error, signin}>   one POST /api/sync through the PIN-checked api()
                   rejects with err.offline = true when Google can't be reached
   The local view = synced tables (Google's last snapshot) + conflicted changes + pending changes, applied in that
   order. Every write the engine makes is captured as row changes and appended to pending. */
(function (root) {
'use strict';

const REF_TABLE = { category_id: 'categories', account_id: 'accounts', to_account_id: 'accounts', pays_to: 'accounts', person_id: 'people',
  owner_id: 'people', borrower_id: 'people', loan_id: 'loans', savings_id: 'savings_places', place_id: 'savings_places',
  event_id: 'events', refund_of: 'entries', card_id: 'debit_cards', replaces: 'debit_cards' };
const URL_TABLE = [[/^\/api\/ledger\/recurring\/(-\d+)(\/|$)/, 'recurring'], [/^\/api\/ledger\/(-\d+)(\/|$)/, 'entries'],
  [/^\/api\/setup\/([a-z_]+)\/(-\d+)$/, null], [/^\/api\/loans\/(-\d+)(\/|$)/, 'loans'], [/^\/api\/savings\/(-\d+)(\/|$)/, 'savings_places']];
const FIELD_LABEL = { date: 'Date', type: 'Type', category_id: 'Category', description: 'Description', amount: 'Amount',
  person_id: 'Paid by', for_id: 'Paid for', method: 'Paid via', account_id: 'Account', to_account_id: 'To account', loan_id: 'Loan',
  loan_part: 'Loan part', savings_id: 'Savings', status: 'Status', note: 'Note', name: 'Name', owner_id: 'Owner',
  borrower_id: 'Borrower', place_id: 'Savings place', value: 'Value', budget: 'Budget', active: 'Active', month: 'Month',
  frequency: 'How often', day: 'Day', start_month: 'From month', end_month: 'Until month', kind: 'Kind', rate: 'Rate',
  principal: 'Amount borrowed', emi_amount: 'EMI', opening_balance: 'Opening balance', credit_limit: 'Credit limit',
  event_id: 'Event', start_date: 'From', end_date: 'Until', refund_of: 'Refund of', card_id: 'Debit card', last4: 'Last 4 digits',
  old: 'Old card', replaces: 'Replaces' };
const TABLE_WORD = { entries: 'Entry', people: 'Person', accounts: 'Account', debit_cards: 'Debit card', categories: 'Category', loans: 'Loan',
  loan_stages: 'Loan stage', loan_rates: 'Rate change', savings_places: 'Savings place', savings_values: 'Value update',
  recurring: 'Recurring item', planned_items: 'Bomb', events: 'Event', settings: 'Setting' };
const CHOICES = { field: ['mine', 'theirs'], duplicate: ['one', 'both'], deleted_theirs: ['keep', 'delete'],
  edited_theirs: ['theirs', 'delete'] };

const MAX_TRIES = 5;           // a change Google refuses this many times is tried only every 10 minutes after that; it is
                               // never thrown away or hidden (Dec 2026: set-aside changes vanished from the screens)
const SLOW_RETRY = 600000;
const KEEP_IDS = 400;          // temp id -> real id kept per table (meta.ids), so a change made before a restart still maps
const SYNC_LIMIT = 240000;     // one sync that has not ended by then is given up (a request that never answers)
/** a change this code can apply and send; anything else (a damaged copy, a bug) is set aside, never crashes the app */
function validChange(c) {
  return !!c && typeof c === 'object' && !Array.isArray(c) && typeof c.table === 'string' &&
    Object.prototype.hasOwnProperty.call(TABLE_WORD, c.table) && c.key !== undefined && c.key !== null && typeof c.key !== 'object' &&
    (c.after == null || (typeof c.after === 'object' && !Array.isArray(c.after))) &&
    (c.before == null || (typeof c.before === 'object' && !Array.isArray(c.before)));
}
/** a change with no person's data in it: neither a row before nor after, or a key no row of its table can have */
function junk(c) {
  if (!c.before && !c.after) return true;
  if (c.table === 'settings') return typeof c.key !== 'string' || !c.key;
  return !(typeof c.key === 'number' && isFinite(c.key) && c.key !== 0) && !/^-?\d+$/.test(String(c.key));
}
const clone = v => (v === undefined || v === null ? v : JSON.parse(JSON.stringify(v)));
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
const keyCol = table => (table === 'settings' ? 'key' : 'id');
const keyEq = (a, b) => String(a) === String(b);
function uuid() {
  const c = typeof crypto !== 'undefined' ? crypto : null;
  if (c && c.randomUUID) return c.randomUUID();
  return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
}

/** A captured row (database shape: settings.value is JSON text) -> the export shape the tables are kept in. */
function toExport(table, row) {
  if (!row || table !== 'settings') return row;
  let v = row.value;
  if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) { /* keep the text */ } }
  return { key: row.key, value: v };
}
/** The reverse, for changes made here from an exported row (resolve). */
function toDb(table, row) {
  if (!row || table !== 'settings') return row;
  return { key: row.key, value: typeof row.value === 'string' ? row.value : JSON.stringify(row.value === undefined ? null : row.value) };
}

/** Applies one change to export-shaped tables, field by field (only what this change altered). */
function applyChange(tables, ch) {
  const list = tables[ch.table] || (tables[ch.table] = []);
  const kc = keyCol(ch.table);
  const i = list.findIndex(r => keyEq(r[kc], ch.key));
  const after = toExport(ch.table, ch.after), before = toExport(ch.table, ch.before);
  if (!after) {                                                    // delete
    if (i >= 0) list.splice(i, 1);
    return;
  }
  if (!before) {                                                   // insert
    if (i >= 0) list[i] = clone(after);
    else list.push(clone(after));
    return;
  }
  if (i < 0) return;                                               // update of a row that is gone
  const row = list[i];
  Object.keys(after).forEach(f => { if (!same(after[f], before[f])) row[f] = clone(after[f]); });
}

function create(opts) {
  const store = opts.store;
  const Engine = opts.engine;
  const send = opts.send;
  const isOnline = opts.isOnline || (() => true);
  const autoSync = opts.autoSync !== false;
  const now = opts.now || (() => new Date());

  let meta = null;               // {person, seq, lastSync, device}
  let synced = null;             // tables as Google last sent them
  let pending = [];              // [{cid, at, table, key, before, after}]
  let conflicts = [];            // [{id, kind, change, info}]
  let engine = null;
  let names = null;              // lookups for labels, rebuilt with the engine
  const recentIds = {};          // temp id -> real id from recent syncs (a page may still hold a temp id)
  const st = { online: true, syncing: false, error: null };
  const listeners = new Set();
  let flight = null, again = false, timer = null, saveTimer = null, savingParts = {};
  let sendingIds = null;         // the cids of the sync now in flight (never folded into)
  let memLogged = false;

  const emit = () => { listeners.forEach(fn => { try { fn(); } catch (e) { console.error(e); } }); if (opts.onChange) opts.onChange(); };

  /* Saves parts of the copy at once (Dec 2026: a quarter-second wait lost what was added just before Android closed the
     app). A save that fails is not dropped: the keys it had are saved again, with what they hold by then, with the next
     save or in 5 s; until one works the screens say so (status().save) and the app log has one severe line. */
  const failedKeys = new Set();
  let failAt = 0, failLogged = false;
  const liveOf = k => ({ meta, synced, pending, conflicts })[k];
  function persist(parts) {
    Object.assign(savingParts, parts);
    clearTimeout(saveTimer);
    saveTimer = null;
    failedKeys.forEach(k => { if (!(k in savingParts) && liveOf(k) != null) savingParts[k] = liveOf(k); });
    failedKeys.clear();
    const p = savingParts;
    savingParts = {};
    if (!Object.keys(p).length) return Promise.resolve();
    return store.save(p).then(() => {
      if (failAt) { failAt = 0; failLogged = false; emit(); }
    }, e => {
      console.error('RuPeace: could not save the copy on this device', e);
      Object.keys(p).forEach(k => failedKeys.add(k));
      const first = !failAt;
      if (first) failAt = Date.now();
      if (!failLogged && opts.log) {
        failLogged = true;
        const h = store.health ? store.health() : {};
        try { opts.log('savefail', { waiting: pending.length, backup: h.backup === false ? 0 : 1, x: String((e && e.message) || e).slice(0, 100) }); } catch (e2) { /* never stops a save */ }
      }
      if (first) emit();
      if (!saveTimer) saveTimer = setTimeout(() => { saveTimer = null; persist({}); }, 5000);
    });
  }
  /** null, or what is wrong with keeping the copy here: 'full' (saves fail) or 'memory' (storage would not open) */
  function saveProblem() {
    const h = store.health ? store.health() : {};
    const backup = h.backup !== false && !!store.health;
    if (failAt) return { kind: 'full', backup, error: h.saveError || '' };
    if (store.fallback) return { kind: 'memory', backup, error: store.openError || '' };
    return null;
  }

  function view() {
    const t = clone(synced) || {};
    const put = c => { try { applyChange(t, c); } catch (e) { console.error('RuPeace: a change could not be shown', e); } };
    conflicts.forEach(c => { if (c && validChange(c.change)) put(c.change); });
    pending.forEach(c => { if (validChange(c)) put(c); });
    return t;
  }

  function rebuild() {
    engine = Engine.create(view(), { person: meta && meta.person });
    names = null;
  }

  function lookups() {
    if (names) return names;
    const t = engine ? engine.tables() || {} : {};
    const m = tbl => { const x = new Map(); (t[tbl] || []).forEach(r => x.set(String(r.id), r)); return x; };
    names = { categories: m('categories'), accounts: m('accounts'), people: m('people'), loans: m('loans'),
      savings_places: m('savings_places'), tables: t };
    return names;
  }

  // ------------------------------------------------------------------ temp ids from earlier syncs
  function mapId(table, v) {
    const m = recentIds[table];
    if (m && typeof v === 'number' && v < 0 && m[String(v)] !== undefined) return m[String(v)];
    if (m && typeof v === 'string' && /^-\d+$/.test(v) && m[v] !== undefined) return m[v];
    return v;
  }
  function mapUrl(url) {
    const qi = url.indexOf('?');
    let path = qi < 0 ? url : url.slice(0, qi);
    const rest = qi < 0 ? '' : url.slice(qi);
    for (const [re, tbl] of URL_TABLE) {
      const m = re.exec(path);
      if (!m) continue;
      if (tbl === null) {
        const real = mapId(m[1], m[2]);
        if (real !== m[2]) path = '/api/setup/' + m[1] + '/' + real;
      } else {
        const real = mapId(tbl, m[1]);
        if (real !== m[1]) path = path.replace(m[1], String(real));
      }
      break;
    }
    return path + rest;
  }
  function mapBody(body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) return body;
    let out = body;
    Object.keys(REF_TABLE).forEach(f => {
      const v = body[f];
      const real = mapId(REF_TABLE[f], v);
      if (real !== v) { if (out === body) out = Object.assign({}, body); out[f] = real; }
    });
    return out;
  }
  /** Rewrites temp ids in a change with Google's real ones. */
  function remap(ch, idmap) {
    const one = (tbl, v) => {
      const m = idmap[tbl];
      return m && v !== null && v !== undefined && m[String(v)] !== undefined ? m[String(v)] : v;
    };
    const ref = v => {                                     // 'rec:<recurring id>:<month>' (entries.source_ref)
      const m = /^rec:(-\d+):(.*)$/.exec(String(v)), b = /^one:(-\d+)$/.exec(String(v));
      return m ? 'rec:' + one('recurring', Number(m[1])) + ':' + m[2] : b ? 'one:' + one('planned_items', Number(b[1])) : v;
    };
    ch.key = one(ch.table, ch.key);
    [ch.before, ch.after].forEach(r => {
      if (!r) return;
      if (r.id !== undefined) r.id = one(ch.table, r.id);
      Object.keys(REF_TABLE).forEach(f => { if (r[f] !== undefined) r[f] = one(REF_TABLE[f], r[f]); });
      if (ch.table === 'entries' && typeof r.source_ref === 'string') r.source_ref = ref(r.source_ref);
      if (ch.table === 'settings' && r.key === 'ledger_dismissed' && typeof r.value === 'string' && /rec:-/.test(r.value)) {
        try { r.value = JSON.stringify((JSON.parse(r.value) || []).map(ref)); } catch (e) { /* leave it */ }
      }
      if (ch.table === 'settings' && r.key === 'events' && typeof r.value === 'string' && /-\d/.test(r.value)) {   // p100: the default event, the ones asked about
        try {   // def and asked: one id and one list (p100), or one of each per person (p101)
          const v = JSON.parse(r.value), ids = x => (Array.isArray(x) ? x.map(y => one('events', y)) : one('events', x));
          if (v && typeof v === 'object') {
            if (v.def && typeof v.def === 'object') Object.keys(v.def).forEach(k => { v.def[k] = one('events', v.def[k]); }); else if (v.def < 0) v.def = one('events', v.def);
            if (Array.isArray(v.asked)) v.asked = ids(v.asked); else if (v.asked && typeof v.asked === 'object') Object.keys(v.asked).forEach(k => { v.asked[k] = ids(v.asked[k]); });
            r.value = JSON.stringify(v);
          }
        } catch (e) { /* leave it */ }
      }
    });
  }

  // ------------------------------------------------------------------ changes
  /** Adds captured changes, folding them into a waiting change for the same row when that one isn't being sent. */
  function addChanges(list, sending) {
    const at = now().toISOString();
    list.forEach(raw => {
      const ch = { cid: uuid(), at, table: raw.table, key: raw.key, before: clone(raw.before), after: clone(raw.after) };
      let k = -1;
      for (let j = pending.length - 1; j >= 0; j--) if (pending[j].table === ch.table && keyEq(pending[j].key, ch.key)) { k = j; break; }
      const prev = k >= 0 ? pending[k] : null;
      // never folded into a change that was sent once: Google may have it already (the answer got lost), and would
      // then skip it as "sent again" together with what was folded in
      if (!prev || prev.sent || (sending && sending.has(prev.cid))) { pending.push(ch); return; }
      if (!prev.before && !ch.after) { pending.splice(k, 1); return; }          // made here and deleted again
      if (!ch.after) { prev.after = null; prev.at = at; return; }               // changed, then deleted
      if (!prev.after) { pending.push(ch); return; }                            // deleted, then made again
      prev.after = ch.after;                                                    // insert/update, then update
      prev.at = at;
      if (prev.before && same(prev.before, prev.after)) pending.splice(k, 1);   // changed back: nothing to send
    });
  }

  /** per table, the lowest temp id still in use or already turned into a real one: new rows must go below it. In use:
   *  a waiting change's, even one for a row deleted here since (its insert may be on its way to Google: a new row with
   *  the same temp id would be taken for it when Google's answer maps that id to a real one). */
  function idFloor() {
    const out = {};
    const low = (t, n) => { if (typeof n === 'number' && n < (out[t] || 0)) out[t] = n; };
    Object.keys(recentIds).forEach(t => { Object.keys(recentIds[t] || {}).forEach(k => low(t, Number(k))); });
    pending.forEach(c => low(c.table, c.key));
    conflicts.forEach(c => { if (c.change) low(c.change.table, c.change.key); });
    return Object.keys(out).length ? out : null;
  }
  function tempId(table) {
    const t = view()[table] || [];
    let m = 0;
    t.forEach(r => { if (typeof r.id === 'number' && r.id < m) m = r.id; });
    pending.forEach(c => { if (c.table === table && typeof c.key === 'number' && c.key < m) m = c.key; });
    // never one a recent sync already turned into a real id: a page asking for it would get that older row
    Object.keys(recentIds[table] || {}).forEach(k => { const n = Number(k); if (n < m) m = n; });
    return m - 1;
  }

  // ------------------------------------------------------------------ sync
  function scheduleSync(ms) {
    if (!autoSync) return;
    clearTimeout(timer);
    timer = setTimeout(() => { timer = null; sync().catch(() => {}); }, ms == null ? 1000 : ms);
  }

  /** One POST /api/sync. Resolves {ok, changed} (changed: the local view is different now); never rejects. */
  function sync() {
    if (!meta) return Promise.resolve({ ok: false, changed: false });
    if (flight) { again = true; return flight; }
    flight = run().finally(() => {
      flight = null;
      if (again) { again = false; scheduleSync(50); }
    });
    return flight;
  }

  async function run() {
    if (opts.paused && opts.paused()) return { ok: false, changed: false, paused: true };   // a phone-only family: nothing to send to yet
    if (!isOnline()) { st.online = false; emit(); return { ok: false, changed: false, offline: true }; }
    const sending = pending.slice();
    const sentIds = new Set(sending.map(c => c.cid));
    sendingIds = sentIds;
    if (sending.some(c => !c.sent)) { sending.forEach(c => { c.sent = true; }); persist({ pending }); }
    st.syncing = true;
    st.t0 = Date.now();
    st.online = true;                                          // trying: "Syncing…", back to offline if the trip fails
    emit();
    let res, tmo;
    try {
      res = await Promise.race([
        send({ device: meta.device, since: meta.seq || 0, changes: sending.map(c => clone(c)) }),
        new Promise((_, no) => { tmo = setTimeout(() => no(new Error('The sync took too long. Trying again shortly.')), opts.syncLimit || SYNC_LIMIT); }),
      ]);
    } catch (e) {
      clearTimeout(tmo);
      st.syncing = false;
      sendingIds = null;
      if (e && e.offline) { st.online = false; st.error = null; }
      else { st.online = isOnline(); st.error = (e && e.message) || String(e); }
      if (opts.log) { try { opts.log('syncfail', { waiting: pending.length, offline: !!(e && e.offline), error: st.error }); } catch (e2) { /* never stops a sync */ } }
      emit();
      retryLater();
      return { ok: false, changed: false, offline: !!(e && e.offline) };
    }
    clearTimeout(tmo);
    st.syncing = false;
    sendingIds = null;
    if (!res || !res.ok) {
      st.online = true;
      st.error = (res && res.error) || 'Google did not answer the sync.';
      if (opts.log && !(res && res.signin)) { try { opts.log('syncfail', { waiting: pending.length, error: st.error, turn: (res && res.turn) || null }); } catch (e2) { /* never stops a sync */ } }
      emit();
      if (res && res.signin && opts.onSignIn) opts.onSignIn();
      else retryLater();
      return { ok: false, changed: false, signin: !!(res && res.signin) };
    }
    fails = 0;
    if (opts.log && res.data && res.data.turn) { try { opts.log('turn', res.data.turn); } catch (e) { /* the log never stops a sync */ } }
    let out;
    try { out = await absorb(res.data || {}, sentIds, sending); }
    catch (e) { st.error = 'Google’s answer could not be taken in: ' + ((e && e.message) || e); emit(); retryLater(); return { ok: false, changed: false }; }
    if (pending.length && !flightAgain()) retryLater();                  // some changes could not be saved: try again soon
    if (out && out.ok) { try { if (await autoRestore()) out.changed = true; } catch (e) { console.error('RuPeace: could not put set-aside changes back', e); } }
    return out;
  }
  /** after a failed try: again in 3 s, 6 s, 12 s … up to a minute, while something is waiting; only changes Google
   *  keeps refusing: every 10 minutes (and at every opening of the app) */
  let fails = 0;
  function retryLater() {
    fails = Math.min(fails + 1, 6);
    if (!pending.length) return;
    const slow = pending.every(c => (c.tries || 0) >= MAX_TRIES);
    scheduleSync(slow ? SLOW_RETRY : Math.min(60000, 1500 * Math.pow(2, fails)));
  }
  const flightAgain = () => again;

  /** the app log's trail (core/applog.js trail): every row this phone changes, in every table, with how it came about:
   *  'you' (a tap on a screen), 'app' (the app by itself: a read that tidied or matched something), or what the screens
   *  said they were doing (opts.how(): 'notification', 'app'…). Kinds, field names, dates and short codes only: never
   *  a value. One added from a bank text has its own line (core/applog.js texts). */
  const QUIET = { id: 1, created_at: 1, sort: 1 };
  /** the fields that point at another row, and its table: the trail says where each one points, by that row's code */
  const LINK = { event_id: 'events', category_id: 'categories', account_id: 'accounts', to_account_id: 'accounts', pays_to: 'accounts', person_id: 'people',
    for_id: 'people', owner_id: 'people', borrower_id: 'people', loan_id: 'loans', savings_id: 'savings_places', place_id: 'savings_places',
    refund_of: 'entries', card_id: 'debit_cards' };
  const linksOf = (c, act, fields) => (act === 'added' ? Object.keys(LINK).filter(k => c.after[k] != null && c.after[k] !== '') : act === 'changed' ? fields.filter(k => LINK[k]) : [])
    .map(k => [k, LINK[k], c.after[k] == null || c.after[k] === '' ? null : c.after[k]]);
  /** a setting's state word (a close-off's s: m matched, f fixed), nothing else of its value */
  const stateOf = row => { try { const v = typeof row.value === 'string' ? JSON.parse(row.value) : row.value; return v && typeof v.s === 'string' && /^[a-z]{1,12}$/.test(v.s) ? v.s : ''; } catch (e) { return ''; } };
  function trail(changes, method) {
    if (!opts.log) return;
    try {
      let how = method === 'GET' ? 'app' : 'you';
      try { const h = opts.how && opts.how(); if (h) how = h; } catch (e) { /* the default */ }
      const list = changes.filter(c => c && c.table);
      list.slice(0, 15).forEach(c => {
        const row = c.after || c.before || {}, act = !c.before ? 'added' : !c.after ? 'deleted' : 'changed';
        const fields = act === 'changed' ? Object.keys(Object.assign({}, c.before, c.after)).filter(k => !QUIET[k] && k[0] !== '_' &&
          JSON.stringify(c.before[k] == null ? null : c.before[k]) !== JSON.stringify(c.after[k] == null ? null : c.after[k])).slice(0, 8) : [];
        if (act === 'changed' && !fields.length) return;
        opts.log('trail', { table: c.table, act, how, fields, key: c.key, type: row.type, day: row.date || row.due_date || row.from_date || '',
          month: row.month || '', set: c.table === 'settings' ? String(c.key || '') : '', source: row.source || '', state: stateOf(row),
          ref: c.table === 'entries' ? String(row.source_ref || '').split(':')[0] : '', links: linksOf(c, act, fields) });
      });
      if (list.length > 15) opts.log('trail', { more: list.length - 15, how });
    } catch (e) { /* the log never stops a save */ }
  }
  /** after a sync: what other phones changed since the last one, table by table, and whose phone (Google's _by, from
   *  the answer's `by`); rows this phone sent itself are left out */
  function othersTrail(old, now, mine, by) {
    if (!opts.log || !old || !now) return;
    try {
      const who = new Map((by || []).map(x => [x[0] + ':' + x[1], x[2]]));
      const per = {};                                          // person -> table -> {added, changed, deleted}
      const bump = (p, t, a) => { const P = per[p] || (per[p] = {}); const T = P[t] || (P[t] = { added: 0, changed: 0, deleted: 0 }); T[a]++; };
      Object.keys(Object.assign({}, old, now)).forEach(t => {
        if (!Array.isArray(old[t]) || !Array.isArray(now[t])) return;
        const idOf = r => r && (r.id != null ? r.id : r.key);
        const a = new Map(old[t].map(r => [String(idOf(r)), r])), b = new Map(now[t].map(r => [String(idOf(r)), r]));
        b.forEach((r, k) => {
          if (mine.has(t + ':' + k)) return;
          const o = a.get(k);
          if (!o) bump(who.get(t + ':' + k) != null ? who.get(t + ':' + k) : '?', t, 'added');
          else if (JSON.stringify(o) !== JSON.stringify(r)) bump(who.get(t + ':' + k) != null ? who.get(t + ':' + k) : '?', t, 'changed');
        });
        a.forEach((r, k) => { if (!b.has(k) && !mine.has(t + ':' + k)) bump('?', t, 'deleted'); });
      });
      Object.keys(per).forEach(p => opts.log('others', { person: p === '?' ? '' : p, tables: per[p] }));
    } catch (e) { /* the log never stops a sync */ }
  }
  /** Takes Google's answer to a sync: new snapshot, real ids, conflicts, duplicates. */
  function absorb(d, sentIds, sending) {
    const before = engine ? JSON.stringify(engine.tables()) : '';
    const idmap = d.idmap || {};
    const applied = new Set(d.applied || []);
    const byCid = new Map(sending.map(c => [c.cid, c]));
    Object.keys(idmap).forEach(t => {
      recentIds[t] = Object.assign(recentIds[t] || {}, idmap[t]);
      const ks = Object.keys(recentIds[t]);
      ks.slice(0, Math.max(0, ks.length - KEEP_IDS)).forEach(k => delete recentIds[t][k]);
    });
    if (Object.keys(idmap).length) meta.ids = clone(recentIds);
    if (Object.keys(idmap).length && opts.log) { try { opts.log('ids', { map: idmap }); } catch (e) { /* the log never stops a sync */ } }
    const fresh = [];
    (d.conflicts || []).forEach(c => {
      const ch = byCid.get(c.cid);
      fresh.push({ id: c.cid, kind: c.kind, change: ch ? clone(ch) : null, info: c });
      applied.add(c.cid);                                    // handled: it waits as a conflict, not as pending
    });
    (d.duplicates || []).forEach(dup => {
      fresh.push({ id: 'dup:' + dup.cid, kind: 'duplicate', change: null, info: dup,
        mine: (() => { const ch = byCid.get(dup.cid); return ch ? clone(ch.after) : null; })() });
    });
    // a change Google could not apply (errors) stays waiting, on the screens, and is tried again: never thrown away.
    // Only junk that holds nobody's data (no row in it, a key no row can have) is set aside after MAX_TRIES.
    const refused = new Map((d.errors || []).map(x => [x.cid, x.error]));
    const dropped = [];
    pending = pending.filter(c => {
      if (!sentIds.has(c.cid)) return true;
      if (applied.has(c.cid)) return false;
      c.tries = (c.tries || 0) + 1;
      c.error = refused.get(c.cid) || c.error || 'Google did not take this change';
      if (c.tries >= MAX_TRIES && junk(c)) { dropped.push(c); return false; }
      return true;
    });
    if (dropped.length) meta.dropped = (meta.dropped || []).concat(dropped);
    if (Object.keys(idmap).length) {
      pending.forEach(c => remap(c, idmap));
      conflicts.forEach(c => { if (c.change) remap(c.change, idmap); });
      fresh.forEach(c => { if (c.change) remap(c.change, idmap); if (c.mine) remap({ table: c.info.table, key: 0, before: null, after: c.mine }, idmap); });
    }
    conflicts = conflicts.concat(fresh);
    // entries this phone deleted, and entries gone from Google that this phone didn't delete (another phone, a restore):
    // counts and dates only, for the app log (a reinstall lost 18 entries and the log couldn't say how, 20 Dec 2026)
    const delHere = new Set(sending.filter(c => c.table === 'entries' && c.after == null && c.before && applied.has(c.cid)).map(c => String(c.key)));
    const goneDays = {};
    let gone = 0;
    if (d.tables && synced && Array.isArray(synced.entries) && Array.isArray(d.tables.entries)) {
      const still = new Set(d.tables.entries.map(r => r && String(r.id)));
      synced.entries.forEach(r => {
        if (!r || still.has(String(r.id)) || delHere.has(String(r.id))) return;
        gone++;
        const dy = /^\d{4}-\d{2}-\d{2}/.test(String(r.date || '')) ? String(r.date).slice(0, 10) : '';
        if (dy) goneDays[dy] = (goneDays[dy] || 0) + 1;
      });
    }
    if (d.tables && synced) {
      const mine = new Set();
      sending.forEach(c => { if (applied.has(c.cid)) { mine.add(c.table + ':' + c.key); const m = idmap[c.table] && idmap[c.table][String(c.key)]; if (m != null) mine.add(c.table + ':' + m); } });
      othersTrail(synced, d.tables, mine, d.by);
    }
    if (d.tables) synced = d.tables;
    else {                                                     // no snapshot: keep what Google took, here
      sending.forEach(c => { if (applied.has(c.cid) && !fresh.some(f => f.id === c.cid)) { const x = clone(c); remap(x, idmap); applyChange(synced, x); } });
    }
    meta.seq = d.seq != null ? d.seq : meta.seq;
    meta.lastSync = now().toISOString();
    st.online = true;
    const stuckList = pending.filter(c => sentIds.has(c.cid));
    const stuck = stuckList.length;
    st.error = stuck ? (stuck > 1 ? stuck + ' changes' : 'A change') + ' could not be saved to Google yet (kept on this phone): ' + stuckList[0].error
      : dropped.length ? (dropped.length > 1 ? dropped.length + ' broken changes were' : 'A broken change was') + ' set aside: ' + dropped[0].error
      : null;
    if (opts.log) {
      const oldest = pending.reduce((m, c) => { const t = Date.parse(c.at || ''); return t && (!m || t < m) ? t : m; }, 0);
      try { opts.log('sync', { sent: sending.length, applied: applied.size - fresh.filter(f => f.change).length, conflicts: fresh.length, refused: stuck, waiting: pending.length,
        deleted: delHere.size, gone, goneDays: Object.keys(goneDays).sort().map(k => [k, goneDays[k]]),
        ms: Date.now() - (st.t0 || Date.now()), oldest, error: stuck ? stuckList[0].error : '' }); } catch (e) { /* the log never stops a sync */ }
    }
    rebuild();
    const changed = before !== JSON.stringify(engine.tables());
    const parts = { meta, pending, conflicts };
    if (d.tables) parts.synced = synced;
    persist(parts);
    emit();
    if (opts.onSynced) opts.onSynced(changed);
    if (pending.length > stuck) scheduleSync(1000);           // made while this sync was on its way
    return { ok: true, changed };
  }

  // ------------------------------------------------------------------ conflicts for the UI
  function nameOf(field, v) {
    const L = lookups();
    const tbl = REF_TABLE[field];
    if (tbl && v !== null && v !== undefined && v !== '') {
      const r = L[tbl] && L[tbl].get(String(v));
      return r ? r.name : '#' + v;
    }
    return v;
  }
  function text(field, v) {
    if (v === null || v === undefined || v === '') return '—';
    if (REF_TABLE[field]) return String(nameOf(field, v));
    if (typeof v === 'number' && /amount|balance|value|budget|limit|principal|emi/.test(field)) {
      return '₹' + v.toLocaleString('en-IN', { maximumFractionDigits: 2 });
    }
    if (typeof v === 'object') return JSON.stringify(v);
    return String(v);
  }
  function rowLabel(table, row, key) {
    if (!row) return (TABLE_WORD[table] || table) + ' ' + key;
    if (table === 'entries') {
      const what = row.description || nameOf('category_id', row.category_id) || cap(row.type || 'entry');
      return [what, row.amount != null ? text('amount', row.amount) : '', row.date || ''].filter(Boolean).join(' · ');
    }
    if (table === 'settings') return 'Setting: ' + row.key;
    return row.name || row.label || row.description || ((TABLE_WORD[table] || table) + ' ' + key);
  }
  const cap = s => String(s).charAt(0).toUpperCase() + String(s).slice(1);
  const label = f => FIELD_LABEL[f] || cap(String(f).replace(/_id$/, '').replace(/_/g, ' '));
  const field = (name, mine, theirs) => ({ name, label: label(name), mine, theirs, mine_text: text(name, mine), theirs_text: text(name, theirs) });
  const personName = id => (id === null || id === undefined || id === '' ? '' : String(nameOf('person_id', id)));
  function syncedRow(table, key) {
    const r = ((synced || {})[table] || []).find(x => keyEq(x[keyCol(table)], key));
    return r ? clone(r) : null;
  }

  function describe(c) {
    const info = c.info || {};
    const table = info.table || (c.change && c.change.table);
    const key = info.key !== undefined ? info.key : c.change && c.change.key;
    const out = { id: c.id, kind: c.kind, table, key, label: '', fields: [], mine_at: c.change ? c.change.at : null,
      theirs_at: info.theirs_at || info.of_at || null, theirs_by_name: '', choices: CHOICES[c.kind] || ['mine', 'theirs'],
      suggestion: null, reason: '' };
    const mineRow = c.change ? toExport(table, c.change.after || c.change.before) : null;
    if (c.kind === 'field') {
      out.label = rowLabel(table, toExport(table, info.theirs) || mineRow, key);
      out.fields = (info.fields || []).map(f => field(f.name, f.mine, f.theirs));
      out.theirs_by_name = personName(info.theirs_by);
      const mineNewer = !out.theirs_at || (out.mine_at && out.mine_at > out.theirs_at);
      out.suggestion = mineNewer ? 'mine' : 'theirs';
      out.reason = mineNewer ? 'Yours is the newer change' : 'Their change is newer';
    } else if (c.kind === 'duplicate') {
      const other = syncedRow(table, info.of);
      const mine = c.mine || syncedRow(table, key);
      out.label = rowLabel(table, mine, key);
      out.mine_at = c.mine && mine ? (mine.created_at || null) : out.mine_at;
      out.fields = ['date', 'amount', 'category_id', 'description', 'person_id', 'method', 'account_id']
        .filter(f => (mine && mine[f] != null && mine[f] !== '') || (other && other[f] != null && other[f] !== ''))
        .map(f => field(f, mine ? mine[f] : null, other ? other[f] : null));
      out.theirs_by_name = personName(info.of_by);
      out.suggestion = 'one';
      out.reason = 'Looks like the same expense';
    } else if (c.kind === 'deleted_theirs') {                 // I changed it, they deleted it
      const ch = c.change || {};
      out.label = rowLabel(table, mineRow, key);
      out.fields = Object.keys(ch.after || {}).filter(f => f !== 'id' && ch.before && !same(ch.after[f], ch.before[f]))
        .map(f => field(f, ch.after[f], null));
      out.theirs_by_name = personName(info.theirs_by);
      out.suggestion = 'keep';
      out.reason = 'They deleted it, but you had changed it: bring it back with your changes';
    } else if (c.kind === 'edited_theirs') {                  // I deleted it, they changed it
      const ch = c.change || {};
      const theirs = toExport(table, info.theirs) || syncedRow(table, key);
      out.label = rowLabel(table, theirs || toExport(table, ch.before), key);
      out.fields = Object.keys(theirs || {}).filter(f => f !== 'id' && ch.before && !same(theirs[f], ch.before[f]))
        .map(f => field(f, ch.before[f], theirs[f]));
      out.theirs_by_name = personName(info.theirs_by);
      out.suggestion = 'theirs';
      out.reason = 'Keep their edit';
    }
    return out;
  }

  /** Turns a person's choice into changes (made against Google's latest copy) and syncs them. */
  async function resolve(id, choice) {
    const i = conflicts.findIndex(c => c.id === id);
    if (i < 0) throw new Error('That clash was already sorted out.');
    const c = conflicts[i];
    const allowed = CHOICES[c.kind] || [];
    if (allowed.indexOf(choice) < 0) throw new Error('Pick one of: ' + allowed.join(', '));
    const info = c.info || {};
    const table = info.table || (c.change && c.change.table);
    const key = info.key !== undefined ? info.key : c.change && c.change.key;
    const kc = keyCol(table);
    const out = [];
    const cur = syncedRow(table, key);
    if (c.kind === 'field' && choice === 'mine' && cur) {
      const after = Object.assign({}, cur);
      (info.fields || []).forEach(f => { after[f.name] = f.mine; });
      out.push({ table, key, before: toDb(table, cur), after: toDb(table, after) });
    } else if (c.kind === 'duplicate' && choice === 'one' && cur) {
      out.push({ table, key, before: toDb(table, cur), after: null });
    } else if (c.kind === 'deleted_theirs' && choice === 'keep' && c.change && c.change.after) {
      const row = Object.assign({}, c.change.after);
      const nk = kc === 'id' ? tempId(table) : row[kc];
      if (kc === 'id') row.id = nk;
      out.push({ table, key: nk, before: null, after: row });
    } else if (c.kind === 'edited_theirs' && choice === 'delete' && cur) {
      out.push({ table, key, before: toDb(table, cur), after: null });
    }
    conflicts.splice(i, 1);
    addChanges(out, sendingIds);
    rebuild();
    await persist({ pending, conflicts });
    emit();
    if (opts.onSynced) opts.onSynced(true);
    if (out.length || conflicts.length === 0) await sync();
    return { ok: true };
  }

  // ------------------------------------------------------------------ changes Google refused MAX_TRIES times (meta.dropped)
  // They are kept (up to 50) so the person can see them, put each back or let it go (google/client/sync-ui.js).
  const droppedList = () => {
    if (!meta || !Array.isArray(meta.dropped)) return [];
    meta.dropped = meta.dropped.filter(d => d && typeof d === 'object');
    meta.dropped.forEach(d => { if (!d.cid && !(d.change && d.change.cid) && !d.did) d.did = 'x' + uuid(); });   // an id that stays put
    return meta.dropped;
  };
  const dropId = d => String(d.cid || (d.change && d.change.cid) || d.did);
  const usable = d => !!(d && d.table && validChange(d));
  function plainWhy(e) {
    const s = String(e || '').trim();
    if (!s || s === 'Google did not take this change') return 'Google didn’t take it, ' + MAX_TRIES + ' times.';
    if (s === 'damaged') return 'It was damaged on this phone, so it can’t be sent.';
    return /[.!?]$/.test(s) ? s : s + '.';
  }
  function describeDropped(d, i) {
    const out = { id: dropId(d, i), kind: 'damaged', table: null, title: 'A change', sub: '', amount: null, type: '', date: '',
      fields: [], at: d && (d.at || (d.change && d.change.at)) || null, reason: d && d.held ? d.held : plainWhy(d && d.error), act: null, held: !!(d && d.held) };
    if (!usable(d)) return out;
    const t = d.table, row = toExport(t, d.after || d.before) || {};
    out.table = t;
    out.kind = !d.before ? 'add' : !d.after ? 'delete' : 'edit';
    out.act = out.kind === 'add' ? 'again' : 'retry';
    const word = cap(TABLE_WORD[t] || t);
    if (t === 'entries') {
      out.title = row.description || nameOf('category_id', row.category_id) || cap(row.type || 'entry');
      out.amount = row.amount != null ? Number(row.amount) : null;
      out.type = row.type || '';
      out.date = row.date || '';
      out.sub = [cap(row.type || 'entry'), row.category_id && row.description ? nameOf('category_id', row.category_id) : '', row.account_id ? nameOf('account_id', row.account_id) : ''].filter(Boolean).join(' · ');
    } else {
      out.title = rowLabel(t, row, d.key);
      out.sub = word;
    }
    if (out.kind === 'edit') {
      out.fields = Object.keys(d.after).filter(f => f !== 'id' && f !== keyCol(t) && !same(d.after[f], d.before[f]))
        .map(f => ({ name: f, label: label(f), from: text(f, d.before[f]), to: text(f, d.after[f]) }));
    }
    return out;
  }
  /** One set-aside change as changes again, against Google's latest copy (or this phone's waiting rows). moved:
   *  {table: {old temp id: new temp id}} for adds put back in the same go, so links between them hold. */
  function againOf(d, moved) {
    const t = d.table, kc = keyCol(t), out = [];
    const mv = (tbl, v) => { const m = moved[tbl]; return m && v !== null && v !== undefined && m[String(v)] !== undefined ? m[String(v)] : mapId(tbl, v); };
    const fix = row => { if (!row) return row; Object.keys(REF_TABLE).forEach(f => { if (row[f] !== undefined) row[f] = mv(REF_TABLE[f], row[f]); });
      if (t === 'entries' && typeof row.source_ref === 'string') row.source_ref = row.source_ref.replace(/^rec:(-\d+):/, (x, n) => 'rec:' + mv('recurring', Number(n)) + ':').replace(/^one:(-\d+)$/, (x, n) => 'one:' + mv('planned_items', Number(n)));
      return row; };
    const key = kc === 'id' ? mv(t, d.key) : d.key;
    const view = (engine && engine.tables() || {})[t] || [];
    const cur = syncedRow(t, key) || clone(view.find(r => keyEq(r[kc], key)) || null);
    if (!d.before) {                                          // an add: a new row again
      const row = fix(clone(d.after));
      const nk = kc === 'id' ? tempId(t) : row[kc];
      if (kc === 'id') { row.id = nk; if (Number(d.key) < 0) (moved[t] || (moved[t] = {}))[String(d.key)] = nk; }
      out.push({ table: t, key: nk, before: null, after: row });
    } else if (d.after) {                                     // an edit: only the fields it changed, onto the row as it is
      if (!cur) {
        if (kc === 'id' && Number(d.key) < 0) {               // a row made here whose add never got in: put it in as it is now
          const row = fix(clone(d.after)), nk = tempId(t);
          row.id = nk; (moved[t] || (moved[t] = {}))[String(d.key)] = nk;
          out.push({ table: t, key: nk, before: null, after: row });
          return out;
        }
        throw new Error('It is no longer in the family’s data, so there is nothing to change. Let it go.');
      }
      const before = toDb(t, cur), after = Object.assign({}, before), a = fix(clone(d.after)), b = fix(clone(d.before));
      Object.keys(a).forEach(f => { if (f !== kc && !same(a[f], b[f])) after[f] = a[f]; });
      if (!same(before, after)) out.push({ table: t, key, before, after });
    } else if (cur) {                                         // a delete, of a row that is still there
      out.push({ table: t, key, before: toDb(t, cur), after: null });
    }
    return out;
  }
  /** Puts a set-aside change back in line, made again against Google's latest copy. */
  async function retryDropped(id) {
    const list = droppedList();
    const i = list.findIndex((d, j) => dropId(d, j) === String(id));
    if (i < 0) throw new Error('That change was already dealt with.');
    const d = list[i];
    if (!usable(d)) throw new Error('This change was damaged on this phone and can’t be sent. Let it go.');
    const out = againOf(d, {});
    list.splice(i, 1);
    meta.dropped = list;
    addChanges(out, sendingIds);
    rebuild();
    await persist({ meta, pending });
    emit();
    if (opts.onSynced) opts.onSynced(true);
    if (out.length) await sync();
    return { ok: true, sent: out.length };
  }
  /** Every set-aside change back in line at once, in the order they were made, links between them kept. */
  async function retryAllDropped() {
    const list = droppedList(), moved = {}, keep = [];
    let n = 0;
    for (const d of list) {
      if (!usable(d)) { keep.push(d); continue; }
      let out;
      try { out = againOf(d, moved); } catch (e) { keep.push(d); continue; }
      addChanges(out, sendingIds);
      rebuild();
      n += out.length;
    }
    meta.dropped = keep;
    await persist({ meta, pending });
    emit();
    if (opts.onSynced) opts.onSynced(true);
    if (n) await sync();
    return { ok: true, sent: n, left: keep.length };
  }
  /* Dec 2026: what an earlier version set aside goes back by itself, after a sync (a fresh copy to check against).
     Held for the person instead (d.held says why, shown in the sheet): an entry that looks already in (same day, kind and
     amount, on the same account when both have one, or the same Bomb/repeat payment), probably added again by hand; an
     edit or delete of a row someone changed after it was made; a change that no longer fits; and anything tied to a held
     row. Broken ones (junk) stay as they are. */
  function looksIn(row, fresh) {
    if (!row) return null;
    const amt = Number(row.amount), es = ((engine && engine.tables()) || {}).entries || [];
    const hit = es.find(e => !fresh.has(String(e.id)) && (
      (row.source_ref && e.source_ref === row.source_ref) ||
      (e.date === row.date && (e.type || '') === (row.type || '') && Math.abs(Number(e.amount) - amt) < 0.005 &&
        (!row.account_id || !e.account_id || String(e.account_id) === String(row.account_id)))));
    if (!hit) return null;
    const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const day = /^\d{4}-\d{2}-\d{2}$/.test(hit.date || '') ? Number(hit.date.slice(8)) + ' ' + MN[Number(hit.date.slice(5, 7)) - 1] : hit.date;
    return 'Looks already in RuPeace: ' + [hit.description || nameOf('category_id', hit.category_id) || cap(hit.type || 'entry'), day,
      hit.account_id ? nameOf('account_id', hit.account_id) : ''].filter(Boolean).join(' · ') + '. Add it again only if it is a different one.';
  }
  async function autoRestore() {
    const list = droppedList();
    if (!list.some(d => !d.held && usable(d) && !junk(d))) return 0;
    let moved = {}, n = 0;
    const held = {}, fresh = new Set(), keep = [];
    const hold = (d, why) => { d.held = why; if (Number(d.key) < 0) (held[d.table] || (held[d.table] = {}))[String(d.key)] = 1; keep.push(d); };
    const tied = d => (Number(d.key) < 0 && held[d.table] && held[d.table][String(d.key)]) || [d.after, d.before].some(r => r && (
      Object.keys(REF_TABLE).some(f => Number(r[f]) < 0 && held[REF_TABLE[f]] && held[REF_TABLE[f]][String(r[f])]) ||
      (typeof r.source_ref === 'string' && /^one:(-\d+)$/.test(r.source_ref) && held.planned_items && held.planned_items[r.source_ref.slice(4)])));
    for (const d of list) {
      if (d.held || !usable(d) || junk(d)) { keep.push(d); continue; }
      if (tied(d)) { hold(d, 'It goes with another change held here. Deal with that one first.'); continue; }
      const kc = keyCol(d.table);
      if (d.before && kc === 'id' && Number(d.key) > 0) {      // an edit or delete of a row on Google: not if what it changes was changed since
        const cur = syncedRow(d.table, d.key), was = toExport(d.table, d.before) || {};
        const fs = d.after ? Object.keys(d.after).filter(f => f !== 'id' && !same(d.after[f], d.before[f])) : Object.keys(was).filter(f => f !== 'id');
        if (cur && fs.some(f => was[f] !== undefined && !same(cur[f], was[f]))) { hold(d, 'It was changed again after this, so this older change waits for you.'); continue; }
      }
      const mv = JSON.parse(JSON.stringify(moved));
      let out;
      try { out = againOf(d, mv); } catch (e) { hold(d, (e && e.message) || 'It no longer fits.'); continue; }
      const add = d.table === 'entries' && out.find(c => !c.before && c.after);
      const why = add ? looksIn(add.after, fresh) : null;
      if (why) { hold(d, why); continue; }
      moved = mv;
      out.forEach(c => { if (c.table === 'entries' && !c.before) fresh.add(String(c.key)); });
      addChanges(out, sendingIds);
      rebuild();
      n += out.length;
    }
    meta.dropped = keep;
    await persist({ meta, pending });
    if (opts.log) { try { opts.log('restore', { put: n, held: keep.filter(d => d.held).length }); } catch (e) { /* never stops a sync */ } }
    emit();
    if (opts.onSynced) opts.onSynced(true);
    if (n) scheduleSync(300);
    return n;
  }
  async function forgetDropped(id) {
    const list = droppedList();
    const i = list.findIndex((d, j) => dropId(d, j) === String(id));
    if (i >= 0) { list.splice(i, 1); meta.dropped = list; await persist({ meta }); }
    if (!list.length && st.error && /set aside/.test(st.error)) st.error = null;
    emit();
    return { ok: true };
  }

  // ------------------------------------------------------------------ public
  return {
    /** Loads this device's copy. Resolves true when there is one. */
    async load() {
      if (store.fallback && opts.log && !memLogged) { memLogged = true; try { opts.log('memstore', { x: store.openError || '' }); } catch (e) { /* never stops opening */ } }
      const s = await store.load();
      if (s && s.meta && s.meta.backup && opts.log) { try { opts.log('copy', { waiting: (s.pending || []).length, x: 'kept from the backup' }); } catch (e) { /* never stops opening */ } }
      if (!s || !s.meta || !s.synced) return false;
      meta = s.meta;
      synced = s.synced && typeof s.synced === 'object' ? s.synced : {};
      const all = Array.isArray(s.pending) ? s.pending : [];
      pending = all.filter(validChange);
      if (pending.length !== all.length) meta.dropped = (meta.dropped || []).concat(all.filter(c => !validChange(c)).map(c => ({ change: c, error: 'damaged' })));
      conflicts = (Array.isArray(s.conflicts) ? s.conflicts : []).filter(c => c && typeof c === 'object');
      if (meta.ids && typeof meta.ids === 'object') Object.keys(meta.ids).forEach(t => { recentIds[t] = Object.assign({}, meta.ids[t], recentIds[t] || {}); });
      rebuild();
      emit();
      return true;
    },
    has() { return !!(meta && synced && engine); },
    person() { return meta ? meta.person : null; },
    /** First run (or another person signed in): everything from Google. sendFirst({since: 0, changes: []}). */
    async pull(person, res) {
      const d = res && res.data ? res.data : res;
      if (!d || !d.tables) throw new Error('Google sent no data.');
      // what is still waiting on this phone (a copy that could not be read a moment ago, a fresh copy fetched again)
      // is kept and goes on top of the fresh copy: a pull never throws away a change that has not reached Google
      let was = null;
      try { was = meta && synced ? { meta, pending, conflicts } : await store.load(); } catch (e) { was = null; }
      const wm = was && was.meta, p = person == null ? null : Number(person);
      const mine = !!wm && (wm.person == null || p == null || Number(wm.person) === p);
      const keepP = mine && Array.isArray(was.pending) ? was.pending.filter(validChange) : [];
      const keepC = mine && Array.isArray(was.conflicts) ? was.conflicts.filter(c => c && typeof c === 'object') : [];
      meta = { person: p, seq: d.seq || 0, lastSync: now().toISOString(), device: (wm && wm.device) || (meta && meta.device) || uuid() };
      if (mine && Array.isArray(wm.dropped) && wm.dropped.length) meta.dropped = wm.dropped;
      if (mine && wm.ids && typeof wm.ids === 'object') { meta.ids = wm.ids; Object.keys(wm.ids).forEach(t => { recentIds[t] = Object.assign({}, wm.ids[t], recentIds[t] || {}); }); }
      synced = d.tables;
      pending = keepP;
      conflicts = keepC;
      rebuild();
      await persist({ meta, synced, pending, conflicts });
      st.online = true;
      st.error = null;
      emit();
      if (pending.length) scheduleSync(500);
    },
    device() { return (meta && meta.device) || null; },
    /** entries per day for the last `days` days: [[date, on this phone, in Google's last copy]] (counts only) */
    dayCounts(days) {
      const n = Math.max(1, Math.min(31, days || 10)), from = new Date(now().getTime() - (n - 1) * 864e5).toISOString().slice(0, 10);
      const count = rows => { const m = {}; (rows || []).forEach(e => { if (e && e.date >= from) m[e.date] = (m[e.date] || 0) + 1; }); return m; };
      const here = count(((engine && engine.tables()) || {}).entries), there = count((synced || {}).entries);
      return Object.keys(Object.assign({}, here, there)).sort().map(d => [d, here[d] || 0, there[d] || 0]);
    },
    newDevice() { return uuid(); },
    setPerson(p) { if (meta) { meta.person = p == null ? null : Number(p) || null; persist({ meta }); if (engine) engine.setPerson(meta.person); } },
    /** Answers one /api/... call from the copy on this device. Writes become waiting changes. */
    api(method, url, body) {
      if (!engine) return { ok: false, error: 'This device has no copy of the data yet.' };
      const res = engine.api(method, mapUrl(url), mapBody(body), idFloor());
      if (res.ok && res.changes && res.changes.length) {
        addChanges(res.changes, sendingIds);
        trail(res.changes, method);
        names = null;
        persist({ pending });
        emit();
        scheduleSync(1000);
      }
      return res;
    },
    sync,
    scheduleSync,
    status() {
      return { online: !!(st.online && isOnline()), syncing: st.syncing, pending: pending.length,
        lastSync: (meta && meta.lastSync) || null, conflicts: conflicts.length, dropped: droppedList().length, error: st.error, save: saveProblem() };
    },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    isPending(table, id) {
      if (typeof id === 'number' ? id < 0 : /^-\d+$/.test(String(id))) return true;
      const hit = c => c && c.table === table && keyEq(c.key, id);
      return pending.some(hit) || conflicts.some(c => hit(c.change));
    },
    conflicts() { return conflicts.map(describe); },
    /** The real id of a row made offline (temporary negative id) once a sync has sent it; else the id itself. */
    realId(table, id) { return mapId(table, id); },
    resolve,
    dropped() { return droppedList().map(describeDropped); },
    retryDropped,
    retryAllDropped,
    forgetDropped,
    syncNow() { return sync(); },
    tables() { return engine ? engine.tables() : null; },
    /** the copy as last synced, without what is waiting to be sent (export shape), and its sync number: what the
     *  owner's phone puts back over a family file changed outside RuPeace (the waiting changes then go as usual) */
    synced() { return synced && meta ? { tables: clone(synced), since: meta.seq || 0 } : null; },
    pending() { return clone(pending); },
    rawConflicts() { return clone(conflicts); },
    setOffline() { st.online = false; emit(); },
    async clear() {
      clearTimeout(timer);
      clearTimeout(saveTimer);
      saveTimer = null;
      savingParts = {};
      failedKeys.clear();
      failAt = 0;
      failLogged = false;
      meta = null; synced = null; pending = []; conflicts = []; engine = null; names = null;
      st.error = null;
      await store.clear();
      emit();
    },
  };
}

const api = { create, applyChange, toExport, CHOICES };
root.RPLocal = api;
if (typeof module !== 'undefined' && module.exports) module.exports.RPLocal = api;
})(typeof window !== 'undefined' ? window : globalThis);
