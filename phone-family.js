/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* Family (who is in it, invites), PINs (the old sign-in), and Account (the photo top right): who you are, sync,
   this phone, the app, and Security (PIN and fingerprint for this phone). Screens of #/settings and #/account. */
(function () {
'use strict';
const App = window.App;
const esc = App.esc;
const { F, HUB, I, RELATIONS, S, cap, editSheet, hiddenBox, href, isMe, listCard, okMail, openSetup, qp,
  plusBtn, row, setup, tagOf, top } = App.ps;

/* ---------- Family ---------- */
const waiting = p => !!(p && p.invited && !p.joined && p.email && p.active !== 0);
/** lets them in (Drive + the note), marks the person invited (adding them if they are not in Family yet) */
async function inviteOne({ email, name, relation, id }) {
  const r = await App.family.invite(email);
  const ppl = (App.opt && App.opt.people) || [], low = s => String(s || '').trim().toLowerCase(), now = new Date().toISOString();
  const p = ppl.find(x => low(x.email) === low(email)) || (id != null ? ppl.find(x => x.id === id) : null) || ppl.find(x => !x.email && name && low(x.name) === low(name));
  if (p) await setup.put('people', p.id, Object.assign({ email, invited: now, active: 1 }, relation && !p.relation ? { relation } : {}));
  else await setup.add('people', { name: name || email.split('@')[0], relation: relation || 'Other', email, earns: 0, active: 1, invited: now });
  return r;
}
/* Invite to your family (approved: A): name, Gmail, who they are; then the share menu, a QR code or the link */
App.inviteSheet = (pre = {}) => {
  if (!App.family) { location.hash = href('family'); return; }
  let rel = pre.relation && pre.relation !== 'Self' ? pre.relation : 'Spouse', doneFor = '';
  const d = App.bsheet({ title: 'Invite to your family', cls: 'qa pss-sheet sh-sheet', focus: pre.email ? false : undefined, body:
    // as on New person: who they are in a bar at the top, then a line for each thing to type
    '<div class="pss-ff"><div class="pss-f"><div class="tseg pss-seg" role="radiogroup" aria-label="They are">' + RELATIONS.filter(r => r !== 'Self').map(r =>
      '<button type="button" role="radio" data-rel="' + esc(r) + '" aria-checked="' + (r === rel) + '">' + esc(r) + '</button>').join('') + '</div></div>' +
    '<div class="pss-f pss-row"><label class="pss-rl" for="iv_name">Their name</label><input type="text" id="iv_name" maxlength="40" autocomplete="off" placeholder="Name" value="' + esc(pre.name || '') + '"' + (pre.email || pre.name ? '' : ' autofocus') + '></div>' +
    '<div class="pss-f pss-row"><span class="hi-lw"><label class="pss-rl" for="iv_mail">Google account</label>' + App.hintBtn('Google account') + '</span><input type="email" id="iv_mail" inputmode="email" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="name@gmail.com" value="' + esc(pre.email || '') + '"' + (pre.name && !pre.email ? ' autofocus' : '') + '><div class="hint hi-src">They install RuPeace, sign in with this Google account, and they’re in. No code to copy.</div></div></div>' +
    '<div class="qa-err" role="alert" data-err></div>' +
    '<button type="button" class="btn primary sh-wide" data-iv-go>' + App.shareIcons.share + '<span>Send invite</span></button>' +
    '<div class="sh-two"><button type="button" class="btn" data-iv-qr>' + App.shareIcons.qr + '<span>Show QR code</span></button>' +
      '<button type="button" class="btn" data-iv-copy>' + App.shareIcons.copy + '<span>Copy invite link</span></button></div>' +
    '<button type="button" class="sh-link" data-iv-app>Just want to share the app? Share RuPeace →</button>' });
  const err = d.querySelector('[data-err]'), btns = () => d.querySelectorAll('[data-iv-go],[data-iv-qr],[data-iv-copy]');
  d.querySelectorAll('[data-rel]').forEach(b => { b.onclick = () => { rel = b.dataset.rel; d.querySelectorAll('[data-rel]').forEach(x => x.setAttribute('aria-checked', String(x === b))); }; });
  App.hintWire(d); App.fitMail(d); d.querySelector('#iv_mail').addEventListener('input', () => App.fitMail(d));
  const ready = async () => {
    const name = d.querySelector('#iv_name').value.trim(), email = d.querySelector('#iv_mail').value.trim().toLowerCase();
    if (!name) { err.textContent = 'Type their name'; return null; }
    if (!okMail(email)) { err.textContent = 'Type the Google email address they’ll sign in with'; return null; }
    if (doneFor === email) return email;
    err.textContent = ''; btns().forEach(b => { b.disabled = true; });
    try {
      const r = await inviteOne({ email, name, relation: rel, id: pre.id });
      doneFor = email; App.refresh();
      if (!r.noted) App.toast('Invited. If their app asks for a join code, it’s in Family.');
      return email;
    } catch (ex) { err.textContent = ex.message; return null; }
    finally { btns().forEach(b => { b.disabled = false; }); }
  };
  d.querySelector('[data-iv-go]').onclick = async () => { const em = await ready(); if (!em) return; d.close2(); App.share(App.family.message(em), 'Join our family on RuPeace'); };
  d.querySelector('[data-iv-copy]').onclick = async () => { const em = await ready(); if (!em) return; const ok = await App.copyText(App.family.message(em)); App.toast(ok ? 'Invite copied. Paste it anywhere.' : 'Could not copy.', !ok); };
  d.querySelector('[data-iv-qr]').onclick = async () => {
    const em = await ready(); if (!em) return;
    d.close2();
    App.qrSheet({ title: 'Scan to join ' + (App.family.name || 'the family'), sub: 'Then sign in with <b>' + esc(em) + '</b>. They’re added by themselves.', link: App.family.link(),
      foot: 'Invite for ' + em + ' · expires in 14 days', alt: { label: 'Send it instead', run: () => App.share(App.family.message(em), 'Join our family on RuPeace') } });
  };
  d.querySelector('[data-iv-app]').onclick = () => { d.close2(); App.shareApp(); };
  return d;
};
/* invites need the family file in Google Drive: a phone-only family (google/client/bridge-store.js) has none yet */
const famOn = () => !!(App.family && App.family.code);
/* who is where (owner's pick B, 26 Dec 2026). Uses RuPeace: you, whoever started the family (its Self), whoever joined, and
   whoever's own phone saved their Google picture (people who joined before RuPeace noted it) */
const placeOf = p => (isMe(p) ? 'on' : famOn() && waiting(p) ? 'wait' : p.joined || p.photo || p.relation === 'Self' ? 'on' : 'off');
const invitedAgo = iso => { const t = Date.parse(iso); return isNaN(t) || !App.backup ? 'Invited' : 'Invited ' + App.backup.agoOf(t); };
const codeRow = (name, about, code, btns) => '<div class="fm-code hi-f"><div class="hint hi-src">' + about + '</div><span class="t"><span class="l">' + name + App.hintBtn(name) + '</span>' + (code ? '<b class="c">' + esc(code) + '</b>' : '') + '</span>' +
  btns.map(([attr, ic, say]) => '<button type="button" class="fm-rb" ' + attr + ' aria-label="' + say + '">' + App.shareIcons[ic] + '</button>').join('') + '</div>';
/* the family code (core/family-code.js) is for RuPeace's support; the join code is the way in when an invite isn't found */
const codes = () => { const fc = App.famCode ? App.famCode.get() : '';
  return '<div class="ph-card ph-list">' + (fc ? codeRow('Family code', 'Send this to RuPeace if asked. It doesn’t show who you are.', fc, [['data-fc-copy', 'copy', 'Copy the family code'], ['data-fc-share', 'share', 'Share the family code']]) : '') +
    codeRow('Join code', 'If their app doesn’t find the invite (say they signed in with a different Google account), they can tap Join in and paste this. Invite their Google account first.', '', [['data-copy', 'copy', 'Copy the join code']]) + '</div>'; };
const about = p => [p.relation, p.earns ? 'Earns' : ''].filter(Boolean).join(' · ');
const rowOf = p => { const w = p.active !== 0 && placeOf(p) === 'wait';
    return row({ attrs: 'data-id="' + p.id + '"' + (w ? ' data-w' : ''), av: p.name, avId: p.id, title: p.name + (isMe(p) ? ' (you)' : ''), sub: about(p), off: p.active === 0,
      tag: w ? '<span class="fm-tag">' + esc(invitedAgo(p.invited)) + '</span>' : '' }) +
      (w ? '<div class="fm-two"><button type="button" class="btn" data-cancel="' + p.id + '">Cancel invite</button><button type="button" class="btn" data-again="' + p.id + '">Send again</button></div>' : ''); };
S.family = async el => {
  const { rows } = await App.api.get('/api/setup/people'), later = qp('su');   // while setting up, inviting is a step of its own (core/phone-invite-step.js)
  if (App.famCode) await App.famCode.ready();
  const act = rows.filter(p => p.active !== 0), hid = rows.filter(p => p.active === 0);
  const group = (k, t) => { const l = act.filter(p => placeOf(p) === k); return l.length ? cap(t) + listCard(l.map(rowOf)) : ''; };
  el.innerHTML = top('Family', '#/account', plusBtn('a person'), 'Everyone who earns or spends. They are the “Paid by” and “Paid for” on each entry.') +
    (act.length ? group('on', 'Use RuPeace') + group('wait', 'Waiting to join') + group('off', 'Without the app') : '<div class="ph-card ph-empty">Add yourself first, then the rest of the family.</div>') + hiddenBox(hid.map(rowOf), 'person') +
    (later ? '' : famOn() ? '<button type="button" class="btn su-add fm-invite" data-invite>' + App.shareIcons.share + '<span>Invite to the family</span></button>' + codes()
      : App.family ? '<div class="ph-card ph-list"><div class="fm-code"><span class="t"><span class="l dim">Invite to the family</span><small>Opens once your data is in Google Drive</small></span></div></div>' : '');
  taps(el, rows);
};
/* what a tap on a person does: their form, Send again, Cancel invite (the invite step of the setup uses the same) */
const taps = (el, rows) => {
  App.hintWire(el);
  /* your own row has no hiding or deleting (leaving a family is Account › Delete my RuPeace data); a row already hidden can come back */
  const formOf = p => { const l = F.people().filter(f => f.key !== 'active' || !isMe(p) || p.active === 0);
    return App.ringForm && App.features.on('personform') ? App.ringForm.fields('people', l) : l; };
  const open = p => openSetup({ table: 'people', what: 'person', row: p, fields: formOf(p), noDel: isMe(p), name: x => x.name, defaults: () => ({ _inv: 1 }),
    prep: b => {   // the account this phone is signed in with is how RuPeace knows who you are
      if (p && isMe(p) && famOn() && okMail(p.email) && String(b.email || '').trim().toLowerCase() !== String(p.email).trim().toLowerCase()) throw new Error('You’re signed in with ' + p.email + ', so it can’t change here');
      return b;
    },
    delMessage: (p ? p.name : '') + ' is removed from Family.' + (p && p.email && famOn() ? ' Their access to the family file in Google Drive is removed too.' : '') + ' Old entries still show ' + (p ? p.name : '') + '.',
    after: async (saved, isNew, b) => {
      if (!(b && b._inv && famOn() && okMail(b.email))) return null;
      const email = String(b.email).trim().toLowerCase();
      try { await inviteOne({ email, name: b.name, relation: b.relation, id: saved && saved.id }); }
      catch (ex) {   // the person is saved; only the invite failed, so the form closes (trying again would say the name exists)
        setTimeout(() => App.toast(b.name + ' is in Family, but the invite didn’t go. ' + ex.message, true), 400);
        return null;
      }
      setTimeout(() => App.share(App.family.message(email), 'Join our family on RuPeace'), 260);
      return isNew ? 'Added · invite ready to send' : 'Saved · invite ready to send';
    },
    afterDel: () => { if (p && p.email && famOn() && !isMe(p)) App.family.remove(p.email).then(gone => { if (gone) App.toast('Their access to the family file was removed'); }); } });
  el.addEventListener('click', async e => {
    if (App.famCode && App.famCode.tap(e)) return;
    if (e.target.closest('[data-copy]')) { const ok = await App.copyText(App.family.code); App.toast(ok ? 'Join code copied' : 'Could not copy.', !ok); return; }
    if (e.target.closest('[data-invite]')) return App.inviteSheet();
    const ag = e.target.closest('[data-again]'), cn = e.target.closest('[data-cancel]');
    if (ag || cn) {
      const p = rows.find(x => String(x.id) === (ag || cn).dataset[ag ? 'again' : 'cancel']); if (!p) return;
      const b = ag || cn; b.disabled = true;
      try {
        if (ag) { await inviteOne({ email: p.email, name: p.name, id: p.id }); App.share(App.family.message(p.email), 'Join our family on RuPeace'); App.refresh(); }
        else if (await App.confirm(p.name + ' won’t be able to open the family any more. They stay in Family, so their entries keep their name.', { okLabel: 'Cancel invite', cancelLabel: 'Keep it', danger: true, title: 'Cancel the invite?' })) {
          await App.family.cancel(p.email); await setup.put('people', p.id, { invited: '' }); App.toast('Invite cancelled'); App.refresh();
        }
      } catch (ex) { App.fail(ex); }
      b.disabled = false;
      return;
    }
    if (e.target.closest('[data-new]')) return open(null);
    const b = e.target.closest('[data-id]'); if (b) open(rows.find(x => String(x.id) === b.dataset.id));
  });
};
App.ps.fam = { on: famOn, placeOf, about, rowOf, taps };

/* ---------- PINs (Google version: only when the PINs settings tab exists) ---------- */
S.pins = async el => {
  if (!App.settingsTabs.find(t => t.id === 'pins')) { el.innerHTML = top('PINs', '#/account') + '<div class="ph-card ph-empty">PINs are only used in the Google version.</div>'; return; }
  const d = await App.api.get('/api/auth/pins');
  const people = d.people.filter(p => p.active !== 0 || p.has_pin);
  el.innerHTML = top('PINs', '#/account') +
    '<p class="pss-lead">Each person signs in on their phone with their own PIN (4 to 8 digits, all different). Forgot one? Use "First time here, or forgot your PIN?" on the sign-in screen with the setup code.</p>' +
    (people.length ? listCard(people.map(p => row({ attrs: 'data-id="' + p.id + '"', av: p.name, avId: p.id, title: p.name + (p.id === d.me ? ' (you)' : ''), sub: p.has_pin ? 'Tap to change the PIN' : 'Tap to set a PIN', tag: tagOf(p.has_pin ? 'PIN set' : 'No PIN', p.has_pin ? 'good' : '') })))
      : '<div class="ph-card ph-empty">Add people in Family first.</div>') +
    '<div class="pss-actions">' + (App.signOut ? '<button type="button" class="btn" data-signout>Sign out of this device</button>' : '') + '</div>';
  el.addEventListener('click', e => {
    if (e.target.closest('[data-signout]')) return App.signOut();
    const b = e.target.closest('[data-id]'); if (!b) return;
    const p = people.find(x => String(x.id) === b.dataset.id);
    editSheet({ title: (p.has_pin ? 'Change PIN · ' : 'Set PIN · ') + p.name, isNew: true,
      fields: [{ key: 'pin', label: 'New PIN', type: 'pin', required: true, autofocus: true, maxlength: 8, placeholder: '4 to 8 digits', hint: '4 to 8 digits, different from everyone else’s.' }],
      save: async b2 => { if (!/^\d{4,8}$/.test(String(b2.pin))) throw new Error('A PIN is 4 to 8 digits'); await App.api.put('/api/auth/pins/' + p.id, { pin: String(b2.pin) }); return 'PIN saved for ' + p.name; },
      del: p.has_pin && p.id !== d.me ? { title: 'Remove ' + p.name + '’s PIN?', message: 'They are signed out on every device until a new PIN is set.', run: async () => { await App.api.del('/api/auth/pins/' + p.id); return 'PIN removed'; } } : null,
      delLabel: 'Remove' });
    const sv = document.querySelector('dialog.pss-sheet [data-save]'); if (sv) sv.textContent = 'Save PIN';
  });
};

/* ================= Account (the photo top right opens it): who you are, sync, family, this phone, the app ================= */
const ACI = {
  sync: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.6-4.5L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.6 4.5L20 16"/><path d="M20 20v-4h-4"/></svg>',
  invite: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="8" r="4"/><path d="M3 20a7 7 0 0 1 12-4.9"/><path d="M19 14v6M16 17h6"/></svg>',
  dark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
  light: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  auto: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M11 18h2"/></svg>',
  share: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>',
};
const THEME_NAME = { light: 'Light', dark: 'Dark', auto: 'Follow phone' };
const THEME_NEXT = { light: 'dark', dark: 'auto', auto: 'light' };
const themeLabel = k => 'Theme: ' + THEME_NAME[k] + '. Tap to change';
App.phonePage('account', {
  title: 'Account',
  async render(el) {
    const me = App.me() || {}, pr = App.profile || {}, fam = App.family;
    const name = pr.name || me.name || 'You', email = (fam && App.familyEmail ? App.familyEmail() : '') || (App.opt && App.opt.me && App.opt.me.email) || me.email || '';
    const pic = pr.photo ? '<img src="' + esc(pr.photo) + '" alt="" referrerpolicy="no-referrer" data-gone>' : '';
    const syncOn = !!(App.syncUI && App.syncUI.on && App.syncUI.on());
    /* Family, This phone and App: a round for each page (owner's pick B, 27 Dec 2026), the same ones as Help's; no line under any of them */
    const round = (tag, ic, hue, t) => '<' + tag + '><span class="hh-o" style="--h:' + hue + ';--ic:' + hue + '">' + ic + '</span>' + esc(t) + '</' + tag.split(' ')[0] + '>';
    const to = (q, ic, hue, t) => round('a href="' + HUB + '?s=' + q + '"', App.ico(ic), hue, t);
    const group = (t, list) => cap(t) + '<div class="ph-card hh-row ac-row">' + list.filter(Boolean).join('') + '</div>';
    el.className = 'ph pss pss-account';
    el.innerHTML = '<div class="ph-top"><div class="pss-tl"><button type="button" class="ph-ib" data-acc-back aria-label="Back">' + I.left + '</button><div class="ph-title">Account</div></div>' +
      '<button type="button" class="ac-theme" data-ac-theme aria-label="' + themeLabel(App.themePref()) + '">' + ACI[App.themePref()] + '</button></div>' +
      '<section class="ac-prof"><span class="ac-av">' + pic + '<span>' + esc(name.trim().charAt(0).toUpperCase()) + '</span></span><span class="ac-who"><b>' + esc(name) + '</b>' +
        (email ? '<span>' + esc(email) + '</span>' : '') + (fam && fam.name ? '<span>' + esc(fam.name) + '</span>' : '') + (syncOn ? App.syncUI.line() : '') + '</span></section>' +
      /* round actions (approved): Sync now, Invite family, Share app; the theme is the one button on the title line */
      '<div class="ac-acts">' +
        (syncOn ? '<button type="button" class="ac-act" data-sync-act="retry" data-sync-round><i>' + ACI.sync + '</i>Sync now</button>' : '') +
        (fam ? '<button type="button" class="ac-act" data-ac-invite><i>' + ACI.invite + '</i>Invite family</button>' : '<a class="ac-act" href="' + HUB + '?s=family"><i>' + ACI.invite + '</i>Family</a>') +
        '<button type="button" class="ac-act" data-ac-share><i>' + ACI.share + '</i>Share app</button>' +
      '</div>' +
      (App.support && App.features.on('support') ? cap('Support') + App.support.row(I.right) : '') +
      group('Family', [to('family', 'family', '#c77aa8', 'Family'), to('accounts', 'card', '#7466d4', 'Accounts and cards'), to('categories', 'tag', '#e0a24f', 'Categories and budgets')]) +
      group('This phone', [to('security', 'lock', '#4e9fd1', 'Security'), to('backup', 'save', '#6a8fe0', 'Backup and reset'),
        App.notify && App.notify.able() ? to('notify', 'bell', '#f2b04f', 'Notifications') : '',
        App.alerts && App.alerts.here() ? round('a href="' + HUB + '?s=alerts"', App.alerts.icon(), '#2dd4bf', 'Transaction alerts') : App.sms && App.sms.available() ? round('button type="button" data-sms-set', App.sms.icon(), '#2dd4bf', 'Bank messages') : '']) +
      group('App', [to('help', 'target', '#3aaea3', 'Help'), App.applog ? to('applog', 'scroll', '#e08a5a', 'App log') : '',
        App.pics ? round('button type="button" data-ac-credits', App.ico('heart'), '#c77aa8', 'Credits') : '']) +
      (App.signOut ? '<button type="button" class="btn ac-out" data-signout>Sign out</button>' : '') +
      (App.deleteMyData ? '<button type="button" class="ac-del" data-delmine>Delete my RuPeace data</button>' : '');
    el.addEventListener('click', e => {
      if (e.target.closest('[data-acc-back]')) return App.goBack();
      if (e.target.closest('[data-su-open]')) return App.support.open();
      if (e.target.closest('[data-signout]')) App.signOut();
      if (e.target.closest('[data-delmine]')) return deleteMine();
      if (e.target.closest('[data-ac-credits]')) return App.bsheet({ title: 'Credits', cls: 'qa pss-sheet', focus: false, body: '<div class="ac-credits">' + App.pics.credit().map(t => '<p>' + esc(t) + '</p>').join('') + '</div>' });   // core/cat-pics.js: each picture set's own notice
      if (e.target.closest('[data-sms-set]')) return App.sms.settings();
      if (e.target.closest('[data-ac-invite]')) return App.inviteSheet();
      if (e.target.closest('[data-ac-share]')) return App.shareApp();
      const tb = e.target.closest('[data-ac-theme]');
      if (tb) {                                                     // one tap, the next look: light -> dark -> follow the phone
        const k = THEME_NEXT[App.themePref()] || 'light';
        App.setTheme(k);
        tb.innerHTML = ACI[k]; tb.setAttribute('aria-label', themeLabel(k));
        tb.classList.remove('spin'); void tb.offsetWidth; tb.classList.add('spin');
        App.toast('Theme: ' + THEME_NAME[k]);
      }
    });
    if (syncOn) App.syncUI.paint();
  },
});

/* Delete my RuPeace data: type DELETE, then the family file goes (or, for someone who joined, they leave it) */
function deleteMine() {
  const d = App.bsheet({ title: 'Delete my RuPeace data', cls: 'qa pss-sheet', focus: false, body:
    '<div class="pss-warn"><b>If you started this family,</b> its file goes to the bin in your Google Drive, so everyone in the family loses it. ' +
      '<b>If you joined,</b> you leave the family; their data stays with them.</div>' +
    '<p class="pss-lead" style="margin:0">RuPeace is then signed out and its access to your Google account is removed. Things in the Drive bin are deleted for good after 30 days.</p>' +
    '<label class="pss-chk"><input type="checkbox" data-delbk> Also delete my backups (the "RuPeace backups" folder)</label>' +
    '<div class="pss-ff"><div class="pss-f pss-row"><label class="pss-rl" for="pss_del">Type DELETE to confirm</label><input type="text" id="pss_del" autocomplete="off" autocapitalize="characters" placeholder="DELETE" data-del></div></div>' +
    '<div class="qa-err" role="alert" data-err></div>' +
    '<div class="qa-foot"><button type="button" class="btn" data-bs-close>Cancel</button><button type="button" class="btn danger" data-go>Delete</button></div>' });
  const inp = d.querySelector('[data-del]'), err = d.querySelector('[data-err]'), go = d.querySelector('[data-go]');
  go.onclick = async () => {
    if (inp.value.trim().toUpperCase() !== 'DELETE') { err.textContent = 'Type DELETE to confirm'; inp.focus(); return; }
    go.disabled = true; go.textContent = 'Deleting…'; err.textContent = '';
    try { await App.deleteMyData(d.querySelector('[data-delbk]').checked); }
    catch (ex) { err.textContent = ex.message; go.disabled = false; go.textContent = 'Delete'; }
  };
}

/* ---------- Security: PIN and fingerprint for this phone (app 2.0), or the PINs page (the old sign-in); the family data
   lock (app 2.6, App.dataLock: google/client/bridge-datalock.js) and 2-step verification for the Google account ---------- */
const TWO_STEP = 'https://myaccount.google.com/signinoptions/twosv';
const fmtDay = s => { const d = new Date(s); return isNaN(d) ? '' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }); };
/* what the lock does, as a picture (owner's pick A1, 26 Dec 2026): the family file in Google Drive on the left, RuPeace on a phone on the right,
   the padlock between them. Locked: the file is scrambled, the phone reads as always. Not locked: both read the same. Made-up entries, never the family's own */
