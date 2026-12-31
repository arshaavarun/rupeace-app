/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — the family from Settings in app 2.x: invites (Settings → Family) and Delete my RuPeace data.
   Part of the link to Google, after bridge.js. */
(function () {
'use strict';
const B = window.App && App.br;
if (!B) return;                                // not in the app: bridge.js showed the download page
const { DRIVE, postWeb, showSplash } = B;

/* Settings -> Family (core/phone-settings.js): the join code and letting someone's Google account in */
/* Invites (no code to copy): Drive lets their Google account into the family file, and a note with the Google script
   (google/main.js invite_: their email, scrambled, and the file's id) lets their app find the family by itself right
   after they sign in with that account. The join code (the family file's id) stays as the fallback; the short
   family code for support is another one: core/family-code.js. */
const SITE = 'https://arshaavarun.github.io/rupeace-app/';
async function inviteHash(email) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('rupeace-invite:' + String(email).trim().toLowerCase()));
  return Array.from(new Uint8Array(b)).map(x => ('0' + x.toString(16)).slice(-2)).join('');
}
const inviteNote = async (op, email) => { try { const r = await postWeb({ invite: { op, h: await inviteHash(email), f: B.fam.id } }); return !!(r && r.ok); } catch (e) { return false; } };
const joinLink = () => SITE + 'join#' + encodeURIComponent(B.fam && B.fam.name || '');
App.family = DRIVE ? {
  get code() { return B.fam ? B.fam.id : ''; },
  get name() { return B.fam ? B.fam.name : ''; },
  /** the link they open (and the QR code): the download page, saying which family invited them */
  link: joinLink,
  message: email => 'Join ' + (B.fam && B.fam.name || 'our family') + ' on RuPeace 🏠\n\n1. Get the app on Google Play (3 quick steps): ' + joinLink() +
    '\n2. Open it, tap Continue with Google and pick ' + email + '. You’ll be added to the family by yourself.',
  /** lets their Google account in and leaves the note; {noted: false} if only the Drive part worked (the code still does) */
  invite: async email => {
    const who = ((App.me && App.me()) || {}).name || '';
    await RPDrive.share(B.fam.id, email, (who ? who + ' invited you to ' : 'You’re invited to ') + (B.fam.name || 'a RuPeace family') + ' on RuPeace. Get the app at ' + SITE +
      'join , open it and choose Continue with Google with this account: you’ll be added by yourself. (If it asks for a join code: ' + B.fam.id + ')');
    return { noted: await inviteNote('put', email) };
  },
  /** a cancelled invite: their access and the note go */
  cancel: async email => { const gone = await RPDrive.unshare(B.fam.id, email).catch(() => false); await inviteNote('cancel', email); return gone; },
  /** the family moved to a new, locked file: an invite not taken yet leads there now */
  noteAgain: email => inviteNote('put', email),
  /** someone removed from Family: their access to the family file goes too */
  remove: email => RPDrive.unshare(B.fam.id, email).catch(() => false),
} : null;
App.familyEmail = () => (B.fam && B.fam.email) || '';
/* Account → Delete my RuPeace data (core/phone-settings.js): the owner's family file goes to the Drive bin (and the
   backups folder, if asked); someone who joined leaves the family. Google access is revoked and the phone starts over. */
App.deleteMyData = DRIVE ? async withBackups => {
  if (!B.fam) throw new Error('Sign in first.');
  if (B.local && B.local.status().pending) { try { await B.local.sync(); } catch (e) { /* going anyway */ } }
  B.resetting = true;
  let r;
  try { r = B.fam.id ? await RPDrive.deleteMine(B.fam.id, !!withBackups) : { owner: true }; } catch (e) { B.resetting = false; throw e; }   // phone-only: nothing in Drive
  showSplash('Deleting…');
  if (B.local) await B.local.clear();
  try { const A = window.RuPeaceAndroid; if (A && A.forgetPhone) A.forgetPhone(); } catch (e) { /* app 2.6.1 and older: uninstall clears it */ }
  try { await RPDrive.signOut(); } catch (e) { /* ignore */ }
  try { localStorage.clear(); sessionStorage.clear(); } catch (e) { /* ignore */ }
  location.replace(location.pathname);
  return r;
} : null;
})();
