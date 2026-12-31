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
     .call(id, method, url, body, person) -> {ok, data | error}   what the Google script used to answer, done here
     .unlockKey(id) -> {ok, locked} | {ok: false, waiting}  a locked family file: this phone has its key, or waits to be let in
     .follow(from, to) -> {id, name, owner}               this phone goes with its family to the file it moved to (once it may open it)

   The lock (app 2.6, google/client/drive-lock.js, window.RPLock): a locked family file is scrambled with a family key
   only family phones hold, with a hidden copy in each person's own Google account (Drive's app data folder). Tab _meta
   row lock = the key's name; tab _keys = every phone of the family (its public key) and the family key wrapped for it,
   once a family phone has let it in. readAll() unscrambles and checks the seal, writeAll() scrambles the rows that
   changed and seals again; anything that does not check out is refused (err.tampered), and nothing is written over it.
   New families start locked (when this phone can keep the hidden copy); an existing one moves to a new file, locked
   from the start, when its owner locks it (POST /api/lock, moveOn: the old file's version history would keep it all
   readable otherwise). Family members can't share the file onward (writersCanShare off). */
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
/** an answer from Google that isn't what was asked for: never read as "nothing there" */
const junkErr = () => { const e = new Error('Google sent an answer RuPeace could not read. Trying again shortly.'); e.junk = true; return e; };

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
let tok = null, tokAt = 0, tokWait = null, reasked = 0;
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
    throw junkErr();
  }
  if (j === undefined) j = null;
  if (!r.ok) {
    const msg = (j && j.error && j.error.message) || ('Google said ' + r.status);
    // Google's consent screen has a tick box per permission: someone who leaves "the Drive files RuPeace makes" unticked
    // gets a token Google then refuses (403, "insufficient authentication scopes"). Ask Google once more (its screen
    // comes back with the box), at most once a minute, then say what to tick.
    const why = JSON.stringify((j && j.error) || '');
    const scope = r.status === 403 && /insufficient[^"]*scope|ACCESS_TOKEN_SCOPE_INSUFFICIENT|insufficientPermissions|granted scopes/i.test(why);
    if (scope && !o.noAsk && tries < 1 && Date.now() - reasked > 60e3) { reasked = Date.now(); tok = null; return gapi(method, url, body, tries + 1, o); }
    const er = new Error(scope ? 'RuPeace wasn’t given access to Google Drive. Try again, and on Google’s screen tick every box (RuPeace only sees the files it makes).'
      : r.status === 404 ? 'That RuPeace family file is not there, or this Google account can’t open it.'
      : r.status === 403 ? 'Google refused: ' + String(msg).slice(0, 160)                // Google's own words (a work account's admin, a switched-off service…)
      : msg);
    er.status = r.status; if (scope) er.code = 'scope'; throw er;
  }
  return j || {};
}
const SH = 'https://sheets.googleapis.com/v4/spreadsheets', DR = 'https://www.googleapis.com/drive/v3/files';
const enc = encodeURIComponent;
/** a Drive file to the bin (Google deletes it for good 30 days later) */
const trash = id => gapi('PATCH', DR + '/' + enc(id) + '?fields=id', { trashed: true });
const tab = t => "'" + String(t).replace(/'/g, "''") + "'";
const colName = k => { let s = ''; for (k++; k > 0; k = Math.floor((k - 1) / 26)) s = String.fromCharCode(65 + (k - 1) % 26) + s; return s; };
const SYS = ['_meta', '_props', '_lock', '_keys', '_nudge'];
/* tab _nudge: the bells, never locked, so a phone's background check can read them without the family key: only
   [id, to (a person id), kind (close_off | card_close), at]. No names, accounts or amounts: the full reminder stays in
   settings 'nudge.<id>' (locked with the rest). Rows older than 7 days are dropped when a new one is written. Made
   only from NUDGE_FROM on: a phone still on the screens before this one would read the tab as family data. */
const NUDGE_HEAD = ['id', 'to', 'kind', 'at'], NUDGE_KEEP = 7 * 864e5, NUDGE_FROM = window.RP_NUDGE_FROM != null ? Number(window.RP_NUDGE_FROM) : Date.parse('2026-12-24T00:00:00+05:30');
const KEYS_HEAD = ['device', 'email', 'pub', 'kid', 'wrap', 'by', 'at', 'since'];
const LK = () => window.RPLock || null;                  // drive-lock.js
/** this phone can keep the hidden copy of a family key (app 2.6+ asks Google for Drive's app data folder) */
const hasAppdata = () => !!feats.appdata;
const metaVal = (rows, k) => { const r = (rows || []).find(x => x && x[0] === k); return r && r[1] != null ? String(r[1]) : ''; };
const LOCKED = new Map();                                // file id -> the key's name, once read locked here

/* the app log (core/applog.js), when it is there: counts, dates and the file's short code only */
const applog = (k, d) => { try { if (window.App && App.applog) App.applog.log(k, d); } catch (e) { /* never stops the work */ } };
const logCode = id => { try { return window.App && App.applog ? App.applog.code(String(id)) : ''; } catch (e) { return ''; } };
/* ---------- the family file ---------- */
async function find() {
  const q = "appProperties has { key='rupeace' and value='household' } and trashed=false";
  const r = await gapi('GET', DR + '?q=' + enc(q) + '&spaces=drive&fields=' + enc('files(id,name,ownedByMe,createdTime)') + '&orderBy=createdTime');
  return (r.files || []).map(f => ({ id: f.id, name: f.name, ownedByMe: !!f.ownedByMe }));
}
/** A new family file. Locked from the start when this phone can keep the hidden copy of the key (else the owner can
 *  lock it later in Settings → Security); family members can't share it onward either way. */
async function create(family, me) {
  const L0 = LK();
  let k = L0 && L0.ok && hasAppdata() ? await L0.newKey() : null;
  const tabs = SYS.filter(t => t !== '_nudge').map((t, i) => ({ properties: { title: t, index: i, gridProperties: { rowCount: 100, columnCount: t === '_keys' ? 8 : 6 } } }));
  let id;
  try { id = (await gapi('POST', SH, { properties: { title: 'RuPeace · ' + family, timeZone: 'Asia/Kolkata' }, sheets: tabs })).spreadsheetId; }
  catch (e) { if (e.status !== 403 || e.code === 'scope') throw e; id = await createViaDrive(family, tabs, e); }
  if (k) {                                                               // the hidden copy first: no lock without it
    try { await hiddenSave(id, k.kid, k.raw); const back = await hiddenGet(id); if (!back || back.kid !== k.kid) k = null; }
    catch (e) { k = null; }
  }
  const at = new Date().toISOString();
  const data = [{ range: "'_meta'!A1", values: [
    ['app', 'RuPeace'], ['kind', 'household'], ['version', '1'], ['family', family], ['owner', me.email || ''], ['created', at],
    ['note', 'The RuPeace app keeps this file. Please change things in the app, not here.']].concat(k ? [['lock', k.kid], ['locked', at]] : []) },
  { range: "'_keys'!A1", values: [KEYS_HEAD] }];
  if (k) {
    const c = await L0.cipher(k.raw);
    data.push({ range: "'_props'!A1", values: [['SYNC_SEQ', ''], ['SEAL', await c.seal(L0.canon({ _props: [['SYNC_SEQ', '']] }))]] });
  }
  await gapi('POST', SH + '/' + id + '/values:batchUpdate', { valueInputOption: 'RAW', data });
  await gapi('PATCH', DR + '/' + id + '?fields=id', { appProperties: { rupeace: 'household' }, description: 'RuPeace family data. Kept by the RuPeace app.', writersCanShare: false });
  if (k) { L0.local.set(id, k.kid, k.raw); LOCKED.set(id, k.kid); }
  return id;
}
/** Google Sheets refused to make the file (403 "The caller does not have permission"): a full Google storage, or an
 *  account that may not use Sheets. Says which; else makes the file through Drive and sets its tabs up with Sheets. */
async function createViaDrive(family, tabs, first) {
  const say = (m, code) => { const e = new Error(m); e.status = 403; e.code = code; e.google = first.message; return e; };
  const full = () => say('Your Google storage is full, so Google won’t let RuPeace make the family file. Free up space in Google Drive, Gmail or Photos (or add storage), then tap Create again.', 'full');
  let q = null;
  try { q = await quota(); } catch (e) { /* go on: Drive says more below */ }
  if (q && q.full) throw full();
  let f;
  try { f = await gapi('POST', DR + '?fields=id', { name: 'RuPeace · ' + family, mimeType: 'application/vnd.google-apps.spreadsheet' }); }
  catch (e) {
    if (/quota|storage/i.test(e.message)) throw full();
    throw say('Google won’t let this account make files for RuPeace (Google said: ' + String(e.message).replace(/^Google refused: /, '').slice(0, 140) +
      '). A work, school or child account may have this turned off: try a personal Gmail account.', 'account');
  }
  try {
    const got = await gapi('GET', SH + '/' + f.id + '?fields=' + enc('sheets.properties(sheetId,title)'));
    const old = (got.sheets || []).map(s => s.properties.sheetId);
    await gapi('POST', SH + '/' + f.id + ':batchUpdate', { requests: tabs.map(t => ({ addSheet: t }))
      .concat(old.map(sheetId => ({ deleteSheet: { sheetId } })))
      .concat([{ updateSpreadsheetProperties: { properties: { timeZone: 'Asia/Kolkata' }, fields: 'timeZone' } }]) });
  } catch (e) {
    try { await trash(f.id); } catch (x) { /* left in the bin's way */ }
    throw say('Google won’t let this account use Google Sheets, where RuPeace keeps the family’s data (Google said: ' + String(e.message).replace(/^Google refused: /, '').slice(0, 140) +
      '). A work, school or child account may have Sheets turned off: try a personal Gmail account.', 'account');
  }
  return f.id;
}
/** A family kept only on a phone (its Google storage was full) moves into family file `id`: this person's row there,
 *  found by their Google email, else made from the phone's own Self row. Only then do the phone's waiting changes go,
 *  stamped with this real person: its own Self insert lands on that same row (one row per name). -> {person, seq} */
async function adopt(id, self, email) {
  const dev = 'setup-' + Math.random().toString(36).slice(2, 10);
  const first = await call(id, 'POST', '/api/sync', { device: dev, since: 0, changes: [] }, null);
  if (!first.ok) throw new Error(first.error || 'Google did not answer.');
  const people = ((first.data || {}).tables || {}).people || [];
  const p = people.find(x => LK().sameMail(x.email, email));          // drive-lock.js: always loaded first on a phone
  if (p) return { person: Number(p.id), name: p.name, seq: Number(first.data.seq) || 0 };
  const after = Object.assign({}, self, { id: -1 });
  const add = await call(id, 'POST', '/api/sync', { device: dev, since: Number(first.data.seq) || 0, changes: [{ cid: dev + '-self', at: new Date().toISOString(),
    table: 'people', key: -1, before: null, after }] }, null);
  if (!add.ok) throw new Error(add.error || 'Google did not answer.');
  const pid = add.data && add.data.idmap && add.data.idmap.people ? add.data.idmap.people['-1'] : null;
  if (!pid) throw new Error('Could not add you to the family file. Try again.');
  return { person: Number(pid), name: after.name, seq: Number(add.data.seq) || 0 };
}
async function open(id) {
  const r = await gapi('GET', SH + '/' + id + '?fields=' + enc('properties.title,sheets.properties.title'));
  const titles = (r.sheets || []).map(s => s.properties.title);
  if (titles.indexOf('_meta') < 0) throw new Error('That file is not a RuPeace family file.');
  const meta = {}; (await readRange(id, "'_meta'!A1:B20")).forEach(row => { if (row[0]) meta[row[0]] = row[1]; });
  if (meta.app !== 'RuPeace') throw new Error('That file is not a RuPeace family file.');
  const out = { id, name: meta.family || r.properties.title, owner: meta.owner || '', ownerName: '', locked: meta.lock ? String(meta.lock) : '',
    moved: meta.moved ? String(meta.moved) : '', from: meta.from ? String(meta.from) : '' };
  if (out.locked) {                                   // a phone waiting to be let in says whose phone to open
    try { const o = await ownerOf(id); out.ownerName = o.name && o.name !== o.email ? o.name : ''; } catch (e) { /* the email does */ }
  }
  return out;
}
async function share(id, email, message) {
  await gapi('POST', DR + '/' + id + '/permissions?sendNotificationEmail=true&emailMessage=' + enc(message || ''), { role: 'writer', type: 'user', emailAddress: email });
  if (GONE.delete(id + ' ' + String(email || '').trim().toLowerCase())) [...REFUSED].forEach(k => { if (k.startsWith(id + ' ')) REFUSED.delete(k); });   // invited again: their phone is asked about again
  return true;
}
/** someone's request to join is over (answered, or they were removed): its rows in _nudge go, so no phone shows it any more.
 *  A request made meanwhile stands below what was read here, so it is never written over. -> how many went */
async function bellsOff(id, email) {
  const want = 'join:' + String(email || '').trim().toLowerCase();
  if (want === 'join:') return 0;
  const old = (await readRange(id, tab('_nudge'))).slice(1), full = old.filter(r => r && r[0]), keep = full.filter(r => String(r[2] || '').trim().toLowerCase() !== want);
  if (keep.length === full.length) return 0;
  const rows = [NUDGE_HEAD].concat(keep.map(r => [0, 1, 2, 3].map(i => (r[i] == null ? '' : r[i]))));
  while (rows.length < old.length + 1) rows.push(['', '', '', '']);
  await gapi('PUT', SH + '/' + id + '/values/' + enc("'_nudge'!A1:D" + rows.length) + '?valueInputOption=RAW', { values: rows });
  return full.length - keep.length;
}
/** takes a Google account's access to the family file away again (a cancelled invite, someone removed from Family);
   true if it had access. Only the file's owner (or whoever shared it) can. */
async function unshare(id, email) {
  const want = String(email || '').trim().toLowerCase();
  if (!want) return false;
  GONE.add(id + ' ' + want);
  (PEND.get(id) || new Map()).forEach((q, d, all) => { if (String(q.email || '').trim().toLowerCase() === want) { all.delete(d); ASKED.delete(id + ' ' + d); } });   // their request to join goes with them: here,
  bellsOff(id, want).catch(() => {});                                    // and its notification
  const r = await gapi('GET', DR + '/' + enc(id) + '/permissions?fields=' + enc('permissions(id,emailAddress,role)'));
  const p = (r.permissions || []).find(x => String(x.emailAddress || '').toLowerCase() === want && x.role !== 'owner');
  if (!p) return false;
  await gapi('DELETE', DR + '/' + enc(id) + '/permissions/' + enc(p.id));
  return true;
}

/* ---------- the lock's keys: this phone's, the hidden copy, and letting family phones in ---------- */
let meWait = null;
/** this phone's Google account (lower case) */
function myEmail() {
  if (!meWait) meWait = gapi('GET', 'https://www.googleapis.com/drive/v3/about?fields=' + enc('user(emailAddress)'))
    .then(r => String((r.user || {}).emailAddress || '').trim().toLowerCase(), e => { meWait = null; throw e; });
  return meWait;
}
/** rows of tab _keys -> [{row (the Sheet's row number), device, email, pub, kid, wrap, by, at, since}] */
function keysParse(rows) {
  const out = [];
  (rows || []).forEach((r, i) => {
    const s = k => (r[k] == null ? '' : String(r[k]).trim());
    if (!s(0) || s(0) === 'device') return;                                        // the header, or a blank row
    out.push({ row: i + 1, device: s(0), email: s(1).toLowerCase(), pub: s(2), kid: s(3), wrap: s(4), by: s(5), at: s(6), since: s(7) });
  });
  return out;
}
async function addKeysTab(id) {
  if (!await addTab(id, '_keys', 100, 8)) return;                                  // made meanwhile by another phone
  await gapi('PUT', SH + '/' + id + '/values/' + enc("'_keys'!A1") + '?valueInputOption=RAW', { values: [KEYS_HEAD] });
}
/** this phone's row in _keys (its public key and Google account), so a family phone can let it in; once per file.
 *  -> false (it is there already), or the row written, put into keyRows too when Google says where it went */
async function register(id, keyRows) {
  const L0 = LK();
  if (!L0 || !L0.ok) return false;
  const d = await L0.device();
  if (keysParse(keyRows).some(x => x.device === d.id)) return false;
  if (keyRows === undefined) await addKeysTab(id);
  const row = [d.id, await myEmail(), d.pub, '', '', '', '', new Date().toISOString()];
  const r = await gapi('POST', SH + '/' + id + '/values/' + enc("'_keys'!A:H") + ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS', { values: [row] });
  const m = /![A-Z]+(\d+)/.exec(String(((r || {}).updates || {}).updatedRange || ''));
  if (m && Array.isArray(keyRows)) keyRows[Number(m[1]) - 1] = row;
  return row;
}
/* The hidden copy: one small file per family in this Google account's app data folder (only RuPeace can open it) */
const HID = id => 'rupeace-key-' + id + '.json';
async function hiddenList(id) {
  const r = await gapi('GET', DR + '?spaces=appDataFolder&q=' + enc("name='" + HID(id) + "'") + '&fields=' + enc('files(id,name,createdTime)') + '&pageSize=20', null, 0, { noAsk: true });   // optional: never brings Google's screen back
  return r.files || [];
}
async function hiddenGet(id) {
  const L0 = LK();
  if (!L0 || !hasAppdata()) return null;
  for (const f of await hiddenList(id)) {
    let j = null;
    try { j = await gapi('GET', DR + '/' + enc(f.id) + '?alt=media', null, 0, { noAsk: true }); } catch (e) { continue; }
    if (!j || j.file !== id || !j.kid || !j.k) continue;
    try { const raw = L0.unb64(j.k); if ((await L0.kidOf(raw)) === j.kid) return { kid: j.kid, raw }; } catch (e) { /* not a key */ }
  }
  return null;
}
/** keeps this family key hidden in this Google account; true once it is there */
async function hiddenSave(id, kid, raw) {
  const L0 = LK();
  if (!L0 || !hasAppdata()) return false;
  const was = await hiddenList(id);
  const got = await upload({ name: HID(id), parents: ['appDataFolder'], mimeType: 'application/json' },
    JSON.stringify({ app: 'RuPeace', kind: 'family-key', file: id, kid, k: L0.b64(raw) }), 'id');
  for (const f of was) if (f.id !== got.id) await gapi('DELETE', DR + '/' + enc(f.id)).catch(() => {});
  return true;
}
/** the hidden copy, kept: when Google doesn't take it now (the token from Google's picker has no app data access; no
 *  network), it is tried again after a later sync (hiddenDue) until it is there */
const HID_DUE = id => 'rp.hidDue.' + id;
async function hiddenKeep(id, kid, raw) {
  let ok = false;
  try { ok = await hiddenSave(id, kid, raw); } catch (e) { ok = false; }
  try { if (ok) localStorage.removeItem(HID_DUE(id)); else if (hasAppdata()) localStorage.setItem(HID_DUE(id), kid); } catch (e) { /* ignore */ }
  return ok;
}
async function hiddenDue(id) {
  let kid = null;
  try { kid = localStorage.getItem(HID_DUE(id)); } catch (e) { kid = null; }
  if (!kid) return;
  const have = LK() && LK().local.get(id);
  if (!have || have.kid !== kid) { try { localStorage.removeItem(HID_DUE(id)); } catch (e) { /* ignore */ } return; }
  await hiddenKeep(id, have.kid, have.raw);
}
async function hiddenForget(id) {
  if (!hasAppdata()) return;
  for (const f of await hiddenList(id)) await gapi('DELETE', DR + '/' + enc(f.id)).catch(() => {});
}
/* My own Gold marks (core/gold.js), in the same hidden folder: that I had Gold, and what I pay for */
const GOLDF = 'rupeace-gold.json';
const goldList = async () => (await gapi('GET', DR + '?spaces=appDataFolder&q=' + enc("name='" + GOLDF + "'") + '&fields=' + enc('files(id)') + '&pageSize=20', null, 0, { noAsk: true })).files || [];
async function goldGet() {
  if (!hasAppdata()) return null;
  const out = [];
  for (const f of await goldList()) { const j = await gapi('GET', DR + '/' + enc(f.id) + '?alt=media', null, 0, { noAsk: true }); if (j && Array.isArray(j.marks)) out.push(...j.marks); }
  return out.filter(x => typeof x === 'string').slice(0, 20);
}
async function goldSave(marks) {
  if (!hasAppdata()) return false;
  const was = await goldList();
  const got = await upload({ name: GOLDF, parents: ['appDataFolder'], mimeType: 'application/json' }, JSON.stringify({ app: 'RuPeace', kind: 'gold', marks }), 'id');
  for (const f of was) if (f.id !== got.id) await gapi('DELETE', DR + '/' + enc(f.id)).catch(() => {});
  return true;
}
async function goldForget() { if (hasAppdata()) for (const f of await goldList()) await gapi('DELETE', DR + '/' + enc(f.id)).catch(() => {}); }
/** the family key named `kid` for this phone: kept here, wrapped for this phone in _keys, or the hidden copy; null if
 *  none of them has it (a family phone has to let this phone in) */
async function keyOf(id, kid, keyRows) {
  const L0 = LK();
  const have = L0.local.get(id);
  if (have && have.kid === kid) return have.raw;
  const d = await L0.device();
  const mine = keysParse(keyRows).find(x => x.device === d.id);
  if (mine && mine.kid === kid && mine.wrap) {
    try {
      const raw = await L0.unwrap(id, kid, mine.wrap);
      L0.local.set(id, kid, raw);
      await hiddenKeep(id, kid, raw);                                    // or after a later sync
      return raw;
    } catch (e) { /* not for this phone after all */ }
  }
  try { const h = await hiddenGet(id); if (h && h.kid === kid) { L0.local.set(id, kid, h.raw); return h.raw; } } catch (e) { /* none */ }
  return null;
}
const waitErr = () => { const e = new Error('The family data is locked. A family phone lets this phone in: open RuPeace on one.'); e.waiting = true; return e; };
/** a phone that asked to be let in and was not (its Google account isn't in the family, or this phone doesn't decide
 *  for it): not asked again this run */
const REFUSED = new Set();
/** someone's new phone the Family Owner was asked about this run (Approve / Not them): no full sync for it again until
 *  they answer (approveJoin) */
const ASKED = new Set();
/** Google accounts removed from the family on this phone, this run: `file email`. Invited again: share() takes it out */
const GONE = new Set();
/** those requests, by file: device -> {device, email, name, rel, since}, until the Family Owner answers */
const PEND = new Map();
const pendingJoins = id => [...(PEND.get(id) || new Map()).values()];
/* the Family Owner's answers, kept on their phone: rp.joinOk.<file> / rp.joinNo.<file> = [device, ...] */
const joinGet = (k, id) => { try { return JSON.parse(localStorage.getItem('rp.' + k + '.' + id) || '[]') || []; } catch (e) { return []; } };
const joinPut = (k, id, list) => { try { localStorage.setItem('rp.' + k + '.' + id, JSON.stringify(list.slice(-50))); } catch (e) { /* kept for this run */ } };
/** The Family Owner's answer to a request to join: yes lets that phone in at the next sync */
function approveJoin(id, device, yes) {
  const k = yes ? 'joinOk' : 'joinNo', list = joinGet(k, id).filter(d => d !== device);
  list.push(device); joinPut(k, id, list);
  ASKED.delete(id + ' ' + device);
  const q = PEND.has(id) && PEND.get(id).get(device);
  if (q && q.email) bellsOff(id, q.email).catch(() => {});                // answered: no notification of it later
  if (PEND.has(id)) PEND.get(id).delete(device);
  if (!yes) REFUSED.add(id + ' ' + device);
}
/** Lets in the family phones waiting in _keys: the family key, wrapped for each one whose Google account is in the
 *  family (a person with that email, or an account the file is shared with). A new phone of this person, or of the
 *  Family Owner, goes in by itself; anyone else's waits for the Family Owner to approve it on their phone (ask).
 *  -> {ranges to write, letIn: [{email, name}], ask: [{device, email, name, rel, since}]} */
async function letIn(id, R) {
  const out = { ranges: [], letIn: [], ask: [] };
  if (!R.lock || !R.keys) return out;
  const L0 = LK(), kid = R.lock.kid;
  const wait = keysParse(R.keys).filter(x => x.pub && x.email && !(x.kid === kid && x.wrap) && !REFUSED.has(id + ' ' + x.device) && !ASKED.has(id + ' ' + x.device));
  if (!wait.length) return out;
  const pg = R.grids.people || [], h = (pg[0] || []).map(String), col = n => h.indexOf(n);
  const names = new Map();
  pg.slice(1).forEach(r => {
    const em = String(r[col('email')] == null ? '' : r[col('email')]).trim().toLowerCase(), act = r[col('active')];
    if (em && !(act === 0 || act === '0' || act === false || String(act).toUpperCase() === 'FALSE')) names.set(em, { name: String(r[col('name')] || ''), rel: String(r[col('relation')] || '') });
  });
  try {
    const p = await gapi('GET', DR + '/' + enc(id) + '/permissions?fields=' + enc('permissions(emailAddress,role)'));
    (p.permissions || []).forEach(x => { const em = String(x.emailAddress || '').toLowerCase(); if (em && !names.has(em)) names.set(em, { name: '', rel: '' }); });
  } catch (e) { /* a member's phone may not see who it is shared with: the family list does */ }
  [...names.keys()].forEach(em => { if (GONE.has(id + ' ' + em)) names.delete(em); });      // removed on this phone: out, whatever the family list still says
  const me = await L0.device(), at = new Date().toISOString();
  let own = null, mail = '';
  try { own = await ownerOf(id); } catch (e) { own = null; }
  try { mail = await myEmail(); } catch (e) { mail = ''; }
  const ok = new Set(joinGet('joinOk', id)), no = new Set(joinGet('joinNo', id));
  for (const x of wait) {
    if (!names.has(x.email)) { REFUSED.add(id + ' ' + x.device); continue; }
    const who = names.get(x.email);
    if (x.email !== mail && !(own && x.email === own.email)) {           // someone else's phone: the Family Owner decides
      if (!own) continue;                                                  // Google didn't say whose family it is: asked again at the next sync
      if (!own.mine || no.has(x.device)) { REFUSED.add(id + ' ' + x.device); continue; }
      if (!ok.has(x.device)) {
        const q = { device: x.device, email: x.email, name: who.name, rel: who.rel, since: x.since };
        ASKED.add(id + ' ' + x.device); out.ask.push(q);
        if (!PEND.has(id)) PEND.set(id, new Map());
        PEND.get(id).set(x.device, q);
        continue;
      }
    }
    try {
      const wrap = await L0.wrapFor(id, kid, R.lock.raw, x.device, x.pub);
      out.ranges.push({ range: "'_keys'!D" + x.row + ':G' + x.row, values: [[kid, wrap, me.id, at]] });
      if (x.device !== me.id) out.letIn.push({ email: x.email, name: who.name || '' });
    } catch (e) { REFUSED.add(id + ' ' + x.device); }                        // not a public key
  }
  return out;
}
/** is there something for this phone to do in _keys: not in it yet, a key waiting for it, or a phone to let in? */
async function keysDue(id, keyRows) {
  const L0 = LK();
  if (!L0 || !L0.ok) return false;
  const d = await L0.device(), rows = keysParse(keyRows), mine = rows.find(x => x.device === d.id), have = L0.local.get(id);
  if (!mine) return true;
  if (mine.wrap && mine.kid && (!have || have.kid !== mine.kid)) return true;
  return !!have && rows.some(x => x.pub && x.email && !(x.kid === have.kid && x.wrap) && !REFUSED.has(id + ' ' + x.device) && !ASKED.has(id + ' ' + x.device));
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
   sent, so a slow answer never makes a ticket look older than it is.
   This phone's own ticket, left by a page that is gone (RuPeace swiped away half way), does not cost the 80 s (31 Dec
   2026): see endedHere() below. One try waits up to 90 s and gives its ticket
   back on the way out, whatever went wrong; a phone put away while it waits gives it back too. Junk rows (typed by
   hand) are skipped; a deleted _lock tab is made again. And just before it writes, the phone holding the lock checks
   it still does and that nobody wrote since it read (stillMine).
   (Before: only the first ticket could go, one per try, so tickets left behind piled up and held sync up for good;
   and a phone held up half way could still write once another phone had gone ahead.) */
const HOLD = 60000, LEFT_AFTER = 80000, GIVE_UP = 90000, SEEN_DEAD = 130000, SEEN_OLD = 20000, STALE = 10 * 60000, LOOK = 10000;
const YEAR = 365 * 864e5;
/* This phone's own tickets. The device's code in a ticket's name is not enough to pass it over: a second tab of the same
   browser has the same code, and so has this page's own try that ran out of time but is still on its way. So a page holds
   the browser's own lock (Web Locks) under the ticket's name while the ticket counts, and the browser lets go of it when
   the page is gone. A ticket of this device marked 'live-' whose lock nobody holds is over: passed over at once when it is
   too old to have anything on its way (by this phone's own clock, which wrote it), else after 5 s. Without Web Locks a
   ticket is not marked, and the 80 s stay. Only a sync has a device's own code: 'import', 'reset' and 'move' are the same
   words on every phone, so those are never passed over this way. */
const LIVE = 'rupeace-sync:', OWN_QUIET = 5000, OVER = HOLD + GIVE_UP + 10000;
/* Whose phone a ticket is, for the app log only: the person's short code and that phone's report code, as they stand in
   its own reports ("k3f2.RAB2CDE-", after the device's code). No name, no email; the family's own Sheet is where it goes. */
const tagOf = () => { try { const t = window.App && App.applog && App.applog.tag ? App.applog.tag() : ''; return /^[0-9a-z]{4,6}\.R[A-Z2-9]{6}$/.test(t) ? t + '-' : ''; } catch (e) { return ''; } };
const tagIn = who => { const m = /:(?:live-)?([0-9a-z]{4,6})\.(R[A-Z2-9]{6})-[0-9a-z]+$/.exec(String(who)); return m ? { who: m[1], rep: m[2] } : {}; };
const ownCode = d => (/^[0-9a-z-]{20,64}$/i.test(String(d || '')) && !/^(setup|probe)-/.test(d) ? String(d) : '');
const webLocks = () => { const n = typeof navigator !== 'undefined' ? navigator.locks : null; return n && n.request && n.query ? n : null; };
/** the browser's lock under this name, held until the answer is called; null: this browser has none (or did not say) */
function holdLive(name) {
  const W = webLocks();
  if (!W) return Promise.resolve(null);
  return new Promise(done => {
    let late = false;
    const no = () => { late = true; clearTimeout(t); done(null); }, t = setTimeout(no, 1000);
    try {
      Promise.resolve(W.request(LIVE + name, { ifAvailable: true }, l => {
        if (late || !l) return no();
        return new Promise(free => { clearTimeout(t); done(free); });
      })).catch(no);
    } catch (e) { no(); }
  });
}
/** which of these open tickets are this phone's own from a page that is gone: a Set of their names */
async function endedHere(open, code) {
  const W = webLocks(), mine = code ? open.filter(x => x.who.indexOf(code + ':live-') === 0) : [];
  if (!W || !mine.length) return new Set();
  try {
    const q = await timed(Promise.resolve(W.query()), 1000);
    if (!q || !Array.isArray(q.held)) return new Set();
    const held = new Set(q.held.map(l => l && l.name));
    return new Set(mine.map(x => x.who).filter(w => !held.has(LIVE + w)));
  } catch (e) { return new Set(); }                                      // not known: the 80 s as before
}
const seenSince = new Map();                     // sheet id + ' ' + ticket -> when this phone first saw it open
const headSince = new Map();                     // sheet id + ' ' + ticket -> when this phone first saw it stand first
const ownLeft = new Map();                       // sheet id + ' ' + ticket -> since: this phone's own, from a try that is over
const forget = (m, k) => (m === ownLeft ? Date.now() - (ownLeft.get(k) || 0) > 60000 : true);   // one still on its way may land yet
/** rows of a values answer; anything else is a junk answer, never "empty" */
function rowsOf(v) {
  if (!v || v.values === undefined) return [];
  if (!Array.isArray(v.values)) throw junkErr();
  return v.values.map(r => (Array.isArray(r) ? r : []));
}
/** the rows of one range of a Sheet, as stored */
const readRange = async (id, range, o) => rowsOf(await gapi('GET', SH + '/' + id + '/values/' + enc(range) + '?valueRenderOption=UNFORMATTED_VALUE', null, 0, o));
/** the rows of several ranges in one read, in order (more: extra query); an answer without every one of them is junk */
async function readRanges(id, ranges, o, more) {
  const r = await gapi('GET', SH + '/' + id + '/values:batchGet?' + ranges.map(x => 'ranges=' + enc(x)).join('&') + '&valueRenderOption=UNFORMATTED_VALUE' + (more || ''), null, 0, o);
  if (!r || !Array.isArray(r.valueRanges) || r.valueRanges.length !== ranges.length) throw junkErr();
  return r.valueRanges.map(v => rowsOf(v));
}
/** a new tab: true once made, false when Google said no (most likely another phone made it meanwhile) */
async function addTab(id, title, rowCount, columnCount) {
  try { await gapi('POST', SH + '/' + id + ':batchUpdate', { requests: [{ addSheet: { properties: { title, gridProperties: { rowCount, columnCount } } } }] }); return true; }
  catch (e) { return false; }
}
const busyErr = msg => { const e = new Error(msg || 'Another phone is syncing. Trying again shortly.'); e.busy = true; return e; };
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
      const rows = await readRange(id, "'_lock'!A:C", { ms: LOOK });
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
  const code = ownCode(device), rand = (code ? tagOf() : '') + Math.random().toString(36).slice(2, 9);
  let me = String(device || 'phone') + ':live-' + rand;
  const free = code ? await holdLive(me) : null;
  if (!free) me = String(device || 'phone') + ':' + rand;
  const over = () => { if (free) free(); };
  const ticket = { values: [[me, Date.now(), '']] };
  const append = () => gapi('POST', SH + '/' + id + '/values/' + enc("'_lock'!A:C") + ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS', ticket, 0, { ms: LOOK });
  let notFirst = Date.now();                                             // the ticket cannot stand first before it is sent
  let added;
  try {
    try { added = await append(); }
    catch (e) { if (e.status !== 400) throw e; await addTab(id, '_lock', 100, 6); added = await append(); }   // the _lock tab was deleted
  } catch (e) {                                                          // Google may have it even so (the answer was lost):
    ownLeft.set(id + ' ' + me, Date.now());                              // this try is over, so it is passed over, never used
    over();
    sweepSoon(id);
    throw e;
  }
  const t0 = Date.now();
  const at = /^'?_lock'?!A(\d+)(?::C\1)?$/.exec(String(((added || {}).updates || {}).updatedRange || ''));
  let myRow = at ? Number(at[1]) : 0;                                    // Google says where it went
  // whose ticket stood in the way, for the app log: this phone's own or another phone's, and whether it had to be passed over
  let turn = null;
  const won = total => ({ me, row: myRow, total, until: notFirst + HOLD, free: over, turn: turn && (turn.left || Date.now() - t0 > 10000) ? Object.assign(turn, { ms: Date.now() - t0 }) : null });
  try {
    for (;;) {
      const sent = Date.now();
      const rows = await readRange(id, "'_lock'!A:C", { ms: LOOK });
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
      if (open[0].who === me) return won(rows.length);
      notFirst = sent;                                                   // someone else stood first after this was sent
      turn = Object.assign({ own: !!code && open[0].who.indexOf(code + ':') === 0, left: !!turn && turn.left }, tagIn(open[0].who));
      const ended = await endedHere(open, code);
      if (!headSince.has(keyOf(open[0]))) headSince.set(keyOf(open[0]), now);
      const gone = open.filter((x, i) => {
        if (x.who === me) return false;
        if (ownLeft.has(keyOf(x))) return true;                          // this phone's own, from a try that failed
        const seen = sent - seenSince.get(keyOf(x));
        if (ended.has(x.who) && (seen >= OWN_QUIET || (x.at && now - x.at > OVER && now - x.at < YEAR))) return true;   // a page of this phone that is gone
        if (seen > SEEN_OLD && (!x.at || Math.abs(now - x.at) > YEAR)) return true;
        if (i === 0) return sent - headSince.get(keyOf(x)) > LEFT_AFTER;
        return seen > SEEN_DEAD || (seen > SEEN_OLD && Math.abs(now - x.at) > STALE);
      });
      if (gone.length) {
        try {
          await gapi('POST', SH + '/' + id + '/values:batchUpdate', { valueInputOption: 'RAW', data: gone.map(x => ({ range: "'_lock'!C" + x.row, values: [['left']] })) }, 0, { ms: LOOK });
          if (gone.indexOf(open[0]) >= 0) turn.left = true;
          gone.forEach(x => { open.splice(open.indexOf(x), 1); seenSince.delete(keyOf(x)); headSince.delete(keyOf(x)); ownLeft.delete(keyOf(x)); });
        } catch (e) { /* the next look (or another phone) passes them over */ }
      }
      if (open[0].who === me) return won(rows.length);
      const away = typeof document !== 'undefined' && document.visibilityState === 'hidden';
      if (away || now - t0 > GIVE_UP) throw Object.assign(busyErr(turn.own ? 'This phone is still finishing its last sync. Trying again shortly.' : ''), { turn });
      await wait((1200 + Math.random() * 800) * TMO.pace);              // gently: Google allows a phone about 60 reads a minute
    }
  } catch (e) {
    await giveBack(id, myRow, me);
    over();
    sweepSoon(id);
    throw e;
  }
}
/** Just before writing: this phone still holds the lock (nobody passed it over) and the Sheet's sync number is still
 *  the one it read. Else nothing is written: the changes stay waiting and go with the next try. */
async function stillMine(id, L, seqRead, hasProps) {
  const o = { until: L.until };
  const vr = await readRanges(id, ["'_lock'!A" + L.row + ':C' + L.row].concat(hasProps ? ["'_props'!A1:B400"] : []), o);
  const t = vr[0][0] || [];
  if (String(t[0] == null ? '' : t[0]) !== L.me || (t[2] != null && String(t[2]).trim())) throw busyErr('Another phone took over the sync. Trying again shortly.');
  let props = [];
  if (hasProps) props = vr[1];
  else {                                                                 // no _props tab when it read (deleted by hand): still none?
    try { props = await readRange(id, "'_props'!A1:B400", o); }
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
  if (!L || !L.row) { if (L) L.free(); return; }
  const back = await giveBack(id, L.row, L.me);
  L.free();
  if (!back) { sweepSoon(id); return; }
  if (L.total > 60) {                                                    // tidy: every ticket up to ours is finished
    try { await gapi('POST', SH + '/' + id + '/values:batchClear', { ranges: ["'_lock'!A1:C" + L.row] }); } catch (e) { /* next time */ }
  }
}

/* ---------- reading and writing the whole Sheet ---------- */
/** Every tab of the family file. -> {sheets, grids (plain), props, meta (_meta rows), keys (_keys rows, or undefined:
 *  no such tab), raw (the data tabs and _props as stored), lock (null, or {kid, raw: the key, c: its cipher, stored,
 *  pRows: _props rows unscrambled, by row)}.
 *  Locked: every row is unscrambled and the seal checked; a row that isn't one of ours, or was moved, changed or
 *  removed, refuses the whole file (err.tampered). o2.tolerant (a restore, a repair, a reset: everything is replaced
 *  anyway): what can't be read is left out instead. No key for this phone: it asks to be let in (err.waiting). */
async function readAll(id, until, o2) {
  o2 = o2 || {};
  const o = { until };
  const meta = await gapi('GET', SH + '/' + id + '?fields=' + enc('sheets.properties(sheetId,title,gridProperties)'), null, 0, o);
  if (!meta || !Array.isArray(meta.sheets) || !meta.sheets.length) throw junkErr();       // a Sheet always has tabs
  const sheets = meta.sheets.map(s => s && s.properties).filter(p => p && typeof p.title === 'string');
  const titles = sheets.map(s => s.title).filter(t => t !== '_lock');
  const grids = {};
  if (titles.length) {                                                   // every tab, or nothing
    (await readRanges(id, titles.map(tab), o, '&dateTimeRenderOption=FORMATTED_STRING&majorDimension=ROWS')).forEach((rows, i) => { grids[titles[i]] = rows; });
  }
  const metaRows = grids._meta || [], hasKeys = '_keys' in grids, keyRows = grids._keys, nudge = grids._nudge;
  if (metaVal(metaRows, 'moved')) throw movedErr(metaVal(metaRows, 'moved'));   // the family lives in another file now
  delete grids._meta; delete grids._keys; delete grids._nudge;
  const raw = Object.assign({}, grids);
  const L0 = LK(), had = L0 && L0.local.get(id);
  let kid = metaVal(metaRows, 'lock'), fixMeta = false;
  if (!kid && had && o2.tolerant) { kid = had.kid; fixMeta = true; }      // unlocked by hand: a restore or repair locks it again
  if (!kid) {
    // a phone that holds this family's key has seen the file locked: unlocked by hand is not taken
    if (had && !o2.tolerant) throw L0.bad('The family file was unlocked outside RuPeace.');
    const props = {};
    (grids._props || []).forEach(r => { if (r[0] !== undefined && r[0] !== '') props[String(r[0])] = r[1] === undefined || r[1] === null ? '' : String(r[1]); });
    delete grids._props;
    return { sheets, grids, props, meta: metaRows, keys: hasKeys ? keyRows : undefined, nudge, raw, lock: null };
  }
  if (!L0 || !L0.ok) throw new Error('This phone can’t open the locked family data. Update Android System WebView from the Play Store.');
  let key = fixMeta ? had.raw : await keyOf(id, kid, keyRows);
  if (!key && o2.tolerant && had) { kid = had.kid; key = had.raw; fixMeta = true; }   // its key's name changed by hand
  if (!key) { try { await register(id, hasKeys ? keyRows : undefined); } catch (e) { /* next try */ } throw waitErr(); }
  const c = await L0.cipher(key);
  const used = r => r.some(x => x !== '' && x != null);
  const plain = {}, props = {}, pRows = [];
  let seal = '';
  for (const t of Object.keys(grids)) {
    const g = grids[t];
    if (t === '_props') {
      for (let i = 0; i < g.length; i++) {
        const r = g[i];
        if (!used(r)) continue;
        if (r[0] === 'SYNC_SEQ') { props.SYNC_SEQ = r[1] == null ? '' : String(r[1]); continue; }
        if (r[0] === 'SEAL') { seal = String(r[1] == null ? '' : r[1]); continue; }
        try {
          const kv = await c.decRow(id, '_props', i, r);
          pRows[i] = kv;
          if (kv[0] !== undefined && kv[0] !== '' && kv[0] !== 'SYNC_SEQ') props[String(kv[0])] = kv[1] == null ? '' : String(kv[1]);
        } catch (e) { if (!o2.tolerant) throw e; }
      }
      continue;
    }
    const out = plain[t] = [];
    for (let i = 0; i < g.length; i++) {
      if (!used(g[i])) { out.push([]); continue; }
      try { out.push(await c.decRow(id, t, i, g[i])); }
      catch (e) { if (!o2.tolerant) throw e; out.push([]); }
    }
  }
  if (!o2.tolerant && (!seal || seal !== await c.seal(L0.canon(raw)))) throw L0.bad();
  LOCKED.set(id, kid);
  return { sheets, grids: plain, props, meta: metaRows, keys: hasKeys ? keyRows : undefined, nudge, raw,
    lock: { kid, raw: key, c, stored: raw, pRows, meta: metaRows, fixMeta } };
}
/** the ranges that write these [key, value] rows of tab _meta: in place, or after the last row */
function metaSet(metaRows, pairs) {
  const rows = metaRows || [], at = k => rows.findIndex(r => r && r[0] === k);
  let next = rows.length + 1;
  return pairs.map(([k, v]) => { const i = at(k); const r = i >= 0 ? i + 1 : next++; return { range: "'_meta'!A" + r + ':B' + r, values: [[k, v]] }; });
}
/** the ranges that write tab _meta's lock row (and when it was locked) */
const metaLock = (metaRows, kid, when) => metaSet(metaRows, [['lock', kid]].concat(when ? [['locked', when]] : []));
const width = g => g.reduce((m, r) => Math.max(m, r.length), 0);
const cellOut = x => (x === undefined || x === null ? '' : (x instanceof Date ? x.toISOString() : x));
/* everything that changed goes in ONE values:batchUpdate (all or nothing): only the rows that differ from what was read
   (runs of them), with blanks where a row or a cell is no longer used, so a half-done write can't leave stray rows */
/* Locked (lk, from readAll): a row whose cells are the same as read keeps its stored blob; any other is scrambled again
   (its row number is in it); then the seal over everything the file will hold. lk.fresh (locking, a restore, a reset):
   every row is scrambled anew, and a tab the engine does not give back is emptied. extra: more ranges for the same
   write (_meta, _keys). */
const trimCells = r => { const a = (r || []).map(cellOut); while (a.length && a[a.length - 1] === '') a.pop(); return a; };
const sameCells = (a, b) => JSON.stringify(trimCells(a)) === JSON.stringify(trimCells(b));
async function sealed(id, sheets, before, after, propsAfter, lk) {
  const L0 = LK(), c = lk.c, fresh = !!lk.fresh, st = lk.stored || {};
  const out = {};
  for (const t of Object.keys(after)) {
    if (SYS.indexOf(t) >= 0) continue;
    const op = fresh ? [] : (before[t] || []), np = after[t] || [], os = st[t] || [];
    if (!fresh && JSON.stringify(op) === JSON.stringify(np)) { out[t] = os; continue; }
    const rows = [];
    for (let i = 0; i < np.length; i++) {
      const cells = trimCells(np[i]);
      if (!cells.length) rows.push([]);
      else if (!fresh && i < op.length && sameCells(op[i], np[i]) && os[i] && os[i].length) rows.push(os[i]);
      else rows.push(await c.encRow(id, t, i, cells));
    }
    out[t] = rows;
  }
  const hold = {};                                                         // what the file holds after this write
  sheets.forEach(s => { const t = s.title; if (SYS.indexOf(t) < 0 || t === '_props') hold[t] = t in out ? out[t] : (fresh ? [] : (st[t] || [])); });
  Object.keys(out).forEach(t => { if (!(t in hold) && out[t].length) hold[t] = out[t]; });   // a new tab is made when it has rows
  Object.keys(hold).forEach(t => { if (!(t in out) && t !== '_props') out[t] = hold[t]; });
  const pairs = Object.keys(propsAfter).filter(k => k !== 'SYNC_SEQ' && k !== 'SEAL').sort().map(k => [k, cellOut(propsAfter[k])]);
  const sp = [['SYNC_SEQ', propsAfter.SYNC_SEQ == null ? '' : propsAfter.SYNC_SEQ], ['SEAL', '']];
  for (let j = 0; j < pairs.length; j++) {
    const i = j + 2, was = lk.pRows && lk.pRows[i], os = (st._props || [])[i];
    if (!fresh && was && String(was[0]) === pairs[j][0] && String(was[1] == null ? '' : was[1]) === String(pairs[j][1]) && os && os.length) sp.push(os);
    else sp.push(await c.encRow(id, '_props', i, [pairs[j][0], String(pairs[j][1])]));
  }
  hold._props = sp;
  sp[1] = ['SEAL', await c.seal(L0.canon(hold))];
  out._props = sp;
  return out;
}
async function writeAll(id, sheets, before, after, propsBefore, propsAfter, until, lk, extra) {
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
  if (lk) {
    const out = await sealed(id, sheets, before, after, propsAfter, lk), st = lk.stored || {};
    Object.keys(out).forEach(t => put(t, st[t] || [], out[t]));
  } else {
    Object.keys(after).forEach(t => { if (SYS.indexOf(t) < 0) put(t, before[t] || [], after[t] || []); });
    const pb = Object.keys(propsBefore).sort().map(k => [k, propsBefore[k]]), pa = Object.keys(propsAfter).sort().map(k => [k, propsAfter[k]]);
    put('_props', pb, pa);
  }
  if (lk && lk.fixMeta) metaLock(lk.meta, lk.kid).forEach(x => data.push(x));     // its lock row put back
  (extra || []).forEach(x => data.push(x));
  if (!data.length) return false;
  const o = { until };
  if (structure.length) await gapi('POST', SH + '/' + id + ':batchUpdate', { requests: structure }, 0, o);
  await gapi('POST', SH + '/' + id + '/values:batchUpdate', { valueInputOption: 'RAW', data }, 0, o);
  return true;
}

/** Everything replaced by these tables (a move from the old Google-script RuPeace, or a backup file). A locked file is
 *  scrambled anew, and what in it could not be read is no reason to stop (all of it is replaced). o2.repair: this
 *  phone's copy put back over a file changed outside RuPeace; its sync number jumps past any a phone may have seen. */
async function importAll(id, tables, o2) {
  o2 = o2 || {};
  const L = await lock(id, 'import');
  try {
    const { sheets, grids, props, lock: lk } = await readAll(id, L.until, { tolerant: true });
    const seqRead = props.SYNC_SEQ;
    if (lk && o2.repair) props.SYNC_SEQ = String(Math.max(Number(props.SYNC_SEQ) || 0, Number(o2.since) || 0) + 1000);
    const eng = window.RPEngine.createRaw(grids, props, {});
    const r = eng.api('POST', '/api/import', { version: 1, tables, confirm: 'REPLACE' });
    if (!r.ok) throw new Error(r.error);
    await stillMine(id, L, seqRead, sheets.some(s => s.title === '_props'));
    await writeAll(id, sheets, grids, eng.grids(), props, eng.props(), L.until, lk && Object.assign({}, lk, { fresh: true }));
    return r.data;
  } finally {
    unlock(id, L).catch(() => {});
  }
}

/** the _nudge ranges for the bells this sync takes in (new settings 'nudge.<id>' rows that were not refused): the tab
 *  rewritten as the last 7 days' rows plus these, blanks after. Makes the tab first when the file has none. */
async function nudgeOut(id, R, changes, res) {
  if (Date.now() < NUDGE_FROM) return [];
  const bad = new Set([].concat(res.errors || [], res.conflicts || []).map(x => x && x.cid));
  const add = [];
  changes.forEach(c => {
    if (!c || c.table !== 'settings' || c.before || !c.after || bad.has(c.cid)) return;
    const key = String(c.key != null ? c.key : c.after.key || '');
    if (key.indexOf('nudge.') !== 0) return;
    let v = c.after.value;
    try { if (typeof v === 'string') v = JSON.parse(v); } catch (e) { return; }
    if (!v || !(Number(v.to) > 0)) return;
    add.push([key.slice(6), Number(v.to), String(v.kind || ''), String(v.at || new Date().toISOString())]);
  });
  if (!add.length) return [];
  let old = (R.nudge || []).slice(1);
  // made meanwhile by another phone (a request to join, askJoin): its rows are kept (no tab at all: this read throws)
  if (R.nudge === undefined && !await addTab(id, '_nudge', 200, 4)) old = (await readRange(id, tab('_nudge'))).slice(1);
  const cut = Date.now() - NUDGE_KEEP, ids = new Set(add.map(x => x[0]));
  const keep = old.filter(r => r && r[0] && !ids.has(String(r[0])) && Date.parse(r[3]) >= cut).slice(-150).concat(add);
  const rows = [NUDGE_HEAD].concat(keep);
  while (rows.length < old.length + 1) rows.push(['', '', '', '']);
  return [{ range: "'_nudge'!A1:D" + rows.length, values: rows }];
}
/* ---------- what the Google script used to answer ---------- */
async function syncHere(id, body, person) {
  const since = Number(body && body.since) || 0;
  const changes = (body && body.changes) || [];
  if (since > 0 && !changes.length) {                                    // nothing to send: has anything changed there?
    let row = null, keys = null;
    try {
      const [p, k] = await readRanges(id, ["'_props'!A1:B400", "'_keys'!A1:H500"]);
      row = p.find(x => x[0] === 'SYNC_SEQ'); keys = k;
    } catch (e) { if (e.status !== 400 && !e.junk) throw e; }            // no _props or _keys tab, or a junk answer: a full sync finds out
    if (row && keys && Number(row[1]) === since && !(await keysDue(id, keys))) return { ok: true, data: { seq: since, idmap: {}, applied: [], conflicts: [], duplicates: [], errors: [], tables: null } };
  }
  const L = await lock(id, body && body.device);
  try {
    const R = await readAll(id, L.until);
    const { sheets, grids, props } = R;
    // a locked file whose sync number went back: put back from an older copy (Google's version history) outside RuPeace
    if (R.lock && since > (Number(props.SYNC_SEQ) || 0)) throw LK().bad('The family file was put back to an older copy outside RuPeace.');
    const eng = window.RPEngine.createRaw(grids, props, { person, file: id });
    const res = eng.api('POST', '/api/sync', body);
    if (!res.ok) return res;
    if (!res.data.tables && !since) {                                    // a first copy, even of a family file still empty
      const ex = eng.api('GET', '/api/export');
      if (ex.ok) res.data.tables = ex.data.tables;
    }
    try { await register(id, R.keys); } catch (e) { /* next sync */ }
    const k = await letIn(id, R);
    // the Family Owner's person number, in plain in _meta: a new phone waiting to join tells them (askJoin)
    if (R.lock && !R.lock.fixMeta) try { const o = await ownerOf(id); if (o.mine && Number(person) > 0 && metaVal(R.meta, 'owner_person') !== String(person)) k.ranges = k.ranges.concat(metaSet(R.meta, [['owner_person', String(person)]])); } catch (e) { /* next sync */ }
    let bells = [];
    try { bells = await nudgeOut(id, R, changes, res.data); } catch (e) { bells = []; }   // a bell never stops a sync
    await stillMine(id, L, props.SYNC_SEQ, sheets.some(s => s.title === '_props'));
    await writeAll(id, sheets, grids, eng.grids(), props, eng.props(), L.until, R.lock, k.ranges.concat(bells));
    if (L.turn) res.data.turn = L.turn;                                  // for the app log only
    if (k.letIn.length) res.data.let_in = k.letIn;
    if (k.ask.length) res.data.join_ask = k.ask;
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
      await trash(f.id);
      n++;
    }
  }
  try { localStorage.setItem(done, String(Date.now())); } catch (e) { /* ignore */ }
  return n;
}
const bkShape = f => { const a = f.appProperties || {}; return { id: f.id, name: f.name, created: f.createdTime || '', size: Number(f.size || 0), kind: a.kind || 'manual',
  entries: Number(a.entries || 0), people: Number(a.people || 0), accounts: Number(a.accounts || 0), rows: Number(a.rows || 0), locked: !!a.locked }; };
/** one new Drive file (metadata + text) -> Google's answer ({id, …fields}); a time limit, so a stalled upload never blocks for good */
async function upload(meta, text, fields) {
  const b = 'rupeace' + Math.random().toString(36).slice(2) + Date.now();
  const body = '--' + b + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(meta) + '\r\n--' + b +
    '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + text + '\r\n--' + b + '--';
  let r, got;
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, t = await token();
  try {
    await timed((async () => {
      r = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=' + enc(fields || 'id'),
        { method: 'POST', signal: ctl ? ctl.signal : undefined, headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'multipart/related; boundary=' + b }, body });
      got = await r.text();
    })(), TMO.fetch * 4, () => { if (ctl) ctl.abort(); });
  } catch (e) {
    const er = new Error(e && e.timeout ? 'Google Drive is taking too long to save. Try again in a moment.' : 'Can’t reach Google right now. Check your internet connection.');
    er.offline = !(e && e.timeout); er.timeout = !!(e && e.timeout); throw er;
  }
  if (!r.ok) { const er = new Error('Google Drive did not take it (' + r.status + '). Try again in a moment.'); er.status = r.status; throw er; }
  try { got = JSON.parse(got); } catch (e) { got = null; }
  if (!got || typeof got !== 'object' || !got.id) throw new Error('Google Drive did not take it. Try again in a moment.');
  return got;
}
/** a backup file as saved -> the backup itself (a locked one unscrambled with the family key it names) */
async function bkOpen(file) {
  if (!file || file.rupeace !== 'locked-backup') return file;
  const L0 = LK();
  let have = L0 && L0.local.byKid(file.kid);
  if (!have && L0) { const h = await hiddenGet(String(file.file || '')).catch(() => null); if (h && h.kid === file.kid) have = h; }
  if (!have) throw new Error('That backup is locked with a key this phone doesn’t have.');
  const c = await L0.cipher(have.raw);
  try { return JSON.parse(await c.decText('backup\n' + file.file, file.data)); }
  catch (e) { throw new Error('That backup was changed outside RuPeace, so it can’t be used.'); }
}
async function bkList(folder) {
  const q = "'" + folder + "' in parents and trashed=false";
  const r = await gapi('GET', DR + '?q=' + enc(q) + '&orderBy=' + enc('createdTime desc') + '&pageSize=100&fields=' + enc('files(id,name,createdTime,size,appProperties)'));
  return (r.files || []).filter(f => f.appProperties && f.appProperties.rupeace === '1').map(bkShape);
}
async function exportOf(id) {
  const { grids, props } = await readAll(id);
  const r = window.RPEngine.createRaw(grids, props, {}).api('GET', '/api/export?file=1');
  if (!r.ok) throw new Error(r.error);
  return r.data;
}
const bkEmpty = data => { const n = t => ((data.tables || {})[t] || []).length; return !n('entries') && !n('accounts') && n('people') <= 1; };
/** a backup in Drive. A locked family's backup is scrambled with its key (lockKey: the key while locking); only the
 *  counts in its file details stay readable. */
