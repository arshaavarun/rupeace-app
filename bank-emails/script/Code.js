/* RuPeace bank emails: the script that lives in YOUR Google account, inside your private Sheet "RuPeace bank emails".
   Every minute it copies new emails from your banks' alert addresses into that Sheet and marks them read. RuPeace reads
   the Sheet. The script never sends or deletes an email. When a new one came, it asks RuPeace's own Google script to wake RuPeace on
   your phone: that says only "look now", nothing about the email. It contacts nothing else outside your Google account.

   It looks only at the emails with the RuPeace label. A Gmail rule it makes puts that label on the emails from the
   addresses in the Settings tab; they stay in your inbox too.

   Who writes what (never the same tab, so nothing is overwritten):
     Settings, Done   RuPeace writes, the script reads
     Inbox, Status    the script writes, RuPeace reads
   RuPeace's setup opens the script's own page once, which runs start(). stop() takes away the timer, the rule and the label; the emails stay. */

var VERSION = 4;
var DAY = 24 * 3600 * 1000;
var KEEP_DAYS = 14;          // a copied email leaves the Sheet after this, or sooner once RuPeace has handled it
var MOST = 40;               // emails in one run; the rest come a minute later
var LONGEST = 6000;          // letters kept of one email
var SEEN_MOST = 220;         // emails remembered as copied (Google keeps at most 9 KB in one saved value)
var SLOW_MS = 2500;          // runs slower than this on average: every 5 minutes, to stay inside Google's 90 minutes a day
var CODE = /\b(otp|one[\s-]?time\s+(password|passcode|pin|code)|verification code)\b/i;

/* ---------- start and stop ---------- */
/** the script's own page, which only its owner can open: RuPeace's setup ends here. Google asks its Allow first, and
 *  again if a box was left unticked */
function doGet() {
  ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL);
  var head = 'All set', text = 'New bank emails are copied from now on. You can safely close this tab and return to RuPeace.';
  try { if (start() === null) { head = 'Almost there'; text = 'It is still starting. Open this page again in a minute.'; } }
  catch (e) { head = 'Not connected'; text = String(e && e.message || e).slice(0, 200); }
  return HtmlService.createHtmlOutput(page_(head, text)).setTitle('RuPeace bank emails').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function page_(head, text) {
  var safe = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var good = head === 'All set';                      // RuPeace's own colours, light and dark
  return '<style>body{margin:0;background:#f5f8f8;color:#112a2b;font:400 14px/1.45 Inter,Roboto,system-ui,sans-serif;text-align:center}div{padding:56px 24px}b{display:block;font-size:22px;letter-spacing:-.02em;margin-bottom:4px}i{display:grid;place-items:center;width:64px;height:64px;margin:0 auto 14px;border-radius:50%;color:#0f9d63;background:rgba(15,157,99,.16)}' +
    '@media(prefers-color-scheme:dark){body{background:#0e1012;color:#eef2f2}i{color:#5ee0a8;background:rgba(94,224,168,.16)}}</style><div>' + (good ? '<i><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.6 4.6L19 7.5"/></svg></i>' : '') + '<b>' + safe(head) + '</b>' + safe(text) + '</div>';
}

function start() {
  return alone_(30000, function () {
    var s = settings_();
    if (s.stop) throw new Error('Bank emails are turned off in RuPeace. Turn them on there first.');
    if (!s.from.length) throw new Error('RuPeace has not written your banks yet. Open Bank emails in RuPeace first.');
    if (read_('began', 0) && read_('turn', '') !== s.turn) clean_();    // turned off in RuPeace and set up again before this script saw it: a fresh start, nothing of the old one
    store_('turn', s.turn);
    if (!read_('began', 0)) { var now = Date.now(); store_('began', now); store_('since', now); }   // from this moment on, nothing older (owner, 28 Dec 2026); set up again while it is on: the first moment stays
    var label = label_(s.label);
    rules_(s, label);
    catchUp_(s, label);
    timer_(1);
    store_('slow', null);
    work_(true);
    return true;
  });
}