const PLAIN = [['Milk', '₹60'], ['Fuel', '₹900'], ['Rent', '₹9,500'], ['Eggs', '₹84']], SCRAMBLED = [['x7Kq', '9fTw2'], ['Zm4v', 'q8R0e'], ['b2Lp', 'Yc6Ns'], ['G5ta', 'k3Vu7']];
function lockPic(on) {
  const t = (x, y, s, cls, end) => '<text class="' + cls + '" x="' + x + '" y="' + y + '"' + (end ? ' text-anchor="end"' : '') + '>' + s + '</text>', cls = on ? 'sx' : 'wd';
  return '<svg class="sl-pic" viewBox="0 0 320 134" aria-hidden="true"><path class="way" d="M130 67h8M184 67h13"/>' +
    '<rect class="pap" x="18" y="9" width="108" height="114" rx="9"/><path class="hd" d="M18 22v-4a9 9 0 0 1 9-9h90a9 9 0 0 1 9 9v4z"/>' +
    (on ? SCRAMBLED : PLAIN).map((r, i) => (i ? '<path class="gr" d="M18 ' + (24 + i * 24) + 'h108"/>' : '') + t(27, 42 + i * 24, r[0], cls) + t(117, 42 + i * 24, r[1], cls, true)).join('') +
    '<rect class="mob" x="202" y="4" width="92" height="126" rx="15"/><rect class="ear" x="237" y="12" width="22" height="4" rx="2"/>' +
    PLAIN.map((r, i) => (i ? '<path class="gr" d="M212 ' + (23.5 + i * 25) + 'h72"/>' : '') + t(212, 40 + i * 25, r[0], 'wd') + t(284, 40 + i * 25, r[1], 'wd', true)).join('') +
    '<circle class="kc" cx="160" cy="67" r="16"/><g class="kl" transform="translate(149.200 55.800) scale(.9)"><rect x="5.500" y="11" width="13" height="9" rx="2.300"/><path d="' +
      (on ? 'M8.500 11V8a3.500 3.500 0 0 1 7 0v3' : 'M8.500 11V6.500a3.500 3.500 0 0 1 6.700-1.400') + '"/></g></svg>';
}
/** the family data card: locked (and the people whose phones can open it), or not (the owner's Lock button) */
function lockCard(st) {
  const who = p => esc(p.name || String(p.email || '').split('@')[0]);
  const two = (a, b) => '<div class="sl-two"><span>In Google Drive' + (a ? '<small>' + a + '</small>' : '') + '</span><span>In RuPeace' + (b ? '<small>' + b + '</small>' : '') + '</span></div>';
  if (st.locked) {
    const by = new Map();                                            // one face a person, however many phones
    (st.phones || []).filter(p => p.in).forEach(p => {
      const k = String(p.email || p.device || '').toLowerCase(), x = by.get(k) || { name: p.name, email: p.email, me: false, n: 0, since: p.since };
      x.n++; x.me = x.me || p.me; if (p.since && (!x.since || p.since < x.since)) x.since = p.since;
      by.set(k, x);
    });
    const ph = [...by.values()].sort((a, b) => (b.me - a.me) || String(a.since || '').localeCompare(String(b.since || '')));
    const ppl = (App.opt && App.opt.people) || [], mail = x => String(x || '').trim().toLowerCase();
    const face = p => { const x = p.email && ppl.find(q => mail(q.email) === mail(p.email)); return x ? App.face(x.id, 'sl-f') : '<span class="sl-f face" style="--av:' + App.hue(p.name || p.email) + '">' + esc((p.name || p.email || '?').trim().charAt(0).toUpperCase()) + '</span>'; };
    const wait = (st.old && st.old.waiting) || [], day = st.old && st.old.by ? fmtDay(st.old.by) : '';
    return '<div class="hint hi-src">Changes made anywhere else are refused.</div><b class="sl-h i">Locked' + App.hintBtn('Locked') + '</b>' + lockPic(true) +
      two('Scrambled', ph.length ? 'Only on these phones' : 'Only on your family’s phones') +
      (ph.length ? '<div class="sl-fs">' + ph.map(p => '<div class="sl-ph">' + face(p) + '<b>' + who(p) + '</b><small>' + (p.me ? 'This phone' + (p.n > 1 ? ' + ' + (p.n - 1) : '') : p.n + (p.n > 1 ? ' phones' : ' phone')) + '</small></div>').join('') + '</div>' : '') +
      (wait.length ? '<p class="sl-by">The old family file goes to the bin once ' + wait.map(who).join(' and ') + (wait.length > 1 ? ' have' : ' has') + ' opened RuPeace' + (day ? ', by ' + esc(day) + ' at the latest' : '') + '.</p>' : '');
  }
  return '<b class="sl-h">Not locked</b>' + lockPic(false) + two() + '<p class="sl-say">Anyone signed in to a family Google account can open the family file in Google Sheets, and read or change it.</p>' +
    (!st.owner ? '<p class="sl-say b">' + esc(st.owner_name || 'The family’s owner') + ' can lock it, on their phone.</p>'
      : !st.able ? '<p class="sl-say b">This phone can’t lock it. Update Android System WebView from the Play Store.</p>'
      : !st.appdata ? '<p class="sl-say b">Update RuPeace to lock it.</p>'
      : '<button type="button" class="btn primary sl-go" data-lock-on>Lock the family data</button>');
}
const FINGER = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 10a6 6 0 0 1 12 0c0 3 .3 5-.6 8"/><path d="M9 20c1-2 1-5 1-9a2 2 0 0 1 4 0c0 4 0 6-1 9"/><path d="M6 14c0 1.500-.3 2.800-.8 4"/></svg>';
S.security = async el => {
  const sec = App.security;
  if (!sec) { const pins = App.settingsTabs.find(t => t.id === 'pins'); if (pins) App.swap(HUB + '?s=pins'); else el.innerHTML = top('Security', '#/account') + '<div class="ph-card ph-empty">Nothing to set here.</div>'; return; }
  const st = sec.state(), dl = App.dataLock;
  el.innerHTML = top('Security', '#/account') + (dl ? cap('This phone') : '') +
    '<div class="ph-card ph-list">' +
      '<button type="button" class="ph-row" data-sec="pin"><span class="ic" style="--h:#4e9fd1">' + App.ico('lock') + '</span><span class="nm"><b>Change PIN</b></span><span class="go">' + I.right + '</span></button>' +
      (st.bioAvailable ? '<div class="ph-row sl-fp hi-f"><div class="hint hi-src">Fingerprint or face. The PIN still works.</div><span class="ic" style="--h:#9a7fd8">' + FINGER + '</span><span class="nm"><b>Unlock with fingerprint</b>' + App.hintBtn('Unlock with fingerprint') + '</span>' +
        '<button type="button" class="pss-sw" role="switch" data-sec="bio" aria-label="Unlock with fingerprint" aria-checked="' + !!st.bio + '"><i></i></button></div>' : '') +
    '</div>' +
    (dl ? cap('Family data') + '<div class="ph-card sl-card hi-f" data-sl><div class="bk-load"><span class="hx-spin"></span>Checking the family file…</div></div>' +
      cap('Your Google account') + '<div class="ph-card ph-list"><a class="ph-row" href="' + TWO_STEP + '" target="_blank" rel="noopener"><span class="ic" style="--h:#16a34a">' + App.ico('shield') + '</span>' +
        '<span class="nm"><b>2-step verification</b></span><span class="sl-chk">Check</span><span class="go">' + I.right + '</span></a></div>' : '');
  App.hintWire(el);
  let lockSt = null;
  const card = el.querySelector('[data-sl]');
  const paint = () => {
    if (!card) return;
    if (!dl) return;
    dl.state().then(s => { lockSt = s; card.className = 'ph-card sl-card hi-f' + (s.locked ? '' : ' off'); card.innerHTML = lockCard(s); App.hintWire(card); })
      .catch(ex => { card.innerHTML = '<p class="sl-say">' + esc(ex.message) + '</p>'; });
  };
  paint();
  el.addEventListener('click', async e => {
    if (e.target.closest('[data-lock-on]')) { if (lockSt && await dl.lockSheet(lockSt)) paint(); return; }
    const b = e.target.closest('[data-sec]'); if (!b) return;
    const k = b.dataset.sec;
    if (k === 'pin') { if (await sec.changePin()) App.toast('PIN changed'); return; }
    if (k === 'bio') { const on = b.getAttribute('aria-checked') !== 'true'; const ok = await sec.setBio(on); b.setAttribute('aria-checked', String(ok ? on : !on)); if (ok) App.toast(on ? 'Fingerprint unlock is on' : 'Fingerprint unlock is off'); }
  });
};

})();