async function bkSave(id, kind, data, lockKey) {
  const o = await ownerOf(id);
  if (!o.mine) throw notOwner(o);
  data = data || await exportOf(id);
  const n = t => (data.tables[t] || []).length, folder = await bkFolder();
  const d = new Date(), p = x => String(x).padStart(2, '0');
  const stamp = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + '.' + p(d.getMinutes());
  const k = ['manual', 'daily', 'before-reset', 'before-restore', 'before-lock'].indexOf(kind) >= 0 ? kind : 'manual';
  const meta = { name: 'RuPeace backup ' + stamp + (k === 'manual' ? '' : ' (' + k + ')') + '.json', parents: [folder], mimeType: 'application/json',
    appProperties: { rupeace: '1', fam: String(id), kind: k, entries: String(n('entries')), people: String(n('people')), accounts: String(n('accounts')),
      rows: String(Object.keys(data.tables).reduce((s, t) => s + n(t), 0)) } };
  let text = JSON.stringify(data);
  const L0 = LK(), kid = lockKey ? lockKey.kid : LOCKED.get(id), have = lockKey || (kid && L0 && L0.local.get(id));
  if (kid) {
    if (!have || have.kid !== kid) throw new Error('This phone can’t lock the backup. Try again after a sync.');
    const c = await L0.cipher(have.raw);
    text = JSON.stringify({ rupeace: 'locked-backup', version: 1, file: String(id), kid, data: await c.encText('backup\n' + id, text) });
    meta.appProperties.locked = kid;
  }
  let got;
  try { got = await upload(meta, text, 'id,name,createdTime,size,appProperties'); }
  catch (e) { e.message = e.message.replace('Google Drive did not take it', 'Google Drive did not take the backup').replace('taking too long to save', 'taking too long to take the backup'); throw e; }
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
/** before everything is replaced: what is in the family file now goes to Drive. If Drive says no, nothing is replaced and
 *  the app saves a file on the phone instead, then asks again with backup: false (core/phone-backup.js). -> what was there */
async function bkFirst(id, body) {
  const now = await exportOf(id);
  if ((body || {}).backup !== false && !bkEmpty(now)) {
    try { await bkSave(id, 'before-restore', now); }
    catch (e) { throw new Error('The backup to Google Drive did not work, so nothing was replaced (' + e.message + ').'); }
  }
  return now;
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
    const data = await bkOpen(await gapi('GET', DR + '/' + enc(String(body.id || '')) + '?alt=media'));
    if (!data || data.version !== 1 || !data.tables) throw new Error('That file isn’t a RuPeace backup.');
    const now = await bkFirst(id, body);                                // nothing is lost: what is here now is kept in Drive
    const res = await importAll(id, data.tables);
    let kind = '';
    try { kind = ((await gapi('GET', DR + '/' + enc(String(body.id)) + '?fields=appProperties')).appProperties || {}).kind || ''; } catch (e) { kind = ''; }
    applog('restored', { x: { daily: 'automatic', manual: 'saved by hand', 'before-reset': 'before a reset', 'before-restore': 'before a restore', 'before-lock': 'before locking' }[kind] || '',
      day: String(data.exported || '').slice(0, 10), entries: (data.tables.entries || []).length, was: ((now.tables || {}).entries || []).length, file: logCode(id) });
    return { restored: res.imported, signin_again: false };
  }
  throw new Error('This is not available in this version yet.');
}
/* Reset: a backup to Drive first (nothing is erased if Drive says no), then every table is emptied and the one who
   reset is put back as the first person, so this phone stays in the family. */
