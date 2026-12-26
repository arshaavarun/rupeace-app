/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — the family code (Dec 2026): 12 letters and digits in fours, like K7QM-3XTP-9WDA, that a family sends to RuPeace
   when it asks for help. It is worked out on the phone from the family file's Drive id (one way: the id can't be worked
   back from it), so every phone of the family shows the same one and nobody keeps a list of them. It opens nothing: the
   long code that lets someone join the family is the "join code" (google/client/bridge-family.js).
   A family whose data is only on the phone has no family file yet, and so no code. Switch: 'famcode' in features.js.
     App.famCode.get()     the code, or '' (none yet, or not worked out yet)
     App.famCode.ready()   the same, once it is worked out
     App.famCode.of(id)    the code of a family file id
     App.famCode.card()    the card on the Family page; App.famCode.tap(e) handles its two buttons */
(function () {
'use strict';
const App = window.App;
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';                  // 32 letters: no O or 0, no I or 1
const known = {};                                               // file id -> code
const on = () => !App.features || App.features.on('famcode');
const id = () => (on() && App.family && App.family.code) || '';

/** the first 60 bits of the SHA-256, 5 bits a letter (google/test/family_code.js holds the same sum) */
async function of(file) {
  if (!file) return '';
  if (known[file]) return known[file];
  const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('rupeace-family:' + file)));
  let bits = 0, n = 0, out = '';
  for (let i = 0; out.length < 12; i++) {
    bits = (bits << 8) | b[i]; n += 8;
    while (n >= 5 && out.length < 12) { n -= 5; out += ABC[(bits >> n) & 31]; }
    bits &= (1 << n) - 1;
  }
  return (known[file] = out.slice(0, 4) + '-' + out.slice(4, 8) + '-' + out.slice(8));
}
const ready = async () => { try { return await of(id()); } catch (e) { return ''; } };
const get = () => known[id()] || '';

const card = () => get() ? '<div class="ph-card fc-card"><span class="fc-cap">Family code</span><b class="fc-code">' + App.esc(get()) + '</b>' +
  '<p>Send this to RuPeace if asked. It doesn’t show who you are.</p>' +
  '<div class="sh-two"><button type="button" class="btn" data-fc-copy>' + App.shareIcons.copy + '<span>Copy</span></button>' +
  '<button type="button" class="btn primary" data-fc-share>' + App.shareIcons.share + '<span>Share</span></button></div></div>' : '';
function tap(e) {
  if (e.target.closest('[data-fc-copy]')) { App.copyText(get()).then(ok => App.toast(ok ? 'Family code copied' : 'Could not copy.', !ok)); return true; }
  if (e.target.closest('[data-fc-share]')) { App.share('RuPeace family code: ' + get(), 'RuPeace family code'); return true; }
  return false;
}
App.famCode = { of, ready, get, card, tap };
(function warm(n) { if (id()) ready(); else if (n) setTimeout(() => warm(n - 1), 3000); })(20);   // worked out before anything needs it
})();
