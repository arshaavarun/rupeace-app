/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — the family's own Google Sheet in their Google Drive, as the place every family phone syncs with.
   No server: whichever phone syncs is the server for that moment. It takes a short lock in the Sheet (tab _lock),
   reads every tab, runs RuPeace's own sync code on it (engine.js, RPEngine.createRaw: the same merge rules the Google
   script used), writes back what changed in one request, and lets go of the lock. Script Properties live in tab
   _props; tab _meta says what the file is. Only for the Android app, which signs in with Google and gets an access
   token for the Sheet (window.RuPeaceAndroid, android/.../MainActivity.java).

   window.RPDrive:
     .available                       this app can sign in with Google
     .signIn() -> {email, name, photo, idToken}           Android's Google account sheet
     .signOut()
     .find() -> [{id, name, ownedByMe}]                   RuPeace family files this Google account made or opened here
     .create(family, me) -> id                            a new family Sheet in this account's Drive
     .open(id) -> {id, name, owner}                       checks a Sheet is a RuPeace family file this account can use
     .share(id, email, message) -> true                   lets a family member's Google account in
     .unshare(id, email) -> bool                           takes that access away again
     .call(id, method, url, body, person) -> {ok, data | error}   what the Google script used to answer, done here */
(function () {
'use strict';
const A = window.RuPeaceAndroid;
const NATIVE = !!(A && typeof A.call === 'function' && typeof A.features === 'function');
let feats = {};
try { feats = NATIVE ? JSON.parse(A.features()) : {}; } catch (e) { feats = {}; }
const wait = ms => new Promise(r => setTimeout(r, ms));
/* every request to Google and the phone's token call give up after these (a request that never answers used to leave the
   app "syncing" until it was closed); tests make them short */
const TMO = Object.assign({ fetch: 30000, native: 45000, pace: 1 }, window.RP_DRIVE_TIMEOUTS || {});   // pace: tests wait less between tries
const timed = (p, ms, onLate) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => { if (onLate) onLate(); no(Object.assign(new Error('timeout'), { timeout: true })); }, ms); })]).finally(() => clearTimeout(t)); };

/* ---------- asking Android ---------- */
const waiting = new Map();
let n = 0;
window.__rpNative = (id, res) => { const w = waiting.get(id); if (w) { waiting.delete(id); w(res || {}); } };
const native = (method, arg) => new Promise(resolve => {
  const id = 'n' + (++n) + '-' + Date.now();
  waiting.set(id, resolve);
  try { A.call(id, method, JSON.stringify(arg || {})); } catch (e) { waiting.delete(id); resolve({ ok: false, error: String(e && e.message || e) }); }
});

/* ---------- Google's APIs, with this phone's access token ---------- */
let tok = null, tokAt = 0, tokWait = null;
function token(force) {
  if (!force && tok && Date.now() - tokAt < 45 * 60e3) return Promise.resolve(tok);
  if (tokWait) return tokWait;
  tokWait = timed(native('googleDrive'), TMO.native).then(r => {
    tokWait = null;
    if (!r.ok || !r.accessToken) {
      const e = new Error(r.cancelled ? 'RuPeace needs your OK to keep the family’s data in your Google Drive.' : (r.error || 'Google did not answer. Try again.'));
      e.code = r.cancelled ? 'cancelled' : 'auth';
      throw e;
    }
    tok = r.accessToken; tokAt = Date.now();
    return tok;
  }, e => {
    tokWait = null;
    if (e && e.timeout) { const er = new Error('The phone did not give RuPeace its Google access in time. Trying again shortly.'); er.code = 'timeout'; throw er; }
    throw e;
  });
  return tokWait;
}
/** One request to Google. o.until: a time on this phone's clock by which it must be over: it is not sent after that,
 *  and is cut off at it (a phone holding the lock must never write late; see lock()). o.ms: a shorter time limit. */
