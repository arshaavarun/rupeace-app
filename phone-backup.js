/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* Account › Backup and reset (redesigned 26 Dec 2026): the newest backups in Google Drive, a copy as a file, and Reset.
   Whatever replaces or erases everything saves what is here now first, and stops when that can't be done:
     a family in Google Drive   the backup goes there (google/client/drive.js); if Drive says no, a file to Downloads
     data only on this phone    a file to Downloads (bridge-copy.js then restores or resets this phone's copy)
   A member keeps no backups (drive.js): the page says who has them, and offers nothing to press. */
(function () {
'use strict';
const App = window.App;
const esc = App.esc;
const { S, plural, top } = App.ps;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SHOWN = 3, BIG = 60 * 1024 * 1024;                              // no family's copy comes near 60 MB
const N = v => Number(v) || 0;
const phoneOnly = () => { try { return !!App.sync.status().phoneOnly; } catch (e) { return false; } };
const cando = () => { try { return JSON.parse(window.RuPeaceAndroid.features()) || {}; } catch (e) { return {}; } };

/* ---------- a copy as a file ---------- */
/* everything as one .json file in Downloads; throws when the phone didn't take it, so nothing is ever erased on a copy
   that isn't there */
const saveBackup = async tag => {
  const data = await App.api.get('/api/export?file=1');
  const name = 'rupeace-' + (tag || 'backup') + '-' + App.today() + '.json', text = JSON.stringify(data, null, 1);
  if (window.RuPeaceAndroid) {                                         // the Android app saves through its own bridge
    let ok = false;
    try { ok = window.RuPeaceAndroid.saveText(name, text) === true; } catch (e) { ok = false; }
    if (!ok) throw new Error('This phone didn’t let RuPeace save to Downloads' + (tag ? ', so nothing was changed.' : '.'));
  } else {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  if (App.guide) App.guide.mark('backup');
};
/* a file as picked -> the copy in it, or an error that says what is wrong with it. Nothing is changed by a file that
   isn't whole: every table a list of rows, each row with an id of its own, and somebody in the family */
const readCopy = text => {
  let d;
  try { d = JSON.parse(String(text).replace(/^\uFEFF/, '')); } catch (e) { throw new Error('That file isn’t a RuPeace copy.'); }
  if (d && d.rupeace === 'locked-backup') throw new Error('That backup is locked. Restore it from the list above.');
  if (!d || typeof d !== 'object' || !d.tables || typeof d.tables !== 'object' || Array.isArray(d.tables)) throw new Error('That file isn’t a RuPeace copy.');
  if (N(d.version) > 1) throw new Error('That copy is from a newer RuPeace. Update the app first.');
  if (d.version !== 1) throw new Error('That file isn’t a RuPeace copy.');
  Object.keys(d.tables).forEach(t => {
    const rows = d.tables[t], key = t === 'settings' ? 'key' : 'id', seen = new Set();
    if (!Array.isArray(rows)) throw new Error('That file is damaged, so it can’t be used.');
    rows.forEach(r => {
      const k = r && typeof r === 'object' && !Array.isArray(r) ? r[key] : null;
      if (k == null || k === '' || (key === 'id' && !N(k)) || seen.has(String(k))) throw new Error('That file is damaged, so it can’t be used.');
      seen.add(String(k));
    });
  });
  if (!(d.tables.people || []).length) throw new Error('There is no family in that file, so it can’t be used.');
  const n = t => (d.tables[t] || []).length, day = /^\d{4}-\d{2}-\d{2}$/.test(d.exported || '') ? new Date(d.exported + 'T00:00:00') : null;
  return { version: 1, tables: d.tables, entries: n('entries'), people: n('people'), accounts: n('accounts'), day: day && !isNaN(day) ? day : null };
};

/* ---------- words ---------- */
const kindOf = k => ({ daily: '', manual: 'Saved by hand', 'before-reset': 'Before a reset', 'before-restore': 'Before a restore', 'before-lock': 'Before locking' }[k] || '');
const dayWord = (d, time) => {
  const now = new Date(), days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  const date = d.getDate() + ' ' + MON[d.getMonth()] + (d.getFullYear() === now.getFullYear() ? '' : ' ' + d.getFullYear());
  if (!time) return DAY[d.getDay()].slice(0, 3) + ', ' + date;
  return (days === 0 ? 'Today' : days === 1 ? 'Yesterday' : days > 1 && days < 7 ? DAY[d.getDay()] : date) + ', ' + d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase();
};
const whenOf = b => { const d = new Date(b.created); return isNaN(d) ? 'A backup' : dayWord(d, true); };
const agoOf = ms => { const m = Math.max(0, Math.round((Date.now() - ms) / 60000)); return m < 2 ? 'just now' : m < 60 ? m + ' minutes ago' : m < 90 ? '1 hour ago' : m < 2880 ? Math.round(m / 60) + ' hours ago' : Math.round(m / 1440) + ' days ago'; };
const tile = d => (d && !isNaN(d) ? '<span class="bkd" aria-hidden="true"><i>' + MON[d.getMonth()].toUpperCase() + '</i><b>' + d.getDate() + '</b></span>' : '<span class="ic" style="--h:#7466d4">' + App.ico('save') + '</span>');
const inIt = b => plural(N(b.entries), 'entry', 'entries') + ' · ' + plural(N(b.people), 'person', 'people') + ' · ' + plural(N(b.accounts), 'account');

/* ---------- pieces of the page ---------- */
const head = (title, sub, about) => '<div class="bk-hd hi-f"><div class="hint hi-src">' + about + '</div><div class="t"><div class="l"><b>' + esc(title) + '</b>' + App.hintBtn(title) + '</div>' +
  (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div></div>';
const line = (attr, icon, hue, title, sub, go, cls) => '<button type="button" class="ph-row' + (cls ? ' ' + cls : '') + '" ' + attr + '><span class="ic" style="--h:' + hue + '">' + App.ico(icon) + '</span>' +
  '<span class="nm"><b>' + title + '</b><span>' + sub + '</span></span>' + (go ? '<span class="go">›</span>' : '') + '</button>';
const FILES = () => '<div class="ph-cap">Files on this phone</div><div class="ph-card"><input type="file" accept=".json,application/json" data-pick hidden>' + line('data-save', 'save', '#7466d4', 'Save a copy', 'To Downloads') +
  line('data-file', 'up', '#4e9fd1', 'Restore from a file', 'A copy you saved before', true) + '</div>';
const RESET = only => '<div class="ph-card">' + line('data-reset', 'trash', '#e25d5d', 'Reset data', 'Erases everything' + (only ? '' : ', for the whole family'), true, 'red') + '</div>';
const ABOUT = 'Made every day by themselves, and before a reset or a restore. The newest 30 are kept, in the “RuPeace backups” folder.';
const memberCard = name => { const who = name && !/^the owner$/i.test(name) ? name : ''; const o = esc(who || 'the owner');
  return '<div class="ph-card">' + head('Kept by ' + (who || 'the owner'), 'Backed up every day in ' + (who ? who + '’s' : 'their') + ' Google Drive',
    'If something needs bringing back, ask ' + o + ', who can restore it for everyone.<br>Backups aren’t kept on members’ phones or in their Drive, so nobody who leaves the family takes a copy along.') + '</div>'; };
const phoneCard = () => '<div class="ph-card">' + head('Not backed up', 'Data only on this phone',
  'Your Google storage was full when you started, so nothing is in Google Drive yet. If this phone is lost or reset, or RuPeace is removed, this data is gone.') + '</div>';

/* ---------- pop-ups ---------- */
const ticks = list => '<div class="bk-ok">' + list.map(t => '<span>' + App.ico('check') + t + '</span>').join('') + '</div>';
const first = () => (phoneOnly() ? 'A copy is saved to Downloads first' : 'What is here now is backed up first');
const sheet = (title, body, extra, btn, cls) => App.bsheet({ title, cls: 'qa pss-sheet bkx', focus: false, body: '<div class="bk-b">' + body + '</div>' + (extra || '') +
  '<div class="qa-err" role="alert" data-err></div><div class="qa-foot"><button type="button" class="btn" data-bs-close>Cancel</button><button type="button" class="btn ' + cls + '" data-go>' + btn + '</button></div>' });
/* while it runs the pop-up can't be closed half way; if it fails it is as it was, what was typed too, and says why */
async function busy(d, say, work) {
  if (d._busy) return;
  d._busy = true;
  const body = d.querySelector('.bs-body'), kids = Array.from(body.children), close2 = d.close2;
  d.querySelector('[data-err]').textContent = '';
  kids.forEach(k => { k.dataset.was = k.style.display; k.style.display = 'none'; });
  body.insertAdjacentHTML('beforeend', '<div class="rs-busy" role="status" aria-busy="true"><span class="bk-spin"></span><b>' + say + '</b><small>Keep RuPeace open</small></div>');
  d.close2 = () => {};
  const back = () => { d.close2 = close2; };
  try { await work(back); }
  catch (ex) {
    back();
    body.querySelector('.rs-busy').remove();
    kids.forEach(k => { k.style.display = k.dataset.was; delete k.dataset.was; });
    d.querySelector('[data-err]').textContent = (ex && ex.message) || 'That didn’t work. Try again.';
  }
  d._busy = false;
}
/* what is here now is saved first; post(backup) then replaces or erases. If Drive refuses the backup nothing has
   changed yet: a file on this phone instead, then once more without it */
async function safely(tag, post) {
  if (phoneOnly()) { await saveBackup(tag); return post(false); }
  try { return await post(true); }
  catch (ex) {
    if (!/so nothing was (erased|replaced)/.test((ex && ex.message) || '')) throw ex;
    await saveBackup(tag);
    return post(false);
  }
}
function restoreSheet(title, tileHtml, name, sub, what, post) {
  const d = sheet(title, '<div class="bk-one">' + tileHtml + '<span><b>' + esc(name) + '</b><small>' + sub + '</small></span></div>' +
    '<div class="pss-warn"><b>Everything in RuPeace is replaced</b> with this ' + what + (phoneOnly() ? '.' : ', on every phone.') + '</div>' +
    ticks([first(), 'Your sign-in and PIN stay the same']), '', 'Restore', 'primary');
  d.querySelector('[data-go]').onclick = () => busy(d, 'Restoring…', async back => {
    const res = await safely('before-restore', post), got = (res && (res.restored || res.imported)) || {};
    await App.loadOptions();
    back();
    d.close2();
    App.toast('Restored · ' + plural(N(got.entries), 'entry', 'entries'));
    App.swap('#/home'); App.refresh();
  });
}
const restoreBackup = b => restoreSheet('Restore this backup?', tile(new Date(b.created)), whenOf(b), inIt(b), 'backup',
  backup => App.api.post('/api/backups/restore', { id: b.id, confirm: 'REPLACE', backup }));
const restoreFile = (c, name) => restoreSheet('Restore this file?', tile(c.day), c.day ? dayWord(c.day) : 'A copy you saved', inIt(c) + '<br>' + esc(name), 'file',
  backup => App.api.post('/api/import', { version: 1, tables: c.tables, confirm: 'REPLACE', backup }));
function resetSheet() {
  const only = phoneOnly();
  const d = sheet('Reset data', '<div class="pss-warn"><b>This erases everything</b>' + (only ? ': entries, accounts, categories, budgets, loans, savings, recurring, events, bombs and settings.'
      : ', on every phone: entries, accounts, categories, budgets, loans, savings, recurring, events, bombs, settings and the family list.') + '</div>' +
    ticks([only ? 'A copy is saved to Downloads first' : 'A backup goes to Google Drive first', 'You stay signed in, with the same PIN']),
  '<div class="pss-ff"><div class="pss-f pss-row"><label class="pss-rl" for="pss_reset">Type RESET to confirm</label><input type="text" id="pss_reset" autocomplete="off" autocapitalize="characters" placeholder="RESET" data-rs></div></div>',
  'Erase everything', 'danger');
  const inp = d.querySelector('[data-rs]');
  d.querySelector('[data-go]').onclick = () => {
    if (inp.value.trim().toUpperCase() !== 'RESET') { d.querySelector('[data-err]').textContent = 'Type RESET to confirm'; inp.focus(); return; }
    inp.blur();
    busy(d, only ? 'Saving a copy and erasing…' : 'Backing up and erasing…', () => safely('before-reset', backup => App.api.post('/api/reset', { confirm: 'RESET', backup })));
    // done: the app starts again by itself (google/client/bridge-copy.js)
  };
}

/* ---------- the page ---------- */
/* The page opens at once and fills in when Google answers (30 Dec 2026: a tap did nothing for two seconds on a phone,
   because the page was shown only after that). What Google said last is kept while the app is open, so a page drawn
   again (a sync that ends draws it again) does not go back to "Looking in Google Drive…". */
let seen = null;                                                        // { who, d } the last answer
const whoIs = () => String((App.me && App.me() || {}).id || '');
S.backup = async el => {
  if (phoneOnly()) return showPage(el, null);
  const had = seen && seen.who === whoIs() ? seen.d : null;
  if (had) showPage(el, had);
  else el.innerHTML = top('Backup and reset', '#/account') + '<div class="ph-card"><div class="bk-load"><span class="bk-spin"></span>Looking in Google Drive…</div></div>';
  App.api.get('/api/backups').then(d => {
    seen = { who: whoIs(), d };
    if (JSON.stringify(d) !== JSON.stringify(had) && !el.querySelector('[data-now]:disabled')) showPage(el, d);   // a backup is running: it draws the list itself
  }, ex => { seen = null; showPage(el, null, (ex && ex.message) || 'Can’t reach Google right now.'); }).catch(App.fail);
};
function showPage(el, got, bad) {
  const bar = top('Backup and reset', '#/account'), only = phoneOnly();
  let list = [], url = '', last = 0, all = false, wrong = bad || '';
  const take = d => { list = (d.backups || []).slice(); url = d.folder_url || ''; const t = list.length ? Date.parse(list[0].created) || 0 : 0; last = Math.max(N(d.last), t); wrong = ''; };
  if (got && got.member) { el.innerHTML = bar + memberCard(got.owner); App.hintWire(el); return; }
  if (got) take(got);
  const rowOf = (b, k) => '<button type="button" class="ph-row" data-bk="' + k + '">' + tile(new Date(b.created)) + '<span class="nm"><b>' + esc(whenOf(b)) + '</b><span>' +
    [plural(N(b.entries), 'entry', 'entries'), kindOf(b.kind)].filter(Boolean).join(' · ') + '</span></span><span class="go">›</span></button>';
  const drive = () => head('Backups in Google Drive', wrong ? '' : last ? 'Last backup ' + agoOf(last) : 'No backup yet', ABOUT) +
    (wrong ? '<div class="pss-warn">' + esc(wrong) + '</div>' : list.slice(0, all ? list.length : SHOWN).map(rowOf).join('') +
      (list.length > SHOWN ? '<button type="button" class="ph-row bk-all" data-all aria-expanded="' + all + '">' + (all ? 'Show fewer' : 'See all ' + list.length) + '<span class="go">›</span></button>' : '')) +
    '<div class="bk-go">' + (url ? '<a class="btn" href="' + esc(url) + '" target="_blank" rel="noopener">Open Drive</a>' : '') + '<button type="button" class="btn primary" data-now>Back up now</button></div>';
  el.innerHTML = bar + (only ? phoneCard() : '<div class="ph-card" data-drive>' + drive() + '</div>') + FILES() + RESET(only);
  App.hintWire(el);
  const box = el.querySelector('[data-drive]'), draw = () => { box.innerHTML = drive(); App.hintWire(box); };
  if (box) box.addEventListener('click', async e => {
    const r = e.target.closest('[data-bk]'), now = e.target.closest('[data-now]');
    if (r && list[N(r.dataset.bk)]) return restoreBackup(list[N(r.dataset.bk)]);
    if (e.target.closest('[data-all]')) { all = !all; draw(); return; }
    if (!now || now.disabled) return;
    now.disabled = true; now.textContent = 'Backing up…';
    try {
      await App.api.post('/api/backups', { kind: 'manual' });
      if (App.guide) App.guide.mark('backup');
      App.toast('Backed up to Google Drive');
      const d = await App.api.get('/api/backups'); seen = { who: whoIs(), d }; take(d);
    } catch (ex) { App.fail(ex); }
    if (box.isConnected) draw();
  });
  el.querySelector('[data-save]').onclick = async e => {
    const b = e.currentTarget; b.disabled = true;
    try { await saveBackup(); App.toast('Saved to Downloads'); } catch (ex) { App.fail(ex); }
    b.disabled = false;
  };
  const pick = el.querySelector('[data-pick]');
  el.querySelector('[data-file]').onclick = () => {
    if (window.RuPeaceAndroid && !cando().files) { App.toast('This needs app 2.7.4 or newer', true); return; }   // before it, Android opened no file
    pick.value = ''; pick.click();
  };
  pick.onchange = async () => {
    const f = pick.files && pick.files[0]; if (!f) return;
    try {
      if (f.size > BIG) throw new Error('That file isn’t a RuPeace copy.');
      let text;
      try { text = await f.text(); } catch (ex) { throw new Error('That file couldn’t be opened. Try again.'); }
      const c = readCopy(text);
      if (phoneOnly() && Object.keys(c.tables).some(t => t !== 'settings' && c.tables[t].some(r => N(r.id) > 0))) throw new Error('That copy is from a family in Google Drive. It can come back once your data is in Google Drive too.');
      restoreFile(c, f.name);
    } catch (ex) { App.fail(ex); }
  };
  el.querySelector('[data-reset]').onclick = resetSheet;
}
App.backup = { readCopy, safely, saveBackup, dayWord, agoOf };         // for the tests (google/test/backup_page.js)
})();