function stop() {
  return alone_(30000, stop_);
}

function stop_() {
  clean_();
  status_({ state: 'stopped' });
}

/** the timer, the rule and the label go; the emails stay */
function clean_() {
  timer_(0);
  var mine = read_('rules', []), label = read_('label', null);
  mine.forEach(function (id) { quiet_(function () { Gmail.Users.Settings.Filters.remove('me', id); }); });
  if (label && label.made) quiet_(function () { Gmail.Users.Labels.remove('me', label.id); });   // the emails stay, only the label goes
  PropertiesService.getScriptProperties().deleteAllProperties();
  write_('Inbox', []);
}

/* ---------- every minute ---------- */
function everyMinute() {
  return alone_(0, function () { return work_(false); });
}

function work_(first) {
  var began = Date.now(), n = Number(read_('runs', 0)) + 1;
  store_('runs', n);
  try {
    var s = read_('settings', null);
    if (first || !s || n % 2 === 0 || n % 5 === 0 || (read_('slow', null) || {}).five) {        // the Settings tab every 2nd minute, so Turn off is seen soon (owner, 28 Dec 2026: 5 to 25 minutes was far too long)
      s = settings_();
      if (s.stop || s.turn !== read_('turn', '')) return stop_();
      if (!s.from.length) { status_({ state: 'nobanks' }); return; }
      store_('settings', s);
      if (first || n % 5 === 0) tidy_();
    }
    var label = label_(s.label);
    if (first || n % 60 === 0 || read_('ruled', '') !== ruled_(s, label)) rules_(s, label);
    var got = copy_(label);
    unread_();
    if (got || first || n % 5 === 0 || read_('state', '') !== 'on') status_({ state: 'on' });
    pace_(Date.now() - began);
    if (got) store_('ring', 3);
    quiet_(function () { ring_(s.wake); });          // last of all: a phone that can't be woken never holds up an email
  } catch (e) {
    quiet_(function () { status_({ state: 'error', why: String(e && e.message || e).slice(0, 200) }); });
    throw e;                                          // Google shows the failed run, and emails its owner about it
  }
}

/** new emails with the label, oldest first, one row each */
function copy_(label) {
  var now = Date.now(), began = Number(read_('began', 0)) || now, seen = read_('seen', {}), since = Math.max(began, Number(read_('since', 0)));
  since = Math.max(since, now - KEEP_DAYS * DAY);
  var ids = [], page = null;
  do {
    var r = Gmail.Users.Messages.list('me', { labelIds: [label.id], q: 'after:' + Math.floor(since / 1000), maxResults: 500, pageToken: page }) || {};
    (r.messages || []).forEach(function (m) { if (!seen[m.id]) ids.push(m.id); });
    page = r.nextPageToken;
  } while (page);
  if (!ids.length) { if (now - since > 2 * DAY) store_('since', now - DAY); return 0; }
  var more = ids.length > MOST;
  ids = ids.reverse().slice(0, MOST);                 // Gmail lists the newest first
  var rows = [], done = [], read = [];
  ids.forEach(function (id) {
    var m;
    try { m = Gmail.Users.Messages.get('me', id, { format: 'full' }); }
    catch (e) { if (/not found|404/i.test(String(e))) { done.push([id, now]); return; } throw e; }   // deleted meanwhile
    var at = Number(m.internalDate) || now;
    done.push([id, at]);
    if (at < began) return;                           // older than the setup, whoever gave it the label: left as it is
    var x = email_(m);
    if (CODE.test(x.subject)) return;                 // a one-time code: not copied, and left unread
    rows.push(['m' + id, at, JSON.stringify(x)]);     // never starts with "=", so the Sheet can't take an email for a formula
    read.push(id);
  });
  if (rows.length) { add_('Inbox', rows); SpreadsheetApp.flush(); store_('count', Number(read_('count', 0)) + rows.length); }
  done.forEach(function (d) { seen[d[0]] = d[1]; });
  remember_(seen, since, more);
  store_('unread', read_('unread', []).concat(read));
  return rows.length;
}