async function resetRoute(id, body, person) {
  if (!body || body.confirm !== 'RESET') throw new Error('Type RESET to confirm.');
  const o = await ownerOf(id);
  if (!o.mine) throw ownerOnly(o, 'reset its data');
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
    const { sheets, grids, props, lock: lk } = await readAll(id, L.until, { tolerant: true });       // everything goes anyway
    const e = window.RPEngine.createRaw(grids, props, { person, file: id });
    const r = e.api('POST', '/api/reset', { confirm: 'RESET' });
    if (!r.ok) throw new Error(r.error);
    const p = e.api('POST', '/api/setup/people', { name: me.name || 'Me', email: me.email || '' });
    await stillMine(id, L, props.SYNC_SEQ, sheets.some(s => s.title === '_props'));
    await writeAll(id, sheets, grids, e.grids(), props, e.props(), L.until, lk && Object.assign({}, lk, { fresh: true }));
    applog('reset', { was: Math.max(0, (grids.entries || []).length - 1), backup: backup ? 1 : 0, file: logCode(id) });
    return Object.assign({}, r.data, { backup, person: p.ok ? (p.data.row ? p.data.row.id : p.data.id) : null });
  } finally { unlock(id, L).catch(() => {}); }
}
/* ---------- the lock, for Settings → Security ---------- */
const truthy = v => !(v === 0 || v === '0' || v === false || v === '' || v == null || String(v).toUpperCase() === 'FALSE');
/** the people who use RuPeace in this family (joined, or its owner), each with whether a phone of theirs runs the
 *  RuPeace that knows the lock (it put itself in _keys) */
