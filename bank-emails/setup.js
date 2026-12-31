/* RuPeace bank emails: the setup page, in the phone's browser. It says what is coming, asks RuPeace on this phone which private Sheet is
   the person's own, opens Google's Allow page itself, puts the script in, gives the permission back, and hands over to the script's own page.
   A link never says whose Sheet it is, for anyone can write one: only RuPeace's answer to this browser's own question does (README).
   A refresh, a closed page or a No on Google's page never sends the person back to RuPeace: the page knows its place for a day.
   What it keeps in this browser: the Sheet's ID, the marks of the questions it asked RuPeace and Google, and the script's page once it is in.
   Google's permission is kept only in this tab, and only until the script is in. Part of gmail/ (README.md). */
(function () {
'use strict';
const P = window.RPGmailPlace, $ = id => document.getElementById(id), DAY = 864e5, HOUR = 36e5;
const box = (store, pre) => ({ get: k => { try { return store().getItem(pre + k); } catch (e) { return null; } }, set: (k, v) => { try { if (v == null) store().removeItem(pre + k); else store().setItem(pre + k, v); } catch (e) { /* a browser that keeps nothing: said at Continue */ } } });
const keep = box(() => localStorage, 'rp.gmail.'), tab = box(() => sessionStorage, 'rp.gmail.');
const io = { fetch: (u, o) => window.fetch(u, o), wait: ms => new Promise(r => setTimeout(r, ms)), keep };
/* where this browser is: {sheet (only once RuPeace said it), at, call, called, mark, asked, link, code, taps, done}, forgotten after a day */
const place = { get: () => { let x = null; try { x = JSON.parse(keep.get('place')); } catch (e) { /* not ours */ } return x && x.v === 2 && Date.now() - x.at < DAY ? x : null; }, set: x => keep.set('place', x && JSON.stringify(Object.assign({ v: 2 }, x))), add: x => { const was = place.get(); if (was) place.set(Object.assign(was, x)); } };
let busy = false, waiting = false, away = '';
/** Connect Gmail was tapped: the script's own page comes now */
const tapped = () => { const at = place.get() || {}; away = at.link || ''; place.add({ taps: (at.taps || 0) + 1 }); };

/** what to do on Google's page, shown before the person goes there. Without the clip its words stand there */
function clip(n) { let c = null; try { c = window.RPGmailClip(n); } catch (e) { /* the words */ } return c || TAPS[n]; }
const TAPS = { 1: 'On Google\u2019s page tap Continue, not Back to safety. Tick both boxes, then tap Continue.', 2: 'On Google\u2019s page tap Google Apps Script API, then turn the switch on.',
  3: 'Tap Review permissions, then Advanced, then \u201cGo to RuPeace bank emails\u201d. Tick Select all, then tap Continue.' };
function steps(now, done) { [1, 2, 3].forEach(n => { const li = $('s' + n), s = n <= done ? 'ok' : n === now ? 'now' : 'no'; li.dataset.s = s; li.querySelector('i').textContent = s === 'ok' ? '\u2713' : n; }); }
function say(lines, button, go, extra, other) {                          // other: a second, plain button [words, where to], left of the main one
  const to = $('say'), line = t => { const p = document.createElement('p'); p.textContent = t; to.appendChild(p); }; to.textContent = '';
  lines.forEach(line);
  if (typeof extra === 'string') line(extra); else if (extra) to.appendChild(extra);
  if (!button) return;
  const b = document.createElement(typeof go === 'string' ? 'a' : 'button'); b.className = 'btn'; b.textContent = button;
  if (typeof go === 'string') b.href = go; else { b.type = 'button'; b.onclick = go; }
  if (other) { const r = document.createElement('div'), a = document.createElement('a'); r.className = 'two'; a.className = 'btn plain'; a.textContent = other[0]; a.href = other[1]; a.onclick = tapped; r.appendChild(a); r.appendChild(b); to.appendChild(r); } else to.appendChild(b);
  return b;
}
/** 1: before Google opens. why: what went wrong the last time, said instead of the long words */
function first(why) {
  waiting = false; tab.set('token', null); steps(1, 0);
  say(why ? [why] : ['Pick the Google account you use in RuPeace. Google will say it hasn\u2019t verified this app. The app it means is RuPeace\u2019s setup.',
    'Google\u2019s permission covers all your scripts. RuPeace only adds its own, then gives the permission back.'], 'Continue to Google', () => ((place.get() || {}).sheet ? toGoogle() : toApp()), clip(1));
}
const newMark = () => [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('');
const FORGETS = 'This browser window doesn\u2019t remember anything, so you can\u2019t be brought back here. Open RuPeace again and use a normal window.';
/** RuPeace opens for a moment and answers with the person's own Sheet; then Google's page comes by itself */
function toApp() {
  if (busy) return;
  try {
    const mark = newMark(), link = P.call(location.origin + location.pathname, mark);
    place.add({ call: mark, called: Date.now() });
    if ((place.get() || {}).call !== mark) throw new Error(FORGETS);
    location.href = link;
  } catch (e) { first(e.message); }
}
async function toGoogle() {
  if (busy) return;
  busy = true;
  try {
    let client = ''; try { client = JSON.parse(await file('config.json')).client; } catch (e) { if (e.code === 'load') throw e; }
    const mark = newMark();
    const link = P.ask(client, location.origin + location.pathname, mark);
    place.add({ mark, asked: Date.now() });
    if ((place.get() || {}).mark !== mark) throw new Error(FORGETS);
    location.href = link;
  } catch (e) { first(e.message); } finally { busy = false; }
}
/** 3: the script is in. Stays here after a refresh, or when the person comes back from RuPeace */
function connect(link) {
  waiting = false; steps(3, 2);
  const b = say(['Google\u2019s permission covers all your email. The script only looks for your banks\u2019 emails, copies them to your private Sheet and marks them read. It never sends or deletes an email.'], 'Connect Gmail', link, clip(3));
  b.onclick = tapped;
}
/** back from the script's own page, usually by the phone's Back. Google gives this page no sign whether it went through, so it asks (owner, 28 Dec 2026: it still said Connect Gmail) */
function after(link) {
  away = ''; steps(3, 2);
  say(['Did Google\u2019s page say \u201cAll set\u201d?'], 'Yes, all set', () => { place.add({ done: true }); done(); }, null, ['Connect again', link]);
}
function done() { steps(0, 3); say(['All set. You can safely close this tab and return to RuPeace.']); }
async function file(f) { let r = null; try { r = await fetch(f, { cache: 'no-cache' }); } catch (e) { /* said below */ } if (!r || !r.ok) throw Object.assign(new Error('Can\u2019t load the script. Check your internet connection.'), { code: 'load' }); return r.text(); }
const sum = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; return t.length + '.' + h; };       // which script is in
/** 2: puts the script in */
async function go() {
  if (busy) return;
  const token = tab.get('token'), at = place.get();
  if (!token || !at || !at.sheet) { if (at) first(); else lost(); return; }
  busy = true; waiting = false; steps(2, 1); say(['One moment\u2026']);
  try {
    const [code, manifest, config] = await Promise.all(['script/Code.js', 'script/appsscript.json', 'config.json'].map(file));
    let client = ''; try { client = JSON.parse(config).client; } catch (e) { /* put() refuses it */ }
    const { link } = await P.put(io, { client, token, sheet: at.sheet, code, manifest });
    tab.set('token', null); P.giveBack(io, token);
    place.add({ link, code: sum(code + manifest), taps: 0 });
    connect(link);
  } catch (e) {
    if (e.code === 'switch') { waiting = true; steps(2, 1); say(['Turn on \u201cGoogle Apps Script API\u201d on Google\u2019s page, then come back here.'], 'Open Google\u2019s page', () => window.open('https://script.google.com/home/usersettings', '_blank', 'noopener'), clip(2)); }
    else if (e.code === 'expired' || e.code === 'account') first(e.message);
    else if (e.code === 'stranger' || e.code === 'odd') { tab.set('token', null); steps(1, 0); say([e.message]); }     // no button: nothing here can make it right
    else say([e.message], 'Try again', go);
  } finally { busy = false; }
}
function lost(why) { steps(1, 0); say([why || 'Start this from RuPeace: Account, then Bank emails.']); }
/** still the same script on the website? Then the one that is in is up to date. No internet: taken as yes, Google says it if not */
async function same(at) { try { return sum(await file('script/Code.js') + await file('script/appsscript.json')) === at.code; } catch (e) { return true; } }

async function begin() {
  const hash = location.hash, was = place.get(), from = P.opened(hash), got = P.came(hash, was && was.mark && Date.now() - was.asked < HOUR ? was.mark : '');
  history.replaceState(null, '', location.pathname);                     // the permission never stays in the address bar or the history
  if (got) {
    if (got.why === 'stranger') return lost('This wasn\u2019t started from RuPeace, so nothing was set up. Open RuPeace: Account, then Bank emails.');
    place.add({ mark: '', at: Date.now() });                             // one question, one answer
    if (got.why) return first(got.why === 'denied' ? 'You didn\u2019t allow it, so nothing was set up.' : 'Google has a tick box for each permission, and both are needed.');
    tab.set('token', got.token); return go();
  }
  if (/^#old=1$/.test(hash)) return lost('Update RuPeace first. Then start this from RuPeace: Account, then Bank emails.');     // no RuPeace here that can answer
  if (from && from.mark) {                                              // RuPeace's answer, or a link that says it is one
    if (!was || was.call !== from.mark || !(Date.now() - was.called < HOUR)) return lost('This wasn\u2019t started from RuPeace, so nothing was set up. Open RuPeace: Account, then Bank emails.');
    tab.set('token', null); place.set({ sheet: from.sheet, at: Date.now() }); steps(1, 0); return toGoogle();
  }
  if (from) {
    if (!was || was.sheet !== from.sheet || from.fresh || was.taps > 1) { tab.set('token', null); place.set({ at: Date.now() }); }    // tapped twice and still not on: from the start, the script's page may be gone
    else place.add({ at: Date.now(), done: false });
  }
  const at = place.get();
  if (!at) return lost();
  if (tab.get('token')) return go();
  if (at.link && at.done) return done();
  if (at.link && at.taps && !from) return after(at.link);                // a refresh, or Back to a page the browser had to load again
  if (at.link) { steps(2, 1); say(['One moment\u2026']); if (await same(at)) return connect(at.link); place.set({ sheet: at.sheet, at: Date.now() }); }
  first();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (waiting) go(); else if (away) after(away); });     // back from Google's switch, or from the script's page in another tab
window.addEventListener('pageshow', e => { if (e.persisted && away) after(away); });       // back by the phone's Back button
window.addEventListener('hashchange', () => location.reload());          // opened again from RuPeace in the same tab
begin();
})();
