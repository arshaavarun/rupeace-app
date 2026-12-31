/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — the app lock (fingerprint or this phone's PIN, again after a few minutes away) and Settings → Security.
   Part of the link to Google, after bridge-hero.js and bridge-open.js. */
(function () {
'use strict';
const B = window.App && App.br;
if (!B) return;                                // not in the app: bridge.js showed the download page
const { DRIVE, HICON, esc, uid, wait, heroBox, pinPad, pinTwice, pinSetup, bioAvailable, bioEnrol, lockGet, lockSet, pinNew, pinOk } = B;

/** The lock: fingerprint first if it is on, the PIN otherwise. Five wrong PINs: sign in with Google again. */
let locking = null, hiddenAt = 0;
const LOCK_AFTER = 120000;
/** hold: the unlock screen stays up when it is unlocked, until the app behind it is ready (B.hold) */
function appLock(hold) {
  if (locking) return locking;
  const st = lockGet();
  if (!st) {                                                       // a family but no PIN yet on this phone
    locking = (async () => { const box = heroBox('Set a PIN'); await pinSetup(box); box.close(); })().finally(() => { locking = null; });
    return locking;
  }
  locking = new Promise(done => {
    const box = heroBox('Unlock RuPeace', true);
    const name = (B.fam && B.fam.name) || 'RuPeace';
    const open = () => { const s = lockGet(); s.fails = 0; lockSet(s); if (box.pour) box.pour(); if (hold) { box.busy(true); box.wait('Getting your month ready…'); B.hold(box); } else box.close(); done(); };
    const tryBio = async () => {
      // the phone's prompt covers the lower half: the greeting goes in the teal part above it, nothing hides below
      box.show({ hero: 'full', icon: 'rupee', name: 'RuPeace', hsub: name + '\nTouch the sensor to unlock', body: '<div class="hx-sp"></div>' });
      const r = await RPDrive.native('biometric', { title: 'Unlock RuPeace', subtitle: name });
      if (r.ok) return open();
      bioCard();                                                     // the prompt was closed: the card with the button and Use PIN
    };
    const bioView = () => tryBio();
    const bioCard = () => {
      const inn = box.show({ hero: 'tall', icon: 'rupee', name, body:
        '<p class="hx-s hx-c">Welcome back</p><button class="hx-fp" type="button" data-bio aria-label="Unlock with fingerprint">' + HICON.fp + '</button>' +
        '<p class="hx-s hx-c" style="font-size:13px">Touch the sensor</p><div class="hx-sp"></div><button class="hx-link" type="button" data-pin>Use PIN</button>' });
      inn.querySelector('[data-bio]').onclick = tryBio;
      inn.querySelector('[data-pin]').onclick = () => ask();
    };
    const ask = async err => {                                      // err: why it asks again (a wrong PIN), kept on the new pad
      const pin = await pinPad(box, { title: 'Enter your PIN', sub: esc(name), icon: 'rupee', err, extra: st.bio ? '<button class="hx-link" type="button" data-usebio>Use fingerprint</button>' : '' });
      const s = lockGet();
      if (await pinOk(pin, s)) return open();
      s.fails = (s.fails || 0) + 1; lockSet(s);
      if (s.fails >= 5) {                                          // too many: prove it is you with Google again
        lockSet(null); box.close();
        try { await RPDrive.signOut(); } catch (e) { /* ignore */ }
        await B.driveSignIn(true);
        done(); return;
      }
      const m = 'Wrong PIN. ' + (5 - s.fails) + (5 - s.fails === 1 ? ' try left.' : ' tries left.');
      box.pinReset(m);
      await wait(700);
      ask(m);
    };
    box.addEventListener('click', e => { if (e.target.closest('[data-usebio]')) bioView(); });
    if (st.bio) bioView(); else ask();
  }).finally(() => { locking = null; hiddenAt = 0; });
  return locking;
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') hiddenAt = Date.now(); });
/* Settings → Security (core/phone-settings.js S.security) */
App.security = DRIVE ? {
  state: () => ({ bio: !!(lockGet() || {}).bio, bioAvailable: bioAvailable() }),
  lockNow: () => appLock(),
  setBio: async on => {
    const st = lockGet(); if (!st) return false;
    if (on) { const r = await bioEnrol(); if (!r.ok) return false; }
    st.bio = !!on; lockSet(st); return true;
  },
  /** asks for this phone's PIN before something only its owner may open (Give Gold): true once it is right */
  askPin: async (title, sub) => {
    if (!lockGet()) return false;
    const box = heroBox(title); let again = '';
    try {
      for (let tries = 0; ; tries++) {
        const cur = await pinPad(box, { title: 'Your PIN', sub, back: 'Cancel', err: again }); again = '';
        if (cur === null) return false;
        if (await pinOk(cur, lockGet())) return true;
        if (tries >= 4) { App.toast('Too many tries. Try again later.', true); return false; }
        again = 'That isn’t your PIN. Try again.';
        box.pinReset(again);
        await wait(900);
      }
    } finally { box.close(); }
  },
  changePin: async () => {
    const st = lockGet(); if (!st) return false;
    const box = heroBox('Change PIN');
    let again = '';                                                  // why it asks again, kept on the next pad
    try {
      for (let tries = 0; ; tries++) {                               // the current PIN first
        const cur = await pinPad(box, { title: 'Current PIN', hint: 'To change it, type the PIN you use now.', back: 'Cancel', err: again }); again = '';
        if (cur === null) { box.close(); return false; }
        if (await pinOk(cur, lockGet())) break;
        if (tries >= 4) { box.close(); App.toast('Too many tries. Try again later.', true); return false; }
        again = 'That isn’t your PIN. Try again.';
        box.pinReset(again);
        await wait(900);
      }
      const a = await pinTwice(box, { title: 'New PIN', hint: '4 to 6 digits, for this phone only.', back: 'Cancel' }, 'Type the new PIN again.', 1000);
      if (a === null) { box.close(); return false; }
      const s2 = lockGet(); Object.assign(s2, await pinNew(a)); s2.fails = 0; lockSet(s2);
      box.close(); return true;
    } catch (e) { box.close(); return false; }
  },
} : null;
// only once this phone has a PIN and sign-in is over: someone who stepped away while creating their PIN came back to
// a second "Create a PIN" under the first, and had to do it all twice
const lockDue = () => !!(DRIVE && B.fam && lockGet() && !(B.inSignIn && B.inSignIn()) && hiddenAt && Date.now() - hiddenAt > LOCK_AFTER);
window.RuPeaceResume = () => { if (lockDue()) appLock(); };
/** fn once the app is unlocked: now, or after the lock that is up (or due: a notification tapped after a while opens
 *  RuPeace before Android says it is back) has gone */
App.whenUnlocked = (fn, opens, under) => {       // opens: something the person tapped is to open, so the opening does not land on Home first
  const p = locking || (lockDue() ? appLock() : null), up = B.opening && B.opening();
  let ran = false, more = null;                  // under: fn draws a page while the opening still covers it; what it hands back waits until that has gone
  const run = () => { if (!ran) { ran = true; more = fn(); } return more; }, all = () => { const m = run(); if (under && typeof m === 'function') m(); };
  if (!p && !up) return all();
  if (opens && up) B.hurry();
  if (under && up && B.under) B.under(run);
  Promise.resolve(p).then(() => (B.opened ? B.opened() : null)).then(() => setTimeout(all, up ? 0 : 260));
};

B.appLock = appLock;
})();