function readyList(R, o) {
  const pg = R.grids.people || [], h = (pg[0] || []).map(String), col = n => h.indexOf(n);
  const phones = keysParse(R.keys), out = [];
  pg.slice(1).forEach(r => {
    const em = String(r[col('email')] == null ? '' : r[col('email')]).trim().toLowerCase();
    if (!em || !truthy(r[col('active')]) || r[col('id')] == null || r[col('id')] === '') return;
    if (!(truthy(r[col('joined')]) || em === o.email)) return;
    out.push({ id: r[col('id')], name: String(r[col('name')] || ''), email: em, ready: phones.some(x => x.email === em) });
  });
  return out;
}
async function lockState(id, R) {
  const L0 = LK(), o = await ownerOf(id);
  R = R || await readAll(id);
  const d = L0 && L0.ok ? await L0.device() : null, kid = R.lock ? R.lock.kid : '';
  const names = new Map(readyList(R, o).map(p => [p.email, p.name]));
  const people = readyList(R, o);
  return {
    locked: !!kid, kid, at: metaVal(R.meta, 'locked'), owner: o.mine, owner_name: o.name,
    able: !!(L0 && L0.ok), appdata: hasAppdata(),
    people, ready: people.every(p => p.ready),
    phones: keysParse(R.keys).map(x => ({ device: x.device, email: x.email, name: names.get(x.email) || '', in: !!(kid && x.kid === kid && x.wrap),
      me: !!(d && x.device === d.id), since: x.since })),
    old: o.mine ? await oldFile(id, R.meta).then(x => x && { waiting: x.waiting.map(e => ({ email: e, name: names.get(e) || '' })), by: x.by }).catch(() => null) : null,
  };
}
const ownerOnly = (o, what) => { const e = new Error('Only the family’s owner, ' + o.name + ', can ' + what + '.'); e.member = true; return e; };
/* ---------- locking a family that has a file already: a move to a new file, locked from the start ----------
   Google Sheets keeps every earlier version of a file and they can't be deleted, so locking the file a family has would
   leave all of it, up to that day, readable in its version history. So the owner's phone makes a new family file, locked
   from the start, and moves the family into it: the same rows and sync number (no phone has to start over), the family
   key wrapped for every family phone already in the old file's _keys (none has to wait), shared with the same Google
   accounts. The old file is emptied and only says where the family went (_meta moved, and whose phones are to follow:
   wait). Each family phone follows (follow; a member taps the new file once in Google's picker) and says so there
   (here:<email>). Once every one has, or after 30 days, the owner's phone puts the old file in the Drive bin (binOld),
   and Google deletes it for good 30 days later. */