/** wakes RuPeace on the phones that asked for it (Settings, row wake). Not reached: tried again on the next two runs, then no
 *  more; RuPeace looks by itself when it is opened */
function ring_(wake) {
  var left = Number(read_('ring', 0)); if (!left) return;
  var gone = read_('gone', []), l = ((wake && wake.l) || []).filter(function (x) { return gone.indexOf(x.s.slice(0, 16)) < 0; });
  store_('ring', left > 1 && l.length ? left - 1 : null);
  if (!l.length) return;
  var r = UrlFetchApp.fetch(wake.u, { method: 'post', contentType: 'text/plain', muteHttpExceptions: true, payload: JSON.stringify({ wake: { op: 'ring', l: l.map(function (x) { return { t: x.t, s: x.s }; }) } }) });
  var said = JSON.parse(r.getContentText()).data.l;
  l.forEach(function (x, i) { if (said[i] === 'gone' || said[i] === 'no') gone.push(x.s.slice(0, 16)); });      // that phone never again, until RuPeace gives it a new code
  store_('gone', gone.length ? gone.slice(-20) : null);
  if (said.indexOf('later') < 0) store_('ring', null);
}

/** what RuPeace needs to know a real bank email and read it */
function email_(m) {
  var head = (m.payload && m.payload.headers) || [];
  var get = function (name) { for (var i = 0; i < head.length; i++) if (String(head[i].name).toLowerCase() === name) return String(head[i].value || ''); return ''; };
  return { from: get('from').slice(0, 200), subject: get('subject').slice(0, 300), proof: get('authentication-results').slice(0, 1000),   // the topmost: Gmail's own
    reply: !!(get('in-reply-to') || get('references')), text: text_(m.payload).slice(0, LONGEST) };
}

/** the plain text of an email; from its web page part when it has no plain text */
function text_(payload) {
  var plain = [], page = [];
  (function walk(p) {
    if (!p) return;
    if (p.filename) return;                           // attachments are never opened
    if (p.mimeType === 'text/plain') plain.push(body_(p)); else if (p.mimeType === 'text/html') page.push(body_(p));
    (p.parts || []).forEach(walk);
  })(payload);
  var t = plain.join('\n').trim();
  if (!t) t = page.join('\n').replace(/<(style|script|head)\b[\s\S]*?<\/\1\s*>/gi, ' ').replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, '\n').replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ').replace(/&#8377;|&#x20b9;/gi, '\u20b9').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#39;/g, "'").replace(/&amp;/gi, '&');
  return t.replace(/[ \t\u00a0]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
}