async function gapi(method, url, body, tries, o) {
  tries = tries || 0; o = o || {};
  const late = () => { const e = new Error('This sync took too long. Trying again shortly.'); e.timeout = true; e.late = true; return e; };
  const tooLate = extra => !!o.until && Date.now() + (extra || 0) > o.until - 1000;
  if (tooLate()) throw late();
  const t = await token(tries > 0 && tries === -1);
  if (tooLate()) throw late();
  let r, text, dog = null;
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  try {
    const go = async () => {
      const x = await fetch(url, { method, cache: 'no-store', signal: ctl ? ctl.signal : undefined,
        headers: Object.assign({ Authorization: 'Bearer ' + t }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
      return { x, s: await x.text() };
    };
    const cutOff = new Promise((_, no) => {
      if (o.until) dog = setInterval(() => { if (Date.now() > o.until) { clearInterval(dog); if (ctl) ctl.abort(); no(late()); } }, Math.max(10, 250 * TMO.pace));
    });
    const got = await Promise.race([timed(go(), Math.min(o.ms || TMO.fetch, TMO.fetch), () => { if (ctl) ctl.abort(); }), cutOff]);
    r = got.x; text = got.s;
  } catch (e) {
    if (e && e.late) throw e;
    const slow = !!(e && e.timeout);
    const er = new Error(slow ? 'Google is taking too long to answer. Trying again shortly.' : 'Can’t reach Google right now. Check your internet connection.');
    er.offline = !slow; er.timeout = slow; throw er;
  } finally { if (dog) clearInterval(dog); }
  if (r.status === 401 && tries < 1) { tok = null; return gapi(method, url, body, tries + 1, o); }
  if ((r.status === 429 || r.status >= 500) && tries < 3) {
    const ms = (700 * (tries + 1) + Math.random() * 600) * TMO.pace;
    if (tooLate(ms)) throw late();
    await wait(ms); return gapi(method, url, body, tries + 1, o);
  }
  let j;
  try { j = text ? JSON.parse(text) : null; } catch (e) { j = undefined; }
  // an answer that says OK but is not Google's JSON (a sign-in page from a captive Wi-Fi, an empty or cut-off answer):
  // never read as "nothing there" (a phone could think the family file is empty), and never as "written" — every
  // answer Google gives to a write to a Sheet names the Sheet; anything else is refused and the changes stay waiting
  const sheetsWrite = method !== 'GET' && url.indexOf(SH) === 0;
  if (r.ok && r.status !== 204 && (j === undefined || j === null || typeof j !== 'object' || (sheetsWrite && !j.spreadsheetId))) {
    if (tries < 3 && method === 'GET' && !tooLate(500 * (tries + 1) * TMO.pace)) { await wait(500 * (tries + 1) * TMO.pace); return gapi(method, url, body, tries + 1, o); }
    const er = new Error('Google sent an answer RuPeace could not read. Trying again shortly.'); er.junk = true; throw er;
  }
  if (j === undefined) j = null;
  if (!r.ok) {
    const msg = (j && j.error && j.error.message) || ('Google said ' + r.status);
    const er = new Error(r.status === 404 ? 'That RuPeace family file is not there, or this Google account can’t open it.' : r.status === 403 ? 'This Google account isn’t allowed to open that family file.' : msg);
    er.status = r.status; throw er;
  }
  return j || {};
}
const SH = 'https://sheets.googleapis.com/v4/spreadsheets', DR = 'https://www.googleapis.com/drive/v3/files';
const enc = encodeURIComponent;
const tab = t => "'" + String(t).replace(/'/g, "''") + "'";
const colName = k => { let s = ''; for (k++; k > 0; k = Math.floor((k - 1) / 26)) s = String.fromCharCode(65 + (k - 1) % 26) + s; return s; };
const SYS = ['_meta', '_props', '_lock'];

/* ---------- the family file ---------- */
async function find() {
  const q = "appProperties has { key='rupeace' and value='household' } and trashed=false";
  const r = await gapi('GET', DR + '?q=' + enc(q) + '&spaces=drive&fields=' + enc('files(id,name,ownedByMe,createdTime)') + '&orderBy=createdTime');
  return (r.files || []).map(f => ({ id: f.id, name: f.name, ownedByMe: !!f.ownedByMe }));
}
async function create(family, me) {
  const ss = await gapi('POST', SH, {
    properties: { title: 'RuPeace · ' + family, timeZone: 'Asia/Kolkata' },
    sheets: SYS.map((t, i) => ({ properties: { title: t, index: i, gridProperties: { rowCount: 100, columnCount: 6 } } })),
  });
  const id = ss.spreadsheetId;
  await gapi('PUT', SH + '/' + id + '/values/' + enc("'_meta'!A1") + '?valueInputOption=RAW', { values: [
    ['app', 'RuPeace'], ['kind', 'household'], ['version', '1'], ['family', family], ['owner', me.email || ''], ['created', new Date().toISOString()],
    ['note', 'The RuPeace app keeps this file. Please change things in the app, not here.']] });
  await gapi('PATCH', DR + '/' + id + '?fields=id', { appProperties: { rupeace: 'household' }, description: 'RuPeace family data. Kept by the RuPeace app.' });
  return id;
}
async function open(id) {
  const r = await gapi('GET', SH + '/' + id + '?fields=' + enc('properties.title,sheets.properties.title'));
  const titles = (r.sheets || []).map(s => s.properties.title);
  if (titles.indexOf('_meta') < 0) throw new Error('That file is not a RuPeace family file.');
  const m = await gapi('GET', SH + '/' + id + '/values/' + enc("'_meta'!A1:B20") + '?valueRenderOption=UNFORMATTED_VALUE');
  const meta = {}; (m.values || []).forEach(row => { if (row[0]) meta[row[0]] = row[1]; });
  if (meta.app !== 'RuPeace') throw new Error('That file is not a RuPeace family file.');
  return { id, name: meta.family || r.properties.title, owner: meta.owner || '' };
}
async function share(id, email, message) {
  await gapi('POST', DR + '/' + id + '/permissions?sendNotificationEmail=true&emailMessage=' + enc(message || ''), { role: 'writer', type: 'user', emailAddress: email });
  return true;
}
/** takes a Google account's access to the family file away again (a cancelled invite, someone removed from Family);
   true if it had access. Only the file's owner (or whoever shared it) can. */
async function unshare(id, email) {
  const want = String(email || '').trim().toLowerCase();
  if (!want) return false;
  const r = await gapi('GET', DR + '/' + enc(id) + '/permissions?fields=' + enc('permissions(id,emailAddress,role)'));
  const p = (r.permissions || []).find(x => String(x.emailAddress || '').toLowerCase() === want && x.role !== 'owner');
  if (!p) return false;
  await gapi('DELETE', DR + '/' + enc(id) + '/permissions/' + enc(p.id));
  return true;
}

/* ---------- the lock: one phone writes at a time ----------
   A phone appends a ticket [who, its time, ''] to _lock; the oldest ticket still open holds the lock, and its phone
   marks it 'done' when it has written. The phone holding the lock has 60 s (HOLD) from the moment it could first have
   held it: after that it sends nothing more, and what it has on the way is cut off. So a phone frozen or on a crawling
   network half way can never write over what another phone saved after passing it over. Tickets left behind (a phone
   closed, killed or put away) are passed over and marked 'left', every one at once, on this phone's own clock:
   - the first ticket, once this phone has watched it stand first for 80 s (HOLD, and 20 s to spare);
   - any other ticket watched for 130 s (a phone waiting gives up within 90 s; its looks at _lock end within 10 s);
   - any ticket watched for 20 s that has no time, or a time no phone could have (a year off: Google would refuse
     that phone); and any other than the first whose time is over 10 minutes off (left behind long ago).
   A ticket's time is counted from when this phone first saw it (that answer's arrival) to when the latest look was
   sent, so a slow answer never makes a ticket look older than it is. One try waits up to 90 s and gives its ticket
   back on the way out, whatever went wrong; a phone put away while it waits gives it back too. Junk rows (typed by
   hand) are skipped; a deleted _lock tab is made again. And just before it writes, the phone holding the lock checks
   it still does and that nobody wrote since it read (stillMine).
   (Before: only the first ticket could go, one per try, so tickets left behind piled up and held sync up for good;
   and a phone held up half way could still write once another phone had gone ahead.) */
const HOLD = 60000, LEFT_AFTER = 80000, GIVE_UP = 90000, SEEN_DEAD = 130000, SEEN_OLD = 20000, STALE = 10 * 60000, LOOK = 10000;
const YEAR = 365 * 864e5;
const seenSince = new Map();                     // sheet id + ' ' + ticket -> when this phone first saw it open
const headSince = new Map();                     // sheet id + ' ' + ticket -> when this phone first saw it stand first
const ownLeft = new Map();                       // sheet id + ' ' + ticket -> since: this phone's own, from a try that is over
const forget = (m, k) => (m === ownLeft ? Date.now() - (ownLeft.get(k) || 0) > 60000 : true);   // one still on its way may land yet
/** rows of a values answer; anything else is a junk answer, never "empty" */
function rowsOf(v) {
  if (!v || v.values === undefined) return [];
  if (!Array.isArray(v.values)) { const e = new Error('Google sent an answer RuPeace could not read. Trying again shortly.'); e.junk = true; throw e; }
  return v.values.map(r => (Array.isArray(r) ? r : []));
}
const busyErr = msg => { const e = new Error(msg || 'Another phone is syncing. Trying again shortly.'); e.busy = true; return e; };
async function addLockTab(id) {
  try { await gapi('POST', SH + '/' + id + ':batchUpdate', { requests: [{ addSheet: { properties: { title: '_lock', gridProperties: { rowCount: 100, columnCount: 6 } } } }] }); }
  catch (e) { /* made meanwhile by another phone */ }
}
/** This phone's own tickets from tries that are over (an answer that never came back): marked 'left' a moment later,
 *  so other phones do not wait for them; a few tries, then the next sync of this phone does it. */
const sweeping = new Set();
function sweepSoon(id, k) {
  k = k || 0;
  if (sweeping.has(id) || k > 3 || ![...ownLeft.keys()].some(x => x.indexOf(id + ' ') === 0)) return;
  sweeping.add(id);
  setTimeout(async () => {
    let again = true;
    try {
      const rows = rowsOf(await gapi('GET', SH + '/' + id + '/values/' + enc("'_lock'!A:C") + '?valueRenderOption=UNFORMATTED_VALUE', null, 0, { ms: LOOK }));
      const mine = [];
      rows.forEach((r, i) => { const who = r[0] == null ? '' : String(r[0]).trim(); if (who && ownLeft.has(id + ' ' + who) && !(r[2] != null && String(r[2]).trim())) mine.push({ who, row: i + 1 }); });
      [...ownLeft.keys()].forEach(x => { if (x.indexOf(id + ' ') === 0 && !mine.some(m => id + ' ' + m.who === x) && forget(ownLeft, x)) ownLeft.delete(x); });   // finished, or never got there
      if (mine.length) await gapi('POST', SH + '/' + id + '/values:batchUpdate', { valueInputOption: 'RAW', data: mine.map(m => ({ range: "'_lock'!C" + m.row, values: [['left']] })) }, 0, { ms: LOOK });
      mine.forEach(m => ownLeft.delete(id + ' ' + m.who));
      again = [...ownLeft.keys()].some(x => x.indexOf(id + ' ') === 0);   // one still on its way: look again
    } catch (e) { /* again shortly */ }
    sweeping.delete(id);
    if (again) sweepSoon(id, k + 1);
  }, (2000 + 2000 * k) * TMO.pace);
}
async function lock(id, device) {
  const me = String(device || 'phone') + ':' + Math.random().toString(36).slice(2, 9);
  const ticket = { values: [[me, Date.now(), '']] };
  const append = () => gapi('POST', SH + '/' + id + '/values/' + enc("'_lock'!A:C") + ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS', ticket, 0, { ms: LOOK });
  let notFirst = Date.now();                                             // the ticket cannot stand first before it is sent
  let added;
  try {
    try { added = await append(); }
    catch (e) { if (e.status !== 400) throw e; await addLockTab(id); added = await append(); }   // the _lock tab was deleted
  } catch (e) {                                                          // Google may have it even so (the answer was lost):
    ownLeft.set(id + ' ' + me, Date.now());                              // this try is over, so it is passed over, never used
    sweepSoon(id);
    throw e;
  }
  const t0 = Date.now();
  const at = /^'?_lock'?!A(\d+)(?::C\1)?$/.exec(String(((added || {}).updates || {}).updatedRange || ''));
  let myRow = at ? Number(at[1]) : 0;                                    // Google says where it went
  try {
    for (;;) {
      const sent = Date.now();
      const rows = rowsOf(await gapi('GET', SH + '/' + id + '/values/' + enc("'_lock'!A:C") + '?valueRenderOption=UNFORMATTED_VALUE', null, 0, { ms: LOOK }));
      const now = Date.now();
      const open = [];
      rows.forEach((r, i) => {
        const who = r[0] == null ? '' : String(r[0]).trim();
        if (who && !(r[2] != null && String(r[2]).trim())) { const at = Number(r[1]); open.push({ who, row: i + 1, at: isFinite(at) && at > 0 ? at : 0 }); }
      });
      const mine = open.find(x => x.who === me);
      if (!mine) throw new Error('Could not get a turn to sync. Trying again shortly.');
      myRow = mine.row;
      const keyOf = x => id + ' ' + x.who;
      const still = new Set(open.map(keyOf));
      [seenSince, headSince, ownLeft].forEach(m => [...m.keys()].forEach(k => { if (k.indexOf(id + ' ') === 0 && !still.has(k) && forget(m, k)) m.delete(k); }));
      open.forEach(x => { if (!seenSince.has(keyOf(x))) seenSince.set(keyOf(x), now); });
      if (open[0].who === me) return { me, row: myRow, total: rows.length, until: notFirst + HOLD };
      notFirst = sent;                                                   // someone else stood first after this was sent
      if (!headSince.has(keyOf(open[0]))) headSince.set(keyOf(open[0]), now);
      const gone = open.filter((x, i) => {
        if (x.who === me) return false;
        if (ownLeft.has(keyOf(x))) return true;                          // this phone's own, from a try that failed
        const seen = sent - seenSince.get(keyOf(x));
        if (seen > SEEN_OLD && (!x.at || Math.abs(now - x.at) > YEAR)) return true;
        if (i === 0) return sent - headSince.get(keyOf(x)) > LEFT_AFTER;
        return seen > SEEN_DEAD || (seen > SEEN_OLD && Math.abs(now - x.at) > STALE);
      });
      if (gone.length) {
        try {
          await gapi('POST', SH + '/' + id + '/values:batchUpdate', { valueInputOption: 'RAW', data: gone.map(x => ({ range: "'_lock'!C" + x.row, values: [['left']] })) }, 0, { ms: LOOK });
          gone.forEach(x => { open.splice(open.indexOf(x), 1); seenSince.delete(keyOf(x)); headSince.delete(keyOf(x)); ownLeft.delete(keyOf(x)); });
        } catch (e) { /* the next look (or another phone) passes them over */ }
      }
      if (open[0].who === me) return { me, row: myRow, total: rows.length, until: notFirst + HOLD };
      const away = typeof document !== 'undefined' && document.visibilityState === 'hidden';
      if (away || now - t0 > GIVE_UP) throw busyErr();
      await wait((1200 + Math.random() * 800) * TMO.pace);              // gently: Google allows a phone about 60 reads a minute
    }
  } catch (e) {
    await giveBack(id, myRow, me);
    sweepSoon(id);
    throw e;
  }
}
/** Just before writing: this phone still holds the lock (nobody passed it over) and the Sheet's sync number is still
 *  the one it read. Else nothing is written: the changes stay waiting and go with the next try. */
async function stillMine(id, L, seqRead, hasProps) {
  const o = { until: L.until };
  const ranges = ["'_lock'!A" + L.row + ':C' + L.row].concat(hasProps ? ["'_props'!A1:B400"] : []);
  const r = await gapi('GET', SH + '/' + id + '/values:batchGet?' + ranges.map(x => 'ranges=' + enc(x)).join('&') + '&valueRenderOption=UNFORMATTED_VALUE', null, 0, o);
  const vr = r && Array.isArray(r.valueRanges) ? r.valueRanges : null;
  if (!vr || vr.length !== ranges.length) { const e = new Error('Google sent an answer RuPeace could not read. Trying again shortly.'); e.junk = true; throw e; }
  const t = rowsOf(vr[0])[0] || [];
  if (String(t[0] == null ? '' : t[0]) !== L.me || (t[2] != null && String(t[2]).trim())) throw busyErr('Another phone took over the sync. Trying again shortly.');
  let props = [];
  if (hasProps) props = rowsOf(vr[1]);
  else {                                                                 // no _props tab when it read (deleted by hand): still none?
    try { props = rowsOf(await gapi('GET', SH + '/' + id + '/values/' + enc("'_props'!A1:B400") + '?valueRenderOption=UNFORMATTED_VALUE', null, 0, o)); }
    catch (e) { if (e.status !== 400) throw e; }
  }
  const seq = (props.find(x => x[0] === 'SYNC_SEQ') || [])[1];
  if (String(seq == null ? '' : seq) !== String(seqRead == null ? '' : seqRead)) throw busyErr('Another phone synced first. Trying again shortly.');
}
/** The ticket goes back ('done'): a few tries, as others wait for it; failing that, this phone's next try marks it. */
async function giveBack(id, row, me) {
  for (let k = 0; row; k++) {
    try { await gapi('PUT', SH + '/' + id + '/values/' + enc("'_lock'!C" + row) + '?valueInputOption=RAW', { values: [['done']] }, 0, { ms: LOOK }); return true; }
    catch (e) { if (k >= 2) break; await wait(600 * (k + 1) * TMO.pace); }
  }
  ownLeft.set(id + ' ' + me, Date.now());
  return false;
}
async function unlock(id, L) {
  if (!L || !L.row) return;
  if (!await giveBack(id, L.row, L.me)) { sweepSoon(id); return; }
  if (L.total > 60) {                                                    // tidy: every ticket up to ours is finished
    try { await gapi('POST', SH + '/' + id + '/values:batchClear', { ranges: ["'_lock'!A1:C" + L.row] }); } catch (e) { /* next time */ }
  }
}

/* ---------- reading and writing the whole Sheet ---------- */
async function readAll(id, until) {
  const o = { until };
  const junk = () => { const e = new Error('Google sent an answer RuPeace could not read. Trying again shortly.'); e.junk = true; return e; };
  const meta = await gapi('GET', SH + '/' + id + '?fields=' + enc('sheets.properties(sheetId,title,gridProperties)'), null, 0, o);
  if (!meta || !Array.isArray(meta.sheets) || !meta.sheets.length) throw junk();          // a Sheet always has tabs
  const sheets = meta.sheets.map(s => s && s.properties).filter(p => p && typeof p.title === 'string');
  const titles = sheets.map(s => s.title).filter(t => t !== '_lock' && t !== '_meta');
  const grids = {};
  if (titles.length) {
    const r = await gapi('GET', SH + '/' + id + '/values:batchGet?' + titles.map(t => 'ranges=' + enc(tab(t))).join('&') +
      '&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING&majorDimension=ROWS', null, 0, o);
    if (!r || !Array.isArray(r.valueRanges) || r.valueRanges.length !== titles.length) throw junk();   // every tab, or nothing
    r.valueRanges.forEach((vr, i) => { grids[titles[i]] = rowsOf(vr); });
  }
  const props = {};
  (grids._props || []).forEach(r => { if (r[0] !== undefined && r[0] !== '') props[String(r[0])] = r[1] === undefined || r[1] === null ? '' : String(r[1]); });
  delete grids._props;
  return { sheets, grids, props };
}
const width = g => g.reduce((m, r) => Math.max(m, r.length), 0);
const cellOut = x => (x === undefined || x === null ? '' : (x instanceof Date ? x.toISOString() : x));
/* everything that changed goes in ONE values:batchUpdate (all or nothing): only the rows that differ from what was read
   (runs of them), with blanks where a row or a cell is no longer used, so a half-done write can't leave stray rows */
async function writeAll(id, sheets, before, after, propsBefore, propsAfter, until) {
  const byTitle = new Map(sheets.map(s => [s.title, s]));
  const data = [], structure = [];
  const put = (title, oldGrid, newGrid) => {
    if (JSON.stringify(oldGrid) === JSON.stringify(newGrid)) return;
    const rows = Math.max(oldGrid.length, newGrid.length, 1), cols = Math.max(width(oldGrid), width(newGrid), 1);
    const s = byTitle.get(title);
    const same = i => { const a = oldGrid[i] || [], b = newGrid[i] || []; for (let k = 0; k < cols; k++) if (cellOut(a[k]) !== cellOut(b[k])) return false; return true; };
    const runs = [];
    for (let i = 0; i < rows; i++) {
      if (s && same(i)) continue;                                        // a new tab gets every row
      const last = runs[runs.length - 1];
      if (last && i - last[1] <= 4) last[1] = i; else runs.push([i, i]); // a few unchanged rows between: one range
    }
    if (!runs.length) return;
    if (!s) structure.push({ addSheet: { properties: { title, gridProperties: { rowCount: rows + 200, columnCount: Math.max(26, cols), frozenRowCount: 1 } } } });
    else {
      if (s.gridProperties.rowCount < rows) structure.push({ appendDimension: { sheetId: s.sheetId, dimension: 'ROWS', length: rows - s.gridProperties.rowCount + 200 } });
      if (s.gridProperties.columnCount < cols) structure.push({ appendDimension: { sheetId: s.sheetId, dimension: 'COLUMNS', length: cols - s.gridProperties.columnCount } });
    }
    runs.forEach(([i0, i1]) => {
      const values = [];
      for (let i = i0; i <= i1; i++) { const src = newGrid[i] || [], row = new Array(cols); for (let k = 0; k < cols; k++) row[k] = cellOut(src[k]); values.push(row); }
      data.push({ range: tab(title) + '!A' + (i0 + 1) + ':' + colName(cols - 1) + (i1 + 1), values });
    });
  };
  Object.keys(after).forEach(t => { if (SYS.indexOf(t) < 0) put(t, before[t] || [], after[t] || []); });
  const pb = Object.keys(propsBefore).sort().map(k => [k, propsBefore[k]]), pa = Object.keys(propsAfter).sort().map(k => [k, propsAfter[k]]);
  put('_props', pb, pa);
  if (!data.length) return false;
  const o = { until };
  if (structure.length) await gapi('POST', SH + '/' + id + ':batchUpdate', { requests: structure }, 0, o);
  await gapi('POST', SH + '/' + id + '/values:batchUpdate', { valueInputOption: 'RAW', data }, 0, o);
  return true;
}

/** Everything replaced by these tables (a move from the old Google-script RuPeace, or a backup file). */
async function importAll(id, tables) {
  const L = await lock(id, 'import');
  try {
    const { sheets, grids, props } = await readAll(id, L.until);
    const eng = window.RPEngine.createRaw(grids, props, {});
    const r = eng.api('POST', '/api/import', { version: 1, tables, confirm: 'REPLACE' });
    if (!r.ok) throw new Error(r.error);
    await stillMine(id, L, props.SYNC_SEQ, sheets.some(s => s.title === '_props'));
    await writeAll(id, sheets, grids, eng.grids(), props, eng.props(), L.until);
    return r.data;
  } finally {
    unlock(id, L).catch(() => {});
  }
}

/* ---------- what the Google script used to answer ---------- */
async function syncHere(id, body, person) {
  const since = Number(body && body.since) || 0;
  const changes = (body && body.changes) || [];
  if (since > 0 && !changes.length) {                                    // nothing to send: has anything changed there?
    let row = null;
    try { row = rowsOf(await gapi('GET', SH + '/' + id + '/values/' + enc("'_props'!A1:B400") + '?valueRenderOption=UNFORMATTED_VALUE')).find(r => r[0] === 'SYNC_SEQ'); }
    catch (e) { if (e.status !== 400 && !e.junk) throw e; }                // no _props tab, or a junk answer: a full sync finds out
    if (row && Number(row[1]) === since) return { ok: true, data: { seq: since, idmap: {}, applied: [], conflicts: [], duplicates: [], errors: [], tables: null } };
  }
  const L = await lock(id, body && body.device);
  try {
    const { sheets, grids, props } = await readAll(id, L.until);
    const eng = window.RPEngine.createRaw(grids, props, { person });
    const res = eng.api('POST', '/api/sync', body);
    if (!res.ok) return res;
    if (!res.data.tables && !since) {                                    // a first copy, even of a family file still empty
      const ex = eng.api('GET', '/api/export');
      if (ex.ok) res.data.tables = ex.data.tables;
    }
    await stillMine(id, L, props.SYNC_SEQ, sheets.some(s => s.title === '_props'));
    await writeAll(id, sheets, grids, eng.grids(), props, eng.props(), L.until);
    return res;
  } finally {
    unlock(id, L).catch(() => {});
  }
}
/* ---------- backups: one .json per backup (the same file as Settings → Backup) in a "RuPeace backups" folder in the
   family owner's Drive. Only the owner's phone makes them (daily after its first sync of the day; the newest 30 are
   kept), so someone who leaves or is removed from the family keeps no copies. A member's phone bins, once, any it made
   of this family before (app 2.4.0 and earlier backed up on every phone). Restore and Reset are the owner's. ---------- */
const BK_KEEP = 30, BK_EVERY = 20 * 3600e3, BK_LAST = 'rp.bkLast';
const BK_FOLDER_Q = "appProperties has { key='rupeace' and value='backups' } and trashed=false";
async function bkFolder(make) {
  const r = await gapi('GET', DR + '?q=' + enc(BK_FOLDER_Q) + '&spaces=drive&fields=' + enc('files(id)'));
  if (r.files && r.files.length) return r.files[0].id;
  if (make === false) return null;
  return (await gapi('POST', DR + '?fields=id', { name: 'RuPeace backups', mimeType: 'application/vnd.google-apps.folder', appProperties: { rupeace: 'backups' } })).id;
}
const OWN = new Map();
/** who owns the family file: {mine, email, name} (asked once per run) */
async function ownerOf(id) {
  if (OWN.has(id)) return OWN.get(id);
  const f = await gapi('GET', DR + '/' + enc(id) + '?fields=' + enc('ownedByMe,owners(emailAddress,displayName)'));
  const w = (f.owners || [])[0] || {};
  const o = { mine: !!f.ownedByMe, email: String(w.emailAddress || '').toLowerCase(), name: w.displayName || w.emailAddress || 'the owner' };
  OWN.set(id, o);
  return o;
}
const notOwner = o => { const e = new Error('Backups are kept by the family’s owner, ' + o.name + '.'); e.member = true; return e; };
/** a member's phone: its own old backups of this family go to the bin, once (tagged ones by the tag; older untagged
    ones only when the family's owner is in them, so a backup of a family of their own is never touched) */
async function bkForget(id, o) {
  const done = 'rp.bkGone.' + id;
  try { if (localStorage.getItem(done)) return 0; } catch (e) { /* ignore */ }
  let n = 0;
  const folder = await bkFolder(false);
  if (folder) {
    const r = await gapi('GET', DR + '?q=' + enc("'" + folder + "' in parents and trashed=false") + '&pageSize=100&fields=' + enc('files(id,appProperties)'));
    for (const f of r.files || []) {
      const a = f.appProperties || {};
      if (a.rupeace !== '1' || (a.fam && a.fam !== id)) continue;
      if (!a.fam) {
        let data = null;
        try { data = await gapi('GET', DR + '/' + enc(f.id) + '?alt=media'); } catch (e) { continue; }
        const people = (data && data.tables && data.tables.people) || [];
        if (!o.email || !people.some(p => String(p.email || '').trim().toLowerCase() === o.email)) continue;
      }
      await gapi('PATCH', DR + '/' + enc(f.id) + '?fields=id', { trashed: true });
      n++;
    }
  }
  try { localStorage.setItem(done, String(Date.now())); } catch (e) { /* ignore */ }
  return n;
}
const bkShape = f => { const a = f.appProperties || {}; return { id: f.id, name: f.name, created: f.createdTime || '', size: Number(f.size || 0), kind: a.kind || 'manual',
  entries: Number(a.entries || 0), people: Number(a.people || 0), accounts: Number(a.accounts || 0), rows: Number(a.rows || 0) }; };
async function bkList(folder) {
  const q = "'" + folder + "' in parents and trashed=false";
  const r = await gapi('GET', DR + '?q=' + enc(q) + '&orderBy=' + enc('createdTime desc') + '&pageSize=100&fields=' + enc('files(id,name,createdTime,size,appProperties)'));
  return (r.files || []).filter(f => f.appProperties && f.appProperties.rupeace === '1').map(bkShape);
}
async function exportOf(id) {
  const { grids, props } = await readAll(id);
  const r = window.RPEngine.createRaw(grids, props, {}).api('GET', '/api/export');
  if (!r.ok) throw new Error(r.error);
  return r.data;
}
const bkEmpty = data => { const n = t => ((data.tables || {})[t] || []).length; return !n('entries') && !n('accounts') && n('people') <= 1; };
async function bkSave(id, kind, data) {
  const o = await ownerOf(id);
  if (!o.mine) throw notOwner(o);
  data = data || await exportOf(id);
  const n = t => (data.tables[t] || []).length, folder = await bkFolder();
  const d = new Date(), p = x => String(x).padStart(2, '0');
  const stamp = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + '.' + p(d.getMinutes());
  const k = ['manual', 'daily', 'before-reset', 'before-restore'].indexOf(kind) >= 0 ? kind : 'manual';
  const meta = { name: 'RuPeace backup ' + stamp + (k === 'manual' ? '' : ' (' + k + ')') + '.json', parents: [folder], mimeType: 'application/json',
    appProperties: { rupeace: '1', fam: String(id), kind: k, entries: String(n('entries')), people: String(n('people')), accounts: String(n('accounts')),
      rows: String(Object.keys(data.tables).reduce((s, t) => s + n(t), 0)) } };
  const b = 'rupeace' + Math.random().toString(36).slice(2) + Date.now();
  const body = '--' + b + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(meta) + '\r\n--' + b +
    '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(data) + '\r\n--' + b + '--';
  let r, text;
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, t = await token();
  try {                                                                 // a time limit, so a stalled upload never blocks backups for good
    await timed((async () => {
      r = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=' + enc('id,name,createdTime,size,appProperties'),
        { method: 'POST', signal: ctl ? ctl.signal : undefined, headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'multipart/related; boundary=' + b }, body });
      text = await r.text();
    })(), TMO.fetch * 4, () => { if (ctl) ctl.abort(); });
  } catch (e) {
    const er = new Error(e && e.timeout ? 'Google Drive is taking too long to take the backup. Try again in a moment.' : 'Can’t reach Google right now. Check your internet connection.');
    er.offline = !(e && e.timeout); er.timeout = !!(e && e.timeout); throw er;
  }
  if (!r.ok) throw new Error('Google Drive did not take the backup (' + r.status + '). Try again in a moment.');
  let got;
  try { got = JSON.parse(text); } catch (e) { got = null; }
  if (!got || typeof got !== 'object' || !got.id) throw new Error('Google Drive did not take the backup. Try again in a moment.');
  const saved = bkShape(got);
  try { localStorage.setItem(BK_LAST, String(Date.now())); } catch (e) { /* ignore */ }
  (await bkList(folder)).slice(BK_KEEP).forEach(f => { gapi('DELETE', DR + '/' + f.id).catch(() => {}); });
  return saved;
}
const bkLast = () => { try { return Number(localStorage.getItem(BK_LAST)) || 0; } catch (e) { return 0; } };
let bkDailyBusy = false;
function bkDaily(id) {                                                   // after a sync: once a day, quietly
  if (bkDailyBusy || Date.now() - bkLast() < BK_EVERY) return;
  bkDailyBusy = true;
  ownerOf(id).then(o => (o.mine ? exportOf(id).then(data => (bkEmpty(data) ? null : bkSave(id, 'daily', data))) : bkForget(id, o)))
    .catch(() => {}).then(() => { bkDailyBusy = false; });
}
async function backupRoute(id, method, path, body, person) {
  const o = await ownerOf(id);
  if (method === 'GET' && path === '/api/backups') {
    if (!o.mine) return { backups: [], member: true, owner: o.name, last: null, folder_url: '', keep: BK_KEEP };
    const folder = await bkFolder();
    return { backups: await bkList(folder), last: bkLast() || null, folder_url: 'https://drive.google.com/drive/folders/' + folder, keep: BK_KEEP };
  }
  if (method === 'POST' && path === '/api/backups') return { backup: await bkSave(id, (body || {}).kind) };
  if (method === 'GET' && path === '/api/backups/offer') {
    if (!o.mine || !bkEmpty(await exportOf(id))) return { empty: false, backups: [] };
    try { return { empty: true, backups: (await bkList(await bkFolder())).filter(f => f.entries || f.accounts || f.people > 1).slice(0, 6) }; }
    catch (e) { return { empty: true, backups: [], error: e.message }; }
  }
  if (method === 'POST' && path === '/api/backups/restore') {
    if ((body || {}).confirm !== 'REPLACE') throw new Error('Confirm that this backup should replace everything.');
    if (!o.mine) throw notOwner(o);
    const data = await gapi('GET', DR + '/' + enc(String(body.id || '')) + '?alt=media');
    if (!data || data.version !== 1 || !data.tables) throw new Error('That file isn’t a RuPeace backup.');
    const now = await exportOf(id);
    if (!bkEmpty(now)) await bkSave(id, 'before-restore', now);         // nothing is lost: what is here now is kept in Drive
    const res = await importAll(id, data.tables);
    return { restored: res.imported, signin_again: false };
  }
  throw new Error('This is not available in this version yet.');
}
/* Reset: a backup to Drive first (nothing is erased if Drive says no), then every table is emptied and the one who
   reset is put back as the first person, so this phone stays in the family. */
async function resetRoute(id, body, person) {
  if (!body || body.confirm !== 'RESET') throw new Error('Type RESET to confirm.');
  const o = await ownerOf(id);
  if (!o.mine) { const e = new Error('Only the family’s owner, ' + o.name + ', can reset its data.'); e.member = true; throw e; }
  let backup = null;
  if (body.backup) {
    const now = await exportOf(id);
    if (!bkEmpty(now)) {
      try { backup = await bkSave(id, 'before-reset', now); }
      catch (e) { throw new Error('The backup to Google Drive did not work, so nothing was erased (' + e.message + ').'); }
    }
  }
  const me = body.me || {};
  const L = await lock(id, 'reset');
  try {
    const { sheets, grids, props } = await readAll(id, L.until);
    const e = window.RPEngine.createRaw(grids, props, { person });
    const r = e.api('POST', '/api/reset', { confirm: 'RESET' });
    if (!r.ok) throw new Error(r.error);
    const p = e.api('POST', '/api/setup/people', { name: me.name || 'Me', email: me.email || '' });
    await stillMine(id, L, props.SYNC_SEQ, sheets.some(s => s.title === '_props'));
    await writeAll(id, sheets, grids, e.grids(), props, e.props(), L.until);
    return Object.assign({}, r.data, { backup, person: p.ok ? (p.data.row ? p.data.row.id : p.data.id) : null });
  } finally { unlock(id, L).catch(() => {}); }
}
/* Delete my data: the owner's family file goes to the bin (and, if asked, the backups folder); someone who joined
   leaves the family instead (their access to the file is removed). Then Google access for RuPeace is revoked. */
async function deleteMine(id, withBackups) {
  const f = await gapi('GET', DR + '/' + enc(id) + '?fields=' + enc('id,ownedByMe'));
  if (f.ownedByMe) await gapi('PATCH', DR + '/' + enc(id) + '?fields=id', { trashed: true });
  else {
    const about = await gapi('GET', 'https://www.googleapis.com/drive/v3/about?fields=' + enc('user(permissionId)'));
    await gapi('DELETE', DR + '/' + enc(id) + '/permissions/' + enc(about.user.permissionId));
  }
  if (withBackups) { try { await gapi('PATCH', DR + '/' + enc(await bkFolder()) + '?fields=id', { trashed: true }); } catch (e) { /* none */ } }
  try { const t = await token(); await fetch('https://oauth2.googleapis.com/revoke?token=' + enc(t), { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }); } catch (e) { /* signed out anyway */ }
  tok = null;
  return { owner: !!f.ownedByMe };
}

async function call(id, method, url, body, person) {
  const path = String(url).split('?')[0];
  try {
    if (method === 'POST' && path === '/api/sync') { const r = await syncHere(id, body || {}, person); if (r && r.ok) bkDaily(id); return r; }
    if (method === 'GET' && path === '/api/auth/me') return { ok: true, data: { person: person ? { id: person } : null } };
    if (path.indexOf('/api/backups') === 0) return { ok: true, data: await backupRoute(id, method, path, body, person) };
    if (method === 'POST' && path === '/api/reset') return { ok: true, data: await resetRoute(id, body, person) };
    if (method === 'POST' && path === '/api/import') {
      if ((body || {}).confirm !== 'REPLACE') throw new Error('There is already data here. Confirm that you want to replace all of it.');
      return { ok: true, data: await importAll(id, body.tables) };
    }
    return { ok: false, error: 'This is not available in this version yet.' };
  } catch (e) {
    return { ok: false, error: e.message || String(e), offline: !!e.offline, status: e.status || 0 };
  }
}

window.RPDrive = {
  available: NATIVE && !!feats.google,
  features: feats,
  native,
  signIn: async () => {
    const r = await native('googleSignIn', {});
    if (!r.ok) { const e = new Error(r.cancelled ? '' : (r.error || 'Google sign-in did not finish.')); e.cancelled = !!r.cancelled; throw e; }
    return { email: r.email, name: r.name || '', photo: r.photo || '', idToken: r.idToken };
  },
  signOut: () => { tok = null; return native('googleSignOut', {}); },
  allow: () => token(true),
  /** Google's own file picker, showing only these files (app 2.5+, feats.picker): RuPeace may then open the one the
   *  person taps, and nothing else in their Google account (drive.file). Resolves the picked file ids. */
  pick: async ids => {
    const r = await timed(native('googlePick', { fileIds: (ids || []).filter(Boolean).join(',') }), 10 * 60e3);
    if (!r.ok || !r.accessToken) { const e = new Error(r.cancelled ? '' : (r.error || 'Google’s file picker did not finish. Try again.')); e.cancelled = !!r.cancelled; throw e; }
    tok = r.accessToken; tokAt = Date.now();
    return String(r.picked || '').split(',').map(x => x.trim()).filter(Boolean);
  },
  find, create, open, share, unshare, call, importAll, deleteMine,
  /** the signed-in Google account's name and photo (Drive's about: works with the Drive access RuPeace already has) */
  me: async () => { const r = await gapi('GET', 'https://www.googleapis.com/drive/v3/about?fields=' + enc('user(displayName,photoLink,emailAddress)')); return r.user || {}; },
};
})();