const MOVE_BIN_AFTER = 30 * 864e5, BIN_LOOK = 6 * 3600e3;
function movedErr(to) { const e = new Error('The family data moved to a new, locked family file.'); e.moved = String(to); return e; }
async function moveOn(id) {
  const L0 = LK(), o = await ownerOf(id);
  if (!o.mine) throw ownerOnly(o, 'lock the family data');
  if (!L0 || !L0.ok) throw new Error('This phone can’t lock. Update Android System WebView from the Play Store.');
  if (!hasAppdata()) throw new Error('Update RuPeace first: this version can’t keep the key in your Google account.');
  let R = await readAll(id);
  if (R.lock) return lockState(id, R);
  try { if (await register(id, R.keys)) R = await readAll(id); } catch (e) { /* the readiness check says so */ }
  const people = readyList(R, o), not = people.filter(p => !p.ready);
  if (not.length) { const e = new Error('Waiting for ' + not.map(p => p.name || p.email).join(', ') + ' to open RuPeace once.'); e.not_ready = not; throw e; }
  const me = await myEmail(), at = new Date().toISOString();
  const to = await create(String(metaVal(R.meta, 'family') || 'Our family'), { email: me });
  const k = L0.local.get(to);
  let bk = null, moved = false;
  try {
    if (!k || LOCKED.get(to) !== k.kid) throw new Error('Google did not keep the key in your account, so nothing was locked. Try again.');
    // the same Google accounts may open it (no email from Google: the family's phones follow by themselves)
    const p = await gapi('GET', DR + '/' + enc(id) + '/permissions?fields=' + enc('permissions(emailAddress,role,type)'));
    for (const x of p.permissions || []) {
      if (x.role === 'owner' || (x.type && x.type !== 'user') || !x.emailAddress) continue;
      await gapi('POST', DR + '/' + enc(to) + '/permissions?sendNotificationEmail=false', { role: x.role === 'reader' || x.role === 'commenter' ? x.role : 'writer', type: 'user', emailAddress: x.emailAddress });
    }
    const data = await exportOf(id);
    if (!bkEmpty(data)) {
      try { bk = await bkSave(to, 'before-lock', data, k); }
      catch (e) { throw new Error('The backup to Google Drive did not work, so nothing was locked (' + e.message + ').'); }
    }
    const L = await lock(id, 'move');
    try {
      R = await readAll(id, L.until);
      if (R.lock) throw new Error('The family data was locked meanwhile.');
      const NL = await lock(to, 'move');
      try {
        const N = await readAll(to, NL.until, { tolerant: true }), d = await L0.device();
        const mails = new Set(people.map(x => x.email).concat([o.email, me]));
        const rows = [];
        for (const x of keysParse(R.keys)) {                              // every family phone gets the key at once
          if (!x.pub || !mails.has(x.email)) continue;
          try { rows.push([x.device, x.email, x.pub, k.kid, await L0.wrapFor(to, k.kid, k.raw, x.device, x.pub), d.id, at, x.since || at]); }
          catch (e) { /* not a public key: that phone asks again */ }
        }
        const extra = (rows.length ? [{ range: "'_keys'!A2:H" + (rows.length + 1), values: rows }] : []).concat(metaSet(N.meta, [['from', id]]));
        await writeAll(to, N.sheets, {}, R.grids, N.props, R.props, NL.until, Object.assign({}, N.lock, { fresh: true }), extra);
      } finally { unlock(to, NL).catch(() => {}); }
      await stillMine(id, L, R.props.SYNC_SEQ, R.sheets.some(s => s.title === '_props'));
      // the old file: where the family went first (every sync there is refused from now on), then nothing else
      const wait = people.map(x => x.email).filter(e => e !== o.email && e !== me);
      await gapi('POST', SH + '/' + id + '/values:batchUpdate', { valueInputOption: 'RAW', data: metaSet(R.meta, [['moved', to], ['movedAt', at], ['wait', wait.join(' ')]]) }, 0, { until: L.until });
      moved = true;
      const empty = R.sheets.map(s => s.title).filter(t => t !== '_meta' && t !== '_lock').map(tab);
      await gapi('POST', SH + '/' + id + '/values:batchClear', { ranges: empty }).catch(() => {});   // left over: binned all the same
    } finally { unlock(id, L).catch(() => {}); }
  } catch (e) {
    if (!moved) {                                                         // nothing moved: the new file and its backup go
      await trash(to).catch(() => {});
      if (bk && bk.id) await gapi('DELETE', DR + '/' + enc(bk.id)).catch(() => {});
      await hiddenForget(to).catch(() => {});
      L0.local.forget(to); LOCKED.delete(to);
    }
    throw e;
  }
  try { localStorage.setItem('rp.noShare.' + to, String(Date.now())); } catch (e) { /* ignore */ }
  await bkDropPlain(id).catch(() => {});
  return Object.assign(await lockState(to), { moved: to, from: id, name: String(metaVal(R.meta, 'family') || '') });
}
/** this phone goes with its family to the file it moved to: opens it (a member's phone may only once its person has
 *  picked it in Google's picker: 403/404 until then) and says so in the old file. -> what open() says of the new file */