function body_(p) {
  var d = p.body && p.body.data;
  if (!d || !d.length) return '';
  var bytes = typeof d === 'string' ? Utilities.base64DecodeWebSafe(d) : d;      // Google's script service gives either
  var type = ((p.headers || []).filter(function (h) { return String(h.name).toLowerCase() === 'content-type'; })[0] || {}).value || '';
  var set = (/charset="?([\w-]+)/i.exec(type) || [])[1] || 'UTF-8', blob = Utilities.newBlob(bytes);
  try { return blob.getDataAsString(set); } catch (e) { return blob.getDataAsString('UTF-8'); }
}

/** which emails were copied, so none comes twice; the oldest are forgotten and never looked at again */
function remember_(seen, since, more) {
  var all = Object.keys(seen).map(function (id) { return [id, seen[id]]; }).sort(function (a, b) { return b[1] - a[1]; });
  var from = more ? since : Math.max(since, Date.now() - DAY);
  if (all.length > SEEN_MOST) from = Math.max(from, all[SEEN_MOST - 1][1]);
  var keep = {};
  all.slice(0, SEEN_MOST).forEach(function (x) { if (x[1] >= from - 60000) keep[x[0]] = x[1]; });
  store_('seen', keep);
  store_('since', from);
}

/** marks the copied ones read; what Gmail refused is tried again on the next run */
function unread_() {
  var ids = read_('unread', []);
  if (!ids.length) return;
  Gmail.Users.Messages.batchModify({ ids: ids.slice(0, 500), removeLabelIds: ['UNREAD'] }, 'me');
  store_('unread', ids.slice(500));
}

/* ---------- the label and the rule ---------- */
/* every list below may be nothing at all: Google answers null, not an empty list, when there is nothing in it */
function label_(name) {
  var known = read_('label', null), all = (Gmail.Users.Labels.list('me') || {}).labels || [];
  if (known && all.some(function (l) { return l.id === known.id; })) return known;       // renamed by the person: still ours
  var hit = all.filter(function (l) { return String(l.name).toLowerCase() === name.toLowerCase(); })[0];
  if (hit) { store_('label', known = { id: hit.id, made: false }); return known; }       // the person's own label: never removed
  var l = Gmail.Users.Labels.create({ name: name, labelListVisibility: 'labelShow', messageListVisibility: 'show' }, 'me');
  store_('label', known = { id: l.id, made: true });
  return known;
}

function ruled_(s, label) { return label.id + ' ' + s.from.join(' '); }

/** one rule for every 15 addresses; made again when the banks change or someone deleted it */
function rules_(s, label) {
  var want = ruled_(s, label), mine = read_('rules', []);
  var there = (Gmail.Users.Settings.Filters.list('me') || {}).filter || [];
  var alive = mine.filter(function (id) { return there.some(function (f) { return f.id === id; }); });
  if (read_('ruled', '') === want && mine.length && alive.length === mine.length) return;
  var made = [];
  for (var i = 0; i < s.from.length; i += 15) {
    var q = from_(s.from.slice(i, i + 15)), hit = there.filter(function (f) { return f.criteria && f.criteria.query === q && f.action && (f.action.addLabelIds || []).indexOf(label.id) >= 0; })[0];
    if (hit) made.push(hit.id);                       // Gmail refuses the same rule twice: the one that is there is used
    else try { made.push(Gmail.Users.Settings.Filters.create({ criteria: { query: q }, action: { addLabelIds: [label.id] } }, 'me').id); }
    catch (e) { if (!/already exists/i.test(String(e))) throw e; }
    store_('rules', alive.filter(function (id) { return made.indexOf(id) < 0; }).concat(made));   // kept as each is made, so stop() finds them all
  }
  alive.forEach(function (id) { if (made.indexOf(id) < 0) quiet_(function () { Gmail.Users.Settings.Filters.remove('me', id); }); });   // the old ones last: no gap
  store_('rules', made);
  store_('ruled', want);
}

function from_(list) { return 'from:(' + list.join(' OR ') + ')'; }

/** a Gmail rule only takes new emails: those that came since the start but before the rule was there (a moment, or the days it
 *  was broken) get the label by hand. Never one from before the start */
function catchUp_(s, label) {
  var from = Math.max(Number(read_('began', 0)) || Date.now(), Date.now() - KEEP_DAYS * DAY);
  for (var i = 0; i < s.from.length; i += 15) {
    var r = Gmail.Users.Messages.list('me', { q: from_(s.from.slice(i, i + 15)) + ' after:' + Math.ceil(from / 1000), maxResults: 500 }) || {};
    var ids = (r.messages || []).map(function (m) { return m.id; });
    if (ids.length) Gmail.Users.Messages.batchModify({ ids: ids, addLabelIds: [label.id] }, 'me');
  }
}

/* ---------- the timer ---------- */
function timer_(minutes) {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'everyMinute') ScriptApp.deleteTrigger(t); });
  if (minutes) ScriptApp.newTrigger('everyMinute').timeBased().everyMinutes(minutes).create();
}

function pace_(ms) {
  var p = read_('slow', null) || { n: 0, ms: 0, five: false };
  if (p.five) return;
  p.n++; p.ms += ms;
  if (p.n >= 60) {
    if (p.ms / p.n > SLOW_MS) { timer_(5); p.five = true; }
    p.n = 0; p.ms = 0;
  }
  store_('slow', p);
}

