/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — the PIN screen of the web way (a phone without Google sign-in, and the test server on this computer):
   PIN sign-in, first PIN with the setup code. Part of the link to Google, after bridge.js. */
(function () {
'use strict';
const B = window.App && App.br;
if (!B) return;                                // not in the app: bridge.js showed the download page
const { DRIVE, saveToken, savePerson, call } = B;

/* ---------- lock screen ---------- */
const CSS = '<style id="rpLockCss">' +
  '.rp-lock{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:24px 16px;overflow:auto;background:var(--page-bg,#0e1012);color:var(--ink);font-family:var(--font,inherit)}' +
  '.rp-card{width:100%;max-width:360px;background:var(--surface);border:1px solid var(--border);border-radius:24px;padding:28px 22px 22px;box-shadow:var(--shadow-lg);text-align:center}' +
  '.rp-logo{width:64px;height:64px;border-radius:20px;margin:0 auto 14px;display:grid;place-items:center;font-size:30px;font-weight:800;color:#fff;background:var(--hero);box-shadow:var(--hero-shadow)}' +
  '.rp-card h1{font-size:22px;margin:0 0 4px}.rp-card .rp-sub{color:var(--muted);font-size:14px;margin:0 0 18px}' +
  '.rp-card form{display:grid;gap:10px;text-align:left}.rp-card label{font-size:12px;font-weight:650;color:var(--muted)}' +
  '.rp-card input{width:100%;box-sizing:border-box;height:48px;border-radius:14px;border:1px solid var(--border);background:var(--surface-2);color:var(--ink);font:inherit;font-size:17px;padding:0 14px}' +
  '.rp-card input.rp-pin{text-align:center;font-size:26px;letter-spacing:.45em;padding-left:.45em}' +
  '.rp-card input:focus{outline:2px solid var(--accent);outline-offset:1px}' +
  '.rp-go{height:50px;border:0;border-radius:14px;background:var(--btn-grad,var(--accent));color:#fff;font:inherit;font-size:16px;font-weight:700;cursor:pointer;margin-top:6px}' +
  '.rp-go:disabled{opacity:.6;cursor:progress}' +
  '.rp-err{min-height:20px;margin:2px 0 0;color:var(--bad);font-size:13.5px;text-align:center}' +
  '.rp-link{border:1px solid var(--chip-line,#888);border-radius:12px;background:none;color:var(--accent-fg,var(--accent));font:inherit;font-size:13.5px;font-weight:600;cursor:pointer;padding:10px 16px;margin-top:10px}' +
  '.rp-card > .rp-go{display:block;width:100%}.rp-card > .rp-link{display:block;margin:4px auto 0}' +
  '.rp-note{color:var(--muted);font-size:12.5px;line-height:1.45;margin:0}' +
  '.rp-bk{display:grid;gap:8px;text-align:left;margin-bottom:4px;max-height:46vh;overflow:auto}' +
  '.rp-bkrow{display:flex;align-items:center;gap:12px;width:100%;min-height:56px;padding:8px 12px;border-radius:14px;border:1px solid var(--border);background:var(--surface-2);color:var(--ink);font:inherit;text-align:left;cursor:pointer}' +
  '.rp-bkrow[aria-checked="true"]{border-color:var(--accent);background:var(--accent-soft)}' +
  '.rp-r{width:20px;height:20px;border-radius:50%;border:2px solid var(--chip-line,#888);flex:none;display:grid;place-items:center}' +
  '.rp-bkrow[aria-checked="true"] .rp-r{border-color:var(--accent)}.rp-bkrow[aria-checked="true"] .rp-r::after{content:"";width:10px;height:10px;border-radius:50%;background:var(--accent)}' +
  '.rp-bt b{display:block;font-size:14.5px}.rp-bt small{display:block;font-size:12.5px;color:var(--muted)}' +
  '</style>';

let pending = null;
/** Shows the lock screen until this device is signed in. One at a time; everyone waiting shares it. */
function signIn() {
  if (DRIVE) return B.driveSignIn();
  if (pending) return pending;
  pending = new Promise(done => {
    if (!document.getElementById('rpLockCss')) document.head.insertAdjacentHTML('beforeend', CSS);
    const box = document.createElement('div');
    box.className = 'rp-lock';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Sign in to RuPeace');
    document.body.appendChild(box);
    let hasPins = true;

    const finish = res => {
      saveToken(res.token);
      savePerson(res.person && res.person.id);
      box.remove();
      pending = null;
      done(res.person);
    };
    const busy = (form, on) => form.querySelectorAll('button,input').forEach(x => { x.disabled = on; });
    const send = async (form, url, body) => {
      const err = form.querySelector('.rp-err');
      err.textContent = '';
      busy(form, true);
      try {
        const res = await call('POST', url, body);
        if (res.ok) return finish(res.data);
        err.textContent = res.error;
      } catch (e) {
        err.textContent = e.message;
      }
      busy(form, false);
      const code = form.querySelector('#rpCode');
      if (code) { code.focus(); code.select(); return; }          // setup: keep what was typed, retype the code
      const pin = form.querySelector('input.rp-pin');
      if (pin) { pin.value = ''; pin.focus(); }                   // sign-in: clear the wrong PIN
    };

    const pinView = () => {
      box.innerHTML = '<div class="rp-card"><div class="rp-logo">₹</div><h1>RuPeace</h1><p class="rp-sub">Enter your PIN</p>' +
        '<form novalidate><input class="rp-pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="current-password" aria-label="PIN" autofocus>' +
        '<button class="rp-go" type="submit">Unlock</button><p class="rp-err" role="alert"></p></form>' +
        '<button class="rp-link" type="button" data-setup>First time here, or forgot your PIN?</button></div>';
      const form = box.querySelector('form'), pin = form.querySelector('input');
      pin.addEventListener('input', () => { pin.value = pin.value.replace(/\D/g, '').slice(0, 8); });
      form.onsubmit = e => {
        e.preventDefault();
        if (!/^\d{4,8}$/.test(pin.value)) { form.querySelector('.rp-err').textContent = 'Your PIN is 4 to 8 digits.'; return; }
        send(form, '/api/auth/login', { pin: pin.value });
      };
      box.querySelector('[data-setup]').onclick = setupView;
      setTimeout(() => pin.focus(), 50);
    };

    const setupView = () => {
      box.innerHTML = '<div class="rp-card"><div class="rp-logo">₹</div><h1>' + (hasPins ? 'Set a new PIN' : 'Set up RuPeace') + '</h1>' +
        '<p class="rp-sub">You need the setup code from the RuPeace laptop.</p>' +
        '<form novalidate>' +
        '<label for="rpCode">Setup code</label><input id="rpCode" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ABCD-EFGH-JK">' +
        '<label for="rpName">Your name</label><input id="rpName" autocomplete="name" placeholder="As it appears in Family">' +
        '<label for="rpPin1">New PIN (4 to 8 digits)</label><input id="rpPin1" class="rp-pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="new-password">' +
        '<label for="rpPin2">Same PIN again</label><input id="rpPin2" class="rp-pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="new-password">' +
        '<button class="rp-go" type="submit">Save PIN and open</button><p class="rp-err" role="alert"></p>' +
        '<p class="rp-note">If your name is already in Family, this replaces your PIN. Otherwise you are added.</p></form>' +
        (hasPins ? '<button class="rp-link" type="button" data-back>Back to PIN</button>' : '') + '</div>';
      const form = box.querySelector('form'), $ = id => form.querySelector('#' + id);
      ['rpPin1', 'rpPin2'].forEach(id => $(id).addEventListener('input', () => { $(id).value = $(id).value.replace(/\D/g, '').slice(0, 8); }));
      form.onsubmit = e => {
        e.preventDefault();
        const err = form.querySelector('.rp-err');
        if (!$('rpCode').value.trim()) { err.textContent = 'Enter the setup code.'; return; }
        if (!$('rpName').value.trim()) { err.textContent = 'Type your name.'; return; }
        if (!/^\d{4,8}$/.test($('rpPin1').value)) { err.textContent = 'A PIN is 4 to 8 digits.'; return; }
        if ($('rpPin1').value !== $('rpPin2').value) { err.textContent = "The two PINs don't match."; return; }
        send(form, '/api/auth/setup', { code: $('rpCode').value, name: $('rpName').value, pin: $('rpPin1').value });
      };
      const back = box.querySelector('[data-back]');
      if (back) back.onclick = pinView;
      setTimeout(() => $('rpCode').focus(), 50);
    };

    box.innerHTML = '<div class="rp-card"><div class="rp-logo">₹</div><h1>RuPeace</h1><p class="rp-sub">Opening…</p>' +
      '<button class="rp-link" type="button" data-retry hidden>Try again now</button></div>';
    // Ask whether any PIN exists yet (first time: setup screen). If Google can't be reached (no signal, phone just
    // woke up), keep retrying here instead of guessing, so a first-time user never lands on a PIN they don't have.
    let tries = 0, timer = null;
    const check = () => {
      clearTimeout(timer);
      const sub = box.querySelector('.rp-sub'), again = box.querySelector('[data-retry]');
      if (!sub) return;                                        // already moved on to a form
      sub.textContent = tries ? 'Trying again…' : 'Opening…';
      call('GET', '/api/auth/state').then(res => {
        if (!res.ok) throw new Error(res.error || 'No answer from the server.');
        hasPins = res.data.has_pins !== false;
        if (hasPins) pinView(); else setupView();
      }).catch(e => {
        tries++;
        sub.textContent = e.message + ' Retrying in a few seconds…';
        again.hidden = false;
        again.onclick = check;
        timer = setTimeout(check, Math.min(15000, 3000 * tries));
      });
    };
    check();
  });
  return pending;
}

// Settings → PINs is drawn by core/phone-settings.js (S.pins); this marks that PINs exist in this version.
if (!DRIVE) App.settingsTab('pins', { label: 'PINs', order: 12, render(el) { el.textContent = ''; } });

B.signIn = signIn;
B.lockCss = () => { if (!document.getElementById('rpLockCss')) document.head.insertAdjacentHTML('beforeend', CSS); };
})();