async function follow(from, to) {
  const info = await open(to);
  try {
    await gapi('POST', SH + '/' + from + '/values/' + enc("'_meta'!A:B") + ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS',
      { values: [['here:' + await myEmail(), new Date().toISOString()]] });
  } catch (e) { /* the owner's phone bins the old file after 30 days all the same */ }
  return info;
}
/** what is left of the file a family moved from: null when it is gone (or none), else who has yet to follow and when
 *  it goes regardless */
async function oldFile(id, meta) {
  const from = metaVal(meta, 'from');
  if (!from) return null;
  try {
    const f = await gapi('GET', DR + '/' + enc(from) + '?fields=' + enc('trashed'));
    if (f.trashed) return null;
    const m = await readRange(from, "'_meta'!A1:B500");
    if (metaVal(m, 'moved') !== id) return null;                         // not where this family went
    const here = new Set(m.filter(r => /^here:/.test(String(r[0] || ''))).map(r => String(r[0]).slice(5).toLowerCase()));
    const by = (Date.parse(metaVal(m, 'movedAt')) || Date.now()) + MOVE_BIN_AFTER;
    return { id: from, waiting: metaVal(m, 'wait').split(/\s+/).filter(e => e && !here.has(e)), by: new Date(by).toISOString() };
  } catch (e) { if (e.status === 404 || e.status === 403) return null; throw e; }
}
/** the owner's phone, now and then after a sync: the old file goes to the bin once every family phone followed, or after 30 days */
async function binOld(id) {
  const k = 'rp.binOld.' + id;
  let st = null;
  try { st = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { st = null; }
  if (st && (st.done || Date.now() - (st.at || 0) < BIN_LOOK)) return;
  const save = v => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } };
  const meta = await readRange(id, "'_meta'!A1:B50");
  if (!metaVal(meta, 'from') || !(await ownerOf(id)).mine) return save({ done: true });
  const old = await oldFile(id, meta);
  if (!old) return save({ done: true });
  if (old.waiting.length && Date.now() < Date.parse(old.by)) return save({ at: Date.now() });
  await trash(old.id);
  save({ done: true });
}
/** the family's backups that are not locked go (a locked family keeps no readable copy in Drive) */
async function bkDropPlain(id) {
  const folder = await bkFolder(false);
  if (!folder) return 0;
  const q = "'" + folder + "' in parents and trashed=false and appProperties has { key='fam' and value='" + String(id).replace(/'/g, '') + "' }";
  const r = await gapi('GET', DR + '?q=' + enc(q) + '&pageSize=100&fields=' + enc('files(id,appProperties)'));
  let n = 0;
  for (const f of r.files || []) {
    if ((f.appProperties || {}).locked) continue;
    await gapi('DELETE', DR + '/' + enc(f.id)).catch(() => {});
    n++;
  }
  return n;
}
/** family members can't share the family file onward: set on new files; the owner's phone sets it once on older ones */
async function noShare(id, now) {
  const k = 'rp.noShare.' + id;
  try { if (!now && localStorage.getItem(k)) return; } catch (e) { /* ignore */ }
  const o = await ownerOf(id);
  if (!o.mine) return;
  await gapi('PATCH', DR + '/' + enc(id) + '?fields=id', { writersCanShare: false });
  try { localStorage.setItem(k, String(Date.now())); } catch (e) { /* ignore */ }
}
/** "Put back this phone's copy": the owner's phone writes its own copy over a family file changed outside RuPeace */
async function repair(id, body) {
  const o = await ownerOf(id);
  if (!o.mine) throw ownerOnly(o, 'put the family data back');
  if (!body || body.confirm !== 'REPLACE' || !body.tables) throw new Error('Confirm that this phone’s copy should replace the family file.');
  const r = await importAll(id, body.tables, { repair: true, since: body.since });
  return { restored: r.imported, state: await lockState(id) };
}
/** a locked family file and this phone: {locked: false} | {locked: true} (it has the key) | waiting (it asked to be let in) */
async function unlockKey(id) {
  const r = await readRanges(id, ["'_meta'!A1:B50", "'_keys'!A1:H500"]).catch(e => { if (e.status === 400) return null; throw e; });   // no _keys tab yet
  const meta = r ? r[0] : await readRange(id, "'_meta'!A1:B50"), keys = r ? r[1] : undefined;
  const kid = metaVal(meta, 'lock');
  if (!kid) return { ok: true, locked: false };
  const L0 = LK();
  if (!L0 || !L0.ok) return { ok: false, error: 'This phone can’t open the locked family data. Update Android System WebView from the Play Store.' };
  if (await keyOf(id, kid, keys)) { LOCKED.set(id, kid); return { ok: true, locked: true }; }
  try { await register(id, keys); } catch (e) { return { ok: false, waiting: true, error: e.message }; }
  return { ok: false, waiting: true };
}