/* ---------- the Sheet ---------- */
function tab_(name) {
  var book = SpreadsheetApp.getActiveSpreadsheet();
  return book.getSheetByName(name) || book.insertSheet(name);
}
function rows_(name) { return tab_(name).getDataRange().getValues().filter(function (r) { return r[0] !== ''; }); }
function add_(name, rows) {
  var t = tab_(name), end = t.getLastRow() + rows.length, max = t.getMaxRows();
  if (end > max) t.insertRowsAfter(max, end - max + 100);                              // a full tab refuses a write below its last row
  t.getRange(end - rows.length + 1, 1, rows.length, rows[0].length).setValues(rows);
}
/** the rows, then nothing below them: never empty in between, so a run cut short loses no email */
function write_(name, rows) {
  var t = tab_(name), had = t.getLastRow();
  if (rows.length) t.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
  if (had > rows.length) t.getRange(rows.length + 1, 1, had - rows.length, Math.max(1, t.getLastColumn())).clearContent();
}

/** Settings, as RuPeace wrote them: anything that isn't a plain email address is left out, so nothing else
 *  can get into the Gmail rule */
function settings_() {
  var got = {}, list = [];
  rows_('Settings').forEach(function (r) { got[String(r[0])] = r[1]; });
  try { list = JSON.parse(got.from || '[]'); } catch (e) { throw new Error('The Settings tab can\u2019t be read. Open Bank emails in RuPeace once.'); }
  var from = (Array.isArray(list) ? list : []).map(function (x) { return String(x).trim().toLowerCase(); })
    .filter(function (x, i, all) { return /^([a-z0-9._+-]+@)([a-z0-9-]+\.)+[a-z]{2,}$/.test(x) && all.indexOf(x) === i; }).sort();
  var name = String(got.label || 'RuPeace').trim();
  return { from: from, wake: wake_(got.wake), label: /^[\w .-]{1,40}$/.test(name) ? name : 'RuPeace', stop: String(got.stop || '') === '1', turn: String(got.turn || '') };
}

/** {u: RuPeace's own Google script, l: [{t: a phone's push code, s: RuPeace's seal on it}]}, or null. Any other address is refused */
function wake_(text) {
  var w = null; try { w = JSON.parse(text || 'null'); } catch (e) { w = null; }
  if (!w || !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]{20,120}\/exec$/.test(String(w.u)) || !Array.isArray(w.l)) return null;
  var l = w.l.filter(function (x) { return x && /^[\w:.-]{60,400}$/.test(String(x.t)) && /^[\w-]{20,80}$/.test(String(x.s)); }).slice(0, 5).map(function (x) { return { t: String(x.t), s: String(x.s) }; });
  return l.length ? { u: String(w.u), l: l } : null;
}

/** takes away what RuPeace has handled (Done) and what is older than 14 days */
function tidy_() {
  var done = {}, old = Date.now() - KEEP_DAYS * DAY, all = rows_('Inbox');
  rows_('Done').forEach(function (r) { done[String(r[0])] = true; });
  var keep = all.filter(function (r) { return !done[String(r[0])] && Number(r[1]) > old; });
  if (keep.length !== all.length) write_('Inbox', keep);
}

function status_(x) {
  store_('state', x.state);
  write_('Status', [['status', Date.now(), JSON.stringify({ state: x.state, v: VERSION, why: x.why || '', since: Number(read_('began', 0)), n: Number(read_('count', 0)), turn: read_('turn', '') })]]);
}

/* ---------- small helpers ---------- */
function store_(k, v) { var p = PropertiesService.getScriptProperties(); if (v == null) p.deleteProperty(k); else p.setProperty(k, JSON.stringify(v)); }
function read_(k, none) { var v = PropertiesService.getScriptProperties().getProperty(k); if (v == null) return none; try { return JSON.parse(v); } catch (e) { return none; } }
function quiet_(f) { try { f(); } catch (e) { /* already gone */ } }
/** one run at a time: a run that finds another one busy leaves it to that one */
function alone_(wait, f) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(wait)) return null;
  try { return f(); } finally { lock.releaseLock(); }
}
