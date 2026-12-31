/* RuPeace bank emails: puts the script into the person's own Google account. Part of gmail/ (README.md).
   Runs only on the setup page (this folder) in the phone's browser, never inside RuPeace: Google's Allow for it belongs to a
   separate Google project, so RuPeace itself never asks for it or holds it, and it is given back as soon as the script is in.
     RPGmailPlace.open(page, sheet, fresh)   the link RuPeace opens: the setup page, for this Sheet; fresh: from the first step
     RPGmailPlace.call(back, mark)           the setup page asks RuPeace on this phone which Sheet is theirs; back: where to go when no RuPeace answers
     RPGmailPlace.answer(page, sheet, mark)  the link RuPeace answers with
     RPGmailPlace.opened(hash)               what those links said -> {sheet, fresh, mark} or null
     RPGmailPlace.ask(client, back, mark)    the link to Google's Allow page; it comes back to `back` with the same mark
     RPGmailPlace.came(hash, mark)           what Google answered -> {token} or {why: 'denied' | 'boxes' | 'stranger'}; null: not from Google
     RPGmailPlace.put(io, {client, token, sheet, code, manifest})   makes the script -> {link}: its own page, which only its owner can open
     RPGmailPlace.giveBack(io, token)        hands the two permissions back
   io = {fetch, keep: {get, set}, wait(ms)}. A second try goes on with the script already made: never two of them.
   Anyone can write a link to the setup page with a permission of their own in it. So put() first asks Google whose permission it is,
   and refuses one that was not given to our own client ID, before anything is made (README, "Links that RuPeace didn't start"). And no
   link says whose Sheet it is: only one with the mark this browser gave to RuPeace a moment ago is RuPeace's own answer.
   put() throws an error with a code: stranger (that check), switch (Google's own switch is off), account (not the account the Sheet is in), expired, offline, google. */