/** A new phone waiting to join a locked family tells the Family Owner: a row in _nudge (never locked) that their
 *  phone's background check shows as a notification. Once per 15 minutes at most (again: force).
 *  -> {sent, at} | {sent: false, why: 'owner' (their phone hasn't said who they are yet) | 'soon' | 'wait'} */
const JOIN_AGAIN = 15 * 60e3;
async function askJoin(id, force) {
  const k = 'rp.joinAsked.' + id, last = Number(localStorage.getItem(k)) || 0;
  if (!force && Date.now() - last < JOIN_AGAIN) return { sent: true, at: last };
  if (force && Date.now() - last < JOIN_AGAIN) return { sent: true, at: last, why: 'wait' };
  if (Date.now() < NUDGE_FROM) return { sent: false, why: 'soon' };
  const r = await readRanges(id, ["'_meta'!A1:B50", "'_nudge'!A1:D300"]).catch(e => { if (e.status === 400) return null; throw e; });   // no _nudge tab yet
  const meta = r ? r[0] : await readRange(id, "'_meta'!A1:B50");
  const to = Number(metaVal(meta, 'owner_person'));
  if (!(to > 0)) return { sent: false, why: 'owner' };
  if (!r) {
    await addTab(id, '_nudge', 200, 4);                                  // or made meanwhile
    await gapi('PUT', SH + '/' + id + '/values/' + enc("'_nudge'!A1") + '?valueInputOption=RAW', { values: [NUDGE_HEAD] }).catch(() => {});
  }
  const now = new Date().toISOString(), nid = 'join-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  await gapi('POST', SH + '/' + id + '/values/' + enc("'_nudge'!A:D") + ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS', { values: [[nid, to, 'join:' + (await myEmail()), now]] });
  try { localStorage.setItem(k, String(Date.now())); } catch (e) { /* asked again next time */ }
  return { sent: true, at: Date.now() };
}

