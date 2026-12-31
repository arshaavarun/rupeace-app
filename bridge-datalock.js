/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — the family data lock on screen (app 2.6; drive-lock.js and drive.js do the lock itself): the Lock pop-up
   of Settings → Security (an existing family moves to a new, locked file), every other family phone following it there
   (a member taps the new file once in Google's picker), "Changed outside RuPeace" when the family file was changed in
   Google Drive, the note on the phone that let a new family phone in, and the wait on that new phone until it is let
   in. Part of the link to Google, after bridge-family.js and before bridge-signin.js. Settings → Security's family data
   card is core/phone-family.js. */
(function () {
'use strict';
const B = window.App && App.br;
if (!B) return;                                // not in the app: bridge.js showed the download page
const { DRIVE, esc, remote, firstName, saveFam, sameMail, needsPick, pickSheet } = B;
if (!DRIVE || !window.RPDrive) return;

const OK = s => '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>';
const WAIT = s => '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>';
/* pop-ups only as tall as what is in them: one gap between groups, close lines inside a group */
const CSS = '<style id="slCss">.sl-sheet .bs-body{gap:12px}.sl-pts{display:flex;flex-direction:column;gap:8px;margin:0;padding:0;list-style:none}' +
  '.sl-pts li{display:flex;gap:10px;align-items:flex-start;font-size:14.5px;line-height:1.4}.sl-pts li svg{flex:none;margin-top:2px;color:var(--good)}' +
  '.sl-rd{display:flex;flex-wrap:wrap;align-items:center;gap:6px}.sl-rd .qa-cap{margin:0 4px 0 0}' +
  '.sl-chip{display:inline-flex;align-items:center;gap:4px;font-size:13.5px;font-weight:600;border-radius:999px;padding:4px 10px 4px 7px;background:var(--good-bg);color:var(--ink)}.sl-chip svg{color:var(--good)}' +
  '.sl-chip.wait{background:var(--warn-bg);box-shadow:inset 0 0 0 1px var(--warn-line)}.sl-chip.wait svg{color:var(--warn-ink)}.sl-chip small{font-weight:500;color:var(--muted);font-size:12.5px}' +
  '.sl-note{margin:0;font-size:13px;line-height:1.4;color:var(--muted)}.sl-sheet .pss-warn{margin:0}.sl-sheet .qa-err:empty{display:none}' +
  /* a request to join (the Family Owner's phone) */
  '.jn-who{display:flex;align-items:center;gap:14px;margin:2px 0 4px}.jn-av{width:52px;height:52px;border-radius:50%;background:var(--accent);color:#fff;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:700;flex:none}' +
  '.jn-who b{display:block;font-size:18px;line-height:1.3}.jn-who small{display:block;color:var(--muted);font-size:13.5px;margin-top:2px}' +
  '.jn-row{display:flex;gap:12px;align-items:flex-start;padding:12px 0 0;border-top:1px solid var(--grid)}.jn-row svg{flex:none;width:20px;height:20px;margin-top:1px;color:var(--muted);fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}' +
  '.jn-row div{font-size:14.5px;line-height:1.45}.jn-row b{display:block;font-weight:600}.jn-row span{color:var(--muted);font-size:13.5px;overflow-wrap:anywhere}' +
  '.hx-steps li small a{white-space:nowrap;color:var(--accent);font-weight:600;text-decoration:none;cursor:pointer}.hx-steps li small a[aria-disabled=true]{opacity:.6;pointer-events:none}</style>';
const css = () => { if (!document.getElementById('slCss')) document.head.insertAdjacentHTML('beforeend', CSS); };
const nameOf = p => (p && (p.name || String(p.email || '').split('@')[0])) || 'Someone';

/** Lock the family data (the owner's phone): what it does, who is ready, then one tap. Resolves true once locked. */
function lockSheet(st) {
  css();
  const me = p => sameMail(p.email, B.fam && B.fam.email);
  const ok = p => p.ready || me(p);                                 // this phone puts itself on the list as it locks
  const people = (st && st.people) || [], not = people.filter(p => !ok(p)), others = people.filter(p => !me(p));
  const chip = p => '<span class="sl-chip' + (ok(p) ? '' : ' wait') + '">' + (ok(p) ? OK(14) : WAIT(14)) + esc(nameOf(p)) +
    (me(p) ? ' <small>this phone</small>' : ok(p) ? '' : ' <small>not yet</small>') + '</span>';
  return new Promise(done => {
    const d = App.bsheet({ title: 'Lock the family data', cls: 'qa pss-sheet sl-sheet', focus: false, body:
      '<ul class="sl-pts">' +
        '<li>' + OK(18) + '<span><b>Scrambled in Google Drive.</b> Only RuPeace on your family’s phones can open it, backups too.</span></li>' +
        '<li>' + OK(18) + '<span><b>Changes made outside RuPeace are refused.</b></span></li>' +
        '<li>' + OK(18) + '<span><b>No code to remember.</b> Each phone keeps the key, with a hidden copy in each person’s Google account.</span></li></ul>' +
      (people.length ? '<div class="sl-rd"><span class="qa-cap">Ready</span>' + people.map(chip).join('') + '</div>' : '') +
      '<p class="sl-note">' + (not.length
        ? 'Lock now turns on once ' + esc(not.map(nameOf).join(' and ')) + (not.length > 1 ? ' have' : ' has') + ' opened this version of RuPeace.'
        : 'Everything moves into a new, locked family file, and the old one goes to the bin with its history.' +
          (others.length ? ' ' + esc(others.map(nameOf).join(' and ')) + ' tap' + (others.length > 1 ? '' : 's') + ' the new file once on their phone.' : '') +
          ' Takes about a minute.') + '</p>' +
      '<div class="qa-err" role="alert" data-err></div>' +
      '<div class="qa-foot"><button type="button" class="btn" data-bs-close>Not now</button><button type="button" class="btn primary" data-go' + (not.length ? ' disabled' : '') + '>Lock now</button></div>' });
    const go = d.querySelector('[data-go]'), err = d.querySelector('[data-err]');
    let locked = false;
    d.addEventListener('close', () => done(locked));
    go.onclick = async () => {
      go.disabled = true; go.textContent = 'Locking…'; err.textContent = '';
      try {
        const r = await remote('POST', '/api/lock', {});
        if (r && r.moved) moved(r.moved, r.name, true);                 // this phone goes with it at once
        locked = true; d.close2(); App.toast('Family data locked');
      }
      catch (ex) { err.textContent = ex.message; go.disabled = false; go.textContent = 'Lock now'; }
    };
  });
}

/** The family file was changed outside RuPeace (a sync was refused, nothing written): the owner's phone can put its
 *  own copy back; anyone else asks the owner. Once per opening of the app. */
let outsideShown = false;
async function changedOutside() {
  if (outsideShown || !B.fam || !App.bsheet || B.resetting) return;
  outsideShown = true;
  css();
  let info = null;
  try { info = await RPDrive.open(B.fam.id); } catch (e) { info = null; }
  const owner = String((info && info.owner) || '').toLowerCase(), mine = sameMail(owner, B.fam.email);
  const who = (info && (info.ownerName || firstName(owner.split('@')[0]))) || 'the family’s owner';
  const d = App.bsheet({ title: 'Changed outside RuPeace', cls: 'qa pss-sheet sl-sheet', focus: false, body:
    '<div class="pss-warn"><b>Someone changed the family file in Google Drive,</b> not in RuPeace. RuPeace didn’t use those changes, and stopped syncing so nothing is mixed in.</div>' +
    '<p class="sl-note">' + (mine ? 'Your data on this phone is safe. Put it back in the family file, and every phone carries on from there.'
      : 'Your data on this phone is safe. Ask ' + esc(who) + ' to open RuPeace: their phone can put the family file back.') + '</p>' +
    '<div class="qa-err" role="alert" data-err></div>' +
    '<div class="qa-foot">' + (mine ? '<button type="button" class="btn" data-bs-close>Later</button><button type="button" class="btn primary" data-go>Put back this phone’s copy</button>'
      : '<button type="button" class="btn primary" data-bs-close>OK</button>') + '</div>' });
  const go = d.querySelector('[data-go]'), err = d.querySelector('[data-err]');
  if (!go) return;
  go.onclick = async () => {
    const mineCopy = B.local && B.local.synced ? B.local.synced() : null;
    if (!mineCopy) { err.textContent = 'This phone has no copy of the family data to put back.'; return; }
    go.disabled = true; go.textContent = 'Putting it back…'; err.textContent = '';
    try {
      await remote('POST', '/api/lock/repair', { confirm: 'REPLACE', tables: mineCopy.tables, since: mineCopy.since });
      d.close2();
      outsideShown = false;
      App.toast('Put back. Every phone carries on from here.');
      if (B.local) B.local.sync().catch(() => {});
    } catch (ex) { err.textContent = ex.message; go.disabled = false; go.textContent = 'Put back this phone’s copy'; }
  };
}

/** this phone now syncs with the file its family moved to; the owner's phone leaves the invites not yet taken for
 *  the new file too */
function moved(to, name, mine) {
  const was = B.fam && B.fam.id;
  carrySetup(was, to);
  saveFam(Object.assign({}, B.fam, { id: to }, name ? { name } : {}));
  if (mine && App.family && App.family.noteAgain) {
    ((App.opt && App.opt.people) || []).filter(p => p.email && p.invited && !p.joined && p.active !== 0).forEach(p => { App.family.noteAgain(p.email).catch(() => {}); });
  }
  if (mine && App.gold) App.gold.carry(was, to).catch(() => {});       // Gold is signed for the family code, which comes from the file (core/gold.js)
  if (B.local) setTimeout(() => { B.local.sync().catch(() => {}); }, 50);
}
/** The family moved to a new, locked file (a sync of the old one was refused): this phone follows. The owner's other
 *  phones may open it at once; anyone else shows Google the new file once (its picker), asked once per opening. */
let following = null, followAsked = false;
/* app 2.6.0 asked for Google's picker with the app data folder too, which Google refuses ("Error 400: invalid_scope"):
   there the pop-up waits, so the app update (2.6.1, which the update sheet offers once no pop-up is open) comes first */
const pickerBroken = () => { try { return String(window.RuPeaceAndroid.appVersion()) === '2.6.0'; } catch (e) { return false; } };
function follow(to) {
  if (following || !B.fam || B.fam.id === to || B.resetting) return following;
  const from = B.fam.id;
  following = (async () => {
    try { const info = await RPDrive.follow(from, to); moved(to, info.name); App.toast('Moved to the locked family file'); return; }
    catch (e) { if (!needsPick(e) || followAsked || !App.bsheet || pickerBroken()) return; }
    followAsked = true;
    css();
    pickSheet({ id: to, title: 'Your family data is now locked', go: 'Open the new file',
      lead: 'It moved to a new, locked family file. Google shows you the new file once: tap it, then <b>Select</b>.',
      note: '<b>Locked:</b> only RuPeace on your family’s phones can open it.',
      next: () => RPDrive.follow(from, to),
      done: info => { moved(to, info.name); App.toast('Syncing again'); } });
  })().catch(() => {}).finally(() => { following = null; });
  return following;
}

/** every sync answer (bridge-copy.js syncSend): a note when this phone let a family phone in; the pop-up when the
 *  family file was changed outside RuPeace; following the family to the file it moved to */
/* the first-run setup keeps its progress per family file (core/phone-setup.js rp.setup.<file>): a family that moved
   keeps its own, and counts as set up (it is a family that already has its data), unless it was half way through.
   Without this a phone that followed (app 2.6.0 and 2.6.1 before this) could show the setup for a new family. */
function carrySetup(from, to) {
  if (!from || !to || from === to) return false;
  try {
    const k = 'rp.setup.', get = x => JSON.parse(localStorage.getItem(k + x) || 'null');
    const had = get(from), now = get(to);
    if (now && now.done) return false;
    const st = Object.assign({}, had || {}, now || {});
    if (had && had.started && !had.done) return false;               // half way through its setup: it goes on there
    st.done = Date.now();
    localStorage.setItem(k + to, JSON.stringify(st));
    return true;
  } catch (e) { return false; }
}
/* a phone that followed before carrySetup and now shows the setup: its family file says where it came from */
let healAsked = false;
function healSetup() {
  if (healAsked || !DRIVE || !B.fam || !B.fam.id || !(App.setupActive && App.setupActive())) return;
  healAsked = true;
  const id = B.fam.id;
  RPDrive.open(id).then(info => {
    if (!info || !info.from || !B.fam || B.fam.id !== id || !carrySetup(info.from, id)) return;
    if (/^#\/welcome|[?&]su=/.test(location.hash)) App.swap('#/home');
  }).catch(() => { healAsked = false; });
}
/* ---------- a request to join: the Family Owner approves someone's new phone ---------- */
const SVG2 = p => '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>';
const joinQ = [], joinSeen = new Set();
let joinOpen = false;
/** a reminder was tapped: is it a request to join? (one sync, then: was the Family Owner asked) */
App.joinCheck = async () => {
  if (joinSeen.size || joinsWaiting()) return true;
  try { if (App.sync) await App.sync.syncNow(); } catch (e) { /* offline: the close-off then */ }
  return joinSeen.size > 0 || joinsWaiting();
};
const ago = iso => { const m = Math.round((Date.now() - (Date.parse(iso) || Date.now())) / 60e3);
  return m < 2 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
function joinNext() {
  if (joinOpen || !joinQ.length) return;
  const x = joinQ.shift(), id = B.fam && B.fam.id;
  if (!id) return;
  joinOpen = true; css();
  const nm = x.name || String(x.email).split('@')[0], who = nm + (x.rel && !/^self$/i.test(x.rel) ? ' (' + x.rel + ')' : '');
  let answered = false;
  const d = App.bsheet({ title: 'Request to join', cls: 'qa sl-sheet', focus: false,
    onClose: () => { joinOpen = false; if (!answered) joinSeen.delete(x.device); setTimeout(joinNext, 300); },
    body: '<div class="jn-who"><span class="jn-av" aria-hidden="true">' + esc(nm.charAt(0).toUpperCase()) + '</span><div><b>' + esc(who) + ' wants to join</b>' +
      '<small>Setting up RuPeace on a new phone · ' + esc(ago(x.since)) + '</small></div></div>' +
      '<div class="jn-row">' + SVG2('<circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/>') + '<div><b>Google account</b><span>' + esc(x.email) + '</span></div></div>' +
      '<div class="jn-row">' + SVG2('<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>') + '<div><b>What they’ll see</b><span>All of your family’s money in RuPeace, like any family phone.</span></div></div>' +
      '<p class="sl-note">Only approve if this is really them. If you don’t know about this request, tap Not them.</p>' +
      '<div class="qa-foot"><button type="button" class="btn" data-no>Not them</button><button type="button" class="btn primary" data-yes>Approve</button></div>' });
  const answer = yes => {
    answered = true; joinSeen.delete(x.device);                     // answered: a later reminder is a reminder again
    RPDrive.approveJoin(id, x.device, yes);
    d.close2();
    if (yes) { App.toast('Approved. ' + nm + '’s phone gets in with the next sync.'); if (App.sync) App.sync.syncNow(); }
    else App.toast('Not let in. ' + nm + '’s phone keeps waiting.');
  };
  d.querySelector('[data-yes]').onclick = () => answer(true);
  d.querySelector('[data-no]').onclick = () => answer(false);
}
/** requests to join this phone was asked about and hasn't answered (any sync found them, the first one too) */
function joinsWaiting() {
  const id = B.fam && B.fam.id, list = id && RPDrive.pendingJoins ? RPDrive.pendingJoins(id) : [];
  if (list.length) joinAsk(list);
  return list.length > 0;
}
function joinAsk(list) {
  list.forEach(x => { if (x && x.device && !joinSeen.has(x.device)) { joinSeen.add(x.device); joinQ.push(x); } });
  if (App.whenUnlocked) App.whenUnlocked(joinNext); else joinNext();   // not behind the PIN pad
}

/** the notification of a request to join was tapped (Android 2.7.7+), asked once */
const phoneSays = (f, d) => { try { const A = window.RuPeaceAndroid; return A && A[f] ? A[f]() : d; } catch (e) { return d; } };
const joinTapped = () => phoneSays('joinTakeOpen', false) === true;
window.RuPeaceJoinOpen = () => { if (App.sync) Promise.resolve(App.sync.syncNow()).catch(() => {}); };      // onSync shows the request, or says it is over
/** nobody is waiting: no notification of it stays up, and whoever tapped one is told */
function joinOver() {
  phoneSays('joinClear');
  if (!joinTapped()) return;
  const say = () => App.toast('Nobody is waiting to join now', 'info');
  if (App.whenUnlocked) App.whenUnlocked(say); else say();
}

function onSync(r) {
  if (!r) return;
  if (r.ok) healSetup();
  if (r.ok && RPDrive.approveJoin) { const more = r.data && Array.isArray(r.data.join_ask) && r.data.join_ask.length; if (joinsWaiting()) joinTapped(); else if (more) { joinTapped(); joinAsk(r.data.join_ask); } else joinOver(); }
  if (r.ok && r.data && Array.isArray(r.data.let_in) && r.data.let_in.length) {
    const names = [...new Set(r.data.let_in.map(nameOf))];
    const say = () => App.toast(names.join(' and ') + '’s new phone' + (names.length > 1 ? 's' : '') + ' can open the family data now');
    if (App.whenUnlocked) App.whenUnlocked(say); else say();                // not behind the PIN pad
  }
  if (!r.ok && r.tampered) setTimeout(() => { changedOutside().catch(() => {}); }, 400);
  if (!r.ok && r.moved) setTimeout(() => { App.whenUnlocked ? App.whenUnlocked(() => follow(r.moved)) : follow(r.moved); }, 400);
}

/** A new phone of a locked family (bridge-signin.js connect): waits until a family phone lets it in (or the hidden copy
 *  in this Google account brings the key). Resolves once it can open the family data; rejects {other: true} when the
 *  person picks another Google account. */
async function letMeIn(box, id, info, me) {
  const r0 = await RPDrive.unlockKey(id).catch(e => ({ ok: false, waiting: true, error: e.message }));
  if (r0.ok) return;                                                // kept here, or the hidden copy: in at once
  if (!r0.waiting) throw new Error(r0.error || 'This phone can’t open the family data.');
  return new Promise((resolve, reject) => {
    let over = false, timer = null;
    const stop = () => { over = true; clearTimeout(timer); };
    const who = (info && (info.ownerName || String(info.owner || '').split('@')[0])) || '';
    // the Family Owner's own new phone: any family phone lets it in by itself. Anyone else's: the Family Owner approves.
    const mine = !!(info && me) && sameMail(info.owner, me.email);
    let asked = null;
    const steps = () => {
      if (mine) return '<div class="hx-feat hx-step"><i>1</i><div><b>Open RuPeace on another family phone</b><span>Any family phone lets this one in. It takes a few seconds.</span></div></div><div class="hx-spin" aria-hidden="true"></div>';
      const left = asked && asked.sent ? Math.ceil((asked.at + 15 * 60e3 - Date.now()) / 60e3) : 0;
      const again = !asked || !asked.sent ? '' : left > 0 ? ' <a aria-disabled="true">Notify again in ' + left + ' min</a>' : ' <a data-again role="button">Notify again</a>';
      return '<ol class="hx-steps">' +
        (asked && asked.sent
          ? '<li class="ok"><i aria-hidden="true">✓</i><div>Family Owner has been notified<small>They have to approve your request to join.' + again + '</small></div></li>'
          : '<li><i aria-hidden="true">1</i><div>Ask the Family Owner to open RuPeace<small>They have to approve your request to join.</small></div></li>') +
        '<li class="now"><i aria-hidden="true"></i><div>Family Owner approves<small>This phone gets in by itself as soon as they do.</small></div></li></ol>';
    };
    const paint = () => {
      const host = inn && inn.querySelector('[data-join-steps]');
      if (!host) return;
      host.innerHTML = steps();
      const a = host.querySelector('[data-again]');
      if (a) a.onclick = async () => { a.setAttribute('aria-disabled', 'true'); try { asked = await RPDrive.askJoin(id, true); } catch (e) { box.err(e.message); } paint(); };
    };
    const ask = async () => {
      if (mine || !RPDrive.askJoin) return;
      try { asked = await RPDrive.askJoin(id); } catch (e) { asked = { sent: false }; }
      if (!over) paint();
    };
    const look = async () => {
      if (over) return;
      let r;
      try { r = await RPDrive.unlockKey(id); } catch (e) { r = { ok: false, waiting: true, error: e.message }; }
      if (over) return;
      if (r.ok) { stop(); resolve(); return; }
      if (!r.waiting) { stop(); reject(new Error(r.error || 'This phone can’t open the family data.')); return; }
      box.err(r.error && !/locked/i.test(r.error) ? r.error : '');
      paint();
      timer = setTimeout(look, 4000);
    };
    css();
    const inn = box.show({ hero: 'mid', icon: 'key', body:
      (mine ? '<p class="hx-t">Almost in</p><p class="hx-s">The family data is locked. A family phone lets this phone in, by itself.</p>'
        : '<p class="hx-t">Waiting for approval</p><p class="hx-s">Your family’s data is locked, so the Family Owner has to let this phone in.</p>') +
      '<div data-join-steps>' + steps() + '</div>' +
      '<div class="hx-who"><small>Signed in as</small><b>' + esc((me && me.email) || '') + '</b></div><p class="hx-err" role="alert"></p><div class="hx-sp"></div>' +
      '<button class="hx-link" type="button" data-other>Use another Google account</button>' });
    inn.querySelector('[data-other]').onclick = () => { stop(); reject(Object.assign(new Error(''), { other: true })); };
    timer = setTimeout(look, 4000);
    ask();
  });
}

App.dataLock = { state: () => remote('GET', '/api/lock'), lockSheet, changedOutside, onSync, follow };
B.letMeIn = letMeIn;
})();