(function (root) {
'use strict';
const API = 'https://script.googleapis.com/v1/projects', ID = /^[\w-]{20,120}$/, MARK = /^[0-9a-f]{32}$/, CLIENT = /^[\w.-]+\.apps\.googleusercontent\.com$/;
const NEEDS = ['https://www.googleapis.com/auth/script.projects', 'https://www.googleapis.com/auth/script.deployments'];
const oops = (code, message, said) => Object.assign(new Error(message), { code, said: said || '' });

/* Always https, from the first visit on: the app opens this one address of its own in the phone's browser (Outside.java, app 2.7.6), since
   Google signs nobody in inside an app. What stands after # never leaves the phone. */
const start = (page, sheet) => { if (!/^https:\/\//.test(page || '') || !ID.test(sheet || '')) throw oops('odd', 'Bank emails can’t be set up yet.'); return page + '#sheet=' + sheet; };
const open = (page, sheet, fresh) => start(page, sheet) + (fresh ? '&new=1' : '');
function answer(page, sheet, mark) { if (!MARK.test(mark || '')) throw oops('odd', 'Bank emails can’t be set up yet.'); return start(page, sheet) + '&mark=' + mark; }
function call(back, mark) {
  if (!/^https:\/\//.test(back || '') || !MARK.test(mark || '')) throw oops('odd', 'Bank emails can’t be set up yet.');
  return 'intent://ask/bankemails/' + mark + '#Intent;scheme=app.rupeace;package=app.rupeace;S.browser_fallback_url=' + encodeURIComponent(back + '#old=1') + ';end';   // the package: no other app can take it
}
function opened(hash) {
  const p = new URLSearchParams(String(hash || '').replace(/^#/, '')), sheet = p.get('sheet') || '';
  return ID.test(sheet) ? { sheet, fresh: p.get('new') === '1', mark: p.get('mark') || '' } : null;
}
function ask(client, back, mark) {
  if (!CLIENT.test(client || '') || !MARK.test(mark || '')) throw oops('odd', 'Bank emails can’t be set up yet.');
  return 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: client, redirect_uri: back, response_type: 'token', scope: NEEDS.join(' '), state: mark, include_granted_scopes: 'false', prompt: 'select_account' });
}
/** the mark is made by the setup page in this browser just before it opens Google: an answer without it wasn't asked for here */
function came(hash, mark) {
  const p = new URLSearchParams(String(hash || '').replace(/^#/, ''));
  if (!p.get('access_token') && !p.get('error')) return null;
  if (!MARK.test(mark || '') || p.get('state') !== mark) return { why: 'stranger' };
  if (p.get('error')) return { why: 'denied' };
  const got = (p.get('scope') || '').split(/\s+/);                       // Google has a tick box for each: both are needed
  return NEEDS.every(s => got.includes(s)) ? { token: p.get('access_token') } : { why: 'boxes' };
}
/** is this permission one that was given to us? Asked of Google itself, never read from the address: that part anyone can write */
async function ours(io, client, token) {
  if (!CLIENT.test(client || '')) throw oops('odd', 'Bank emails can’t be set up yet.');
  let r, j = null;
  try { r = await io.fetch('https://oauth2.googleapis.com/tokeninfo', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'access_token=' + encodeURIComponent(token) }); }
  catch (e) { throw oops('offline', 'Can’t reach Google right now. Check your internet connection.'); }
  try { j = await r.json(); } catch (e) { /* no answer worth reading */ }
  if (r.status === 400 || r.status === 401) throw oops('expired', 'Google’s permission ran out. Carry on from here.');
  if (!r.ok || !j) throw oops('google', 'Google didn’t finish it. Try again.', 'tokeninfo ' + r.status);
  if (j.aud !== client || (j.azp && j.azp !== client)) throw oops('stranger', 'This wasn’t started from RuPeace, so nothing was set up. Open RuPeace: Account, then Bank emails.');
}
async function put(io, o) {
  if (!ID.test(o.sheet || '')) throw oops('odd', 'Start this from RuPeace: Account, then Bank emails.');
  await ours(io, o.client, o.token);                                     // first of all: nothing is made with somebody else's permission
  const call = async (method, path, body, tries) => {
    let r, j = null;
    try { r = await io.fetch(API + path, { method, headers: { Authorization: 'Bearer ' + o.token, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }); }
    catch (e) { throw oops('offline', 'Can’t reach Google right now. Check your internet connection.'); }
    try { j = await r.json(); } catch (e) { /* no answer worth reading */ }
    if (r.ok && j) return j;
    const said = String((j && j.error && j.error.message) || 'Google said ' + r.status);
    if (r.status === 401) throw oops('expired', 'Google’s permission ran out. Carry on from here.', said);
    if (r.status === 403 && /has not enabled the Apps Script API|usersettings/i.test(said)) throw oops('switch', 'Google’s switch for this is off.', said);
    if ((r.status === 429 || r.status >= 500) && method !== 'POST' && (tries || 0) < 2) { await io.wait(1500); return call(method, path, body, (tries || 0) + 1); }   // a POST could make a second one: the person taps again
    throw Object.assign(oops('google', 'Google didn’t finish it. Try again.', said), { status: r.status });
  };
  const K = 'script.' + o.sheet, kept = () => { try { return JSON.parse(io.keep.get(K)) || {}; } catch (e) { return {}; } };
  const note = x => io.keep.set(K, JSON.stringify(Object.assign(kept(), x)));
  let id = kept().id;
  const wrong = e => ([400, 403, 404].includes(e.status) ? oops('account', 'That\u2019s not the Google account you use in RuPeace. Pick that one.', e.said) : e);
  // gone: made again below. What is noted stays until a new one is made: to another Google account it only looks gone
  if (id) { try { await call('GET', '/' + id); } catch (e) { if (e.status !== 404) throw wrong(e); id = ''; } }
  if (!id) {
    try { id = (await call('POST', '', { title: 'RuPeace bank emails', parentId: o.sheet })).scriptId; }
    catch (e) { throw wrong(e); }
    if (!ID.test(id || '')) throw oops('google', 'Google didn’t finish it. Try again.');
    note({ id, dep: '' });
  }
  await call('PUT', '/' + id + '/content', { files: [{ name: 'appsscript', type: 'JSON', source: o.manifest }, { name: 'Code', type: 'SERVER_JS', source: o.code }] });
  const v = (await call('POST', '/' + id + '/versions', { description: 'RuPeace' })).versionNumber;
  if (!(v > 0)) throw oops('google', 'Google didn’t finish it. Try again.');
  const conf = { versionNumber: v, manifestFileName: 'appsscript', description: 'RuPeace' }, old = kept().dep;
  let d = null;
  if (old) { try { d = await call('PUT', '/' + id + '/deployments/' + old, { deploymentConfig: conf }); } catch (e) { if (e.status !== 404) throw e; } }   // the same page, with the new version
  if (!d) { d = await call('POST', '/' + id + '/deployments', conf); note({ dep: d.deploymentId }); }
  const link = ((d.entryPoints || []).map(x => x.webApp && x.webApp.url).filter(Boolean)[0]) || '';
  if (!/^https:\/\/script\.google\.com\/(a\/)?macros\/[\w./-]+$/.test(link)) throw oops('google', 'Google didn’t give the script’s page. Try again.', JSON.stringify(d.entryPoints || null).slice(0, 200));
  return { link };
}
async function giveBack(io, token) {
  try { await io.fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'token=' + encodeURIComponent(token) }); return true; }
  catch (e) { return false; }                                            // it runs out by itself within the hour
}
const api = { open, call, answer, opened, ask, came, put, giveBack, NEEDS };
if (typeof module !== 'undefined') module.exports = api; else root.RPGmailPlace = api;
})(typeof window !== 'undefined' ? window : this);