/* Delete my data: the owner's family file goes to the bin (and, if asked, the backups folder); someone who joined
   leaves the family instead (their access to the file is removed). Then Google access for RuPeace is revoked. */
async function deleteMine(id, withBackups) {
  const f = await gapi('GET', DR + '/' + enc(id) + '?fields=' + enc('id,ownedByMe'));
  if (f.ownedByMe) {
    try {                                                                // the file the family moved from goes too
      const old = await oldFile(id, await readRange(id, "'_meta'!A1:B50"));
      if (old) await trash(old.id);
    } catch (e) { /* the family file goes all the same */ }
    await trash(id);
  }
  else {
    const about = await gapi('GET', 'https://www.googleapis.com/drive/v3/about?fields=' + enc('user(permissionId)'));
    await gapi('DELETE', DR + '/' + enc(id) + '/permissions/' + enc(about.user.permissionId));
  }
  if (withBackups) { try { await trash(await bkFolder()); } catch (e) { /* none */ } }
  try { await hiddenForget(id); } catch (e) { /* Google drops it with RuPeace's access */ }
  try { await goldForget(); } catch (e) { /* the same */ }
  if (LK()) LK().local.forget(id);
  try { const t = await token(); await fetch('https://oauth2.googleapis.com/revoke?token=' + enc(t), { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }); } catch (e) { /* signed out anyway */ }
  tok = null;
  return { owner: !!f.ownedByMe };
}

/** this Google account's storage: {limit, usage, free, pct, full} (limit 0: no limit) */
async function quota() {
  const q = (await gapi('GET', 'https://www.googleapis.com/drive/v3/about?fields=' + enc('storageQuota(limit,usage)'))).storageQuota || {};
  const limit = Number(q.limit) || 0, usage = Number(q.usage) || 0;
  if (!limit) return { limit: 0, usage, free: Infinity, pct: 0, full: false };
  return { limit, usage, free: Math.max(0, limit - usage), pct: usage / limit, full: usage >= limit * 0.999 };
}

async function call(id, method, url, body, person) {
  const path = String(url).split('?')[0];
  try {
    if (method === 'POST' && path === '/api/sync') { const r = await syncHere(id, body || {}, person); if (r && r.ok) { bkDaily(id); noShare(id).catch(() => {}); binOld(id).catch(() => {}); hiddenDue(id).catch(() => {}); } return r; }
    if (method === 'GET' && path === '/api/lock') return { ok: true, data: await lockState(id) };
    if (method === 'POST' && path === '/api/lock') return { ok: true, data: await moveOn(id) };
    if (method === 'POST' && path === '/api/lock/repair') return { ok: true, data: await repair(id, body) };
    if (method === 'GET' && path === '/api/auth/me') return { ok: true, data: { person: person ? { id: person } : null } };
    if (path.indexOf('/api/backups') === 0) return { ok: true, data: await backupRoute(id, method, path, body, person) };
    if (method === 'POST' && path === '/api/reset') return { ok: true, data: await resetRoute(id, body, person) };
    if (method === 'POST' && path === '/api/import') {
      if ((body || {}).confirm !== 'REPLACE') throw new Error('There is already data here. Confirm that you want to replace all of it.');
      const o = await ownerOf(id);
      if (!o.mine) throw notOwner(o);                                    // a restore, like the ones from Drive: the owner's alone
      if (Number(body.version) !== 1 || !body.tables || typeof body.tables !== 'object' || Array.isArray(body.tables)) throw new Error('That file isn’t a RuPeace copy.');
      const now = await bkFirst(id, body), data = await importAll(id, body.tables);
      applog('restoredfile', { entries: (body.tables.entries || []).length, was: ((now.tables || {}).entries || []).length, file: logCode(id) });
      return { ok: true, data };
    }
    return { ok: false, error: 'This is not available in this version yet.' };
  } catch (e) {
    return { ok: false, error: e.message || String(e), offline: !!e.offline, status: e.status || 0, tampered: !!e.tampered, waiting: !!e.waiting,
      not_ready: e.not_ready || undefined, moved: e.moved || undefined, turn: e.turn || undefined };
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
  raw: gapi,   // gmail-hook: one request to Google, with the Drive access RuPeace already has
  signOut: () => { tok = null; meWait = null; if (LK()) LK().local.forgetAll(); return native('googleSignOut', {}); },   // the family keys go too
  allow: () => token(true),
  /** Google's own file picker, showing only these files (app 2.5+, feats.picker): RuPeace may then open the one the
   *  person taps, and nothing else in their Google account (drive.file). Resolves the picked file ids. */
  pick: async ids => {
    const r = await timed(native('googlePick', { fileIds: (ids || []).filter(Boolean).join(',') }), 10 * 60e3);
    if (!r.ok || !r.accessToken) { const e = new Error(r.cancelled ? '' : (r.error || 'Google’s file picker did not finish. Try again.')); e.cancelled = !!r.cancelled; throw e; }
    tok = null; tokAt = 0;                         // the picker's token opens files only (Google refuses its picker with
                                                   // more): the next call asks quietly for the usual one, app data included
    return String(r.picked || '').split(',').map(x => x.trim()).filter(Boolean);
  },
  find, create, adopt, open, share, unshare, call, importAll, deleteMine, unlockKey, askJoin, approveJoin, pendingJoins, follow,
  quota, goldGet, goldSave, goldForget,
  /** the signed-in Google account's name and photo (Drive's about: works with the Drive access RuPeace already has) */
  me: async () => { const r = await gapi('GET', 'https://www.googleapis.com/drive/v3/about?fields=' + enc('user(displayName,photoLink,emailAddress)')); return r.user || {}; },
};
})();
